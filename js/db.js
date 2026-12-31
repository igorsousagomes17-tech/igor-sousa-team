// Camada de dados: Supabase + cache local do treino (pra abrir sem sinal).
import { createClient } from './vendor/supabase.js'; // empacotado no app: abre sem internet
import { idioma } from './i18n.js';
import { aqDe, semAq, padraoEx, filtraEx, cargaPorNome } from './conteudo.js';
import { comAnimacoes } from './animacoes.js';

const C = window.ISTEAM_CONFIG;
// 27/12 (Davylla, Thais no iPhone): quando o sinal cai ou o iPhone corta a conexão, a leitura falha com "The operation was aborted."
// Leitura (GET) tenta de novo 1x depois de 1,2 s. Gravação não repete sozinha, pra nunca salvar em dobro.
const fetchTeimoso = async (url, op = {}) => { try { return await fetch(url, op); } catch (e) { const m = String((op.method || 'GET')).toUpperCase(); if (m !== 'GET' || op.signal?.aborted || !/abort|load failed|failed to fetch|network/i.test(e?.message || '')) throw e; await new Promise(r => setTimeout(r, 1200)); return fetch(url, op); } };
export const sb = createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true }, global: { fetch: fetchTeimoso } });

const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
export { LS };

export async function sessionUser() {
  const { data } = await sb.auth.getSession();
  return data.session?.user || null;
}
export async function login(email, senha) {
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
  if (error) throw error;
  return data.user;
}
// scope local: limpa a sessão do celular mesmo sem sinal (o signOut normal precisa de internet e deixava ela logada)
export async function logout() { try { await sb.auth.signOut({ scope: 'local' }); } catch {} LS.del('plano'); LS.del('perfil'); try { await caches.delete('isteam-fotos'); } catch {} for (const k in blobs) delete blobs[k]; } // fotos dela não ficam pra quem entrar depois
// Confere a senha de agora antes de trocar (quem pegar o celular dela aberto não troca a senha)
export async function conferirSenha(senha) { const { data } = await sb.auth.getUser(); const email = data?.user?.email; if (!email) return true; const { error } = await sb.auth.signInWithPassword({ email, password: senha }); if (error) { if (/invalid|credentials/i.test(error.message)) return false; throw error; } return true; }
export async function trocarSenha(nova) { const { error } = await sb.auth.updateUser({ password: nova }); if (error) throw error; }
export async function esqueciSenha(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}

// Cadastro por convite (migração 026): a própria aluna cria a conta, que nasce pausada esperando o Igor liberar.
// Erros voltam com .codigo (nome, email, whatsapp, senha, ja_existe, muitos, falhou, rede) pra tela explicar certo.
export async function cadastroConvite(dados) {
  let r; try { r = await fetch(`${C.SUPABASE_URL}/functions/v1/cadastro-convite`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: `Bearer ${C.SUPABASE_ANON_KEY}` }, body: JSON.stringify(dados) }); }
  catch { throw Object.assign(new Error('rede'), { codigo: 'rede' }); }
  const j = await r.json().catch(() => ({})); if (!r.ok || j.erro) throw Object.assign(new Error(j.erro || 'falhou'), { codigo: j.erro || 'falhou' }); return true;
}
export async function perfil() {
  const u = await sessionUser(); if (!u) return null;
  const { data, error } = await sb.from('profiles').select('*').eq('id', u.id).single();
  if (error) { const c = LS.get('perfil'); if (!c && /fetch|network|Failed|load failed/i.test(String(error.message))) throw new Error('offline'); return c; } // sem sinal e sem nada guardado: quem chamou avisa "sem internet" (não "conta sem perfil")
  LS.set('perfil', data); return data;
}
export async function salvarPerfil(patch) {
  const u = await sessionUser();
  const { data, error } = await sb.from('profiles').update(patch).eq('id', u.id).select().single();
  if (error) throw error; LS.set('perfil', data); return data;
}

// Plano do mês com treinos e exercícios (uma consulta, cacheada).
const mesLocal1 = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
// Até 3 planilhas por aluna (027): pega a mais recente de cada "slot" e entrega a que ela escolheu (padrão: a 1).
// p.opcoes lista as planilhas pra ela trocar no app; trocar só muda LS 'slot', não mexe no banco.
// 15/12: treino programado. Plano com início no futuro fica guardado e só aparece no dia (igual ao Mfit); até lá a aluna vê o atual.
// Planos programados usam mes = data de início (não precisa ser dia 1), então a busca vai até hoje, não até o dia 1 do mês.
const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export async function planoAtual(alunaId) {
  const hoje = hojeLocal();
  const { data, error } = await sb.from('planos')
    .select('id,mes,slot,titulo,obs,inicio,fim,treinos(id,letra,nome,duracao_min,ordem,exercicios(id,ordem,nome,series,reps,descanso_s,video_url,dica,alternativa,biset_com))')
    .eq('aluna_id', alunaId).or(`inicio.lte.${hoje},and(inicio.is.null,mes.lte.${hoje})`).order('mes', { ascending: false }).limit(24);
  if (error || !data?.length) return planoGuardado();
  const comecou = x => !x.inicio || x.inicio <= hoje;
  const ordem = (a, b) => ((b.inicio || b.mes) > (a.inicio || a.mes) ? 1 : (b.inicio || b.mes) < (a.inicio || a.mes) ? -1 : 0);
  const porSlot = new Map(); data.filter(comecou).sort(ordem).forEach(x => { const k = x.slot || 1; if (!porSlot.has(k)) porSlot.set(k, x); });
  if (!porSlot.size) return planoGuardado();
  const lista = [...porSlot.values()].sort((a, b) => (a.slot || 1) - (b.slot || 1));
  const quero = +LS.get('slot', 0), p = lista.find(x => (x.slot || 1) === quero) || lista[0];
  const opcoes = lista.map(x => ({ slot: x.slot || 1, titulo: x.titulo || null, treinos: x.treinos.length }));
  lista.forEach(x => { x.opcoes = opcoes; x.treinos.sort((a, b) => a.ordem - b.ordem || a.letra.localeCompare(b.letra)); x.treinos.forEach(t => { t.exercicios.sort((a, b) => a.ordem - b.ordem); t.exercicios.forEach(e => { const aq = aqDe(e.dica); if (aq) { e.aq = aq; e.dica = semAq(e.dica); } }); }); });
  // todas as planilhas ficam no celular: sem sinal, trocar pra "Em casa" abre a de casa (05/12: antes ficava a da academia, sem aviso)
  LS.set('planosSlot', Object.fromEntries(lista.map(x => [x.slot || 1, x])));
  comAnimacoes(p); LS.set('plano', p); return p;
}
export function planoGuardado() { const q = +LS.get('slot', 0), m = LS.get('planosSlot', {}); return comAnimacoes(m[q] || LS.get('plano')); }
export const temPlanoSlot = slot => !!LS.get('planosSlot', {})[slot];

// Plano de planilha (R$ 29,90, migração 033): pede pro servidor entregar o modelo certo. Devolve 'entregue', 'tem_treino', 'sem_modelo'...
// O rpc do Supabase não tem .catch: usa await com try (antes da migração rodar, a função não existe e devolve erro → ignora)
export async function entregarPlanilha() { try { const { data, error } = await sb.rpc('entregar_planilha'); return error ? null : data; } catch { return null; } }

