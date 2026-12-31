// Edge Function: cadastro por convite (19/11/2026). PÚBLICA (deploy com Verify JWT DESLIGADO).
// A própria aluna cria a conta pelo app (nome, WhatsApp, e-mail e senha dela). A conta nasce
// PAUSADA (ativa=false) e "aguardando": ela preenche a anamnese e o Igor libera no painel.
// Nada é liberado sem o Igor: quem não é aluna e se cadastrar fica parado, sem ver nada do time.
// Desafio grátis (06/12, migração 037): com desafio=true a conta nasce também pausada pro time, mas com desafio_ini = hoje:
// o app mostra só os 21 dias de treino do desafio. O Igor vê no painel ("No desafio grátis") e libera se ela virar aluna.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const LIMITE_HORA = 40; // trava contra robô: mais que isso de cadastros novos numa hora, pausa o cadastro

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return json({ erro: 'dados' }, 400); }
  if (String(b.site || '').trim()) return json({ ok: true }); // campo escondido: só robô preenche

  const nome = String(b.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const email = String(b.email || '').trim().toLowerCase();
  const whatsapp = String(b.whatsapp || '').replace(/\D/g, '');
  const senha = String(b.senha || '');
  if (nome.length < 3 || !/\S+\s+\S+/.test(nome)) return json({ erro: 'nome' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) return json({ erro: 'email' }, 400);
  if (whatsapp.length < 10 || whatsapp.length > 13) return json({ erro: 'whatsapp' }, 400);
  if (senha.length < 6 || senha.length > 72) return json({ erro: 'senha' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const umaHora = new Date(Date.now() - 3600000).toISOString();
  const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('ativa', false).eq('role', 'aluna').gte('created_at', umaHora);
  if ((count || 0) >= LIMITE_HORA) return json({ erro: 'muitos' }, 429);

  const { data: u, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome, origem: b.desafio === true ? 'desafio' : 'convite' } });
  if (error) return json({ erro: /already|registered|exists/i.test(error.message) ? 'ja_existe' : 'falhou' }, /already|registered|exists/i.test(error.message) ? 409 : 500);
  const desafio = b.desafio === true, semSenha = desafio && b.sem_senha === true; // 31/12: no desafio grátis o app sorteia a senha; ela cria a dela depois do 1º treino
  // Indicação (10/12, migração 042): código da amiga que indicou. Código que não existe é ignorado (não trava o cadastro).
  let indicada_por: string | null = null;
  const cod = String(b.indicacao || '').trim().toLowerCase().replace(/[^0-9a-z]/g, '').slice(0, 20);
  if (cod) { const { data: q } = await admin.from('profiles').select('id').ilike('cod_indicacao', cod).maybeSingle(); indicada_por = q?.id || null; }
  const hojeSP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const { error: e2 } = await admin.from('profiles').insert({ id: u.user.id, nome, whatsapp, role: 'aluna', ativa: false, aguardando: !desafio, senha_trocada: !semSenha, ...(desafio ? { desafio_ini: hojeSP } : {}), ...(indicada_por ? { indicada_por } : {}) });
  if (e2) { await admin.auth.admin.deleteUser(u.user.id).catch(() => {}); return json({ erro: 'falhou' }, 500); }
  return json({ ok: true });
});
function json(b: unknown, s = 200) { return new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } }); }
