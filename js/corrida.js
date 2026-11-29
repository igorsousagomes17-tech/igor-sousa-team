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
  polimento: { nome: 'Polimento', txt: 'Menos volume pra chegar descansada e afiada.' },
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
// Siglas da planilha: ritmo pela fração do VDOT (Daniels), FC em % da FC máxima
export const SIGLAS = {
  L: { nome: 'Leve', zona: 'leve', f: [0.62, 0.70], fc: [null, 0.77], sente: 'Conversa fácil, respiração tranquila' },
  LG: { nome: 'Longão', zona: 'longao', f: [0.66, 0.72], fc: [0.74, 0.80], sente: 'Confortável, dá pra falar frases' },
  RP: { nome: 'Ritmo de prova', zona: 'prova', fc: { '5k': [0.90, 0.95], '10k': [0.86, 0.90], '21k': [0.81, 0.85] }, sente: 'Forte mas controlado: o ritmo que você vai segurar na prova' },
  LM: { nome: 'Limiar', zona: 'limiar', f: [0.86, 0.89], fc: [0.85, 0.90], sente: 'Fala só 3 ou 4 palavras; dá pra sustentar uns 25 min' },
  T1: { nome: 'Tiro de 1 km', zona: 'intervalo', f: [0.95, 0.99], fc: [0.90, null], sente: 'Forte, termina querendo parar' },
  TC: { nome: 'Tiro curto (400/800 m)', zona: 'tiro', f: [1.0, 1.05], fc: null, sente: 'Bem forte, mas sem sprintar' }
};
ZONAS.longao = { nome: 'Longão', f: [0.66, 0.72], sens: 'Confortável, dá pra falar frases.' };
const r1 = x => Math.round(x * 10) / 10, rI = x => Math.max(1, Math.round(x));
const kmTxt = x => { const v = r1(x); return Number.isInteger(v) ? String(v) : String(v); };
// Ritmo de prova (s/km): a meta dela, se for possível pelo que ela corre hoje; senão, a previsão
export function ritmoProva(cfg) {
  const km = METAS[cfg.meta].km, prev = cfg.vdot ? previsao(cfg.vdot, km) : null;
  if (cfg.metaSeg && prev) return Math.round(Math.max(cfg.metaSeg, prev * 0.95) / km); // no máximo 5% abaixo do que ela corre hoje
  if (cfg.metaSeg) return Math.round(cfg.metaSeg / km);
  return prev ? Math.round(prev / km) : null;
}
// A meta é realista? 'ok' | 'puxada' (até 5% mais rápida que hoje) | 'alta' (mais que isso: o plano usa o limite)
export function avaliaMeta(cfg) {
  const km = METAS[cfg.meta].km; if (!cfg.metaSeg || !cfg.vdot) return null;
  const prev = previsao(cfg.vdot, km), d = cfg.metaSeg / prev;
  return { prev, diff: prev - cfg.metaSeg, nivel: d >= 1 ? 'ok' : d >= 0.95 ? 'puxada' : 'alta' };
}
// Faixa de ritmo [rápido, lento] s/km de uma sigla
export function paceSigla(sig, cfg) {
  if (sig === 'RP') { const rp = ritmoProva(cfg); return rp ? [rp - 5, rp + 5] : null; }
  const s = SIGLAS[sig]; if (!cfg.vdot || !s?.f) return null;
  return [Math.round(paceDeFrac(cfg.vdot, s.f[1])), Math.round(paceDeFrac(cfg.vdot, s.f[0]))];
}
export function fcSigla(sig, cfg) {
  const s = SIGLAS[sig], fc = s?.fc && (Array.isArray(s.fc) ? s.fc : s.fc[cfg.meta]); if (!fc || !cfg.fcMax) return null;
  const a = fc[0] ? Math.round(cfg.fcMax * fc[0]) : null, b = fc[1] ? Math.round(cfg.fcMax * fc[1]) : null;
  return a && b ? `${a}–${b}` : a ? `${a}+` : `${t('até')} ~${b}`;
}
// FC máxima: a que ela informou, ou estimada pela idade (Tanaka: 208 − 0,7 × idade)
export function fcMaxDe(cfg, perfil) {
  if (cfg.fcMax >= 140 && cfg.fcMax <= 230) return { v: cfg.fcMax, est: false };
  const n = perfil?.nascimento && new Date(perfil.nascimento), id = n && !isNaN(n) ? Math.floor((Date.now() - n) / 31557600000) : null;
  return id >= 14 && id <= 90 ? { v: Math.round(208 - 0.7 * id), est: true } : null;
}