// Desafio grátis (migração 037): programa escondido da lista (ativo = false), lido pelo slug
// Dupla do mês (migração 037): sem a função ainda, sem card
// Desafio de Natal (migração 039)
export async function natalStatus() { try { const { data, error } = await sb.rpc('fn_natal_status'); return error ? null : data; } catch { return null; } }
export async function natalInscrever(tam = null) { const { data, error } = await sb.rpc('fn_natal_inscrever', { p_tamanho: tam }); if (error) throw error; if (data?.erro) throw new Error(data.erro); return data; }
// 12/12: com o dia e um código (feito sem sinal, enviado depois). Sem a migração 044 cai na função antiga (conta no dia em que chegou).
export async function natalMarcar(tipo, minutos = null, cardio = null, dia = null, ref = null) {
  let { data, error } = dia || ref ? await sb.rpc('fn_natal_marcar_dia', { p_tipo: tipo, p_minutos: minutos, p_cardio: cardio, p_dia: dia, p_ref: ref }) : { data: null, error: { code: 'PGRST202' } };
  if (error && (error.code === 'PGRST202' || /fn_natal_marcar_dia|function/i.test(error.message || ''))) ({ data, error } = await sb.rpc('fn_natal_marcar', { p_tipo: tipo, p_minutos: minutos, p_cardio: cardio }));
  if (error) throw error; if (data?.erro) throw new Error(data.erro); return data; }
// Puxar do relógio (migração 043): treino do relógio vira cardio no app, sem contar duas vezes
export async function cardioImportar(itens) { const { data, error } = await sb.rpc('fn_cardio_importar', { p_itens: itens }); if (error) throw error; if (data?.erro) throw new Error(data.erro); return data; }
export async function cardioPuxados() { try { const { data, error } = await sb.rpc('fn_cardio_puxados'); return error ? [] : (data || []); } catch { return []; } }
export async function natalPainel() { try { const { data, error } = await sb.rpc('fn_natal_painel'); return error ? null : data; } catch { return null; } }
// Recado pra dupla / amiga do time (migração 045)
export async function timeAmigas() { const { data, error } = await sb.rpc('fn_time_amigas'); if (error) throw error; return data || []; }
export async function recadoEnviar(para, texto) { const { data, error } = await sb.rpc('fn_recado_enviar', { p_para: para, p_texto: texto }); if (error) throw error; if (data?.erro) throw new Error(data.erro); return data; }
export async function minhaRenovacao() { try { const { data, error } = await sb.rpc('fn_minha_renovacao'); return error ? null : (data?.[0] || null); } catch { return null; } } // 31/12: fim do acesso de quem veio da Black (migração 053)
export async function recadosMeus() { try { const { data, error } = await sb.rpc('fn_recados_meus'); return error ? [] : (data || []); } catch { return []; } }
export async function recadoLido(id) { try { await sb.rpc('fn_recado_lido', { p_id: id }); } catch { /* sem sinal */ } }
export async function minhaDupla() { try { const { data, error } = await sb.rpc('fn_minha_dupla'); return error ? null : data; } catch { return null; } }
export async function programaDesafio() {
  const { data } = await sb.from('programas').select('*,programa_treinos(id,nome,duracao_min,ordem,exercicios)').eq('slug', 'desafio21').maybeSingle();
  if (data) data.programa_treinos?.sort((a, b) => a.ordem - b.ordem); return data || null;
}
export async function programas() {
  const { data } = await sb.from('programas').select('*,programa_treinos(id,nome,duracao_min,ordem,exercicios)').eq('ativo', true).order('ordem');
  if (data) { data.forEach(p => p.programa_treinos?.sort((a, b) => a.ordem - b.ordem)); LS.set('programas', data); return data; }
  return LS.get('programas', []);
}

export async function recadoAtual() {
  const { data } = await sb.from('recados').select('*').eq('ativo', true).order('publicado_em', { ascending: false }).limit(1);
  return data?.[0] || null;
}
export async function desafioAtual() {
  const { data } = await sb.from('desafios').select('*').eq('mes', mesLocal1()).maybeSingle();
  return data;
}

