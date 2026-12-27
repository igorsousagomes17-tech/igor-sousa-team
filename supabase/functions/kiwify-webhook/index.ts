// Edge Function: webhook da Kiwify (refeita em 23/12). Pagou → cria/libera a aluna e grava em Pagamentos.
// Reembolso ou estorno → pausa. Atrasou ou cancelou → só marca no painel: quem pausa é o Igor.
// Configurar na Kiwify: Apps → Webhooks → URL desta função. O Token que a Kiwify mostra ali vai no segredo KIWIFY_TOKEN:
// ela assina cada aviso com ele (?signature= HMAC-SHA1 do corpo) e aqui só passa assinatura certa.
// Deploy com Verify JWT desligado. Sem KIWIFY_TOKEN configurado a função recusa tudo.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const mais = (iso: string, meses: number) => { const d = new Date(iso + 'T12:00:00Z'), dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + meses); d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };

// O nome do evento manda. O order_status é o da última cobrança: numa assinatura cancelada ele ainda vem "paid".
export function classifica(body: any): 'pago' | 'atrasado' | 'cancelado' | 'estorno' | null {
  const ev = String(body.webhook_event_type || '').toLowerCase(), st = String(body.order_status || '').toLowerCase();
  if (ev) return /^(order_approved|subscription_renewed)$/.test(ev) ? 'pago' : ev === 'subscription_late' ? 'atrasado' : ev === 'subscription_canceled' ? 'cancelado' : /refund|chargeback/.test(ev) ? 'estorno' : null;
  return st === 'paid' ? 'pago' : /refunded|chargedback/.test(st) ? 'estorno' : null;
}
export function plano(body: any) {
  const prod = body.Product || {}, sub = body.Subscription || {}, com = body.Commissions || {};
  const nome = [prod.product_name, prod.product_offer_name, prod.name, sub.plan?.name].filter(Boolean).join(' '), cent = Number(com.charge_amount ?? com.product_base_price ?? 0);
  // Só o nome diz que é planilha: a consultoria também sai por R$ 29,90 no 1º mês em campanha
  return { nome, valor: cent > 0 ? cent / 100 : null, tipo: /black/i.test(nome) ? 'black' : /trimestr/i.test(nome) || /quarter/i.test(String(sub.plan?.frequency || '')) ? 'trimestral' : /planilha|treino mensal|essencial/i.test(nome) ? 'planilha' : 'mensal' };
}

// Black Friday: compra única que vale o dobro do período (regra do Igor). Sem nome de plano, o preço diz qual é.
export const mesesBlack = (nome: string, v: number | null) => /anual/i.test(nome) ? 24 : /semestr/i.test(nome) ? 12 : /trimestr/i.test(nome) ? 6 : (v ?? 0) >= 700 ? 24 : (v ?? 0) >= 400 ? 12 : 6;

