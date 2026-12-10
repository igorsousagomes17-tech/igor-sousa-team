// PLANO DE CORRIDA (estilo Runna) — programa extra opcional, liberado nos dois planos.
// A aluna escolhe a meta (5, 10 ou 21 km), quantos dias corre na semana e a data da prova (opcional).
// O ritmo (pace) de cada treino sai de um teste ou de um tempo recente dela (VDOT de Daniels & Gilbert)
// e é recalculado quando ela faz um teste novo ou registra a prova. Sem tempo nenhum, o treino vai por esforço.
// Regras e fontes em docs/metodologia/corrida.md. O treino do dia é guiado por TEMPO (sem GPS):
// o app avisa a troca de bloco e o ritmo alvo; a distância de verdade fica no relógio/Strava dela.
import { $, $$, esc, beep } from './ui.js';
import { t, tp, dec } from './i18n.js';
import { basalHora } from './kcal.js';

// VDOT --------------------------------------------------------------------------------------
// Daniels & Gilbert (1979): VO2 de uma velocidade (m/min) e % do VO2máx sustentável por t minutos.
const vo2De = v => -4.60 + 0.182258 * v + 0.000104 * v * v;
const fracDe = min => 0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);
const velDe = vo2 => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (4.60 + vo2))) / (2 * 0.000104);
// VDOT de uma corrida (km, segundos). Fora de faixa razoável: null (tempo digitado errado).
export function vdotDe(km, seg) {
  if (!(km >= 1 && km <= 43) || !(seg > 0)) return null;
  const min = seg / 60, v = km * 1000 / min; if (v < 90 || v > 400) return null; // entre ~11:00/km e 2:30/km
  const x = vo2De(v) / fracDe(min); return x >= 15 && x <= 85 ? Math.round(x * 10) / 10 : null;
}
// Tempo previsto (s) pra uma distância com esse VDOT (busca binária)
export function previsao(vdot, km) {
  let a = km * 120, b = km * 900; // 2:00/km a 15:00/km
  for (let k = 0; k < 50; k++) { const m = (a + b) / 2, v = km * 1000 / (m / 60); if (vo2De(v) / fracDe(m / 60) > vdot) a = m; else b = m; }
  return Math.round((a + b) / 2);
}
// Zonas: fração do VDOT de cada ritmo (Daniels). Sem VDOT, cada zona vai pela sensação.
export const ZONAS = {
  caminhada: { nome: 'Caminhada', sens: 'Caminhada rápida, respirando fundo pra recuperar.' },
  trote: { nome: 'Trote', f: [0.58, 0.64], sens: 'Bem leve, só pra soltar e recuperar.' },
  leve: { nome: 'Leve', f: [0.62, 0.70], sens: 'Leve: dá pra conversar frases inteiras.' },
  moderado: { nome: 'Moderado', f: [0.78, 0.81], sens: 'Moderado: dá pra falar frases curtas.' },
  meia: { nome: 'Ritmo de meia', f: [0.83, 0.85], sens: 'Firme e constante: dá pra falar poucas palavras.' },
  limiar: { nome: 'Limiar', f: [0.86, 0.89], sens: 'Forte controlado: duas ou três palavras por vez.' },
  intervalo: { nome: 'Forte', f: [0.95, 0.99], sens: 'Forte: quase sem conseguir falar.' },
  tiro: { nome: 'Tiro', f: [1.03, 1.08], sens: 'Rápido e solto, curtinho. Sem travar o corpo.' },
  prova: { nome: 'Prova', sens: 'Ritmo de prova: o mesmo do começo ao fim.' }
};
const paceDeFrac = (vdot, f) => 60000 / velDe(vdot * f); // segundos por km
// Ritmo alvo [rápido, lento] em s/km. Prova usa a previsão da meta.
export function ritmo(vdot, zona, km) {
  if (!vdot) return null;
  if (zona === 'prova' && km) { const p = previsao(vdot, km) / km; return [p - 3, p + 3]; }
  const z = ZONAS[zona]; if (!z?.f) return null;
  return [Math.round(paceDeFrac(vdot, z.f[1])), Math.round(paceDeFrac(vdot, z.f[0]))];
}
export const fmtPace = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const fmtTempo = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
// "30:00", "1:52:10", "28" (minutos) → segundos
export function lerTempo(txt) {
  const p = String(txt || '').trim().replace(/[^\d:]/g, '').split(':').filter(x => x !== '').map(Number); if (!p.length || p.some(isNaN)) return null;
  if (p.length === 1) return p[0] * 60; if (p.length === 2) return p[0] * 60 + p[1]; return p[0] * 3600 + p[1] * 60 + p[2];
}

// METAS -------------------------------------------------------------------------------------
export const METAS = {
  '5k': { km: 5, nome: '5 km', min: 6, padrao: 8, longo: [30, 50], leve: [25, 35] },
  '10k': { km: 10, nome: '10 km', min: 8, padrao: 10, longo: [40, 75], leve: [25, 40] },
  '21k': { km: 21.0975, nome: '21 km', min: 10, padrao: 12, longo: [50, 115], leve: [30, 50] }
};
export const MAX_SEMANAS = 16;
// Semanas até a prova (conta a semana da prova). Sem data: o padrão da meta.
export function semanasAte(prova, hoje = new Date()) {
  if (!prova) return null; const d = new Date(prova + 'T12:00:00'); if (isNaN(d)) return null;
  return Math.ceil((d - segundaDe(hoje)) / (7 * 86400000));
}
export function segundaDe(d = new Date()) { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

// GERADOR -----------------------------------------------------------------------------------
const B = (nome, min, zona, dica, nv) => ({ nome, seg: Math.round(min * 60), zona, dica, ...(nv ? { nv } : {}) });
// Nome em português com as partes preenchidas (título que vai pro histórico/painel do Igor)
export const nomePt = x => String(x.nome).replace(/\{(\w+)\}/g, (m, k) => x.nv?.[k] ?? m);
export const nomeT = x => t(x.nome, x.nv && Object.fromEntries(Object.entries(x.nv).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v])));
const rep = (n, ...bl) => Array.from({ length: n }, () => bl.map(b => ({ ...b }))).flat();
const r5 = x => Math.max(5, Math.round(x / 5) * 5);
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const aquece = (m = 10) => B('Aquecimento', m, 'leve', 'Começa devagar. Os primeiros minutos são pra o corpo esquentar.');
const desaquece = (m = 8) => B('Desaquecimento', m, 'trote', 'Solta o ritmo. Pode terminar caminhando.');

export function fase(w, n, meta) {
  if (w === n - 1) return 'prova';
  if (meta === '21k' && w === n - 2 && n >= 10) return 'polimento';
  if (w === n - 2) return 'polimento';
  if (w < Math.round(n * 0.4)) return 'base';
  if (w < n - 3) return 'construcao';
  return 'pico';
}
export const FASES = {
  base: { nome: 'Base', txt: 'Construir o fôlego: quase tudo leve, com acelerações curtas.' },
  construcao: { nome: 'Construção', txt: 'Entram os treinos de ritmo: limiar e tiros controlados.' },
  pico: { nome: 'Pico', txt: 'Semanas mais fortes, com treino no ritmo da prova.' },
  polimento: { nome: 'Semana leve antes da prova', txt: 'Menos volume pra chegar descansada e afiada.' },
  prova: { nome: 'Semana da prova', txt: 'Treino curto, sono em dia e confiança. Agora é aproveitar.' }
};
// Semana de alívio a cada 4 (volume 80%): o corpo absorve o treino
const alivio = (w, f) => (w + 1) % 4 === 0 && (f === 'base' || f === 'construcao' || f === 'pico');

// Corre/caminha pra quem ainda não corre 20 min seguidos (progressão estilo "do sofá aos 5 km")
const CC = [[1, 2, 8], [2, 2, 6], [3, 2, 5], [4, 2, 4], [5, 2, 4], [6, 1, 4], [8, 2, 3], [10, 2, 2], [12, 1, 2], [15, 1, 2], [20, 0, 1], [25, 0, 1], [30, 0, 1]];
export const SEMANAS_COMECO = 10;
function correCaminha(w, n) {
  // Sobe no máximo um degrau por semana; com prazo longo, chega nos 30 min contínuos antes da prova
  const st = CC[Math.min(CC.length - 1, w, Math.round(w * (CC.length - 1) / Math.max(1, n - 2)))];
  const [corre, anda, vezes] = st;
  const blocos = [B('Caminhada de aquecimento', 5, 'caminhada', 'Caminha firme, balançando os braços.')];
  for (let k = 0; k < vezes; k++) { blocos.push(B('Corre', corre, 'leve', 'Corre bem devagar: se não der pra conversar, diminui.')); if (anda && k < vezes - 1) blocos.push(B('Caminha', anda, 'caminhada', 'Caminha e recupera o fôlego.')); }
  if (!anda) blocos[1] = B('Corrida contínua', corre, 'leve', 'Bem devagar e sem parar. Se precisar, caminha 1 min e volta.');
  blocos.push(B('Caminhada final', 5, 'caminhada', 'Caminha soltando as pernas.'));
  return { tipo: 'leve', nome: anda ? 'Corre {a} min / caminha {b} min' : 'Corrida contínua {a} min', nv: { a: corre, b: anda }, blocos };
}