// Volume ------------------------------------------------------------------------------------
const VOL = { '5k': { ini: 12, pico: [18, 35], lg: [6, 10] }, '10k': { ini: 18, pico: [28, 50], lg: [8, 14] }, '21k': { ini: 25, pico: [34, 60], lg: [10, 18] } };
export const PADRAO2 = { '5k': 8, '10k': 10, '21k': 14 };
// Fase de cada semana, como na planilha
export function fase2(w, n, meta) {
  if (w === n - 1) return 'prova';
  if (w === n - 2) return 'polimento';
  if (w === n - 3 && n >= 8) return 'pico';
  if ((w + 1) % 4 === 0) return 'leve';
  if (w < Math.round(n * 0.35)) return 'base';
  if (w < Math.round(n * 0.65)) return 'construcao';
  return 'especifico';
}
export const FASES2 = {
  base: { nome: 'Base', txt: 'Construir o fôlego: muito leve e tiros curtos pra acordar a perna.' },
  construcao: { nome: 'Construção', txt: 'Entram o limiar e os tiros de 1 km. O volume sobe aos poucos.' },
  leve: { nome: 'Semana leve', txt: 'Menos volume de propósito, pra o corpo absorver o treino. Não precisa compensar.' },
  especifico: { nome: 'Específico', txt: 'Treinos no ritmo da prova e longões mais longos.' },
  pico: { nome: 'Pico', txt: 'A semana mais forte do plano, com o maior longão (ou o simulado).' },
  polimento: { nome: 'Polimento', txt: 'O volume cai pra você chegar descansada e afiada. Mantém um pouco de ritmo de prova.' },
  prova: { nome: 'Semana da prova', txt: 'Treino curto, sono em dia e confiança. Agora é aproveitar.' }
};

// Peças de um treino: trechos em km (ou tempo) com sigla; descrição montada igual à planilha
const T = (km, sig, extra = {}) => ({ km, sig, ...extra });                 // trecho em km
const TT = (seg, sig, extra = {}) => ({ seg, sig, ...extra });              // trecho em tempo
const DESC = (seg, txt) => ({ seg, sig: 'CAM', descanso: txt });            // descanso caminhando
function blocosDe(trechos, cfg) {
  const ZS = { L: 'leve', LG: 'longao', RP: 'prova', LM: 'limiar', T1: 'intervalo', TC: 'tiro', CAM: 'caminhada', TR: 'trote' };
  const VEL = { L: 135, LG: 140, RP: 160, LM: 165, T1: 180, TC: 195, CAM: 95, TR: 125 };
  return trechos.map(x => {
    const pace = x.sig === 'CAM' ? null : x.sig === 'TR' ? paceSigla('L', cfg)?.map(v => v + 20) : paceSigla(x.sig, cfg);
    const sPorKm = pace ? (pace[0] + pace[1]) / 2 : 60000 / VEL[x.sig];
    const seg = x.seg ?? Math.round(x.km * sPorKm);
    return { nome: x.nome || (x.sig === 'CAM' ? 'Descanso caminhando' : SIGLAS[x.sig]?.nome || 'Trote'), ...(x.nv ? { nv: x.nv } : {}), seg, zona: ZS[x.sig] || 'leve', sig: x.sig, ...(x.km ? { km: r1(x.km) } : {}), ...(pace ? { pace } : {}), dica: x.dica || SIGLAS[x.sig]?.sente || ZONAS[ZS[x.sig]]?.sens || '' };
  });
}
// Descrição curta de um trecho repetido: "6×400 m forte (descanso 1'30 caminhando)"
const mmss = s => s >= 60 ? `${Math.floor(s / 60)}'${s % 60 ? String(s % 60).padStart(2, '0') : ''}` : `${s}"`;
const distTxt = km => km < 1 ? `${Math.round(km * 1000)} m` : `${dec(kmTxt(km))} km`;