// Sessões -------------------------------------------------------------
export async function iniciarSessao(alunaId, { treino_id = null, programa_treino_id = null, titulo, total }) {
  const { data, error } = await sb.from('sessoes').insert({ aluna_id: alunaId, treino_id, programa_treino_id, titulo, exercicios_total: total }).select().single();
  if (error) throw error; return data;
}
// Treino presencial com o Igor (plano misto): foto de prova na pasta dela (bucket "evolucao") + treino completo (vale +50 e conta na semana).
// Sem a migração 023 (coluna foto_path), o caminho da foto vai no comentário pra não perder a prova.
export async function registrarPresencial(alunaId, foto, quando = new Date()) {
  const dia = new Date(quando.getTime() - quando.getTimezoneOffset() * 60000).toISOString().slice(0, 10), path = `${alunaId}/presencial/${dia}-${Date.now().toString(36)}.jpg`;
  const up = await sb.storage.from('evolucao').upload(path, foto, { contentType: 'image/jpeg', upsert: false }); if (up.error) throw up.error;
  const sess = await iniciarSessao(alunaId, { titulo: 'Treino com o Igor', total: 0 });
  const patch = { duracao_s: 3600, exercicios_feitos: 0, exercicios_total: 0 };
  const fim = q => sb.from('sessoes').update({ finalizada_em: quando.toISOString(), ...patch, ...q }).eq('id', sess.id).select().single();
  let { data, error } = await fim({ foto_path: path });
  if (error && semColuna(error, 'foto_path')) ({ data, error } = await fim({ comentario: '📸 ' + path }));
  if (error) throw error; return data;
}
// Substitui as séries da sessão: se a 1ª tentativa chegou no banco mas a resposta não voltou (4G travado),
// o reenvio da fila não duplica.
export async function salvarSeries(sessaoId, rows) {
  const del = await sb.from('series').delete().eq('sessao_id', sessaoId);
  if (del.error) throw del.error;
  if (!rows.length) return;
  // trocado_de (migração 037): troca no meio do exercício fica junto do original no histórico. Sem a coluna, grava sem.
  const limpa = r => { const o = { ...r, sessao_id: sessaoId }; if (temDrops === false) delete o.drops; if (temTroca === false) delete o.trocado_de; return o; };
  let { error } = await sb.from('series').insert(rows.map(limpa));
  // banco ainda sem a migração 020 (coluna drops) ou 037 (trocado_de): grava sem, o resto do treino não se perde
  for (let k = 0; k < 2 && error; k++) {
    if (semColuna(error, 'trocado_de')) temTroca = false; else if (semColuna(error, 'drops')) temDrops = false; else break;
    ({ error } = await sb.from('series').insert(rows.map(limpa)));
  }
  if (error) throw error;
}
// Migração 020 ainda não aplicada: PostgREST reclama da coluna/função nova. Aí o app segue sem ela (null = ainda não sabe).
let temDrops = null, temResposta = null;
let temTroca = null;
export const semColuna = (e, nome) => { const m = `${e?.code || ''} ${e?.message || ''} ${e?.details || ''} ${e?.hint || ''}`; return m.includes(nome) && /42703|42883|PGRST20[024]|column|function|schema cache|does not exist|Could not find/i.test(m); };
// Reps da 1ª carga: no banco a série guarda a soma (12+8+6 = 26) e as quedas em "drops"
const repsPrincipal = r => Array.isArray(r.drops) && r.drops.length && r.reps != null ? Math.max(0, r.reps - r.drops.reduce((a, d) => a + (+d.reps || 0), 0)) || r.reps : r.reps;
// Apaga um registro de carga errado (ex.: digitou 1122 no lugar de 12)
export async function apagarCarga(sessaoId, exercicioNome) {
  const { error } = await sb.from('series').delete().eq('sessao_id', sessaoId).eq('exercicio_nome', exercicioNome);
  if (error) throw error;
}
// Treino pausado de propósito: o aviso "Terminou o treino?" do servidor não vai pra ela (usa a marca do próprio aviso)
export async function marcarPausa(sessaoId) { if (!sessaoId) return; try { await sb.from('sessoes').update({ lembrete_aberto_em: new Date().toISOString() }).eq('id', sessaoId).is('finalizada_em', null); } catch {} }
export async function finalizarSessao(sessaoId, patch) {
  // finalizada_em vem do celular (hora em que ela terminou), assim treino enviado depois cai no dia certo
  const { data, error } = await sb.from('sessoes').update({ finalizada_em: new Date().toISOString(), ...patch }).eq('id', sessaoId).select().single();
  if (error) throw error; return data;
}
// Histórico de carga por NOME do exercício: vale entre treinos e meses diferentes.
export async function historicoCarga(alunaId, exercicioNome, limit = 5) {
  // Nome parecido também vale (Leg press 45 / Leg Press 45° / com e sem acento), e treino que ela não finalizou também (a carga foi feita)
  const busca = cols => sb.from('series').select(cols + 'exercicio_nome,kg,reps,n,sessao_id,sessoes!inner(aluna_id,iniciada_em,finalizada_em,comentario)')
    .ilike('exercicio_nome', padraoEx(exercicioNome)).eq('sessoes.aluna_id', alunaId).not('kg', 'is', null)
    .order('sessoes(iniciada_em)', { ascending: false }).limit(limit * 15);
  let { data, error } = await busca(temDrops === false ? '' : 'drops,');
  if (error && semColuna(error, 'drops')) { temDrops = false; ({ data, error } = await busca('')); }
  if (error) throw error; // sem sinal: quem chamou mostra o que tem no celular
  const recente = Date.now() - 4 * 3600e3; // treino aberto agora (sem finalizar) não vira a "última vez" dele mesmo
  data = filtraEx(exercicioNome, (data || []).filter(r => r.sessoes.finalizada_em || new Date(r.sessoes.iniciada_em).getTime() < recente));
  if (!data.length) return [];
  // agrupa por sessão: maior carga da sessão + todas as séries (pirâmide 22/25/28)
  const por = {};
  data.forEach(r => { const k = r.sessao_id, dt = r.sessoes.finalizada_em || r.sessoes.iniciada_em; const a = por[k] || (por[k] = { kg: r.kg, reps: r.reps, data: dt, sessao_id: r.sessao_id, sets: [], express: /^⚡ Express/.test(r.sessoes.comentario || '') }); const reps = repsPrincipal(r), drops = r.drops?.length ? r.drops : undefined; if (a.sets.length === 0) { a.reps = reps; a.drops = drops; } a.sets.push({ n: r.n, kg: +r.kg, reps, drops }); if (+r.kg > +a.kg) { a.kg = r.kg; a.reps = reps; a.drops = drops; } });
  Object.values(por).forEach(a => a.sets.sort((x, y) => x.n - y.n));
  return Object.values(por).sort((a, b) => b.data.localeCompare(a.data)).slice(0, limit);
}
// Última carga: busca no banco e guarda no celular; sem internet usa a guardada.
// Dia em que ela parou no meio (1 de 3 séries) não vira a "Última"; "ant" = treino anterior (pro +/− kg).
export const escolheUltima = h => { const mx = Math.max(0, ...h.filter(x => !x.express).map(x => x.sets?.length || 0)), j = Math.max(0, h.findIndex(x => !x.sets || x.express || x.sets.length >= mx)); return h[j] ? { ...h[j], ant: h[j + 1]?.kg ?? null } : null; };
export async function ultimaCarga(alunaId, exercicioNome) {
  const cache = LS.get('cargas', {});
  try { const u = escolheUltima(await historicoCarga(alunaId, exercicioNome, 3)); if (u) { cache[exercicioNome] = u; LS.set('cargas', cache); } return u || cargaPorNome(cache, exercicioNome) || null; }
  catch { return cargaPorNome(cache, exercicioNome) || null; }
}
// Minhas cargas: a carga mais pesada do último treino de cada exercício + a do anterior, direto do banco.
export async function cargasRecentes(alunaId) {
  const { data, error } = await sb.from('series').select('exercicio_nome,kg,reps,sessao_id,sessoes!inner(aluna_id,finalizada_em)')
    .eq('sessoes.aluna_id', alunaId).not('sessoes.finalizada_em', 'is', null).not('kg', 'is', null)
    .order('sessoes(finalizada_em)', { ascending: false }).limit(1500);
  if (error) throw error;
  const por = {};
  (data || []).forEach(r => { const l = por[r.exercicio_nome] || (por[r.exercicio_nome] = []); let a = l.find(x => x.sessao_id === r.sessao_id); if (!a) { if (l.length >= 2) return; a = { sessao_id: r.sessao_id, kg: +r.kg, reps: r.reps, data: r.sessoes.finalizada_em }; l.push(a); } else if (+r.kg > a.kg) { a.kg = +r.kg; a.reps = r.reps; } });
  const out = {}; Object.entries(por).forEach(([n, l]) => { out[n] = { kg: l[0].kg, reps: l[0].reps, data: l[0].data, ant: l[1]?.kg ?? null }; });
  return out;
}
// "Seu 2026": todas as séries com peso do ano (o banco entrega de 1000 em 1000).
export async function seriesDoAno(alunaId) {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const { data, error } = await sb.from('series').select('id,exercicio_nome,kg,sessao_id,sessoes!inner(aluna_id,finalizada_em)').eq('sessoes.aluna_id', alunaId)
      .gte('sessoes.finalizada_em', '2026-01-01T03:00:00Z').lt('sessoes.finalizada_em', '2027-01-01T03:00:00Z').not('kg', 'is', null).order('id').range(i * 1000, i * 1000 + 999);
    if (error) throw error;
    out.push(...(data || []).map(r => ({ nome: r.exercicio_nome, kg: r.kg, sessao: r.sessao_id, data: r.sessoes.finalizada_em })));
    if ((data || []).length < 1000) break;
  }
  return out;
}
// Séries do último treino desse exercício, uma por número de série (pra sugerir a carga certa na pirâmide).
export async function ultimasSeries(alunaId, exercicioNome) {
  const recente = Date.now() - 4 * 3600e3;
  const { data: bruto } = await sb.from('series').select('exercicio_nome,kg,reps,n,sessao_id,sessoes!inner(aluna_id,iniciada_em,finalizada_em)')
    .ilike('exercicio_nome', padraoEx(exercicioNome)).eq('sessoes.aluna_id', alunaId).not('kg', 'is', null)
    .order('sessoes(iniciada_em)', { ascending: false }).limit(40);
  const data = filtraEx(exercicioNome, (bruto || []).filter(r => r.sessoes.finalizada_em || new Date(r.sessoes.iniciada_em).getTime() < recente)).slice(0, 12);
  if (!data?.length) return null;
  // Último dia em que ela fez todas as séries (dia que parou no meio não apaga a sugestão das séries 2 e 3)
  const cont = {}; data.forEach(r => { cont[r.sessao_id] = (cont[r.sessao_id] || 0) + 1; }); const mx = Math.max(...Object.values(cont));
  const sid = (data.find(r => cont[r.sessao_id] >= mx) || data[0]).sessao_id, por = {}; data.filter(r => r.sessao_id === sid).forEach(r => { por[r.n] = +r.kg; });
  return por;
}
// Guarda a última carga no celular; "ant" = a carga do treino anterior (pra mostrar ↑/↓ em Minhas cargas)
export function guardarCarga(exercicioNome, kg, reps, sessao, drops, sets) { if (!kg) return; const c = LS.get('cargas', {}), v = c[exercicioNome]; const mesma = v && v.sessao && v.sessao === sessao, ant = mesma ? v.ant : v?.kg, prev = mesma ? v.prev ?? null : v ? { ...v, prev: undefined } : null; c[exercicioNome] = { kg, reps, ...(drops?.length ? { drops } : {}), ...(sets?.length ? { sets } : {}), prev, data: new Date().toISOString(), sessao: sessao || null, ant: ant ?? null }; LS.set('cargas', c); }
// Treino descartado: a carga que ele gravou no celular volta pra de antes (não fica "Última: 80 kg" de um treino que não existiu)
export function desfazerCargas(sessao) { if (!sessao) return; const c = LS.get('cargas', {}); let mudou = false; for (const [n, v] of Object.entries(c)) if (v?.sessao === sessao) { mudou = true; if (v.prev) { const { prev, ...r } = v.prev; c[n] = r; } else delete c[n]; } if (mudou) LS.set('cargas', c); }
// Séries de um treino (Evolução › Meus treinos)
export async function editarSerie(id, patch) { const { error } = await sb.from('series').update(patch).eq('id', id); if (error) throw error; }
export async function seriesDe(sessaoId) { const busca = c => sb.from('series').select('id,exercicio_nome,n,kg,reps' + c).eq('sessao_id', sessaoId).order('n');
  const cols = () => (temDrops === false ? '' : ',drops') + (temTroca === false ? '' : ',trocado_de');
  let { data, error } = await busca(cols()); for (let k = 0; k < 2 && error; k++) { if (semColuna(error, 'trocado_de')) temTroca = false; else if (semColuna(error, 'drops')) temDrops = false; else break; ({ data, error } = await busca(cols())); } if (error) throw error; return data || []; } // com as quedas do drop (sem a migração 020, sem elas)