function qualidade(f, meta, w, n, k, deload) {
  const p = w / Math.max(1, n - 2), d = deload ? 0.8 : 1;
  if (f === 'base') return { tipo: 'qualidade', nome: 'Leve + acelerações', blocos: [B('Corrida leve', r5(lerp(20, 30, p) * d), 'leve', 'Leve de verdade: é aqui que o fôlego cresce.'), ...rep(6, B('Aceleração', 20 / 60, 'tiro', 'Acelera solto por 20 s.'), B('Trote', 100 / 60, 'trote', 'Recupera trotando.')), desaquece(5)] };
  if (f === 'polimento' || f === 'prova') return { tipo: 'qualidade', nome: 'Ritmo de prova curto', blocos: [aquece(), ...rep(f === 'prova' ? 3 : 4, B('Ritmo de prova', meta === '5k' ? 2 : 3, 'prova', 'Sente o ritmo da prova: confortável e firme.'), B('Trote', 2, 'trote', 'Recupera.')), desaquece(6)] };
  // construção e pico: alterna limiar e tiros (k = qual sessão de qualidade da semana)
  const limiar = (w + k) % 2 === 0;
  if (f === 'pico' && !limiar) {
    if (meta === '5k') return { tipo: 'qualidade', nome: 'Tiros longos', blocos: [aquece(), ...rep(deload ? 4 : 5, B('Forte', 4, 'intervalo', 'Forte e igual em todos os tiros.'), B('Trote', 2.5, 'trote', 'Recupera trotando, sem parar.')), desaquece()] };
    if (meta === '10k') return { tipo: 'qualidade', nome: 'Limiar longo', blocos: [aquece(), B('Limiar', deload ? 10 : 12, 'limiar', 'Forte controlado, constante.'), B('Trote', 3, 'trote', 'Recupera.'), B('Limiar', deload ? 8 : 12, 'limiar', 'Mesmo ritmo do primeiro.'), desaquece()] };
    return { tipo: 'qualidade', nome: 'Ritmo de meia', blocos: [aquece(), ...rep(deload ? 2 : 3, B('Ritmo de meia', 10, 'meia', 'O ritmo que você vai segurar na prova.'), B('Trote', 2, 'trote', 'Recupera.')), desaquece()] };
  }
  if (limiar) {
    const reps = Math.round(lerp(3, 4, p)), m = Math.round(lerp(5, 8, p));
    return { tipo: 'qualidade', nome: 'Limiar', blocos: [aquece(), ...rep(deload ? reps - 1 : reps, B('Limiar', m, 'limiar', 'Forte controlado: dá pra falar duas ou três palavras.'), B('Trote', 1, 'trote', 'Recupera trotando.')), desaquece()] };
  }
  const reps = Math.round(lerp(4, 6, p));
  return { tipo: 'qualidade', nome: 'Tiros de 3 min', blocos: [aquece(), ...rep(deload ? reps - 1 : reps, B('Forte', 3, 'intervalo', 'Forte, mas igual do 1º ao último.'), B('Trote', 2, 'trote', 'Recupera trotando.')), desaquece()] };
}

function leve(f, meta, w, n, deload) {
  const M = METAS[meta], p = w / Math.max(1, n - 2), d = deload ? 0.8 : f === 'polimento' ? 0.7 : f === 'prova' ? 0.6 : 1;
  return { tipo: 'leve', nome: 'Corrida leve', blocos: [B('Corrida leve', r5(lerp(M.leve[0], M.leve[1], p) * d), 'leve', 'Leve de verdade: se não der pra conversar, diminui.')] };
}
function longao(f, meta, w, n, deload) {
  const M = METAS[meta], p = w / Math.max(1, n - 3), d = deload ? 0.8 : f === 'polimento' ? 0.6 : 1, min = Math.min(120, r5(lerp(M.longo[0], M.longo[1], p) * d));
  // No pico da meia, os últimos minutos do longão vão no ritmo de meia (treina o fim da prova)
  if (meta === '21k' && f === 'pico' && !deload) return { tipo: 'longao', nome: 'Longão com final forte', blocos: [B('Longão leve', min - 20, 'leve', 'Leve e constante. Leva água se passar de 60 min.'), B('Final no ritmo de meia', 20, 'meia', 'Termina firme, no ritmo da prova.')] };
  return { tipo: 'longao', nome: 'Longão', blocos: [B('Longão leve', min, 'leve', min >= 60 ? 'Leve e constante. Leva água e um gel ou fruta se passar de 75 min.' : 'Leve e constante. O objetivo é o tempo, não a velocidade.')] };
}
const teste = (vdot) => ({ tipo: 'teste', nome: 'Teste de 3 km', blocos: [aquece(10), B('Teste: 3 km', (vdot ? previsao(vdot, 3) : 18 * 60) / 60, 'intervalo', 'O mais rápido que você consegue manter os 3 km inteiros. Marca o tempo no relógio ou no celular.'), desaquece(5)] });
const prova = (meta, vdot, comeco) => {
  const M = METAS[meta], est = vdot ? previsao(vdot, M.km) : (comeco ? 8.5 : 7) * 60 * M.km;
  return { tipo: 'prova', nome: 'Prova: {k}', nv: { k: M.nome }, blocos: [B('Aquecimento leve', 8, 'leve', 'Trote leve e 3 acelerações curtas. Nada de cansar antes da largada.'), B('Prova: {k}', est / 60, 'prova', 'Começa contida nos primeiros quilômetros. Se sobrar, acelera no fim.', { k: M.nome })] };
};

// Plano inteiro. cfg = { meta, dias (2–4), semanas, vdot, comeco }
export function gerarPlano(cfg) {
  if (cfg.v === 2) return gerarPlano2(cfg); // planilha (29/11/2026)
  const meta = METAS[cfg.meta] ? cfg.meta : '5k', n = Math.max(4, Math.min(MAX_SEMANAS, cfg.semanas || (cfg.comeco && meta === '5k' ? SEMANAS_COMECO : METAS[meta].padrao))), dias = Math.max(2, Math.min(4, cfg.dias || 3));
  const comeco = !!cfg.comeco && meta === '5k', vdot = comeco ? null : cfg.vdot || null, semanas = [];
  for (let w = 0; w < n; w++) {
    const f = fase(w, n, meta), dl = alivio(w, f); let s;
    if (comeco) {
      s = Array.from({ length: dias }, (_, j) => correCaminha(w, n));
      if (f === 'prova') s[s.length - 1] = prova(meta, null, true);
    } else {
      const q1 = w === 3 && n >= 8 ? teste(vdot) : qualidade(f, meta, w, n, 0, dl), lv = leve(f, meta, w, n, dl), lg = longao(f, meta, w, n, dl);
      s = dias === 2 ? [q1, lg] : dias === 3 ? [q1, lv, lg] : [q1, lv, f === 'base' || f === 'polimento' ? leve(f, meta, w, n, dl) : qualidade(f, meta, w, n, 1, dl), lg];
      if (f === 'prova') { s = dias === 2 ? [qualidade(f, meta, w, n, 0, false)] : [qualidade(f, meta, w, n, 0, false), leve(f, meta, w, n, false)]; s.push(prova(meta, vdot)); }
    }
    semanas.push({ n: w, fase: f, alivio: dl, sessoes: s.map((x, j) => ({ ...x, id: `c${w}-${j}`, sem: w, ordem: j, min: Math.round(x.blocos.reduce((a, b) => a + b.seg, 0) / 60) })) });
  }
  return { meta, km: METAS[meta].km, n, dias, comeco, vdot, semanas };
}

// Semana em que ela está (0 = 1ª), a partir da segunda-feira em que começou
export const semanaAtual = (inicio, hoje = new Date()) => Math.floor((segundaDe(hoje) - segundaDe(new Date(inicio + 'T12:00:00'))) / (7 * 86400000));
// Próxima sessão: a 1ª não feita da semana atual (se a semana acabou, a 1ª da próxima)
export function proxima(plano, inicio, feitos = {}, hoje = new Date()) {
  const w = Math.max(0, Math.min(plano.n - 1, semanaAtual(inicio, hoje)));
  for (let k = w; k < plano.n; k++) { const s = plano.semanas[k].sessoes.find(x => !feitos[x.id]); if (s) return s; }
  return null;
}
export const sessaoPorId = (plano, id) => plano.semanas.flatMap(s => s.sessoes).find(x => x.id === id) || null;

// KCAL --------------------------------------------------------------------------------------
// ACSM: corrida VO2 = 0,2·v + 3,5; caminhada VO2 = 0,1·v + 3,5 (v em m/min). MET = VO2/3,5. Sem VDOT: velocidade típica da zona.
const VEL = { caminhada: 95, trote: 125, leve: 135, longao: 140, moderado: 150, meia: 160, limiar: 165, intervalo: 180, tiro: 200, prova: 160 };
function metBloco(b, vdot, km) {
  if (b.zona === 'caminhada') return (0.1 * VEL.caminhada + 3.5) / 3.5;
  const r = b.pace || ritmo(vdot, b.zona, km), v = r ? 60000 / ((r[0] + r[1]) / 2) : VEL[b.zona] || 135;
  return (0.2 * v + 3.5) / 3.5;
}
export function kcalSessao(perfil, s, vdot, km, segFeitos = null) {
  const bh = basalHora(perfil); if (!bh) return null; let rest = segFeitos ?? Infinity, k = 0;
  for (const b of s.blocos) { const x = Math.min(b.seg, rest); if (x <= 0) break; k += bh * metBloco(b, vdot, km) * x / 3600; rest -= x; }
  return Math.max(5, Math.round(k / 5) * 5);
}