// Monta um treino de qualidade com Q km no total
function qualidade2(tipo, Q, cfg, w) {
  const aq = Q >= 7 ? 2 : 1.5, trechos = [T(aq, 'L', { nome: 'Aquecimento' })]; let meio = '', nome = '';
  const fecha = (feitoKm) => { const des = r1(Math.max(1, Q - aq - feitoKm)); trechos.push(T(des, 'L', { nome: 'Desaquecimento' })); return des; };
  const reps = (n, km, sig, desc, rot) => { for (let i = 0; i < n; i++) { trechos.push(T(km, sig, { nome: `${rot} {i}/{n}`, nv: { i: i + 1, n } })); if (i < n - 1) trechos.push(DESC(desc, '')); } };
  if (tipo === 'tc400' || tipo === 'tc800') {
    const d = tipo === 'tc400' ? 0.4 : 0.8, n = Math.max(4, Math.min(tipo === 'tc400' ? 10 : 6, Math.round((Q - aq - 1.5) * (tipo === 'tc400' ? 1.6 : 0.85)))), desc = tipo === 'tc400' ? 90 : 120;
    reps(n, d, 'TC', desc, 'Tiro'); const des = fecha(n * d); nome = 'Tiro curto';
    meio = t('{q} km: {a} km aquec + {n}×{d} forte (descanso {r} caminhando) + {b} km desaq', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), n, d: distTxt(d), r: mmss(desc), b: dec(kmTxt(des)) });
  } else if (tipo === 't1k') {
    const n = Math.max(3, Math.min(6, Math.round(Q - aq - 2))); reps(n, 1, 'T1', 150, 'Tiro'); const des = fecha(n); nome = 'Tiro de 1 km';
    meio = t('{q} km: {a} km aquec + {n}×1 km forte (descanso {r} caminhando) + {b} km desaq', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), n, r: mmss(150), b: dec(kmTxt(des)) });
  } else if (tipo === 'lm15' || tipo === 'lm2') {
    const d = tipo === 'lm15' ? 1.5 : Math.min(3, Math.max(2, r1((Q - aq - 2) / 2 * 2) / 2)), n = tipo === 'lm15' ? Math.max(2, Math.min(4, Math.floor((Q - aq - 1.5) / 1.5))) : 2, desc = d >= 2.5 ? 180 : 120;
    reps(n, d, 'LM', desc, 'Limiar'); const des = fecha(n * d); nome = 'Limiar';
    meio = t('{q} km: {a} km aquec + {n}×{d} limiar (descanso {r} caminhando) + {b} km desaq', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), n, d: distTxt(d), r: mmss(desc), b: dec(kmTxt(des)) });
  } else if (tipo === 'lmcont') {
    const d = Math.max(3, Math.min(6, Math.round(Q - aq - 1.5))); trechos.push(T(d, 'LM', { nome: 'Limiar contínuo' })); const des = fecha(d); nome = 'Limiar contínuo';
    meio = t('{q} km: {a} km aquec + {d} km contínuos no limiar + {b} km solto', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), d, b: dec(kmTxt(des)) });
  } else if (tipo === 'rp') {
    const n = Math.max(3, Math.min(5, Math.round(Q - aq - 2))); reps(n, 1, 'RP', 60, 'Ritmo de prova'); const des = fecha(n); nome = 'Ritmo de prova';
    meio = t('{q} km: {a} km aquec + {n}×1 km no ritmo de prova (descanso 1\' caminhando) + {b} km desaq', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)), n, b: dec(kmTxt(des)) });
  } else if (tipo === 'fartlek') {
    trechos.length = 0; trechos.push(T(aq, 'L', { nome: 'Aquecimento' }));
    for (let i = 0; i < 8; i++) { trechos.push(TT(60, 'T1', { nome: 'Forte {i}/{n}', nv: { i: i + 1, n: 8 } })); trechos.push(TT(60, 'TR', { nome: 'Trote' })); }
    const feito = 8 * (60 / 300 + 60 / 450); const des = fecha(feito); nome = 'Fartlek';
    meio = t('{q} km: {a} km aquec + 8×(1\' forte + 1\' trote) + leve até fechar {q} km', { q: dec(kmTxt(Q)), a: dec(kmTxt(aq)) }); void des;
  } else if (tipo === 'teste') {
    const d = cfg.meta === '5k' ? 3 : 5; trechos.length = 0; trechos.push(T(2, 'L', { nome: 'Aquecimento' }), T(d, 'T1', { nome: 'Teste de {k} km', nv: { k: d }, dica: 'O máximo que você consegue manter até o fim. Marca o tempo.' }), T(1, 'L', { nome: 'Solto' })); nome = 'Teste de {k} km';
    meio = t('{q} km: 2 km aquec + teste de {d} km no seu máximo + 1 km solto', { q: d + 3, d });
    return { tipo: 'teste', nome, nv: { k: d }, desc: meio, km: d + 3, blocos: blocosDe(trechos, cfg), testeKm: d };
  }
  return { tipo: 'qualidade', nome, desc: meio, km: Q, blocos: blocosDe(trechos, cfg) };
}
// Treino do meio da semana (3+ dias): rodagem com um trecho de ritmo
function ritmo2(f, M, cfg, w) {
  const tr = []; let desc, nome = 'Rodagem';
  if (f === 'base' || f === 'leve') {
    if (f === 'base' && w % 2 === 1 && M >= 6) { tr.push(T(M - 1, 'L'), T(1, 'RP', { nome: 'Ritmo de prova' })); desc = t('{m} km: {a} leve + 1 em ritmo de prova', { m: M, a: M - 1 }); nome = 'Rodagem + ritmo'; }
    else { tr.push(T(M, 'L', { nome: 'Rodagem leve' })); desc = t('{m} km leve', { m: M }); nome = 'Rodagem leve'; }
  } else if (f === 'construcao') {
    const lm = Math.min(4, Math.max(2, M - 5)); tr.push(T(2, 'L'), T(lm, 'LM', { nome: 'Limiar' }), T(M - 2 - lm, 'L')); desc = t('{m} km: 2 leve + {b} limiar + {c} leve', { m: M, b: lm, c: M - 2 - lm }); nome = 'Rodagem + limiar';
  } else if (f === 'polimento' || f === 'prova') {
    const l = Math.max(2, M - 2); tr.push(T(l, 'L'), T(1, 'RP', { nome: 'Ritmo de prova' }), T(1, 'L')); desc = t('{m} km: {a} leve + 1 em ritmo de prova + 1 leve', { m: l + 2, a: l }); nome = 'Rodagem + ritmo';
    return { tipo: 'ritmo', nome, desc, km: l + 2, blocos: blocosDe(tr, cfg) };
  } else {
    const rp = Math.min(6, Math.max(3, M - 3)); tr.push(T(2, 'L'), T(rp, 'RP', { nome: 'Ritmo de prova' }), T(M - 2 - rp, 'L')); desc = t('{m} km: 2 leve + {b} ritmo de prova + {c} leve', { m: M, b: rp, c: M - 2 - rp }); nome = 'Rodagem + ritmo de prova';
  }
  return { tipo: 'ritmo', nome, desc, km: M, blocos: blocosDe(tr, cfg) };
}
function leve2(E, cfg, acel = false) {
  const tr = [T(E, 'L', { nome: 'Rodagem leve' })];
  if (acel) { for (let i = 0; i < 6; i++) { tr.push(TT(15, 'TC', { nome: `Aceleração ${i + 1}/6`, dica: 'Acelera solto uns 80 m, sem travar.' }), TT(45, 'TR', { nome: 'Trote' })); } }
  return { tipo: 'leve', nome: acel ? 'Leve + acelerações' : 'Rodagem leve', desc: acel ? t('{m} km leve + 6 acelerações de 80 m', { m: E }) : t('{m} km leve', { m: E }), km: E, blocos: blocosDe(tr, cfg) };
}
function longao2(f, L, cfg, w, n) {
  const meta = cfg.meta, tr = []; let desc, nome = 'Longão', nota = '';
  if (f === 'pico' && meta !== '5k') {
    const rp = meta === '21k' ? Math.min(12, L - 6) : Math.min(6, L - 4), ini = meta === '21k' ? 4 : 2, fim = r1(L - ini - rp);
    tr.push(T(ini, 'LG'), T(rp, 'RP', { nome: 'Ritmo de prova' }), T(fim, 'L', { nome: 'Solto' })); nome = 'Simulado';
    desc = t('Simulado de {l} km: {a} leve + {b} no ritmo de prova + {c} solto', { l: L, a: ini, b: rp, c: dec(kmTxt(fim)) });
    nota = t('Ensaio geral: mesmo horário, tênis, roupa e o que você vai comer e tomar na prova.');
  } else if (f === 'especifico' && meta !== '5k' && w % 2 === 0) {
    const rp = meta === '21k' ? Math.min(5, Math.max(3, Math.round(L / 4))) : Math.min(3, Math.max(2, Math.round(L / 5)));
    tr.push(T(L - rp, 'LG'), T(rp, 'RP', { nome: 'Final no ritmo de prova' })); nome = 'Longão com final forte';
    desc = t('{l} km, últimos {b} em ritmo de prova', { l: L, b: rp });
  } else { tr.push(T(L, f === 'leve' || f === 'polimento' ? 'L' : 'LG', { nome: 'Longão' })); desc = t('{l} km longão', { l: L }); }
  if (meta === '21k' && L >= 15 && !nota) nota = t('Ensaio de nutrição: gel aos 40 min (sempre com água). Leva água se passar de 1 hora.');
  else if (!nota && L >= 14) nota = t('Leva água e toma em goles a cada 15–20 min.');
  return { tipo: 'longao', nome, desc, nota, km: L, blocos: blocosDe(tr, cfg) };
}
const corridaProva = cfg => {
  const M = METAS[cfg.meta], rp = ritmoProva(cfg);
  return { tipo: 'prova', nome: 'Prova: {k}', nv: { k: M.nome }, desc: t('PROVA {k}', { k: M.nome }), km: r1(M.km), nota: t('Começa os primeiros 2 a 3 km uns 10 s/km mais devagar que o ritmo de prova. Depois segura o ritmo. Se sobrar, acelera no fim.'),
    blocos: blocosDe([T(1, 'L', { nome: 'Aquecimento leve', dica: 'Trote leve e 3 acelerações curtas. Nada de cansar antes da largada.' }), T(M.km, 'RP', { nome: 'Prova: {k}', nv: { k: M.nome } })], cfg), ...(rp ? {} : {}) };
};
// Ordem dos treinos na semana: longão no dia escolhido; qualidade o mais longe possível dele; ritmo longe dos dois
function papeis(dias, longao) {
  const ds = [...new Set(dias)].sort((a, b) => a - b), L = ds.includes(longao) ? longao : ds[ds.length - 1], outros = ds.filter(d => d !== L);
  const dist = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
  const p = {}; p[L] = 'longao'; if (!outros.length) return p;
  // qualidade: maior distância do longão (e não no dia seguinte a ele)
  const q = [...outros].sort((a, b) => dist(b, L) - dist(a, L) || a - b)[0]; p[q] = 'qualidade';
  const resto = outros.filter(d => d !== q);
  if (resto.length && ds.length >= 3) { const m = [...resto].sort((a, b) => Math.min(dist(b, L), dist(b, q)) - Math.min(dist(a, L), dist(a, q)) || b - a)[0]; p[m] = ds.length >= 4 ? 'ritmo' : 'ritmo'; }
  resto.forEach(d => { if (!p[d]) p[d] = 'leve'; });
  return p;
}
// Rodízio da qualidade (ondulatório): muda o estímulo toda semana dentro da fase
const RODIZIO = {
  base: { '5k': ['tc400', 'fartlek', 'tc800'], '10k': ['tc400', 'tc800', 'fartlek'], '21k': ['tc400', 'tc800', 'fartlek'] },
  construcao: { '5k': ['t1k', 'tc800', 'lm15', 'tc400'], '10k': ['tc800', 'lm15', 't1k', 'lm2'], '21k': ['tc800', 'lm15', 't1k', 'lm2'] },
  especifico: { '5k': ['t1k', 'tc400', 'lmcont', 'tc800'], '10k': ['t1k', 'lm2', 'tc400', 'lmcont'], '21k': ['t1k', 'lm2', 'tc400', 'lmcont'] },
  pico: { '5k': ['t1k'], '10k': ['lm2'], '21k': ['lmcont'] }
};
export function gerarPlano2(cfg) {
  const meta = METAS[cfg.meta] ? cfg.meta : '21k', V = VOL[meta], n = Math.max(6, Math.min(20, cfg.semanas || PADRAO2[meta]));
  const ini = Math.max(V.ini * 0.7, Math.min(V.pico[1] * 0.8, cfg.kmAtual || V.ini)), pico = Math.max(V.pico[0], Math.min(V.pico[1], ini * 1.5));
  const lgMax = meta === '21k' ? (pico >= 40 ? 20 : V.lg[1]) : V.lg[1], lgIni = Math.max(V.lg[0], Math.round(ini * 0.38));
  const dias = (cfg.diasSem?.length ? cfg.diasSem : [1, 3, 6]).slice(0, 5), pap = papeis(dias, cfg.longao ?? dias[dias.length - 1]);
  const ordem = Object.keys(pap).map(Number).sort((a, b) => a - b), build = Math.max(1, n - 3);
  const testeW = n >= 8 ? [...Array(n).keys()].filter(w => fase2(w, n, meta) === 'leve').sort((a, b) => Math.abs(a - n * 0.55) - Math.abs(b - n * 0.55))[0] : null;
  const inicio = segundaDe(cfg.inicio ? new Date(cfg.inicio + 'T12:00:00') : new Date());
  const provaDia = cfg.prova ? (new Date(cfg.prova + 'T12:00:00').getDay() + 6) % 7 : pap.longao ? null : null;
  const semanas = []; let volAnt = ini, lgAnt = lgIni;
  for (let w = 0; w < n; w++) {
    const f = fase2(w, n, meta), k = Math.min(1, w / build);
    let vol = ini + (pico - ini) * k, lg = lgIni + (lgMax - lgIni) * k;
    if (f === 'leve') { vol = volAnt * 0.8; lg = lgAnt * 0.8; }
    if (f === 'polimento') { vol = pico * 0.72; lg = lgMax * 0.6; }
    if (f === 'prova') { vol = pico * 0.45; }
    vol = Math.round(vol); lg = Math.round(lg);
    if (f !== 'leve' && f !== 'polimento' && f !== 'prova') { volAnt = vol; lgAnt = lg; }
    const Q = Math.max(5, Math.min(10, Math.round(vol * 0.24))), nRitmo = ordem.filter(d => pap[d] === 'ritmo').length, nLeve = ordem.filter(d => pap[d] === 'leve').length;
    const M = nRitmo ? Math.max(5, Math.min(10, Math.round(vol * 0.22))) : 0, E = nLeve ? Math.max(4, Math.min(10, Math.round((vol - lg - Q - M) / nLeve))) : 0;
    const segunda = new Date(inicio.getTime() + w * 7 * 86400000), dataDe = d => { const x = new Date(segunda.getTime() + d * 86400000); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const qi = Math.max(0, w - (f === 'base' ? 0 : f === 'construcao' ? Math.round(n * 0.35) : Math.round(n * 0.65)));
    let sess = [];
    if (f === 'prova') {
      const dProva = provaDia ?? ordem[ordem.length - 1], antes = ordem.filter(d => d < dProva);
      const qd = antes[0], md = antes.length >= 2 ? antes[antes.length - 1] : null;
      if (qd != null) sess.push({ dia: qd, ...qualidade2('rp', Math.max(5, Math.round(pico * 0.15)), cfg, w) });
      if (md != null && md !== qd) sess.push({ dia: md, ...ritmo2('prova', 5, cfg, w) });
      sess.push({ dia: dProva, ...corridaProva(cfg) });
    } else {
      for (const d of ordem) {
        const pp = pap[d]; let s;
        if (pp === 'longao') s = longao2(f, lg, cfg, w, n);
        else if (pp === 'qualidade') s = w === testeW ? qualidade2('teste', Q, cfg, w) : f === 'leve' ? (w % 8 === 3 ? { ...ritmo2('base', Q, cfg, 1), nome: 'Progressivo', desc: t('{m} km progressivo: {a} leve + 2 em ritmo de prova', { m: Q, a: Q - 2 }) } : leve2(Q, cfg, true)) : f === 'polimento' ? qualidade2('rp', Q, cfg, w) : qualidade2(RODIZIO[f][meta][qi % RODIZIO[f][meta].length], Q, cfg, w);
        else if (pp === 'ritmo') s = ritmo2(f, M, cfg, w);
        else s = leve2(E, cfg);
        sess.push({ dia: d, ...s });
      }
    }
    sess = sess.map((s, j) => ({ ...s, id: `r${w}-${s.dia}`, sem: w, ordem: j, data: dataDe(s.dia), min: Math.round(s.blocos.reduce((a, b) => a + b.seg, 0) / 60) }));
    semanas.push({ n: w, fase: f, alivio: f === 'leve', teste: w === testeW, inicio: dataDe(0), fim: dataDe(6), km: r1(sess.reduce((a, s) => a + (s.km || 0), 0)), sessoes: sess });
  }
  const total = Math.round(semanas.reduce((a, s) => a + s.km, 0)), maxLg = Math.max(...semanas.flatMap(s => s.sessoes.filter(x => x.tipo === 'longao').map(x => x.km)));
  return { v: 2, meta, km: METAS[meta].km, n, dias: ordem.length, pap, vdot: cfg.vdot || null, semanas, total, maxLg, testeW, kmIni: Math.round(ini), kmPico: Math.round(pico) };
}