let temRelogio = null;
export async function minhasSessoes(alunaId, limit = 60) {
  const busca = extra => sb.from('sessoes').select('id,titulo,finalizada_em,duracao_s,exercicios_feitos,exercicios_total,esforco,nota,comentario,resposta_igor,respondida_em' + extra)
    .eq('aluna_id', alunaId).not('finalizada_em', 'is', null).order('finalizada_em', { ascending: false }).limit(limit);
  const rlg = temRelogio === false ? '' : ',iniciada_em,fc_media,fc_max,kcal_relogio,relogio'; // migração 032 (relógio)
  let { data, error } = await busca((temResposta === false ? '' : ',resposta_aluna,resposta_aluna_em') + rlg);
  if (error && rlg && (semColuna(error, 'relogio') || semColuna(error, 'fc_media') || semColuna(error, 'kcal_relogio'))) { temRelogio = false; ({ data, error } = await busca(temResposta === false ? '' : ',resposta_aluna,resposta_aluna_em')); }
  if (error && semColuna(error, 'resposta_aluna')) { temResposta = false; ({ data, error } = await busca('')); } else if (!error) temResposta = true;
  if (error || !data) return LS.get('sessoes', []); // sem sinal: mostra o que tinha (sequência e metas não zeram)
  if (limit >= 60) LS.set('sessoes', data);
  return data;
}
// Resposta dela pro Igor (embaixo da resposta dele no Perfil). Sem a migração 020: { semColuna: true } e o campo some.
export const podeResponderIgor = () => temResposta !== false;
export async function responderIgor(sessaoId, texto) {
  const { data, error } = await sb.rpc('responder_igor', { p_sessao: sessaoId, p_texto: texto });
  if (error && semColuna(error, 'responder_igor')) { temResposta = false; const e = new Error('sem_coluna'); e.codigo = 'sem_coluna'; throw e; }
  if (error) throw error; return data;
}
export async function registrarPontos(alunaId, motivo, pontos, ref) {
  const { error } = await sb.from('pontos_log').insert({ aluna_id: alunaId, motivo, pontos, ref });
  if (error && !String(error.message).includes('duplicate')) throw error;
  return !error;
}
export async function meusPontos(alunaId) {
  const { data, error } = await sb.from('pontos_log').select('*').eq('aluna_id', alunaId).order('created_at', { ascending: false }).limit(50);
  if (error || !data) return LS.get('pontos', []);
  LS.set('pontos', data); return data;
}

// Excluir a conta (exigência das lojas): confere a senha e apaga tudo dela no servidor
export async function excluirConta(senha) {
  const { data: { session } } = await sb.auth.getSession(); if (!session) throw Object.assign(new Error('sem sessão'), { codigo: 'nao_autenticado' });
  const r = await fetch(`${C.SUPABASE_URL}/functions/v1/excluir-conta`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ senha }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw Object.assign(new Error(j.erro || 'excluir ' + r.status), { codigo: j.erro || 'falhou' });
  return true;
}
// Evolução -------------------------------------------------------------
export async function evolucao(alunaId) {
  const { data, error } = await sb.from('evolucao').select('*').eq('aluna_id', alunaId).order('data');
  if (error || !data) return LS.get('evolucao', []);
  LS.set('evolucao', data); return data;
}
export async function salvarEvolucao(alunaId, row, fotos = {}) {
  // fotos: { frente: File, lado: File, costas: File }
  const paths = {};
  for (const [k, file] of Object.entries(fotos)) {
    if (!file) continue;
    const path = `${alunaId}/${row.data}-${k}.jpg`;
    const { error } = await sb.storage.from('evolucao').upload(path, file, { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
    paths[k === 'frente' ? 'foto_path' : 'foto_' + k] = path;
    delete blobs[path]; caches.open(FOTOS).then(c => c.delete('./_foto/' + path)).catch(() => {}); // foto trocada no mesmo dia: não mostra a velha guardada
  }
  const { data, error } = await sb.from('evolucao').upsert({ aluna_id: alunaId, ...row, ...paths }, { onConflict: 'aluna_id,data' }).select().single();
  if (error) throw error; return data;
}
// Foto da evolução: baixa uma vez e guarda no celular (abrir de novo não gasta dados e funciona sem sinal)
const FOTOS = 'isteam-fotos', blobs = {};
export async function fotoUrl(path) {
  if (!path) return null;
  if (blobs[path]) return blobs[path];
  try { const c = await caches.open(FOTOS), r = await c.match('./_foto/' + path); if (r) return (blobs[path] = URL.createObjectURL(await r.blob())); } catch {}
  const { data } = await sb.storage.from('evolucao').createSignedUrl(path, 3600);
  const url = data?.signedUrl || null; if (!url) return null;
  try { const res = await fetch(url); if (res.ok) { const b = await res.blob(); caches.open(FOTOS).then(c => c.put('./_foto/' + path, new Response(b, { headers: { 'content-type': b.type || 'image/jpeg' } }))).catch(() => {}); return (blobs[path] = URL.createObjectURL(b)); } } catch {}
  return url;
}

// LEITURAS (migração 047): livro começado/terminado com foto, +200 por livro terminado
const rpcJ = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; if (data?.erro) throw new Error(data.erro); return data; };
async function subirFoto(bucket, pasta, blob) { const { data: { user } } = await sb.auth.getUser(); const path = `${user.id}/${pasta}/${Date.now().toString(36)}.jpg`; const up = await sb.storage.from(bucket).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false }); if (up.error) throw up.error; return path; }
export const livros = {
  async meus() { const { data, error } = await sb.from('livros').select('*').eq('anulado', false).order('iniciado_em', { ascending: false }).limit(100); if (error) throw error; return data || []; },
  async foto(blob) { return subirFoto('evolucao', 'livros', blob); },
  comecar(titulo, autor, foto) { return rpcJ('fn_livro_comecar', { p_titulo: titulo, p_autor: autor, p_foto: foto }); },
  terminar(id, foto) { return rpcJ('fn_livro_terminar', { p_id: id, p_foto: foto }); },
  desistir(id) { return rpcJ('fn_livro_desistir', { p_id: id }); },
  async todos() { const { data, error } = await sb.from('livros').select('*,profiles!livros_aluna_id_fkey(nome)').order('criado_em', { ascending: false }).limit(200); if (error) throw error; return data || []; },
  anular(id) { return rpcJ('fn_livro_anular', { p_id: id }); }
};
// MURAL DO TIME (migração 048)
export const mural = {
  lista(antes = null) { return rpcJ('fn_mural', { p_antes: antes }); },
  async foto(blob) { return subirFoto('mural', 'posts', blob); },
  async urls(paths) { const ps = [...new Set(paths.filter(Boolean))]; if (!ps.length) return {}; const { data } = await sb.storage.from('mural').createSignedUrls(ps, 3600); return Object.fromEntries((data || []).filter(x => x.signedUrl).map(x => [x.path, x.signedUrl])); },
  postar(texto, foto) { return rpcJ('fn_mural_postar', { p_texto: texto, p_foto: foto }); },
  reagir(post, emoji) { return rpcJ('fn_mural_reagir', { p_post: post, p_emoji: emoji }); },
  comentar(post, texto) { return rpcJ('fn_mural_comentar', { p_post: post, p_texto: texto }); },
  apagar(post, comentario = null) { return rpcJ('fn_mural_apagar', { p_post: post, p_comentario: comentario }); },
  denunciar(post) { return rpcJ('fn_mural_denunciar', { p_post: post }); },
  moderar(post, acao) { return rpcJ('fn_mural_moderar', { p_post: post, p_acao: acao }); },
  async avisos(desde) { try { return await rpcJ('fn_mural_avisos', { p_desde: desde }); } catch { return []; } }
};