// TELAS -------------------------------------------------------------------------------------
const nomeZona = z => t(ZONAS[z]?.nome || z);
export function alvo(b, vdot, km) {
  const r = b.pace || ritmo(vdot, b.zona, km), d = b.km ? `${dec(String(b.km))} km · ` : '';
  return r ? `${d}${fmtPace(r[0])}–${fmtPace(r[1])} /km` : d + t(ZONAS[b.zona]?.sens || '');
}
const COR = { caminhada: '#3a3a40', trote: '#4a4a52', leve: '#6a6a72', longao: '#7a7a82', moderado: '#a84a0a', meia: '#c75a0c', limiar: '#e0650d', intervalo: '#ff6a00', tiro: '#ff8a30', prova: '#ff6a00' };
const ALT = { caminhada: 6, trote: 9, leve: 13, longao: 15, moderado: 18, meia: 21, limiar: 24, intervalo: 30, tiro: 34, prova: 26 };
export const trilha = (s, grande) => `<div class="spin-trilha ${grande ? 'grande' : ''}" ${grande ? 'id="cTrilha"' : 'aria-hidden="true"'}>${s.blocos.map(b => `<i style="flex:${b.seg};height:${ALT[b.zona] || 12}px;background:${COR[b.zona] || '#555'}"></i>`).join('')}</div>`;

export function htmlPlayer(s, cfg, perfil) {
  const k = kcalSessao(perfil, s, cfg.vdot, METAS[cfg.meta]?.km);
  return `<div class="card hero" style="color:#1a0d00"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00" id="cZona">${t('Pronta?')}</span>
    <h1 id="cNome" style="font-size:clamp(1.6rem,8vw,2.3rem);line-height:1.08;margin:8px 0 4px;color:#1a0d00">${esc(nomeT(s))}</h1>
    <p style="font-weight:700;font-size:1.15rem" id="cAlvo">${t('Toca em começar quando estiver na rua ou na esteira.')}</p></div>
  <p class="muted" id="cDica">${t('O app avisa com apito cada troca de ritmo. Deixa o som ligado.')}</p>
  <div class="row" style="gap:10px"><div class="card" style="flex:1;padding:10px 12px"><p class="muted small">${t('Tempo do bloco')}</p><b class="spin-big" id="cTempo">0:00</b></div><div class="card" style="flex:1;padding:10px 12px"><p class="muted small">${t('Total')}</p><b class="spin-big" id="cTot">0:00</b></div></div>
  <div class="spin-barra"><i id="cProg"></i></div>
  <p class="muted small" id="cProx"></p>
  ${trilha(s, true)}
  <p class="muted small center">${t('Treino de {n} min', { n: s.min })}${k ? ` · ~${t('{n} kcal', { n: k })}` : ''} · ${tp(s.blocos.length, '{n} bloco', '{n} blocos')}</p>
  <div class="row" style="gap:10px"><button class="btn ghost sm" id="cPausa" style="flex:0 0 120px" disabled>${t('Pausar')}</button><button class="btn" id="cGo" style="flex:1">▶ ${t('Começar')}</button></div>
  <button class="link-fim" id="cSair">${t('Sair do treino')}</button>`;
}

// Controla o treino guiado. Igual ao player do spinning: o tempo conta pelo relógio (tela apagada não atrasa).
export function iniciarPlayer(s, cfg, { aoTerminar, aoSair, manterTela, soltarTela, retomar = null, salvar = () => {} }) {
  const km = METAS[cfg.meta]?.km, total = s.blocos.reduce((a, b) => a + b.seg, 0);
  let i = -1, fimBloco = 0, resta = 0, feito = 0, rodando = false, pausado = false, vivo = true, ultimoBipe = -1, comecouEm = 0, ultSalvo = 0, timer = 0;
  const fmt = x => fmtTempo(Math.max(0, Math.ceil(x)));
  function mostra() {
    const b = s.blocos[i], p = s.blocos[i + 1];
    $('#cZona').textContent = nomeZona(b.zona); $('#cNome').textContent = nomeT(b); $('#cAlvo').textContent = alvo(b, cfg.vdot, km); $('#cDica').textContent = t(b.dica || ZONAS[b.zona]?.sens || '');
    $('#cProx').innerHTML = p ? `${t('Próximo:')} <b>${esc(nomeT(p))}</b> · ${fmt(p.seg)} · ${esc(alvo(p, cfg.vdot, km))}` : t('Último bloco! Segura que tá acabando.');
    $$('#cTrilha i').forEach((x, k) => { x.style.opacity = k < i ? '.35' : '1'; x.style.boxShadow = k === i ? '0 0 0 2px rgba(255,106,0,.45)' : ''; });
  }
  function proximo(pulou) {
    if (pulou && i >= 0 && !pausado) resta = (fimBloco - Date.now()) / 1000; // pulou: conta o que correu até agora (não o último quadro)
    if (i >= 0) feito += pulou ? s.blocos[i].seg - Math.max(0, resta) : s.blocos[i].seg;
    i++; if (i >= s.blocos.length) return fim();
    const agora = Date.now(); fimBloco = (pulou || i === 0 || fimBloco <= 0 ? agora : fimBloco) + s.blocos[i].seg * 1000; resta = (fimBloco - agora) / 1000; ultimoBipe = -1;
    beep(i ? 'forte' : 'fim'); try { navigator.vibrate?.([120, 80, 120]); } catch {} mostra();
  }
  const estado = () => ({ id: s.id, i, resta: Math.max(0, resta), feito, em: Date.now() });
  function fim() { rodando = false; vivo = false; clearInterval(timer); soltarTela?.(); salvar(null); aoTerminar({ seg: Math.round(feito), total }); }
  function tick() {
    if (!vivo) return; if (!document.getElementById('cTempo')) { vivo = false; clearInterval(timer); soltarTela?.(); return; }
    if (rodando && !pausado) {
      resta = (fimBloco - Date.now()) / 1000; const x = Math.ceil(resta);
      if (x <= 3 && x > 0 && x !== ultimoBipe && s.blocos[i + 1]) { ultimoBipe = x; beep('leve'); }
      if (resta <= 0) proximo(false);
      if (vivo && Date.now() - ultSalvo > 5000) { ultSalvo = Date.now(); salvar(estado()); }
    }
    if (vivo && i >= 0 && s.blocos[i]) { const fz = feito + s.blocos[i].seg - Math.max(0, resta); $('#cTempo').textContent = fmt(resta); $('#cTot').textContent = fmt(fz); $('#cProg').style.width = (fz / total * 100).toFixed(1) + '%'; }
  }
  const comecou = () => { rodando = true; comecouEm = Date.now(); manterTela?.(); $('#cGo').textContent = '⏭ ' + t('Pular bloco'); $('#cGo').classList.add('ghost'); $('#cPausa').disabled = false; $('#cPausa').classList.remove('ghost'); };
  const pausa = p => { pausado = p; if (!p) { fimBloco = Date.now() + resta * 1000; manterTela?.(); } $('#cPausa').textContent = p ? t('Seguir') : t('Pausar'); if (vivo) salvar(estado()); };
  $('#cGo').onclick = () => { if (!rodando) { comecou(); proximo(false); salvar(estado()); } else if (Date.now() - comecouEm > 1200) { proximo(true); salvar(estado()); } };
  $('#cPausa').onclick = () => { if (rodando) pausa(!pausado); };
  $('#cSair').onclick = () => { const fez = feito + (i >= 0 && s.blocos[i] ? s.blocos[i].seg - Math.max(0, resta) : 0), estava = pausado; if (rodando && !pausado) pausa(true); aoSair({ seg: Math.round(fez), total, comecou: rodando, voltar: () => { if (vivo && rodando && !estava) pausa(false); } }); };
  if (retomar && s.blocos[retomar.i]) { i = retomar.i; resta = Math.min(s.blocos[i].seg, retomar.resta); feito = retomar.feito || 0; comecou(); pausa(true); mostra(); tick(); }
  timer = setInterval(tick, 250);
  return () => { vivo = false; clearInterval(timer); soltarTela?.(); };
}