// Só produto da consultoria vira aluna (o botão "Testar webhook" da Kiwify manda venda de mentira e cai fora aqui)
export const daConsultoria = (body: any) => /consultoria|isousa|planilha|black friday/i.test(String(body.Product?.product_name || body.Product?.name || ''));
const limpa = (s: unknown) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const fone = (s: unknown) => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-8) : ''; }; // 8 finais: com ou sem 55 e 9º dígito
// E-mail da Kiwify diferente do e-mail do app (digitado errado, por ex.): acha pelo WhatsApp e pelo nome, só se for uma pessoa só
export function acha(alunas: { id: string, nome: string, whatsapp: string | null }[], nome: string, tel: string): string | undefined {
  const n = limpa(nome), f = fone(tel), nomes = n.split(' ').length >= 2 ? alunas.filter(a => limpa(a.nome) === n) : [];
  if (nomes.length === 1) return nomes[0].id;
  const fones = f ? alunas.filter(a => fone(a.whatsapp) === f && limpa(a.nome).split(' ')[0] === n.split(' ')[0]) : [];
  return fones.length === 1 ? fones[0].id : undefined;
}
export async function assinado(texto: string, assinatura: string, token: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(token), { name: 'HMAC', hash: 'SHA-1' }, false, ['verify']);
  if (!/^[0-9a-f]{40}$/i.test(assinatura)) return false;
  const sig = Uint8Array.from(assinatura.match(/../g)!, h => parseInt(h, 16)), tem = (t: string) => crypto.subtle.verify('HMAC', k, sig, new TextEncoder().encode(t));
  if (await tem(texto)) return true;
  try { return await tem(JSON.stringify(JSON.parse(texto))); } catch { return false; }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const token = Deno.env.get('KIWIFY_TOKEN')?.trim(), texto = await req.text();
  if (!token || !(await assinado(texto, new URL(req.url).searchParams.get('signature') || '', token))) return new Response('forbidden', { status: 403 });
  let body: any = {}; try { body = JSON.parse(texto); } catch { /* vazio */ }
  if (!daConsultoria(body)) return new Response('ignorado');
  const tipo = classifica(body); if (!tipo) return new Response('ignorado');
  const cust = body.Customer || {}, email = String(cust.email || '').trim().toLowerCase();
  if (!email) return new Response('sem email', { status: 400 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const falha = (e: any) => { console.error(e); return new Response('erro', { status: 500 }); }; // 500: a Kiwify permite reenviar
  const { data: list, error: el } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }); if (el) return falha(el);
  let id = list.users.find(x => x.email === email)?.id;
  if (!id) {
    const { data: als, error: ep } = await admin.from('profiles').select('id,nome,whatsapp').eq('role', 'aluna').limit(5000); if (ep) return falha(ep);
    id = acha(als || [], cust.full_name || '', cust.mobile || cust.phone || '');
  }
  const p = plano(body), agora = new Date().toISOString(), hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

  // Quem está com a Black valendo não é cobrada antes: aviso de outro plano (o antigo dela, por ex.) não mexe na data
  const { data: atual, error: ea } = id ? await admin.from('assinaturas').select('plano,vence,status').eq('aluna_id', id).maybeSingle() : { data: null, error: null }; if (ea) return falha(ea);
  const black = atual?.plano === 'black' && atual.status === 'ativa' && atual.vence >= hoje && p.tipo !== 'black';

  if (tipo === 'pago') {
    const pagoEm = /^\d{4}-\d{2}-\d{2}/.exec(String(body.approved_date || ''))?.[0] || hoje;
    if (!id) {
      const { data: nu, error } = await admin.auth.admin.createUser({ email, password: crypto.randomUUID() + 'A#', email_confirm: true, user_metadata: { nome: cust.full_name || email } }); if (error) return falha(error);
      id = nu.user.id; // senha aleatória: o Igor manda o acesso pelo painel (senha provisória, migração 036)
      const { error: e2 } = await admin.from('profiles').insert({ id, nome: cust.full_name || cust.first_name || email, whatsapp: String(cust.mobile || cust.phone || '').replace(/\D/g, ''), role: 'aluna', plano: p.tipo === 'planilha' ? 'basico' : 'personalizado', planilha_auto: p.tipo === 'planilha', senha_trocada: false });
      if (e2) { await admin.auth.admin.deleteUser(id); return falha(e2); }
    } else { const { error } = await admin.from('profiles').update({ ativa: true, aguardando: false }).eq('id', id).neq('role', 'admin'); if (error) return falha(error); }
    const { error: e3 } = await admin.from('pagamentos_log').insert({ aluna_id: id, pago_em: pagoEm, valor: p.valor, ref: body.order_id ? String(body.order_id) : null });
    if (e3 && e3.code !== '23505') return falha(e3); // 23505 = aviso repetido do mesmo pedido
    const np = Date.parse(body.Subscription?.next_payment || ''), prox = np ? new Date(np - 3 * 3600000).toISOString().slice(0, 10) : undefined; // dia de Brasília
    const vence = p.tipo === 'black' ? mais(pagoEm, mesesBlack(p.nome, p.valor)) : prox && prox > pagoEm ? prox : mais(pagoEm, p.tipo === 'trimestral' ? 3 : 1);
    // Mesmo pedido reenviado também não muda a Black: o Igor pode ter dado meses a mais na mão
    const mantem = (black && atual!.vence >= vence) || (p.tipo === 'black' && !!e3 && !!atual) || (p.tipo === 'black' && atual?.plano === 'black' && atual.vence >= vence);
    const { error: e4 } = mantem ? { error: null } : await admin.from('assinaturas').upsert({ aluna_id: id, plano: p.tipo, valor: p.valor, vence, status: 'ativa', atualizado_em: agora });
    if (e4) return falha(e4);
    if (!e3) await admin.from('pontos_log').insert({ aluna_id: id, motivo: 'renovacao', pontos: 50, ref: pagoEm.slice(0, 7) }).then(() => {}, () => {});
  } else if (id && !black) {
    const { error } = await admin.from('assinaturas').upsert({ aluna_id: id, status: tipo === 'atrasado' ? 'atrasada' : 'cancelada', atualizado_em: agora }); if (error) return falha(error);
    if (tipo === 'estorno') { const { error: e2 } = await admin.from('profiles').update({ ativa: false }).eq('id', id).neq('role', 'admin'); if (e2) return falha(e2); }
  }
  return new Response('ok');
});