// Admin ----------------------------------------------------------------
// O time: quem treinou hoje, ranking do mês (só primeiro nome + inicial). Função no banco (migração 009).
export async function comunidade() { const { data, error } = await sb.rpc('fn_comunidade'); if (error) throw error; return data; }
// Avisos com o app fechado (função push, migração 011)
export const push = {
  async chave() { const r = await fetch(C.SUPABASE_URL + '/functions/v1/push', { headers: { apikey: C.SUPABASE_ANON_KEY } }); if (!r.ok) throw new Error('push ' + r.status); return (await r.json()).chave; },
  // Alarme do descanso pelo servidor (iPhone com a tela apagada). Só se este celular está inscrito nos avisos.
  async descanso(d) { const reg = await navigator.serviceWorker?.ready; if (!(await reg?.pushManager?.getSubscription())) return false; const { data: { session } } = await sb.auth.getSession(); if (!session) return false; const r = await fetch(C.SUPABASE_URL + '/functions/v1/push', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ acao: 'descanso', ...d }) }); return r.ok; },
  async cancelarDescanso(id) { const { data: { session } } = await sb.auth.getSession(); if (!session) return; await fetch(C.SUPABASE_URL + '/functions/v1/push', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ acao: 'cancelar_descanso', id }) }).catch(() => {}); },
  async inscreverNativo(token, plataforma) { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(C.SUPABASE_URL + '/functions/v1/push', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify({ acao: 'inscrever_nativo', token, plataforma }) }); if (!r.ok) throw new Error('push ' + r.status); },
  async inscrever(sub) { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(C.SUPABASE_URL + '/functions/v1/push', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify({ acao: 'inscrever', sub }) }); if (!r.ok) throw new Error('push ' + r.status); },
};
// Strava: a função "strava" guarda os tokens; o celular só pede o endereço de autorização, o status e manda o treino pronto.
export const strava = {
  async _post(corpo) { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(C.SUPABASE_URL + '/functions/v1/strava', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify(corpo) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || 'strava ' + r.status), { codigo: j.erro }); return j; },
  status() { return this._post({ acao: 'status' }); },
  url() { return this._post({ acao: 'url' }); },
  desconectar() { return this._post({ acao: 'desconectar' }); },
  enviar(d) { return this._post({ acao: 'enviar', ...d }); }
};
// Garmin: a função "garmin" guarda os tokens e recebe as corridas da Garmin; o celular só pede login, manda o treino e lê as corridas.
// Planilha de corrida passa pelo Igor (migração 033): a aluna pede, ele aprova ou pede ajuste. O aviso sai pela função "push".
const avisoCorrida = async id => { try { const { data: { session } } = await sb.auth.getSession(); await fetch(C.SUPABASE_URL + '/functions/v1/push', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify({ acao: 'corrida', id }) }); } catch { /* o cron de 10 min manda */ } };
export const corridaPedidos = {
  async pedir(cfg, resumo) { const { data: { user } } = await sb.auth.getUser(); const { data, error } = await sb.from('planos_corrida').insert({ aluna_id: user.id, cfg, resumo }).select('id,status').single(); if (error) throw error; avisoCorrida(data.id); return data; },
  async meu(id) { const { data, error } = await sb.from('planos_corrida').select('id,status,cfg,nota_igor,decidido_em').eq('id', id).maybeSingle(); if (error) throw error; return data; },
  async ultimaAprovada() { const { data: { user } } = await sb.auth.getUser(); if (!user) return null; const { data, error } = await sb.from('planos_corrida').select('id,cfg,decidido_em').eq('aluna_id', user.id).eq('status', 'aprovado').order('decidido_em', { ascending: false }).limit(1).maybeSingle(); if (error) throw error; return data; },
  async cancelar(id) { await sb.from('planos_corrida').update({ status: 'cancelado' }).eq('id', id).eq('status', 'aguardando'); },
  // Aba "Planilhas de corrida" do Igor (10/12): a planilha liberada mais recente de cada aluna e as corridas que ela fez
  async ativas() { const { data, error } = await sb.from('planos_corrida').select('id,aluna_id,cfg,resumo,decidido_em,status,profiles!planos_corrida_aluna_id_fkey(id,nome,role,peso_kg,nascimento,sexo,whatsapp)').eq('status', 'aprovado').order('decidido_em', { ascending: false }).limit(300); if (error) throw error; const vistas = new Set(); return (data || []).filter(x => x.profiles?.role !== 'admin' && !vistas.has(x.aluna_id) && vistas.add(x.aluna_id)); },
  async porId(id) { const { data, error } = await sb.from('planos_corrida').select('id,aluna_id,cfg,resumo,decidido_em,status,profiles!planos_corrida_aluna_id_fkey(*)').eq('id', id).maybeSingle(); if (error) throw error; return data; },
  async corridasDe(ids, desde) { if (!ids?.length) return []; const { data, error } = await sb.from('sessoes').select('aluna_id,titulo,finalizada_em,duracao_s').in('aluna_id', ids).ilike('titulo', 'Corrida%').not('finalizada_em', 'is', null).gte('finalizada_em', desde).order('finalizada_em', { ascending: false }).limit(1000); if (error) throw error; return data || []; },
  // Igor
  async pendentes() { const { data, error } = await sb.from('planos_corrida').select('id,aluna_id,cfg,resumo,criado_em,status,profiles!planos_corrida_aluna_id_fkey(*)').eq('status', 'aguardando').order('criado_em'); if (error) throw error; return data || []; },
  async decidir(id, status, nota = null, cfg = null) { const patch = { status, nota_igor: nota || null, decidido_em: new Date().toISOString(), ...(cfg ? { cfg } : {}) }; const { error } = await sb.from('planos_corrida').update(patch).eq('id', id); if (error) throw error; avisoCorrida(id); }
};
export const garmin = {
  async _post(corpo) { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(C.SUPABASE_URL + '/functions/v1/garmin', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify(corpo) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || 'garmin ' + r.status), { codigo: j.erro }); return j; },
  status() { return this._post({ acao: 'status' }); },
  url() { return this._post({ acao: 'url' }); },
  desconectar() { return this._post({ acao: 'desconectar' }); },
  enviar(d) { return this._post({ acao: 'enviar', ...d }); },
  corridas(desde) { return this._post({ acao: 'corridas', desde }); },
  atividades(desde) { return this._post({ acao: 'atividades', desde }); },
  treino(sessao_id) { return this._post({ acao: 'treino', sessao_id }); }
};
// Batimento e kcal lidos no celular (Apple Watch/Health Connect) gravados no treino (migração 032)
export async function salvarRelogio(sessaoId, v) { const { error } = await sb.from('sessoes').update(v).eq('id', sessaoId); if (error) throw error; }
export const precisaVer = f => !!(String(f.comentario || '').trim() || (f.nota != null && f.nota <= 4) || (f.esforco != null && f.esforco >= 9));
// Erros do celular da aluna (migração 035): sem a tabela ainda, só não grava (nunca quebra o app)
export async function registrarErro(e) { try { const { data: { session } } = await sb.auth.getSession(); if (!session) return; await sb.from('erros_app').insert(e); } catch { /* sem sinal ou sem tabela */ } }
export const admin = {
  // Gestão (migração 049, 23/12). Sem a migração, cada tela avisa que ainda não foi ligada e o resto do painel segue igual.
  async nascimentos() { const { data, error } = await sb.from('profiles').select('id,nome,whatsapp,nascimento').eq('ativa', true).eq('role', 'aluna').not('nascimento', 'is', null); if (error) throw error; return data || []; },
  async retencao() { const { data, error } = await sb.rpc('fn_retencao'); if (error) throw error; return data || []; },
  async cargasDe(id) { const { data, error } = await sb.rpc('fn_cargas_aluna', { p_aluna: id }); if (error) throw error; return data || []; },
  async notaDe(id) { const { data, error } = await sb.from('notas_aluna').select('texto').eq('aluna_id', id).maybeSingle(); if (error) throw error; return data?.texto || ''; },
  async salvarNota(id, texto) { const { error } = await sb.from('notas_aluna').upsert({ aluna_id: id, texto, atualizado_em: new Date().toISOString() }); if (error) throw error; },
  async assinaturas() { const { data, error } = await sb.from('assinaturas').select('*').limit(1000); if (error) throw error; return data || []; },
  async assinaturaDe(id) { const { data, error } = await sb.from('assinaturas').select('*').eq('aluna_id', id).maybeSingle(); if (error) throw error; return data; },
  async salvarAssinatura(row) { const { error } = await sb.from('assinaturas').upsert({ ...row, atualizado_em: new Date().toISOString() }); if (error) throw error; },
  async pagosDesde(dia) { const { data, error } = await sb.from('pagamentos_log').select('valor').gte('pago_em', dia).limit(1000); if (error) throw error; return data || []; },
  async pagosDe(id) { const { data, error } = await sb.from('pagamentos_log').select('pago_em,valor').eq('aluna_id', id).order('pago_em', { ascending: false }).limit(12); if (error) throw error; return data || []; },
  async avisos() { const { data, error } = await sb.from('avisos').select('*').order('criado_em', { ascending: false }).limit(60); if (error) throw error; return data || []; },
  async avisoCriar(row) { const { data, error } = await sb.from('avisos').insert(row).select().single(); if (error) throw error; return data; },
  async avisoApagar(id) { const { error } = await sb.from('avisos').delete().eq('id', id); if (error) throw error; },
  async avisosEnviar() { const { data, error } = await sb.functions.invoke('avisos', { body: { acao: 'enviar' } }); if (error) throw error; return data; },
  // Aviso de teste pro celular do próprio Igor (migração 055)
  async avisoTeste() { const { error } = await sb.rpc('fn_aviso_teste'); if (error) throw error; await this.avisosEnviar(); },
  async avisosAlcance() { const { data, error } = await sb.functions.invoke('avisos', { body: { acao: 'alcance' } }); if (error) throw error; return data.ids; },
  async erros(horas = 72) { const { data, error } = await sb.from('erros_app').select('criado_em,msg,onde,tela,versao,aparelho,profiles(nome)').gt('criado_em', new Date(Date.now() - horas * 3600000).toISOString()).order('criado_em', { ascending: false }).limit(300); if (error) throw error; return data || []; },
  // Avaliação postural (só o Igor vê): fotos da evolução dela + achados marcados por ele
  async evolucaoDe(alunaId) { const { data, error } = await sb.from('evolucao').select('*').eq('aluna_id', alunaId).order('data'); if (error) throw error; return data || []; },
  async posturais(alunaId) { const { data, error } = await sb.from('postural').select('*').eq('aluna_id', alunaId).order('created_at', { ascending: false }).limit(20); if (error) throw error; return data || []; },
  async salvarPostural(row) { const { data, error } = await sb.from('postural').insert(row).select().single(); if (error) throw error; return data; },
  // Treinos presenciais registrados com foto (últimos 30 dias), pro Igor conferir a prova
  async presenciais() {
    const desde = new Date(Date.now() - 30 * 86400e3).toISOString(), busca = sel => sb.from('sessoes').select(sel).eq('titulo', 'Treino com o Igor').not('finalizada_em', 'is', null).gte('finalizada_em', desde).order('finalizada_em', { ascending: false }).limit(100);
    let { data, error } = await busca('id,finalizada_em,comentario,foto_path,respondida_em,profiles!sessoes_aluna_id_fkey(nome)');
    if (error && semColuna(error, 'foto_path')) ({ data, error } = await busca('id,finalizada_em,comentario,profiles!sessoes_aluna_id_fkey(nome)'));
    if (error) throw error; return (data || []).map(x => ({ ...x, foto_path: x.foto_path || (/^📸 (\S+)/.exec(x.comentario || '') || [])[1] || null }));
  },
  // Volume (kg × reps das séries com peso) por semana, últimas 6 semanas
  async volumeSemanal(alunaId) {
    const desde = new Date(Date.now() - 42 * 86400e3).toISOString();
    const { data, error } = await sb.from('series').select('kg,reps,sessoes!inner(aluna_id,finalizada_em)').eq('sessoes.aluna_id', alunaId).not('sessoes.finalizada_em', 'is', null).gte('sessoes.finalizada_em', desde).limit(5000);
    if (error) throw error;
    const n = v => { const m = String(v ?? '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : 0; };
    const seg = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toISOString().slice(0, 10); };
    const sem = {}; (data || []).forEach(r => { const v = n(r.kg) * n(r.reps); if (v > 0) { const k = seg(r.sessoes.finalizada_em); sem[k] = (sem[k] || 0) + v; } });
    const out = []; for (let i = 5; i >= 0; i--) { const k = seg(Date.now() - i * 7 * 86400e3); out.push({ semana: k, kg: Math.round(sem[k] || 0) }); } return out;
  },
  // Cadastros novos pelo convite, esperando o Igor liberar (migração 026)
  async aguardando() { const { data, error } = await sb.from('profiles').select('id,nome,whatsapp,created_at,anamnese_em').eq('aguardando', true).order('created_at'); if (error) { if (/aguardando/.test(error.message || '')) return []; throw error; } return data || []; },
  async liberarCadastro(id, plano, planilhaAuto = false, doDesafio = false) { const { error } = await sb.from('profiles').update({ ativa: true, aguardando: false, plano, ...(planilhaAuto ? { planilha_auto: true } : {}), ...(doDesafio ? { desafio_ini: null } : {}) }).eq('id', id); if (error) throw error; },
  // Semana protegida (migração 038): ids de quem protegeu a semana (sem a coluna: ninguém)
  async protegidas(semana) { const { data, error } = await sb.from('profiles').select('id').contains('semanas_protegidas', [semana]); if (error) return []; return (data || []).map(x => x.id); },
  // Desafio grátis (migração 037): quem está fazendo os 21 dias, com quantos treinos fez. Sem a coluna ainda: lista vazia.
  async noDesafio() {
    const { data, error } = await sb.from('profiles').select('id,nome,whatsapp,desafio_ini,created_at,saude,gestacao,desafio_ok_em').not('desafio_ini', 'is', null).eq('ativa', false).order('desafio_ini', { ascending: false }).limit(200);
    if (error) { if (/desafio_ini/.test(error.message || '')) return []; throw error; }
    const l = data || []; if (!l.length) return l;
    const { data: ss } = await sb.from('sessoes').select('aluna_id,finalizada_em,exercicios_feitos').in('aluna_id', l.map(x => x.id)).not('finalizada_em', 'is', null);
    l.forEach(x => { x.treinos = (ss || []).filter(z => z.aluna_id === x.id && (z.exercicios_feitos ?? 0) > 0).length; }); return l;
  },
  // Crítico 31/12: marcou cuidado de saúde no desafio → só treina depois disso (migração 054)
  async liberarSaudeDesafio(id) { const { error } = await sb.from('profiles').update({ desafio_ok_em: new Date().toISOString() }).eq('id', id); if (error) throw error; },
  async setPlanilhaAuto(id, liga) { const { error } = await sb.from('profiles').update({ planilha_auto: !!liga, ...(liga ? { plano: 'basico' } : {}) }).eq('id', id); if (error) throw error; },
  // Só um modelo por "Planilha Nx · local": antes de marcar este, desmarca o que estava com a mesma marca
  async liberaMarcaPlanilha(mk, id) { let q = sb.from('modelos_treino').update({ planilha_dias: null }).eq('planilha_dias', mk.planilha_dias).eq('planilha_local', mk.planilha_local).eq('planilha_tipo', mk.planilha_tipo); if (id) q = q.neq('id', id); const { error } = await q; if (error) throw error; },
  async dispensarCadastro(id) { const { error } = await sb.from('profiles').update({ aguardando: false }).eq('id', id); if (error) throw error; },
  async alunas() { const { data, error } = await sb.from('v_alunas_status').select('*').order('nome'); if (error) throw error; return data; },
  // Treinos com comentário dela OU nota baixa (≤ 4) / esforço no limite (≥ 9) sem texto: sem tempo de escrever,
  // a nota é o sinal. Os sem resposta vêm primeiro (nenhum some da lista por ser antigo).
  async feedbacks() {
    const base = 'id,aluna_id,titulo,finalizada_em,esforco,nota,comentario,resposta_igor,exercicios_feitos,exercicios_total,duracao_s,profiles!sessoes_aluna_id_fkey(nome,plano)', comResp = base + ',resposta_aluna,resposta_aluna_em,resposta_aluna_lida_em,fc_media,kcal_relogio';
    const sinal = 'comentario.not.is.null,nota.lte.4,esforco.gte.9';
    const busca = sel => Promise.all([
      sb.from('sessoes').select(sel).not('finalizada_em', 'is', null).or(sinal).is('resposta_igor', null).is('respondida_em', null).order('finalizada_em', { ascending: true }).limit(200), // 27/12: resolvido sem resposta (respondida_em sem resposta_igor) sai da lista
      sb.from('sessoes').select(sel).not('finalizada_em', 'is', null).or(sinal).not('resposta_igor', 'is', null).order('finalizada_em', { ascending: false }).limit(10),
      // resposta dela que o Igor ainda não viu, mesmo num treino antigo (fora dos 10 últimos)
      sel === base ? Promise.resolve({ data: [] }) : sb.from('sessoes').select(sel).not('resposta_aluna', 'is', null).is('resposta_aluna_lida_em', null).order('resposta_aluna_em', { ascending: false }).limit(50)]);
    let [abertos, respondidos, delas] = await busca(temResposta === false ? base : comResp);
    if (abertos.error && (semColuna(abertos.error, 'resposta_aluna') || semColuna(abertos.error, 'fc_media') || semColuna(abertos.error, 'kcal_relogio'))) { temResposta = false; [abertos, respondidos, delas] = await busca(base); }
    if (abertos.error) throw abertos.error;
    const vistos = new Set(), todos = [...(delas.data || []), ...(abertos.data || []), ...(respondidos.data || [])].filter(f => !vistos.has(f.id) && vistos.add(f.id));
    return todos.filter(f => f.resposta_aluna || precisaVer(f));
  },
  // Igor marca a resposta da aluna como vista (sai do "pra ler")
  async marcarRespostaLida(sessaoId) { const { error } = await sb.rpc('marcar_resposta_aluna_lida', { p_sessao: sessaoId }); if (error) throw error; },
  // Confere que gravou (o banco pode recusar em silêncio e devolver 0 linhas): sem isso o painel dizia "Respondido ✓" e o feedback voltava
  async responder(sessaoId, texto) { const { data, error } = await sb.from('sessoes').update({ resposta_igor: texto, respondida_em: new Date().toISOString() }).eq('id', sessaoId).select('id'); if (error) throw error; if (!data?.length) throw new Error('Não consegui salvar a resposta. Sai e entra de novo no painel e tenta outra vez.'); },
  // 👏 em vários de uma vez (só nos que ainda não têm resposta, pra não apagar uma resposta escrita)
  // 27/12 (igual ao Resolver do Mfit): tira da lista sem mandar nada pra aluna (marca a hora, resposta fica vazia)
  async resolver(ids) { if (!ids?.length) return; const { data, error } = await sb.from('sessoes').update({ respondida_em: new Date().toISOString() }).in('id', ids).is('resposta_igor', null).select('id'); if (error) throw error; if (!data?.length) throw new Error('Não consegui resolver. Sai e entra de novo no painel e tenta outra vez.'); },
  async aplaudir(ids) { if (!ids?.length) return; const { data, error } = await sb.from('sessoes').update({ resposta_igor: '👏', respondida_em: new Date().toISOString() }).in('id', ids).is('resposta_igor', null).select('id'); if (error) throw error; if (!data?.length) throw new Error('Não consegui salvar as palmas. Sai e entra de novo no painel e tenta outra vez.'); },
  async anamneses() { const { data } = await sb.from('profiles').select('id,nome,whatsapp,objetivo,sexo,horario,academia_tipo,equipamento,cardio,evita,ciclo,dias_semana,tempo_treino_min,local_treino,experiencia,foco,incomoda,limitacoes,saude,gestacao,sono_estresse,atividade,nascimento,nutri,desistiu,peso_kg,altura_m,anamnese_em,created_at,nutri_kcal').eq('role', 'aluna').order('created_at', { ascending: false }).limit(500); return data || []; },
  async planoDe(alunaId, slot = 1) {
    const { data } = await sb.from('planos').select('id,mes,slot,titulo,inicio,fim,treinos(id,letra,nome,ordem,exercicios(*))').eq('aluna_id', alunaId).eq('slot', slot).order('mes', { ascending: false }).limit(1);
    return data?.[0] || null;
  },
  // Perfil da aluna no painel (07/12, igual ao Mfit): a ficha dela e os últimos treinos com nota e comentário
  async perfilAluna(alunaId) {
    const [pf, ss] = await Promise.all([
      sb.from('profiles').select('*').eq('id', alunaId).maybeSingle(),
      sb.from('sessoes').select('id,titulo,finalizada_em,nota,esforco,comentario,duracao_s,exercicios_feitos,exercicios_total,resposta_igor').eq('aluna_id', alunaId).not('finalizada_em', 'is', null).order('finalizada_em', { ascending: false }).limit(20)
    ]); if (pf.error) throw pf.error;
    return { perfil: pf.data || {}, sessoes: ss.data || [] };
  },
  // Rotinas da aluna (06/12, pedido do Igor: tela igual à do Mfit no painel): todos os planos dela, com os treinos, e o objetivo/nível da ficha
  async rotinasDe(alunaId) {
    const [r, pf] = await Promise.all([
      sb.from('planos').select('id,mes,slot,titulo,inicio,fim,treinos(id,letra,nome)').eq('aluna_id', alunaId).order('mes', { ascending: false }),
      sb.from('profiles').select('objetivo,experiencia').eq('id', alunaId).maybeSingle()
    ]); if (r.error) throw r.error;
    return { planos: r.data || [], perfil: pf.data || {} };
  },
  async planoPorId(id) { const { data, error } = await sb.from('planos').select('id,mes,slot,titulo,inicio,fim,treinos(id,letra,nome,ordem,duracao_min,exercicios(*))').eq('id', id).maybeSingle(); if (error) throw error; return data; },
  // As planilhas dela (até 3): a mais recente de cada slot, pro seletor do editor
  async planilhasDe(alunaId) {
    const { data, error } = await sb.from('planos').select('id,mes,slot,titulo,inicio,fim').eq('aluna_id', alunaId).order('mes', { ascending: false }); if (error) throw error;
    const m = new Map(); (data || []).forEach(x => { if (!m.has(x.slot || 1)) m.set(x.slot || 1, x); }); return [...m.values()].sort((a, b) => a.slot - b.slot);
  },
  async salvarPlano(alunaId, mesStr, treinos, datas = {}) {
    // treinos: [{letra,nome,duracao_min,exercicios:[{nome,series,reps,descanso_s,video_url,dica,alternativa}]}]; datas.slot (1-3) e datas.titulo = qual planilha
    // 15/12: começo no futuro = treino programado; mes vira a própria data de início, pra não sobrescrever o treino atual do mesmo mês
    if (datas.inicio && datas.inicio > hojeLocal()) mesStr = datas.inicio;
    const { data: plano, error } = await sb.from('planos').upsert({ aluna_id: alunaId, mes: mesStr, slot: datas.slot || 1, titulo: datas.titulo || null, inicio: datas.inicio || null, fim: datas.fim || null, visto_em: null }, { onConflict: 'aluna_id,mes,slot' }).select().single();
    if (error) throw error;
    await sb.from('treinos').delete().eq('plano_id', plano.id);
    for (const [i, t] of treinos.entries()) {
      const { data: tr, error: e2 } = await sb.from('treinos').insert({ plano_id: plano.id, letra: t.letra, nome: t.nome, duracao_min: t.duracao_min || 40, ordem: i }).select().single();
      if (e2) throw e2;
      const exs = t.exercicios.map((e, j) => ({ treino_id: tr.id, ordem: j + 1, ...e }));
      if (exs.length) { const { error: e3 } = await sb.from('exercicios').insert(exs); if (e3) throw e3; }
    }
    return plano;
  },
  // Atualizações (igual ao Mfit): último treino de cada aluna com o vencimento. visto_em = "marcar como lida"
  async vencimentos() { const { data, error } = await sb.from('planos').select('id,aluna_id,mes,slot,titulo,inicio,fim,visto_em').order('mes', { ascending: false }); if (error) throw error; const vistas = new Set(); return (data || []).filter(p => { const k = p.aluna_id + ':' + (p.slot || 1); return !vistas.has(k) && vistas.add(k); }); },
  async marcarVisto(planoId, visto) { const { error } = await sb.from('planos').update({ visto_em: visto ? new Date().toISOString() : null }).eq('id', planoId); if (error) throw error; },
  async publicarRecado(texto, midia_url) { const { error } = await sb.from('recados').insert({ texto, midia_url }); if (error) throw error; },
  async setNutri(id, kcal) { const { error } = await sb.from('profiles').update({ nutri_kcal: kcal, nutri_em: kcal == null ? null : new Date().toISOString() }).eq('id', id); if (error) throw error; }, // Nutri do Time (09/12): null = sem plano, 0 = individual com a Laura
  async setAtiva(id, ativa) { const { error } = await sb.from('profiles').update({ ativa }).eq('id', id); if (error) throw error; },
  // Pedir a anamnese de novo (reavaliação): apaga só a data. As respostas ficam, e no próximo acesso ela abre na tela de conferir.
  async pedirAnamnese(id) { const { error } = await sb.from('profiles').update({ anamnese_em: null }).eq('id', id); if (error) throw error; },
  // Bibliotecas do Igor (exercícios e treinos-modelo)
  async libExercicios() { const { data, error } = await sb.from('biblioteca_exercicios').select('*').order('nome'); if (error) throw error; return data || []; },
  async salvarExercicioLib(row) { row = { ...row, updated_at: new Date().toISOString() }; const q = row.id ? sb.from('biblioteca_exercicios').update(row).eq('id', row.id) : sb.from('biblioteca_exercicios').insert(row); const { data, error } = await q.select().single(); if (error) throw error; return data; },
  // Foto/vídeo do exercício enviado pelo Igor: bucket público "exercicios-midia" (migração 021)
  async enviarMidiaExercicio(file, nome) {
    const ext = (file.name.split('.').pop() || (file.type.split('/')[1] || 'bin')).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
    const slug = String(nome || 'exercicio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'exercicio';
    const path = `${slug}-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from('exercicios-midia').upload(path, file, { contentType: file.type || undefined, upsert: false, cacheControl: '31536000' });
    if (error) throw error;
    return sb.storage.from('exercicios-midia').getPublicUrl(path).data.publicUrl;
  },
  async apagarExercicioLib(id) { const { error } = await sb.from('biblioteca_exercicios').delete().eq('id', id); if (error) throw error; },
  // vídeo novo na biblioteca: entra nos treinos das alunas que ainda estão sem vídeo nesse exercício
  async videoNosTreinos(nome, video_url) { const { data, error } = await sb.from('exercicios').update({ video_url }).ilike('nome', nome).is('video_url', null).select('id'); if (error) throw error; return (data || []).length; },
  async modelos() { const { data, error } = await sb.from('modelos_treino').select('*').order('updated_at', { ascending: false }); if (error) throw error; return data || []; },
  async salvarModelo(row) { row = { ...row, updated_at: new Date().toISOString() }; const q = row.id ? sb.from('modelos_treino').update(row).eq('id', row.id) : sb.from('modelos_treino').insert(row); const { data, error } = await q.select().single(); if (error) throw error; return data; },
  async apagarModelo(id) { const { error } = await sb.from('modelos_treino').delete().eq('id', id); if (error) throw error; }
};

// Tira-dúvidas (IA). A conversa com a IA acontece na função do servidor "assistente".
// Tradução do conteúdo do Igor pra outra língua (IA no servidor, guardada no banco). Só logada.
export async function traduzir(id, textos) {
  const { data: { session } } = await sb.auth.getSession(); if (!session) return null;
  const r = await fetch(`${C.SUPABASE_URL}/functions/v1/assistente`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ acao: 'traduzir', idioma: id, textos }) });
  if (!r.ok) return null; return (await r.json()).traducoes || null;
}
export const assistente = {
  async historico(alunaId) {
    const { data, error } = await sb.from('assistente_msgs').select('papel,texto,created_at').eq('aluna_id', alunaId).order('created_at', { ascending: false }).limit(30);
    if (error || !data) return LS.get('chat', []); // sem sinal: a conversa que estava no celular
    const h = data.reverse(); LS.set('chat', h); return h;
  },
  async perguntar(texto, contexto) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${C.SUPABASE_URL}/functions/v1/assistente`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}`, apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ texto, contexto, idioma: idioma() }) }); // a IA responde no idioma do app
    const j = await r.json().catch(() => ({}));
    if (!j.resposta) throw new Error(j.erro || 'falhou');
    return j;
  },
  async duvidasRecentes() { // painel do Igor
    const { data } = await sb.from('assistente_msgs').select('texto,created_at,aluna_id,profiles(nome)').eq('papel', 'user').order('created_at', { ascending: false }).limit(25);
    return data || [];
  }
};
// Alunos presenciais (migração 046): só o Igor. Aulas, encaixes, fechamento e agenda do Google.
const ok1 = ({ data, error }) => { if (error) throw error; return data; };
export const presencial = {
  async gerar() { return ok1(await sb.rpc('fn_presencial_gerar')); },
  async alunos() { return ok1(await sb.from('presencial_alunos').select('*,presencial_horarios(dow,hora)').order('nome')) || []; },
  async aulas(ini, fim) { return ok1(await sb.from('presencial_aulas').select('id,aluno_id,dia,hora,status,encaixe_de,treino').gte('dia', ini).lte('dia', fim).neq('status', 'cancelada').order('dia').order('hora').limit(1000)) || []; },
  async marcar(id, status) { ok1(await sb.from('presencial_aulas').update({ status }).eq('id', id).select('id').single()); },
  async anotar(id, treino) { ok1(await sb.from('presencial_aulas').update({ treino: treino || null }).eq('id', id).select('id').single()); },
  async encaixar(vaga, aluno) { return ok1(await sb.rpc('fn_presencial_encaixar', { p_vaga: vaga, p_aluno: aluno })); },
  async salvar(p) { return ok1(await sb.rpc('fn_presencial_salvar', { p })); },
  async pagamentos(mes) { return ok1(await sb.from('presencial_pagamentos').select('*').eq('mes', mes)) || []; },
  async pagar(aluno_id, mes, valor) { ok1(await sb.from('presencial_pagamentos').upsert({ aluno_id, mes, valor })); },
  async desfazerPago(aluno_id, mes) { ok1(await sb.from('presencial_pagamentos').delete().eq('aluno_id', aluno_id).eq('mes', mes)); },
  async agenda() { const { data, error } = await sb.functions.invoke('agenda', { body: {} }); if (error) throw error; return data; }
};