// =============================================================================================
// PLANILHA DE CORRIDA (versão 2, 29/11/2026) — mesma lógica das planilhas que o Igor monta à mão
// (Meia das Pontes do Igor e da Ludmilla): treino por DISTÂNCIA, dias fixos da semana, cada treino
// descrito como na planilha ("7 km: 2 km aquec + 6×400 m forte (descanso 1'30 caminhando) + 2,6 km desaq"),
// volume da semana subindo em ondas (semana leve a cada 4), qualidade variada toda semana (ondulatório),
// teste no meio com meta, simulado, polimento, ritmos com siglas (L, LG, RP, LM, T1, TC) e frequência cardíaca.
// O treino guiado continua por tempo: cada trecho em km vira tempo pelo ritmo dela (o relógio mede a distância).
// cfg v2 = { v:2, meta, diasSem:[0..6] (0 = segunda), longao (dia), vdot, metaSeg, kmAtual, perna (0–2), fcMax, prova, inicio, semanas, feitos }
// =============================================================================================
export const DIAS_SEM = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const DIAS_CURTO = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
// Siglas da planilha (roteiro do treinador do Igor Sousa Team): ritmo pela fração do VDOT (Daniels), FC em % da FC máxima
export const SIGLAS = {
  RG: { nome: 'Regenerativo', zona: 'trote', f: [0.58, 0.63], fc: [0.60, 0.70], sente: 'Bem solto, só pra soltar a perna' },
  L: { nome: 'Leve', zona: 'leve', f: [0.62, 0.70], fc: [0.65, 0.78], sente: 'Conversando: se não der pra falar, diminui' },
  LG: { nome: 'Longão', zona: 'longao', f: [0.63, 0.71], fc: [0.65, 0.80], sente: 'Leve; pode terminar progressivo' },
  RP: { nome: 'Ritmo de prova', zona: 'prova', fc: { '5k': [0.90, 0.95], '10k': [0.88, 0.92], '21k': [0.82, 0.88] }, sente: 'O ritmo da sua meta: forte mas controlado' },
  LI: { nome: 'Limiar', zona: 'limiar', f: [0.86, 0.89], fc: [0.85, 0.90], sente: 'Confortavelmente difícil: só 3 ou 4 palavras' },
  T: { nome: 'Tiro', zona: 'intervalo', f: [0.95, 1.0], fc: [0.92, 0.97], sente: 'Forte, de 3 a 5 min: termina querendo parar' },
  RE: { nome: 'Repetição curta', zona: 'tiro', f: [1.03, 1.08], fc: null, sente: 'Rápido e solto, foco na técnica, sem sprintar' }
};
ZONAS.longao = { nome: 'Longão', f: [0.63, 0.71], sens: 'Leve; pode terminar progressivo.' };
const r1 = x => Math.round(x * 10) / 10, arr5 = x => Math.round(x * 2) / 2;
const kmTxt = x => String(r1(x));
// Nível: iniciante faz 1 treino de qualidade por semana; intermediária no máximo 2 (Seiler; Stöggl & Sperlich 2014)
export const nivelDe = cfg => !cfg.vdot || (cfg.kmAtual || 0) <= 15 || cfg.lesaoRecente ? 'iniciante' : 'intermediaria';
// Ritmo de prova (s/km): a meta, se for possível pelo que ela corre hoje (até 5% mais rápida que a previsão); senão, a previsão
export function ritmoProva(cfg) {
  if (cfg.ritmos?.RP) return Math.round((cfg.ritmos.RP[0] + cfg.ritmos.RP[1]) / 2); // planilha montada pelo Igor: ritmo dele
  const km = METAS[cfg.meta].km, prev = cfg.vdot ? previsao(cfg.vdot, km) : null;
  if (cfg.objetivo === 'terminar' && prev) return Math.round(prev * 1.03 / km); // terminar bem: um pouco mais tranquilo que a previsão
  if (cfg.metaSeg && prev) return Math.round(Math.max(cfg.metaSeg, prev * 0.95) / km);
  if (cfg.metaSeg) return Math.round(cfg.metaSeg / km);
  return prev ? Math.round(prev / km) : null;
}
// A meta é realista? 'ok' | 'puxada' (até 5% mais rápida que hoje) | 'alta' (irreal agora: propõe a possível)
export function avaliaMeta(cfg) {
  const km = METAS[cfg.meta].km; if (!cfg.metaSeg || !cfg.vdot) return null;
  const prev = previsao(cfg.vdot, km), d = cfg.metaSeg / prev, sem = cfg.semanas || PADRAO2[cfg.meta];
  const ganho = Math.min(0.06, 0.004 * sem); // ~0,4% por semana de treino bem feito, no máximo 6%
  return { prev, possivel: Math.round(prev * (1 - ganho) / 5) * 5, diff: prev - cfg.metaSeg, nivel: d >= 1 ? 'ok' : d >= 1 - ganho ? 'puxada' : 'alta' };
}
export function paceSigla(sig, cfg) {
  if (cfg.ritmos?.[sig]) return cfg.ritmos[sig];
  if (sig === 'RP') { const rp = ritmoProva(cfg); return rp ? [rp - 5, rp + 5] : null; }
  const s = SIGLAS[sig]; if (!cfg.vdot || !s?.f) return null;
  return [Math.round(paceDeFrac(cfg.vdot, s.f[1])), Math.round(paceDeFrac(cfg.vdot, s.f[0]))];
}
export function fcSigla(sig, cfg) {
  if (cfg.fcs?.[sig]) return cfg.fcs[sig];
  const s = SIGLAS[sig], fc = s?.fc && (Array.isArray(s.fc) ? s.fc : s.fc[cfg.meta]); if (!fc || !cfg.fcMax) return null;
  return `${Math.round(cfg.fcMax * fc[0])}–${Math.round(cfg.fcMax * fc[1])}`;
}
// FC máxima: a que ela informou, ou estimada pela idade (Tanaka: 208 − 0,7 × idade)
export function fcMaxDe(cfg, perfil) {
  if (cfg.fcMax >= 140 && cfg.fcMax <= 230) return { v: cfg.fcMax, est: false };
  const n = perfil?.nascimento && new Date(perfil.nascimento), id = n && !isNaN(n) ? Math.floor((Date.now() - n) / 31557600000) : null;
  return id >= 14 && id <= 90 ? { v: Math.round(208 - 0.7 * id), est: true } : null;
}
// Triagem de saúde: alerta = não monta, o Igor fala com ela antes (URGENTE)
export const TRIAGEM = [
  { k: 'dor', txt: 'Estou com dor ou lesão agora', alerta: true },
  { k: 'lesao6', txt: 'Tive lesão nos últimos 6 meses' },
  { k: 'coracao', txt: 'Tenho problema no coração ou pressão alta', alerta: true },
  { k: 'peito', txt: 'Já senti dor no peito, tontura ou desmaio fazendo esforço', alerta: true },
  { k: 'gestante', txt: 'Estou grávida', alerta: true }
];
export const alertaSaude = s => TRIAGEM.filter(x => x.alerta && s?.[x.k]).map(x => x.k);

// Volume ------------------------------------------------------------------------------------
const VOL = { '5k': { ini: 12, pico: [18, 35], lg: [5, 10] }, '10k': { ini: 16, pico: [24, 45], lg: [7, 14] }, '21k': { ini: 22, pico: [30, 55], lg: [10, 18] } };
export const PADRAO2 = { '5k': 8, '10k': 10, '21k': 14 };
// Fases (roteiro): base → construção → específica → simulado (2–3 semanas antes) → polimento (1–2 sem; 21k: 2) → prova; alívio a cada 4
export function fase2(w, n, meta) {
  if (w === n - 1) return 'prova';
  if (w === n - 2 && (meta === '21k' || n >= 10)) return 'polimento';
  const sim = meta === '21k' ? n - 3 : n - 2; if (w === sim && n >= 7) return 'pico';
  if ((w + 1) % 4 === 0) return 'leve';
  if (w < Math.round(n * 0.3)) return 'base';
  if (w < Math.round(n * 0.6)) return 'construcao';
  return 'especifico';
}
export const FASES2 = {
  base: { nome: 'Base', txt: 'Construir o fôlego: só leve e longão, com umas repetições curtas pra acordar a perna.' },
  construcao: { nome: 'Construção', txt: 'Entram o limiar e os tiros. O volume sobe aos poucos, uns 10% por semana.' },
  leve: { nome: 'Semana leve', txt: 'Menos volume de propósito, pra o corpo absorver o treino. Não precisa compensar.' },
  especifico: { nome: 'Específica', txt: 'Blocos no ritmo da prova dentro do longão e qualidade mais perto do ritmo da meta.' },
  pico: { nome: 'Simulado', txt: 'O ensaio geral: longão com o final no ritmo de prova.' },
  polimento: { nome: 'Polimento', txt: 'O volume cai pela metade, a intensidade fica: você chega descansada e afiada.' },
  prova: { nome: 'Semana da prova', txt: 'Treinos curtos, sono em dia e confiança. Agora é aproveitar.' }
};

// Peças de um treino: trechos em km (ou tempo) com sigla; descrição montada igual à planilha
const T = (km, sig, extra = {}) => ({ km, sig, ...extra });
const TT = (seg, sig, extra = {}) => ({ seg, sig, ...extra });
const DESC = (seg, txt) => ({ seg, sig: 'CAM', descanso: txt });       // descanso caminhando (não entra nos km)
const TROTE = seg => ({ seg, sig: 'TR', descanso: 'trotando' });        // descanso trotando
function blocosDe(trechos, cfg) {
  const ZS = { RG: 'trote', L: 'leve', LG: 'longao', RP: 'prova', LI: 'limiar', T: 'intervalo', RE: 'tiro', SUB: 'intervalo', CAM: 'caminhada', TR: 'trote' };
  const VEL = { RG: 125, L: 135, LG: 140, RP: 160, LI: 165, T: 180, RE: 195, SUB: 150, CAM: 95, TR: 125 };
  return trechos.map(x => {
    const pace = x.pace || (x.sig === 'CAM' || x.sig === 'SUB' ? null : x.sig === 'TR' ? paceSigla('L', cfg)?.map(v => v + 20) : paceSigla(x.sig, cfg));
    const sPorKm = pace ? (pace[0] + pace[1]) / 2 : 60000 / VEL[x.sig];
    const seg = x.seg ?? Math.round(x.km * sPorKm);
    const nome = x.nome || (x.sig === 'CAM' ? 'Descanso caminhando' : x.sig === 'TR' ? 'Trote' : SIGLAS[x.sig]?.nome || 'Trote');
    return { nome, ...(x.nv ? { nv: x.nv } : {}), seg, zona: ZS[x.sig] || 'leve', sig: x.sig, ...(x.km ? { km: r1(x.km) } : {}), ...(pace ? { pace } : {}), dica: x.dica || SIGLAS[x.sig]?.sente || ZONAS[ZS[x.sig]]?.sens || '' };
  });
}
const mmss = s => s >= 60 ? `${Math.floor(s / 60)}'${s % 60 ? String(s % 60).padStart(2, '0') : ''}` : `${s}"`;
const distTxt = km => km < 1 ? `${Math.round(km * 1000)} m` : `${dec(kmTxt(km))} km`;
const minDe = (km, sig, cfg) => { const p = paceSigla(sig, cfg); return p ? km * (p[0] + p[1]) / 2 / 60 : km * 60000 / ({ L: 135, LI: 165, T: 180, RP: 160 }[sig] || 140) / 60; };

// Treino de qualidade com Q km no total (aquecimento e desaquecimento em L; descanso caminhando fora dos km)
function qualidade2(tipo, Q, cfg, vol) {
  const aq = Q >= 7 ? 2 : 1.5, trechos = [T(aq, 'L', { nome: 'Aquecimento' })]; let meio = '', nome = '';
  const fecha = feito => { const des = arr5(Math.max(1, Q - aq - feito)); trechos.push(T(des, 'L', { nome: 'Desaquecimento' })); return des; };
  const reps = (n, km, sig, desc, rot, tipoDesc = 'CAM') => { for (let i = 0; i < n; i++) { trechos.push(T(km, sig, { nome: `${rot} {i}/{n}`, nv: { i: i + 1, n } })); if (i < n - 1) trechos.push(tipoDesc === 'CAM' ? DESC(desc, '') : TROTE(desc)); } };
  const txt = (n, d, sig, r, b, como = 'caminhando') => t('{q} km: {a} km aquec L + {n}×{d} {s} (descanso {r} {c}) + {b} km desaq L', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), n, d: distTxt(d), s: sig, r: mmss(r), c: t(como), b: dec(kmTxt(b)) });
  if (tipo === 'tiro') {
    // T: 3–5 min fortes, total ≤ 8% do volume da semana (Daniels)
    const teto = Math.max(1.2, vol * 0.08), d = teto >= 4 ? 1 : teto >= 2.4 ? 0.8 : 0.4, n = Math.max(3, Math.min(d === 0.4 ? 5 : 6, Math.floor(teto / d + 0.01)));
    const desc = d === 1 ? 150 : d === 0.8 ? 120 : 90; reps(n, d, 'T', desc, 'Tiro'); const des = fecha(n * d); nome = d === 1 ? 'Tiro de 1 km' : 'Tiro';
    meio = txt(n, d, 'T', desc, des);
  } else if (tipo === 'tiro12') {
    const n = Math.max(3, Math.min(5, Math.floor(Math.max(3.6, vol * 0.08) / 1.2))); reps(n, 1.2, 'T', 180, 'Tiro'); const des = fecha(n * 1.2); nome = 'Tiro de 1200 m';
    meio = txt(n, 1.2, 'T', 180, des);
  } else if (tipo === 'limiar') {
    // LI: 20–30 min no total, em blocos
    const alvo = Math.min(30, 20 + (vol >= 35 ? 10 : vol >= 25 ? 5 : 0)), kmLi = arr5(alvo / Math.max(4.5, minDe(1, 'LI', cfg)));
    const d = kmLi >= 4.5 ? 1.5 : 1, n = Math.max(3, Math.min(5, Math.round(kmLi / d))); reps(n, d, 'LI', 60, 'Limiar'); const des = fecha(n * d); nome = 'Limiar';
    meio = txt(n, d, 'LI', 60, des);
  } else if (tipo === 'limiarcont') {
    const d = Math.max(3, Math.min(6, arr5(25 / Math.max(4.5, minDe(1, 'LI', cfg))))); trechos.push(T(d, 'LI', { nome: 'Limiar contínuo' })); const des = fecha(d); nome = 'Limiar contínuo';
    meio = t('{q} km: {a} km aquec L + {d} km contínuos em LI + {b} km desaq L', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), d: dec(kmTxt(d)), b: dec(kmTxt(des)) });
  } else if (tipo === 'rp') {
    const n = Math.max(3, Math.min(cfg.meta === '21k' ? 6 : 5, Math.round(Q - aq - 2))); reps(n, 1, 'RP', 60, 'Ritmo de prova'); const des = fecha(n); nome = 'Ritmo de prova';
    meio = txt(n, 1, 'RP', 60, des);
  } else if (tipo === 'fartlek') {
    trechos.length = 0; trechos.push(T(aq, 'L', { nome: 'Aquecimento' }));
    for (let i = 0; i < 8; i++) { trechos.push(TT(60, 'T', { nome: 'Forte {i}/{n}', nv: { i: i + 1, n: 8 } })); trechos.push(TROTE(60)); }
    fecha(8 * (60 / 300 + 60 / 450)); nome = 'Fartlek';
    meio = t('{q} km: {a} km aquec L + 8×(1\' forte + 1\' trote) + leve até fechar {q} km', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)) });
  } else if (tipo === 'subida') {
    trechos.length = 0; trechos.push(T(aq, 'L', { nome: 'Aquecimento' }));
    for (let i = 0; i < 8; i++) { trechos.push(TT(60, 'SUB', { nome: 'Subida {i}/{n}', nv: { i: i + 1, n: 8 }, dica: 'Subida forte, passada curta e braço ativo. Desce trotando.' })); trechos.push(TROTE(90)); }
    fecha(8 * (60 / 330 + 90 / 450)); nome = 'Subida';
    meio = t('{q} km: {a} km aquec L + 8×1\' subida forte (desce trotando) + leve até fechar {q} km', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)) });
  } else if (tipo === 'teste') {
    const d = cfg.meta === '5k' ? 3 : 5; trechos.length = 0; trechos.push(T(2, 'L', { nome: 'Aquecimento' }), T(d, 'T', { nome: 'Teste de {k} km', nv: { k: d }, dica: 'O máximo que você consegue manter até o fim. Marca o tempo.' }), T(1, 'L', { nome: 'Solto' })); nome = 'Teste de {k} km';
    meio = t('{q} km: 2 km aquec L + teste de {d} km no seu máximo + 1 km solto', { q: d + 3, d });
    return { tipo: 'teste', nome, nv: { k: d }, desc: meio, km: d + 3, blocos: blocosDe(trechos, cfg), testeKm: d };
  }
  return { tipo: 'qualidade', nome, desc: meio, km: Q, blocos: blocosDe(trechos, cfg) };
}
// Leve com repetições curtas (RE) no fim: a "qualidade" da base
function leveRE(E, cfg) {
  const n = 6, tr = [T(E, 'L', { nome: 'Rodagem leve' })];
  for (let i = 0; i < n; i++) { tr.push(T(0.2, 'RE', { nome: 'Repetição {i}/{n}', nv: { i: i + 1, n } })); if (i < n - 1) tr.push(DESC(60, '')); }
  return { tipo: 'qualidade', nome: 'Leve + repetições', desc: t('{m} km: {e} km L + 6×200 m RE (descanso 1\' caminhando)', { m: dec(kmTxt(E + 1.2)), e: dec(kmTxt(E)) }), km: r1(E + 1.2), blocos: blocosDe(tr, cfg) };
}
// Rodagem do meio da semana (só intermediária): leve com um bloco moderado
function ritmo2(f, M, cfg) {
  const tr = []; let desc, nome;
  if (f === 'construcao') { const li = Math.min(3, Math.max(2, M - 5)); tr.push(T(2, 'L'), T(li, 'LI', { nome: 'Limiar' }), T(M - 2 - li, 'L')); desc = t('{m} km: 2 L + {b} LI + {c} L', { m: M, b: li, c: M - 2 - li }); nome = 'Rodagem + limiar'; }
  else { const rp = Math.min(cfg.meta === '21k' ? 5 : 3, Math.max(2, M - 4)); tr.push(T(2, 'L'), T(rp, 'RP', { nome: 'Ritmo de prova' }), T(M - 2 - rp, 'L')); desc = t('{m} km: 2 L + {b} RP + {c} L', { m: M, b: rp, c: M - 2 - rp }); nome = 'Rodagem + ritmo de prova'; }
  return { tipo: 'ritmo', nome, desc, km: M, blocos: blocosDe(tr, cfg) };
}
function leve2(E, cfg, sig = 'L') {
  return { tipo: sig === 'RG' ? 'regenerativo' : 'leve', nome: sig === 'RG' ? 'Regenerativo' : 'Rodagem leve', desc: t(sig === 'RG' ? '{m} km RG (bem solto)' : '{m} km L', { m: dec(kmTxt(E)) }), km: E, blocos: blocosDe([T(E, sig, { nome: sig === 'RG' ? 'Regenerativo' : 'Rodagem leve' })], cfg) };
}
const NUTRI = 'Ensaio de nutrição: 30 a 60 g de carboidrato por hora (1 gel a cada 30–40 min), sempre com água, no horário da prova. Se for usar cafeína na prova, testa hoje.';
function longao2(f, L, cfg, w, ensaio) {
  const meta = cfg.meta, tr = []; let desc, nome = 'Longão', nota = '';
  if (f === 'pico') {
    // Simulado: 21k 16–18 km com os últimos 5–8 em RP; 10k 6–8 km em RP; 5k 3 km em RP
    const rp = meta === '21k' ? Math.max(5, Math.min(8, Math.round(L * 0.4))) : meta === '10k' ? Math.max(5, Math.min(8, L - 3)) : 3;
    const ini = r1(L - rp); tr.push(T(ini, 'LG'), T(rp, 'RP', { nome: 'Ritmo de prova' })); nome = 'Simulado';
    desc = t('Simulado de {l} km: {a} km LG + os últimos {b} km em RP', { l: dec(kmTxt(L)), a: dec(kmTxt(ini)), b: rp });
    nota = t('Ensaio geral: mesmo horário, tênis, roupa e o que você vai comer e tomar na prova.');
  } else if (f === 'especifico' && w % 2 === 0) {
    const rp = meta === '21k' ? Math.min(6, Math.max(3, Math.round(L / 3.5))) : Math.min(4, Math.max(2, Math.round(L / 4)));
    tr.push(T(L - rp, 'LG'), T(rp, 'RP', { nome: 'Final no ritmo de prova' })); nome = 'Longão com bloco em RP';
    desc = t('{l} km: {a} km LG + {b} km em RP no final', { l: dec(kmTxt(L)), a: dec(kmTxt(L - rp)), b: rp });
  } else { tr.push(T(L, f === 'leve' || f === 'polimento' ? 'L' : 'LG', { nome: 'Longão' })); desc = t('{l} km LG', { l: dec(kmTxt(L)) }); }
  if (ensaio) nota = (nota ? nota + ' ' : '') + t(NUTRI);
  else if (!nota && minDe(L, 'LG', cfg) > 60) nota = t('Leva água e toma em goles a cada 15–20 min.');
  return { tipo: 'longao', nome, desc, nota, km: L, rpBloco: f === 'pico' || (f === 'especifico' && w % 2 === 0), blocos: blocosDe(tr, cfg) };
}
const corridaProva = cfg => {
  const M = METAS[cfg.meta];
  return { tipo: 'prova', nome: 'Prova: {k}', nv: { k: M.nome }, desc: t('PROVA {k}', { k: M.nome }), km: r1(M.km), nota: t('Começa os primeiros km uns 5 a 10 s/km mais devagar que o RP. Depois segura o ritmo e ajusta subida e descida pela FC. Se sobrar, acelera no fim.'),
    blocos: blocosDe([T(1, 'L', { nome: 'Aquecimento leve', dica: 'Trote leve e 3 acelerações curtas. Nada de cansar antes da largada.' }), T(M.km, 'RP', { nome: 'Prova: {k}', nv: { k: M.nome } })], cfg) };
};
const dist7 = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
// Papel de cada dia: longão no dia dela; qualidade o mais longe dele; rodagem com bloco (só intermediária, 3+ dias) sem encostar
// em dia forte; o dia seguinte ao longão vira regenerativo. Nunca dois fortes seguidos.
function papeis(dias, longao, nivel) {
  const ds = [...new Set(dias)].sort((a, b) => a - b), L = ds.includes(longao) ? longao : ds[ds.length - 1], outros = ds.filter(d => d !== L);
  const p = {}; p[L] = 'longao'; if (!outros.length) return p;
  const q = [...outros].sort((a, b) => dist7(b, L) - dist7(a, L) || a - b)[0]; p[q] = 'qualidade';
  outros.filter(d => d !== q).forEach(d => { p[d] = (d + 6) % 7 === L ? 'regen' : 'leve'; });
  if (nivel !== 'iniciante' && ds.length >= 4) {
    const cand = outros.filter(d => p[d] === 'leve' && dist7(d, L) >= 2 && dist7(d, q) >= 2).sort((a, b) => Math.min(dist7(b, L), dist7(b, q)) - Math.min(dist7(a, L), dist7(a, q)))[0];
    if (cand != null) p[cand] = 'ritmo';
  }
  return p;
}
// Rodízio da qualidade: muda o estímulo toda semana dentro da fase (tiro, limiar, RP, fartlek, subida)
const RODIZIO = {
  construcao: { '5k': ['tiro', 'subida', 'limiar', 'fartlek'], '10k': ['limiar', 'tiro', 'subida', 'fartlek'], '21k': ['limiar', 'subida', 'tiro', 'fartlek'] },
  especifico: { '5k': ['tiro', 'rp', 'tiro12', 'limiar'], '10k': ['tiro', 'rp', 'limiarcont', 'tiro12'], '21k': ['limiarcont', 'rp', 'tiro12', 'limiar'] }
};
// Quem está começando a correr (sem base: corre até ~10 km por semana e a maior corrida foi de até 5 km)
// não segue a planilha de quem já corre: começa em 3 km e sobe meio km por vez (regra do Igor, 30/11/2026).
export const novataDe = cfg => nivelDe(cfg) === 'iniciante' && (cfg.maiorRecente || 0) <= 5 && (cfg.kmAtual || 0) <= 15;
// Acelerações no fim da corrida leve (a "qualidade" de quem está começando): curtas, soltas, sem cansar
function leveAcel(E, cfg, n = 4) {
  const tr = [T(E, 'L', { nome: 'Corrida leve' })];
  for (let i = 0; i < n; i++) { tr.push(T(0.1, 'RE', { nome: 'Aceleração {i}/{n}', nv: { i: i + 1, n }, dica: 'Uns 20 segundos rápida e solta, sem sprintar. Volta caminhando.' })); if (i < n - 1) tr.push(DESC(60, '')); }
  return { tipo: 'qualidade', nome: 'Leve + acelerações', desc: t('{m} km: {e} km L + {n}×100 m acelerando solto (volta caminhando)', { m: dec(kmTxt(E + n * 0.1)), e: dec(kmTxt(E)), n }), km: r1(E + n * 0.1), blocos: blocosDe(tr, cfg) };
}
// Fartlek curto pra quem está começando: X×(1' mais forte + 2' leve) dentro da corrida
function fartlekNovata(E, cfg, n) {
  const tr = [T(1, 'L', { nome: 'Aquecimento' })];
  for (let i = 0; i < n; i++) { tr.push(TT(60, 'T', { nome: 'Mais forte {i}/{n}', nv: { i: i + 1, n }, dica: 'Forte mas controlado: dá pra falar só 2 ou 3 palavras.' })); tr.push(TROTE(120)); }
  const fim = Math.max(0.5, arr5(E - 1 - n * 0.55)); tr.push(T(fim, 'L', { nome: 'Desaquecimento' }));
  return { tipo: 'qualidade', nome: 'Fartlek', desc: t('{m} km: 1 km L + {n}×(1\' mais forte + 2\' trote) + leve até fechar {m} km', { m: dec(kmTxt(E)), n }), km: E, blocos: blocosDe(tr, cfg) };
}
// DO ZERO (ainda não corre 20 min seguidos): tudo por TEMPO, corre/caminha com a caminhada encurtando até 30 min contínuos
// e a prova de 5 km no fim (pode caminhar 1 min se precisar). Revisado pelo Igor em 10/12: nada de pular de 10 min pra 40 min seguidos.
// Cada linha: [dia comum, corrida mais longa]; { c: corre, a: caminha, r: vezes } ou { m: minutos contínuos }
const ZERO = [
  ['base', { c: 3, a: 2, r: 4 }, { c: 3, a: 2, r: 6 }],
  ['base', { c: 4, a: 1, r: 4 }, { c: 5, a: 1, r: 5 }],
  ['base', { c: 6, a: 1, r: 3 }, { c: 8, a: 1, r: 4 }],
  ['leve', { c: 5, a: 1, r: 3 }, { c: 8, a: 1, r: 3 }],
  ['construcao', { c: 10, a: 1, r: 2 }, { c: 10, a: 1, r: 3 }],
  ['construcao', { c: 12, a: 1, r: 2 }, { c: 12, a: 1, r: 3 }],
  ['especifico', { m: 20 }, { m: 25 }],
  ['leve', { m: 20 }, { m: 22 }],
  ['pico', { m: 25, acel: true }, { m: 30 }]
];
function sessaoZero(x, longa, cfg, w) {
  const tr = []; let desc, min;
  if (x.m) {
    tr.push(TT(x.m * 60, 'L', { nome: 'Corrida contínua', dica: 'Bem devagar e sem parar. Se precisar, caminha 1 min e volta.' }));
    min = x.m; desc = t('{m} min correndo sem parar, bem leve', { m: x.m });
    if (x.acel) { for (let i = 0; i < 4; i++) { tr.push(T(0.1, 'RE', { nome: 'Aceleração {i}/{n}', nv: { i: i + 1, n: 4 }, dica: 'Uns 20 segundos rápida e solta, sem sprintar. Volta caminhando.' })); if (i < 3) tr.push(DESC(60, '')); } desc = t('{m} min correndo sem parar, bem leve + 4 acelerações curtas no fim', { m: x.m }); min = x.m + 6; }
  } else {
    for (let i = 0; i < x.r; i++) { tr.push(TT(x.c * 60, 'L', { nome: 'Corre {i}/{n}', nv: { i: i + 1, n: x.r }, dica: 'Bem devagar, no ritmo em que dá pra conversar.' })); if (i < x.r - 1) tr.push(DESC(x.a * 60, '')); }
    min = x.r * x.c + (x.r - 1) * x.a; desc = t('{m} min: {n}× (corre {c} min + caminha {a} min), bem leve', { m: min, n: x.r, c: x.c, a: x.a });
  }
  const nota = w === 0 && !longa ? t('Começo de verdade: a caminhada faz parte do treino. Toda semana a corrida fica maior e a caminhada menor.') : '';
  const corre = x.m || x.r * x.c;
  return { tipo: longa ? 'longao' : 'leve', nome: longa ? 'Corrida mais longa da semana' : x.m ? 'Corrida leve' : 'Corre e caminha', desc, nota, km: r1(corre / 7.5), blocos: blocosDe(tr, cfg), minZ: min };
}
function gerarZero(cfg, meta, n) {
  const dias = (cfg.diasSem?.length ? cfg.diasSem : [1, 3, 6]).slice(0, 4), ordem = [...new Set(dias)].sort((a, b) => a - b);
  const L = ordem.includes(cfg.longao) ? cfg.longao : ordem[ordem.length - 1], pap = Object.fromEntries(ordem.map(d => [d, d === L ? 'longao' : 'leve']));
  const inicio = segundaDe(cfg.inicio ? new Date(cfg.inicio + 'T12:00:00') : new Date());
  const provaDia = cfg.prova ? (new Date(cfg.prova + 'T12:00:00').getDay() + 6) % 7 : null;
  const semanas = [];
  for (let w = 0; w < n; w++) {
    const segunda = new Date(inicio.getTime() + w * 7 * 86400000), dataDe = d => { const z = new Date(segunda.getTime() + d * 86400000); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
    let sess = [], f;
    if (w === n - 1) {
      f = 'prova'; const dProva = provaDia ?? L;
      ordem.filter(d => d < dProva).slice(-2).forEach(d => sess.push({ dia: d, ...sessaoZero({ m: 15 }, false, cfg, w) }));
      sess.push({ dia: dProva, ...corridaProva(cfg), nota: t('Sai devagar, no ritmo em que dá pra conversar. Se precisar, caminha 1 min e volta: chegar inteira é a meta.') });
    } else {
      const row = ZERO[Math.min(ZERO.length - 1, Math.round(w * (ZERO.length - 1) / Math.max(1, n - 2)))]; f = row[0];
      const prim = ordem.find(d => d !== L); // acelerações só no 1º dia da semana
      sess = ordem.map(d => ({ dia: d, ...sessaoZero(d === L ? row[2] : d === prim ? row[1] : { ...row[1], acel: false }, d === L, cfg, w) }));
    }
    sess = sess.map((s, j) => ({ ...s, id: `r${w}-${s.dia}`, sem: w, ordem: j, data: dataDe(s.dia), min: s.minZ || Math.round(s.blocos.reduce((a, b) => a + b.seg, 0) / 60) }));
    semanas.push({ n: w, fase: f, alivio: f === 'leve', teste: false, inicio: dataDe(0), fim: dataDe(6), km: r1(sess.reduce((a, s) => a + (s.km || 0), 0)), sessoes: sess });
  }
  const lgs = semanas.flatMap(s => s.sessoes.filter(z => z.tipo === 'longao').map(z => z.km));
  return { v: 2, meta, km: METAS[meta].km, n, dias: ordem.length, nivel: 'iniciante', novata: true, comeco: true, pap, vdot: null, semanas, total: Math.round(semanas.reduce((a, s) => a + s.km, 0)), maxLg: Math.max(...lgs), testeW: null, ensaios: 0, kmIni: semanas[0].km, kmPico: Math.max(...semanas.map(s => s.km)) };
}
function gerarNovata(cfg, meta, n, nivel) {
  const dias = (cfg.diasSem?.length ? cfg.diasSem : [1, 6]).slice(0, 4), ds = [...new Set(dias)].sort((a, b) => a - b);
  const L = ds.includes(cfg.longao) ? cfg.longao : ds[ds.length - 1], outros = ds.filter(d => d !== L);
  const pap = { [L]: 'longao' }; outros.forEach((d, j) => { pap[d] = j === 0 ? 'qualidade' : 'leve'; });
  const ordem = Object.keys(pap).map(Number).sort((a, b) => a - b);
  const teto = { '5k': [5, 6], '10k': [8, 12], '21k': [10, 18] }[meta];   // [corrida de semana, corrida mais longa]
  const ini = Math.max(3, Math.min(4, cfg.maiorRecente || 3));          // começa em 3 km (ou 4, se já correu 4–5)
  const inicio = segundaDe(cfg.inicio ? new Date(cfg.inicio + 'T12:00:00') : new Date());
  const provaDia = cfg.prova ? (new Date(cfg.prova + 'T12:00:00').getDay() + 6) % 7 : null;
  const testeW = n >= 8 ? [...Array(n).keys()].filter(w => fase2(w, n, meta) === 'leve').sort((a, b) => Math.abs(a - n * 0.5) - Math.abs(b - n * 0.5))[0] ?? null : null;
  const semanas = []; let sem = 0, lgAnt = ini + 1, eAnt = ini;               // sem = semanas de subida já feitas
  for (let w = 0; w < n; w++) {
    const f = fase2(w, n, meta);
    // Sobe meio km por semana (1 km quando a corrida longa já passa de 8 km); semana leve volta 1 km
    let lg, e;
    if (f === 'leve') { lg = Math.max(ini, lgAnt - 1); e = Math.max(3, eAnt - 0.5); }
    else if (f === 'polimento') { lg = Math.max(ini, arr5(lgAnt * 0.7)); e = Math.max(3, arr5(eAnt * 0.8)); }
    else if (f === 'prova') { lg = lgAnt; e = 3; }
    else {
      if (w > 0) { lgAnt = Math.min(teto[1], lgAnt + (lgAnt >= 8 ? 1 : 0.5)); if (sem % 2 === 1) eAnt = Math.min(teto[0], eAnt + 0.5); sem++; }
      else sem = 1;
      lg = lgAnt; e = Math.min(eAnt, lg - 0.5 >= 3 ? lg - 0.5 : lg);
    }
    lg = arr5(lg); e = arr5(e);
    const segunda = new Date(inicio.getTime() + w * 7 * 86400000), dataDe = d => { const z = new Date(segunda.getTime() + d * 86400000); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
    let sess = [];
    if (f === 'prova') {
      const dProva = provaDia ?? ordem[ordem.length - 1];
      ordem.filter(d => d < dProva).forEach(d => sess.push({ dia: d, ...leve2(3, cfg) }));
      sess.push({ dia: dProva, ...corridaProva(cfg) });
    } else {
      for (const d of ordem) {
        const pp = pap[d]; let s;
        if (pp === 'longao') {
          s = f === 'pico' && lg >= 4 ? longao2('pico', lg, cfg, w, false) : leve2(lg, cfg);
          if (f === 'pico' && lg >= 4) { const rp = Math.min(meta === '5k' ? 2 : 3, lg - 2); s = { ...s, desc: t('{l} km: {a} km L + os últimos {b} km no ritmo da prova', { l: dec(kmTxt(lg)), a: dec(kmTxt(lg - rp)), b: rp }), blocos: blocosDe([T(lg - rp, 'L', { nome: 'Corrida leve' }), T(rp, 'RP', { nome: 'Ritmo de prova' })], cfg) }; }
          s = { ...s, tipo: 'longao', nome: f === 'pico' ? 'Simulado' : 'Corrida mais longa da semana', km: lg };
        } else if (pp === 'qualidade') {
          s = w === testeW && lg >= 5 ? qualidade2('teste', e, cfg, 0)
            : w < 2 || f === 'leve' || f === 'polimento' ? leve2(e, cfg)                  // 2 primeiras semanas: só corrida leve
            : f === 'base' ? leveAcel(e, cfg)
            : fartlekNovata(Math.max(3, e), cfg, Math.min(6, 3 + Math.floor((w - 2) / 2)));
        } else s = leve2(e, cfg);
        sess.push({ dia: d, ...s });
      }
    }
    sess = sess.map((s, j) => ({ ...s, id: `r${w}-${s.dia}`, sem: w, ordem: j, data: dataDe(s.dia), min: Math.round(s.blocos.reduce((a, b) => a + b.seg, 0) / 60) }));
    // Sem um tempo dela, a corrida só leve vai por TEMPO (ex.: "30 min leve (~4 km)"): quem está começando corre pelo relógio, não pela distância
    if (!cfg.vdot) sess = sess.map(s => s.blocos.length === 1 && ['L', 'RG'].includes(s.blocos[0].sig) ? { ...s, desc: t('{n} min leve (~{m} km)', { n: Math.round(s.min / 5) * 5 || s.min, m: dec(kmTxt(s.km)) }) } : s);
    semanas.push({ n: w, fase: f, alivio: f === 'leve', teste: w === testeW && lg >= 5, inicio: dataDe(0), fim: dataDe(6), km: r1(sess.reduce((a, s) => a + (s.km || 0), 0)), sessoes: sess });
  }
  const total = Math.round(semanas.reduce((a, s) => a + s.km, 0)), maxLg = Math.max(...semanas.flatMap(s => s.sessoes.filter(z => z.tipo === 'longao').map(z => z.km)));
  return { v: 2, meta, km: METAS[meta].km, n, dias: ordem.length, nivel, novata: true, pap, vdot: cfg.vdot || null, semanas, total, maxLg, testeW: semanas.some(s => s.teste) ? testeW : null, ensaios: 0, kmIni: semanas[0].km, kmPico: Math.max(...semanas.map(s => s.km)) };
}
// Planilha montada à mão pelo Igor (cfg.fixo): semana a semana, cada treino com seus trechos e ritmos.
// O app só calcula tempo, datas e blocos do treino guiado; não muda nada do que ele escreveu.
function planoFixo(cfg) {
  const meta = METAS[cfg.meta] ? cfg.meta : '21k', inicio = segundaDe(new Date(cfg.inicio + 'T12:00:00'));
  const semanas = cfg.fixo.map((wk, w) => {
    const segunda = new Date(inicio.getTime() + w * 7 * 86400000), dataDe = d => { const z = new Date(segunda.getTime() + d * 86400000); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
    const sess = wk.sessoes.map((x, j) => { const blocos = blocosDe(x.trechos, cfg);
      return { dia: x.dia, tipo: x.tipo || 'leve', nome: x.nome, desc: x.desc, nota: x.nota || '', km: x.km, ...(x.testeKm ? { testeKm: x.testeKm } : {}), blocos, id: `r${w}-${x.dia}`, sem: w, ordem: j, data: dataDe(x.dia), min: Math.round(blocos.reduce((a, b) => a + b.seg, 0) / 60) }; });
    return { n: w, fase: FASES2[wk.fase] ? wk.fase : 'base', alivio: wk.fase === 'leve', teste: !!wk.teste, inicio: dataDe(0), fim: dataDe(6), km: r1(sess.reduce((a, x) => a + (x.km || 0), 0)), sessoes: sess };
  });
  const lgs = semanas.flatMap(x => x.sessoes.filter(z => z.tipo === 'longao').map(z => z.km)), tw = semanas.findIndex(x => x.teste);
  return { v: 2, meta, km: METAS[meta].km, n: semanas.length, dias: Object.keys(cfg.pap || {}).length, nivel: 'intermediaria', pap: cfg.pap || {}, vdot: cfg.vdot || null, semanas, fixo: true,
    total: Math.round(semanas.reduce((a, x) => a + x.km, 0)), maxLg: lgs.length ? Math.max(...lgs) : 0, testeW: tw >= 0 ? tw : null, ensaios: 0, kmIni: semanas[0].km, kmPico: Math.max(...semanas.map(x => x.km)) };
}
export function gerarPlano2(cfg) {
  if (Array.isArray(cfg.fixo) && cfg.fixo.length) return planoFixo(cfg);
  const meta = METAS[cfg.meta] ? cfg.meta : '21k', V = VOL[meta], n = Math.max(6, Math.min(20, cfg.semanas || (cfg.comeco && meta === '5k' ? SEMANAS_COMECO : PADRAO2[meta]))), nivel = nivelDe(cfg);
  if (cfg.comeco && meta === '5k') return gerarZero(cfg, meta, n);
  if (novataDe(cfg)) return gerarNovata(cfg, meta, n, nivel);
  const dias = (cfg.diasSem?.length ? cfg.diasSem : [1, 3, 6]).slice(0, 5), pap = papeis(dias, cfg.longao ?? dias[dias.length - 1], nivel);
  const ordem = Object.keys(pap).map(Number).sort((a, b) => a - b), nCorr = ordem.length;
  const ini = Math.max(V.ini * 0.7, Math.min(V.pico[1] * 0.85, cfg.kmAtual || V.ini));
  const passo = cfg.lesaoRecente ? 0.06 : 0.10;                       // ~10% por semana (Nielsen 2014: nunca saltos > 20–30%)
  const capDia = cfg.kmDiaMax || 99, capLg = Math.min(meta === '21k' ? 18 : V.lg[1], cfg.lgMax || 99);
  const lg0 = Math.max(V.lg[0], Math.min(Math.round(ini * 0.35), cfg.maiorRecente ? cfg.maiorRecente + 1 : 99));
  const testeW = n >= 8 ? [...Array(n).keys()].filter(w => fase2(w, n, meta) === 'leve').sort((a, b) => Math.abs(a - n * 0.5) - Math.abs(b - n * 0.5))[0] ?? null : null;
  const inicio = segundaDe(cfg.inicio ? new Date(cfg.inicio + 'T12:00:00') : new Date());
  const provaDia = cfg.prova ? (new Date(cfg.prova + 'T12:00:00').getDay() + 6) % 7 : null;
  const longaoMin = L => minDe(L, 'LG', cfg);
  const semanas = []; let volAnt = ini, lgAnt = 0, volPico = ini, ensaios = 0;
  // ensaios de nutrição: nos 2–3 longões acima de 75 min mais perto da prova (antes do polimento)
  const pre = [];
  for (let w = 0; w < n; w++) {
    const f = fase2(w, n, meta);
    let vol;
    if (f === 'leve') vol = volAnt * 0.75;                              // alívio: −20 a −30%
    else if (f === 'polimento') vol = volPico * (meta === '21k' ? 0.6 : 0.65); // polimento: corta 40–60%
    else if (f === 'prova') vol = volPico * 0.45;
    else { vol = w === 0 ? ini : Math.min(volAnt * (1 + passo), V.pico[1]); volAnt = vol; volPico = Math.max(volPico, vol); }
    let lg;
    if (f === 'leve') lg = lgAnt * 0.8;
    else if (f === 'polimento') lg = lgAnt * 0.6;
    else if (f === 'pico') lg = Math.min(capLg, Math.max(lgAnt, meta === '21k' ? 16 : meta === '10k' ? 10 : 7), vol * 0.4);
    else { lg = Math.min(capLg, w === 0 ? lg0 : lgAnt + 1.5, vol * (nCorr <= 3 ? 0.38 : 0.33)); lgAnt = Math.max(lgAnt, lg); }
    pre.push({ w, f, vol: Math.round(vol), lg: Math.round(lg) });
  }
  pre.filter(x => !['leve', 'polimento', 'prova'].includes(x.f) && longaoMin(x.lg) > 75).slice(-3).forEach(x => { x.ensaio = true; ensaios++; });
  for (const x of pre) {
    const { w, f, vol, lg } = x;
    const nRitmo = ordem.filter(d => pap[d] === 'ritmo').length, outrosD = ordem.filter(d => ['leve', 'regen'].includes(pap[d]));
    const rpLongao = f === 'pico' || (f === 'especifico' && w % 2 === 0);
    const Q = Math.max(5, Math.min(capDia, 10, Math.round(vol * 0.25))), M = nRitmo && !rpLongao ? Math.max(5, Math.min(capDia, 9, Math.round(vol * 0.2))) : 0;
    const resto = Math.max(0, vol - lg - Q - M), E = outrosD.length ? Math.max(3, Math.min(capDia, 10, arr5(resto / outrosD.length))) : 0;
    const segunda = new Date(inicio.getTime() + w * 7 * 86400000), dataDe = d => { const z = new Date(segunda.getTime() + d * 86400000); return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`; };
    const qi = Math.max(0, w - (f === 'construcao' ? Math.round(n * 0.3) : Math.round(n * 0.6)));
    let sess = [];
    if (f === 'prova') {
      // semana da prova: mantém a frequência, tudo curto; véspera sem treino forte
      const dProva = provaDia ?? ordem[ordem.length - 1], antes = ordem.filter(d => d < dProva);
      antes.forEach((d, j) => sess.push({ dia: d, ...(j === 0 && dProva - d >= 3 ? qualidade2('rp', Math.max(5, Math.round(volPico * 0.13)), cfg, vol) : leve2(dProva - d === 1 ? 3 : Math.max(3, Math.min(5, Math.round(volPico * 0.1))), cfg)) }));
      sess.push({ dia: dProva, ...corridaProva(cfg) });
    } else {
      for (const d of ordem) {
        const pp = pap[d]; let s;
        if (pp === 'longao') s = longao2(f, lg, cfg, w, x.ensaio);
        else if (pp === 'qualidade') s = w === testeW ? qualidade2('teste', Q, cfg, vol)
          : f === 'base' || f === 'leve' || (nivel === 'iniciante' && rpLongao) ? leveRE(Math.max(3, Q - 1), cfg) // iniciante: 1 treino forte por semana (o longão com RP já é)
          : f === 'polimento' ? qualidade2('rp', Q, cfg, vol)
          : f === 'pico' ? qualidade2(meta === '21k' ? 'limiar' : 'tiro', Q, cfg, vol)
          : qualidade2(RODIZIO[f][meta][qi % RODIZIO[f][meta].length], Q, cfg, vol);
        else if (pp === 'ritmo') s = M ? ritmo2(f === 'base' || f === 'leve' ? 'especifico' : f, M, cfg) : leve2(E, cfg);
        else s = leve2(pp === 'regen' ? Math.max(3, Math.min(E, 5)) : E, cfg, pp === 'regen' ? 'RG' : 'L');
        if (pp === 'ritmo' && (f === 'base' || f === 'leve')) s = leve2(E, cfg);
        sess.push({ dia: d, ...s });
      }
    }
    sess = sess.map((s, j) => ({ ...s, id: `r${w}-${s.dia}`, sem: w, ordem: j, data: dataDe(s.dia), min: Math.round(s.blocos.reduce((a, b) => a + (b.sig === 'CAM' ? b.seg : b.seg), 0) / 60) }));
    semanas.push({ n: w, fase: f, alivio: f === 'leve', teste: w === testeW, inicio: dataDe(0), fim: dataDe(6), km: r1(sess.reduce((a, s) => a + (s.km || 0), 0)), sessoes: sess });
  }
  const total = Math.round(semanas.reduce((a, s) => a + s.km, 0)), maxLg = Math.max(...semanas.flatMap(s => s.sessoes.filter(z => z.tipo === 'longao').map(z => z.km)));
  return { v: 2, meta, km: METAS[meta].km, n, dias: ordem.length, nivel, pap, vdot: cfg.vdot || null, semanas, total, maxLg, testeW, ensaios, kmIni: semanas[0].km, kmPico: Math.max(...semanas.map(s => s.km)) };
}
