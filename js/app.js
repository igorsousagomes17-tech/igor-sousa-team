const C0 = window.ISTEAM_CONFIG;
const DEMO = !!(C0.DEMO || new URLSearchParams(location.search).has('demo'));
// Indicação (10/12): link da amiga traz ?ind=CÓDIGO. Guarda no aparelho e já preenche o cadastro.
{ const ind = new URLSearchParams(location.search).get('ind'); if (ind && /^[0-9a-z]{4,20}$/i.test(ind)) try { localStorage.setItem('isteam:ind', ind.toLowerCase()); } catch {} }
const codIndicacao = () => { try { return localStorage.getItem('isteam:ind') || ''; } catch { return ''; } };
const db = DEMO ? await import('./db-mock.js') : await import('./db.js');
import { posterDe, ligarAvisoRemoto, beep, $, $$, esc, toast, fecharToast, overlay, closeOverlay, fmtMin, hoje, primeiroNome, fmtData, videoModal, restTimer, tabs, cardImagem, salvarGaleria, baixarImagem, pararDescanso, congelarTrabalho, descansoAtivo, minimizarDescanso, campoSenha, traduzErro, semCarga, marcarSemPeso, semPesoMarcado, trabalhoFim, abrirTimer, encerrarTrabalho, avisoAtual, ajustaAbas , nativoApp, compartilharNativo } from './ui.js';
import { DESAFIO, saudeTrava, saudeCuidado } from './desafio.js';
import { t, t as T, tp, num, dec, dataLocal, idioma, setIdioma, IDIOMAS, infoIdioma, loc, tc, tlivre, ligarTradutor } from './i18n.js';
import * as A from './acolhe.js';
import { cargaPorNome, equivalentes, chaveEx, casaEx } from './conteudo.js';
import { videoDe, animDe, ehAnim, BIBLIOTECA } from './animacoes.js';
import * as K from './kcal.js'; // T = t, pra quando "t" já é nome de variável
import * as W from './agua.js'; // meta de água do dia
import * as N from './natal.js'; // Desafio de Natal (09/12/2026, migração 039)
{ const st = document.createElement('style'); st.textContent = N.CSS; document.head.appendChild(st); }
import * as J from './janeiro.js'; // Seu 2026 + Dia da Desistência (31/12)
import * as NUT from './nutri.js'; // Nutri do Time: plano alimentar da Laura por faixa de kcal (09/12)

const C = window.ISTEAM_CONFIG;
// App das lojas (Capacitor): sem link de compra (regra da Apple/Google) e sem texto de "instalar na tela inicial"
const NATIVO = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (NATIVO) document.documentElement.classList.add('nativo');
const app = $('#app');
const S = { user: null, perfil: null, plano: null, programas: null, sessao: null };

// Versão nova do app: o celular baixa em segundo plano e, quando ela assume, recarrega sozinho (no máximo 1 vez).
// Sem isso o app instalado continuava mostrando a versão antiga até fechar e abrir 2 vezes.
const TELA_CALMA = /^(#(home|entrada|login|treino|videos|pontos|evolucao|perfil|comunidade|lib|admin|corridaAlunas|leiturasAdmin)?)$/; let recarregarDepois = false; // 24/12: o painel do Igor também recarrega sozinho na versão nova (ele ficava preso na antiga)
if ('serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller; let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!tinha || recarregou) return; recarregou = true; if (!TELA_CALMA.test(location.hash) || document.querySelector('.modal')) { recarregarDepois = true; return; } location.reload(); }); // no meio do treino, da aula, do card ou da anamnese: espera ela voltar pra uma aba
  navigator.serviceWorker.register('sw.js').then(r => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }); }).catch(() => {});
}
// O que a 1ª abertura baixou antes do SW assumir (demo, capas, fontes) também fica guardado pra abrir sem sinal
if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(r => setTimeout(() => { try { const urls = performance.getEntriesByType('resource').map(x => x.name).filter(u => { try { const h = new URL(u); return (h.origin === location.origin && !/sw\.js/.test(h.pathname)) || /fonts\.(googleapis|gstatic)\.com$/.test(h.hostname); } catch { return false; } }); r.active?.postMessage({ tipo: 'guardar', urls: [...new Set(urls)] }); } catch {} }, 4000)).catch(() => {});

// ROTEADOR ----------------------------------------------------------------
const routes = {};
let pararSpin = null; // aula de spinning rodando (para quando ela sai da tela)
// Cada tela entra no histórico do navegador: o "voltar" do celular volta pra tela anterior em vez de fechar o app.
// Erros no celular da aluna vão pro painel do Igor (30/11: parar de descobrir bug pela aluna). No máx. 8 por abertura, sem repetir.
{ const vistos = new Set(); let n = 0;
  const manda = (msg, onde) => { msg = String(msg || '').slice(0, 500); if (!msg || /ResizeObserver loop|Script error\.?$|AbortError|operation was aborted|Load failed|Failed to fetch|NetworkError|cancel/i.test(msg)) return; const k = msg + onde; if (vistos.has(k) || ++n > 8) return; vistos.add(k);
    (self.caches ? caches.keys().catch(() => []) : Promise.resolve([])).then(ks => db.registrarErro?.({ msg, onde: String(onde || '').slice(0, 300), tela: String(rotaAtual || location.hash.slice(1) || '').slice(0, 40), versao: (ks.find(x => /^isteam-v/.test(x)) || '').replace('isteam-', '').slice(0, 20), aparelho: navigator.userAgent.slice(0, 200) })); };
  addEventListener('error', e => { if (e.message) manda(e.message, `${(e.filename || '').split('/').pop()}:${e.lineno || ''}`); });
  addEventListener('unhandledrejection', e => { const r = e.reason; manda(r?.message || String(r), (r?.stack || '').split('\n')[1]?.trim()); }); }
let rotaAnterior = null, abaDeHome = false, rotaAtual = null, argAtual = null, voltarOverlay = null, duvidaNoTreino = false, cancelarPopup = null;
// Resposta rápida no 4G ruim: se o banco demorar, segue com o que tem guardado no celular.
// Plano, programas, recado e desafio quase não mudam: no 4G, cada toque no Início não baixa tudo de novo (no máximo a cada 3 min)
const fresco = {}, limpaFresco = () => Object.keys(fresco).forEach(k => { if (!/^(recado|desafio|plano@)/.test(k)) delete fresco[k]; }); // treino/série/foto nova: Evolução e Início buscam de novo
const cache3 = (k, fn) => { const c = fresco[k]; if (c && Date.now() - c.t < 180000) return Promise.resolve(c.v); return fn().then(v => { if (v != null) fresco[k] = { t: Date.now(), v }; return v; }); };
let redeTravada = 0; // boot esperou a rede à toa (Wi-Fi sem internet, 4G travado): por 1 min, quem tem o guardado no celular usa ele na hora (05/12: 9,5 s no logo)
const rapido = (p, fb, ms = 5000) => (ms = fb != null && Date.now() - redeTravada < 60000 ? Math.min(ms, 600) : ms,  Promise.race([Promise.resolve(p).catch(() => fb), new Promise(r => setTimeout(() => r(fb), ms))]).then(v => v ?? fb));
function go(name, arg, { hist = true } = {}) {
  if (name === 'admin' && S.perfil && S.perfil.role !== 'admin') name = 'home'; // #admin digitado pela aluna: abre o Início, não a casca do painel (crítico 06/12)
  if (name !== 'admin') document.body.classList.remove('desk-admin'); // painel largo do computador é só do painel
  if (!routes[name]) name = 'home';
  if (recarregarDepois && TELA_CALMA.test('#' + name) && !document.querySelector('.modal')) { recarregarDepois = false; history.replaceState({ name, arg: null }, '', '#' + name); return location.reload(); } // versão nova chegou no meio de algo: atualiza na próxima aba
  if (!S.perfil && !['entrada', 'login', 'convite'].includes(name)) name = 'entrada';
  if (S.perfil?.senha_trocada === false && S.perfil.role !== 'admin' && !emDesafio() && !['entrada', 'login', 'convite'].includes(name)) { fecharToast(); return criarSenha(); }
  if (emDesafio() && !['entrada', 'login', 'convite', 'desafio', 'sessao', 'fim', 'card'].includes(name)) name = 'desafio'; // desafio grátis: não vê time, ranking nem nada das alunas
  if (S.perfil?.aguardando && !S.perfil.ativa && S.perfil.role !== 'admin' && !['entrada', 'login', 'convite'].includes(name)) { fecharToast(); return telaAguardando(); } // cadastro do convite: só a espera e a anamnese até o Igor liberar // 1º acesso: voltar/URL não pula a troca da senha
  fecharToast(); A.fecharPasseio(); if (name !== 'spinAula' && name !== 'corridaTreino') { pararSpin?.(); pararSpin = null; }
  // "? Dúvida" no meio do treino: abre o tira-dúvidas sem pausar o treino nem matar o descanso (só minimiza)
  if (rotaAtual === 'sessao' && name === 'assistente' && S.sessao) { duvidaNoTreino = true; clearInterval(clockIv); minimizarDescanso(); }
  else if ((['sessao', 'fim'].includes(rotaAtual) || duvidaNoTreino) && !['sessao', 'fim'].includes(name)) { duvidaNoTreino = false; sairDaSessao(); }
  else if (['sessao', 'fim'].includes(name)) duvidaNoTreino = false;
  arg = arg ?? null;
  const st = { name, arg };
  // Abas de baixo (Android): Início → aba empilha; aba → aba troca no lugar; aba → Início volta. Assim o voltar do Início sai do app.
  const abas = new Set($$('.tabs .tab').map(b => b.dataset.go)), entreAbas = hist && abas.has(rotaAtual) && abas.has(name) && rotaAtual !== name && arg == null;
  if (entreAbas && name === 'home' && abaDeHome && history.state?.name === rotaAtual) { abaDeHome = false; history.back(); return; }
  if (hist) abaDeHome = entreAbas ? (rotaAtual === 'home' || abaDeHome) : false;
  if (entreAbas && rotaAtual !== 'home' && name !== 'home') { history.replaceState(st, '', '#' + name); hist = false; }
  if (hist && rotaAtual === null && !history.state) { history.replaceState({ guarda: 1 }, '', location.hash || '#'); history.pushState(st, '', '#' + name); hist = false; } // 26/12 (Carla): app aberto do zero não tinha nada embaixo e o voltar com pop-up aberto fechava o app (e o texto digitado)
  if (hist) { const igual = name === rotaAtual && (arg === argAtual || name === 'treino'); /* trocar de treino na aba Treino não empilha (voltar sai da aba) */ if (rotaAtual === null || igual || rotaAtual === 'card' /* 12/12 (Bia): saindo do "Treino feito" ele sai do histórico (voltar não reabre o card) */ || ['entrada', 'login', 'convite'].includes(rotaAtual) && !(name === 'login' || (name === 'convite' && rotaAtual === 'entrada'))) history.replaceState(st, '', '#' + name); else history.pushState(st, '', '#' + name); }
  if (name !== rotaAtual) rotaAnterior = rotaAtual; rotaAtual = name; argAtual = arg;
  $$('.tabs .tab').forEach(t => t.classList.toggle('on', t.dataset.go === name)); // acende a aba na hora, antes de carregar
  window.scrollTo(0, 0); Promise.resolve(routes[name](arg)).then(() => { if (rotaAtual === name) window.scrollTo(0, 0); });
}
// Dia/mês no fuso do celular (nunca toISOString, que é Londres: treino às 22h caía no dia/mês seguinte)
const diaLocal = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mesLocal = (d = new Date()) => diaLocal(d).slice(0, 7);
const comLimite = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('lento')), ms))]);
const repoe = () => history.pushState({ name: rotaAtual, arg: argAtual }, '', '#' + rotaAtual);
window.addEventListener('popstate', ev => {
  if (!(ev.state?.name === 'home' && abaDeHome)) abaDeHome = false;
  if (voltarOverlay) { voltarOverlay(); return repoe(); } // anamnese: voltar = pergunta anterior
  if ($('#overlay').innerHTML) { closeOverlay(); const c = cancelarPopup; cancelarPopup = null; c?.(); return repoe(); } // voltar fecha pop-up primeiro (pergunta aberta = cancelada)
  if (minimizarDescanso()) return repoe(); // descanso aberto: voltar só minimiza, o tempo continua
  if (rotaAtual === 'spinAula' && $('#sPausa') && !$('#sPausa').disabled) { $('#sSair').click(); return repoe(); }
  if (rotaAtual === 'corridaTreino' && $('#cPausa') && !$('#cPausa').disabled) { $('#cSair').click(); return repoe(); } // corrida rodando: idem // aula rodando: voltar pergunta (não perde a aula)
  if (ev.state?.guarda) { // 26/12: fundo do histórico (app aberto do zero). Nada aberto: no Início sai do app como antes; noutra tela vai pro Início
    if (['home', 'admin', 'desafio', 'entrada'].includes(rotaAtual)) return history.back();
    const dest = S.perfil ? (S.perfil.role === 'admin' ? 'admin' : 'home') : 'entrada'; const avisa = rotaAtual === 'sessao' && S.sessao;
    history.pushState({ name: dest, arg: null }, '', '#' + dest); go(dest, null, { hist: false }); if (avisa && S.sessao) toast(t('Treino pausado. Tá tudo salvo: é só tocar em Continuar.')); return;
  }
  const st = ev.state || { name: S.perfil ? 'home' : 'entrada' };
  if (!S.perfil && !['entrada', 'login', 'convite'].includes(st.name)) return go('entrada', null, { hist: false });
  if (S.perfil && ['entrada', 'login', 'convite'].includes(st.name)) { history.replaceState({ name: 'home', arg: null }, '', '#home'); return go('home', null, { hist: false }); }
  const avisaPausa = rotaAtual === 'sessao' && S.sessao && st.name !== 'sessao' && st.name !== 'fim';
  go(st.name, st.arg, { hist: false });
  if (avisaPausa && S.sessao) toast(t('Treino pausado. Tá tudo salvo: é só tocar em Continuar.'));
});
// Botão voltar do Android no app da loja (07/12, Igor: "clico em voltar e a tela não volta"). No Android novo o sistema
// nem sempre devolve o voltar pra página: aqui o app assume. Tem pra onde voltar → volta (fecha pop-up, minimiza descanso,
// pergunta antes de sair do treino, igual ao voltar do navegador). No Início (ou sem histórico) → minimiza o app, sem fechar.
if (NATIVO && window.Capacitor?.getPlatform?.() === 'android') {
  const AppNat = window.Capacitor.Plugins?.App;
  AppNat?.addListener?.('backButton', ({ canGoBack }) => {
    const raiz = ['home', 'entrada', 'desafio', 'admin'].includes(rotaAtual) && !$('#overlay').innerHTML && !voltarOverlay;
    if (!raiz) return canGoBack ? history.back() : go(S.perfil ? (S.perfil.role === 'admin' ? 'admin' : 'home') : 'entrada');
    AppNat.minimizeApp?.() ?? AppNat.exitApp?.();
  });
}
// Pergunta simples no estilo do app (sem pop-up do navegador)
// Pop-up com várias opções (a 1ª em destaque, a última discreta). Resolve o índice escolhido.
function escolher(titulo, texto, opcoes) {
  return new Promise(res => {
    overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${esc(titulo)}</h2><p class="muted">${esc(texto)}</p>${opcoes.map((o, i) => i === opcoes.length - 1 && opcoes.length > 2 ? `<button class="link-fim" data-o="${i}" style="margin-top:0">${esc(o)}</button>` : `<button class="btn sm ${i ? 'ghost' : ''}" data-o="${i}">${esc(o)}</button>`).join('')}</div></div>`);
    cancelarPopup = () => res(-1); // voltar do celular: -1
    $$('#m [data-o]').forEach(b => b.onclick = () => { cancelarPopup = null; closeOverlay(); res(+b.dataset.o); });
  });
}
// Pausa sozinha (10 min parada): fica na tela do treino com um véu, 1 toque pra continuar (antes ia pro Início e ela tinha que achar o card)
const semAc = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// "3 h 5 min" / "12 min" (antes "Ficou 180 min fora")
const durHM = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; };
const txtParado = ms => t('Ficou {t} parado (esse tempo não conta). Se for continuar, faz uma série leve antes pra aquecer de novo.', { t: durHM(ms) });
function aquecerDepois(s) { if (!s?.aquecer) return; const ms = s.aquecer; delete s.aquecer; salvaSessao(); setTimeout(() => toast(t('Ficou {t} fora: o músculo esfriou. Faz uma série leve antes de seguir, pra aquecer de novo.', { t: durHM(ms) }), false, { fixo: true }), 700); }
function veuPausa(txt, desde) {
  if (!txt && desde) { txt = txtParado(Date.now() - desde); const iv = setInterval(() => { const p = $('#veu-t'); if (!p) return clearInterval(iv); p.textContent = txtParado(Date.now() - desde); }, 15000); } // tempo de verdade, não sempre "10 min" (19/12, Renata)
  document.documentElement.dataset.veu = Date.now(); // o aviso "Descanso acabou há N min · bora" não aparece depois do "faz uma série leve antes"
  overlay(`<div class="modal" id="m"><div class="box" style="padding:20px;display:flex;flex-direction:column;gap:12px;text-align:center"><div style="font-size:2.5rem;line-height:1">⏸</div><h2>${esc(t('Pausei seu treino'))}</h2><p class="muted" id="veu-t">${esc(txt || t('Ficou 10 min parado. O tempo parado não conta, e tá tudo salvo.'))}</p><button class="btn" id="veu-c">▶ ${esc(t('Continuar de onde parei'))}</button><button class="btn ghost sm" id="veu-h">${esc(t('Ir pro Início'))}</button></div></div>`);
  const sai = dest => { voltarOverlay = null; closeOverlay(); if (dest) go('home'); else if (rotaAtual === 'sessao') routes.sessao(); else go('sessao'); };
  voltarOverlay = () => sai(true); $('#veu-c').onclick = () => sai(false); $('#veu-h').onclick = () => sai(true);
}
function perguntar(titulo, texto, sim, nao) {
  return new Promise(res => {
    overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${esc(titulo)}</h2><p class="muted">${esc(texto)}</p><button class="btn sm" id="q-s">${esc(sim)}</button><button class="btn ghost sm" id="q-n">${esc(nao)}</button></div></div>`);
    cancelarPopup = () => res(null); // voltar do celular: null (nem sim nem não)
    $('#q-s').onclick = () => { cancelarPopup = null; closeOverlay(); res(true); }; $('#q-n').onclick = () => { cancelarPopup = null; closeOverlay(); res(false); };
  });
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go, g.dataset.arg); }
  const v = e.target.closest('[data-vid]'); if (v) videoModal(v.dataset.vid, v.dataset.url, v.dataset.dica);
});
// Altura real das abas (com letra grande elas crescem): a barra do chat e os avisos ficam logo acima, sem fresta
// Capas dos programas só baixam quando aparecem na tela (o Início não gasta 84 KB com o que ela nem rolou até ver)
let obsCapa = null;
function capasQuandoAparecer() { const els = $$('[data-bg]'); if (!els.length) return; const poe = el => { el.style.backgroundImage = `url(${el.dataset.bg}), linear-gradient(160deg,#5c2a08,#1a1a1d 70%)`; /* sem sinal a capa não abre: fica o degradê laranja, não um bloco preto */ el.removeAttribute('data-bg'); };
  if (!('IntersectionObserver' in window)) return els.forEach(poe); obsCapa?.disconnect(); obsCapa = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { poe(x.target); obsCapa.unobserve(x.target); } }), { rootMargin: (navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType || '') ? '0px' : '60px') /* 19/12 (Bia): 200 px baixava a lista inteira numa tela de 640 */ }); els.forEach(el => obsCapa.observe(el)); }
function render(html, tab) { app.innerHTML = html + (tab ? tabs(tab) : ''); if (tab) ajustaAbas(); capasQuandoAparecer(); const tb = tab && app.querySelector('.tabs'); if (tb) document.documentElement.style.setProperty('--tabsH', tb.offsetHeight + 'px'); }

// STREAK semanal: semanas seguidas com pelo menos 1 treino (contadas em dias pra exibir)
function streakDias(sessoes) {
  sessoes = sessoes.filter(s => treinoCompleto(s)); // decisão do Igor: só treino completo conta (igual meta e desafio)
  const dias = new Set(sessoes.map(s => diaLocal(s.finalizada_em)));
  let n = 0, d = new Date();
  for (let i = 0; i < 400; i++) { const k = diaLocal(d); if (dias.has(k)) n++; else if (i > 0 && n > 0 && !dias.has(k)) { /* tolera dias sem treino dentro da semana */ } d.setDate(d.getDate() - 1); if (i > 7 && n === 0) break; }
  // simplificação v1: dias com treino nos últimos 30 dias contínuos sem semana vazia
  const semanas = new Set(sessoes.map(s => isoWeek(new Date(s.finalizada_em))));
  // Semana protegida (crítico 06/12, migração 038): viagem, doença... ela protege a semana e a sequência não zera.
  // E 1 semana sem treino a cada 2 meses passa sozinha (não pune quem escorregou uma vez). Semana sem treino não soma, só não quebra.
  const prot = new Set([...(S.perfil?.semanas_protegidas || []), ...SEMANAS_DO_TIME]), wkDe = j => isoWeek(new Date(Date.now() - j * 7 * 86400000));
  let k = semanas.has(wkDe(0)) || prot.has(wkDe(0)) ? 0 : 1, count = 0, folgaEm = -99;
  for (let j = k; j < 400; j++) { const w = wkDe(j);
    if (semanas.has(w)) { count++; continue; }
    if (prot.has(w)) continue;
    if (count > 0 && j - folgaEm >= 8 && semanas.has(wkDe(j + 1))) { folgaEm = j; continue; } // 1 folga a cada 8 semanas, só no meio da sequência
    break; }
  return { dias: n, semanas: count, protegida: (prot.has(wkDe(0)) && !(SEMANAS_DO_TIME.includes(wkDe(0)) && semanas.has(wkDe(0)))) /* semana de festas: quem treinou vê o 🔥 */ || (!semanas.has(wkDe(0)) && prot.has(wkDe(1))) };
}
// Semana de festas (crítico 27/12): 28/12/2026 a 03/01/2027 vale como protegida pra todas, sem ela precisar tocar em nada.
const SEMANAS_DO_TIME = ['2026-53'];
const fogo = st => (st.protegida ? '🛡️ ' : '🔥 ') + tp(st.semanas, '{n} semana', '{n} semanas');
// "Treino A" é o nome gravado no banco (fica em português); na tela aparece no idioma dela.
const nomeTreino = x => String(x || '').replace(/^Treino ([A-Z])$/, (_, l) => t('Treino {l}', { l }));
// Programa extra ("Fortalecimento pra corrida · Base 1 · pernas e core") → só "Base 1" onde falta espaço
const notaDe = nome => { const n = db.LS.get('notasEx', {}); return n[chaveEx(nome)] || ''; };
const salvaNota = (nome, v) => { const n = db.LS.get('notasEx', {}); if (v) n[chaveEx(nome)] = v.slice(0, 160); else delete n[chaveEx(nome)]; db.LS.set('notasEx', n); };
const nomeCurto = x => { if (/^Treino [A-Z]$/.test(x || '')) return nomeTreino(x); const ps = String(x || '').split(' · ');
  // Programa extra: "HIIT · Bike" / "HIIT · Em casa · circuito" (antes só "Bike" ou "Em casa": o story não dizia o que ela fez)
  if (ps.length > 1 && /^(HIIT|Treino em casa|Mobilidade|Corrida)/i.test(ps[0])) { const pr = ps[0].replace(/\s*\d+\s*min$/i, '').replace(/^Treino em casa$/i, 'Em casa'), r = ps.slice(1).join(' · ').replace(/\s*·\s*\d+\s*s\b.*$/i, ''); return r.toLowerCase().startsWith(pr.toLowerCase()) ? r : pr + ' · ' + r; }
  return ps[1] || String(x || ''); };
// Título de capa sem quebrar palavra no meio: diminui a letra até a maior palavra caber
// Em rem: com a letra grande do celular, o título cresce junto (mínimo 14 px)
const tamTitulo = (txt, largura, base) => { const L = Math.max(...String(txt || '').split(/\s+/).map(w => w.length), 1); return (Math.min(base, Math.max(14, largura / (L * 0.64))) / 16).toFixed(3) + 'rem'; };
// Seletor de idioma (Perfil e tela de entrada): trocar re-desenha a tela atual na hora.
function escolherIdioma() {
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:8px"><h2>🌐 ${t('Idioma')}</h2><div class="opcoes">${IDIOMAS.map(i => `<button type="button" class="opc ${i.id === idioma() ? 'on' : ''}" data-l="${i.id}" lang="${i.id}"><span style="font-size:1.25rem;margin-right:8px">${i.flag}</span>${i.nome}</button>`).join('')}</div><button class="btn ghost sm" id="lc" style="margin-top:4px">${t('Fechar')}</button></div></div>`);
  $('#lc').onclick = closeOverlay; $('#m').addEventListener('click', x => { if (x.target.id === 'm') closeOverlay(); });
  $$('[data-l]').forEach(b => b.onclick = async () => { await setIdioma(b.dataset.l); closeOverlay(); if (rotaAtual && routes[rotaAtual]) routes[rotaAtual](argAtual); });
}
// "Aa" na entrada, no login e no 1º acesso: aumenta a letra antes de entrar (antes só existia no fim do Perfil)
const botaoLetra = (inline = false) => `<button class="langbtn ${inline ? 'inline' : ''} aabtn" data-aa aria-label="${t('Tamanho da letra')}">Aa${letraAtual() ? '+'.repeat(letraAtual().length) : ''}</button>`;
// Redesenha a tela com a letra nova sem apagar o que ela já digitou (nome, e-mail, senha…)
document.addEventListener('click', e => { if (!e.target.closest('[data-aa]')) return; const ord = ['', 'g', 'gg'], nv = ord[(ord.indexOf(letraAtual()) + 1) % 3], nome = { '': 'Normal', g: 'Grande', gg: 'Maior' };
  const dig = $$('.view input, .view textarea, .view select').map(x => [x.id, x.type === 'checkbox' || x.type === 'radio' ? x.checked : x.value]).filter(([id]) => id), foco = document.activeElement?.id;
  aplicaLetra(nv); if (rotaAtual && routes[rotaAtual]) routes[rotaAtual](argAtual); else if (S.perfil?.senha_trocada === false) criarSenha();
  dig.forEach(([id, v]) => { const x = document.getElementById(id); if (!x) return; if (typeof v === 'boolean') x.checked = v; else if (v !== '') x.value = v; });
  $$('[data-aa]').forEach(b => b.textContent = 'Aa' + (nv ? '+'.repeat(nv.length) : '')); if (foco) document.getElementById(foco)?.focus?.();
  toast(nv === 'gg' ? t('Letra: {x}. Toca de novo pra voltar ao Normal.', { x: t(nome[nv]) }) : t('Letra: {x}. Toca de novo pra aumentar mais.', { x: t(nome[nv]) }), false, { curto: true }); });
const botaoIdioma = () => { const i = infoIdioma(); return `<button class="langbtn" id="lang" aria-label="Idioma / Language"><span>${i.flag}</span> ${i.id.toUpperCase()}</button>`; };
function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-${Math.ceil((((t - y) / 86400000) + 1) / 7)}`; }

// ENTRADA / LOGIN ---------------------------------------------------------
routes.entrada = () => { render(`<div class="view noTabs"><div class="topo-bts">${botaoLetra(true)}${botaoIdioma().replace('langbtn', 'langbtn inline')}</div><div class="hero-entrada"><div class="foto"><img src="icons/igor_s.jpg" alt="Igor Sousa" fetchpriority="low"></div>
  <div class="c"><div class="logo big">IGOR SOUSA <b>TEAM</b></div><p class="muted">${t('Treino, comunidade e evolução. Tudo no seu celular.')}</p>
  <button class="btn" data-go="login">${t('Entrar')}</button><button class="btn ghost" data-go="convite">${t('Recebi o convite do Igor')}</button><button class="btn ghost" data-go="convite" data-arg="desafio">🔥 ${t('Testar grátis: desafio de 21 dias')}</button>${NATIVO ? '' : `<a class="btn ghost" href="${esc(C.KIWIFY_CHECKOUT)}" target="_blank" rel="noopener">${t('Quero ser aluna (planos e preços)') + ' ↗'}</a>`}</div></div></div>`); $('#lang').onclick = escolherIdioma; };

routes.login = () => {
  render(`<div class="view noTabs"><div class="topbar"><button class="back" data-go="entrada">‹ ${t('Voltar')}</button><div class="row" style="gap:8px;width:auto">${botaoLetra(true)}${botaoIdioma().replace('langbtn', 'langbtn inline')}</div></div>
  <div class="logo big" style="font-size:2.125rem;margin-top:24px">IGOR<br>SOUSA <b>TEAM</b></div>
  <form id="f" novalidate style="display:flex;flex-direction:column;gap:14px">
    ${DEMO ? `<div class="card" style="padding:10px 14px"><p class="muted small"><b style="color:var(--fg)">${t('Modo demonstração.')}</b> ${t('Já preenchi o seu acesso (painel do Igor). Pra ver como aluna, troca o e-mail por ana@demo.com.')}</p></div>` : ''}
    <div class="field"><label class="l" for="em">${t('E-mail')}</label><input class="input" id="em" type="email" autocomplete="username" inputmode="email" required value="${DEMO ? 'igor@demo.com' : ''}"></div>
    <div class="field"><label class="l" for="pw">${t('Senha')}</label><div class="senha"><input class="input" id="pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required value="${DEMO ? 'demo1234' : ''}"><button type="button" class="olho">${t('mostrar')}</button></div><p class="muted small" style="margin-top:6px">${t('1ª vez? Usa a senha provisória que veio na mensagem do Igor. Se você se cadastrou pelo link, é a senha que você criou.')}</p></div>
    <p class="err" id="err" hidden></p>
    <button class="btn" id="bt">${t('Entrar')}</button>
    <button type="button" class="btn ghost sm" id="esq" style="width:100%">${t('Esqueci minha senha')}</button>
    ${NATIVO ? '' : `<p class="muted center" style="margin-top:6px">${t('Ainda não é aluna?')} <a href="${esc(C.KIWIFY_CHECKOUT)}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 4px">${t('Assinar')}</a></p>
    <p class="muted center small">${t('Pagamento pela Kiwify. Confirmou, recebe o acesso no WhatsApp.')}</p>`}</form></div>`);
  $('#lang').onclick = escolherIdioma;
  let erros = 0;
  $('#f').onsubmit = async e => {
    e.preventDefault(); $('#err').hidden = true;
    const vazio = !$('#em').value.trim() ? ['#em', t('Digita seu e-mail.')] : !$('#pw').value ? ['#pw', t('Digita sua senha (1ª vez: a senha provisória que o Igor mandou).')] : null;
    $('#err').classList.remove('okmsg');
    if (vazio) { $('#err').textContent = vazio[1]; $('#err').hidden = false; $(vazio[0]).focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('#em').value.trim())) { $('#err').textContent = t('Confere o e-mail: falta alguma parte (ex. nome@gmail.com).'); $('#err').hidden = false; $('#em').focus(); return; } // e-mail incompleto não vira "senha errada" (nem gasta tentativa) // aviso do app, grande e fixo (o balão do navegador some sozinho)
    $('#bt').disabled = true;
    const pw = $('#pw').value, dig = pw.replace(/\D/g, '');
    // Digitou o WhatsApp do jeito que aparece no celular, "(62) 99999-0000": tenta também só com os números
    try { await db.login($('#em').value, pw).catch(er => { if (dig !== pw && dig.length >= 10 && dig.length <= 13 && !/fetch|network|Failed/i.test(String(er?.message))) return db.login($('#em').value, dig); throw er; }); await boot(); }
    catch (er) { const m = String(er?.message || er || ''), rede = /fetch|network|Failed/i.test(m), senha = /invalid.*(credential|login|grant|password)|senha|password/i.test(m), muitas = /rate limit|too many|429/i.test(m);
      if (senha) erros++;
      // Só culpa a senha quando o servidor diz que é a senha; muitas tentativas ou erro do servidor têm aviso próprio (antes tudo virava "senha não confere")
      $('#err').textContent = rede ? t('Sem internet agora. Tenta de novo quando o sinal voltar.') : muitas ? t('Muitas tentativas seguidas. Espera uns minutos ou toca em "Esqueci minha senha" que eu te mando um link.') : !senha ? t('Não deu pra entrar agora (o problema não é a sua senha). Tenta de novo daqui a pouco; se continuar, chama o Igor.') : erros >= 2 ? t('A senha ainda não confere. Toca em "Esqueci minha senha" aqui embaixo que eu te mando um link pra criar outra, ou chama o Igor.') : t('E-mail ou senha não conferem. Confere maiúsculas e minúsculas: o melhor é copiar a senha da mensagem do Igor e colar aqui.');
      $('#err').hidden = false; $('#bt').disabled = false; setTimeout(() => $('#err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); // 19/12 (Márcia): letra Maior, o erro ficava fora da tela
      if (senha) { try { $('#pw').select(); } catch {} } // errou: a senha fica selecionada pra redigitar
      if (erros >= 2 || muitas) { $('#esq').classList.remove('ghost'); if (!$('#zapIgor') && C.WHATSAPP_IGOR) $('#esq').insertAdjacentHTML('afterend', `<a class="btn ghost sm" id="zapIgor" style="width:100%;margin-top:8px" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent('Oi Igor! Não tô conseguindo entrar no app.')}" target="_blank" rel="noopener">${t('Chamar o Igor no WhatsApp')}</a>`); } }
  };
  $('#esq').onclick = async e => { e.preventDefault(); const em = $('#em').value.trim(); if (!/^\S+@\S+\.\S{2,}$/.test(em)) { $('#err').textContent = em ? t('Confere o e-mail: falta alguma parte (ex. nome@gmail.com).') : t('Digita seu e-mail no campo acima e toca de novo.'); $('#err').hidden = false; $('#em').focus(); return; } $('#err').hidden = true; try { await db.esqueciSenha(em); $('#err').textContent = '✓ ' + t('Te mandei um link por e-mail pra criar outra senha.') + ' ' + t('Não chegou? Olha no spam ou nas promoções.'); $('#err').classList.add('okmsg'); $('#err').hidden = false; } /* embaixo do botão (no topo cobria o ‹ Voltar e o Aa) */ catch (x) { toast(traduzErro(x), true); } };
};

// CADASTRO POR CONVITE (migração 026) -------------------------------------------
// Aluna que já treina com o Igor (vinda do Mfit) cria a própria conta. Nasce pausada: ela faz a anamnese
// e espera o Igor liberar no painel. Ninguém entra no time sem ele liberar.
routes.convite = (modo) => {
  const DES = modo === 'desafio';
  render(`<div class="view noTabs"><div class="topbar"><button class="back" data-go="entrada">‹ ${t('Voltar')}</button><div class="row" style="gap:8px;width:auto">${botaoLetra(true)}${botaoIdioma().replace('langbtn', 'langbtn inline')}</div></div>
  <div><h1>${DES ? t('Desafio grátis de 21 dias') : t('Seu cadastro no app')}</h1><p class="muted mt">${DES ? t('Pra quem ainda não é aluna: 21 dias de treino com o método do Igor, em casa ou na academia. Grátis, sem cartão.') : t('Pra quem já é aluna do Igor. Leva 1 minuto: depois vem sua ficha (umas perguntas rápidas) e o Igor libera seu treino.')}</p></div>
  <form id="fc" novalidate style="display:flex;flex-direction:column;gap:14px">
    <div class="field"><label class="l" for="cn">${t('Nome completo')}</label><input class="input" id="cn" autocomplete="name" autocapitalize="words" maxlength="120"></div>
    <div class="field"><label class="l" for="cw">${t('WhatsApp com DDD')}</label><input class="input" id="cw" type="tel" inputmode="tel" autocomplete="tel" placeholder="62 99999-0000" maxlength="20"></div>
    <div class="field"><label class="l" for="ce">${t('E-mail')}</label><input class="input" id="ce" type="email" inputmode="email" autocomplete="email" autocapitalize="off" maxlength="160"><p class="muted small" style="margin-top:6px">${t('É com ele que você entra no app.')}</p></div>
    ${DES ? `<p class="muted small" style="margin-top:-6px">${t('Sem senha agora: você cria a sua depois do 1º treino.')}</p>` /* 31/12: 3 campos no desafio grátis */ : `<div class="field"><label class="l" for="cs">${t('Crie uma senha')}</label>${campoSenha('cs', t('6 ou mais'))}</div>
    <div class="field"><label class="l" for="cs2">${t('Repete a senha')}</label>${campoSenha('cs2', t('repete'))}</div>
    <p class="muted small" style="margin-top:-6px">🔑 ${t('Anota essa senha: é com ela (e não com o WhatsApp) que você entra no app.')}</p>`}
    ${(() => { const f = `<div class="field"><label class="l" for="ci">${t('Código de quem te indicou (opcional)')}</label><input class="input" id="ci" autocapitalize="off" autocomplete="off" maxlength="20" value="${esc(codIndicacao())}" placeholder="${t('ex. a1b2c3d4')}"></div>`; return DES && !codIndicacao() ? `<details class="cod-ind"><summary class="muted small" style="min-height:44px;display:flex;align-items:center;cursor:pointer">${t('Uma amiga te indicou? Coloca o código dela')} ▾</summary>${f}</details>` : f; })()}
    <input id="csite" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
    <p class="err" id="cerr" hidden></p>
    <button class="btn" id="cbt">${DES ? t('Começar o desafio') : t('Criar meu cadastro')}</button>
    <p class="muted center small">${t('Já tem conta?')} <a href="#" data-go="login" style="display:inline-block;padding:12px 4px">${t('Entrar')}</a></p></form></div>`);
  $('#lang').onclick = escolherIdioma;
  let criada = null; // desafio grátis: conta já criada nesta tela (se o sinal cair no meio, o 2º toque só entra)
  const erro = (m, foco) => { $('#cerr').textContent = m; $('#cerr').hidden = false; if (foco) $(foco).focus(); };
  $('#fc').onsubmit = async e => {
    e.preventDefault(); $('#cerr').hidden = true;
    const nome = $('#cn').value.trim().replace(/\s+/g, ' '), wpp = $('#cw').value.replace(/\D/g, ''), email = $('#ce').value.trim().toLowerCase(), senha = DES ? (criada?.email === email ? criada.senha : senhaSorteada()) : $('#cs').value;
    if (!/\S+\s+\S+/.test(nome)) return erro(t('Escreve seu nome completo (nome e sobrenome).'), '#cn');
    if (wpp.length < 10 || wpp.length > 13) return erro(t('Confere o WhatsApp: DDD + número (ex. 62 99999-0000).'), '#cw');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return erro(t('Confere o e-mail: falta alguma parte (ex. nome@gmail.com).'), '#ce');
    if (!DES && senha.length < 6) return erro(t('A senha precisa ter pelo menos 6 letras ou números.'), '#cs');
    if (!DES) { const es = erroSenha(senha, $('#cs2').value); if (es) return erro(es, senha.length < 6 || senha !== senha.trim() ? '#cs' : '#cs2'); }
    $('#cbt').disabled = true; $('#cbt').textContent = t('Criando…');
    try { if (criada?.email !== email) await db.cadastroConvite({ nome, whatsapp: wpp, email, senha, site: $('#csite').value, ...(DES ? { desafio: true, sem_senha: true } : {}), ...($('#ci').value.trim() ? { indicacao: $('#ci').value.trim().toLowerCase() } : {}) }); if (DES) { criada = { email, senha }; db.LS.set('desafioSemSenha', email); } await db.login(email, senha); await boot(); }
    catch (x) {
      const c = x?.codigo;
      $('#cbt').disabled = false; $('#cbt').textContent = DES ? t('Começar o desafio') : t('Criar meu cadastro');
      if (c === 'ja_existe') { erro(t('Esse e-mail já tem cadastro. Toca em Entrar aqui embaixo (se esqueceu a senha, lá tem "Esqueci minha senha").')); return; }
      if (c === 'nome') return erro(t('Escreve seu nome completo (nome e sobrenome).'), '#cn');
      if (c === 'whatsapp') return erro(t('Confere o WhatsApp: DDD + número (ex. 62 99999-0000).'), '#cw');
      if (c === 'email') return erro(t('Confere o e-mail: falta alguma parte (ex. nome@gmail.com).'), '#ce');
      if (c === 'senha') return erro(t('A senha precisa ter pelo menos 6 letras ou números.'), '#cs');
      if (c === 'rede') return erro(t('Sem internet agora. Tenta de novo quando o sinal voltar.'));
      if (c === 'muitos') return erro(t('Muita gente se cadastrando agora. Tenta de novo daqui a pouco.'));
      // conta criada mas o login falhou (ex. sinal caiu no meio): manda pro Entrar com o e-mail dela
      if (!c && DES && criada?.email === email) return erro(t('Seu cadastro foi criado, mas o sinal caiu. Toca em Começar o desafio de novo.'));
      if (!c && x?.message) { erro(t('Seu cadastro foi criado. Toca em Entrar e usa o e-mail e a senha que você acabou de criar.')); return; }
      erro(t('Não deu pra criar agora. Tenta de novo daqui a pouco; se continuar, chama o Igor.'));
    }
  };
};
// Desafio grátis sem senha no cadastro (31/12): o app sorteia uma forte e ela troca pela dela depois do 1º treino.
// Saiu ou trocou de celular antes disso? "Esqueci minha senha" manda o link no e-mail.
const senhaSorteada = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 54]).join('');
const semSenhaPropria = () => S.perfil?.senha_trocada === false || !!db.LS.get('desafioSemSenha', null);
function telaAguardando() {
  const p = S.perfil;
  if (!p.anamnese_em) {
    render(`<div class="view noTabs fx" style="padding-top:28px"><div class="row between" style="align-items:flex-start"><div class="logo big" style="font-size:1.875rem">IGOR<br>SOUSA <b>TEAM</b></div>${botaoLetra(true)}</div>
    <div><h1>${t('Bem-vinda, {nome}!', { nome: esc(primeiroNome(p.nome)) })}</h1><p class="mt" style="font-size:1rem;line-height:1.45">${t('Falta só a sua ficha: umas perguntas rápidas sobre você (saúde, rotina e objetivo) pro Igor montar seu treino.')}</p></div>
    <button class="btn" id="anamC">${t('Preencher agora')}</button><button class="btn ghost sm" id="sairC">${t('Sair')}</button></div>`);
    $('#anamC').onclick = () => anamneseForm(S.perfil, telaAguardando);
  } else {
    render(`<div class="view noTabs fx" style="padding-top:28px"><div class="row between" style="align-items:flex-start"><div class="logo big" style="font-size:1.875rem">IGOR<br>SOUSA <b>TEAM</b></div>${botaoLetra(true)}</div>
    <div class="card" style="border:1px solid var(--accent)"><h2>${t('Cadastro recebido ✓')}</h2><p class="mt" style="font-size:1rem;line-height:1.45">${t('O Igor confere e libera o seu treino, normalmente em até 1 dia. Avisa ele no WhatsApp que fica mais rápido. Quando liberar, é só abrir o app: o treino já aparece.')}</p></div>
    ${C.WHATSAPP_IGOR ? `<a class="btn" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(t('Oi Igor! Fiz meu cadastro no app novo.'))}" target="_blank" rel="noopener">${t('Avisar o Igor no WhatsApp')}</a>` : ''}
    <button class="btn ${C.WHATSAPP_IGOR ? 'ghost' : ''}" id="atuC">↻ ${t('Já liberou? Atualizar')}</button>
    <button class="btn ghost sm" id="anamC">${t('Rever minhas respostas')}</button><button class="btn ghost sm" id="sairC">${t('Sair')}</button></div>`);
    $('#anamC').onclick = () => anamneseForm(S.perfil, telaAguardando);
    $('#atuC').onclick = async () => { $('#atuC').disabled = true; await boot(); if (S.perfil?.aguardando) toast(t('Ainda não foi liberado. O Igor te avisa quando liberar.'), false, { curto: true }); };
  }
  $('#sairC').onclick = async () => { if ((await perguntar(t('Sair da conta?'), t('Pra voltar, você entra com o e-mail e a senha que acabou de criar.'), t('Ficar'), t('Sair'))) !== false) return; await db.logout(); S.perfil = null; go('entrada'); };
}

// Pedido de avaliação nas lojas (crítico 06/12): só no app da loja, depois de um treino 5 estrelas ou da semana fechada,
// no máximo 1 vez a cada 4 meses (a Apple e o Google ainda decidem se mostram). Nunca no meio do treino.
async function pedirAvaliacao() {
  if (!NATIVO || DEMO) return; const ult = db.LS.get('avaliacaoEm', 0); if (Date.now() - ult < 120 * 86400000) return;
  const R = window.Capacitor?.Plugins?.InAppReview; if (!R?.requestReview) return;
  db.LS.set('avaliacaoEm', Date.now()); try { await R.requestReview(); } catch {}
}
// Tocou no 🔥: explica a sequência e deixa proteger a semana (viagem, doença). Até 2 semanas a cada 2 meses.
async function protegerSemana(st, sessoes) {
  const wk = isoWeek(new Date()), prot = S.perfil?.semanas_protegidas || [], doTime = SEMANAS_DO_TIME.includes(wk), ja = doTime || prot.includes(wk);
  const treinou = sessoes.some(x => x.finalizada_em && isoWeek(new Date(x.finalizada_em)) === wk && treinoCompleto(x));
  const recentes = prot.filter(w => { const [y, n] = w.split('-').map(Number), [y0, n0] = wk.split('-').map(Number); return (y0 - y) * 52 + (n0 - n) < 9; }).length;
  overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${fogo(st)}</h2>
    <p class="muted">${t('São as semanas seguidas em que você treinou. Uma semana sem treino a cada 2 meses não zera.')}</p>
    ${doTime ? `<p>🛡️ ${t('Semana de festas: o Igor protegeu esta semana pro time todo. Treinou, soma; não treinou, sua sequência não zera.')}</p>` : ja ? `<p>🛡️ ${t('Esta semana já está protegida. Pode descansar sem culpa.')}</p>` : treinou ? `<p class="muted small">${t('Você já treinou esta semana: ela já conta.')}</p>`
      : recentes >= 2 ? `<p class="muted small">${t('Você já protegeu 2 semanas nos últimos 2 meses. Um treino curto (o ⚡ Express) já segura a sequência.')}</p>`
      : `<p>${t('Viagem, doença ou semana corrida? Protege esta semana e a sequência não zera.')}</p><button class="btn" id="protOk">🛡️ ${t('Proteger esta semana')}</button>`}
    <button class="btn ghost sm" id="protX">${t('Fechar')}</button></div></div>`);
  $('#protX').onclick = closeOverlay;
  if ($('#protOk')) $('#protOk').onclick = async () => { $('#protOk').disabled = true;
    try { S.perfil = await db.salvarPerfil({ semanas_protegidas: [...prot, wk].slice(-12) }); closeOverlay(); toast(t('Semana protegida 🛡️ Descansa e volta com tudo.')); routes.home(); }
    catch { $('#protOk').disabled = false; toast(t('Não deu pra proteger agora. Confere a internet e tenta de novo.'), true); } };
}
// DESAFIO GRÁTIS (crítico 06/12) ------------------------------------------------
// Quem ainda não é aluna faz 21 dias de treino (meta 12). Conta pausada pro resto do app: não vê time, ranking nem alunas.
// 31/12: gravidez ou dor no peito → o treino do desafio só abre depois que o Igor libera (desafio_ok_em, migração 054; ela não consegue mudar)
const desafioTravado = (p = S.perfil) => saudeTrava(p) && !p.desafio_ok_em;
const emDesafio = () => !!(S.perfil?.desafio_ini && !S.perfil.ativa && S.perfil.role !== 'admin');
routes.desafio = async () => {
  if (!emDesafio()) return go('home');
  // Respondeu sem sinal: a resposta fica no celular, vale na hora e sobe depois (nunca destrava por falta de internet)
  const gd = db.LS.get('desafioSaude', null); if (!(S.perfil.saude || []).length && gd?.dono === S.perfil.id) { S.perfil = { ...S.perfil, ...gd.patch }; db.salvarPerfil(gd.patch).then(x => { if (x && S.perfil?.id === x.id) S.perfil = x; }).catch(() => {}); }
  const p = S.perfil;
  const [pr, ses] = await Promise.all([rapido(db.programaDesafio(), db.LS.get('desafioProg', null)), rapido(db.minhasSessoes(p.id, 60), [])]);
  if (rotaAtual !== 'desafio') return;
  if (pr) db.LS.set('desafioProg', pr);
  const ini = p.desafio_ini, dia = Math.max(1, Math.min(DESAFIO.dias, Math.floor((new Date(diaLocal()) - new Date(ini)) / 86400000) + 1));
  const feitos = ses.filter(x => x.finalizada_em && diaLocal(x.finalizada_em) >= ini && (x.exercicios_feitos ?? 0) > 0 && !curto(x.exercicios_total, x.duracao_s)).length;
  const acabou = feitos >= DESAFIO.meta || Math.floor((new Date(diaLocal()) - new Date(ini)) / 86400000) >= DESAFIO.dias;
  const local = db.LS.get('desafioLocal', /casa/.test(p.local_treino || '') ? 'casa' : 'academia');
  const treinos = (pr?.programa_treinos || []).filter(x => (/casa/i.test(x.nome) ? 'casa' : 'academia') === local);
  const fezHoje = ses.some(x => x.finalizada_em && diaLocal(x.finalizada_em) === diaLocal() && (x.exercicios_feitos ?? 0) > 0);
  const zap = C.WHATSAPP_IGOR ? `https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(t('Oi Igor! Fiz o desafio de 21 dias no app e quero saber da consultoria.'))}` : '';
  // Crítico 27/12: 3 perguntas de saúde antes do 1º treino (quem não é aluna não passa pela anamnese)
  const semSaude = !(p.saude || []).length, travado = desafioTravado(p), liberou = !travado && !!p.desafio_ok_em;
  const zapSaude = C.WHATSAPP_IGOR ? `https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(t('Oi Igor! Comecei o desafio de 21 dias e marquei um cuidado de saúde. Posso fazer os treinos?'))}` : '';
  const SQ = [['dor', t('Já sentiu dor no peito ou desmaiou fazendo exercício?')], ['gest', t('Está grávida ou teve bebê nos últimos 6 meses?')], ['pres', t('Tem pressão alta sem controle?')], ['les', t('Tem lesão ou fez cirurgia há pouco tempo?')]];
  render(`<div class="view noTabs fx"><div class="topbar"><div class="logo sm">IGOR SOUSA <b>TEAM</b></div><button class="back" id="sairD">${t('Sair')}</button></div>
  <div><p class="muted">${hoje()}</p><h1>${t('Bora, {nome}?', { nome: esc(primeiroNome(p.nome)) })}</h1></div>
  ${acabou ? `<div class="card hero"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Desafio concluído')}</span><div class="logo" style="font-size:1.75rem;margin:8px 0 4px;color:#1a0d00">${tp(feitos, '{n} treino em 21 dias', '{n} treinos em 21 dias')}</div><p style="color:#1a0d00;font-weight:600">${feitos >= DESAFIO.meta ? t('Você bateu a meta! É esse ritmo que muda o corpo.') : t('Cada treino conta. O próximo passo é ter um treino feito só pra você.')}</p>
      ${zap ? `<a class="btn dark" style="margin-top:8px" href="${zap}" target="_blank" rel="noopener">${t('Quero a consultoria com o Igor')}</a>` : ''}</div>
      <p class="muted small">${t('Na consultoria o Igor monta o seu treino pela sua ficha, acompanha cada semana e você entra no time (ranking, prêmios e as meninas treinando junto).')}</p>`
    : `<div class="card hero"><div class="row between"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">🔥 ${t('Desafio 21 dias')}</span><span class="small" style="font-weight:700;color:#1a0d00">${t('Dia {d} de {t}', { d: dia, t: DESAFIO.dias })}</span></div>
      <div class="logo" style="font-size:2.25rem;margin:8px 0 2px;color:#1a0d00">${feitos}<small style="font-size:1.125rem">/${DESAFIO.meta} ${t('treinos')}</small></div>
      <div class="desaf-barra"><i style="width:${Math.round(100 * Math.min(feitos, DESAFIO.meta) / DESAFIO.meta)}%"></i></div>
      <p style="color:#1a0d00;font-weight:600;margin-top:6px">${fezHoje ? t('Treino de hoje feito ✓ Amanhã tem mais.') : travado ? t('Assim que o Igor liberar, é só escolher o treino.') : semSaude ? t('Responde as perguntas e escolhe o treino.') : t('4 treinos por semana e você chega lá. Escolhe um aqui embaixo.')}</p></div>`}
  ${feitos > 0 && semSenhaPropria() ? `<form class="card" id="dSenha" style="border:1px solid var(--accent)"><b style="font-size:1rem">🔑 ${t('1º treino feito! Agora cria a sua senha')}</b><p class="muted small">${t('É com ela e o seu e-mail que você entra em outro celular e não perde o que já fez.')}</p><div class="field mt">${campoSenha('ds1', t('6 ou mais'))}</div><p class="err" id="dse" hidden></p><button class="btn sm mt" id="dsOk" style="width:100%">${t('Salvar senha')}</button></form>` : ''}
  ${!acabou && dia >= 19 && zap ? `<div class="card" style="border:1px solid var(--accent)"><b style="font-size:1rem">${tp(DESAFIO.dias - dia, 'Falta {n} dia pro fim do desafio', 'Faltam {n} dias pro fim do desafio')}</b><p class="muted">${t('Gostou de treinar assim? Na consultoria o Igor monta o treino só pra você e você entra no time.')}</p><a class="btn sm mt" style="width:100%" href="${zap}" target="_blank" rel="noopener">${t('Quero continuar com o Igor')}</a></div>` : '' /* crítico 27/12: oferta a partir do dia 19 */}
  ${!acabou && semSaude ? `<div class="card" id="dSaude" style="border:1px solid var(--accent)"><b style="font-size:1rem">${t('Antes do 1º treino: perguntas rápidas')}</b><p class="muted small">${t('É pra sua segurança. Só o Igor vê.')}</p>
    ${SQ.map(([k, q]) => `<div class="mt"><p>${q}</p><div class="row" style="gap:8px;margin-top:6px"><button class="pill big-pill" data-sq="${k}" data-v="0">${t('Não')}</button><button class="pill big-pill" data-sq="${k}" data-v="1">${t('Sim')}</button></div></div>`).join('')}
    <button class="btn mt" id="dSaudeOk" disabled style="width:100%">${t('Pronto')}</button></div>`
  : !acabou && travado ? `<div class="card" id="dTravado" style="border:1px solid var(--accent)"><b style="font-size:1rem">⚠️ ${t('Seu treino espera o ok do Igor')}</b><p class="muted">${t('Você marcou um cuidado de saúde. Por segurança, o treino abre quando o Igor liberar. Chama ele e conta o que você tem. Se for o caso, passa no médico antes.')}</p>${zapSaude ? `<a class="btn mt" style="width:100%" href="${zapSaude}" target="_blank" rel="noopener">${t('Falar com o Igor')}</a>` : ''}<button class="btn ghost sm mt" id="dVer" style="width:100%">${t('Já falei com ele. Ver se liberou')}</button></div>`
  : !acabou && liberou ? `<div class="card" id="dLiberou"><p><b>✓ ${t('O Igor liberou o seu treino.')}</b> ${t('Se sentir dor no peito, tontura ou falta de ar, para na hora e fala com ele.')}</p></div>`
  : !acabou && saudeCuidado(p) ? `<div class="card" id="dCuidado" style="border:1px solid var(--accent)"><b style="font-size:0.9375rem">⚠️ ${t('Você marcou um cuidado de saúde')}</b><p class="muted small">${t('Antes de treinar, fala com o Igor (e, se for o caso, com o seu médico). Ele te diz o que dá pra fazer com segurança.')}</p>${zapSaude ? `<a class="btn ghost sm mt" style="width:100%" href="${zapSaude}" target="_blank" rel="noopener">${t('Falar com o Igor')}</a>` : ''}</div>` : ''}
  ${acabou || semSaude || travado ? '' : `<div class="row" style="gap:6px"><button class="pill big-pill ${local === 'casa' ? 'on' : ''}" data-dl="casa">🏠 ${t('Em casa')}</button><button class="pill big-pill ${local === 'academia' ? 'on' : ''}" data-dl="academia">🏋️ ${t('Academia')}</button></div>
  ${treinos.length ? treinos.map(x => `<div class="card"><div class="row between"><div style="min-width:0"><b>${esc(tc(String(x.nome).replace(/^(Em casa|Academia) · /, '')))}</b><p class="muted">${tp((x.exercicios || []).length, '{n} exercício', '{n} exercícios')} · ~${t('{n} min', { n: x.duracao_min || 30 })}</p></div><button class="btn sm" style="width:auto" data-dt="${esc(x.id)}">${t('Começar')}</button></div></div>`).join('') : `<div class="card"><p class="muted">${t('Sem internet pra carregar os treinos agora. Abre de novo com sinal.')}</p></div>`}
  ${zap ? `<p class="muted small center">${t('Quer um treino feito só pra você?')} <a href="${zap}" target="_blank" rel="noopener" style="display:inline-block;padding:10px 4px">${t('Fala com o Igor')}</a></p>` : ''}`}
  </div>`);
  if ($('#dSenha')) $('#dSenha').onsubmit = async e => { e.preventDefault(); const a = $('#ds1').value, er = erroSenha(a, a); if (er) { $('#dse').textContent = er; $('#dse').hidden = false; return; }
    $('#dse').hidden = true; $('#dsOk').disabled = true;
    try { await db.trocarSenha(a); db.LS.del('desafioSemSenha'); S.perfil = await db.salvarPerfil({ senha_trocada: true }); toast(t('Senha criada ✓ Guarda ela!'), false, { curto: true }); routes.desafio(); }
    catch (x) { $('#dse').textContent = traduzErro(x); $('#dse').hidden = false; $('#dsOk').disabled = false; } };
  $$('[data-dl]').forEach(b => b.onclick = () => { db.LS.set('desafioLocal', b.dataset.dl); routes.desafio(); });
  if (travado && !acabou) { const ve = async avisa => { const n = await rapido(db.perfil(), null, 5000); if (rotaAtual !== 'desafio') return; if (n?.desafio_ok_em && n.id === S.perfil?.id) { S.perfil = n; if (avisa) toast(t('Liberado ✓ Bora treinar!')); routes.desafio(); } else if (avisa) toast(t('Ainda não liberou. Assim que ele liberar, o treino abre aqui.')); };
    ve(false); if ($('#dVer')) $('#dVer').onclick = () => ve(true); }
  if ($('#dSaude')) { const resp = {};
    $$('[data-sq]').forEach(b => b.onclick = () => { resp[b.dataset.sq] = b.dataset.v === '1'; $$(`[data-sq="${b.dataset.sq}"]`).forEach(x => x.classList.toggle('on', x === b)); $('#dSaudeOk').disabled = Object.keys(resp).length < SQ.length; });
    $('#dSaudeOk').onclick = async () => { $('#dSaudeOk').disabled = true;
      const saude = [...(resp.dor ? ['Dor no peito ou desmaiei no exercício'] : []), ...(resp.pres ? ['Pressão alta sem controle'] : []), ...(resp.les ? ['Lesão ou cirurgia recente'] : [])];
      const patch = { saude: saude.length ? saude : ['Nenhuma'], gestacao: resp.gest ? 'gravida' : 'nao', ...(resp.les ? { limitacoes: [p.limitacoes, 'Lesão ou cirurgia recente (desafio grátis)'].filter(Boolean).join(' · ') } : {}) };
      db.LS.set('desafioSaude', { dono: p.id, patch });
      try { S.perfil = await db.salvarPerfil(patch); } catch { S.perfil = { ...p, ...patch }; } routes.desafio(); }; }
  $$('[data-dt]').forEach(b => b.onclick = () => { const x = treinos.find(y => String(y.id) === b.dataset.dt); b.disabled = true; iniciarSessao({ titulo: `Desafio 21 dias · ${x.nome}`, programa_treino_id: x.id, exercicios: exsProg(pr, x), duracao_min: x.duracao_min }).finally(() => { b.disabled = false; }); });
  $('#sairD').onclick = async () => { if ((await perguntar(t('Sair da conta?'), semSenhaPropria() ? t('Você ainda não criou sua senha. Pra voltar, toca em Entrar e depois em "Esqueci minha senha": o link chega no seu e-mail.') : t('Pra voltar, você entra com o e-mail e a senha que criou.'), t('Ficar'), t('Sair'))) !== false) return; await db.logout(); S.perfil = null; go('entrada'); };
};

// HOME -----------------------------------------------------------------------
// Treinos feitos sem sinal entram na contagem na hora (sequência, meta, treino de hoje), antes de subir pro banco.
// Cada item da fila tem dono: treino feito sem sinal nunca sobe na conta de outra pessoa que entrar no mesmo celular.
const daFila = it => !it.dono || it.dono === S.perfil?.id;
const pendentesDaFila = () => db.LS.get('fila', []).filter(it => daFila(it) && it.tipo === 'presencial').map(it => ({ titulo: 'Treino com o Igor', finalizada_em: it.quando, exercicios_feitos: 0, exercicios_total: 0, duracao_s: 3600, pendente: true, series: [] })).concat(db.LS.get('fila', []).filter(it => daFila(it) && it.tipo !== 'pontos' && it.tipo !== 'evolucao' && it.tipo !== 'presencial' && ((it.series || []).length > 0 || /^(Spinning|Corrida) ·/.test(it.s?.titulo || ''))).map(it => ({ titulo: it.s.titulo, finalizada_em: it.patch.finalizada_em || new Date().toISOString(), exercicios_feitos: it.patch.exercicios_feitos, exercicios_total: it.patch.exercicios_total ?? it.s.total, duracao_s: it.patch.duracao_s, pendente: true, series: it.series || [] }))); // séries vão junto: dá pra conferir o que fez antes de subir
async function sessoesComFila(p, lim) { const ss = await rapido(lim >= 200 ? cache3('ses@' + p.id + ':' + lim, () => db.minhasSessoes(p.id, lim)) : db.minhasSessoes(p.id, lim), db.LS.get('sessoes', [])); /* Evolução/Resumo (200 treinos): 3 min de cache, não baixam tudo de novo a cada toque; Início continua sempre fresco */ return [...pendentesDaFila(), ...ss].sort((a, b) => b.finalizada_em.localeCompare(a.finalizada_em)); }
const seriesFeitas = s => Object.values(s.sets).flat().filter(x => x.done).length;
const pillPausa = sa => sa.pausadoEm ? (haQuanto(sa.pausadoEm) ? (!sa.pausaMinha ? t('Treino parado há {t}', { t: haQuanto(sa.pausadoEm) }) : t('Treino pausado há {t}', { t: haQuanto(sa.pausadoEm) })) : t('Treino pausado há pouco')) : t('Treino em andamento');
setInterval(() => { const el = $('#pausaPill'); if (el && rotaAtual === 'home' && S.sessao) el.textContent = pillPausa(S.sessao); }, 30000); // "há pouco" vira "há 12 min" sem ela recarregar
const haQuanto = x => { const m = Math.round((Date.now() - x) / 60000); return m < 1 ? '' : m < 60 ? t('{n} min', { n: m }) : m < 1440 ? t('{n}h', { n: Math.round(m / 60) }) : tp(Math.round(m / 1440), '{n} dia', '{n} dias'); };
// Resposta lida: pelo id + data da resposta (o Igor respondeu de novo depois dela = nova outra vez)
// Conversa com o Igor fica junta num texto só ("...\n\nAna: \"...\"\n\nresposta nova"): o card mostra só a fala nova; o Perfil troca o nome dela por "Você:"
const RX_FALA = /\n\n[^\n:]{1,40}: "[^]*?"\n\n/g;
const ultimaFala = r => { const p = String(r || '').split(RX_FALA); return p[p.length - 1]; };
const conversa = r => String(r || '').replace(RX_FALA, m => '\n\n' + t('Você:') + ' ' + m.replace(/^\n\n[^\n:]{1,40}: /, '').replace(/\n\n$/, '') + '\n\n↳ ');
// Comentário guardado pro Igor: o "⏸ 2 pausas · faltou: ..." é recado do app pra ele, não aparece como se ela tivesse escrito
const soDela = c => String(c || '').split(' · ').filter(x => !/^(⏸ \d+ pausas?|faltou: |⚡ Express$)/.test(x)).join(' · ');
// Botão de mandar vídeo só quando o Igor pede o vídeo DELA (não quando ele diz "te mando o vídeo")
const pedeVideo = r => /(manda|grava|filma|envia|tira)\w*\b.{0,25}(v[ií]deo|foto)|\b(se filma|filma (você|vc)|v[ií]deo (seu|teu|seu fazendo))/i.test(r || '') && !/(te mando|vou (te )?mandar|te envio|vou (te )?enviar|segue o v[ií]deo|olha (esse|o) v[ií]deo)/i.test(r || '');
const igorDepoisDela = x => !!(x.resposta_aluna && x.resposta_aluna_em && x.respondida_em && new Date(x.respondida_em) > new Date(x.resposta_aluna_em));
const chaveResp = x => x.id + '@' + (x.respondida_em || ''), respLida = (x, l) => l.includes(chaveResp(x)) || (l.includes(x.id) && !igorDepoisDela(x));
// Resposta do Igor ainda não vista (conta a partir da data da resposta)
function respostaNova(sessoes) {
  const lidas = db.LS.get('respLidas', []);
  return sessoes.filter(x => x.resposta_igor && !respLida(x, lidas)).find(x => Date.now() - new Date(x.respondida_em || x.finalizada_em) < 14 * 86400000);
}
// Plano de planilha (R$ 29,90, migração 033): mandou a anamnese e não tem treino valendo → o servidor entrega o modelo
// que o Igor marcou na Biblioteca (pelos dias e local dela). Também renova quando o treino vence. No máx. 1 tentativa a cada 10 min.
async function planilhaAutomatica(p, plano) {
  if (!p?.planilha_auto || !p.anamnese_em || S.sessao || p.role === 'admin') return;
  const hoje = diaLocal(new Date());
  if (plano?.treinos?.length && (!plano.fim || plano.fim >= hoje)) return;
  if (Date.now() - (db.LS.get('planilhaTent', 0) || 0) < 600000) return;
  db.LS.set('planilhaTent', Date.now());
  const r = await db.entregarPlanilha();
  if (r !== 'entregue') return;
  delete fresco['plano@' + p.id]; S.plano = null; db.LS.del('plano');
  toast(plano?.treinos?.length ? t('Seu treino novo do mês chegou 💪') : t('Sua planilha de treino tá pronta 💪 Bora começar!'));
  if (rotaAtual === 'home') routes.home();
}
routes.home = async () => {
  const p = S.perfil;
  const [plano, sessoes, recado, desafio, programas] = await Promise.all([rapido(cache3('plano@' + p.id, () => db.planoAtual(p.id)), (db.planoGuardado ? db.planoGuardado() : db.LS.get('plano'))), sessoesComFila(p), rapido(cache3('recado', () => db.recadoAtual()), null), rapido(cache3('desafio', () => db.desafioAtual()), null), rapido(cache3('programas', () => db.programas()), db.LS.get('programas', []))]); S.recado = recado;
  if (rotaAtual !== 'home') return; // ela já foi pra outra tela enquanto carregava
  setTimeout(() => completarRelogio(sessoes), 2500); // treino recente sem batimento: o relógio pode ter sincronizado depois
  avisoPlanilhaCorrida(); // planilha de corrida liberada (ou com recado) pelo Igor: card no topo do Início
  // Treina em casa e o Igor fez a planilha "Em casa": na 1ª vez já abre nela (antes o Início mandava o treino da academia)
  const pCasa = /casa/.test(p.local_treino || '') && !S.sessao && !db.LS.get('slot', 0) && (plano?.opcoes || []).find(o => /casa/i.test(o.titulo || ''));
  if (pCasa && pCasa.slot !== (plano.slot || 1)) { db.LS.set('slot', pCasa.slot); delete fresco['plano@' + p.id]; return routes.home(); }
  S.plano = plano; S.programas = programas; S.sessoes = sessoes;
  planilhaAutomatica(p, plano);
  const st = streakDias(sessoes);
  const sa = S.sessao, resp = respostaNova(sessoes);
  const mesCount = sessoes.filter(s => mesLocal(s.finalizada_em) === mesLocal() && treinoCompleto(s)).length;
  const meuMes = (() => { const d = new Date(), mAnt = mesLocal(new Date(d.getFullYear(), d.getMonth() - 1, 15)), porMes = {};
    sessoes.filter(treinoCompleto).forEach(x => { const m = mesLocal(x.finalizada_em); porMes[m] = (porMes[m] || 0) + 1; });
    const antes = sessoes.filter(x => treinoCompleto(x) && mesLocal(x.finalizada_em) === mAnt && new Date(x.finalizada_em).getDate() <= d.getDate()).length;
    return { mes: mesCount, antes, passado: porMes[mAnt] || 0, recorde: Math.max(0, ...Object.entries(porMes).filter(([m]) => m !== mesLocal()).map(([, n]) => n)) }; })();
  const feitoHoje = !sa && sessoes.find(s => (/^Treino [A-Z]$/.test(s.titulo || '') || s.titulo === 'Treino com o Igor') && diaLocal(s.finalizada_em) === diaLocal() && !pelaMetade(s)), feitoInc = feitoHoje && !treinoCompleto(feitoHoje) && /^Treino [A-Z]$/.test(feitoHoje.titulo); // pela metade não vira "feito"; presencial com o Igor conta
  const wk = isoWeek(new Date()); const semCount = sessoes.filter(s => isoWeek(new Date(s.finalizada_em)) === wk && treinoCompleto(s)).length;
  const meta = p.dias_semana || 4; const dmeta = desafio?.meta_treinos || 16;
  const meioD = desafio?.meio_bonus > 0 ? Math.ceil(dmeta / 2) : 0; // crítico 27/12 (migração 052): meta do mês em degraus, a metade já vale ponto
  const prox = proximoTreino(plano, sessoes);
  const sf = sa ? seriesFeitas(sa) : 0;
  const dow = new Date().getDay(), resumoAnt = [1, 2, 3].includes(dow) ? A.resumoSemana({ sessoes, cargas: db.LS.get('cargas', {}), perfil: p, semanaKey: isoWeek(new Date(Date.now() - 7 * 86400000)), isoWeek, kcalDe: x => K.kcalFeito(S.perfil, Math.round((x.duracao_s || 0) / 60), x.esforco), semanasSeguidas: st.semanas }) : null;
  const respNoTopo = !!resp && !sa && !perguntaSemana(plano, sessoes) && !(feitoHoje && prox) && !!prox; // crítico 27/12: a resposta aparecia 2x (link no treino + card logo abaixo)
  const mesFechadoLugar = !sa && p.role !== 'admin' && new Date().getDate() <= 5 && db.LS.get('mesFechadoVisto', null) !== mesLocal() ? '<div id="mesFechado"></div>' : '';
  // Início simples (30/12, nota de Facilidade): o treino + 1 card do momento (o mais importante). Os outros avisos ficam recolhidos em "mais avisos", nada some.
  const cResp = (resp && !respNoTopo ? `<button class="card" id="resp" style="text-align:left;border:1px solid var(--accent);color:var(--fg);width:100%"><b style="font-size:0.9375rem">💬 ${t('O Igor te respondeu')}</b><p class="muted">"${esc(tlivre(ultimaFala(resp.resposta_igor)))}"</p><p class="small mt" style="color:var(--accent-t)">${t('toca pra ver')}</p></button>` : '');
  const cVolta = (!sa ? A.cardVolta(p, sessoes, prox) : '');
  const cVenc = avisoVencimento(plano);
  const cCasa = (p.local_treino === 'casa' && (plano?.opcoes || []).some(o => o.slot !== (plano.slot || 1) && /casa/i.test(o.titulo || '')) ? `<div class="card" style="border:1px solid var(--line)"><b style="font-size:0.9375rem">🏠 ${t('Hoje vai treinar em casa?')}</b><p class="muted">${t('O Igor já fez sua planilha {x}.', { x: esc(nomePlanilha(plano.opcoes.find(o => o.slot !== (plano.slot || 1) && /casa/i.test(o.titulo || '')))) })}</p><button class="btn sm mt" data-planilha="${plano.opcoes.find(o => o.slot !== (plano.slot || 1) && /casa/i.test(o.titulo || '')).slot}">${t('Usar a planilha de casa')}</button></div>` /* 05/12: ela já tem a planilha de casa, não manda chamar o Igor */ : p.local_treino === 'casa' && !db.LS.get('casaOk') && !/casa/i.test(plano?.titulo || '') /* 12/12 (Bia): já está na planilha de casa */ && (plano?.treinos || []).some(x => x.exercicios.some(e => /m[aá]quina|cadeira extensora|cadeira flexora|cadeira abdutora|cadeira adutora|mesa flexora|leg press|polia|cabo|puxada|smith|graviton|hack|crossover/i.test(e.nome))) ? `<div class="card" id="casa" style="border:1px solid var(--line)"><b style="font-size:0.9375rem">🏠 ${t('Você treina em casa?')}</b><p class="muted">${(S.programas || db.LS.get('programas', [])).some(x => /casa/.test(x.slug) && (x.programa_treinos || []).length) ? t('Seu treino do mês tem aparelhos de academia. Chama o Igor pra adaptar pra casa. Enquanto isso, os programas extras sem aparelho estão liberados.') : t('Seu treino do mês tem aparelhos de academia. Chama o Igor pra ele adaptar pra casa.')}</p><div class="row mt" style="gap:8px"><a class="btn sm" style="flex:2" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent('Oi Igor! Treino em casa, dá pra adaptar meu treino do mês?')}" target="_blank" rel="noopener">${t('Chamar o Igor')}</a><button class="btn ghost sm" id="casaOk" style="flex:1">${t('Ok')}</button></div></div>` : '');
  const cProgCasa = ((pc => /casa/.test(p.local_treino || '') && pc ? `<button class="card row" data-go="programa" data-arg="${esc(pc.slug)}" style="gap:12px;text-align:left;border:1px solid var(--line);color:var(--fg);width:100%"><div style="font-size:1.5rem">🏠</div><div style="flex:1"><b style="font-size:0.9375rem">${t('Treino em casa')}</b><p class="muted">${t('Treinos sem aparelho, prontos pra fazer aí.')}</p></div><span style="color:var(--accent-t)">›</span></button>` : '')((S.programas || db.LS.get('programas', [])).find(x => /casa/.test(x.slug) && (x.programa_treinos || []).length)));
  const cRecado = (recado && (!resp || vidRecado(recado.midia_url)) ? `<${recado.midia_url ? (vidRecado(recado.midia_url) ? `button id="recVid" data-v="${esc(recado.midia_url)}" style="text-align:left;width:100%;border:0"` : `a href="${esc(recado.midia_url)}" target="_blank" rel="noopener"`) : 'div'} class="card row" style="gap:12px;color:var(--fg);text-decoration:none"><div style="width:44px;height:44px;border-radius:50%;background:${recado.midia_url ? 'var(--accent)' : '#2a2a2e'};display:grid;place-items:center;flex-shrink:0;color:${recado.midia_url ? 'var(--accent-ink)' : 'var(--accent-t)'};font-size:1.125rem">${recado.midia_url ? '▶' : '💬'}</div><div style="flex:1;min-width:0"><b style="font-size:0.9375rem">${t('Recado do Igor')}</b><p class="muted">${esc(tlivre(recado.texto || ''))}${recado.midia_url ? ' · ' + (vidRecado(recado.midia_url) ? t('toca pra assistir') : t('toca pra ouvir')) : ''}</p></div></${recado.midia_url ? (vidRecado(recado.midia_url) ? 'button' : 'a') : 'div'}>` : '');
  const faltaFim = plano?.fim ? Math.round((new Date(plano.fim + 'T12:00') - new Date(diaLocal() + 'T12:00')) / 86400000) : 99, vencPerto = faltaFim <= 2;
  const txtDesaf = mesCount >= dmeta ? t('Batido! 🎉') : meioD && mesCount < meioD ? tp(meioD - mesCount, 'Falta {n} pra +{b} (meio caminho)', 'Faltam {n} pra +{b} (meio caminho)', { b: desafio.meio_bonus }) : meioD ? tp(dmeta - mesCount, '+{m} garantido · falta {n} pra +{b}', '+{m} garantido · faltam {n} pra +{b}', { m: desafio.meio_bonus, b: desafio?.pontos_bonus || 200 }) : tp(dmeta - mesCount, 'Falta {n} pra +{b} pts', 'Faltam {n} pra +{b} pts', { b: desafio?.pontos_bonus || 200 });
  const hj = diaLocal(), selo8 = sessoes.some(x => J.contaSelo(diaLocal(x.finalizada_em), x.duracao_s, ptsTreino(x.exercicios_feitos, x.exercicios_total, x.duracao_s)));
  if (selo8) db.LS.set('selo8', p.id);
  const temAno = J.anoNoAr(hj) && sessoes.filter(x => new Date(x.finalizada_em).getFullYear() === 2026 && treinoCompleto(x)).length >= 3, cAnoNovo = !sa && J.anoNovoNoAr(hj) ? J.cardAnoNovo(esc((p.nome || '').trim().split(' ')[0]), hj, temAno && db.LS.get('anoVisto', null) !== p.id) : '';
  const cAno = !sa && !cAnoNovo && temAno && db.LS.get('anoVisto', null) !== p.id ? J.cardAno() : '', cFaixa = !sa ? J.cardFaixa(hj, selo8) : '';
  const avisos = [cRecado.includes('id="recVid"') && cRecado, cAnoNovo, J.ehDia(hj) && cFaixa, cResp, cAno, mesFechadoLugar, !J.ehDia(hj) && cFaixa, cVolta, cCasa, faltaFim >= 0 && vencPerto && cVenc, !cRecado.includes('id="recVid"') && cRecado, !vencPerto && cVenc, !prox && cProgCasa].filter(Boolean); // vídeo do Igor e resposta dele vêm antes de tudo
  const maisAvisos = avisos.length > 1 ? `<details class="mais-av"><summary>${tp(avisos.length - 1, 'ver mais {n} aviso', 'ver mais {n} avisos')}</summary><div class="rec-b">${avisos.slice(1).join('')}</div></details>` : '';
  render(`<div class="view fx"><div class="topbar"><div class="logo sm">IGOR SOUSA <b>TEAM</b></div>${st.semanas ? `<button class="pill on" id="fogo" title="${t('semanas seguidas treinando')}" style="border:0;min-height:44px">${fogo(st)}</button>` : ''}</div>
  <div><p class="muted">${hoje()}${p.plano === 'personalizado' ? ` <span class="pill" style="vertical-align:middle">${t('Personalizado')}</span>` : ''}</p><h1>${t('Bora, {nome}?', { nome: esc(primeiroNome(p.nome)) })}</h1></div>
  ${!p.anamnese_em && p.role !== 'admin' ? (p.objetivo ? `<div class="card" style="border:1px solid var(--accent)"><b style="font-size:1rem">${t('Confere sua ficha')}</b><p class="muted">${t('O Igor já preencheu o que você respondeu antes. É só conferir e completar o que faltar.')}</p><button class="btn sm mt" id="anam" style="width:100%">${t('Conferir agora')}</button></div>` : `<div class="card" style="border:1px solid var(--accent)"><b style="font-size:1rem">${t('Falta me contar de você')}</b><p class="muted">${t('Perguntas rápidas (uns 3 min) pro Igor montar o seu treino.')}</p><button class="btn sm mt" id="anam" style="width:100%">${t('Responder agora')}</button></div>`) : ''}
  ${sa && sa.fimEm ? `<div class="card hero"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Falta enviar')}</span><div class="logo" style="font-size:1.75rem;margin:8px 0 4px;color:#1a0d00">${esc(nomeTreino(sa.titulo))}</div><p style="color:#1a0d00;font-weight:600">${t('Seu treino ainda não foi registrado: falta tocar em Enviar (o esforço e o recado pro Igor).')}</p><button class="btn dark" style="margin-top:8px" data-go="fim">${t('Enviar agora')}</button></div>`
    : sa ? `<div class="card hero"><span class="pill" id="pausaPill" style="background:rgba(0,0,0,.18);color:#1a0d00">${pillPausa(sa)}</span><div class="logo" style="font-size:1.75rem;margin:8px 0 4px;color:#1a0d00">${esc(nomeTreino(sa.titulo))}${sa.express ? ` <span style="font-size:1rem">⚡ ${t('Express')}</span>` : ''}</div><p style="color:#1a0d00;font-weight:600">${tp(sf, '{n} série feita', '{n} séries feitas')} · ${t('{a} de {b} exercícios · tudo salvo', contaObr(sa))}</p><button class="btn dark" style="margin-top:8px" data-go="sessao">${t('Continuar de onde parei')}</button><button class="back" id="desc" style="color:#1a0d00;margin-top:18px;text-decoration:underline">${t('descartar esse treino')}</button></div>`
    : perguntaSemana(plano, sessoes) || (feitoHoje && prox ? `<div class="card" style="border:1px solid var(--accent)"><b style="font-size:1.0625rem">${feitoInc ? t('{x} registrado ({a} de {b})', { x: esc(nomeTreino(feitoHoje.titulo)), a: feitoHoje.exercicios_feitos, b: feitoHoje.exercicios_total }) : t('Treino de hoje feito ✓')}</b><p class="muted">${feitoInc && feitoHoje.exercicios_feitos >= feitoHoje.exercicios_total ? t('Feito inteiro, em {m} min: com menos de 10 min ele não pontua (regra do time), mas ficou no histórico. O próximo é o {y}.', { m: Math.max(1, Math.round((feitoHoje.duracao_s || 0) / 60)), y: t('Treino {l}', { l: esc(prox.letra) }) }) /* 26/12 (Carla): dizia "Faltaram 0 exercícios" */ : feitoInc ? tp(feitoHoje.exercicios_total - feitoHoje.exercicios_feitos, 'Faltou {n} exercício. Completo vale 50 e conta na meta: se der, faz ele inteiro na próxima. O próximo é o {y}.', 'Faltaram {n} exercícios. Completo vale 50 e conta na meta: se der, faz ele inteiro na próxima. O próximo é o {y}.', { y: t('Treino {l}', { l: esc(prox.letra) }) }) : t('{x} registrado. Descansa e volta amanhã: o próximo é o {y}.', { x: esc(nomeTreino(feitoHoje.titulo)), y: t('Treino {l}', { l: esc(prox.letra) }) })}</p><button class="btn ghost sm mt" style="width:100%" data-go="treino" data-arg="${esc(prox.letra)}">${t('Ver o Treino {l}', { l: esc(prox.letra) })}</button></div>`
    : prox ? `<div class="card hero"><div class="row between"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Treino de hoje')}</span><span class="small" style="font-weight:600">${expressHoje() ? `⚡ ${t('Express')} ~${t('{n} min', { n: durExpress(prox.duracao_min) })}` : `~${t('{n} min', { n: prox.duracao_min || 40 })}${kcalTxt(K.kcalTreino(p, prox.exercicios || [], prox.duracao_min || 40))}`}</span></div>
    <div class="logo" style="font-size:1.875rem;margin:8px 0 4px;color:#1a0d00">${t('Treino {l}', { l: esc(prox.letra) })}<br><span style="font-weight:600;font-size:1.0625rem;font-family:var(--body);text-transform:none">${esc(tc(prox.nome))}</span></div>
    ${prox.repete ? `<p style="color:#1a0d00;font-weight:600">${prox.repete.exercicios_feitos ? t('Da última vez ele ficou pela metade ({a} de {b}). Bora fazer inteiro?', { a: prox.repete.exercicios_feitos, b: prox.repete.exercicios_total }) : t('Da última vez ele ficou só no começo. Bora fazer inteiro?')}</p>` : semCount >= meta ? `<p style="color:#1a0d00;font-weight:600">${t('Semana fechada 💪 Esse é só se você quiser treinar a mais.')}</p>` : ''}
    ${resp ? `<button class="back resp-topo" id="respTopo" style="color:#1a0d00;min-height:44px;text-align:left"><b style="text-decoration:underline">💬 ${t('O Igor te respondeu')} ›</b><span class="rt">"${esc(tlivre(ultimaFala(resp.resposta_igor)))}"</span></button>` : '' /* crítico 27/12: a fala do Igor vem aqui mesmo (antes repetia num card logo abaixo) */ /* 19/12 (Renata): a resposta (ex.: troca o exercício por dor) ficava abaixo da 1ª tela */}
    <button class="btn dark" style="margin-top:8px" id="comecar">▶ ${t('Começar treino')}</button><button class="back ver-ex" data-go="treino" data-arg="${esc(prox.letra)}">${expressHoje() ? t('Ver os exercícios') : t('Ver os exercícios ou fazer o Express')}\u00a0›</button>${prox.repete ? `<button class="back" id="seguirMeia" style="color:#1a0d00;text-decoration:underline">${t('Não, seguir pro próximo')}</button>` : ''}${inicioDaSemana(plano) === prox.letra && !semCount ? `<button class="back" id="semTroca" style="color:#1a0d00;text-decoration:underline">${t('Você escolheu começar a semana por ele · trocar')}</button>` : ''}</div>`
    : `<div class="card"><b>${t('Seu treino do mês tá chegando.')}</b><p class="muted">${t('O Igor tá montando com base na sua ficha. Enquanto isso, os programas extras já estão liberados.')}</p><button class="btn ghost sm mt" style="width:100%" data-go="lib">${t('Ver programas extras')}</button></div>`)}
  ${!sa ? seletorPlanilha(plano) : ''}
  ${N.encerrado() && db.LS.get('natalFimVisto', null) !== '2026' && db.LS.get('natalSt', null)?.inscrita ? N.cardFim(db.LS.get('natalSt', null)) : N.encerrado() ? '<div id="natalFimLugar"></div>' : ''}${N.noAr() ? '<div id="natalHome"></div>' : '' /* Desafio de Natal: card logo abaixo do treino de hoje (12/12: também com treino pausado, Carla/Renata) */}
  ${faltaFim < 0 ? cVenc : '' /* treino vencido fica sempre à vista */}${avisos[0] || ''}${maisAvisos}
  <div class="card hoje">${NUT.cardHtml(p, db.LS, esc) /* Nutri do Time segue à vista na 1ª tela (Igor, 10/12) */}${W.cardHtml(p, sessoes, db.LS)}</div>
  <details class="placar" id="placar"${S.placarAberto ? ' open' : ''}><summary class="card"><span class="row between"><b style="font-size:1rem">📊 ${t('Seu mês')}</b><span class="pl-ver">${t('ver tudo')} <i>▾</i></span></span>
    <span class="pl-l"><span>${t('Semana')}</span><span class="dupla-barra"><i style="width:${Math.min(100, semCount / meta * 100)}%"></i></span><b>${semCount}/${meta}</b><span>${t('Mês')}</span><span class="dupla-barra"><i style="width:${Math.min(100, mesCount / dmeta * 100)}%"></i></span><b>${mesCount}/${dmeta}</b></span>
    <span class="muted small" id="plMeta">${txtDesaf}</span>
    <span class="pl-p"><span class="pill" id="plRank">🏆 ${t('Ranking')}</span><span class="pill" id="plDupla" hidden></span></span></summary>
  <div class="rec-b">
  <div class="grid2">
    <button class="card" data-go="pontos" style="text-align:left;border:0;color:var(--fg)"><h3>${esc(!desafio?.titulo || desafio.titulo === 'Desafio do mês' ? (N.noAr() ? t('Meta do mês') : t('Desafio do mês')) /* 12/12 (Júlia): no Natal não são dois "desafios" no Início */ : desafio.titulo)}</h3><div class="big" style="margin:6px 0 4px">${mesCount}<small>/${tp(dmeta, '{n} treino', '{n} treinos')}</small></div><div class="bar${meioD ? ' degrau' : ''}"><i style="width:${Math.min(100, mesCount / dmeta * 100)}%"></i>${meioD ? `<span class="meio" style="left:${meioD / dmeta * 100}%"></span>` : ''}</div><p class="muted mt" id="desaf">${txtDesaf}</p></button>
    <div class="card"><h3>${t('Meta da semana')}</h3><div class="big" style="margin:6px 0 4px">${semCount}<small>/${tp(meta, '{n} treino', '{n} treinos')}</small></div><div class="row" style="gap:4px">${Array.from({ length: meta }, (_, i) => `<i class="dot ${i < semCount ? 'on' : ''}"></i>`).join('')}</div><p class="muted mt">${semCount >= meta ? t('Semana fechada 💪') : tp(meta - semCount, 'Falta {n} · você consegue', 'Faltam {n} · você consegue')}</p></div>
  </div>
  <div id="duplaHome"></div>
  <button class="card home-rank" id="rankHome" data-go="comunidade" style="text-align:left;border:1px solid var(--line);color:var(--fg);width:100%"><b style="font-size:0.9375rem">🏆 ${t('Ranking do mês')}</b><p class="muted">${t('Carregando…')}</p></button>
  ${resumoAnt ? A.cardResumoHome(resumoAnt) : ''}${!sa ? cardSeuMes(plano) : ''}
  </div></details>
  <div class="home-chips" id="muralHome">${db.mural ? `<button class="chip-at" data-go="mural"><b>📣 ${t('Mural')}</b><span id="muralAviso">${ptsMuralHoje() ? '✓ ' + t('+10 de hoje') : t('+10 pts hoje')}</span></button>` : ''}${db.livros ? `<button class="chip-at" id="leiturasHome" data-go="leituras"><b>📚 ${t('Leituras')}</b><span>${t('+200 por livro')}</span></button>` : ''}<button class="chip-at home-loja" data-go="pontos"><b>🎁 ${t('Loja do time')}</b><span>${t('{n} pts', { n: num(p.pontos || 0) })}</span></button><button class="chip-at home-ia" data-go="assistente"><b>💬 ${t('Dúvidas')}</b><span>${t('resposta na hora')}</span></button></div> <!-- crítico 27/12: Mural, Leituras, Loja e Tira-dúvidas numa linha de atalhos (antes 2 linhas de cards) -->
  <button class="back extras-l" data-go="lib">${t('Programas extras: corrida, spinning, Hyrox…')}\u00a0›</button></div>`, 'home');
  // Desafio batido: só fala dos pontos quando eles já entraram de verdade
  if (mesCount >= dmeta) rapido(db.meusPontos(p.id), []).then(log => { const el = $('#desaf'); const d = log.find(l => l.motivo === 'desafio' && (l.ref === mesLocal() || mesLocal(l.created_at) === mesLocal())); if (el && d) el.textContent = $('#plMeta').textContent = t('Batido! +{n} pts', { n: d.pontos }); });
  if ($('#desc')) $('#desc').onclick = async () => { if (await perguntar(t('Descartar treino?'), t('O que você marcou nesse treino vai ser apagado.'), t('Manter'), t('Descartar')) === false) { /* "Manter" em destaque: criança no celular não apaga o treino com 1 toque */ pararDescanso(); db.desfazerCargas(S.sessao?.chave); S.sessao = null; db.LS.del('sessao'); routes.home(); } };
  const abreResp = () => { db.LS.set('respLidas', [...db.LS.get('respLidas', []), chaveResp(resp)].slice(-50)); S.rolarResp = true; go('perfil'); };
  if ($('#respTopo')) $('#respTopo').onclick = abreResp;
  if ($('#placar')) $('#placar').ontoggle = e => { S.placarAberto = e.currentTarget.open; };
  if ($('#comecar')) $('#comecar').onclick = () => comecarDireto(plano, prox);
  if ($('#resp')) $('#resp').onclick = abreResp;
  // Mês fechado (crítico 27/12): de 1 a 5, o que ela conquistou no mês que acabou (bônus do ranking, desafio e dupla caíam calados)
  if ($('#mesFechado')) rapido(db.meusPontos(p.id), db.LS.get('pontos', []), 6000).then(log => { const el = $('#mesFechado'); if (!el || rotaAtual !== 'home') return;
    const d0 = new Date(), mAnt = mesLocal(new Date(d0.getFullYear(), d0.getMonth() - 1, 15)), nomeAnt = dataLocal(mAnt + '-15T12:00', { month: 'long' }), nomeAgora = dataLocal(new Date(), { month: 'long' });
    const doMes = (log || []).filter(l => l.ref === mAnt), rk = doMes.find(l => l.motivo === 'ranking'), dsf = doMes.filter(l => /^desafio/.test(l.motivo)), dp = doMes.find(l => l.motivo === 'dupla');
    const pos = rk ? ({ 700: 1, 400: 2, 200: 3 })[rk.pontos] : 0, total = doMes.filter(l => ['ranking', 'desafio', 'desafio_meio', 'dupla'].includes(l.motivo)).reduce((a, l) => a + (l.pontos || 0), 0);
    const pills = [pos && `<span class="pill on">${['🥇', '🥈', '🥉'][pos - 1]} ${t('{n}º no ranking', { n: pos })} +${rk.pontos}</span>`, dsf.length && `<span class="pill on">✅ ${t('Desafio do mês')} +${dsf.reduce((a, l) => a + (l.pontos || 0), 0)}</span>`, dp && `<span class="pill on">👯 ${t('Dupla')} +${dp.pontos}</span>`].filter(Boolean);
    const meio = desafio?.meio_bonus > 0 ? Math.ceil(dmeta / 2) : 0;
    el.outerHTML = `<div class="card mes-fechado" id="mesFechado" style="border:1px solid var(--accent)"><b style="font-size:1.0625rem">${meuMes.passado ? '🎉 ' + t('{m} fechado!', { m: tc(nomeAnt.charAt(0).toUpperCase() + nomeAnt.slice(1)) }) : t('Mês novo, contagem nova 🧡')}</b>
      <p class="muted">${meuMes.passado ? tp(meuMes.passado, 'Você fez {n} treino em {m}.', 'Você fez {n} treinos em {m}.', { m: nomeAnt }) + (st.semanas >= 2 ? ' ' + tp(st.semanas, 'E segue com {n} semana seguida.', 'E segue com {n} semanas seguidas.') : '') : t('Sem culpa pelo mês que passou: o primeiro treino de {m} já conta.', { m: nomeAgora })}</p>
      ${pills.length ? `<div class="mf-l">${pills.join('')}</div><p class="small">${t('Esses +{n} pontos já estão na sua Loja.', { n: num(total) })}</p>` : ''}
      <p class="muted small mt">${meio ? t('{m} começa leve: com {a} treinos você já ganha +{b}; com {c}, mais +{d}.', { m: nomeAgora.charAt(0).toUpperCase() + nomeAgora.slice(1), a: meio, b: desafio.meio_bonus, c: dmeta, d: desafio?.pontos_bonus || 200 }) : t('Cada treino de {m} conta. Bora começar leve.', { m: nomeAgora })}</p>
      <div class="row mt" style="gap:8px">${meuMes.passado ? `<button class="btn ghost sm" style="flex:1" id="mfVer">${t('Ver meu mês')}</button>` : ''}<button class="btn sm" style="flex:1" id="mfOk">${t('Bora!')}</button></div></div>`;
    $('#mfOk').onclick = () => { db.LS.set('mesFechadoVisto', mesLocal()); $('#mesFechado')?.remove(); };
    if ($('#mfVer')) $('#mfVer').onclick = () => { db.LS.set('mesFechadoVisto', mesLocal()); go('seumes'); };
  }); // abre já nas respostas, não no topo do Perfil
  if ($('#anam')) $('#anam').onclick = () => anamneseForm(S.perfil, () => go('home'));
  W.ligar(p, sessoes, db.LS, { $, toast });
  if ($('#resumoSem')) $('#resumoSem').onclick = () => { A.resumoVisto(resumoAnt.semanaKey); go('semana', resumoAnt.semanaKey + '|home'); };
  if ($('.volta-x')) $('.volta-x').onclick = () => { A.voltaVisto(); $('#volta')?.remove(); };
  if ($('#fogo')) $('#fogo').onclick = () => protegerSemana(st, sessoes);
  if ($('#voltaExpress')) $('#voltaExpress').onclick = e => { A.voltaVisto(); db.LS.set('versaoExpress', diaLocal()); go('treino', e.currentTarget.dataset.letra); };
  const ult = sessoes.find(s => s.finalizada_em); A.avisarSW({ ultimo: ult?.finalizada_em || null, nome: primeiroNome(p.nome), proximo: prox ? t('Treino {l}', { l: prox.letra }) : t('treino') });
  ligaSeletorPlanilha(() => routes.home());
  if (N.noAr() && db.natalStatus) natalNoInicio(p, sessoes);
  if ($('#natalFimOk')) $('#natalFimOk').onclick = () => { db.LS.set('natalFimVisto', '2026'); $('#natalFim')?.remove(); };
  if (N.encerrado() && db.natalStatus && db.LS.get('natalFimVisto', null) !== '2026') rapido(db.natalStatus(), null, 6000).then(st => { if (!st?.inscrita) return; db.LS.set('natalSt', st); const el = $('#natalFim'); if (el) { el.outerHTML = N.cardFim(st); } else if (rotaAtual === 'home' && $('#natalFimLugar')) $('#natalFimLugar').outerHTML = N.cardFim(st); if ($('#natalFimOk')) $('#natalFimOk').onclick = () => { db.LS.set('natalFimVisto', '2026'); $('#natalFim')?.remove(); }; });
  if ($('#recVid')) $('#recVid').onclick = e => abrirVideoRecado(e.currentTarget.dataset.v);
  if (S.rolarAgua) { S.rolarAgua = false; setTimeout(() => { const a = $('#agua'); a?.closest('.card')?.scrollIntoView({ block: 'center' }) || a?.scrollIntoView({ block: 'center' }); }, 60); } // 12/12: "Água" do Natal leva até o card de água, não pro topo
  if (db.minhaDupla) rapido(db.minhaDupla(), null, 6000).then(d => { const el = $('#duplaHome'); if (el && d && rotaAtual === 'home') { el.outerHTML = A.cardDupla(d, diaLocal().startsWith('2027-01') && sessoes.some(x => x.finalizada_em && diaLocal(x.finalizada_em) === J.DIA && J.contaSelo(J.DIA, x.duracao_s, ptsTreino(x.exercicios_feitos, x.exercicios_total, x.duracao_s)))); if ($('#plDupla') && d.parceira) { $('#plDupla').hidden = false; $('#plDupla').textContent = `👯 ${t('Você')} ${d.eu} · ${String(d.parceira).split(' ')[0]} ${d.ela}`; } if ($('#duplaRecado')) $('#duplaRecado').onclick = () => mandarRecado(); } });
  // 31/12 (Igor): quem veio da Black Friday (compra única) vê, nos 5 dias antes do fim do acesso, a renovação: trimestral R$ 239,90 ou chamar o Igor
  if (db.minhaRenovacao && p.role !== 'admin') rapido(db.minhaRenovacao(), null, 6000).then(r => { if (!r?.vence || rotaAtual !== 'home' || $('#renovaHome')) return;
    const d = Math.round((new Date(r.vence + 'T12:00') - new Date(diaLocal() + 'T12:00')) / 86400000); if (d > 5 || d < -15) return;
    const brData = v => v.slice(8, 10) + '/' + v.slice(5, 7); const quando = d > 1 ? t('Seu acesso vai até {data} (faltam {n} dias).', { data: brData(r.vence), n: d }) : d === 1 ? t('Seu acesso termina amanhã.') : d === 0 ? t('Seu acesso termina hoje.') : t('Seu plano terminou em {data}.', { data: brData(r.vence) });
    const html = `<div class="card" id="renovaHome" style="border:1px solid var(--accent)"><b style="font-size:1rem">⏳ ${t('Bora continuar no time?')}</b><p class="muted">${quando} ${t('Renova o trimestral ou chama o Igor no WhatsApp.')}</p>
      <a class="btn sm mt" href="${C.KIWIFY_TRIMESTRAL}" target="_blank" rel="noopener" style="width:100%">${t('Renovar o trimestral por R$ 239,90')}</a>
      <a class="btn ghost sm mt" href="https://wa.me/${C.WHATSAPP_IGOR}?text=${encodeURIComponent(t('Oi Igor! Meu plano tá acabando e quero conversar sobre a renovação.'))}" target="_blank" rel="noopener" style="width:100%">${t('Chamar o Igor no WhatsApp')}</a></div>`;
    const ref = document.querySelector('.view .card.hero') || document.querySelector('.view h1')?.parentElement; if (ref) ref.insertAdjacentHTML('afterend', html); }).catch(() => {});
  if (db.recadosMeus) rapido(db.recadosMeus(), [], 6000).then(l => { const el = $('#placar'); if (!el || !l?.length || rotaAtual !== 'home' || $('#recadosTime')) return; // 21/12: recado que a amiga do time mandou
    el.insertAdjacentHTML('beforebegin', `<div id="recadosTime">${l.map(r => `<div class="card" style="border:1px solid var(--accent)" data-rc="${esc(r.id)}"><b style="font-size:0.9375rem">💌 ${t('Recado da {n}', { n: esc(r.de) })}</b><p style="margin-top:4px;white-space:pre-wrap">${esc(r.texto)}</p><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-rcok="${esc(r.id)}" style="flex:1">❤️ ${t('Valeu!')}</button><button class="btn ghost sm" data-rcvolta="${esc(r.id)}" style="flex:1">💌 ${t('Responder')}</button></div></div>`).join('')}</div>`);
    $$('[data-rcok]').forEach(b => b.onclick = () => { db.recadoLido(b.dataset.rcok); b.closest('[data-rc]')?.remove(); });
    $$('[data-rcvolta]').forEach(b => b.onclick = () => { const r = l.find(x => String(x.id) === b.dataset.rcvolta); mandarRecado(() => { db.recadoLido(b.dataset.rcvolta); b.closest('[data-rc]')?.remove(); }, { id: r?.de_id, nome: r?.de }); }); // 26/12 (Márcia, Renata): responde pra quem mandou e só some depois de enviar
  });
  if (db.mural) {
    rapido(db.mural.avisos(db.LS.get('muralVisto', null)), [], 6000).then(l => { const el = $('#muralAviso'); if (!el || !l?.length) return; const a = l[0]; el.innerHTML = `<b style="color:var(--accent-t)">${esc(a.emoji ? t('{n} deixou {e} no seu post', { n: a.nome, e: a.emoji }) : t('{n} comentou no seu post', { n: a.nome }))}${l.length > 1 ? ' ' + t('e mais {n}', { n: l.length - 1 }) : ''}</b>`; el.closest('.chip-at')?.classList.add('largo'); }); }
  rapido(db.comunidade(), null, 6000).then(d => { const el = $('#rankHome'), pos = d && A.minhaPos(d); if (pos && $('#plRank')) $('#plRank').textContent = `${['🥇', '🥈', '🥉'][pos - 1] || '🏆'} ${t('{n}º no ranking', { n: pos })}`; if (el && rotaAtual === 'home') el.innerHTML = d ? A.htmlRankHome(d, meuMes) : `<b style="font-size:0.9375rem">🏆 ${t('Ranking do mês')}</b><p class="muted">${t('Toca pra ver o ranking e quem treinou hoje.')}</p>`; });
  if (A.passeioPendente(p) && !S.fotosPend && !$('#overlay')?.innerHTML && !document.querySelector('.bv')) setTimeout(() => { if (rotaAtual === 'home' && !S.fotosPend && !$('#overlay')?.innerHTML && !document.querySelector('.tour')) A.passeio(p); }, 500);
  $$('.semop').forEach(b => b.onclick = () => { db.LS.set('inicioSemana', { semana: isoWeek(new Date()), letra: b.dataset.letra }); routes.home(); toast(t('Semana começa pelo Treino {l} ✓', { l: b.dataset.letra })); });
  if ($('#casaOk')) $('#casaOk').onclick = () => { db.LS.set('casaOk', 1); $('#casa')?.remove(); };
  if ($('#seguirMeia')) $('#seguirMeia').onclick = () => { db.LS.set('seguirMeia', prox.repete.finalizada_em); routes.home(); };
  if ($('#semTroca')) $('#semTroca').onclick = () => { db.LS.del('inicioSemana'); db.LS.del('inicioSemanaPulou'); routes.home(); };
  if ($('#semPula')) $('#semPula').onclick = () => { db.LS.set('inicioSemanaPulou', isoWeek(new Date())); routes.home(); };
  if (spinGuardada()) setTimeout(ofereceSpin, 700);
};
// Início → treino em 1 toque (30/12). A tela do treino continua pra ver a lista, trocar de letra ou fazer o Express.
function comecarDireto(plano, prox) {
  const tr = plano.treinos.find(x => x.letra === prox.letra), b = $('#comecar'), rot = b.textContent, express = expressHoje();
  b.disabled = true; b.textContent = t('Abrindo…');
  iniciarSessao({ titulo: `Treino ${tr.letra}`, treino_id: tr.id, exercicios: express ? expressDe(tr.exercicios) : tr.exercicios, duracao_min: express ? durExpress(tr.duracao_min) : (tr.duracao_min || 40), express }).finally(() => { if (document.body.contains(b)) { b.disabled = false; b.textContent = rot; } });
}
// Programas extras: saíram do Início e moram no fim da aba Treino (30/12)
// 31/12: capas com o próprio Igor (nome novo porque o celular guarda a imagem antiga entre versões). Spinning segue com o boneco: ainda não tem foto dele na bike.
const capa = u => String(u || '').replace(/icons\/(mobilidade|abdomen|casa|corrida|hiit2)_s\.jpg/, (_, n) => `icons/${n === 'corrida' ? 'forte' : n}_igor.jpg`);
const extrasHtml = programas => `<div class="row between" style="margin-top:8px"><h3>${t('Programas extras')}</h3><button class="back" style="color:var(--accent-t)" data-go="lib">${t('ver todos')}</button></div>
  <div class="hscroll">${emCasa() ? '' : cardCorrida(true) + cardSpin(true) + cardHyrox(true)}${ordemProg(programas).map(pr => `<button class="lib mini" data-go="programa" data-arg="${pr.slug}" data-bg="${esc(capa(pr.capa_url))}" style=""><b style="font-size:${tamTitulo(tc(pr.titulo), 126, 17)}">${esc(tc(pr.titulo))}</b><span>${esc(subProg(pr))}</span></button>`).join('')}${emCasa() ? cardCorrida(true) + cardSpin(true) + cardHyrox(true) : ''}</div>`;
// "N treinos" sempre bate com o que tem de verdade no programa
function subProg(pr) {
  const n = (pr.programa_treinos || []).length;
  if (!n) return t('em breve');
  const sub = pr.subtitulo || '', tx = tp(n, '{n} treino', '{n} treinos');
  const partes = s_ => s_.split(/\s*·\s*/).map(x => tc(x.trim())).filter(Boolean).join(' · '); // cada pedaço só traduz inteiro (sem colar o "·")
  return /^\s*\d+\s*(treinos?|rotinas?)/i.test(sub) ? [tx, partes(sub.replace(/^\s*\d+\s*(treinos?|rotinas?)\s*·?/i, ''))].filter(Boolean).join(' · ') : sub ? partes(sub) : tx;
}
// Treino que parou bem no começo (menos da metade dos exercícios): não "fecha" o dia nem pula pro próximo sozinho
// Decisão do Igor (26/10): só treino completo pontua e conta no desafio/meta (todos os exercícios, menos o opcional).
// Treinos de antes de 26/10 seguem a regra antiga (1 exercício com série já valia).
const CORTE_COMPLETO = '2026-10-26';
const treinoCompleto = x => x && !curto(x.exercicios_total, x.duracao_s) && (String(x.finalizada_em || '') < CORTE_COMPLETO ? (x.exercicios_feitos == null || x.exercicios_feitos > 0) : !(x.exercicios_total > 0) || (x.exercicios_feitos ?? 0) >= x.exercicios_total);
// Pontos do treino (igual à migração 022): completo +50; incompleto com 1+ exercício e 10+ min ganha proporcional (mín. 10). Igor 03/11: o app não pune
const curto = (total, seg) => total > 1 && seg != null && seg < 600 && !(DEMO && db.LS.get('treinoRapidoOk')); // Igor (28/11): treino de musculação com menos de 10 min não pontua nem conta no desafio/ranking, mesmo "completo"
const ptsTreino = (feitos, total, seg) => curto(total, seg) ? 0 : !(total > 0) || feitos >= total ? 50 : !(feitos > 0) || (seg ?? 0) < 600 ? 0 : Math.max(10, Math.round(50 * feitos / total / 5) * 5);
const pelaMetade = x => x && x.exercicios_total > 0 && x.exercicios_feitos != null && x.exercicios_feitos / x.exercicios_total < 0.5;
function proximoTreino(plano, sessoes) {
  if (!plano?.treinos?.length) return null;
  const doMes = sessoes.filter(s => /^Treino [A-Z]$/.test(s.titulo || '')); // só o treino do mês (programa extra não mexe na ordem)
  // Semana flexível: ela escolheu por qual treino começar essa semana → a semana segue a partir dele, sem mudar o treino.
  const esc_ = inicioDaSemana(plano), ult0 = doMes[0], i0r = ult0 ? plano.treinos.findIndex(t => ult0.titulo === `Treino ${t.letra}`) : -1;
  // parou no meio: o próximo é ele de novo (ela pode seguir), também na semana em que escolheu por onde começar
  if (ult0 && pelaMetade(ult0) && db.LS.get('seguirMeia', null) !== ult0.finalizada_em && i0r >= 0) return { ...plano.treinos[i0r], repete: ult0 };
  if (esc_) {
    const wk = isoWeek(new Date()), n = plano.treinos.length;
    const i0 = plano.treinos.findIndex(t => t.letra === esc_);
    const ordem = Array.from({ length: n }, (_, k) => plano.treinos[(i0 + k) % n]);
    const feitas = new Set(doMes.filter(s => isoWeek(new Date(s.finalizada_em)) === wk && (!pelaMetade(s) || db.LS.get('seguirMeia', null) === s.finalizada_em)).map(s => s.titulo));
    const falta = ordem.find(t => !feitas.has(`Treino ${t.letra}`));
    if (falta) return falta;
  }
  const ultimo = doMes[0];
  if (!ultimo) return plano.treinos[0];
  const i = plano.treinos.findIndex(t => ultimo.titulo === `Treino ${t.letra}`);
  if (pelaMetade(ultimo) && db.LS.get('seguirMeia', null) !== ultimo.finalizada_em && i >= 0) return { ...plano.treinos[i], repete: ultimo }; // parou no meio: o próximo é ele de novo (ela pode seguir)
  return plano.treinos[(i + 1) % plano.treinos.length];
}
// Escolha da semana fica no celular: { semana: '2026-43', letra: 'C' }. Só vale na semana em que foi feita.
function inicioDaSemana(plano) {
  const e = db.LS.get('inicioSemana', null);
  return e && e.semana === isoWeek(new Date()) && plano?.treinos?.some(t => t.letra === e.letra) ? e.letra : null;
}
// Pergunta no começo de toda semana (antes do 1º treino do mês na semana), se o plano tem 2+ treinos.
function perguntaSemana(plano, sessoes) {
  if (!plano?.treinos || plano.treinos.length < 2 || S.sessao || inicioDaSemana(plano)) return '';
  const wk = isoWeek(new Date());
  if (!sessoes.some(s => /^Treino [A-Z]$/.test(s.titulo || ''))) return ''; // nunca treinou: vai direto no Treino A (a escolha da semana é a partir da 2ª semana)
  if (sessoes.some(s => /^Treino [A-Z]$/.test(s.titulo || '') && isoWeek(new Date(s.finalizada_em)) === wk)) return '';
  if (db.LS.get('inicioSemanaPulou', null) === wk) return '';
  if (plano.fim && Math.round((new Date(plano.fim + 'T12:00') - new Date(diaLocal() + 'T12:00')) / 86400000) <= 1) return ''; // 26/12 (Renata): treino vencendo hoje/amanhã (ou vencido) não pede pra planejar a semana
  return `<div class="card" id="semana" style="border:1px solid var(--accent)"><b style="font-size:1.0625rem">${t('Por qual treino você quer começar a semana?')}</b><p class="muted">${t('Escolhe o grupo que você quer priorizar. O treino é o mesmo, só muda a ordem da semana.')}</p>
  <div class="semopts">${plano.treinos.map(x => `<button class="semop" data-letra="${esc(x.letra)}"><b>${esc(x.letra)}</b><span>${esc(tc(x.nome))}</span></button>`).join('')}</div>
  <button class="back" id="semPula" style="margin-top:6px;text-decoration:underline">${t('seguir a ordem normal')}</button></div>`;
}

// TREINO MENSAL ---------------------------------------------------------------
// Plano misto (2 dias presencial com o Igor + 3 sozinha): o dia presencial entra no app com uma foto de prova (Igor 03/11)
async function registrarPresencial() {
  let foto = null, ontem = false; const ses = S.sessoes || await sessoesComFila(S.perfil).catch(() => []);
  overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>🤝 ${t('Treino presencial')}</h2>
    <p class="muted">${t('Pra quem treina presencial com o Igor (plano misto). Tira uma foto no treino ou escolhe uma da galeria (você na academia, com o Igor ou no aparelho) pra registrar. Vale como treino completo: +50 pontos e conta na sua meta da semana.')}</p>
    <div class="row" style="gap:6px"><button class="pill big-pill on" id="pHoje">${t('Hoje')}</button><button class="pill big-pill" id="pOntem">${t('Ontem')}</button></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn ghost sm" style="flex:1 1 8rem;display:flex;align-items:center;justify-content:center;gap:6px">📸 <span id="pRot">${t('Tirar foto')}</span><input type="file" accept="image/*" capture="environment" id="pFoto" class="pArq" style="display:none"></label>
    <label class="btn ghost sm" style="flex:1 1 8rem;display:flex;align-items:center;justify-content:center;gap:6px">🖼️ <span>${t('Da galeria')}</span><input type="file" accept="image/*" id="pGal" class="pArq" style="display:none"></label></div>
    <img id="pPrev" alt="" style="display:none;width:100%;max-height:28vh;object-fit:cover;border-radius:12px">
    <p class="muted small" id="pAviso"></p>
    <button class="btn sm" id="pOk" disabled>${t('Registrar treino')}</button><button class="btn ghost sm" id="pX">${t('Cancelar')}</button></div></div>`);
  const aviso = () => { const d = new Date(Date.now() - (ontem ? 86400e3 : 0)), ja = ses.some(x => x.titulo === 'Treino com o Igor' && x.finalizada_em && diaLocal(x.finalizada_em) === diaLocal(d)); $('#pAviso').textContent = ja ? (ontem ? t('Você já registrou um treino presencial ontem.') : t('Você já registrou um treino presencial hoje.')) : !foto ? t('Primeiro tira ou escolhe a foto (botões acima): aí o Registrar acende.') : ''; $('#pOk').disabled = !foto || ja; };
  $('#pHoje').onclick = () => { ontem = false; $('#pHoje').classList.add('on'); $('#pOntem').classList.remove('on'); aviso(); };
  $('#pOntem').onclick = () => { ontem = true; $('#pOntem').classList.add('on'); $('#pHoje').classList.remove('on'); aviso(); };
  $('#pX').onclick = closeOverlay;
  document.querySelectorAll('.pArq').forEach(i => i.onchange = async ev => { const f = ev.target.files?.[0]; if (!f) return; try { foto = await comprimir(f); $('#pPrev').src = URL.createObjectURL(foto); $('#pPrev').style.display = 'block'; if (ev.target.id === 'pFoto') $('#pRot').textContent = t('Tirar outra'); /* 12/12 (Carla): escolher da galeria não muda o botão da câmera */ } catch { foto = null; $('#pAviso').textContent = t('Essa foto não abriu aqui. Tenta tirar outra.'); } aviso(); });
  aviso();
  $('#pOk').onclick = async () => {
    const b = $('#pOk'); b.disabled = true; b.textContent = t('Enviando…');
    const quando = ontem ? new Date(Date.now() - 86400e3) : new Date();
    // Sem sinal na academia: a foto fica guardada no celular e vai sozinha quando a internet voltar (antes perdia a foto e o dia)
    const guarda = async () => { const uid = 'pr' + Date.now(); await idb('readwrite', st => st.put(foto, uid)); novaFila({ tipo: 'presencial', idb: uid, quando: quando.toISOString() }); };
    let fila = false;
    if (navigator.onLine === false) { try { await guarda(); fila = true; } catch { b.disabled = false; b.textContent = t('Registrar treino'); $('#pAviso').textContent = t('Precisa de internet pra enviar a foto. Tenta de novo quando tiver sinal.'); return; } }
    else try { await comLimite(db.registrarPresencial(S.perfil.id, foto, quando), 30000); }
    catch (er) { if (erroDeRede(er)) { try { await guarda(); fila = true; } catch {} } if (!fila) { b.disabled = false; b.textContent = t('Registrar treino'); $('#pAviso').textContent = t('Não consegui enviar agora. Confere a internet e tenta de novo.'); return; } }
    closeOverlay(); S.sessoes = null; limpaFresco();
    go('card', JSON.stringify({ presencial: true, titulo: 'Treino com o Igor', min: 60, seg: 3600, ex: 0, series: 0, total: 0, completo: true, quando: quando.toISOString(), ...(fila ? { pontos: false } : {}) }));
    if (fila) toast(t('Sem sinal agora: a foto ficou guardada no celular. Envio sozinha quando a internet voltar.'));
  };
}
// Até 3 planilhas (Academia, Em casa, Viagem...): ela escolhe qual usar. A escolha fica no celular (LS 'slot').
const NOME_PADRAO_PLANO = 'Treino mensal';
const nomePlanilha = o => o.titulo && o.titulo !== NOME_PADRAO_PLANO ? tlivre(o.titulo) : t('Planilha {n}', { n: o.slot });
function seletorPlanilha(plano) {
  const op = plano?.opcoes || []; if (op.length < 2) return '';
  return `<div class="planilhas"><span class="muted small">${t('Qual planilha hoje?')}</span><div class="row" style="gap:6px;flex-wrap:wrap">${op.map(o => `<button class="pill ${o.slot === (plano.slot || 1) ? 'on' : ''}" data-planilha="${o.slot}">${esc(nomePlanilha(o))}</button>`).join('')}</div></div>`;
}
function ligaSeletorPlanilha(depois) {
  $$('[data-planilha]').forEach(b => b.onclick = () => {
    if (S.sessao) return toast(t('Você tem um treino em andamento. Termina ele antes de trocar de planilha.'), true);
    if (!navigator.onLine && db.temPlanoSlot && !db.temPlanoSlot(+b.dataset.planilha)) return toast(t('Sem sinal: essa planilha ainda não ficou guardada no celular. Abre ela uma vez com internet.'), true); // 05/12
    db.LS.set('slot', +b.dataset.planilha); S.plano = null; delete fresco['plano@' + S.perfil.id]; depois();
  });
}
routes.treino = async (letra) => {
  const plano = S.plano || await rapido(db.planoAtual(S.perfil.id), (db.planoGuardado ? db.planoGuardado() : db.LS.get('plano'))); S.plano = plano;
  const programas = S.programas || await rapido(cache3('programas', () => db.programas()), db.LS.get('programas', []), 3000); S.programas = programas;
  if (!plano?.treinos?.length) return render(`<div class="view"><div class="topbar"><h2>${t('Treino mensal')}</h2></div><div class="card"><b>${t('Ainda não tem treino montado.')}</b><p class="muted">${t('Assim que o Igor liberar, aparece aqui e você recebe um aviso.')}</p></div>${extrasHtml(programas)}</div>`, 'treino');
  if (!letra && S.sessao) letra = (S.sessao.titulo.match(/^Treino ([A-Z])$/) || [])[1]; // treino pausado abre primeiro
  if (!letra) { const ses = S.sessoes || await sessoesComFila(S.perfil); letra = proximoTreino(plano, ses)?.letra; }
  const tr = plano.treinos.find(x => x.letra === letra) || plano.treinos[0];
  if (rotaAtual === 'treino' && argAtual !== tr.letra) { argAtual = tr.letra; history.replaceState({ name: 'treino', arg: tr.letra }, '', '#treino'); }
  // Versão express (~25 min): mesmos exercícios, menos séries e descanso mais curto, sem o cardio do fim. Lembrada só no dia (amanhã volta o Completo).
  const expr = S.sessao && S.sessao.treino_id && S.sessao.treino_id === tr.id ? !!S.sessao.express : expressHoje(), exs = expr ? expressDe(tr.exercicios) : tr.exercicios; // pausado à noite e aberto de manhã: segue a versão do treino pausado (antes voltava pro Completo)
  const dur = expr ? Math.max(15, Math.round((tr.duracao_min || 40) * 0.6 / 5) * 5) : (tr.duracao_min || 40);
  // Plano com fim: mostra até quando vale ("até 1/11"); senão o mês
  const diasFim = plano.fim ? Math.round((new Date(plano.fim + 'T12:00') - new Date(diaLocal() + 'T12:00')) / 86400000) : null, dFim = plano.fim ? dataLocal(plano.fim + 'T12:00', plano.fim.slice(0, 4) === diaLocal().slice(0, 4) ? { day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'numeric', year: '2-digit' }) : '';
  const mes = plano.fim ? (diasFim < 0 ? t('venceu {d}', { d: dFim }) : diasFim === 0 ? t('vence hoje') : t('até {d}', { d: dFim })) : dataLocal(plano.mes + 'T12:00', { month: 'long' }); // 26/12 (Júlia, Carla): em janeiro seguia "até 28/12" como se valesse
  const semPend = !S.sessao && !!perguntaSemana(plano, S.sessoes || []); // segunda sem escolher: o treino que ela iniciar vira o começo da semana
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="row" style="gap:6px">${S.perfil.plano === 'personalizado' ? `<span class="pill">${t('Personalizado')}</span>` : ''}<span class="pill" style="${plano.fim ? (diasFim < 0 ? 'color:#ffcf6e;border-color:#ffcf6e' : '') : 'text-transform:capitalize'}">${esc(mes)}</span></span></div>
  ${seletorPlanilha(plano)}
  <div class="hscroll" style="gap:6px">${plano.treinos.map(x => `<button class="pill big-pill ${x.letra === tr.letra ? 'on' : ''}" style="flex-shrink:0;white-space:nowrap" data-go="treino" data-arg="${esc(x.letra)}">${t('Treino {l}', { l: esc(x.letra) })}</button>`).join('')}</div>
  <div><h1>${t('Treino {l}', { l: esc(tr.letra) })}</h1><p class="muted">${esc(tc(tr.nome))} · ${(o => tp(exs.length - o, '{n} exercício', '{n} exercícios') + (o ? ' + ' + tp(o, '{n} opcional', '{n} opcionais') : ''))(exs.filter(opcional).length)} · ~${t('{n} min', { n: dur })}${kcalTxt(K.kcalTreino(S.perfil, exs, dur, { express: expr }))}</p>${K.faltaDado(S.perfil) ? `<button class="back small" id="kcalDado" style="color:var(--accent-t);text-decoration:underline;margin-top:2px">${t('Ver quantas kcal você gasta: completa peso, altura e nascimento')}</button>` : ''}<div class="versao" role="group" aria-label="${t('Versão do treino')}"><button class="${expr ? '' : 'on'}" data-ver="0">${t('Completo')} <small>~${t('{n} min', { n: tr.duracao_min || 40 })}</small></button><button class="${expr ? 'on' : ''}" data-ver="1">⚡ ${t('Express')} <small>~${t('{n} min', { n: Math.max(15, Math.round((tr.duracao_min || 40) * 0.6 / 5) * 5) })}</small></button></div>${expr ? `<p class="small mt" style="color:var(--accent-t)">${t('Express: mesmos exercícios, menos séries e descanso mais curto. Pra dia corrido, sem culpa.')}</p>` : ''}<p class="muted small mt">${t('Toca no nome do exercício pra ver como fazer e suas cargas.')}</p>${semPend ? `<p class="small mt" style="color:var(--accent-t)">${t('Semana nova: o treino que você iniciar aqui vira o começo da sua semana.')}</p>` : ''}</div>
  ${plano.obs ? `<div class="card" style="padding:10px 14px"><p class="muted"><b style="color:var(--fg)">${t('Do Igor:')}</b> ${esc(tlivre(plano.obs))}</p></div>` : ''}
  <div>${exs.map((e, j) => `<div class="ex"><div class="n">${e.ordem}</div><button class="t" data-ficha="${j}"><b>${esc(tc(e.nome))}</b><span>${e.series > 1 ? t('{n} séries ×', { n: e.series }) + ' ' : ''}${esc(tc(e.reps))}${(pj => pj > j ? '' /* 1º do bi-set: emenda direto (o "bi-set com o N" já diz) */ : e.descanso_s ? ' · ' + (pj >= 0 ? t('descanso {n}s depois do par', { n: e.descanso_s }) : t('descanso {n}s', { n: e.descanso_s })) : '')(exs.findIndex((x, q) => q !== j && x.ordem != null && (e.biset_com === x.ordem || x.biset_com === e.ordem)))}${tecnicaDe(e) ? `<span class="tecnica mini">💡 ${esc(tc(tecnicaDe(e)))}</span>` : ''}${e.aq ? `<span class="tecnica mini">↻ ${t('Série de reconhecimento antes: {n} reps leves ({s}s de descanso)', { n: esc(e.aq), s: 45 })}</span>` : ''}</span>${(et => et.length ? `<span class="etqs">${et.map(x => `<span class="etq">${x}</span>`).join('')}<span class="etq-i" aria-hidden="true">ⓘ</span></span>` : '')(etiquetas(e))}<span class="ult" data-n="${esc(e.nome)}"></span></button>${e.video_url ? `<button class="play" data-vid="${esc(e.nome)}" data-url="${esc(e.video_url)}" data-dica="${esc(e.dica || '')}" aria-label="${t('Ver vídeo')}"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg></button>` : `<button class="play" data-ficha="${j}" aria-label="${t('Como fazer')}"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg></button>`}</div>`).join('')}</div>
  <div class="cta">${S.sessao ? `<button class="btn" data-go="sessao">▶ ${t('Continuar {x}', { x: esc(nomeTreino(S.sessao.titulo).replace(/^(Hyrox|Spinning|Programa)\s*·.*$/, '$1')) })} · ${(n => contaObr(S.sessao).a || !n ? `${contaObr(S.sessao).a}/${contaObr(S.sessao).b}` : tp(n, '{n} série feita', '{n} séries feitas'))(seriesFeitas(S.sessao))}</button><button class="${S.sessao.titulo === `Treino ${tr.letra}` ? 'back' : 'btn ghost sm'}" id="ini" style="width:100%;${S.sessao.titulo === `Treino ${tr.letra}` ? 'margin-top:22px;min-height:44px;text-decoration:underline;color:var(--muted)' : ''}">${S.sessao.titulo === `Treino ${tr.letra}` ? /* 26/12 (Carla): "Recomeçar" longe do Continuar */ t('Recomeçar o Treino {l} do zero', { l: esc(tr.letra) }) : t('Iniciar o Treino {l}', { l: esc(tr.letra) })}</button>` : `<button class="btn" id="ini">▶ ${t('Iniciar treino')}</button>`}</div><button class="btn ghost" id="pdf">📄 ${t('Baixar treino em PDF')}</button><button class="card row" id="presencial" style="gap:12px;text-align:left;border:1px solid var(--line);color:var(--fg);width:100%"><span style="font-size:1.5rem">🤝</span><span style="flex:1"><b style="font-size:0.9375rem">${t('Treinou presencial com o Igor?')}</b><span class="muted" style="display:block">${t('Registra aqui com uma foto: conta como treino da semana.')}</span></span></button><p class="muted center small">${t('Esse treino fica salvo no celular e abre mesmo sem sinal. Vídeo e o 1º PDF precisam de internet.')}</p>${extrasHtml(programas)}</div>`, 'treino');
  // Última carga de cada exercício: mostra o que tem no celular na hora e atualiza com o banco em segundo plano.
  const mostraUlt = (nome, u) => { const el = $$('.ult').find(x => x.dataset.n === nome); if (el && u?.kg) el.innerHTML = `${t('Última:')} <b>${dec(u.kg)} kg</b>${u.reps ? ' × ' + u.reps : ''}`; };
  const cache = db.LS.get('cargas', {}); exs.forEach(e => mostraUlt(e.nome, cache[e.nome]));
  exs.forEach(e => { if (!tempo(e.reps)) cache3('ult@' + S.perfil.id + e.nome, () => db.ultimaCarga(S.perfil.id, e.nome)).then(u => mostraUlt(e.nome, ultimaValida(u, e.reps))).catch(() => {}); });
  $('#ini').onclick = () => { if (semPend) db.LS.set('inicioSemana', { semana: isoWeek(new Date()), letra: tr.letra }); const b = $('#ini'), rot = b.textContent; b.disabled = true; b.textContent = t('Abrindo…'); iniciarSessao({ titulo: `Treino ${tr.letra}`, treino_id: tr.id, exercicios: exs, duracao_min: dur, express: expr }).finally(() => { if (document.body.contains(b)) { b.disabled = false; b.textContent = rot; } }); };
  $$('[data-ficha]').forEach(b => b.onclick = () => abrirHistorico(exs[+b.dataset.ficha].nome, exs[+b.dataset.ficha]));
  ligaSeletorPlanilha(() => routes.treino());
  $('#pdf').onclick = () => baixarPdf($('#pdf'), plano); $('#presencial').onclick = registrarPresencial;
  if ($('#kcalDado')) $('#kcalDado').onclick = () => anamneseForm(S.perfil, () => routes.treino(tr.letra));
  $$('[data-ver]').forEach(b => b.onclick = () => { if (S.sessao && S.sessao.treino_id === tr.id && !!S.sessao.express !== (b.dataset.ver === '1')) return toast(t('Seu treino de agora já começou {x}. Pra trocar, toca em Recomeçar do zero.', { x: S.sessao.express ? t('no Express') : t('no Completo') }), true); db.LS.set('versaoExpress', b.dataset.ver === '1' ? diaLocal() : false); routes.treino(tr.letra); });
  if (['zh', 'hi'].includes(idioma())) $$('#pdf').forEach(b => b.textContent += ' (English)'); // PDF nesses idiomas sai em inglês: avisa antes
};
// Validade do treino (igual ao Mfit): avisa na semana do vencimento e depois que venceu, sem travar nada.
function cardSeuMes(plano) {
  if (!plano?.fim || db.LS.get('seuMesVisto') === plano.fim) return '';
  const h = new Date(); h.setHours(12, 0, 0, 0); const dias = Math.round((new Date(plano.fim + 'T12:00') - h) / 86400000);
  if (dias > 2 || dias < -20 || !(S.sessoes || []).some(x => /^Treino [A-Z]$/.test(x.titulo || '')) || (S.perfil?.created_at && Date.now() - new Date(S.perfil.created_at) < 14 * 86400000)) return ''; // novata (menos de 2 semanas no app): ainda não tem "mês" pra fechar (05/12)
  return `<button class="card resumo-home" data-go="seumes" style="width:100%;text-align:left;color:var(--fg);border:1px solid var(--accent)"><b style="font-size:1rem">📊 ${t('Seu mês com o Igor')}</b><p class="muted">${t('Treinos, cargas que subiram e o que vem no próximo bloco.')}</p><p class="small mt" style="color:var(--accent-t)">${t('ver meu mês')} ›</p></button>`;
}
function avisoVencimento(plano) {
  if (!plano?.fim) return '';
  if (S.perfil?.created_at && Date.now() - new Date(S.perfil.created_at) < 7 * 86400000 && !(S.sessoes || []).some(x => /^Treino [A-Z]$/.test(x.titulo || ''))) return ''; // acabou de chegar: não parece que o treino já tá acabando
  const h = new Date(); h.setHours(12, 0, 0, 0); const dias = Math.round((new Date(plano.fim + 'T12:00') - h) / 86400000);
  if (dias > 7) return '';
  const d = dataLocal(plano.fim + 'T12:00', { day: 'numeric', month: 'short' });
  const txt = dias < 0 ? t('Seu treino novo tá chegando (este ia até {d}). Enquanto isso, segue com ele: continua valendo pontos.', { d }) : dias === 0 ? t('Seu treino vence hoje ({d}). O Igor atualiza pra você.', { d }) : t('Seu treino vai até {d}. Na virada o Igor atualiza pra você.', { d });
  return `<p class="vence-linha${dias < 0 ? ' venceu' : ''}">⏳ ${txt.replace(/\.\./g, '.')}${dias <= -3 && C.WHATSAPP_IGOR ? ` <a href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(`Oi Igor! Meu treino ia até ${d}, já dá pra mandar o novo? 💪`)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;font-weight:700;display:inline-block;min-height:44px;line-height:44px">${t('Avisar o Igor')} ›</a>` : ''}</p>`; // 26/12 (Júlia): "venceu" parecia boleto // linha pequena embaixo do treino de hoje (crítica 26/11: era um card em cima do treino)
}
const expressHoje = () => db.LS.get('versaoExpress', false) === diaLocal();
const durExpress = d => Math.max(15, Math.round((d || 40) * 0.6 / 5) * 5);
// Regra da versão express (o Igor pode mudar aqui): mobilidade/ativação ficam iguais; cardio/HIIT do fim sai;
// os outros exercícios ficam com ~60% das séries (mín. 2) e descanso 25% menor (mín. 30 s). Bi-sets continuam.
function expressDe(lista) {
  return lista.filter(e => !ehHiit(e)).map(e => {
    if (/mobilidade|ativa[çc][ãa]o|alongamento|aquecimento/i.test(e.nome) || (e.series || 1) <= 2) return e;
    const n = Math.max(2, Math.round(e.series * 0.6)), alvos = String(e.reps || '').split('/');
    // Pirâmide 12/10/8 → 12/8 (começa leve, termina na pesada); serieIdx = qual série do completo cada uma é (sugestão de carga certa)
    const idx = alvos.length > n ? [...new Set(Array.from({ length: n }, (_, j) => Math.round(j * (alvos.length - 1) / (n - 1))))] : null;
    return { ...e, series: n, reps: idx ? idx.map(j => alvos[j]).join('/') : e.reps, serieIdx: idx || undefined, descanso_s: e.descanso_s ? Math.max(30, Math.round(e.descanso_s * 0.75 / 5) * 5) : e.descanso_s };
  });
}
async function baixarPdf(b, plano, programa) {
  const rot = b.textContent; b.disabled = true; b.textContent = t('Gerando PDF… (na 1ª vez demora um pouco)');
  const lento = setTimeout(() => { if (b.disabled) b.textContent = t('Baixando o gerador de PDF (uns 150 KB)…'); }, 4000);
  try { const m = await import('./pdf.js').catch(() => import('./pdf.js?r=' + Date.now())); const r = await m.gerarPdfTreino(plano, S.perfil, programa, () => b.isConnected && rotaAtual !== 'sessao'); if (r === 'download' && b.isConnected) toast(/iPhone|iPad|iPod/.test(navigator.userAgent) ? t('PDF salvo em Arquivos › Downloads ✓') : t('PDF salvo no celular, na pasta Downloads ✓')); } // o navegador guarda a falha do 1º import: o 2º vai com outro endereço
  catch (e) { if (b.isConnected) toast(navigator.onLine === false ? t('Sem internet pra gerar o PDF agora. Depois da 1ª vez ele funciona sem sinal.') : e?.message === 'lento' ? t('Internet muito lenta pra baixar o PDF agora. Tenta de novo no Wi-Fi.') : t('Não deu pra gerar o PDF agora. Confere a internet e tenta de novo.'), true); }
  clearTimeout(lento); b.disabled = false; b.textContent = rot;
}

// TIRA-DÚVIDAS (IA do time) -----------------------------------------------------------
// Responde com o prompt do Igor + os dados da aluna (treino, cargas, anamnese). Quem conversa com a IA é o servidor.
document.addEventListener('click', e => { const d = e.target.closest('[data-duvida]'); if (!d) return; e.preventDefault(); const noTreino = rotaAtual === 'sessao'; closeOverlay(); go('assistente', JSON.stringify({ ex: d.dataset.duvida, pergunta: t('Sobre o exercício {x}: ', { x: d.dataset.duvida }), contexto: noTreino ? `Ela está no meio do treino (${S.sessao?.titulo || ''}), no exercício ${d.dataset.duvida}.` : `Ela está vendo a ficha do exercício ${d.dataset.duvida} antes de treinar.` })); });
const SUGESTOES = ['Me passa um cardio de 20 minutos pra fazer agora', 'Como faço o búlgaro do jeito certo?', 'Quando eu subo a carga?', 'Senti dor no joelho, e agora?', 'Musculação ou cardio primeiro?', 'Não tô vendo resultado, o que pode ser?', 'Como funciona o bi-set?'];
// Respostas de erro do servidor (vêm em português): no idioma dela, pelo código do erro.
const ERROS_IA = { ia_desligada: 'O tira-dúvidas ainda tá sendo ligado pelo Igor. Enquanto isso, manda sua dúvida no recado do fim do treino ou no WhatsApp dele.', pausada: 'Seu acesso tá pausado. Fala com o Igor pra liberar.', ia_falhou: 'Não consegui responder agora. Tenta de novo em um minutinho.', limite: 'Você já usou as {n} perguntas de hoje. Amanhã libera de novo! Se for urgente, chama o Igor no WhatsApp.' };
// Pedido de cardio (qualquer idioma) → oferece o cronômetro de cardio do próprio app
const CARDIO_RX = /cardio|hiit|aer[oó]bi|corrid|esteira|treadmill|有氧|कार्डियो/i;
// Cardio de 20 min pronto pra começar: o mesmo cronômetro do treino (minimizar, tela apagada, "Já fiz" registra o que fez)
function cardioPronto() {
  const h = (S.plano?.treinos || []).flatMap(x => x.exercicios).find(e => /hiit|cardio/i.test(e.nome));
  const casa = /casa/.test(S.perfil?.local_treino || '');
  return { ordem: 1, nome: 'Cardio 20 min', series: 1, reps: '20 min', descanso_s: 0, carga: false, dica: casa && !/casa|parada|polichinelo/i.test(h?.dica || '') ? 'Em casa: corrida parada ou polichinelo, 30s forte / 30s leve.' : (h?.dica || 'Bike, esteira, escada ou corrida parada: 30s forte / 30s leve') }; // em casa a dica começa pelo que ela tem
}
const iniciarCardio = () => iniciarSessao({ titulo: 'Cardio 20 min', exercicios: [cardioPronto()], duracao_min: 20 });
routes.assistente = async (arg) => {
  const a = (() => { try { return JSON.parse(arg || '{}'); } catch { return {}; } })();
  const doTreino = !!(duvidaNoTreino && S.sessao); // veio do "? Dúvida": sem abas (não pausa sem querer) e volta pro treino
  render(`<div class="view fx chat ${doTreino ? 'noTabs' : ''}"><div class="topbar chat-top"><button class="back" id="volta">‹ ${doTreino ? t('Voltar pro treino') : t('Voltar')}</button><span class="pill">🤖 ${t('IA do time')}</span></div>
  <div><h2>${t('Tira-dúvidas')}</h2><p class="muted small">${t('Responde com base no seu treino e nas regras do Igor. Não substitui o Igor, médico nem nutricionista.')}</p></div>
  <div id="msgs" class="msgs"></div>
  ${a.ex ? `<div class="chips atalhos-ex" id="atx">${['como faço?', 'quanto peso na 1ª vez?', 'era pra sentir onde?'].map(q => `<button type="button" class="pill" data-atx="${esc(t(q))}">${esc(t(q))}</button>`).join('')}</div>` : ''}
  <div class="chatbar"><textarea class="input" id="tx" rows="1" maxlength="1500" placeholder="${t('Escreve sua dúvida…')}">${esc(a.pergunta || db.LS.get('chatRasc', ''))}</textarea><button class="btn sm" id="env" style="width:auto;padding:0 14px" aria-label="${t('Enviar')}"><span class="envTxt">${t('Enviar')} </span>➤</button></div>
  <p class="muted small center" id="limite" hidden></p>
  <a class="small center" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}" target="_blank" rel="noopener" style="color:var(--muted);display:block;min-height:44px;padding:12px 0">${t('Caso individual ou mudança no treino? Fala direto com o Igor')}</a></div>`, doTreino ? null : 'home');
  $('#volta').onclick = () => doTreino ? go('sessao') : history.length > 1 ? history.back() : go('home');
  const bolha = (papel, texto) => `<div class="msg ${papel === 'user' ? 'eu' : 'ia'}">${esc(texto).replace(/\n/g, '<br>')}</div>`;
  let ofertaCardio = false, lento = false;
  const restHoje = () => { const r = db.LS.get('chatRest', null); return r && r.dia === diaLocal() ? r.n : null; };
  // A tela é sempre redesenhada a partir do que está guardado no celular (conversa + pergunta pendente):
  // saiu e voltou, a pergunta e a resposta continuam lá.
  const mostra = () => {
    const box = $('#msgs'); if (!box || rotaAtual !== 'assistente') return;
    const hist = db.LS.get('chat', []), pend = db.LS.get('chatPend', null), ultUser = [...hist].reverse().find(m => m.papel === 'user');
    let dia0 = ''; const comData = m => { const q = m.created_at || m.em, d = q ? diaLocal(q) : ''; const sep = d && d !== dia0 ? `<p class="muted small center">${d === diaLocal() ? t('Hoje') : fmtData(d)}</p>` : ''; if (d) dia0 = d; return sep + bolha(m.papel, m.texto); }; // data quando muda o dia
    let h = hist.length ? hist.map(comData).join('') : `<div class="msg ia">${t('Oi, {nome}! Sou a IA do time do Igor (um robô, não sou o Igor). Posso te explicar seu treino, execução, carga, descanso, cardio, sono... Manda a dúvida 💪', { nome: esc(primeiroNome(S.perfil.nome)) })}</div>`;
    if (pend) h += pend.falhou ? `<div class="msg eu falhou">${esc(pend.texto)}</div><div class="aviso-chat"><p>${esc(pend.msg || '')}</p><button class="btn ghost sm" id="reenvia">↻ ${t('Tentar de novo')}</button></div>`
      : bolha('user', pend.texto) + `<div class="msg ia digitando"><i></i><i></i><i></i></div>${lento ? `<p class="muted small center">${t('Internet lenta… a resposta aparece aqui assim que chegar.')}</p>` : ''}`;
    if (!doTreino && (ofertaCardio || (!pend && ultUser && CARDIO_RX.test(ultUser.texto)))) { // no meio de um treino não oferece começar outro
      const hi = cardioPronto();
      h += `<div class="aviso-chat">${ofertaCardio ? `<p>${t('Sem internet agora, mas dá pra fazer o cardio do app:')} ${esc(tc(hi.dica))}</p>` : ''}<button class="btn sm" id="cardioJa">▶ ${t('Começar cardio de 20 min')}</button></div>`;
    }
    const rest = restHoje(); if (rest != null && rest <= 5) h += `<p class="muted center small">${tp(rest, '{n} pergunta restante hoje', '{n} perguntas restantes hoje')}</p>`;
    if (!hist.length && !pend && !a.pergunta) h += `<div class="sug">${SUGESTOES.map(q => `<button class="pill" data-q="${esc(t(q))}">${esc(t(q))}</button>`).join('')}</div>`;
    box.innerHTML = h;
    $$('.sug [data-q]', box).forEach(b => b.onclick = () => { if (!navigator.onLine) { ofertaCardio = CARDIO_RX.test(b.dataset.q); mostra(); return toast(t('Sem internet agora. Tenta de novo quando o sinal voltar.'), true); } const tx = $('#tx'), antes = tx.value; tx.value = b.dataset.q; enviar(antes); });
    if ($('#reenvia')) $('#reenvia').onclick = () => { const p = db.LS.get('chatPend'); db.LS.del('chatPend'); $('#tx').value = p.texto; enviar(); };
    if ($('#cardioJa')) $('#cardioJa').onclick = () => iniciarCardio();
    const sem = rest === 0; $('#tx').disabled = sem; $('#env').disabled = sem || (pend && !pend.falhou);
    $('#limite').hidden = !sem; if (sem) $('#limite').textContent = t('Você usou todas as perguntas de hoje. Libera de novo amanhã. Urgente? Chama o Igor no WhatsApp.');
    if (hist.length || pend) { box.scrollTop = box.scrollHeight; window.scrollTo(0, document.body.scrollHeight); } else window.scrollTo(0, 0); // conversa nova: começa do topo (ela vê que é uma IA)
  };
  mostra();
  // Busca a conversa no banco só de vez em quando (economiza o pacote de dados)
  if (Date.now() - db.LS.get('chatEm', 0) > 5 * 60000 && !db.LS.get('chatPend', null)) rapido(db.assistente.historico(S.perfil.id), null, 8000).then(h => { if (h && !db.LS.get('chatPend', null)) { db.LS.set('chat', h); db.LS.set('chatEm', Date.now()); mostra(); } });
  const tx = $('#tx'); const ajusta = () => { tx.style.height = 'auto'; tx.style.height = Math.min(innerHeight * 0.4, tx.scrollHeight) + 'px'; };
  $$('[data-atx]').forEach(b => b.onclick = () => { const v = tx.value.replace(/\s+$/, ''); tx.value = (v ? v + ' ' : '') + b.dataset.atx; tx.dispatchEvent(new Event('input')); tx.focus(); }); // "? Dúvida": atalhos do exercício completam a frase (não apagam)
  tx.oninput = () => { ajusta(); db.LS.set('chatRasc', tx.value); }; ajusta();
  if (db.LS.get('chatOff') && db.LS.get('chatRasc', '') && navigator.onLine !== false) setTimeout(() => { if (rotaAtual === 'assistente' && $('#env')) $('#env').click(); }, 700); // pergunta feita sem sinal: sai sozinha quando ela volta aqui com sinal
  if (a.pergunta && !a.enviar) { tx.focus(); tx.setSelectionRange(tx.value.length, tx.value.length); }
  tx.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };
  $('#env').onclick = () => enviar();
  if (a.enviar) { if (navigator.onLine) enviar(); else { ofertaCardio = !!a.cardio; mostra(); } } // botão "cardio de 20 min" do fim do treino: já envia
  // rascunho: só é apagado se foi ele que saiu; sugestão/atalho não apaga o que ela tinha escrito
  async function enviar(rascunhoAntes) {
    const tx = $('#tx'); const texto = tx.value.trim(); if (!texto) return;
    const pend0 = db.LS.get('chatPend', null);
    if (pend0 && !pend0.falhou) return toast(t('Espera a resposta da anterior chegar 🙂'));
    if (restHoje() === 0) return;
    if (!navigator.onLine) {
      if (rascunhoAntes == null) { db.LS.set('chatRasc', texto); db.LS.set('chatOff', 1); } else tx.value = rascunhoAntes;
      ofertaCardio = CARDIO_RX.test(texto) || !!a.cardio; mostra();
      return toast(t('Sem internet: sua pergunta ficou guardada aqui. Quando o sinal voltar, eu mando.'), true);
    }
    ofertaCardio = false; lento = false;
    db.LS.del('chatOff'); if (String(db.LS.get('chatRasc', '')).trim() === texto) db.LS.del('chatRasc'); else if (rascunhoAntes) db.LS.set('chatRasc', rascunhoAntes);
    tx.value = rascunhoAntes != null ? rascunhoAntes : ''; ajusta();
    db.LS.set('chatPend', { texto, em: Date.now() }); mostra();
    const ctx = a.contexto; a.contexto = null; a.cardio = false;
    let feito = false;
    const falhou = msg => { if (feito) return; feito = true; db.LS.set('chatPend', { texto, falhou: true, msg }); mostra(); };
    const lentoT = setTimeout(() => { if (!feito) { lento = true; mostra(); } }, 8000);
    const desistiu = setTimeout(() => falhou(t('Não veio resposta. Confere a internet e toca em tentar de novo.')), 60000);
    const caiu = () => falhou(t('Sem internet agora. Tenta de novo quando o sinal voltar.'));
    window.addEventListener('offline', caiu, { once: true });
    const fim = () => { clearTimeout(lentoT); clearTimeout(desistiu); window.removeEventListener('offline', caiu); };
    try {
      const r = await db.assistente.perguntar(texto, ctx); fim();
      if (r.erro) { // erro do servidor não vira "resposta da IA" nem fica na conversa
        if (r.erro === 'limite' || r.restantes === 0) db.LS.set('chatRest', { dia: diaLocal(), n: 0 });
        const m = ERROS_IA[r.erro] ? t(ERROS_IA[r.erro], { n: (String(r.resposta || '').match(/\d+/) || [30])[0] }) : (r.resposta || t('Não consegui responder agora.'));
        feito = false; return falhou(m);
      }
      feito = true; db.LS.del('chatPend');
      db.LS.set('chat', [...db.LS.get('chat', []), { papel: 'user', texto, em: Date.now() }, { papel: 'assistant', texto: r.resposta, em: Date.now() }].slice(-30));
      if (r.restantes != null) db.LS.set('chatRest', { dia: diaLocal(), n: r.restantes });
      mostra();
    } catch (er) {
      fim(); feito = false;
      falhou(/nao_autenticado|jwt|expired/i.test(String(er?.message)) ? t('Sua sessão expirou. Sai e entra de novo no app.') : t('Não consegui responder agora. Confere a internet e tenta de novo.'));
    }
  }
};

// BIBLIOTECA DE VÍDEOS: todos os exercícios do treino do mês + programas extras, com busca ---------------
routes.videos = async () => {
  const [plano, programas] = await Promise.all([S.plano || rapido(db.planoAtual(S.perfil.id), (db.planoGuardado ? db.planoGuardado() : db.LS.get('plano'))), S.programas || rapido(db.programas(), db.LS.get('programas', []))]);
  const mapa = new Map();
  const add = (e, onde) => { if (!e?.nome) return; const k = e.nome.trim().toLowerCase(); const a = mapa.get(k) || { nome: e.nome, video_url: null, dica: null, onde: new Set(), ondeT: new Set() }; a.video_url = a.video_url || e.video_url || videoDe(e.nome) || animDe(e.nome) || null; a.dica = a.dica || e.dica || null; a.onde.add(onde[0]); a.ondeT.add(onde[1]); mapa.set(k, a); };
  // onde = [português pra busca, rótulo no idioma dela]
  (plano?.treinos || []).forEach(t => t.exercicios.forEach(e => { add(e, [T('Treino {l}', { l: t.letra }) + ' · ' + t.nome, T('Treino {l}', { l: t.letra }) + ' · ' + tc(t.nome)]); if (e.alternativa) add({ nome: e.alternativa }, [T('alternativa ao {x}', { x: e.nome }), T('alternativa ao {x}', { x: tc(e.nome) })]); }));
  (programas || []).forEach(pr => (pr.programa_treinos || []).forEach(t => (t.exercicios || []).forEach(e => add(e, [pr.titulo, tc(pr.titulo)]))));
  if (idioma() === 'pt') BIBLIOTECA.forEach(n => { if (!mapa.has(n.trim().toLowerCase()) && ![...mapa.values()].some(x => x.video_url && x.video_url === videoDe(n))) add({ nome: n }, ['Biblioteca do Igor', t('Biblioteca do Igor')]); }); // vídeos que o Igor gravou e não estão no treino dela
  const todos = [...mapa.values()].sort((a, b) => tc(a.nome).localeCompare(tc(b.nome), loc())); // ordem do nome que ela lê
  const ehCardio = x => /hiit|cardio/i.test(x.nome), lista = todos.filter(x => !ehCardio(x)); // cardio só aparece buscando
  // Hyrox (programa no próprio app): os exercícios aparecem buscando ("wall ball", "remo", "hyrox")
  const H = await import('./hyrox.js').catch(() => null), hy = new Map(); if (H?.TODOS) Object.values(H.TODOS).flat(2).forEach(tr => H.montar(tr.blocos).forEach(e => { const k = e.nome.trim().toLowerCase(); if (!mapa.has(k) && !hy.has(k)) hy.set(k, { nome: e.nome, video_url: videoDe(e.nome) || animDe(e.nome) || null, dica: e.dica || null, onde: new Set(['Hyrox']), ondeT: new Set([t('Hyrox')]) }); if (e.alternativa && !mapa.has(e.alternativa.toLowerCase()) && !hy.has(e.alternativa.toLowerCase())) hy.set(e.alternativa.toLowerCase(), { nome: e.alternativa, video_url: null, dica: null, onde: new Set(['Hyrox']), ondeT: new Set([t('Hyrox')]) }); }));
  if (rotaAtual !== 'videos') return;
  // Crítico 31/12: abre nos exercícios do treino dela (eram 102 numa lista só), separados por treino e com miniatura
  const sesV = S.sessoes || await sessoesComFila(S.perfil).catch(() => []), hojeV = proximoTreino(plano, sesV)?.letra, jaHoje = sesV.some(x => x.finalizada_em && diaLocal(x.finalizada_em) === diaLocal() && /^Treino [A-Z]$/.test(x.titulo || ''));
  const trs = plano?.treinos || [], i0V = Math.max(0, trs.findIndex(x => x.letra === hojeV)); // 31/12: começa no treino de hoje, os outros vêm na ordem
  const meus = [...trs.slice(i0V), ...trs.slice(0, i0V)].map((tr, n) => ({ hoje: !n && !!hojeV, tit: t('Treino {l}', { l: tr.letra }) + ' · ' + tc(tr.nome), exs: [...new Set(tr.exercicios.map(e => (e.nome || '').trim().toLowerCase()))].map(k => mapa.get(k)).filter(Boolean) })).filter(x => x.exs.length), temTreino = meus.length > 0;
  const mini = u => { const m = String(u || '').match(/^\.\/(anim|videos)\/([a-z0-9-]+)\.mp4$/); return m ? `./anim/mini/${m[1] === 'videos' ? 'v-' : ''}${m[2]}.jpg` : ''; };
  const comVideo = lista.filter(x => x.video_url).length, doIgor = lista.filter(x => x.video_url && !ehAnim(x.video_url)).length; // animação do boneco não é vídeo do Igor
  render(`<div class="view fx"><div class="topbar"><h2>${t('Vídeos')}</h2><span class="pill" id="nv">${tp(lista.length, '{n} exercício', '{n} exercícios')}</span></div>
  ${navigator.onLine === false ? `<div class="card" style="padding:10px 14px"><p class="muted">📶 ${t('Sem internet agora: os vídeos precisam de sinal. As animações que você já abriu e a dica de cada exercício abrem mesmo assim.')}</p></div>` : ''}${!comVideo ? `<div class="card" style="border:1px solid var(--accent)"><b style="font-size:0.9375rem">🎬 ${t('Os vídeos do Igor estão sendo gravados')}</b><p class="muted">${t('Enquanto isso, toca no exercício pra ler a dica dele de como fazer.')}</p></div>` : `<p class="muted" id="vmeu" hidden>${t('Toca no exercício pra ver como faz.')}</p><p class="muted" id="vtodos">${(comVideo < lista.length ? (/casa/.test(S.perfil?.local_treino || '') ? t('Como fazer cada exercício: animação na maioria, e os vídeos do Igor vão entrando aqui. Dá pra assistir antes de treinar.') : t('Como fazer cada exercício: animação na maioria, e os vídeos do Igor vão entrando aqui. Dá pra assistir antes de ir pra academia.')) /* não promete "em todos" quando falta (05/12) */ : /casa/.test(S.perfil?.local_treino || '') ? t('Como fazer cada exercício: animação em todos, e os vídeos do Igor vão entrando aqui. Dá pra assistir antes de treinar.') : t('Como fazer cada exercício: animação em todos, e os vídeos do Igor vão entrando aqui. Dá pra assistir antes de ir pra academia.'))}${doIgor ? ' ' + t('<b style="color:var(--fg)">{a} com vídeo do Igor</b> e {b} com animação.', { a: doIgor, b: comVideo - doIgor }) : ''}</p>`}
  <input class="input" id="busca" type="search" placeholder="${t('Buscar exercício')}" aria-label="${t('Buscar: perna, bumbum, barriga, casa, cardio...')}" autocomplete="off">
  <div class="hscroll grupos-v" style="gap:6px">${(g => { const casa = /casa/.test(S.perfil?.local_treino || '') ? g.pop() : null, todos1 = g.shift(); return [...(temTreino ? [['treino', t('Do meu treino')]] : []), ...(casa ? (temTreino ? [casa, todos1] : [todos1, casa]) : [todos1]), ...g]; })([['', t('Todos')], ['perna', t('Pernas')], ['bumbum', t('Glúteo')], ['costas', t('Costas')], ['peito', t('Peito')], ['ombro', t('Ombro')], ['braco', t('Braço')], ['barriga', t('Abdômen')], ['casa', t('Em casa')]]).map(([q, n]) => `<button class="pill${q === (temTreino ? 'treino' : '') ? ' on' : ''}" data-gq="${q}" style="flex-shrink:0">${n}</button>`).join('')}</div>
  <div id="lv"></div></div>`, 'videos');
  const norm = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Palavras de quem tá começando → nomes de treino/exercício
  const SIN = { perna: 'quadriceps posterior agachamento leg afundo bulgaro extensora flexora stiff passada panturrilha', coxa: 'quadriceps posterior extensora flexora agachamento leg', bumbum: 'gluteo quadril pelvica abducao coice', bunda: 'gluteo quadril pelvica abducao coice', barriga: 'abdomen abdominal prancha dead bug', abdominal: 'abdomen abdominal prancha', braco: 'biceps triceps rosca testa corda', costas: 'costas puxada remada pulldown', ombro: 'ombro desenvolvimento elevacao lateral', peito: 'peito supino crucifixo flexao', alongar: 'alongamento mobilidade', alongamento: 'mobilidade alongamento', elastico: 'mini band elastico', band: 'mini band', faixa: 'mini band elastico' };
  const MEU = '\u0000meu';
  const desenha = (q = '') => {
    if ($('#vmeu')) { $('#vmeu').hidden = q !== MEU; $('#vtodos').hidden = q === MEU; } // a contagem de vídeos é da biblioteca toda: só aparece fora do treino dela
    const poeMini = () => $$('#lv [data-mini]').forEach(d => { const i = new Image(); i.loading = 'lazy'; i.alt = ''; i.width = 64; i.height = 64; i.onerror = () => i.remove(); i.src = d.dataset.mini; d.prepend(i); });
    const item = (x, semOnde) => `<button class="ex vid" data-vid="${esc(x.nome)}" data-url="${esc(x.video_url || '')}" data-dica="${esc(x.dica || '')}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);color:var(--fg);text-align:left">${x.video_url ? `<div class="vmini"${mini(x.video_url) ? ` data-mini="${mini(x.video_url)}"` : ''}><span class="play"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg></span></div>` : '<div class="play info" style="flex-shrink:0" aria-hidden="true">i</div>'}<div class="t"><b>${esc(tc(x.nome))}</b>${semOnde ? '' : `<span>${esc([...x.ondeT].join(' · '))}</span>`}${!x.video_url && x.dica ? `<span class="muted small" style="display:block;margin-top:2px">💡 ${esc(tlivre(x.dica))}</span>` : ''}</div></button>`;
    if (q === MEU) { $('#nv').textContent = tp(new Set(meus.flatMap(m => m.exs)).size, '{n} exercício', '{n} exercícios'); $('#lv').innerHTML = meus.map(m => `<h3 class="vtit">${esc(m.tit)}${m.hoje ? ` <span class="pill on">${jaHoje ? t('Próximo treino') : t('Treino de hoje')}</span>` : ''}</h3>${m.exs.map(x => item(x, true)).join('')}`).join(''); return poeMini(); }
    const nq0 = norm(q.trim()), junta = x => norm(x).replace(/[^a-z0-9]/g, ''), colado = !/\s/.test(nq0) && nq0.length >= 5 ? lista.find(x => junta(x.nome).includes(junta(nq0)) && !norm(x.nome).includes(nq0)) : null; // "legpres" acha Leg Press
    if (colado) { const f = lista.filter(x => junta(x.nome).includes(junta(nq0))); $('#nv').textContent = tp(f.length, '{n} exercício', '{n} exercícios'); $('#lv').innerHTML = f.map(x => item(x)).join(''); return poeMini(); }
    const nq = nq0, extra = Object.entries(SIN).filter(([k]) => nq.length >= 3 && (k.startsWith(nq) || nq.startsWith(k))).flatMap(([, v]) => v.split(' '));
    const casa = nq.length >= 3 && /^(casa|sem apa|sem pes|peso do|peso corp|corpo)/.test(nq), cardio = nq.length >= 3 && /^(cardio|hiit|bike|esteira|aerob)/.test(nq);
    const f = casa ? lista.filter(x => !/maquina|banco|polia|smith|cadeira|leg ?press|graviton|hack|cabo|crossover|voador|pulley|puxada|remada (baixa|na)/i.test(norm(x.nome)) && (semCarga(x) || [...x.onde].some(o => /\b(casa|mobilidade|abdomen|abdominal)\b/i.test(norm(o))))) : /* "casa" não traz aparelho (antes "abd" pegava "Abdução na máquina") */ cardio ? todos.filter(ehCardio)
      : (() => { // "como usar leg press" → procura "leg press" (tira as palavras da pergunta), palavra por palavra
        const ws = nq.split(/\s+/).filter(w => w.length > 1 && !/^(como|faco|fazer|faz|usar|uso|usa|que|qual|onde|eh|e|o|a|os|as|no|na|nos|nas|do|da|dos|das|de|um|uma|pra|para|com|esse|essa|isso|exercicio|maquina|aparelho|significa|serve)$/.test(w)), q2 = ws.join(' ');
        const base = q2.length >= 3 ? [...lista, ...hy.values()] : lista, alvoDe = x => norm(x.nome + ' ' + tc(x.nome) + ' ' + [...x.onde, ...x.ondeT].join(' '));
        const casa1 = alvo => alvo.includes(nq) || (q2 && alvo.includes(q2)) || extra.some(w => alvo.includes(w)) || (ws.length > 1 && ws.every(w => alvo.includes(w)));
        const peloNome = base.filter(x => casa1(norm(x.nome + ' ' + tc(x.nome)))); // 19/12 (Júlia): "tríceps" trazia Dead Bug porque o Treino C se chama "Peito, ombro e tríceps"
        const r = peloNome.length ? peloNome : base.filter(x => casa1(alvoDe(x)));
        return r.length || ws.length < 2 ? r : base.filter(x => ws.some(w => w.length >= 4 && alvoDe(x).includes(w)));
      })(); // acha também por treino/grupo e palavra do dia a dia (ex.: bumbum)
    // Sem vídeo ainda: não aparece "em gravação" na lista; vai pro fim, com a dica do Igor no lugar
    const cv = f.filter(x => x.video_url), sv = f.filter(x => !x.video_url);
    $('#lv').innerHTML = f.length ? cv.map(x => item(x)).join('') + (sv.length && cv.length ? `<h3 style="margin:16px 0 4px">${t('Dica do Igor (vídeo chegando)')}</h3>` : '') + sv.map(x => item(x)).join('')
      : `<div class="card" style="margin-top:8px"><p class="muted">${t('Não achei "{q}". Tenta outro nome ou chama o Igor no WhatsApp.', { q: esc(q) })}</p><a class="btn ghost sm mt" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}" target="_blank" rel="noopener">${t('Chamar o Igor no WhatsApp')}</a></div>`;
    $('#nv').textContent = tp(f.length, '{n} exercício', '{n} exercícios'); poeMini();
  };
  desenha(temTreino ? MEU : ''); $('#busca').oninput = e => { const v = e.target.value; $$('[data-gq]').forEach(x => x.classList.toggle('on', !v && x.dataset.gq === (temTreino ? 'treino' : ''))); desenha(v || (temTreino ? MEU : '')); };
  // Grupos (crítica 26/11: 60 exercícios numa rolagem só): cada botão vira uma busca pronta; "Do meu treino" = os do treino dela
  $$('[data-gq]').forEach(b => b.onclick = () => { $$('[data-gq]').forEach(x => x.classList.toggle('on', x === b)); const q = b.dataset.gq; $('#busca').value = q === 'treino' ? '' : q; desenha(q === 'treino' ? MEU : q); });
};

// PROGRAMAS EXTRAS -------------------------------------------------------------
routes.lib = async () => {
  const programas = S.programas || await rapido(db.programas(), db.LS.get('programas', []));
  render(`<div class="view fx"><div class="topbar"><h2>${t('Programas extras')}</h2></div><p class="muted">${t('Liberado pra todas as alunas, além do seu treino.')}</p>
  <div class="grid2">${emCasa() ? '' : cardCorrida() + cardSpin() + cardHyrox()}${ordemProg(programas).map(pr => `<button class="lib" data-go="programa" data-arg="${pr.slug}" data-bg="${esc(capa(pr.capa_url))}" style=""><b style="font-size:${tamTitulo(tc(pr.titulo), (Math.min(innerWidth, 480) - 42) / 2 - 24, 17)}">${esc(tc(pr.titulo))}</b><span>${esc(subProg(pr))}</span></button>`).join('')}${emCasa() ? cardCorrida() + cardSpin() + cardHyrox() : ''}</div></div>`, 'home');
};
routes.programa = async (slug) => {
  const programas = S.programas || await rapido(db.programas(), db.LS.get('programas', [])); const pr = programas.find(p => p.slug === slug); if (!pr) return go('lib');
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="lib">‹ ${t('Programas')}</button></div>
  <div class="lib" style="aspect-ratio:16/9;background-position:50% 22%;background-image:url(${esc(capa(pr.capa_url))}), linear-gradient(160deg,#5c2a08,#1a1a1d 70%)"><b style="font-size:${tamTitulo(tc(pr.titulo), Math.min(innerWidth, 480) - 56, 26)}">${esc(tc(pr.titulo))}</b><span>${esc(subProg(pr))}</span></div>
  ${pr.programa_treinos?.length ? pr.programa_treinos.map((t, ti) => `<div class="card"><div class="row between"><div><b>${esc(tc(t.nome))}</b><p class="muted">${tp((t.exercicios || []).length, '{n} exercício', '{n} exercícios')} · ${T('{n} min', { n: t.duracao_min || 20 })}${(t.duracao_min || 20) < 10 && (t.exercicios || []).length > 1 ? ' · ' + T('sozinho não pontua (menos de 10 min)') : ''}${kcalTxt(K.kcalTreino(S.perfil, exsProg(pr, t), t.duracao_min || 20))}</p></div><button class="btn sm" data-pt="${t.id}">${T('Iniciar')}</button></div>
    <div class="mt">${exsProg(pr, t).map((e, j) => `<div class="ex"><div class="n">${j + 1}</div><button class="t" data-pf="${ti}-${j}"><b>${esc(tc(e.nome))}</b><span>${e.series > 1 ? T('{n} séries ×', { n: e.series }) + ' ' : ''}${esc(tc(e.reps))}${semCarga(e) || tempo(e.reps) ? ' · ' + T('sem peso') : ''}</span></button></div>`).join('')}</div></div>`).join('') : `<div class="card"><b>${T('Em breve')}</b><p class="muted">${T('O Igor ainda tá montando esse programa. Enquanto isso, os outros já estão liberados.')}</p></div>`}${pr.programa_treinos?.length ? `<button class="btn ghost" id="pdf">📄 ${T('Baixar em PDF')}</button>` : ''}</div>`, 'home');
  if ($('#pdf') && ['zh', 'hi'].includes(idioma())) $('#pdf').textContent += ' (English)';
  if ($('#pdf')) $('#pdf').onclick = () => baixarPdf($('#pdf'), { mes: diaLocal(), treinos: pr.programa_treinos.map((x, j) => ({ letra: String(j + 1), nome: x.nome, duracao_min: x.duracao_min || 20, exercicios: exsProg(pr, x) })) }, pr.titulo);
  $$('[data-pt]').forEach(b => b.onclick = () => { const t = pr.programa_treinos.find(x => x.id === b.dataset.pt); b.disabled = true; iniciarSessao({ titulo: `${pr.titulo} · ${t.nome}`, programa_treino_id: t.id, exercicios: exsProg(pr, t), duracao_min: t.duracao_min }).finally(() => { b.disabled = false; }); });
  $$('[data-pf]').forEach(b => b.onclick = () => { const [ti, j] = b.dataset.pf.split('-').map(Number); const e = exsProg(pr, pr.programa_treinos[ti])[j]; abrirHistorico(e.nome, e); });
};

// Exercícios de um treino de programa extra, com os mesmos padrões no app, na lista e no PDF
const exsProg = (pr, t) => (t.exercicios || []).map((e, i) => ({ ordem: i + 1, series: 3, reps: '12', descanso_s: 45, ...(/casa|mobilidade|abd/i.test(pr.slug) ? { carga: false } : {}), ...e, video_url: e.video_url || videoDe(e.nome) || animDe(e.nome) || null })); // animação que existe aparece também nos programas (antes "vídeo em gravação")
// SESSÃO -------------------------------------------------------------------------
// Tudo da sessão fica salvo no celular a cada toque: se o app fechar, ela continua de onde parou.
const tempo = r => { const m = String(r || '').match(/(\d+(?:[.,]\d+)?)\s*(s|seg|min)\b/i); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (/min/i.test(m[2]) ? 60 : 1)) : 0; };
// Distância ("500 m", "1 km" no Hyrox): não é repetição; a linha mostra a distância e não grava reps
const distancia = r => /\d\s*k?m\b/i.test(String(r || ''));
// Faixa "10-12": o ✓ sem digitar grava as reps da mesma série da última vez (se estiverem na faixa), não sempre o mínimo
const faixaReps = r => { const m = String(r || '').match(/^\s*(\d+)\s*(?:-|–|a)\s*(\d+)\s*$/); return m ? [+m[1], +m[2]] : null; };
const repsSug = (e, k) => { const f = faixaReps(e.reps), b = repsAlvo(e.reps, k); if (!f) return b; const u = +(e.ultima?.sets?.find(z => z.n === serieN(e, k))?.reps); return u >= f[0] && u <= f[1] ? u : b; };
const repsAlvo = (r, k) => { if (distancia(r)) return ''; const p = String(r || '').split('/'); const v = parseInt(p.length > 1 ? (p[k] ?? p[p.length - 1]) : r); return isNaN(v) ? '' : v; };
const porLado = r => /cada/i.test(String(r || ''));
// Série que bateu o mínimo de reps da meta (29 kg × 3 numa meta de 10 não é recorde nem vira a "Última")
const bateuMeta = (reps, alvoTxt, k) => { const a = repsAlvo(alvoTxt, k), r = repsNum(reps); return !a || r == null || r >= a; };
const topoMeta = r => { const ns = String(r || '').match(/^\s*(\d+)\s*-\s*(\d+)/); return ns ? +ns[2] : (piramide(r) ? 0 : +repsAlvo(r, 0) || 0); };
// "Última" do banco = série mais pesada do dia; aqui vira a mais pesada que bateu a meta
function ultimaValida(u, reps) {
  if (!u?.sets?.length) return u;
  const ok = u.sets.filter(x => bateuMeta(x.reps, reps, (x.n || 1) - 1)); if (!ok.length || ok.length === u.sets.length) return u;
  const b = ok.reduce((a, c) => +c.kg > +a.kg ? c : a); return { ...u, kg: +b.kg, reps: b.reps };
}
const piramide = r => /\d\s*\/\s*\d/.test(String(r || ''));
// Lista do treino sem "bula" (crítica 26/11): em vez da explicação do método em cada exercício, uma etiqueta curta.
// A explicação continua na tela do exercício (dica embaixo do nome) e no "i"/vídeo.
const etiquetas = e => { const r = String(e.reps || ''), l = [];
  if (e.biset_com) l.push(t('Bi-set com o {n}', { n: e.biset_com }));
  if (piramide(r)) l.push(t('Pirâmide')); else if (/parciais/i.test(r)) l.push(t('Parciais')); else if (/\+\s*\(?\d/.test(r)) l.push(t('Drop')); else if (/^\s*\d+\s*-\s*\d+/.test(r)) l.push(t('Faixa de reps'));
  if (ehHiit(e)) l.push(t('Opcional'));
  return l; };
// Exercício sem peso (peso do corpo, elástico, mobilidade): esconde a coluna de kg
// Tradução das reps pra quem tá começando
function explicaReps(r) {
  r = String(r || '');
  if (piramide(r)) { const p = r.split('/').map(x => x.trim()); return t('{p}: uma em cada série. Sobe um pouco o peso a cada série.', { p: p.join(', ') }); }
  if (/\+\s*\(?\d/.test(r) && !/parciais/i.test(r)) return t('Faz as reps, tira um pouco de peso e já emenda as próximas, sem descansar.');
  if (/parciais/i.test(r)) return t('Parciais: no fim da série, faz meias repetições na parte de baixo, alongando.');
  if (/^\s*\d+\s*-\s*\d+/.test(r)) { const [x, y] = r.match(/\d+/g); return t('Entre {x} e {y} repetições. Chegou fácil no {y}? Sobe o peso.', { x, y }); }
  return '';
}
const HIIT_TXT = 'HIIT = cardio em tiros: forte (quase sem conseguir falar) e leve, na bike, esteira ou escada.', HIIT_CASA = 'HIIT = cardio em tiros: forte (quase sem conseguir falar) e leve. Em casa: corrida parada, polichinelo ou subir e descer um degrau.';
const ehHiit = e => /hiit/i.test(e?.nome || '');
// HIIT "30s forte / 30s leve": vira apito a cada troca no cronômetro
// Técnica que muda a execução (pausa, pico de contração, isometria, cadência, rest-pause, drop): fica sempre à vista,
// não escondida no "Dica e opções" — a aluna fazia as 12 reps direto sem a pausa (feedback 28/10).
const TECNICA = /segur|pausa|at[eé] a falha|isometr|pico|contra[cç][aã]o|cad[eê]ncia|exc[eê]ntric|descida (lenta|controlada)|desce devagar|rest.?pause|drop.?set|parcia|cluster|\d+\s*s(eg|egundos)?\s*(embaixo|em baixo|em cima|no topo|parad)|a cada \d+/i;
// Glossário curto das técnicas que o Igor marca no editor (05/12: "Rest-pause · Cadência 2s" aparecia cru pra iniciante)
const GLOSSARIO = [[/rest.?pause/i, () => t('Rest-pause: chegou no limite, descansa uns 10 s e faz mais algumas, com o mesmo peso.')], [/cluster/i, () => t('Cluster: divide a série em pedacinhos, com uns 10 s de pausa entre eles.')], [/isometr/i, () => t('Isometria: segura parada na posição, sem mexer.')], [/cad[eê]ncia\s*(\d+)/i, m => t('Cadência {n}s: desce devagar, contando {n} segundos.', { n: m[1] })], [/at[eé] a falha/i, () => t('Até a falha: vai até não sair mais nenhuma repetição bem feita.')]];
const glossario = txt => { const l = GLOSSARIO.map(([r, f]) => { const m = String(txt || '').match(r); return m ? f(m) : null; }).filter(Boolean); return l.length ? `<p class="muted small">${l.join('<br>')}</p>` : ''; };
const tecnicaDe = e => String(e.dica || '').split(/\s+·\s+|\n|(?<=\.)\s+/).map(x => x.trim()).filter(x => x && TECNICA.test(x) && !/^bi-?set com/i.test(x)).join(' · ');
// Drop set prescrito (Igor 30/10): cada série ganha linhas "+ drop" com kg e reps de cada queda. Só onde tem drop, pra não poluir.
// "12 + 4 + 4" ou "10 + (4+4+4)": reps de cada queda que o Igor prescreveu (rest-pause/cluster não é drop: mesma carga)
const dropsPresc = e => { const txt = [e?.nome, e?.dica, e?.obs, e?.tecnica].filter(Boolean).join(' '); if (/rest.?pause|cluster/i.test(txt)) return []; const m = String(e?.reps || '').match(/^\s*\d+\s*\+\s*\(?\s*(\d+(?:\s*\+\s*\d+)*)\s*\)?/); return m ? m[1].match(/\d+/g).map(Number) : []; };
const temDrop = e => !!e && !tempo(e.reps) && !semCarga(e) && (/drop.?set|\bdrop\b/i.test([e.nome, e.reps, e.dica, e.obs, e.tecnica].filter(Boolean).join(' ')) || dropsPresc(e).length > 0);
// Reps da série: com drop vale só a 1ª parte ("12+4+4" com as quedas anotadas = 12; as quedas vão à parte). Sem drop, "12+4+4" soma.
const repsSerie = (st, comDrop) => { const v = String(st?.reps ?? ''); if (!comDrop) return repsNum(v); const m = v.match(/\d+/); return m ? +m[0] : null; };
// ✓ numa série com drop: queda com kg e sem reps ganha as reps prescritas; queda vazia ganha a carga da última vez
// Queda sugerida do drop: ~75% da anterior, arredondada pro que existe na máquina/anilha (2,5 kg; abaixo de 10 kg, 1 kg). Antes dava 17 kg (19/12, Carla)
const quedaSug = (kg, j) => { const x = kg * Math.pow(0.75, j + 1), p = x >= 10 ? 2.5 : 1; return Math.max(p, Math.round(x / p) * p); };
function completaDrops(e, st, antHoje) { if (!temDrop(e) || !st.drops?.length) return; const pr = dropsPresc(e); st.drops.forEach((d, j) => { const h = antHoje?.drops?.[j], ant = h && h.kg !== '' ? { kg: h.kg } : e.ultima?.drops?.[j]; /* série 2 só no ✓: as quedas seguem as da série anterior de hoje (antes iam vazias) */ if (d.kg === '' && d.reps === '' && ant?.kg != null) d.kg = dec(ant.kg); else if (d.kg === '' && d.reps === '' && numero(st.kg)) d.kg = dec(quedaSug(numero(st.kg), j)); /* 1ª vez: a queda sugerida na tela (75%) é a que fica salva (05/12) */ if (d.kg !== '' && d.reps === '' && (pr[j] ?? pr[pr.length - 1])) d.reps = String(pr[j] ?? pr[pr.length - 1]); }); }
const dropsDe = st => (st?.drops || []).filter(d => d.kg !== '' || d.reps !== '').map(d => ({ kg: d.kg === '' ? null : numero(d.kg), reps: d.reps === '' ? null : repsNum(d.reps) }));
// "40×12 → 30×8 → 20×6" (a 1ª carga é a que vale pro recorde)
const fmtDrops = (kg, reps, drops) => [`${kg != null ? dec(kg) : '–'}×${reps ?? '–'}`, ...(drops || []).map(d => `${d.kg != null ? dec(d.kg) : '–'}×${d.reps ?? '–'}`)].join(' → ');
const intervalosDe = e => { const m = `${e.dica || ''} ${e.reps || ''}`.match(/(\d+)\s*s\w*\s*(?:forte|r[aá]pido|intenso)\s*\/\s*(\d+)\s*s\w*\s*(?:leve|devagar|lento)/i); return m ? [+m[1], +m[2]] : null; };
const durCurta = sec => sec < 60 ? t('<1 min') : t('{n} min', { n: Math.round(sec / 60) }); // mesma duração no card, no histórico e no painel
const durTxt = sec => sec >= 60 ? t('{n} min', { n: Math.round(sec / 60) }) : sec + 's';
const salvaSessao = () => { if (S.sessao) { S.sessao.ult = Date.now(); if (!S.sessao.toqueEm || Date.now() - ultToque < 15000) S.sessao.toqueEm = Date.now(); /* último uso de verdade (salvamento automático do fim do descanso não conta: app congelado 13 h não parece "agora") */ db.LS.set('sessao', S.sessao); } for (const k in fresco) if (k.startsWith('ult@')) delete fresco[k]; }; // carga nova: a "Última" vem de novo do banco
// Saiu da tela do treino (pausar, aba, voltar): o relógio do treino para e o descanso é encerrado.
function sairDaSessao() {
  clearInterval(clockIv); soltarTela();
  // cronômetro de exercício rodando (prancha, mobilidade, cardio): congela onde estava, sem marcar a série; no Continuar volta pausado
  const f = congelarTrabalho(); if (f != null && S.sessao?.trab) { S.sessao.trab.congelado = f; salvaSessao(); }
  // 12/12 (Renata): abriu o treino e saiu sem marcar nada em menos de 3 min: não vira "treino pausado" (nem esconde o Desafio de Natal)
  if (S.sessao && !S.sessao.fimEm && !S.sessao.trab && !seriesFeitas(S.sessao) && !Object.values(S.sessao.sets || {}).flat().some(y => y && (y.done || y.kg || y.reps)) && Date.now() - S.sessao.inicio < 3 * 60000) { pararDescanso(); S.sessao = null; db.LS.del('sessao'); return; }
  const sa = S.sessao; if (sa && !sa.pausadoEm) { sa.pausaMinha = true; if (sa.descansoAte && sa.descansoAte > Date.now() && sa.descansoResta == null) sa.descansoResta = sa.descansoAte - Date.now(); } // voltar do celular = pausa dela (igual ao ⏸): guarda o descanso e fala "Pausa de N min"
  pararDescanso();
  if (S.sessao && !S.sessao.pausadoEm) { S.sessao.pausadoEm = Date.now(); salvaSessao(); if (!S.sessao.local) db.marcarPausa(S.sessao.id).catch?.(() => {}); } // o fim do descanso fica guardado: no "Continuar" ele volta minimizado se ainda não acabou
}
// Série de reconhecimento: o Igor marca no exercício (ex.: 15 reps) e o app põe uma série leve antes das válidas, com descanso curto.
// Nos bi-sets ela entra antes do primeiro exercício do bloco. É um item à parte (não mistura com a carga das séries válidas).
function comReconhecimento(lista) {
  const ligado = (a, b) => a && b && (a.biset_com === b.ordem || b.biset_com === a.ordem), antes = new Map();
  lista.forEach((e, i) => { if (!e.aq) return; let k = i; while (k > 0 && ligado(lista[k - 1], lista[k])) k--; antes.set(k, [...(antes.get(k) || []), e]); });
  const out = [];
  lista.forEach((e, i) => { (antes.get(i) || []).forEach(a => out.push({ ordem: lista[i].ordem, nome: a.nome + ' · reconhecimento', series: 1, reps: a.aq, descanso_s: 45, video_url: a.video_url || null, dica: 'Série leve só pra reconhecer o movimento: carga bem leve, sem chegar perto da falha.', aq: true, biset_com: null })); out.push(e); });
  return out;
}
// Agrupa bi-sets e tri-sets (exercícios seguidos marcados um com o outro) num passo só.
function montarPassos(exs) {
  const passos = [], liga = (a, b) => a && b && (a.biset_com === b.ordem || b.biset_com === a.ordem);
  for (let i = 0; i < exs.length; i++) { const g = [i]; while (liga(exs[g[g.length - 1]], exs[g[g.length - 1] + 1]) || (g.length > 1 && liga(exs[g[0]], exs[g[g.length - 1] + 1]))) g.push(g[g.length - 1] + 1); passos.push(g); i = g[g.length - 1]; }
  return passos;
}
let iniciando = false;
// Abre o treino na hora com o que está no celular; o banco é avisado em segundo plano (4G ruim não trava nem duplica).
async function iniciarSessao({ titulo, treino_id = null, programa_treino_id = null, exercicios, duracao_min, express = false }) { if (emDesafio() && desafioTravado()) { go('desafio'); return; } 
  if (iniciando) return; iniciando = true;
  try {
    const velha = S.sessao;
    if (velha && seriesFeitas(velha)) {
      const x = nomeCurto(velha.titulo);
      if (velha.titulo === titulo) { // "Recomeçar do zero" o mesmo treino: só zera (não grava um treino pela metade e outro igual no mesmo dia)
        const o = await escolher(t('Recomeçar do zero?'), tp(seriesFeitas(velha), 'A {n} série que você marcou no {x} vai ser apagada.', 'As {n} séries que você marcou no {x} vão ser apagadas.', { x }), [t('Voltar pra ele'), t('Apagar e recomeçar')]);
        if (o === 0) return go('sessao'); if (o !== 1) return; db.desfazerCargas(velha.chave);
      } else {
      // Fez pouco (menos de 30% das séries): o botão em destaque é voltar pra ele (um toque sem querer não registra treino quase vazio)
      const feitas = seriesFeitas(velha), total = Object.values(velha.sets).flat().length, pouco = feitas < total * 0.3;
      const reg = t('Registrar ({a} de {b} séries) e começar este', { a: feitas, b: total }), ops = pouco ? [t('Voltar pra ele'), reg, t('Descartar e começar este')] : [reg, t('Voltar pra ele'), t('Descartar e começar este')];
      let o = await escolher(t('{x} pela metade', { x }), tp(feitas, 'Você marcou {n} série no {x}. O que faço com ele?', 'Você marcou {n} séries no {x}. O que faço com ele?', { x }), ops);
      if (pouco && o >= 0 && o < 2) o = 1 - o;
      if (o < 0) return; // voltar do celular: não faz nada (o botão volta ao normal)
      if (o === 1) return go('sessao');
      if (o === 0) { sairDaSessao(); enviarSessao(velha, {}).then(ok => toast(ok ? t('{x} registrado ✓', { x }) : t('{x} guardado no celular. Envio quando o sinal voltar.', { x }))); } else db.desfazerCargas(velha.chave);
      }
    }
    pararDescanso();
    const cargas = db.LS.get('cargas', {});
    const exs = comReconhecimento(structuredClone(exercicios).sort((a, b) => a.ordem - b.ordem)).map(e => ({ ...e, original: e.nome, ultima: cargaPorNome(cargas, e.nome) }));
    const chave = 'local-' + Date.now();
    S.sessao = { id: chave, chave, local: true, dono: S.perfil.id, titulo, treino_id, programa_treino_id, express, exs, passos: montarPassos(exs), p: 0, feito: {}, sets: {}, inicio: Date.now() };
    { const ult = (S.sessoes || []).filter(x => x.titulo === titulo && x.resposta_igor && Date.now() - new Date(x.finalizada_em) < 45 * 86400000).sort((a, b) => String(b.finalizada_em).localeCompare(String(a.finalizada_em)))[0]; if (ult) S.sessao.recadoIgor = String(ult.resposta_igor).split(/\n\n/).pop().slice(0, 280); } // o ajuste do Igor aparece no treino em que ele vale
    exs.forEach((e, i) => { S.sessao.sets[i] = Array.from({ length: e.series || 1 }, () => ({ kg: '', reps: '', done: false })); });
    salvaSessao(); go('sessao'); setTimeout(ativarPush, 60000);
    db.iniciarSessao(S.perfil.id, { treino_id, programa_treino_id, titulo, total: exs.length }).then(sess => { const s = S.sessao; if (sess?.id && s?.chave === chave && !s.enviada) { s.id = sess.id; s.local = false; salvaSessao(); } }).catch(() => {});
    exs.forEach((e, i) => { if (piramide(e.reps)) rapido(db.ultimasSeries(S.perfil.id, e.nome), null, 8000).then(ps => { const s = S.sessao; if (ps && s?.chave === chave && s.exs[i].nome === e.nome) { s.exs[i].porSerie = ps; salvaSessao(); if (rotaAtual === 'sessao' && !document.activeElement?.matches('input')) routes.sessao(); } }); });
    Promise.all(exs.map(e => tempo(e.reps) ? null : rapido(db.ultimaCarga(S.perfil.id, e.nome), null, 8000))).then(us => {
      const s = S.sessao; if (s?.chave !== chave) return;
      let mudou = false; us.forEach((u, i) => { u = ultimaValida(u, exs[i].reps); if (u && s.exs[i].nome === exs[i].nome && JSON.stringify(u) !== JSON.stringify(s.exs[i].ultima)) { s.exs[i].ultima = u; mudou = true; } });
      if (mudou) { salvaSessao(); if (rotaAtual === 'sessao' && !document.activeElement?.matches('input')) routes.sessao(); }
    });
  } finally { iniciando = false; }
}
let clockIv, wake, ultToque = 0, ultMarca = { em: 0, i: -1 }; const INATIVO = 10 * 60000;
// Bi-set: exercício da última série marcada no passo (o "‹ Corrigir" abre nele, não sempre no A1)
const ultimoMarcado = (s, g) => g.reduce((a, x) => Math.max(0, ...s.sets[x].map(z => z.feitaEm || 0)) > Math.max(0, ...s.sets[a].map(z => z.feitaEm || 0)) ? x : a, g[0]);
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { ultToque = Date.now(); }, { capture: true, passive: true }));
const keepAwake = () => (NATIVO && window.Capacitor?.Plugins?.KeepAwake) || null; // app das lojas: o wakeLock do navegador não existe dentro do app
async function manterTelaAcesa() { const K = keepAwake(); if (K) { if (!wake) { try { await K.keepAwake(); wake = { release: () => K.allowSleep().catch(() => {}) }; } catch {} } return; } try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch {} }
function soltarTela() { try { wake?.release(); } catch {} wake = null; }
// Criança chamou e o app ficou de lado: o tempo escondido não conta no treino (tolera 2 min, o tempo de uma série
// com o celular no bolso; com descanso ou cronômetro rodando, tolera até o fim dele + 3 min).
const FORA_MAX = 5 * 60000, FORA_TOL = 2 * 60000;
// Cardio/prancha rodando com a tela apagada é treino: esse tempo conta (só desconta o que passou do fim dele).
function descontaFora(s) {
  const desde = s.ocultoEm, tf = s.trabFim; s.ocultoEm = null; s.trabFim = null; if (!desde || s.pausadoEm || s.fimEm) return 0;
  const gap = Date.now() - desde, util = Math.max(FORA_TOL, tf ? Math.min(Date.now(), tf) - desde : 0), fora = gap - util; if (fora < 30000) return 0;
  s.inicio += fora; salvaSessao(); return fora;
}
document.addEventListener('visibilitychange', () => {
  const s = S.sessao; if (!s || !(rotaAtual === 'sessao' || (rotaAtual === 'assistente' && duvidaNoTreino))) return; // "? Dúvida" no meio do treino também conta como treino aberto
  // Celular no bolso no descanso também é treino: conta até o fim do descanso + 2 min (o tempo da série; 3 min contava quase tudo de 5 min fora)
  if (document.visibilityState === 'hidden') { if (!s.ocultoEm) s.ocultoEm = Date.now(); s.trabFim = trabalhoFim() || (s.descansoAte ? s.descansoAte + 2 * 60000 : null); salvaSessao(); return; }
  manterTelaAcesa(); ultToque = Date.now(); // voltou pro app: o tempo fora já foi descontado, não vira "10 min parado"
  const desde = s.ocultoEm, gap = descontaFora(s);
  if (desde && Date.now() - desde >= INATIVO && rotaAtual === 'sessao' && !s.pausadoEm && !trabalhoFim()) { // 10 min ou mais fora (criança, banho): músculo esfriou, ela decide
    if (descansoAtivo()) { pararDescanso(); s.descansoAte = null; } s.pausadoEm = Date.now(); salvaSessao(); clearInterval(clockIv); soltarTela(); fecharToast(true); { const c = $('#clock'); if (c) c.textContent = fmtMin(Math.max(0, Math.floor((s.pausadoEm - s.inicio) / 1000))); }
    return veuPausa(t('Você ficou {n} min fora (esse tempo não conta). Se for continuar, faz uma série leve antes pra aquecer de novo.', { n: Math.round((Date.now() - desde) / 60000) }));
  }
  if (desde && Date.now() - desde >= INATIVO && rotaAtual === 'sessao' && trabalhoFim()) s.aquecer = Date.now() - desde; // cronômetro de exercício rodando e ela ficou 10+ min fora: depois do "Fez tudo?" lembra de aquecer (19/12)
  if (gap >= 60000) { toast(t('Ficou {t} fora: tirei {m} parados do tempo do treino.', { t: durHM(Math.max(gap, Date.now() - desde)), m: durHM(gap) }), false, { fixo: true }); const c = $('#clock'); if (c) c.textContent = fmtMin(Math.floor((Date.now() - s.inicio) / 1000)); }
});
// "? Dúvida" largada no meio do treino (criança chamou): 10 min sem toque = pausa o treino e solta a tela, igual na sessão
setInterval(() => { const s = S.sessao; if (!duvidaNoTreino || rotaAtual !== 'assistente' || !s || s.pausadoEm || document.hidden || descansoAtivo() || trabalhoFim() || Date.now() - ultToque <= INATIVO) return; s.pausadoEm = Math.max(ultToque + FORA_TOL, s.inicio); salvaSessao(); soltarTela(); toast(t('Pausei seu treino: ficou 10 min parado. O tempo parado não conta, e tá tudo salvo.'), false, { fixo: true }); }, 5000);
// Treino aberto em duas abas (app instalado + Safari): a mais recente vale nas duas, nenhuma apaga série da outra.
window.addEventListener('storage', ev => {
  if (ev.key !== 'sessao' && ev.key !== 'demo:sessao') return;
  let nova = null; try { nova = ev.newValue ? JSON.parse(ev.newValue) : null; } catch { return; }
  if (!nova) { if (S.sessao) { clearInterval(clockIv); pararDescanso(); S.sessao = null; if (['sessao', 'fim'].includes(rotaAtual)) go('home'); } return; }
  S.sessao = nova; if (rotaAtual === 'sessao' && !document.activeElement?.matches('input')) routes.sessao();
});
// Exercício conta como feito se tiver pelo menos 1 série marcada.
const feitosCount = s => s.exs.filter((e, i) => s.sets[i]?.some(x => x.done)).length;
// Pra mostrar o progresso: exercício completo = todas as séries feitas ou concluído na chave (1 série não é "exercício feito")
// Cardio longo (3 min ou mais) parado no meio: os minutos ficam registrados, mas só conta como feito com 80% do tempo
const cardioCurto = (e, x) => { const tt = tempo(e?.reps); if (!x?.seg || !tt || tt < 180) return false; return x.seg < 0.8 * (porLado(e.reps) ? tt * 2 : tt); };
const completo = (s, i) => !!s.feito[i] || (s.sets[i]?.length && s.sets[i].every(x => x.done && !(s.exs.length > 1 && cardioCurto(s.exs[i], x)))); // sessão só de cardio: finalizar registra os minutos (decisão de 25/10)
const completosCount = s => s.exs.filter((e, i) => completo(s, i)).length;
const opcional = e => /opcional/i.test(e?.nome || '');
// "1 de 7 + opcional": o opcional não entra no total (igual no topo do treino, no pop-up e no feedback)
const obrigatorios = s => s.exs.map((e, i) => i).filter(i => !opcional(s.exs[i]) && s.exs[i].aq !== true); // reconhecimento (aquecimento) não conta: pular não deixa o treino incompleto
// Opcional feito (pelo menos 1 série): "+ opcional ✓"; não feito: "· 1 opcional" (não parece que ela fez o HIIT)
const opcFeito = s => s.exs.some((e, i) => opcional(e) && s.sets[i]?.some(x => x.done && !cardioCurto(e, x))); // 12/12 (Renata): 30 s de HIIT não vira "opcional ✓"
const opcMeio = s => !opcFeito(s) && s.exs.some((e, i) => opcional(e) && s.sets[i]?.some(x => x.done)); // começou o opcional e parou no meio (ex.: HIIT de 30 s)
const opcTxt = s => { const n = s.exs.filter(opcional).length; return !n ? '' : opcFeito(s) ? ' + ' + t('opcional ✓') : opcMeio(s) ? ' + ' + t('opcional pela metade') : ' · ' + tp(n, '{n} opcional', '{n} opcionais'); };
const contaObr = s => { const obr = obrigatorios(s); return { a: obr.filter(i => completo(s, i)).length, b: obr.length }; };
const totalTxt = s => t('{a} de {b} exercícios feitos', contaObr(s)) + opcTxt(s);
// Ordem das séries no passo: no bi-set alterna A1, A2, A1, A2...
function filaDoPasso(s, passo) {
  const max = Math.max(...passo.map(i => s.sets[i].length)), fila = [];
  for (let k = 0; k < max; k++) passo.forEach(i => { if (k < s.sets[i].length) fila.push([i, k]); });
  return fila;
}
// Descanso guardado na sessão: recarregou/voltou no meio, o tempo continua de onde estava.
async function descanso(seg, txt) {
  const s = S.sessao; if (!s) return;
  s.descansoAte = Date.now() + seg * 1000; s.descansoTxt = txt; s.dicaOk = true; salvaSessao(); // já usou o ⏱: a dica não volta depois de recarregar
  s.descansoMini = false; const r = await restTimer(seg, txt, 'Descanso', { aoMudar: fim => { if (S.sessao === s) { s.descansoAte = fim; salvaSessao(); } }, aoMinimizar: m => { if (S.sessao === s) { s.descansoMini = m; salvaSessao(); } }, pausarTreino: () => { if (S.sessao === s && rotaAtual === 'sessao') $('#sair')?.click(); } });
  if (S.sessao === s && !descansoAtivo() && !s.pausadoEm) { s.descansoAte = null; salvaSessao(); }
  return r;
}
// Nº da série no treino completo (no Express a 2ª série da pirâmide 12/8 é a 3ª do completo)
const serieN = (e, k) => (e.serieIdx?.[k] ?? k) + 1;
function marcarFeita(s, i, k) { const st = s.sets[i][k], e = s.exs[i];
  if (!tempo(e.reps)) { if (!semCarga(e) && st.kg === '') { const sug = sugKg(s, i, k); if (sug != null) st.kg = dec(sug); } if (st.reps === '') { const r = repsAlvo(e.reps, k); if (r) st.reps = String(r); } completaDrops(e, st, s.sets[i].slice(0, k).reverse().find(x => x.done && x.drops?.length)); } /* o que aparece é o que fica salvo */ st.done = true; st.feitaEm = Date.now(); st.nome = e.nome; st.eid = e.nome === e.original ? (e.id || null) : null; }
// Enter/"próximo" do teclado: segue a ordem em que ela faz (no bi-set A1 s1 → A2 s1 → A1 s2; quedas do drop logo depois da série)
function proxCampo(ev) { if (ev.key !== 'Enter') return; ev.preventDefault(); const inp = ev.currentTarget || ev.target, todos = $$('.set input, .dl input').map((x, d) => ({ x, d, k: +(x.closest('[data-k]')?.dataset.k ?? 0) })).sort((a, b) => a.k - b.k || a.d - b.d).map(o => o.x), j = todos.indexOf(inp);
  // Bi-set vai e volta (um exercício por vez na tela): acabou a série do A1 → vai pro A2 na mesma série; do A2 → volta pro A1 na seguinte
  const s = S.sessao, el = inp.closest('[data-i][data-k]'), i = +el?.dataset.i, k = +el?.dataset.k, passo = s?.passos[s.p] || [], nk = todos[j + 1] ? +(todos[j + 1].closest('[data-k]')?.dataset.k ?? 0) : -1;
  if (s && passo.length > 1 && el && passo.includes(i) && nk !== k) { const n = passo.indexOf(i), alvo = n < passo.length - 1 ? [passo[n + 1], k] : [passo[0], k + 1];
    if (s.sets[alvo[0]]?.[alvo[1]]) { s.biVer = alvo[0]; salvaSessao(); routes.sessao(); const x = $(`.set[data-i="${alvo[0]}"][data-k="${alvo[1]}"] input`); if (x) { x.focus(); x.scrollIntoView({ block: 'center' }); } return; } }
  if (todos[j + 1]) todos[j + 1].focus(); else inp.blur(); }
// Quanto o − / + muda: halter e peso pequeno de 1 em 1, leg press e hack de 5 em 5, o resto de 2,5
const passoKg = e => { const n = semAc(e.nome), u = +e.ultima?.kg || 0; return /leg press|leg 45|hack/.test(n) ? 5 : /halter|kettle|goblet|caneleira/.test(n) || (u && u < 10) ? 1 : 2.5; };
routes.sessao = () => {
  const s = S.sessao; if (!s) return go('home');
  const voltouDaPausa = !!s.pausadoEm || s.descansoMini; if (s.pausadoEm) fecharToast(true); // "Pausei seu treino" some no Continuar // recarregou com o descanso em tela cheia: volta em tela cheia; minimizado ou voltando da pausa: minimizado
  if (s.pausadoEm) { const fora = Date.now() - s.pausadoEm; if (fora >= 60000) { s.nPausas = (s.nPausas || 0) + 1; s.pausaMax = Math.max(s.pausaMax || 0, fora); } s.inicio += fora; s.pausadoEm = null; const descansou = s.descansoResta && fora >= 3 * 60000, minha = s.pausaMinha; s.pausaMinha = false; if (s.descansoResta && !descansou) s.descansoAte = Date.now() + s.descansoResta; /* pausou no meio do descanso: volta com o que faltava; pausa de 3 min ou mais já foi descanso (não apita 1 min depois) */ if (fora >= 10 * 60000) setTimeout(() => { if (rotaAtual === 'sessao' && !avisoAtual()) toast(t('Pausa de {t} (não contei no relógio do treino). Músculo esfriou: faz uma série leve antes pra aquecer de novo.', { t: fora >= 3600000 ? (Math.floor(fora / 3600000) + ' h' + (Math.round(fora % 3600000 / 60000) ? ' ' + Math.round(fora % 3600000 / 60000) + ' min' : '')) : Math.round(fora / 60000) + ' min' }), false, { fixo: true }); }, 600); /* 05/12: pausa longa lembra de aquecer e mostra horas */ else if (fora >= 60000) setTimeout(() => { if (rotaAtual === 'sessao' && !avisoAtual()) toast(descansou ? t('Pausa de {n} min: o descanso já deu, bora a próxima série. Não contei no relógio do treino.', { n: Math.round(fora / 60000) }) : minha ? t('Pausa de {n} min: não contei no relógio do treino.', { n: Math.round(fora / 60000) }) : t('Você ficou {n} min fora: não contei no relógio do treino.', { n: Math.round(fora / 60000) })); }, 600); } // pausa não conta no tempo (um aviso só)

  else if (s.fimEm) s.inicio += Date.now() - s.fimEm; // voltou do feedback: o tempo parado lá não conta
  delete s.descansoResta; s.fimEm = null; if (!document.hidden) s.ocultoEm = null; if (s.inicio > Date.now()) s.inicio = Date.now(); // relógio nunca negativo // redesenhou com o app escondido (cronômetro acabou no bolso): a marca de "fora" fica
  if (!s.passos[s.p]) { s.p = s.passos.length - 1; s.passos[s.p].forEach(i => delete s.feito[i]); } // voltou do fim pro último exercício
  salvaSessao();
  const passo = s.passos[s.p];
  const bi = passo.length > 1, fila = filaDoPasso(s, passo);
  const prox = fila.find(([i, k]) => !s.sets[i][k].done);
  // Bi-set "vai e volta" (Igor escolheu a opção 2 em 04/11): um exercício por vez na tela; ao marcar o A1 a tela vai sozinha pro A2,
  // depois do A2 vem o descanso e volta pro A1. As abas em cima deixam espiar o outro.
  const vez = prox ? prox[0] : passo[0], ver = bi && passo.includes(s.biVer) ? s.biVer : vez, desliza = bi && s.biUlt != null && s.biUlt !== ver && s.biP === s.p; if (bi) { s.biUlt = ver; s.biP = s.p; }
  manterTelaAcesa();
  const bloco = (i, n) => {
    const e = s.exs[i], sets = s.sets[i], t = tempo(e.reps), lado = porLado(e.reps), sc = semCarga(e), pir = piramide(e.reps), ex = explicaReps(e.reps);
    const ultimoDoPar = !bi || n === passo.length - 1;
    const botao = (k) => {
      const st = sets[k];
      if (t) return `<button class="rest tm" data-i="${i}" data-k="${k}">${st.done ? '✓ ' + (st.seg ? fmtMin(st.seg) : T('feito')) : s.trab?.i === i && s.trab?.k === k ? '⏱ ' + T('abrir') : lado && !document.documentElement.classList.contains('letra-gg') ? `▶ ${T('{t} cada lado', { t: durTxt(t) })}` : `▶ ${fmtMin(t)}` /* letra Maior: "cada lado" já está escrito na linha; o botão cortava (05/12) */}</button>`;
      const falta = bi && !st.done ? [...passo.slice(n + 1), ...passo.slice(0, n)].find(x => s.sets[x][k] && !s.sets[x][k].done) : undefined; // o par dessa série que ainda falta
      if (falta != null) return `<button class="rest" data-i="${i}" data-k="${k}" aria-label="${T('Série feita, vai pro A{n}', { n: passo.indexOf(falta) + 1 })}">✓→A${passo.indexOf(falta) + 1}</button>`;
      if (bi && !ultimoDoPar && st.done) return `<button class="rest" data-i="${i}" data-k="${k}">✓</button>`;
      return `<button class="rest" data-i="${i}" data-k="${k}" aria-label="${T('Série feita, iniciar descanso')}">${st.done ? '✓' : e.descanso_s ? `<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>${e.descanso_s}s` : '✓'}</button>`;
    };
    // Ver execução, Dúvida e "Senti dor" numa linha só, sempre à vista; no bi-set ficam logo abaixo das séries de cada exercício (as séries continuam na 1ª tela)
    const aq = e.aq === true, nomeBase = aq ? e.nome.replace(/\s*·\s*reconhecimento$/i, '') : e.nome, ultBase = aq ? (s.exs.find(x => x.nome === nomeBase && x.aq !== true)?.ultima || cargaPorNome(db.LS.get('cargas', {}), nomeBase)) : e.ultima; // reconhecimento: o histórico é o do exercício de verdade
    const btDuvida = `<button class="btn ghost sm" style="width:auto" data-duvida="${esc(e.nome)}"><span aria-hidden="true">?</span>${T('Tirar dúvida')}</button>`; // 31/12: Execução, Senti dor e Ocupado ficam à vista; a dúvida mora em "Dica e opções" (e dentro da Execução)
    const comMais = true || e.dica || e.alternativa || e.nome !== e.original || bi || (!t && (s.programa_treino_id || /casa|ambos/.test(S.perfil?.local_treino || '')) && (!sc || semPesoMarcado(e.nome)));
    // Aparelho ocupado só quando tem pra onde trocar (mobilidade, dead bug, HIIT e peso do corpo não têm aparelho)
    const ocupa = !t && !sc && !aq && !ehHiit(e) && !sets.every(x => x.done); // sempre com "Outro exercício" (o Igor pode ter pedido uma troca que não está na lista)
    const rapidos = `<div class="rapidos tresb"><button class="btn ghost sm" data-vid="${esc(e.nome)}" data-url="${esc(e.video_url || '')}" data-dica="${esc(e.dica || '')}"><span aria-hidden="true">▶</span>${T('Execução')}</button><button class="btn ghost sm" data-dor="${i}">${(s.dor || []).includes(e.nome) ? '<span aria-hidden="true">✓</span>' + T('Dor anotada') : '<span aria-hidden="true">⚠</span>' + T('Senti dor')}</button>${ocupa ? `<button class="btn ghost sm" data-ocup="${i}" aria-label="${T('Aparelho ocupado? Trocar')}"><span aria-hidden="true">🚧</span>${T('Ocupado?')}</button>` : ''}</div>`; // "Aparelho ocupado" à vista (05/12: escondido no ⋯ ela não achava)
    const drop = temDrop(e), prDrop = drop ? dropsPresc(e) : [];
    if (prDrop.length) sets.forEach(st => { if (!st.done && !st.drops) st.drops = prDrop.map(() => ({ kg: '', reps: '' })); }); // quedas prescritas já aparecem (com as reps do Igor de exemplo)
    const phKg = k => pir ? (v => v != null && v !== '' && !isNaN(v) ? dec(v) : 'kg')(sugKg(s, i, k)) : (e.ultima?.kg != null ? dec(e.ultima.kg) : 'kg'); // pirâmide: a carga daquela série da última vez
    return `<div class="bloco" data-i="${i}">
      ${bi ? `${aq ? `<span class="tag">${T('Reconhecimento')}</span>` : ''}<h1 class="bi-nome">${esc(tc(nomeBase))}</h1>` /* bi-set (crítico 06/12): o nome já está na aba A1/A2; aqui fica pequeno e as séries 1 e 2 aparecem sem rolar */ : `<div class="row between" style="align-items:flex-start;gap:8px"><div style="min-width:0">${aq ? `<span class="tag">${T('Reconhecimento')}</span>` : ''}<h1 style="font-size:2rem">${esc(tc(nomeBase))}</h1></div></div>`}
      <p class="muted">${e.series > 1 ? (e.circuito ? T('{n} voltas ×', { n: e.series }) : T('{n} séries ×', { n: e.series })) + ' ' : ''}${esc(tc(e.reps))}${!bi && e.descanso_s ? ' · ' + T('descanso {n}s', { n: e.descanso_s }) : ''}${bi && ex ? ` · <span class="small">${esc(ex)}</span>` : ''}</p>
      ${ex && !bi ? `<p class="muted small">${esc(ex)}</p>` : ''}
      ${!e.alternativa && e.nome !== e.original ? `<div class="trocado-hoje"><span class="small">⇄ ${T('Trocado só hoje')}</span><button class="btn ghost sm swap" style="width:auto" data-i="${i}">↺ ${T('Voltar pro {x}', { x: esc(tc(e.original)) })}</button></div>` : ''}
      ${tecnicaDe(e) ? `<p class="tecnica">💡 ${esc(tc(tecnicaDe(e)))}</p>${glossario(tecnicaDe(e))}` : ''}
      ${t && lado ? `<p class="muted small">${T('Eu apito na metade pra você trocar de lado.')}</p>` : ''}
      ${ehHiit(e) ? `<p class="small hiit-explica">${T(/casa/.test(S.perfil?.local_treino || '') ? HIIT_CASA : HIIT_TXT)}</p>` : ''}${t && intervalosDe(e) ? `<p class="small" style="font-weight:600">${T('{f}s forte / {l}s leve · eu apito a cada troca.', { f: intervalosDe(e)[0], l: intervalosDe(e)[1] })}${opcional(e) || ehHiit(e) ? ' ' + T('Dá pra parar antes: conta o tempo que você fez.') : ''}</p>` : ''}
      ${aq ? `<p class="muted small">${T('Série leve pra sentir o peso. Não conta como série válida.')}</p>` : ''}
      ${t ? '' : `<div class="set ${sc ? 'sc' : ''}"><span class="h" title="${T('Série')}">${T('Nº')}</span>${sc ? '' : '<span class="h">kg</span>'}<span class="h">${lado ? T('reps/lado') : distancia(e.reps) ? T('distância') : T('reps')}</span><span class="h c" aria-label="${T('feito')}">${T('feito')}</span></div>`}
      ${sets.map((st, k) => t
        ? `<div class="set tset ${st.done ? 'done' : ''}" data-i="${i}" data-k="${k}"><span>${k + 1}</span><span class="muted">${esc(tc(e.reps))}</span>${botao(k)}</div>`
        : `<div class="set ${sc ? 'sc' : ''} ${st.done ? 'done' : ''}" data-i="${i}" data-k="${k}"><span>${k + 1}</span>${sc ? '' : `<input inputmode="decimal" enterkeyhint="next" value="${esc(st.kg)}" data-f="kg" placeholder="${phKg(k)}" aria-label="${T('kg da série {n}', { n: k + 1 })}">`}${distancia(e.reps) ? `<span class="muted dist">${esc(tc(e.reps))}</span>` : `<input inputmode="numeric" enterkeyhint="next" value="${esc(st.reps)}" data-f="reps" placeholder="${repsSug(e, k) || T('reps')}" aria-label="${T('reps da série {n}', { n: k + 1 })}">`}${botao(k)}</div>${!sc && !st.done && !bi /* no bi-set a 2ª série precisa caber na tela */ && prox && prox[0] === i && prox[1] === k ? (q => `<div class="passo-kg" data-i="${i}" data-k="${k}"><button class="btn ghost sm" data-pkg="-${q}" aria-label="${T('Tirar {n} kg', { n: dec(q) })}">− ${dec(q)} kg</button><button class="btn ghost sm" data-pkg="${q}" aria-label="${T('Pôr mais {n} kg', { n: dec(q) })}">+ ${dec(q)} kg</button></div>`)(passoKg(e)) : ''}${!sc && !st.done && !drop && (st.kg !== '' || pir) && ultSerie(e, k) ? `<p class="ult-serie">${T('última vez: {x}', { x: ultSerie(e, k) })}</p>` : ''}${drop ? (k === 0 && !e.ultima?.drops?.length /* 12/12 (Carla): veterana do drop não lê a explicação pela 4ª vez */ ? `<p class="muted small dl-exp">↳ ${prDrop.length ? T('Drop: acabou as {r}, tira uns 20-30% do peso e já faz mais {q}, sem descansar. Anota o kg de cada queda e toca no ⏱ só no fim.', { r: repsAlvo(e.reps, 0) || '', q: prDrop.join(' + ') }) : T('Drop: acabou as reps, tira uns 20-30% do peso e já emenda mais algumas, sem descansar. Anota o kg de cada queda e toca no ⏱ só no fim.')}</p>` : '') + (st.drops || []).map((d, j) => `<div class="dl" data-i="${i}" data-k="${k}" data-d="${j}"><button class="back dx" data-dx aria-label="${T('Tirar esse drop')}">🗑</button><input inputmode="decimal" enterkeyhint="next" value="${esc(d.kg)}" data-df="kg" placeholder="${e.ultima?.drops?.[j]?.kg != null && (!numero(st.kg) || +numero(st.kg) === +e.ultima.kg) ? dec(e.ultima.drops[j].kg) : numero(st.kg) ? dec(quedaSug(numero(st.kg), j)) : 'kg'}" aria-label="${T('kg do drop {d} da série {n}', { d: j + 1, n: k + 1 })}"><input inputmode="numeric" enterkeyhint="next" value="${esc(d.reps)}" data-df="reps" placeholder="${prDrop[j] ?? prDrop[prDrop.length - 1] ?? T('reps')}" aria-label="${T('reps do drop {d} da série {n}', { d: j + 1, n: k + 1 })}"><span class="dl-s" aria-hidden="true">↳ ${T('queda {d}', { d: j + 1 })}</span></div>`).join('') + `<div class="dl-add"><button class="back small" data-dadd="${i}" data-k="${k}">+ ${T('queda (drop)')}</button></div>` : ''}`).join('')}
      ${(() => { const o = sets.map((st, k) => [st, k]).filter(([st]) => st.done && st.nome && st.nome !== e.nome); return o.length ? `<p class="muted small">${tp(o.length, 'Série {s} feita no {x}', 'Séries {s} feitas no {x}', { s: o.map(([, k]) => k + 1).join(', '), x: esc(o[0][0].nome) })}</p>` : ''; })()}
      ${rapidos}
      ${comMais ? `<details class="mais" ${s.p === 0 && !seriesFeitas(s) && !bi ? 'open' : ''}><summary>${T('Dica e opções')} ▾</summary>` : '<div>'}
      ${e.dica ? `<p class="dica">${esc(tc(e.dica))}</p>` : ''}
      <div class="row" style="margin:8px 0;gap:8px;flex-wrap:wrap">${btDuvida}${e.alternativa ? `<button class="btn ghost sm swap" style="width:auto" data-i="${i}">⇄ ${T('Trocar por {x}', { x: esc(tc(e.alternativa)) })}</button>` : ''}${!t && (s.programa_treino_id || /casa|ambos/.test(S.perfil?.local_treino || '')) && (!sc || semPesoMarcado(e.nome)) ? `<button class="btn ghost sm" style="width:auto" data-sempeso="${i}">${sc ? T('Usar peso') : T('Sem peso (peso do corpo)')}</button>` : ''}</div>
      ${comMais ? '</details>' : '</div>'}
      ${t || sc ? '' : (n => n ? `<p class="small notaEx" style="color:var(--fg)">📝 ${esc(n)}</p>` : '')(notaDe(e.nome))}
      ${t ? '' : `<details class="mais opc" data-opc="${i}"><summary>⋯ ${T('Séries e regulagem')}</summary><div class="opc-box">${t ? '' : `<div class="row" style="gap:4px;flex-wrap:wrap">${sc ? '' : `<button class="back small" data-nota="${i}" style="min-height:44px;padding:0 10px;color:var(--fg);margin-right:auto">📝 ${notaDe(e.nome) ? T('editar nota') : T('anotar regulagem')}</button>`}<button class="back small" data-mais="${i}" style="min-height:44px;padding:0 10px;color:var(--fg)">+ ${T('série')}</button>${sets.length > 1 && !sets[sets.length - 1].done ? `<button class="back small" data-menos="${i}" style="min-height:44px;padding:0 10px;color:var(--fg)">− ${T('série')}</button>` : ''}</div>`}</div></details>`}
      ${!sc && s.kgPerg?.[e.nome]?.k != null && !sets.some(x => x.kg !== '') ? `<div class="pergKg"><b>${T('Anotar o peso?')}</b><p class="muted small">${T('Você marcou a série sem o kg. Anotando, eu te mostro a evolução e aviso quando dá pra subir.')}</p><div class="row" style="gap:8px"><button class="btn sm" data-kganota="${i}" style="flex:1">${T('Anotar agora')}</button><button class="btn ghost sm" data-kgsem="${i}" style="flex:1">${T('Não uso peso')}</button></div></div>` : ''}
      ${!t && !sc && !s.programa_treino_id && ultBase?.kg == null && !(pir && e.porSerie) && !sets.some(x => x.done) ? `<p class="muted small">${T('1ª vez nesse? Escolhe um peso que dá pra fazer todas as reps com folga e anota.')} ${/anilha|leg press|leg 45|smith|hack/i.test(e.nome) && !/goblet|halter|kettle/i.test(e.nome) ? T('Anilhas: anota a soma das anilhas (sem contar a barra ou o aparelho).') : /halter|dumbbell|goblet|kettle/i.test(e.nome) ? T('Halter: anota o peso de um.') : /m[aá]quina|cadeira|mesa|leg|polia|cabo|puxada|graviton|panturrilha|abdu|adu|crucifixo|voador/i.test(e.nome) ? T('Máquina: anota o número da placa.') : ''}</p>` : ''}
      ${!t && !sc && e.ultima?.kg == null && /halter/i.test(e.nome) ? `<p class="muted small mt">🏋️ ${T('Com halter: anota o peso de um halter só (dois de 6 kg = 6).')}</p>` : '' /* 19/12 (Júlia) */}
      ${!t && !sc && e.ultima?.kg != null ? `<div class="row between mt" style="gap:8px"><p class="muted small" style="flex:1">${pir ? T('Última vez (a mais pesada que fechou as reps):') : T('Última vez:')} <b style="color:var(--fg)">${e.ultima.drops?.length ? fmtDrops(e.ultima.kg, e.ultima.reps, e.ultima.drops) : `${dec(e.ultima.kg)} kg × ${e.ultima.reps ?? '–'}`}</b>.${pir ? ((u => u.length >= 2 && u.every(z => repsNum(z.reps) != null && repsAlvo(e.reps, (z.n || 1) - 1) && repsNum(z.reps) >= repsAlvo(e.reps, (z.n || 1) - 1)) ? ' ' + T('Fez todas as reps: tenta subir um pouco em cada série. Digita o peso novo (o número cinza é o da última vez).') : '')(e.ultima.sets || [])) /* pirâmide também avisa quando é hora de subir (Carla 05/12) */ : ' ' + (topoMeta(e.reps) && repsNum(e.ultima.reps) != null ? (rU => rU.every(r => r != null && r >= topoMeta(e.reps)) ? T('Fez as {n}: tenta subir um pouco.', { n: topoMeta(e.reps) }) : rU.length > 1 && rU.some(r => r != null && r >= topoMeta(e.reps)) ? T('Fez {x}: mantém o peso e busca as {n} em todas.', { x: rU.map(r => r ?? '–').join('/'), n: topoMeta(e.reps) }) : T('Mantém o peso e busca as {n}.', { n: topoMeta(e.reps) }))((e.ultima.sets?.length ? e.ultima.sets.filter(z => +z.kg === +e.ultima.kg) : [e.ultima]).map(z => repsNum(z.reps))) : T('Fácil? Sobe a carga.'))}</p><button class="btn ghost sm hist" data-i="${i}">${T('histórico')}</button></div>` : ''}
    </div>`;
  };
  const hint = passo.length > 3 ? t('Circuito: faz um exercício atrás do outro, do <b>A1</b> ao <b>A{n}</b>. Descansa só no fim da volta.', { n: passo.length }) : t(passo.length > 2 ? 'Tri-set: faz uma série do <b>A1</b>, emenda no <b>A2</b> e no <b>A3</b>. Descansa só depois do A3.' : bi ? 'Bi-set: uma série do <b>A1</b>, emenda no <b>A2</b> e só depois descansa.'
    : tempo(s.exs[passo[0]].reps) ? 'Exercício de tempo: toca no <b>▶</b> que eu conto pra você.'
    : temDrop(s.exs[passo[0]]) ? '<b>Drop: toca no ⏱ só depois da última queda</b>: aí começa o descanso.'
    : s.exs[passo[0]].descanso_s ? 'Terminou a série? <b>Toca no ⏱ da linha</b>: marca a série como feita e já começa o descanso.' : 'Terminou a série? <b>Toca no ✓</b> pra marcar.');
  // A dica some só depois que ela usou ESSE tipo de botão sozinho (o ✓ do bi-set não ensina o ⏱ do Leg Press)
  const tipoB = x => tempo(x.reps) ? 'tm' : x.descanso_s ? 'rest' : 'ok', usouTipo = passo.length === 1 && s.passos.some(pp => pp.length === 1 && tipoB(s.exs[pp[0]]) === tipoB(s.exs[passo[0]]) && s.sets[pp[0]]?.some(z => z.done));
  // Explicação do bi-set/circuito: só nos 2 primeiros que ela vê (depois ela já sabe); fica enquanto estiver nesse exercício
  // Depois de 2 treinos usando aquele tipo de botão, a dica some de vez (fica um "?" pequeno pra rever)
  const dOk = db.LS.get('dicasOk', {}), tipoAqui = bi ? 'bi' : tipoB(s.exs[passo[0]]);
  if (usouTipo && !(s.dicaMarc || []).includes(tipoAqui)) { s.dicaMarc = [...(s.dicaMarc || []), tipoAqui]; dOk[tipoAqui] = (dOk[tipoAqui] || 0) + 1; db.LS.set('dicasOk', dOk); }
  const dicaAprendida = !bi && (dOk[tipoAqui] || 0) >= 2 && !s.verDica;
  const vistasBi = db.LS.get('dicaBi', 0), mostraDicaBi = bi && (s.dicaBiP === s.p || vistasBi < 2); if (bi && mostraDicaBi && s.dicaBiP !== s.p) { s.dicaBiP = s.p; db.LS.set('dicaBi', vistasBi + 1); }
  const ok = passo.every(i => s.feito[i]), ultimo = s.p === s.passos.length - 1, algumFeito = passo.some(i => s.sets[i].some(x => x.done));
  const abertos = rotaAtual === 'sessao' && s.pMais === s.p ? new Set($$('.bloco details.mais[open]').map(d => d.closest('.bloco').dataset.i + (d.classList.contains('opc') ? 'o' : ''))) : new Set(); s.pMais = s.p; // redesenhou (trocou o exercício, sem peso): o "Dica e opções" aberto continua aberto
  render(`<div class="view fx sessao"><div class="topbar"><span class="pill" id="clock">${fmtMin(Math.floor((Date.now() - s.inicio) / 1000))}</span><button class="back" id="sair">⏸ ${t('Pausar treino')}</button></div>
  ${s.recadoIgor && !s.recadoOk ? (s.p === 0 || passo.some(i => semAc(s.exs[i].nome).split(/\s+/).filter(w => w.length > 4).some(w => semAc(s.recadoIgor).includes(w))) /* inteiro no 1º exercício e no que ele cita; nos outros, recolhido numa linha */ ? `<div class="card recado-igor"><div style="flex:1;min-width:0"><b class="small">💬 ${t('Do Igor sobre o último {x}:', { x: nomeTreino(s.titulo) })}</b><p class="small" style="margin-top:2px">"${esc(s.recadoIgor)}"</p></div><button class="back" id="recOk" aria-label="${t('Fechar')}">✕</button></div>` : '') /* 05/12 (Carla): nos outros exercícios nada, as séries sobem pra 1ª tela */ : ''}
  <div class="row between sess-info"><span class="muted">${esc(nomeCurto(s.titulo))}${s.express ? ' · ⚡ ' + t('Express') : ''}${bi ? ' · <span style="white-space:nowrap">' + (passo.length > 3 ? t('Circuito') : passo.length > 2 ? t('Tri-set') : t('Bi-set')) + '</span>' : ''}</span><span class="muted">${totalTxt(s)}</span></div>
  <div class="bar"><i style="width:${Math.min(100, obrigatorios(s).filter(i => completo(s, i)).length / Math.max(1, obrigatorios(s).length) * 100)}%"></i></div>
  <div class="passos" role="tablist" aria-label="${t('Ir direto pra um exercício')}">${s.passos.map((g, j) => `<button class="${g.every(i => s.exs[i].aq === true) ? 'chR ' : '' /* reconhecimento: chip estreito (a fila não quebra em 2 linhas) */}${j === s.p ? 'on' : ''} ${g.every(i => completo(s, i)) ? 'ok' : ''} ${g.every(i => opcional(s.exs[i])) ? 'chopc' : ''}" data-passo="${j}" aria-label="${esc(s.exs[g[0]].nome)}${g.every(i => opcional(s.exs[i])) ? ' (' + esc(t('opcional')) + ')' : ''}">${g.every(i => opcional(s.exs[i])) ? (ehHiit(s.exs[g[0]]) ? 'HIIT' : t('Extra')) : g.every(i => s.exs[i].aq === true) ? 'R' : g.map(i => s.exs[i].ordem ?? j + 1).filter((v, x, a) => a.indexOf(v) === x).join('-')}</button>`).join('')}</div>
  ${s.corrigir && s.corrigir.p !== s.p && s.passos[s.corrigir.p] && Date.now() - s.corrigir.em < 180000 ? `<button class="back small" id="corr" style="color:var(--accent-t);align-self:flex-start;min-height:40px">‹ ${t('Corrigir {x}', { x: esc(s.exs[ultimoMarcado(s, s.passos[s.corrigir.p])].nome) })}</button>` : ''}
  ${mostraDicaBi || (!bi && !usouTipo && !dicaAprendida) || s.verDica ? `<p class="restHint">${hint}</p>` : dicaAprendida || (bi && !mostraDicaBi) ? `<button class="back small verDica" id="verDica">? ${t('Como marcar a série')}</button>` : ''}
  ${bi ? `<div class="bitabs" role="tablist" style="grid-template-columns:repeat(${passo.length},minmax(0,1fr))">${passo.map((i, n) => { const e = s.exs[i], f = s.sets[i].filter(x => x.done).length, tot = s.sets[i].length; return `<button class="bitab ${i === ver ? 'on' : ''} ${f >= tot ? 'ok' : ''}" role="tab" aria-selected="${i === ver}" data-biv="${i}"><span class="tag">A${n + 1}</span>${i === vez && i !== ver ? `<i class="vez">${T('sua vez')}</i>` : ''}<b>${esc(tc(e.nome))}</b><span class="muted">${f >= tot ? '✓ ' : ''}${T('{a} de {b} séries', { a: f, b: tot })}</span></button>`; }).join('')}</div>
  ${ver !== vez ? `<button class="btn ghost sm" data-biv="${vez}">‹ ${T('Voltar pro A{n}, que é a vez', { n: passo.indexOf(vez) + 1 })}</button>` : ''}
  <div class="bivista ${desliza ? 'desliza' : ''}">${bloco(ver, passo.indexOf(ver))}</div>` : bloco(passo[0], 0)}
  ${ultimo ? `<button class="btn" id="fin">✓ ${t('Finalizar treino')}</button>` : ''}
  <div class="row" style="gap:8px">${s.p > 0 ? `<button class="btn ghost sm" id="prev" style="flex:1">‹ ${t('Anterior')}</button>` : ''}${!ultimo ? `<button class="btn ghost sm" id="pular" style="flex:1">${ok || algumFeito ? t('Próximo exercício') : t('Pular exercício')} ›</button>` : ''}</div>
  ${ultimo ? '' : `<button class="link-fim" id="fim">${t('Parar o treino antes do fim')}</button>`}</div>`); // no último só o "Finalizar" (antes eram 4 jeitos de terminar na mesma tela)
  abertos.forEach(i => { const d = $(String(i).endsWith('o') ? `.bloco[data-i="${parseInt(i)}"] details.mais.opc` : `.bloco[data-i="${i}"] details.mais:not(.opc)`); if (d) d.open = true; });
  if (prox) { const b = $(`.set[data-i="${prox[0]}"][data-k="${prox[1]}"] .rest`); if (b) b.classList.add('next'); }
  clearInterval(clockIv); ultToque = Math.max(ultToque, Date.now() - 1000); clockIv = setInterval(() => { const c = $('#clock'); if (c) c.textContent = fmtMin(Math.floor((Date.now() - s.inicio) / 1000));
    // Celular largado no banco (saiu correndo atrás do filho sem pausar): 10 min sem toque e nada rodando = pausa sozinho e solta a tela
    const parado = Math.max(ultToque, s.descansoAte || 0);
    if (!document.hidden && rotaAtual === 'sessao' && S.sessao === s && !descansoAtivo() && !trabalhoFim() && Date.now() - parado > INATIVO) { s.pausadoEm = Math.max(parado + FORA_TOL, s.inicio); salvaSessao(); clearInterval(clockIv); soltarTela(); const c = $('#clock'); if (c) c.textContent = fmtMin(Math.floor((s.pausadoEm - s.inicio) / 1000)); veuPausa(null, parado); } // pausou: relógio parado e a tela pode apagar
  }, 1000);
  // Recarregou ou voltou com o descanso rodando: ele reaparece minimizado com o tempo que falta
  if (s.descansoAte && !descansoAtivo()) { const l = Math.ceil((s.descansoAte - Date.now()) / 1000); if (l > 0) { descanso(l, s.descansoTxt); if (voltouDaPausa) minimizarDescanso(); } else { s.descansoAte = null; salvaSessao(); } }
  $$('.set input').forEach(inp => inp.oninput = () => {
    const i = +inp.closest('.set').dataset.i, k = +inp.closest('.set').dataset.k, f = inp.dataset.f;
    // "40kg" vira 40; nas reps o drop "12+4+4" pode (soma tudo na hora de salvar). Letra não entra (antes sumia sem aviso).
    const limpo = f === 'kg' ? soNumero(inp.value).replace(/[^\d.,]/g, '').replace(/^(\d*)([.,])?(\d{0,2}).*$/, (_, a, b, c) => a + (b || '') + c) : /* uma vírgula só: "22,,5"/"22,5,5" viravam 22 */ soNumero(inp.value).replace(/[^\d+]/g, ''); // "4O" = 40
    if (limpo !== inp.value) inp.value = limpo;
    s.sets[i][k][f] = inp.value;
    if (f === 'kg' && inp.value && !inp.closest('.set').nextElementSibling?.matches('.ult-serie') && ultSerie(s.exs[i], k) && !temDrop(s.exs[i])) inp.closest('.set').insertAdjacentHTML('afterend', `<p class="ult-serie">${T('última vez: {x}', { x: ultSerie(s.exs[i], k) })}</p>`); // a referência não some enquanto digita
    // carga digitada vale pras próximas séries ainda vazias (menos na pirâmide, que sobe a cada série)
    if (f === 'kg' && !piramide(s.exs[i].reps)) s.sets[i].forEach((st, j) => { if ((j > k && !st.done && !st.kgMan) || (j < k && st.done && st.kg === '')) { st.kg = inp.value; const x = $(`.set[data-i="${i}"][data-k="${j}"] input[data-f="kg"]`); if (x) x.value = inp.value; } }); // e preenche as anteriores já marcadas sem kg
    if (f === 'kg') s.sets[i][k].kgMan = inp.value !== ''; // apagou o que digitou: não conta como "preenchida sem marcar"
    if (s.sets[i][k].done) guardaCargaDo(s, i); // corrigiu uma série já feita: a "Última" acompanha
    salvaSessao();
  });
  // 31/12 (crítico): − e + na carga. Sem nada digitado, parte do peso da última vez (o número cinza)
  $$('[data-pkg]').forEach(b => b.onclick = () => { const cx = b.closest('.passo-kg'), inp = $(`.set[data-i="${cx.dataset.i}"][data-k="${cx.dataset.k}"] input[data-f="kg"]`); if (!inp) return;
    const n = x => parseFloat(String(x || '').replace(',', '.')), v = n(inp.value), base = isNaN(v) ? n(inp.placeholder) || 0 : v, novo = Math.max(0, Math.round((base + +b.dataset.pkg) * 100) / 100);
    inp.value = novo ? dec(novo) : ''; inp.oninput(); });
  $$('.set input').forEach(inp => {
    inp.onfocus = () => setTimeout(() => { try { inp.select(); } catch {} }, 0); // tocou pra corrigir: substitui, não emenda (12 → 1122)
    inp.addEventListener('pointerup', () => { if (document.activeElement === inp) setTimeout(() => { try { inp.select(); } catch {} }, 0); }); // tocou de novo com o teclado aberto (já em foco): também substitui
    inp.onkeydown = proxCampo;
  });
  $$('.dl input').forEach(inp => inp.addEventListener('keydown', proxCampo));
  $$('.rest').forEach(b => b.onclick = () => tocar(+b.dataset.i, +b.dataset.k));
  // Drop: kg e reps de cada queda ficam na série (st.drops); a 1ª carga continua no campo kg de sempre
  $$('.dl input').forEach(inp => {
    inp.oninput = () => { const r = inp.closest('.dl'), st = s.sets[+r.dataset.i][+r.dataset.k], d = st.drops?.[+r.dataset.d]; if (!d) return; const f = inp.dataset.df, limpo = f === 'kg' ? soNumero(inp.value).replace(/[^\d.,]/g, '') : soNumero(inp.value).replace(/[^\d]/g, ''); if (limpo !== inp.value) inp.value = limpo; d[f] = inp.value; if (st.done) guardaCargaDo(s, +r.dataset.i); salvaSessao(); };
    inp.onfocus = () => setTimeout(() => { try { inp.select(); } catch {} }, 0);
  });
  $$('[data-dadd]').forEach(b => b.onclick = () => { const i = +b.dataset.dadd, k = +b.dataset.k, st = s.sets[i][k], n = (st.drops || []).length, ant = s.exs[i].ultima?.drops?.[n]; st.drops = [...(st.drops || []), { kg: ant?.kg != null ? String(ant.kg) : '', reps: '' }]; salvaSessao(); routes.sessao(); const x = $(`.dl[data-i="${i}"][data-k="${k}"][data-d="${n}"] input[data-df="${ant?.kg != null ? 'reps' : 'kg'}"]`); if (x) x.focus(); }); // carga da queda da última vez já vem preenchida
  $$('[data-dx]').forEach(b => b.onclick = async () => { const r = b.closest('.dl'), i = +r.dataset.i, st = s.sets[i][+r.dataset.k], d = st.drops?.[+r.dataset.d]; if (!d) return; if ((d.kg !== '' || d.reps !== '') && await perguntar(T('Tirar essa queda?'), `${d.kg || '–'} kg × ${d.reps || '–'}`, T('Manter'), T('Tirar')) !== false) return; if (S.sessao !== s) return; st.drops.splice(st.drops.indexOf(d), 1); if (st.done) guardaCargaDo(s, i); salvaSessao(); routes.sessao(); }); // queda preenchida pergunta antes ("Manter" em destaque: toque sem querer não apaga)
  // Recarregou (ou o Android fechou o app) com o cardio rodando: continua de onde estava, minimizado
  if (s.trab && !descansoAtivo() && s.sets[s.trab.i]?.[s.trab.k] && !s.sets[s.trab.i][s.trab.k].done) {
    if (s.trab.congelado != null) { const jf = s.trab.congelado; delete s.trab.congelado; tocar(s.trab.i, s.trab.k, jf, true); } else {
    const jf = Math.floor((Date.now() - s.trab.ini) / 1000);
    if (jf < s.trab.tot) { tocar(s.trab.i, s.trab.k, jf); minimizarDescanso(); } else { const ti = s.trab.i, tk = s.trab.k, tot = s.trab.tot, visto = s.ocultoEm || s.toqueEm || s.ult || 0, fa = Math.floor((visto - s.trab.ini) / 1000), tem = fa >= 10 && fa < tot - 3; s.trab = null; salvaSessao(); /* o celular fechou o app com o cronômetro rodando: pergunta, nunca marca sozinho (05/12: 5 min de bike viravam 20) */
      setTimeout(async () => { const r = await perguntar(T('Fez tudo?'), T('O cronômetro de {x} acabou com o app fechado. Conseguiu fazer até o fim?', { x: durTxt(tot) }), T('Fiz tudo'), tem ? T('Fiz só {t}', { t: fmtMin(fa) }) : T('Não, faço agora')); if (S.sessao !== s) return; if (r === true || (r === false && tem)) { marcarFeita(s, ti, tk); if (r === false) s.sets[ti][tk].seg = fa; salvaSessao(); if (r === false) toast(T('Registrei {t} de {x} ✓', { t: fmtMin(fa), x: fmtMin(tot) })); } if (rotaAtual === 'sessao') routes.sessao(); aquecerDepois(s); }, 0); } }
  }
  async function tocar(i, k, jaFeito = 0, pausadoIni = false) {
    const e = s.exs[i], st = s.sets[i][k];
    if (s.trab && s.trab.i === i && s.trab.k === k && trabalhoFim()) return abrirTimer(); // cardio já rodando: só abre, não recomeça
    if (st.done) { // toque de novo desfaz (toque duplo sem querer, não)
      if (Date.now() - (st.feitaEm || 0) < 1000) return;
      const fe = st.feitaEm || 0; st.done = false; delete s.feito[i]; // desmarcou: o exercício volta a faltar (não conta como completo)
      // A "Última" no celular volta a ser a das séries que continuam marcadas (ou a de antes do treino)
      const cs = db.LS.get('cargas', {}), nm = st.nome || e.nome; if (s.sets[i].some(x => x.done)) guardaCargaDo(s, i); else if (cs[nm]?.sessao === s.chave) { if (e.ultima?.kg != null && nm === e.nome) cs[nm] = { ...e.ultima, sessao: null }; else delete cs[nm]; db.LS.set('cargas', cs); }
      // Desmarcou a série que abriu o descanso: o descanso para (ela não fez a série)
      if (descansoAtivo() && s.descansoAte && fe >= Math.max(...Object.values(s.sets).flat().filter(x => x.done).map(x => x.feitaEm || 0), 0)) { pararDescanso(); s.descansoAte = null; }
      salvaSessao(); routes.sessao(); return toast(T('Série {n} desmarcada. Toca de novo pra marcar.', { n: k + 1 }));
    }
    if (Date.now() - ultMarca.em < 450 && ultMarca.i !== i) { toast(T('Toca de novo pra marcar essa série.')); return; } // toque duplo: a tela deslizou pro A2 e o 2º toque cairia no ✓ dele
    const t = tempo(e.reps);
    if (!t) {
      // O que aparece no campo é o que fica salvo: sugestão vira o número de verdade (dá pra corrigir depois)
      if (!semCarga(e) && st.kg === '') { const sug = sugKg(s, i, k); if (sug != null) { st.kg = dec(sug); if (piramide(e.reps) && k > 0 && kgSerieAnt(e, k) == null && !s.avisoPir) { s.avisoPir = true; setTimeout(() => toast(T('Gravei {n} kg, igual à série anterior. Subiu? Toca no número e corrige.', { n: dec(sug) })), 50); } } }
      // Drop: o ⏱ antes das quedas não abre o descanso (o drop é emendado); mostra as quedas e no 2º toque segue
      if (temDrop(e) && st.drops?.length && st.drops.every(d => d.kg === '' && d.reps === '') && numero(st.kg) && e.ultima?.drops?.length && st.drops.every((d, j) => e.ultima.drops[j]?.reps != null)) { // 26/12 (Carla): com as quedas da última vez, 1 toque grava as sugeridas (sem abrir teclado)
        const mesmo = e.ultima.kg != null && +numero(st.kg) === +e.ultima.kg;
        st.drops.forEach((d, j) => { const u = e.ultima.drops[j]; d.kg = String(mesmo && u.kg != null ? dec(u.kg) : dec(quedaSug(numero(st.kg), j))); d.reps = String(u.reps); });
        salvaSessao(); toast(T('Quedas {q} ✓ (toca na série pra mudar)', { q: st.drops.map(d => d.kg).join(' / ') }), false, { curto: true });
      }
      if (temDrop(e) && st.drops?.length && st.drops.every(d => d.kg === '' && d.reps === '') && !s.dropPerg?.[i + '-' + k]) { s.dropPerg = { ...s.dropPerg, [i + '-' + k]: 1 }; salvaSessao(); routes.sessao(); document.querySelector(`.dl[data-i="${i}"][data-k="${k}"] input[data-df="kg"]`)?.focus(); if (k === 0 && !e.ultima?.drops?.length) return; /* a explicação "↳ Drop" já está na tela: não repete no aviso (19/12, Carla) */ return toast(T('Agora as quedas, sem descansar: tira peso e emenda. Anota e toca no ⏱ de novo pro descanso.')); }
      // "o máximo que der" (sem número): pergunta quantas saíram em vez de gravar vazio; no 2º toque marca assim mesmo
      if (st.reps === '' && !repsSug(e, k) && !s.repsPerg?.[i + '-' + k]) { s.repsPerg = { ...s.repsPerg, [i + '-' + k]: 1 }; salvaSessao(); const inp = document.querySelector(`.set[data-i="${i}"][data-k="${k}"] input[data-f="reps"]`); inp?.focus(); return toast(T('Quantas saíram? Digita o número e toca no ✓ de novo.')); }
      if (st.reps === '') { const r = repsSug(e, k); if (r) { st.reps = String(r); if (faixaReps(e.reps) && !s.avisoFaixa) { s.avisoFaixa = true; setTimeout(() => toast(T('Gravei {n} reps. Fez mais? Toca no número e corrige.', { n: r })), 50); } } }
      completaDrops(e, st, s.sets[i].slice(0, k).reverse().find(x => x.done && x.drops?.length));
      const v = cargaEstranha(s, i, k);
      if (v != null) {
        if (await perguntar(T('Confere a carga'), T('{v} kg na série {n}? Parece bem diferente do normal.', { v: dec(v), n: k + 1 }), T('Corrigir'), T('Tá certo')) !== false) return corrigirCarga(s, i, k); /* "Corrigir" em destaque: toque rápido não confirma o erro */
        if (S.sessao !== s) return; st.kgOk = true;
      }
      const rr = parseInt(String(st.reps).split('+')[0]), meta = repsAlvo(e.reps, k);
      if (!distancia(e.reps) && rr > 0 && !st.repsOk && (rr > 100 || (meta && rr > Math.max(30, meta * 4)))) {
        if (await perguntar(T('Confere as repetições'), T('{v} repetições na série {n}? Parece bem diferente do normal.', { v: rr, n: k + 1 }), T('Corrigir'), T('Tá certo')) !== false) { const x = $(`.set[data-i="${i}"][data-k="${k}"] input[data-f="reps"]`); if (x) { x.focus(); x.select(); } return; }
        if (S.sessao !== s) return; st.repsOk = true;
      }
    }
    let parcial = 0;
    if (t) {
      const tot = porLado(e.reps) ? t * 2 : t, token = Date.now(); s.trab = { i, k, ini: Date.now() - jaFeito * 1000, tot, token }; salvaSessao();
      if (pausadoIni) toast(porLado(e.reps) ? T('Seu cronômetro ficou parado: faltam {t} do lado {l}. Toca em Continuar quando estiver pronta.', { t: fmtMin(t - (jaFeito % t || 0)), l: jaFeito < t ? 1 : 2 }) : T('Seu cronômetro ficou parado: faltam {t}. Toca em Continuar quando estiver pronta.', { t: fmtMin(Math.max(0, tot - jaFeito)) }));
      const fim = await restTimer(tot - jaFeito, `${tc(e.nome)} · ${T('série {n}', { n: k + 1 })}`, 'Bora!', { meio: porLado(e.reps), intervalos: intervalosDe(e), jaFeito, pausadoIni, pausarTreino: () => { if (S.sessao === s && rotaAtual === 'sessao') $('#sair')?.click(); } });
      if (fim === 'congelado') return; // pausou o treino: o cronômetro fica guardado em s.trab
      if (s.trab?.token === token) s.trab = null;
      if (S.sessao !== s) return;
      if (fim?.cedo) { // tocou em "Já fiz" logo que começou
        const ja = await perguntar(T('Já tinha feito?'), T('O cronômetro mal começou. Você já fez os {x} antes de abrir?', { x: durTxt(porLado(e.reps) ? t * 2 : t) }), T('Sim, já fiz'), T('Não, começar agora'));
        if (S.sessao !== s) return;
        if (ja !== true) { salvaSessao(); return ja === false ? tocar(i, k) : undefined; }
      } else if (fim?.voltou) { // acabou com o app fechado: ela diz se fez tudo (o apito não toca com o app fechado)
        const fa = fim.feitoAte, tem = fa != null && fa >= 10 && fa < tot - 3;
        const r = await perguntar(T('Fez tudo?'), T('O cronômetro de {x} acabou com o app fechado. Conseguiu fazer até o fim?', { x: durTxt(tot) }), T('Fiz tudo'), tem ? T('Fiz só {t}', { t: fmtMin(fa) }) : T('Não, faço agora'));
        if (S.sessao !== s) return; aquecerDepois(s);
        if (r === false) { if (tem) parcial = fa; else { salvaSessao(); routes.sessao(); return; } } else if (r !== true) { salvaSessao(); routes.sessao(); return; }
      } else if (fim?.parcial) parcial = fim.parcial; else if (fim !== true) { salvaSessao(); return; }
    }
    marcarFeita(s, i, k); ultMarca = { em: Date.now(), i }; s.biVer = null; if (parcial) st.seg = parcial; salvaSessao();
    // Marcou série sem kg num exercício com carga: pergunta uma vez por exercício, na própria tela (não trava o descanso)
    if (!t && !semCarga(e) && e.aq !== true && st.kg === '' && !s.kgPerg?.[e.nome]) { s.kgPerg = { ...s.kgPerg, [e.nome]: { i, k } }; salvaSessao(); if (!s.kgAvisou) { s.kgAvisou = 1; const avisa = n => document.querySelector('#toast.on') && n < 2 ? setTimeout(() => avisa(n + 1), 3000) : toast(T('Marcou sem o peso: anota o kg na série, é ele que mostra sua evolução.')); setTimeout(() => avisa(0), 450); } /* outro aviso na tela ("Gravei 10 reps"): espera ele sumir */ } // iniciante não sabia que precisava anotar (o "Anotar o peso?" fica embaixo das séries)
    if (parcial) toast(s.exs.length > 1 && cardioCurto(e, st) ? T('Registrei {t} de {x}. Pra contar como feito, precisa de pelo menos {m}.', { t: fmtMin(parcial), x: fmtMin(porLado(e.reps) ? t * 2 : t), m: fmtMin(Math.ceil(0.8 * (porLado(e.reps) ? t * 2 : t))) }) : T('Registrei {t} de {x} ✓', { t: fmtMin(parcial), x: fmtMin(porLado(e.reps) ? t * 2 : t) }));
    if (rotaAtual !== 'sessao') return; // saiu do treino com o cardio rodando: os minutos ficam registrados, sem puxar ela de volta
    if (parcial && s.p === s.passos.length - 1) { routes.sessao(); return rolarProximo(); } // parou o cardio no meio do último exercício: fica na tela (ela decide se finaliza)
    const pos = fila.findIndex(([a, c]) => a === i && c === k), seguinte = fila.slice(pos + 1).find(([a, c]) => !s.sets[a][c].done && fila.slice(0, pos).every(([x, y]) => s.sets[x][y].done)) || fila.find(([a, c]) => !s.sets[a][c].done); // marcou fora de ordem (aparelho ocupado): a próxima é a 1ª que falta, não a que vem depois
    const ultimoDoPar = !bi || passo.every(x => !s.sets[x][k] || s.sets[x][k].done); // descanso quando a rodada do par fecha (mesmo começando pelo A2)
    if (!seguinte && passo.every(x => s.sets[x].every(z => z.done))) {
      routes.sessao();
      const p0 = s.p;
      return setTimeout(() => { if (S.sessao !== s || rotaAtual !== 'sessao' || s.p !== p0) return; const prx = s.passos[s.p + 1]; concluirPasso(); if (prx && e.descanso_s && S.sessao === s && rotaAtual === 'sessao') descanso(e.descanso_s, proxDescanso(s, null, s.p)); }, 200); // 12/12 (Carla): 450 ms + redesenho = quase 1 s no Android lento
    }
    routes.sessao(); rolarProximo();
    const atrasada = s.pulouEm?.i === i && Date.now() - s.pulouEm.em < 8000; // pulou o descanso e já marcou a seguinte: tá só anotando o que já fez
    if (ultimoDoPar && e.descanso_s && !atrasada) { // também depois de série de tempo (prancha 30s → descanso 20s)
      const txt = seguinte ? proxDescanso(s, seguinte) : s.passos[s.p + 1] ? proxDescanso(s, null, s.p + 1) : T('Última série!');
      const r = await descanso(e.descanso_s, txt);
      if (r === false && S.sessao === s && !s.pausadoEm) s.pulouEm = { em: Date.now(), i }; // só vale pro mesmo exercício
      // HIIT/Tabata (tiro de tempo com descanso curto): acabou o descanso, o próximo tiro começa sozinho (celular no chão, mão suada)
      if (r === true && !document.hidden && t && seguinte && (e.descanso_s <= 30 || intervalosDe(e)) && S.sessao === s && rotaAtual === 'sessao' && !s.pausadoEm && s.passos[s.p]?.includes(seguinte[0]) && tempo(s.exs[seguinte[0]].reps) && !s.sets[seguinte[0]][seguinte[1]].done) return tocar(seguinte[0], seguinte[1]);
      if (S.sessao === s && rotaAtual === 'sessao') rolarProximo();
    } else if (ultimoDoPar && e.descanso_s && atrasada && seguinte) toast(T('Marquei ✓ Sem descanso agora: você tinha acabado de pular.'), false, { curto: true });
  }
  $$('.hist').forEach(a => a.onclick = ev => { ev.preventDefault(); abrirHistorico(s.exs[+a.dataset.i].nome); });
  // Anotação fixa do exercício (banco no 4, pino no 3, altura da polia): fica no celular e aparece toda vez
  $$('[data-nota]').forEach(b => b.onclick = async () => { const e = s.exs[+b.dataset.nota];
    const v = await new Promise(res => { overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>📝 ${esc(tc(e.nome))}</h2><p class="muted">${T('Regulagem do aparelho, pegada, o que lembrar da próxima vez. Aparece aqui sempre.')}</p><textarea class="input" id="ntx" maxlength="160" rows="3" placeholder="${T('ex. banco no 4, pino no 3')}">${esc(notaDe(e.nome))}</textarea><button class="btn sm" id="nts">${T('Salvar')}</button><button class="btn ghost sm" id="ntc">${T('Cancelar')}</button></div></div>`);
      cancelarPopup = () => res(null); const fim = x => { cancelarPopup = null; closeOverlay(); res(x); }; $('#ntc').onclick = () => fim(null); $('#nts').onclick = () => fim($('#ntx').value.trim()); });
    if (v == null) return; salvaNota(e.nome, v); routes.sessao(); toast(v ? T('Nota salva ✓') : T('Nota apagada'), false, { curto: true }); });
  // Troca o exercício de hoje (novo = nome do equivalente; sem nome = o botão "Trocar por"/"Voltar pro" de sempre)
  const trocar = async (i, novo) => {
    const e = s.exs[i];
    if (novo) { e.alternativa = novo; }
    // Trocar por um exercício que já está no treino mistura as cargas dos dois (pirâmide x drop): avisa antes
    const jaTem = e.alternativa && s.exs.findIndex((x, j) => j !== i && (x.nome === e.alternativa || casaEx(x.nome, e.alternativa) >= 1)); // nome parecido ("Leg press" x "Leg Press 45 pés mais fechados") também junta as cargas (05/12)
    if (e.alternativa && jaTem >= 0) { const ok = await perguntar(t('Esse já está no seu treino'), (s.exs[jaTem].nome === e.alternativa ? t('{x} é também o exercício nº {n} de hoje. Se trocar, as cargas dos dois ficam juntas no histórico.', { x: e.alternativa, n: s.exs[jaTem].ordem ?? jaTem + 1 }) : t('{x} parece o {y} (nº {n} de hoje). Se trocar, as cargas dos dois ficam juntas no histórico.', { x: e.alternativa, y: s.exs[jaTem].nome, n: s.exs[jaTem].ordem ?? jaTem + 1 })), t('Trocar mesmo assim'), t('Manter o {x}', { x: e.nome })); if (!ok || S.sessao !== s) return; }
    if (e.alternativa) { e.trocadoDe = e.nome; e.nome = e.alternativa; e.alternativa = null; }
    else { e.alternativa = e.nome; e.nome = e.original; }
    e.ultima = cargaPorNome(db.LS.get('cargas', {}), e.nome); e.porSerie = null;
    if (!('videoOrig' in e)) { e.videoOrig = e.video_url || null; e.dicaOrig = e.dica || null; } // vídeo e dica são do exercício: trocou, troca junto (antes mostrava o Smith no agachamento livre)
    if (e.nome === e.original) { e.video_url = e.videoOrig; e.dica = e.dicaOrig; } else { e.video_url = videoDe(e.nome) || animDe(e.nome) || (S.plano?.treinos || []).flatMap(x => x.exercicios || []).find(x => x.nome === e.nome && x.video_url)?.video_url || null; e.dica = (S.plano?.treinos || []).flatMap(x => x.exercicios || []).find(x => x.nome === e.nome && x.dica)?.dica || null; }
    s.sets[i].forEach(st => { if (!st.done) { st.kg = ''; st.kgMan = false; } });
    if (descansoAtivo() && s.descansoTxt?.tipo === 'serie') { const k = s.sets[i].findIndex(x => !x.done); if (k >= 0 && s.passos[s.p]?.includes(i)) { s.descansoTxt = proxDescanso(s, [i, k]); window.__descansoProx?.(s.descansoTxt); } } // descanso aberto: "Próxima" com o exercício certo
    salvaSessao(); routes.sessao(); window.scrollTo(0, 0); toast(e.nome === e.original ? t('Voltou pro original') : t('Trocado por {x} (só hoje)', { x: e.nome }), false, { curto: true }); // fica no título do exercício novo
    const nome = e.nome;
    if (piramide(e.reps)) rapido(db.ultimasSeries(S.perfil.id, nome), null, 6000).then(ps => { if (ps && S.sessao === s && e.nome === nome) { e.porSerie = ps; salvaSessao(); if (rotaAtual === 'sessao' && !document.activeElement?.matches('input')) routes.sessao(); } });
    rapido(db.ultimaCarga(S.perfil.id, nome), null, 6000).then(u => { if (u && S.sessao === s && e.nome === nome) { e.ultima = u; salvaSessao(); if (rotaAtual === 'sessao' && !document.activeElement?.matches('input')) routes.sessao(); } });
  };
  $$('.swap').forEach(b => b.onclick = () => trocar(+b.dataset.i));
  // Aparelho ocupado: mostra 2 exercícios equivalentes pra fazer no lugar (só hoje)
  $$('.ocup,[data-ocup]').forEach(b => b.onclick = async () => {
    const i = +(b.dataset.i ?? b.dataset.ocup), e = s.exs[i], opts = equivalentes(e.nome, e.alternativa, e.original, s.exs.map(x => x.nome));
    const r = await escolher(t('{x} ocupado?', { x: tc(e.nome) }), opts.length ? t('Faz um desses no lugar, só hoje:') : t('Qual você vai fazer no lugar, só hoje?'), [...opts.map(x => tc(x)), t('Outro exercício (o Igor pediu, por exemplo)'), t('Cancelar')]);
    if (r < 0 || r > opts.length || S.sessao !== s) return;
    if (r < opts.length) return trocar(i, opts[r]);
    // Outro: ela escreve (com sugestões dos exercícios do plano); a carga vai pro histórico desse nome
    const nomes = [...new Set((S.plano?.treinos || []).flatMap(x => x.exercicios || []).flatMap(x => [x.nome, x.alternativa]).filter(Boolean))];
    const novo = await new Promise(res => { overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${t('Qual exercício?')}</h2><input class="input" id="oxN" list="oxL" maxlength="80" placeholder="${t('ex. Búlgaro no Smith')}"><datalist id="oxL">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button class="btn sm" id="oxS">${t('Trocar só hoje')}</button><button class="btn ghost sm" id="oxC">${t('Cancelar')}</button></div></div>`);
      cancelarPopup = () => res(null); const fim = v => { cancelarPopup = null; closeOverlay(); res(v); }; $('#oxN').focus(); $('#oxC').onclick = () => fim(null); $('#oxS').onclick = () => { const v = $('#oxN').value.trim().replace(/\s+/g, ' '); if (v.length < 3) { $('#oxN').focus(); return; } fim(v); }; $('#oxN').onkeydown = ev => { if (ev.key === 'Enter') $('#oxS').click(); }; });
    if (novo && S.sessao === s) await trocar(i, novo);
  });
  const avancar = async function () {
    if (this.dataset.ocupado) return; // toque duplo não pula o próximo exercício (nem abre a pergunta duas vezes)
    const p0 = s.p, bt = this; bt.dataset.ocupado = '1'; const solta = () => { delete bt.dataset.ocupado; };
    if (passo.every(i => s.feito[i])) return concluirPasso(); // já concluído (voltou com Anterior): o toque segue pro próximo, não desfaz
    // Marcou só parte das séries (o kg já aparece copiado nas outras): pergunta antes de jogar fora as que ela fez
    const faltamSeries = passo.reduce((a, i) => a + s.sets[i].filter(x => !x.done).length, 0);
    if (faltamSeries && passo.some(i => s.sets[i].some(x => x.done))) {
      const o = await escolher(tp(faltamSeries, 'Falta marcar {n} série', 'Falta marcar {n} séries'), t('Você fez e só esqueceu de marcar? O que tá escrito nelas vai junto.'), [t('Fiz todas, marcar'), t('Só as que marquei')]);
      if (S.sessao !== s || o < 0 || s.p !== p0) return solta();
      if (o === 0) passo.forEach(i => s.sets[i].forEach((x, k) => { if (!x.done) marcarFeita(s, i, k); }));
      salvaSessao();
    }
    // Ligou a chave sem marcar nenhuma série: pergunta em vez de contar um exercício que não foi feito
    if (!passo.some(i => s.sets[i].some(x => x.done))) {
      const fez = await perguntar(t('Nenhuma série marcada'), t('Você fez esse exercício e só esqueceu de marcar?'), t('Fiz, marcar as séries'), t('Não fiz, pular'));
      if (S.sessao !== s || fez == null || s.p !== p0) return solta(); // voltar do celular: não faz nada
      if (fez) passo.forEach(i => s.sets[i].forEach((_, k) => marcarFeita(s, i, k)));
      else { s.p++; salvaSessao(); if (s.p >= s.passos.length) { s.p--; solta(); return confirmarFim(); } routes.sessao(); return window.scrollTo(0, 0); }
    }
    setTimeout(() => { if (S.sessao === s && s.p === p0) concluirPasso(); }, 150);
  };
  if ($('#fin')) $('#fin').onclick = confirmarFim;
  $$('[data-dor]').forEach(b => b.onclick = async () => { const nome = s.exs[+b.dataset.dor].nome; s.dor = s.dor || [];
    if (s.dor.includes(nome)) { if (await perguntar(t('Tirar a dor anotada?'), t('O Igor não vai receber o aviso de dor em {x}.', { x: tc(nome) }), t('Manter anotada'), t('Tirar')) !== false || S.sessao !== s) return; s.dor = s.dor.filter(x => x !== nome); salvaSessao(); routes.sessao(); return toast(t('Dor desmarcada')); }
    // Onde dói? Peito, falta de ar ou tontura não é "pula o exercício": para tudo e procura ajuda
    const r = await new Promise(res => { overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${t('Onde é a dor?')}</h2><button class="btn sm" id="d-m">${t('No músculo ou na articulação')}</button><button class="btn ghost sm" id="d-p" style="border-color:var(--warn);color:var(--fg)">${t('No peito, falta de ar ou tontura')}</button><button class="btn ghost sm" id="d-x">${t('Cancelar')}</button></div></div>`); cancelarPopup = () => res(null); $('#d-m').onclick = () => { cancelarPopup = null; closeOverlay(); res('m'); }; $('#d-p').onclick = () => { cancelarPopup = null; closeOverlay(); res('p'); }; $('#d-x').onclick = () => { cancelarPopup = null; closeOverlay(); res(null); }; });
    if (!r || S.sessao !== s) return; s.dor.push(nome); salvaSessao(); routes.sessao();
    if (r === 'p') return perguntar(t('Para o treino agora'), t('Senta e respira devagar. Se não passar em poucos minutos, piorar ou vier com suor frio, liga 192 (SAMU). Anotei pro Igor.'), t('Entendi'), t('Fechar'));
    toast(t('Anotei: dor em {x}. Se doer de novo, para esse exercício (pode pular). O Igor recebe isso no fim do treino.', { x: nome })); });
  // "Anotar o peso?": anotar põe o cursor no kg da série marcada; "Não uso peso" tira a coluna de kg (só pergunta uma vez)
  $$('[data-kganota]').forEach(b => b.onclick = () => { const e = s.exs[+b.dataset.kganota], q = s.kgPerg[e.nome]; s.kgPerg[e.nome] = 1; salvaSessao(); routes.sessao(); const x = $(`.set[data-i="${q.i}"][data-k="${q.k}"] input[data-f="kg"]`); if (x) { x.scrollIntoView({ block: 'center' }); x.focus(); } });
  $$('[data-kgsem]').forEach(b => b.onclick = () => { const i = +b.dataset.kgsem, e = s.exs[i]; s.kgPerg[e.nome] = 1; marcarSemPeso(e.nome, true); s.sets[i].forEach(x => { if (!x.done) x.kg = ''; }); salvaSessao(); routes.sessao(); toast(T('Beleza: tirei a coluna de kg desse exercício.'), false, { curto: true }); });
  $$('[data-sempeso]').forEach(b => b.onclick = () => { const e = s.exs[+b.dataset.sempeso], vira = !semCarga(e); marcarSemPeso(e.nome, vira); if (vira) s.sets[+b.dataset.sempeso].forEach(st => { if (!st.done) st.kg = ''; }); salvaSessao(); routes.sessao(); });
  // Fez uma série a mais (ou a menos) que o planejado
  $$('[data-mais]').forEach(b => b.onclick = () => { const i0 = +b.dataset.mais, alvo = passo.includes(i0) && bi ? passo : [i0]; const n0 = s.sets[i0].length; alvo.forEach(i => { const l = s.sets[i]; if (l.length > n0) return; const u = l[l.length - 1]; l.push({ kg: u?.kg || '', reps: '', done: false }); delete s.feito[i]; }); salvaSessao(); routes.sessao(); }); // bi-set: a série a mais vale pro A1 e pro A2
  $$('[data-menos]').forEach(b => b.onclick = () => { const i0 = +b.dataset.menos, n0 = s.sets[i0].length, alvo = bi && passo.includes(i0) ? passo : [i0]; let tirou = false; alvo.forEach(i => { const l = s.sets[i]; if (l.length === n0 && l.length > 1 && !l[l.length - 1].done) { l.pop(); tirou = true; } }); if (tirou) { salvaSessao(); routes.sessao(); } }); // bi-set: tira do A1 e do A2 juntos (igual ao + série)
  $$('[data-biv]').forEach(b => b.onclick = () => { const i = +b.dataset.biv; s.biVer = i === (fila.find(([a, c]) => !s.sets[a][c].done)?.[0] ?? passo[0]) ? null : i; salvaSessao(); routes.sessao(); window.scrollTo(0, 0); });
  $$('[data-passo]').forEach(b => b.onclick = () => { const j = +b.dataset.passo; if (j === s.p) return; s.p = j; salvaSessao(); routes.sessao(); window.scrollTo(0, 0); });
  if ($('#prev')) $('#prev').onclick = () => { s.p--; salvaSessao(); routes.sessao(); window.scrollTo(0, 0); };
  if ($('#pular')) $('#pular').onclick = function () { if (ok || algumFeito) return avancar.call(this); s.p++; salvaSessao(); routes.sessao(); window.scrollTo(0, 0); }; // fez parte: "Próximo" pergunta se esqueceu de marcar (era o interruptor "concluído?"); nada feito: pula
  if ($('#fim')) $('#fim').onclick = confirmarFim;
  if ($('#corr')) { const b = $('#corr'), em = s.corrigir.em; setTimeout(() => { if (b.isConnected && s.corrigir?.em === em) b.remove(); }, Math.max(0, 180000 - (Date.now() - em))); } // some no prazo, não só quando redesenha (19/12, Carla)
  if ($('#corr')) $('#corr').onclick = () => { s.p = s.corrigir.p; const g = s.passos[s.p]; s.biVer = g.length > 1 ? ultimoMarcado(s, g) : null; s.corrigir = null; salvaSessao(); routes.sessao(); window.scrollTo(0, 0); };
  if ($('#verDica')) $('#verDica').onclick = () => { s.verDica = true; $('#verDica').outerHTML = `<p class="restHint">${hint}</p>`; };
  if ($('#recOk')) $('#recOk').onclick = () => { s.recadoOk = true; salvaSessao(); $('.recado-igor')?.remove(); };
  $('#sair').onclick = () => { s.pausaMinha = true; if (s.descansoAte && s.descansoAte > Date.now()) s.descansoResta = s.descansoAte - Date.now(); go('home'); toast(t('Treino pausado. O relógio parou, continua quando quiser.')); }; // pausa de verdade congela o descanso também
};
// Histórico de carga de um exercício (no treino, na lista do treino e em Evolução > Minhas cargas)
// ex (opcional): o exercício do treino → vira a ficha dele (como fazer + vídeo + cargas)
async function abrirHistorico(nome, ex) {
  const temCarga = !ex || (!tempo(ex.reps) && !semCarga(ex));
  overlay(`<div class="modal" id="hm" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:8px;margin-top:20px"><h2>${esc(tc(nome))}</h2>
    ${ex ? `<p class="muted">${ex.series > 1 ? t('{n} séries ×', { n: ex.series }) + ' ' : ''}${esc(tc(ex.reps))}${ex.descanso_s ? ' · ' + t('descanso {n}s', { n: ex.descanso_s }) : ''}</p>${explicaReps(ex.reps) ? `<p class="muted small">${esc(explicaReps(ex.reps))}</p>` : ''}${ex.biset_com ? `<p class="muted small">${t('Bi-set: faz uma série desse e emenda direto no {n}, sem descansar no meio.', { n: ex.biset_com })}</p>` : ''}${ehHiit(ex) ? `<p class="muted small">${t('Opcional: se sobrar tempo e energia. Não fazer não tira pontos.')}</p>` : ''}${ex.dica ? `<p class="dica">${esc(tc(ex.dica))}</p>` : ''}${ex.video_url ? `<button class="btn sm" data-vid="${esc(ex.nome)}" data-url="${esc(ex.video_url)}" data-dica="${esc(ex.dica || '')}">▶ ${t('Ver como fazer')}</button>` : `<p class="muted small">🎬 ${t('O vídeo desse ainda tá sendo gravado.')}</p><button class="btn sm" data-duvida="${esc(ex.nome)}">? ${t('Tirar dúvida da execução com a IA')}</button>`}` : ''}
    ${temCarga ? `<h3 style="margin-top:8px">${t('Suas cargas')}</h3><p class="muted small">${t('A maior carga de cada dia que você fez esse exercício.')}</p><div id="hl"><p class="muted">${t('Carregando…')}</p></div>` : ''}<button class="btn ghost sm" id="hc" style="margin-top:6px">${t('Fechar')}</button></div></div>`);
  $('#hc').onclick = closeOverlay; $('#hm').addEventListener('click', x => { if (x.target.id === 'hm') closeOverlay(); });
  if (!temCarga) return;
  const c = cargaPorNome(db.LS.get('cargas', {}), nome);
  let h = await rapido(db.historicoCarga(S.perfil.id, nome, 8), null);
  const doCelular = !h?.length && c; if (!h?.length) h = c ? [c] : []; // sem sinal: o que tem no celular
  const hl = $('#hl'); if (!hl) return;
  // Gráfico com o número em cima e a data embaixo (mais antigo à esquerda); dia que ela parou no meio = "parcial"
  const mx = Math.max(...h.map(x => +x.kg || 0), 1), linha = [...h].slice(0, 6).reverse(), maxSets = Math.max(0, ...h.filter(x => !x.express).map(x => x.sets?.length || 0));
  const mn = Math.min(...linha.map(x => +x.kg || 0)), ml = Math.max(...linha.map(x => +x.kg || 0)), bs = mn > 0 ? mn * 0.85 : mn, barraKg = kg => ml === mn ? 40 : 10 + ((+kg - bs) / (ml - bs)) * 50; /* 26/12 (Carla): base em 85% do menor (110 x 120 não parece um tombo) */ // escala do menor ao maior: 24 → 28 kg aparece subindo
  const parcial = x => !x.express && x.sets?.length && x.sets.length < maxSets; // Express (menos séries de propósito) não é dia parcial
  hl.innerHTML = h.length ? `${linha.length > 1 ? `<div class="row" style="align-items:flex-end;gap:6px;height:104px;margin:6px 0 4px">${linha.map(x => `<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;height:100%"><b style="font-size:0.875rem">${dec(x.kg)}</b><i style="display:block;width:100%;height:${barraKg(x.kg)}px;background:var(--accent);border-radius:4px;opacity:${parcial(x) ? .45 : .9}"></i><span class="muted small">${fmtData(x.data)}</span></div>`).join('')}</div><p class="muted small">${t('kg · mais antigo à esquerda, mais recente à direita')}</p>` : ''}
    ${h.map((x, j) => { const ant = h.slice(j + 1).find(y => !parcial(y)), d = ant && !parcial(x) ? +x.kg - +ant.kg : 0; return `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line);gap:8px"><span class="muted">${fmtData(x.data)}${parcial(x) ? ` · ${t('parcial ({a} de {b})', { a: x.sets.length, b: maxSets })}` : ''}${x.sets?.length > 1 || x.sets?.[0]?.drops?.length ? `<br><span class="small">${x.sets.map(z => z.drops?.length ? fmtDrops(z.kg, z.reps, z.drops) : z.reps != null ? t('{kg} kg, {n} vezes', { kg: dec(z.kg), n: z.reps }) : `${dec(z.kg)} kg`).join(' · ')}</span>` : ''}</span><span class="row" style="gap:6px;flex-shrink:0"><b style="white-space:nowrap">${dec(x.kg)} kg × ${x.reps ?? '–'}</b>${d ? `<span style="white-space:nowrap;font-size:0.875rem;font-weight:600;color:${d > 0 ? 'var(--accent-t)' : 'var(--muted)'}">${d > 0 ? '+' : '−'}${dec(Math.abs(d))} kg</span>` : (dr => dr ? `<span style="white-space:nowrap;font-size:0.875rem;font-weight:600;color:${dr > 0 ? 'var(--accent-t)' : 'var(--muted)'}">${dr > 0 ? '+' : '−'}${Math.abs(dr)} reps</span>` : '')(ant && !parcial(x) && /^\d+$/.test(String(x.reps ?? '')) && /^\d+$/.test(String(ant.reps ?? '')) && +x.kg === +ant.kg ? +x.reps - +ant.reps : 0)}${x.sessao_id ? `<button class="back small" data-corr="${esc(x.sessao_id)}" data-dia="${esc(x.data || '')}" aria-label="${t('Corrigir')}" style="min-width:40px;min-height:44px;padding:0 6px">✎</button><button class="back small" data-apaga="${esc(x.sessao_id)}" aria-label="${t('Apagar')}" style="color:var(--muted);min-width:36px;min-height:44px;padding:0 6px">🗑</button>` : ''}</span></div>`; }).join('')}
    ${doCelular ? `<p class="muted small mt">${t('Sem internet: mostrando a última carga guardada no celular.')}</p>` : ''}` : `<p class="muted">${t('Quando você anotar o peso durante o treino, ele aparece aqui.')}</p>`;
  // ✎ corrige uma série (abre o treino daquele dia); 🗑 apaga o dia inteiro desse exercício, com "Manter" em destaque (19/12, Carla: o ✕ apagava o supino inteiro pra corrigir 1 número)
  $$('[data-corr]', hl).forEach(b => b.onclick = () => { const id = b.dataset.corr, x = (S.sessoes || []).find(z => z.id === id) || { id, titulo: tc(nome), finalizada_em: b.dataset.dia }; closeOverlay(); verTreinoDoDia(x); });
  $$('[data-apaga]', hl).forEach(b => b.onclick = async () => {
    if ((await perguntar(t('Apagar o dia inteiro desse exercício?'), t('Todas as séries de {x} nesse dia somem do histórico. Pra corrigir só um número, toca no ✎.', { x: tc(nome) }), t('Manter'), t('Apagar tudo'))) !== false) return abrirHistorico(nome, ex);
    try { await db.apagarCarga(b.dataset.apaga, nome); const cs = db.LS.get('cargas', {}); const resto = h.filter(x => x.sessao_id !== b.dataset.apaga); if (resto[0]) cs[nome] = { kg: +resto[0].kg, reps: resto[0].reps, data: resto[0].data }; else delete cs[nome]; db.LS.set('cargas', cs); toast(t('Registro apagado ✓'));
      const sa = S.sessao; if (sa) { const nova = resto.length ? db.escolheUltima?.(resto) || cs[nome] || null : null; sa.exs.forEach(e => { if (e.nome === nome) { e.ultima = nova ? { kg: +nova.kg, reps: nova.reps, data: nova.data } : null; e.porSerie = null; } }); salvaSessao(); if (rotaAtual === 'sessao') routes.sessao(); } }
    catch (er) { toast(traduzErro(er), true); }
    abrirHistorico(nome, ex);
  });
}
// Próxima série fora da tela (bi-set comprido): rola até ela, sem ela precisar procurar
function rolarProximo() {
  const b = $('.rest.next'); if (!b) return; const r = b.getBoundingClientRect();
  const ab = $('.bitabs'); if (ab) { const a = ab.getBoundingClientRect(); if (a.top < 60 || r.bottom > innerHeight - 100) window.scrollTo({ top: Math.max(0, scrollY + a.top - 64), behavior: 'smooth' }); return; } // bi-set: as abas A1/A2 ficam à vista (sabe de qual exercício é a série)
  if (r.top < 70 || r.bottom > innerHeight - 100) b.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
// "Última" guardada no celular = a série mais pesada do dia (o mesmo critério do histórico e de Minhas cargas)
function guardaCargaDo(s, i) {
  const todas = s.sets[i].filter(x => x.done && x.kg !== ''); if (!todas.length || semCarga(s.exs[i])) return;
  const validas = s.sets[i].filter((x, k) => x.done && x.kg !== '' && bateuMeta(x.reps, s.exs[i].reps, k));
  const nome = todas[todas.length - 1].nome || s.exs[i].nome, ok = todas.filter(x => (x.nome || s.exs[i].nome) === nome);
  // Dia parcial (parou no meio) não passa por cima da última carga completa
  const doEx = s.sets[i].filter(x => (x.nome || s.exs[i].nome) === nome), atual = db.LS.get('cargas', {})[nome];
  if (ok.length < doEx.length && atual && atual.sessao !== s.chave) return;
  const boas = ok.filter(x => validas.includes(x)); if (!boas.length && atual && atual.sessao !== s.chave) return; // nenhuma bateu a meta: a referência continua a anterior
  const x = (boas.length ? boas : ok).reduce((a, b) => (numero(b.kg) ?? 0) > (numero(a.kg) ?? 0) ? b : a); db.guardarCarga(nome, numero(x.kg), repsSerie(x, dropsDe(x).length > 0), s.chave, dropsDe(x), s.sets[i].map((z, k) => ({ z, k })).filter(({ z }) => z.done && z.kg !== '' && (z.nome || s.exs[i].nome) === nome).map(({ z, k }) => ({ n: serieN(s.exs[i], k), kg: numero(z.kg), reps: repsSerie(z, false) })));
}
// Sugestão de carga da série: pirâmide usa a da mesma série da última vez; na 1ª vez herda o peso da série anterior (não grava série sem carga)
// sem sinal (porSerie não chegou): usa as séries do último treino que o celular já guardou
// "última vez" da mesma série embaixo da linha quando ela já digitou (o número cinza do campo some ao digitar)
const ultSerie = (e, k) => { const x = e.ultima?.sets?.find(z => z.n === serieN(e, k)); return x && x.kg != null && x.kg !== '' ? `${dec(x.kg)} kg × ${x.reps ?? '–'}` : ''; };
function kgSerieAnt(e, k) { const n = serieN(e, k), u = e.porSerie?.[n]; if (u != null) return u; const x = e.ultima?.sets?.find(z => z.n === n); return x && x.kg !== '' && x.kg != null ? +x.kg : null; }
function sugKg(s, i, k) { const e = s.exs[i], st = s.sets[i][k]; if (!piramide(e.reps)) return e.ultima?.kg; const u = kgSerieAnt(e, k), ant = s.sets[i].slice(0, k).reverse().find(x => x.kg !== '' && (x.nome || e.nome) === (st.nome || e.nome)), a = ant ? numero(ant.kg) : null; if (u != null) return a != null && a > u ? a : u; return a; } // pirâmide: nunca sugere menos que a série anterior de hoje (subiu na 1ª, a 2ª não grava mais leve)
// Cartão do "Próximo" no descanso (Igor 30/10): exercício novo = nome grande + séries, reps e última carga; mesmo exercício = "série 2 de 3"
function proxDescanso(s, seguinte, pi) {
  const limpa = e => tc(e.nome.replace(/\s*·\s*reconhecimento$/i, ''));
  if (seguinte) {
    const [a, c] = seguinte, e = s.exs[a], tot = s.sets[a].length, nome = limpa(e), kg = semCarga(e) || tempo(e.reps) ? null : s.sets[a][c].kg !== '' ? numero(s.sets[a][c].kg) : sugKg(s, a, c);
    return { tipo: 'serie', nome, titulo: e.circuito ? (c === tot - 1 ? T('Última volta! Começa no {x}', { x: nome }) : T('Volta {n} de {t} · começa no {x}', { n: c + 1, t: tot, x: nome })) : c === tot - 1 ? T('Próxima: série {n} de {t} (a última) · {x}', { n: c + 1, t: tot, x: nome }) /* "Última série!" parecia que já tinha acabado (05/12) */ : T('Próxima: série {n} de {t} · {x}', { n: c + 1, t: tot, x: nome }), detalhe: kg != null ? T('carga: {kg} kg', { kg: dec(kg) }) : '', texto: T('Próxima: {x} · série {n}', { x: nome, n: c + 1 }) };
  }
  const g = s.passos[pi]; if (!g) return T('Última série!');
  const e = s.exs[g[0]], nomes = g.map(i => limpa(s.exs[i])).join(' + '), n = s.sets[g[0]].length, reps = String(e.reps || '');
  const detalhe = [tp(n, '{n} série', '{n} séries'), reps ? (/^[\d\s/+-]+$/.test(reps) ? T('{r} reps', { r: reps }) : tc(reps)) : '', !semCarga(e) && !tempo(e.reps) && e.ultima?.kg != null ? T('última vez {kg} kg', { kg: dec(e.ultima.kg) }) : ''].filter(Boolean).join(' · ');
  const tec = tecnicaDe(e).split(' · ')[0]; // só a 1ª técnica, curta: é pra ela se preparar, não pra ler
  const vids = g.map(i => ({ nome: s.exs[i].nome.replace(/\s*·\s*reconhecimento$/i, ''), rotulo: limpa(s.exs[i]), url: s.exs[i].video_url || '', dica: s.exs[i].dica || '' })); // Igor (03/11): tocar no próximo abre a execução
  return { tipo: 'exercicio', nome: nomes, detalhe, dica: tec ? tc(tec).slice(0, 90) : '', vids, texto: T('Próximo: {x}', { x: nomes }) };
}
// Carga que parece erro de digitação (300 kg na puxada, 30 → 300 entre as séries): devolve o valor pra conferir, ou null
function cargaEstranha(s, i, k) {
  const e = s.exs[i], st = s.sets[i][k]; if (semCarga(e) || tempo(e.reps) || st.kgOk) return null;
  const v = numero(st.kg), hojeMax = Math.max(0, ...s.sets[i].filter((x, j) => j !== k && x.done).map(x => numero(x.kg) || 0)), ref = Math.max(+e.ultima?.kg || 0, hojeMax); // 30 kg na série 1 e 300 na 2: pergunta também
  if (v != null && (v > 400 || (ref && v > ref * 2.5 && v - ref > 20) || (ref >= 20 && v > 0 && v < ref * 0.3))) return v; // 40 → 4 (zero que faltou) também pergunta
  // drop: a queda é mais leve que a série; 30 → 300 na queda também pergunta
  for (const [j, d] of (temDrop(e) ? st.drops || [] : []).entries()) { const dv = numero(d.kg), ant = +e.ultima?.drops?.[j]?.kg || 0; if (dv != null && (dv > 400 || (v != null && dv > v * 1.5 && dv - v > 10) || (ant && dv > ant * 2.5 && dv - ant > 20))) return dv; }
  return null;
}
// "Corrigir": limpa o número errado (e as cópias dele nas séries de baixo) e põe o cursor no campo
function corrigirCarga(s, i, k) {
  const ruim = s.sets[i][k].kg; s.sets[i].forEach((x, j) => { if (j === k || (j > k && !x.done && !x.kgMan && x.kg === ruim)) { x.kg = ''; if (j === k) x.kgMan = false; } }); salvaSessao();
  if (rotaAtual !== 'sessao') return; if (s.passos[s.p] && !s.passos[s.p].includes(i)) { const p = s.passos.findIndex(g => g.includes(i)); if (p >= 0) s.p = p; }
  routes.sessao(); const x = $(`.set[data-i="${i}"][data-k="${k}"] input[data-f="kg"]`); if (x) { x.scrollIntoView({ block: 'center' }); x.focus(); }
}
function concluirPasso() {
  const s = S.sessao; if (!s) return; const passo = s.passos[s.p]; if (!passo) return go('fim');
  passo.forEach(i => { s.feito[i] = true; guardaCargaDo(s, i); }); s.corrigir = { p: s.p, em: Date.now() }; // 3 min pra voltar e corrigir a última série
  // Vai pro próximo que ainda falta (pulou o aparelho ocupado e voltou nele: não cai no que já fez)
  const pend = j => !s.passos[j].every(i => completo(s, i));
  let prox = s.passos.findIndex((g, j) => j > s.p && pend(j)), pulado = false;
  if (prox < 0) { const antes = s.passos.map((g, j) => j).filter(j => j < s.p && pend(j) && !s.passos[j].every(i => opcional(s.exs[i]) || s.exs[i].aq === true)); prox = antes.length && antes.length <= 2 ? antes[0] : -1; pulado = prox >= 0; } // pulou muita coisa: o pop-up "Faltam N" decide
  // Acabou tudo: não fecha o treino sozinho com o app escondido (cardio acabou no bolso); se faltou algo, o pop-up pergunta
  if (prox < 0) { s.p = s.passos.length - 1; salvaSessao(); if (rotaAtual === 'sessao') routes.sessao(); return document.hidden ? undefined : confirmarFim(); }
  s.p = prox; salvaSessao();
  const ant = avisoAtual(), msg = `${passo.map(i => tc(s.exs[i].nome)).join(' + ')} ✓` + (pulado ? ' · ' + t('Faltou o {x}, que você pulou', { x: tc(s.exs[s.passos[prox][0]].nome) }) : ''); // aviso da volta ("tirei 3 min") não some: junta
  routes.sessao(); window.scrollTo(0, 0); toast(ant?.fixo && !ant.txt.includes(msg) ? ant.txt + ' · ' + msg : msg, false, ant?.fixo ? { fixo: true } : { curto: !pulado });
}
function confirmarFim() {
  if (encerrarTrabalho()) return setTimeout(confirmarFim, 80); // cardio rodando: primeiro registra os minutos feitos
  const s = S.sessao;
  // Digitou kg/reps e esqueceu de tocar no ✓ (costume do Mfit): pergunta antes de jogar fora
  const preench = []; s.exs.forEach((e, i) => s.sets[i].forEach((x, k) => { if (!x.done && (x.reps !== '' || x.kgMan)) preench.push([i, k]); }));
  if (preench.length && !s.semMarcarOk) {
    const nomes = [...new Set(preench.map(([i]) => s.exs[i].nome))].join(', ');
    return escolher(tp(preench.length, '{n} série preenchida sem marcar', '{n} séries preenchidas sem marcar'), t('{x}: você digitou e não tocou no ✓. Marco como feitas?', { x: nomes }), [t('Marcar como feitas'), t('Não fiz essas')]).then(o => {
      if (o < 0 || S.sessao !== s) return;
      if (o !== 0) { s.semMarcarOk = true; salvaSessao(); return confirmarFim(); }
      // "Marcar como feitas" passa pela mesma conferência do ✓: 300 kg digitado e não marcado não vira "recorde"
      const marcar = () => {
        const estranha = preench.find(([i, k]) => cargaEstranha(s, i, k) != null);
        if (estranha) { const [i, k] = estranha; return perguntar(T('Confere a carga'), T('{x}: {v} kg na série {n}? Parece bem diferente do normal.', { x: s.exs[i].nome, v: dec(cargaEstranha(s, i, k)), n: k + 1 }), T('Corrigir'), T('Tá certo')).then(r => { if (S.sessao !== s) return; if (r !== false) { if (rotaAtual !== 'sessao') go('sessao'); return corrigirCarga(s, i, k); } s.sets[i][k].kgOk = true; salvaSessao(); marcar(); }); }
        preench.forEach(([i, k]) => marcarFeita(s, i, k)); [...new Set(preench.map(([i]) => i))].forEach(i => { if (s.sets[i].every(x => x.done)) s.feito[i] = true; guardaCargaDo(s, i); });
        salvaSessao(); if (rotaAtual === 'sessao') routes.sessao(); confirmarFim();
      };
      marcar();
    });
  }
  const n = feitosCount(s);
  // Mesma conta do "X de Y feitos": exercício pela metade ainda falta (opcional não conta como faltando)
  const obr = obrigatorios(s), faltam = obr.filter(i => !completo(s, i)), meio = faltam.filter(i => s.sets[i].some(x => x.done)).length, falta = faltam.length;
  if (!falta) return go('fim');
  fecharToast(true); // "Descanso acabou · bora a próxima série" não fica gritando enquanto ela decide parar (19/12, Renata)
  overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${n && falta === 1 ? t('Falta 1 exercício: {x}', { x: esc(tc(s.exs[faltam[0]].nome)) }) + (meio ? ' ' + t('(pela metade)') : '') : n ? tp(falta, 'Falta {n} exercício', 'Faltam {n} exercícios') + (meio ? ' ' + tp(meio, '({n} pela metade)', '({n} pela metade)') : '') : t('Nenhuma série marcada')}</h2>
    <p class="muted">${n ? ptsEncerrar(s) : t('Se encerrar agora, esse treino não conta. Quer continuar?')}</p>
    <button class="btn sm" id="volta">${t('Continuar treino')}</button>${n ? `<button class="btn ghost sm" id="depois">⏸ ${t('Pausar e terminar depois')}</button>` : ''}<button class="btn ghost sm" id="enc">${n ? t('Encerrar e registrar') : s.dor?.length ? t('Avisar o Igor da dor e encerrar') : t('Descartar treino')}</button>${n ? `<p class="muted small">${t('Pausado, fica tudo salvo: você continua depois de onde parou e, se virar o dia, escolhe em que dia ele conta.')}</p>` : ''}</div></div>`);
  $('#volta').onclick = closeOverlay;
  if ($('#depois')) $('#depois').onclick = () => { closeOverlay(); s.pausaMinha = true; if (s.descansoAte && s.descansoAte > Date.now()) s.descansoResta = s.descansoAte - Date.now(); go('home'); toast(t('Treino pausado. O relógio parou, continua quando quiser.')); };
  $('#enc').onclick = () => { closeOverlay(); if (n || s.dor?.length) go('fim'); else { sairDaSessao(); db.desfazerCargas(s.chave); S.sessao = null; db.LS.del('sessao'); toast(t('Treino descartado')); go('home'); } };
}
// O que ela ganha se encerrar agora (antes prometia "pontos pelo que fez" mesmo quando não vinha nada)
function ptsEncerrar(s, fim = Date.now()) { const c = contaObr(s), dur = Math.floor((fim - s.inicio) / 1000), pts = ptsTreino(c.a, c.b, dur);
  return pts ? t(natalConta() ? 'Quer encerrar assim mesmo? Fica no seu histórico, você ganha +{n} pontos pelo que fez (completo vale 50) e ele conta no Desafio de Natal 🎄.' : 'Quer encerrar assim mesmo? Fica no seu histórico e você ganha +{n} pontos pelo que fez (completo vale 50).', { n: pts }) : dur < 600 ? t('Quer encerrar assim mesmo? Fica no seu histórico, mas treino com menos de 10 min não pontua. Pausando, você termina depois e ganha os pontos.') : t('Quer encerrar assim mesmo? Fica no seu histórico, mas sem nenhum exercício completo não pontua. Pausando, você termina depois e ganha os pontos.'); }
function seriesDaSessao(s) {
  const rows = [];
  // Cada série vai com o nome do exercício que ela fez de verdade (trocou no meio? cada uma no seu)
  s.exs.forEach((e, i) => s.sets[i].forEach((st, k) => { if (!st.done) return; const nome = st.nome || e.nome; const kg = st.kg; /* campo vazio = sem carga (o ✓ já preenche com a sugestão; se ela apagou, não grava escondido) */ const dr = temDrop(e) ? dropsDe(st) : [], r1 = tempo(e.reps) || distancia(e.reps) ? null : st.reps !== '' ? repsSerie(st, dr.length > 0) : (repsAlvo(e.reps, k) || null); rows.push({ exercicio_id: st.nome ? st.eid : (e.nome === e.original ? (e.id || null) : null), exercicio_nome: nome, n: serieN(e, k), kg: kg === '' || semCarga(e) ? null : numero(kg), reps: dr.length && r1 != null ? r1 + dr.reduce((a, d) => a + (d.reps || 0), 0) : r1, ...(dr.length ? { drops: dr } : {}), ...(st.nome && st.nome !== e.nome ? { trocado_de: e.nome } : {}), feita: true }); })); // série de tempo não inventa reps; drop: reps = soma (12+8+6) e as quedas vão em "drops"
  return rows;
}
// Guardou na fila com sinal (4G travado, treino começado sem sinal): já tenta mandar, sem esperar ela fechar o app.
const novaFila = item => { const f = db.LS.get('fila', []); f.push({ uid: Date.now() + '-' + Math.random().toString(36).slice(2, 7), dono: S.perfil?.id || null, em: Date.now(), ...item }); db.LS.set('fila', f); if (navigator.onLine !== false) setTimeout(sincronizarFila, 1500); };
// Feedback do fim: é uma tela com rota (voltar funciona) e o que ela escreve fica salvo.
routes.fim = () => {
  clearInterval(clockIv); soltarTela(); encerrarTrabalho(); pararDescanso(); const s = S.sessao; if (!s) return go('home');
  if (s.pausadoEm) { s.inicio += Date.now() - s.pausadoEm; s.pausadoEm = null; }
  if (!s.fimEm) s.fimEm = Date.now();
  s.fb = s.fb || {}; s.descansoAte = null; salvaSessao();
  const dur = Math.max(0, Math.floor((s.fimEm - s.inicio) / 1000)), n = feitosCount(s);
  // Começou num dia e terminou em outro: pergunta em que dia conta (antes ia tudo pro dia seguinte e o sábado do desafio ficava em branco)
  const emF = Object.values(s.sets).flat().filter(x => x.done && x.feitaEm).map(x => x.feitaEm).sort((a, b) => a - b), d0 = emF.length && !s.registrarEm && diaLocal(emF[0]) !== diaLocal(s.fimEm) ? emF[0] : 0;
  if (d0 && !s.diaConta) { s.diaConta = 'ini'; salvaSessao(); }
  const nomeDia = d => diaLocal(d) === diaLocal(Date.now() - 86400000) ? t('ontem') : dataLocal(d, { weekday: 'long' });
  const diaBox = d0 ? `<div class="card" id="diaBox"><b>${t('Você começou esse treino {dia}. Em que dia ele conta?', { dia: esc(nomeDia(d0)) })}</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn sm${s.diaConta === 'ini' ? '' : ' ghost'}" data-dc="ini" style="flex:1 1 120px;min-width:0">${esc(nomeDia(d0)).replace(/^./, c => c.toUpperCase())}</button><button type="button" class="btn sm${s.diaConta === 'fim' ? '' : ' ghost'}" data-dc="fim" style="flex:1 1 120px;min-width:0">${t('Hoje')}</button></div><p class="muted small" style="margin-top:6px">${t('Conta na sequência, na meta da semana e nos desafios do dia escolhido.')}</p></div>` : '';
  // Opcional (HIIT) não conta: fez todo o resto = "Mandou bem!", 7 de 7
  const obr = obrigatorios(s), nObr = obr.filter(i => completo(s, i)).length;

  // 5 opções em vez de 0 a 10 (crítica 25/11: 22 botões cansavam); guarda 2/4/6/8/10, igual a escala que o Igor já lê no painel
  const OPC = { esf: [['😌', t('Leve')], ['🙂', t('Médio')], ['😅', t('Puxado')], ['😤', t('Pesado')], ['🥵', t('No limite')]], nota: [['★', t('Ruim')], ['★', t('Fraco')], ['★', t('Bom')], ['★', t('Muito bom')], ['★', t('Amei')]] }; // nota: uma estrela por botão, acende até a escolhida (antes 1★ virava uma lasquinha e 5★ vazava)
  const escala = id => `<div class="scale5" id="${id}">${OPC[id].map(([ic, nm], j) => `<button type="button" data-v="${(j + 1) * 2}" class="${s.fb[id] === (j + 1) * 2 ? 'on' : ''}${id === 'nota' && s.fb[id] >= (j + 1) * 2 ? ' ate' : ''}" aria-label="${esc(nm)}"><span class="ic">${ic}</span><span>${nm}</span></button>`).join('')}</div>`;
  render(`<div class="view noTabs fx" style="padding-top:16px"><button class="back" id="volta" style="align-self:flex-start">‹ ${t('Voltar pro treino')}</button>
  ${s.dor?.length ? `<div class="card" style="border:1px solid var(--warn)"><b>⚠ ${t('Você anotou dor em {x}.', { x: esc(s.dor.map(tc).join(', ')) })}</b><p class="muted">${t('Vai junto com o seu recado pro Igor. Se quiser, conta mais embaixo.')}</p></div>` : ''}
  <div><p class="muted">${esc(nomeCurto(s.titulo))} · ${dur < 60 ? t('{n} s', { n: dur }) : t('{n} min', { n: Math.round(dur / 60) })} · ${t('{a} de {b}', { a: nObr, b: obr.length })}${opcFeito(s) ? ' + ' + t('opcional ✓') : opcMeio(s) ? ' + ' + t('opcional pela metade') : ''}</p><h1>${nObr >= obr.length ? t('Mandou bem!') : nObr && dur >= 600 ? t('Boa! {a} de {b} feitos', { a: nObr, b: obr.length }) : t('Falta enviar · {a} de {b} feitos', { a: nObr, b: obr.length })}</h1>${nObr >= obr.length && !curto(obr.length, dur) ? '' : `<div class="card" style="border:1.5px solid var(--accent);margin-top:8px"><p style="font-weight:600">${nObr >= obr.length ? t('Treino com menos de 10 min não pontua nem conta no desafio e no ranking, mas fica no seu histórico.') : ptsTreino(nObr, obr.length, dur) ? t(natalConta() ? 'Você ganha +{n} pontos pelo que fez e ele já conta no Desafio de Natal 🎄. Completo vale 50 e conta na meta da semana: dá pra voltar e terminar.' : 'Você ganha +{n} pontos pelo que fez. Completo vale 50 e conta no desafio e na meta da semana: dá pra voltar e terminar.', { n: ptsTreino(nObr, obr.length, dur) }) : (dur < 600 ? t('Treino com menos de 10 min não pontua, mas fica no seu histórico. Completo vale 50 pontos e conta no desafio: dá pra voltar e terminar.') : t('Sem nenhum exercício completo não pontua, mas fica no seu histórico. Completo vale 50 pontos e conta no desafio: dá pra voltar e terminar.'))}</p><p class="muted small mt">${t('Só fica registrado quando você tocar em Enviar, lá embaixo.')}</p></div>`}</div>
  ${diaBox}<div id="esfBox"><label class="l">${t('Quanto cansou?')}</label>${escala('esf')}</div>
  <div id="notaBox"><label class="l">${t('Curtiu o treino?')}</label>${escala('nota')}</div>
  <div class="field"><label class="l" for="fb">${t('Quer falar algo pro Igor? (opcional)')}</label><textarea class="input" id="fb" placeholder="${t('Senti a lombar no búlgaro... / Tá leve, pode subir carga...')}">${esc(s.fb.txt || '')}</textarea></div>
  <p class="err" id="e" hidden>${t('Falta responder: Quanto cansou? e Curtiu o treino? ↑')}</p>
  <button class="btn" id="env">${t('Enviar e gerar meu card')}</button><p class="muted center small">${t('O Igor vê isso no painel dele e te responde aqui no app.')}</p></div>`);
  $$('.scale5').forEach(sc => sc.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; $$('button', sc).forEach(x => x.classList.remove('on')); b.classList.add('on'); if (sc.id === 'nota') $$('button', sc).forEach(x => x.classList.toggle('ate', +x.dataset.v <= +b.dataset.v)); s.fb[sc.id] = +b.dataset.v; salvaSessao(); sc.classList.remove('falta'); if ($('#esf .on') && $('#nota .on')) $('#e').hidden = true; });
  $('#fb').oninput = () => { s.fb.txt = $('#fb').value; salvaSessao(); };
  $$('#diaBox [data-dc]').forEach(b => b.onclick = () => { s.diaConta = b.dataset.dc; salvaSessao(); $$('#diaBox [data-dc]').forEach(x => x.classList.toggle('ghost', x !== b)); });
  $('#volta').onclick = () => go('sessao');
  $('#env').onclick = async () => {
    if (!$('#esf .on') || !$('#nota .on')) { // diz qual falta e leva até ela
      const falta = !$('#esf .on') ? 'esf' : 'nota'; $('#e').textContent = !$('#esf .on') && !$('#nota .on') ? t('Falta responder: Quanto cansou? e Curtiu o treino? ↑') : falta === 'esf' ? t('Falta responder: Quanto cansou? ↑') : t('Falta responder: Curtiu o treino? ↑');
      $('#e').hidden = false; $$('.scale5').forEach(x => x.classList.toggle('falta', !$('.on', x))); $('#' + falta + 'Box').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    $('#env').disabled = true; $('#env').textContent = t('Enviando…');
    const dor = s.dor?.length ? `⚠ dor: ${s.dor.join(', ')}` : ''; // em português pro Igor, em qualquer idioma do app
    // Recorde: carga maior que a melhor da última vez (a gente comemora no card)
    const recordes = s.exs.map((e, i) => { const mx = Math.max(0, ...s.sets[i].filter((x, k) => x.done && bateuMeta(x.reps, e.reps, k)).map(x => numero(x.kg) || 0)); return !semCarga(e) && e.ultima?.kg && mx > +e.ultima.kg ? `${e.nome} ${dec(mx)} kg` : null; }).filter(Boolean).slice(0, 3);
    const pontos = await enviarSessao(s, { esforco: +$('#esf .on').dataset.v, nota: +$('#nota .on').dataset.v, comentario: [$('#fb').value.trim(), dor].some(Boolean) && [$('#fb').value.trim(), dor, s.nPausas ? `⏸ ${s.nPausas} ${s.nPausas > 1 ? 'pausas' : 'pausa'}${s.pausaMax >= 30 * 60000 ? ` (a maior de ${durHM(s.pausaMax)}${d0 ? ', começou ' + new Date(d0).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : ''})` : ''}` : '', (f => f.length ? 'faltou: ' + f.join(', ') : '')(obrigatorios(s).filter(i => !completo(s, i)).map(i => s.exs[i].nome))].filter(Boolean).join(' · ') || null }); // pro Igor (em português): interrupções e o que faltou, junto do que ela escreveu (sem texto dela não vira feedback pra responder)
    const esfN = +$('#esf .on').dataset.v;
    { const notaN = +$('#nota .on').dataset.v, wk = isoWeek(new Date()), feitasSem = (S.sessoes || []).filter(x => x.finalizada_em && isoWeek(new Date(x.finalizada_em)) === wk && treinoCompleto(x)).length + (nObr >= obr.length ? 1 : 0);
      if (pontos && (notaN >= 10 || feitasSem === (S.perfil?.dias_semana || 4))) setTimeout(pedirAvaliacao, 2500); } // 5 estrelas ou fechou a semana agora: pede a nota da loja
    // Volume do treino = soma de kg × reps das séries feitas (sem peso não entra); compara com a última vez desse mesmo treino
    const vol = Math.round(s.exs.reduce((a, e, i) => a + (semCarga(e) ? 0 : s.sets[i].filter(x => x.done).reduce((b, x) => b + (numero(x.kg) || 0) * (numero(x.reps) || 0), 0)), 0));
    const vCompleto = nObr >= obr.length, vh = db.LS.get('volHist', {}), vk = (S.perfil?.id || '') + '|' + s.titulo + (s.express ? '|express' : ''), volAnt = vCompleto ? vh[vk] || null : null; if (vol > 0 && vCompleto) { vh[vk] = vol; db.LS.set('volHist', vh); } // só compara treino inteiro com treino inteiro (Express com Express)
    const ehCard = e => /hiit|cardio/i.test(e.nome) || !!intervalosDe(e) || /hiit/i.test(s.titulo || ''); // HIIT do programa (circuito em casa) também é cardio
    go('card', JSON.stringify({ sid: s.local ? null : s.id, ini: s.inicio, fimEm: s.fimEm, kcal: K.kcalFeito(S.perfil, Math.max(1, Math.round(dur / 60)), esfN, { hiit: s.exs.some((e, i) => ehCard(e) && completo(s, i)) }), titulo: s.titulo, min: Math.max(1, Math.round(dur / 60)), seg: Math.round(dur), ex: nObr, total: obr.length, series: seriesFeitas(s), completo: nObr >= obr.length && !curto(obr.length, dur), quando: s.registrarEm || diaDoTreino(s, s.fimEm || Date.now()), recordes, pontos, vol, volAnt, express: !!s.express, hiit: s.exs.some((e, i) => ehCard(e) && s.sets[i].some(x => x.done)) }));
    if (!pontos) toast(navigator.onLine === false ? t('Sem internet agora, mas tá guardado no celular. Envio sozinha quando o sinal voltar.') : t('Sem conexão com o servidor agora (internet lenta ou Wi-Fi sem internet): tá guardado no celular e eu envio sozinha.'));
  };
};
// Treino pausado no domingo à noite e terminado na segunda: conta no dia em que ela fez a maioria das séries.
function diaDoTreino(s, fim) {
  const em = Object.values(s.sets).flat().filter(x => x.done && x.feitaEm).map(x => x.feitaEm).sort((a, b) => a - b);
  if (!em.length) return fim;
  // Virou o dia no meio (pausou sábado à noite, terminou domingo): ela escolhe no fim em que dia conta (19/12, Renata/Carla)
  if (s.diaConta === 'fim') return fim;
  if (s.diaConta === 'ini') { const d0 = diaLocal(em[0]); return Math.max(...em.filter(x => diaLocal(x) === d0)); }
  const meio = em[Math.floor(em.length / 2)], dia = diaLocal(meio);
  return dia === diaLocal(fim) ? fim : Math.max(...em.filter(x => diaLocal(x) === dia));
}
// Manda o treino pro banco (ou pra fila, sem sinal). As séries substituem as que já estiverem lá: reenviar nunca duplica.
// STRAVA --------------------------------------------------------------------------------
// Ligar uma vez; ao finalizar o treino o app lança a atividade lá (Musculação). Os tokens ficam só no servidor.
// RELÓGIO NO TREINO: FC média, FC máxima e kcal medidas pelo relógio no horário do treino --------------------
// Apple Watch (app Saúde) e Android (Health Connect) são lidos no celular; o Garmin chega pelo servidor (função garmin).
const PLAT = () => window.Capacitor?.getPlatform?.();
const SAUDE = () => (NATIVO && ['ios', 'android'].includes(PLAT()) && window.Capacitor?.Plugins?.Relogio?.lerTreino && window.Capacitor.Plugins.Relogio)
  || (/[?&]demo/.test(location.search) && db.LS.get('saudeDemo') && saudeFake) || null;
const saudeFake = { disponivel: async () => ({ android: true, healthConnect: 'ok', permissao: !!db.LS.get('saudeDemoOk') }), permitir: async () => { db.LS.set('saudeDemoOk', true); return { permissao: true }; }, lerTreino: async () => ({ fc: 138, fc_max: 171, kcal: 412 }), lerTreinosDoDia: async () => { const h = new Date(); h.setHours(6, 40, 0, 0); return { treinos: [{ id: 'hc-demo-1', tipo: 'corrida', nome: null, inicio: h.toISOString(), seg: 1500, km: 3.4, kcal: 231, fc: 151, aparelho: 'Galaxy Watch' }, { id: 'hc-demo-2', tipo: 'musculacao', inicio: new Date(h.getTime() - 3600e3).toISOString(), seg: 3000, km: 0, kcal: 300, fc: 120 }] }; } };
const nomeRelogio = r => ({ garmin: 'Garmin', apple: 'Apple Watch', android: t('relógio') })[r] || t('relógio');
async function lerRelogio(sid, ini, fim) {
  const P = SAUDE();
  if (P && db.LS.get('saude_on', false)) {
    try { const x = await P.lerTreino({ inicio: new Date(ini).toISOString(), fim: new Date(fim).toISOString() });
      if (x?.fc > 0) { const v = { fc_media: x.fc, fc_max: x.fc_max || null, kcal_relogio: x.kcal || null, relogio: PLAT() === 'ios' ? 'apple' : 'android' }; db.salvarRelogio?.(sid, v).catch(() => {}); return v; } } catch { /* sem permissão ou sem dado: tenta o Garmin */ }
  }
  if (db.garmin && db.LS.get('garmin_on', false)) {
    try { const x = await db.garmin.treino(sid); if (x?.fc) return { fc_media: x.fc, fc_max: x.fc_max || null, kcal_relogio: x.kcal || null, relogio: 'garmin' }; } catch { /* chega depois pelo servidor */ }
  }
  return null;
}
const linhaRelogio = v => `❤️ ${t('{n} bpm médio', { n: v.fc_media })}${v.fc_max ? ' · ' + t('máx {n}', { n: v.fc_max }) : ''}${v.kcal_relogio ? ' · 🔥 ' + t('{n} kcal', { n: v.kcal_relogio }) : ''}`;
async function medirRelogio(d) {
  if (!SAUDE() && !db.LS.get('garmin_on', false)) return;
  const v = await lerRelogio(d.sid, d.ini, d.fimEm); if (!v || rotaAtual !== 'card' || $('#rlgFim')) return;
  const alvo = $('.view .share'); if (!alvo) return;
  // Com o gasto medido no pulso, o número grande passa a ser o do relógio (sem "~"): nada de dois números diferentes na tela
  if (v.kcal_relogio) { const k = `${num(v.kcal_relogio)}<small> kcal ⌚</small>`, kb = $('#kcalBig'); if (kb) kb.innerHTML = k; else $('.view .hero .row.wrap .big')?.insertAdjacentHTML('afterend', `<div class="big" id="kcalBig" style="font-size:1.875rem">${k}</div>`); }
  alvo.insertAdjacentHTML('afterend', `<div class="card" id="rlgFim"><b>⌚ ${t('Medido pelo {x}', { x: nomeRelogio(v.relogio) })}</b><p style="font-weight:600;margin-top:4px">${linhaRelogio(v)}</p><p class="muted small">${t('Gasto real do seu treino de hoje, medido no seu pulso.')}</p></div>`);
}
// Treinos dos últimos 3 dias sem batimento: o relógio pode ter sincronizado depois (Garmin manda pelo servidor sozinho)
async function completarRelogio(sessoes) {
  if (!SAUDE() || !db.LS.get('saude_on', false) || !db.salvarRelogio) return;
  const desde = Date.now() - 3 * 86400000, feitos = db.LS.get('rlgTentou', {});
  for (const x of (sessoes || []).filter(x => x.id && x.finalizada_em && x.iniciada_em && !x.relogio && new Date(x.finalizada_em).getTime() > desde && !feitos[x.id]).slice(0, 4)) {
    feitos[x.id] = 1; await lerRelogio(x.id, x.iniciada_em, x.finalizada_em);
  }
  db.LS.set('rlgTentou', Object.fromEntries(Object.entries(feitos).slice(-40)));
}
async function cartaoRelogio() {
  const box = $('#rlg'); if (!box) return;
  const P = SAUDE(), plat = P === saudeFake ? 'android' : PLAT();
  let gm = null; if (db.garmin) try { gm = await db.garmin.status(); db.LS.set('garmin_on', !!gm.conectado); } catch { /* sem sinal */ }
  let sd = null; if (P) try { sd = await P.disponivel(); } catch { /* sem suporte */ }
  if (!$('#rlg')) return;
  const ligado = !!db.LS.get('saude_on', false) && (plat === 'ios' || sd?.permissao);
  // Sem acesso ao app Saúde/Health Connect (navegador ou app da loja desatualizado): mostra o Apple Watch/relógio Android
  // mesmo assim, explicando o que fazer (Igor 30/11: no iPhone da aluna só aparecia o Garmin)
  const iosUA = /iPhone|iPad|iPod/.test(navigator.userAgent) || PLAT() === 'ios', andUA = /Android/i.test(navigator.userAgent);
  const semAcesso = (nome, sub, txt, url, bt) => `<div class="row between mt" style="gap:8px"><span><b>${nome}</b><span class="muted small" style="display:block">${sub}</span><span class="muted small" style="display:block">${txt}</span></span><a class="btn ghost sm" href="${url}" target="_blank" rel="noopener" style="width:auto">${bt}</a></div>`;
  const linhaSem = P ? '' : iosUA
    ? semAcesso('Apple Watch', t('pelo app Saúde'), NATIVO ? t('Atualiza o app na App Store pra ligar.') : t('Funciona no app do iPhone (App Store), não pelo navegador.'), 'https://apps.apple.com/br/app/id6833244242', NATIVO ? t('Atualizar') : t('Baixar o app'))
    : andUA ? semAcesso(t('Relógio Android'), 'Samsung, Xiaomi, Amazfit… ' + t('pelo Health Connect'), NATIVO ? t('Atualiza o app na Play Store pra ligar.') : t('Funciona no app do Android (Play Store), não pelo navegador.'), 'https://play.google.com/store/apps/details?id=br.com.igorsousa.team', NATIVO ? t('Atualizar') : t('Baixar o app'))
    : '';
  const linhaDev = !P ? linhaSem : plat === 'ios'
    ? `<div class="row between mt" style="gap:8px"><span><b>Apple Watch</b><span class="muted small" style="display:block">${t('pelo app Saúde')}</span></span>${ligado ? `<span class="pill good">${t('Ligado')}</span>` : `<button class="btn sm" id="rlgOn" style="width:auto">${t('Ligar')}</button>`}</div>`
    : sd?.healthConnect === 'ok' ? `<div class="row between mt" style="gap:8px"><span><b>${t('Relógio Android')}</b><span class="muted small" style="display:block">Samsung, Xiaomi, Amazfit… ${t('pelo Health Connect')}</span></span>${ligado ? `<span class="pill good">${t('Ligado')}</span>` : `<button class="btn sm" id="rlgOn" style="width:auto">${t('Ligar')}</button>`}</div>`
    : sd?.healthConnect === 'instalar' ? `<div class="mt"><b>${t('Relógio Android')}</b><p class="muted small">${t('Precisa do app Health Connect (grátis, do Google). O app do seu relógio manda os dados pra ele.')}</p><button class="btn sm mt" id="rlgOn" style="width:100%">${t('Instalar Health Connect')}</button></div>` : '';
  const linhaGm = !gm?.configurado ? '' : `<div class="row between mt" style="gap:8px"><span><b>Garmin</b><span class="muted small" style="display:block">${gm.conectado ? t('treinos chegam sozinhos depois que o relógio sincroniza') : t('musculação e corrida chegam sozinhas')}</span></span>${gm.conectado ? `<span class="pill good">${t('Conectado')}</span>` : `<button class="btn sm" id="rlgGm" style="width:auto">${t('Conectar')}</button>`}</div>`;
  const corpoR = `<p class="muted">${t('Treina com o relógio no pulso e, quando finalizar, o app mostra seu batimento e o gasto real do treino. O app só lê esses dados, não muda nada no relógio.')}</p>${linhaSem && !P ? `<p class="muted small mt">${t('Sem relógio? Não precisa de nada: o app que você usa já tem tudo do treino.')}</p>` : ''}${linhaDev}${linhaGm}${!linhaDev && !linhaGm ? `<p class="muted small mt">${t('Pra ler o relógio, usa o app Igor Sousa Team baixado da loja.')}</p>` : ''}`;
  // Quem nunca ligou relógio vê o card recolhido (05/12: "Baixar o app" fazia a aluna sem relógio achar que estava no app errado)
  box.innerHTML = ligado || gm?.conectado ? `<b style="font-size:0.9375rem">⌚ ${t('Relógio')}</b>${corpoR}` : `<details class="rlg-d"><summary class="row between" style="min-height:44px;cursor:pointer"><b style="font-size:0.9375rem">⌚ ${t('Usa relógio?')}</b><span class="muted small">Apple Watch, Garmin… ▾</span></summary>${corpoR}</details>`;
  // Garmin direto no Perfil (antes só na tela da Corrida: quem só faz musculação não achava onde conectar)
  const gb = $('#rlgGm'); if (gb) gb.onclick = async () => {
    gb.disabled = true; db.LS.set('voltaPerfil', Date.now()); // a Garmin devolve pro começo do app: volta pro Perfil (05/12)
    const volta = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', volta); if ($('#rlg')) cartaoRelogio(); };
    document.addEventListener('visibilitychange', volta);
    try { const { url } = await db.garmin.url(); location.href = url; } catch { gb.disabled = false; document.removeEventListener('visibilitychange', volta); toast(t('Não deu pra abrir a Garmin agora. Tenta de novo.'), true); }
  };
  const on = $('#rlgOn'); if (on) on.onclick = async () => {
    on.disabled = true;
    try {
      if (plat === 'ios') { await P.lerTreino({ inicio: new Date(Date.now() - 3600000).toISOString(), fim: new Date().toISOString() }); db.LS.set('saude_on', true); toast(t('Relógio ligado ✓')); }
      else { const r = await P.permitir(); if (r?.permissao) { db.LS.set('saude_on', true); toast(t('Relógio ligado ✓')); } else toast(t('Sem a permissão o app não consegue ler o relógio.'), true); }
    } catch (e) { if (e?.code !== 'INSTALAR') toast(t('Não deu pra ligar agora. Tenta de novo.'), true); }
    cartaoRelogio();
  };
}
async function cartaoStrava() {
  const box = $('#stv'); if (!box) return;
  const pinta = (html) => { if ($('#stv')) $('#stv').innerHTML = `<div class="row between"><b style="font-size:0.9375rem">Strava</b>${html.pill || ''}</div>${html.corpo}`; };
  let st = null; try { st = await db.strava.status(); db.LS.set('strava_on', !!st.conectado); } catch { /* sem sinal: mostra o último estado */ }
  if (!st) return pinta({ corpo: `<p class="muted">${t('Sem internet agora. Volta aqui com sinal pra ver o Strava.')}</p>` });
  if (!st.configurado) return pinta({ corpo: `<p class="muted">${t('O Igor ainda tá ligando o Strava. Em breve você conecta por aqui.')}</p>` });
  if (!st.conectado) {
    pinta({ corpo: `<p class="muted">${t('Quando você finalizar o treino, ele já aparece no seu Strava. Você autoriza uma vez e pode desligar quando quiser.')}</p><button class="btn sm" id="stvOn" style="margin-top:8px">${t('Conectar com Strava')}</button>` });
    $('#stvOn').onclick = async () => { const b = $('#stvOn'); b.disabled = true; try { const { url } = await db.strava.url(); location.href = url; } catch (e) { b.disabled = false; toast(e?.codigo === 'nao_configurado' ? t('O Igor ainda tá ligando o Strava. Em breve você conecta por aqui.') : t('Não deu pra conectar o Strava agora. Tenta de novo.'), true); } };
    return;
  }
  const auto = db.LS.get('strava_auto', true);
  pinta({ pill: `<span class="pill good">${t('Conectado')}</span>`, corpo: `<p class="muted">${t('Conectado como {x}.', { x: esc(st.atleta || 'Strava') })}</p><label class="row" style="gap:8px;margin-top:8px"><input type="checkbox" id="stvAuto" ${auto ? 'checked' : ''}> <span class="small">${t('Lançar meus treinos no Strava quando eu finalizar')}</span></label><p class="muted small">${t('Se o seu relógio já manda a musculação pro Strava, desliga aqui pra não duplicar.')}</p><button class="btn ghost sm" id="stvOff" style="margin-top:8px;width:auto">${t('Desconectar')}</button>` });
  $('#stvAuto').onchange = e => db.LS.set('strava_auto', e.target.checked);
  $('#stvOff').onclick = async () => { try { await db.strava.desconectar(); db.LS.set('strava_on', false); toast(t('Strava desconectado.')); cartaoStrava(); } catch { toast(t('Não deu pra desconectar agora. Tenta de novo.'), true); } };
}
// Lança o treino finalizado no Strava (se ela conectou e deixou ligado). Silencioso: nunca atrapalha o fim do treino.
function lancarNoStrava(s, patch) {
  if (DEMO && !db.strava) return; if (!db.LS.get('strava_on', false) || !db.LS.get('strava_auto', true)) return;
  const d = new Date(s.inicio), z = n => String(n).padStart(2, '0');
  const inicio = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
  db.strava.enviar({ chave: String(s.chave || s.id), titulo: nomeTreino(s.titulo), inicio, duracao_s: patch.duracao_s, descricao: `${patch.exercicios_feitos}/${patch.exercicios_total} exercícios · Igor Sousa Team 💪` }).catch(e => { if (e?.codigo === 'reconectar' || e?.codigo === 'nao_conectado') db.LS.set('strava_on', false); });
}
// Corrida feita só com o celular (treino guiado) também vai pro Strava, como corrida com tempo e km (sem mapa).
// Corrida que veio do relógio não vai: o Garmin/Apple já manda pro Strava pela ligação da própria aluna (e evita duplicar).
function lancarCorridaNoStrava(s, seg, quando, km, nomePt) {
  if (!db.strava || !db.LS.get('strava_on', false) || !db.LS.get('strava_auto', true)) return;
  const fim = quando ? new Date(quando) : new Date(), d = new Date(fim.getTime() - seg * 1000), z = n => String(n).padStart(2, '0');
  const inicio = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
  db.strava.enviar({ chave: 'corrida-' + s.id + '-' + d.toISOString().slice(0, 16), tipo: 'corrida', titulo: 'Corrida · ' + nomePt, inicio, duracao_s: seg, distancia_m: Math.round((km || 0) * 1000), descricao: (s.desc ? s.desc + '\n' : '') + 'Planilha de corrida · Igor Sousa Team 🏃' }).catch(e => { if (e?.codigo === 'reconectar' || e?.codigo === 'nao_conectado') db.LS.set('strava_on', false); });
}
async function enviarSessao(s, fb) {
  s.enviada = true; salvaSessao();
  const fim = s.fimEm || s.pausadoEm || s.ult || Date.now();
  const obr = obrigatorios(s), obrT = obr.length ? obr : s.exs.map((e, i) => i);
  const patch = { duracao_s: Math.max(0, Math.floor((fim - s.inicio) / 1000)), exercicios_feitos: obrT.filter(i => completo(s, i)).length, exercicios_total: obrT.length, esforco: fb.esforco ?? null, nota: fb.nota ?? null, comentario: [s.express ? '⚡ Express' : '', fb.comentario || ''].filter(Boolean).join(' · ') || null, finalizada_em: new Date(s.registrarEm || diaDoTreino(s, fim)).toISOString() };
  const series = seriesDaSessao(s); let pontos = true, seriesOk = false;
  const item = () => ({ s: { titulo: s.titulo, treino_id: s.treino_id, programa_treino_id: s.programa_treino_id || null, total: s.exs.length }, sid: s.local ? null : s.id, seriesOk, series, patch });
  try {
    if (s.local) { novaFila(item()); pontos = false; }
    else {
      // 4G lento: espera no máximo 6 s; depois guarda na fila e segue pro card (antes ficava até 24 s em "Enviando…").
      // Se a chamada lenta chegar depois, o reenvio não duplica (séries substituem, finalizar atualiza a mesma sessão).
      const envia = (async () => { await comLimite(db.salvarSeries(s.id, series), 12000); seriesOk = true; await comLimite(db.finalizarSessao(s.id, patch), 12000); limpaFresco(); })();
      const r = await Promise.race([envia.then(() => 'ok'), new Promise(res => setTimeout(() => res('lento'), 6000))]);
      if (r === 'lento') { pontos = false; novaFila(item()); envia.then(() => db.LS.set('fila', db.LS.get('fila', []).filter(x => x.sid !== s.id))).catch(() => {}); }
    }
  } catch (er) { pontos = false; novaFila(item()); }
  lancarNoStrava(s, patch);
  // 12/12 (Júlia, Renata, Bia): o HIIT/cardio do fim do treino conta no cardio do Desafio de Natal (o banco só via sessão com "HIIT" no título)
  try { if (N.noAr() && db.LS.get('natalSt', null)?.inscrita && !/corrida|spin|hiit|hyrox|cardio|esteira|bike/i.test(s.titulo || '')) {
    const seg = s.exs.reduce((a, e, i) => a + (/hiit|cardio|esteira|bike|bicicleta|escada|el[ií]ptico|corrida|caminhada|transport|remo|spinning/i.test(e.nome) && tempo(e.reps) ? (s.sets[i] || []).filter(x => x.done).reduce((b, x) => b + (x.seg || 0), 0) : 0), 0);
    if (seg >= 60) natalMarca('cardio', Math.round(seg / 60), 'hiit').then(x => { if (x && !x.pendente) db.LS.set('natalSt', x); }).catch(() => {}); } } catch { /* nunca atrapalha o envio do treino */ }
  if (S.sessao === s) { S.sessao = null; db.LS.del('sessao'); }
  S.sessoes = null; limpaFresco();
  return pontos;
}
// Envia o que ficou guardado sem sinal. Uma de cada vez, sem duplicar: cada item sai da fila assim que sobe,
// e a sessão já criada no banco é reaproveitada (não cria outra).
let sincronizando = false;
const erroDeRede = er => /fetch|network|Failed|lento|timeout|offline|load failed/i.test(String(er?.message || er || ''));
async function sincronizarFila() {
  if (sincronizando || !S.perfil || S.perfil.role === 'admin' || navigator.onLine === false) return; sincronizando = true; let enviados = 0, evs = 0, velhos = 0, natalEnv = 0, ptsEnv = 0; let L = p => comLimite(p, 15000); // Wi-Fi sem internet: chamada pendurada não trava a fila pra sempre
  const atualiza = (uid, patch) => db.LS.set('fila', db.LS.get('fila', []).map(x => x.uid === uid ? { ...x, ...patch } : x));
  try {
    // Item sem dono (versão antiga do app) fica com quem está logado agora
    db.LS.set('fila', db.LS.get('fila', []).map((x, j) => ({ ...x, uid: x.uid || 'u' + Date.now() + j, dono: x.dono || S.perfil.id })));
    for (const it0 of db.LS.get('fila', []).filter(x => x.dono === S.perfil.id)) {
      const it = db.LS.get('fila', []).find(x => x.uid === it0.uid); if (!it) continue;
      const lim = 15000 * 2 ** Math.min(it.lentas || 0, 2); L = p => comLimite(p, lim); // 4G que conecta mas é lento: cada volta espera mais (15 → 30 → 60 s), senão nunca sobe
      try {
        if (it.tipo === 'pontos') { await L(db.registrarPontos(S.perfil.id, it.motivo, it.pontos, it.ref)); limpaFresco(); ptsEnv += +it.pontos || 0; }
        else if (it.tipo === 'natal') { try { const r = await L(db.natalMarcar(it.meta, it.min || null, it.ct || null, it.dia, it.ref || null)); if (r) db.LS.set('natalSt', r); natalEnv++; } catch (er) { if (erroDeRede(er)) throw er; /* fora do período / não inscrita: sai da fila */ } }
        else if (it.tipo === 'presencial') { const f = await idb('readonly', st => st.get(it.idb)).catch(() => null); if (f) await L(db.registrarPresencial(S.perfil.id, f, new Date(it.quando))); idb('readwrite', st => st.delete(it.idb)).catch(() => {}); enviados++; }
        else if (it.tipo === 'evolucao') {
          const fotos = (await idb('readonly', st => st.get(it.idb)).catch(() => null)) || {};
          await L(db.salvarEvolucao(S.perfil.id, it.row, fotos)); limpaFresco();
          if (it.pontos) await db.registrarPontos(S.perfil.id, 'evolucao', 80, it.ref).catch(() => {});
          idb('readwrite', st => st.delete(it.idb)).catch(() => {}); evs++;
        } else {
          let sid = it.sid;
          if (!sid) { const sess = await L(db.iniciarSessao(S.perfil.id, { treino_id: it.s.treino_id || null, programa_treino_id: it.s.programa_treino_id || null, titulo: it.s.titulo, total: it.s.total || 0 })); sid = sess.id; atualiza(it.uid, { sid }); }
          if (!it.seriesOk) { await L(db.salvarSeries(sid, it.series || it.s.series || [])); atualiza(it.uid, { seriesOk: true }); }
          await L(db.finalizarSessao(sid, it.patch)); limpaFresco(); enviados++; if (!it.em || Date.now() - it.em > 90000) velhos++;
        }
        db.LS.set('fila', db.LS.get('fila', []).filter(x => x.uid !== it.uid));
      } catch (er) {
        if (erroDeRede(er)) { if (/lento/.test(String(er?.message))) atualiza(it.uid, { lentas: (it.lentas || 0) + 1 }); break; } // sem sinal: tenta tudo de novo depois, na mesma ordem
        // Erro do banco (ex.: o Igor republicou o treino e o id antigo sumiu): reenvia sem os ids, pelo nome, e segue pros próximos
        const s0 = it.s ? { ...it.s, treino_id: null, programa_treino_id: null } : it.s, series = (it.series || []).map(r => ({ ...r, exercicio_id: null }));
        atualiza(it.uid, { s: s0, series, sid: it.falhas ? null : it.sid, seriesOk: false, falhas: (it.falhas || 0) + 1 });
      }
    }
  } finally { sincronizando = false; }
  // 19/12 (Bia): diz também dos pontos que estavam esperando (story, registro do mês)
  if (enviados) { toast((velhos ? t('Treino feito sem sinal foi enviado ✓') : t('Registrado ✓')) + (ptsEnv ? ' ' + t('+{n} pts entraram.', { n: ptsEnv }) : '')); if (rotaAtual === 'home') routes.home(); }
  else if (ptsEnv) toast(t('+{n} pts que estavam esperando o sinal entraram ✓', { n: ptsEnv }));
  else if (evs) { toast(t('Registro do mês enviado ✓')); if (rotaAtual === 'evolucao') routes.evolucao(); }
  else if (natalEnv) { toast(t('Desafio de Natal atualizado ✓')); if (rotaAtual === 'natal') routes.natal(); else if (rotaAtual === 'home') routes.home(); }
}
// Enquanto tiver coisa na fila, tenta de novo de tempo em tempo e quando ela volta pro app (não só no evento "online").
setInterval(() => { if (db.LS.get('fila', []).some(daFila)) sincronizarFila(); }, 45000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db.LS.get('fila', []).some(daFila)) sincronizarFila(); });

// CARD -------------------------------------------------------------------------
routes.card = async (arg) => { try { ['800 54px "Barlow Condensed"', '500 30px Barlow', '700 48px Barlow'].forEach(f => document.fonts?.load(f)); } catch {} // fontes do story já carregam aqui: no toque, o compartilhar sai na hora (iPhone recusa se demorar)
  const d = JSON.parse(arg || '{}'); const sessoes = await sessoesComFila(S.perfil); const st = streakDias(sessoes);
  const semStory = !d.presencial && d.completo === false && !ptsTreino(d.ex, d.total, d.seg); // não pontuou (menos de 10 min / nada completo): card não vira story
  const data = dataLocal(d.quando || Date.now(), { day: 'numeric', month: 'short' }); // treino registrado depois: a data do dia em que ela treinou
  if (d.sid && d.ini && d.fimEm) setTimeout(() => medirRelogio(d), 50); // batimento e kcal do relógio (Garmin, Apple, Android) entram no card quando chegam
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button>${d.pontos !== false && d.completo === false ? (ptsTreino(d.ex, d.total, d.seg) ? `<span class="pill on">${t('+{n} pts', { n: ptsTreino(d.ex, d.total, d.seg) })}</span>` : `<span class="pill">${t('treino registrado')}</span>`) : d.pontos === false ? `<span class="pill quebra">${semStory ? t('envio quando a internet voltar') : t('pontos quando a internet voltar')}</span>` : `<span class="pill on">${t('+{n} pts', { n: 50 })}</span>`}</div>
  <div class="share"><div class="row between"><div class="logo sm">IGOR SOUSA <b>TEAM</b></div><span class="pill">${data}</span></div>
    <div><div class="logo" style="font-size:min(2.5rem,42px)">${!d.presencial && (d.ex === 0 || d.completo === false) ? t('Treino<br>registrado') : t('Treino<br>feito')} <b>✓</b></div><div class="row wrap" style="gap:6px 18px;margin-top:14px"><div class="big" style="font-size:1.875rem">${d.seg != null && d.seg < 60 ? '&lt;1' : (d.presencial ? '~' : '') + d.min}<small> ${t('min')}</small></div>${d.kcal ? `<div class="big" id="kcalBig" style="font-size:1.875rem">~${num(d.kcal)}<small> kcal</small></div>` : ''}${d.presencial ? `<div class="big" style="font-size:1.875rem">🤝<small> ${t('com o Igor')}</small></div>` : d.ex === 0 && d.series ? `<div class="big" style="font-size:1.875rem">${d.series}<small> ${tp(d.series, 'série', 'séries')}</small></div>` : `<div class="big" style="font-size:1.875rem">${d.completo === false && d.total && d.ex < d.total ? `${d.ex}/${d.total}` : d.ex}<small> ${tp(d.completo === false && d.total && d.ex < d.total ? d.total : d.ex, 'exercício', 'exercícios')}</small></div>`}${st.semanas > 0 ? `<div class="big" style="font-size:1.875rem;color:var(--accent-t)">🔥${st.semanas}<small> ${tp(st.semanas, 'semana seguida', 'semanas seguidas')}</small></div>` : ''}</div>
    <p class="muted mt small">${esc(primeiroNome(S.perfil.nome))} · ${esc(nomeCurto(d.titulo))}${d.express ? ' · ⚡ ' + t('Express') : ''} · ${esc(C.INSTAGRAM)}</p></div></div>
  ${!d.presencial && J.contaSelo(diaLocal(d.quando || Date.now()), d.seg, ptsTreino(d.ex, d.total, d.seg)) ? `<div class="card" id="ganhou8" style="border:1px solid var(--accent)"><b>🏅 ${t('Passei do dia 8')}</b><p class="muted">${J.ehDia(diaLocal(d.quando || Date.now())) ? t('Hoje muita gente largou. Você treinou, e vale 2 dias na dupla.') : t('O selo é seu: está no Perfil e no story.')}</p></div>` : ''}
  ${d.recordes?.length && d.completo !== false ? `<div class="card" style="border:1px solid var(--accent)"><b>🏆 ${tp(d.recordes.length, 'Recorde!', 'Recordes!')}</b><p class="muted">${esc(d.recordes.join(' · '))} · ${t('mais do que da última vez')}</p></div>` : ''}
  ${d.vol > 0 && d.completo !== false ? `<div class="card"><b>🏋️ ${t('Peso total levantado: {n} kg', { n: num(d.vol) })}</b><p class="muted">${d.volAnt && d.vol > d.volAnt ? t('+{n}% que da última vez nesse treino', { n: Math.round((d.vol - d.volAnt) / d.volAnt * 100) || 1 }) : d.volAnt ? t('Soma de tudo que você levantou hoje (peso × repetições).') : t('Soma de tudo que você levantou hoje (peso × repetições). Da próxima vez a gente compara.')}</p></div>` : ''}
  ${semStory ? `<div class="card"><p style="font-weight:600">${d.total && d.ex >= d.total ? t('Feito inteiro ✓ e ficou no seu histórico. Treino com menos de 10 min não pontua (regra do time): da próxima, com 10 min ou mais, vale 50 pontos e dá um card pro story 💪') : t('Ficou no seu histórico 💪 Da próxima, com 10 min ou mais já pontua, mesmo sem terminar.')}</p></div><div class="row"><button class="btn sm" style="flex:1" data-go="home">${t('Voltar pro início')}</button><button class="btn ghost sm" style="flex:1" data-go="evolucao">${t('Minha evolução')}</button></div>` : `${natalConta() && !d.presencial && (d.seg == null || d.seg >= 600) && !/corrida|spin|hyrox/i.test(d.titulo || '') ? `<p class="small center" style="color:var(--accent-t);font-weight:600">🎄 ${t('Conta no Desafio de Natal ✓')}</p>` : ''}<div class="row"><button class="btn sm" style="flex:1" id="share">${t('Postar no story')}</button><button class="btn ghost sm" style="flex:1" data-go="evolucao">${t('Minha evolução')}</button></div>
  <button class="btn ghost sm" id="shareFoto">📸 ${t('Story com a sua foto de fundo')}</button>`}
  ${db.mural ? `<button class="btn ghost sm" data-go="mural" data-arg="postar">📣 ${t('Postar no mural do time')}</button>` : ''}
  ${d.titulo === 'Cardio 20 min' || d.hiit || d.express || d.ex === 0 || d.completo === false ? '' : `<button class="btn ghost sm" data-go="assistente" data-arg='${esc(JSON.stringify({ pergunta: t('Me passa um cardio de 20 minutos pra fazer agora'), contexto: 'Ela acabou de terminar o ' + (d.titulo || 'treino') + '.', enviar: true, cardio: true }))}'>🔥 ${t('Quer um cardio de 20 min agora?')}</button>`}
  ${A.lembreteSuportado() && !A.lembreteLigado() && Notification.permission === 'default' && !db.LS.get('lembretePerg') ? `<div class="card" id="lemb"><b style="font-size:0.9375rem">🔔 ${t('Quer que eu te lembre se passar uns dias sem treinar?')}</b><p class="muted">${t('Um aviso carinhoso, sem cobrança. Dá pra desligar no Perfil.')}</p><div class="row mt"><button class="btn ghost sm" id="lembN" style="flex:1">${t('Agora não')}</button><button class="btn sm" id="lembS" style="flex:1">${t('Quero')}</button></div></div>` : ''}
  ${semStory ? '' : `<p class="muted center small">${t('Cada story é um convite pra sua amiga entrar no time.')}</p>${amigaBtn(S.perfil)}`}</div>`, 'home');
  if ($('#lemb')) { $('#lembN').onclick = () => { db.LS.set('lembretePerg', Date.now()); $('#lemb').remove(); }; $('#lembS').onclick = async () => { db.LS.set('lembretePerg', Date.now()); const r = await A.ligarLembrete(); $('#lemb')?.remove(); toast(msgLembrete(r)); }; }
  // Story fala o grupo do treino ("Quadríceps"), não só "Treino A"; em cima, o recorde ou o treino da semana
  const dadosCard = () => {
    const tr = (S.plano?.treinos || []).find(x => d.titulo === `Treino ${x.letra}`), wk = isoWeek(new Date(d.quando || Date.now()));
    const nSem = sessoes.filter(x => isoWeek(new Date(x.finalizada_em)) === wk && treinoCompleto(x) && /^Treino [A-Z]$/.test(x.titulo || '')).length;
    const destaque = !d.presencial && J.contaSelo(diaLocal(d.quando || Date.now()), d.seg, ptsTreino(d.ex, d.total, d.seg)) ? '🏅 ' + t('Passei do dia 8') : d.recordes?.length ? '🏆 ' + d.recordes[0] : d.completo !== false && tr && nSem ? t('{n}º treino da semana', { n: nSem }) : '';
    return { nome: primeiroNome(S.perfil.nome), titulo: tr?.nome ? `${nomeTreino(d.titulo)} · ${tr.nome}` : nomeCurto(d.titulo), minutos: d.seg != null && d.seg < 60 ? '<1' : d.min, exercicios: d.ex, series: d.series, streak: st.semanas, data, insta: C.INSTAGRAM, completo: d.completo !== false, total: d.total, destaque, ...(d.presencial ? { minutos: '~' + d.min, stat2: ['🤝', t('com o Igor')], rotulo: t('TREINO|FEITO') } : {}) };
  };
  // As duas imagens já saem prontas enquanto ela olha a tela: no toque, o compartilhar/salvar é imediato (senão o Android recusa)
  // Desenha as artes logo depois que a tela aparece (no celular lento o "Treino registrado ✓" vinha só depois de ~0,5 s travado); o toque usa a pronta
  const pre = { jpg: null, png: null }, gera = () => { if (!pre.jpg && $('#share')) pre.jpg = cardImagem({ ...dadosCard(), modo: 'blob' }).catch(() => null); if (!pre.png && $('#shareFoto')) pre.png = cardImagem({ ...dadosCard(), transparente: true, modo: 'blob' }).catch(() => null); };
  (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(gera, { timeout: 1200 });
  if ($('#shareFoto')) $('#shareFoto').onclick = async () => {
    const bt = $('#shareFoto'), rot = bt.textContent; if (bt.disabled) return; bt.disabled = true; bt.textContent = t('Gerando imagem…');
    gera(); let blob = null; try { blob = (await pre.png) || await cardImagem({ ...dadosCard(), transparente: true, modo: 'blob' }); } catch {} finally { if (document.body.contains(bt)) { bt.disabled = false; bt.textContent = rot; } }
    if (!blob) return toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true);
    artePorCima(blob);
  };
  if ($('#share')) $('#share').onclick = async () => {
    const bt = $('#share'), rot = bt.textContent; if (bt.disabled) return; bt.disabled = true; bt.textContent = t('Gerando imagem…');
    gera(); let r; try { const pronto = await pre.jpg; r = await cardImagem({ ...dadosCard(), pronto }); } catch { r = 'erro'; } finally { if (document.body.contains(bt)) { bt.disabled = false; bt.textContent = rot; } }
    if (r === 'erro') return toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true);
    if (r === 'cancel') return;
    pontosStory(r);
  };
};

// Story com a foto dela (26/11): no Android a arte sem fundo não salvava na galeria e no WhatsApp/Instagram ficava com fundo preto.
// Agora ela escolhe a foto aqui e o app junta foto + arte numa imagem só, que vai pro story como uma imagem normal.
async function juntaFotoArte(foto, arte) {
  const abre = b => new Promise((ok, err) => { const u = URL.createObjectURL(b), im = new Image(); im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = err; im.src = u; });
  const [f, a] = await Promise.all([abre(foto), abre(arte)]), W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), k = Math.max(W / f.naturalWidth, H / f.naturalHeight), fw = f.naturalWidth * k, fh = f.naturalHeight * k;
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.drawImage(f, (W - fw) / 2, (H - fh) / 2, fw, fh); // foto cobrindo a tela toda (como o story)
  const g = x.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H); // escurece embaixo pra arte ler bem
  const aw = W * 0.86, ah = a.naturalHeight * aw / a.naturalWidth; x.drawImage(a, (W - aw) / 2, H - ah - 150, aw, ah); // arte embaixo, rosto dela livre em cima
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
}
function artePorCima(blob) {
  const url = URL.createObjectURL(blob), podeCopiar = !/Android/i.test(navigator.userAgent) && !!(navigator.clipboard?.write && window.ClipboardItem);
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px;margin-top:16px">
    <h2>${t('Story com a sua foto')}</h2>
    <div id="fsPrev"><div class="xadrez"><img src="${url}" alt="${t('Arte do treino sem fundo')}"></div></div>
    <p class="muted" id="fsTxt">${t('Escolhe uma foto sua (do treino, do espelho…) que eu coloco a arte por cima.')}</p>
    <button class="btn ghost" id="fsSalva">⬇️ ${t('Salvar sem fundo na galeria')}</button>
    <label class="btn" id="fsEsc" style="text-align:center">📷 ${t('Escolher minha foto')}<input type="file" accept="image/*" id="fsArq" hidden></label>
    <button class="btn" id="fsPost" hidden>${t('Postar no story')}</button>
    ${podeCopiar ? `<button class="btn ghost sm" id="copiaArte">${t('Ou copiar só a arte (cola no story pelo Aa)')}</button>` : ''}
    <button class="btn ghost sm" id="c">${t('Fechar')}</button></div></div>`);
  let pronta = null, urlP = null;
  const fecha = () => { closeOverlay(); URL.revokeObjectURL(url); if (urlP) URL.revokeObjectURL(urlP); };
  $('#c').onclick = fecha;
  $('#fsSalva').onclick = async () => {
    const bt = $('#fsSalva'); if (bt.disabled) return; bt.disabled = true;
    let r; try { r = await salvarGaleria(blob, `treino-sem-fundo-${Date.now()}.png`); } catch { r = 'erro'; } bt.disabled = false;
    if (r === 'cancel') return;
    if (r === 'erro') return toast(t('Não consegui salvar agora. Segura o dedo na arte e escolhe Salvar/Baixar imagem.'), true);
    bt.textContent = '✓ ' + t('Salva');
    toast(r === 'galeria' ? t('Salva na galeria ✓ (álbum Igor Sousa Team)') : r === 'download' ? t('Salva ✓ Tá na galeria, na pasta Download.') : t('Escolhe "Salvar imagem" pra ir pra galeria.'));
  };
  $('#fsArq').onchange = async ev => {
    const f = ev.target.files?.[0]; if (!f) return; const esc0 = $('#fsEsc').firstChild; esc0.textContent = t('Montando…');
    try { pronta = await juntaFotoArte(f, blob); } catch { pronta = null; }
    esc0.textContent = '📷 ' + t('Trocar a foto'); ev.target.value = '';
    if (!pronta) return toast(t('Não consegui abrir essa foto. Tenta outra.'), true);
    if (urlP) URL.revokeObjectURL(urlP); urlP = URL.createObjectURL(pronta);
    $('#fsPrev').innerHTML = `<img class="foto-story" src="${urlP}" alt="${t('Seu story com a arte do treino')}">`; $('#fsTxt').textContent = t('Ficou assim. Toca em Postar no story e escolhe o Instagram.');
    $('#fsPost').hidden = false; $('#fsEsc').classList.add('ghost', 'sm');
  };
  $('#fsPost').onclick = async () => {
    if (!pronta) return; const bt = $('#fsPost'); bt.disabled = true;
    let r; try { r = await cardImagem({ pronto: pronta }); } catch { r = 'erro'; } bt.disabled = false;
    if (r === 'erro') return toast(t('Não consegui abrir o compartilhar. Tira um print dessa tela e posta 😉'), true);
    if (r !== 'cancel') pontosStory(r);
  };
  if ($('#copiaArte')) $('#copiaArte').onclick = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast(t('Arte copiada ✓ Agora abre o story e cola por cima da sua foto.')); $('#copiaArte').textContent = t('Copiada ✓'); pontosStory('shared'); }
    catch { toast(t('Não deu pra copiar aqui. Escolhe sua foto aqui em cima.'), true); }
  };
}
// +30 do story (card do treino e resumo da semana, mesmo limite do dia). Avisa da imagem na hora; os pontos chegam depois.
async function pontosStory(r) {
  const ref = diaLocal(), onde = r === 'arte' ? t('Arte salva na galeria ✓ Abre o story com a sua foto e põe a arte pela figurinha.') + ' ' : r === 'download' ? (/iPhone|iPad|iPod/.test(navigator.userAgent) ? t('Imagem salva em Arquivos › Downloads: abre ela, toca em compartilhar e escolhe o Instagram.') : t('Imagem salva no celular (Downloads/Galeria): abre o Instagram e escolhe ela.')) + ' ' : t('Card pronto!') + ' ';
  // Já tem story de hoje esperando sinal: não põe outro na fila (o limite é 30 por dia)
  const fila = () => { if (db.LS.get('storyPts') === S.perfil.id + ':' + ref) return t('(os pontos do story de hoje já foram contados)'); /* já contou com sinal: sem sinal não promete outros +30 */ if (db.LS.get('fila', []).some(x => x.tipo === 'pontos' && x.motivo === 'story' && x.ref === ref)) return t('(os pontos do story de hoje já estão guardados)'); novaFila({ tipo: 'pontos', motivo: 'story', pontos: 30, ref }); return t('Os +30 pts entram quando a internet voltar.'); };
  if (navigator.onLine === false) return toast(onde + fila());
  const reg = comLimite(db.registrarPontos(S.perfil.id, 'story', 30, ref), 8000).catch(() => null); reg.then(limpaFresco);
  let ok = await Promise.race([reg, new Promise(res => setTimeout(() => res('lento'), 1500))]), junto = true;
  if (ok === 'lento') { toast(onde.trim()); junto = false; ok = await reg; }
  if (ok !== null) db.LS.set('storyPts', S.perfil.id + ':' + ref);
  const msg = ok === null ? fila() : ok ? t('+{n} pts', { n: 30 }) : t('(os pontos do story de hoje já foram contados)');
  toast(junto ? onde + msg : msg);
}
// Indicar amiga pelo WhatsApp, com a mensagem pronta e o código dela
function amigaBtn(p, soBotao = false) {
  if (!p?.cod_indicacao) return '';
  const link = `https://igorsousagomes17-tech.github.io/igor-sousa-team/?ind=${encodeURIComponent(p.cod_indicacao)}`;
  const msg = t('Tô treinando com o Igor Sousa e tô amando! Faz o desafio grátis de 21 dias no app dele pelo meu link: {l} (meu código: {c}) 🧡', { l: link, c: p.cod_indicacao });
  return `<a class="btn ghost sm ${soBotao ? 'mt' : ''}" style="width:100%;border-color:var(--wa);color:var(--fg)" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">💬 ${t('Chamar minha amiga no WhatsApp')}</a>`;
}
const msgLembrete = r => r === 'negado' ? t('Sem permissão. Dá pra ligar nos ajustes do celular.') : r === 'ok' ? t('Lembretes ligados ✓') : r === 'instalar' ? t('Quase lá: adiciona o app à tela inicial pra o aviso funcionar.') : t('Seu navegador não suporta. No iPhone: Compartilhar → Adicionar à Tela de Início.');
// " · ~210 kcal" (vazio se faltar peso)
const kcalTxt = k => k ? ` · ~${t('{n} kcal', { n: num(k) })}` : '';
// TREINO ESQUECIDO ABERTO ------------------------------------------------------------
// 1h30 depois de começar sem finalizar: o servidor manda um aviso no celular (função push) e, quando ela abre o app,
// pergunta se já terminou. Uma vez por treino. (Mais de 12 h: o boot já trata como "treino pela metade".)
async function perguntaTreinoAberto() {
  const s = S.sessao; if (!s || s.fimEm || s.pausadoEm || s.perguntouFim || document.querySelector('#overlay .modal')) return; // pausado de propósito: não empurra a fechar
  const comecou = +String(s.chave || '').replace('local-', '') || s.inicio; const passou = Date.now() - comecou;
  if (!(passou > 90 * 60000 && passou < 12 * 3600000)) return;
  s.perguntouFim = true; salvaSessao();
  const hora = new Date(comecou).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const c = contaObr(s), inc = c.a < c.b, metade = c.a < c.b / 2; // incompleto ganha pontos proporcionais (migração 022); faltando muito, "continuar" vem em destaque
  const txt = t('Seu {x} tá aberto desde as {h}. Se já acabou, finaliza pra registrar.', { x: nomeTreino(s.titulo), h: hora }) + (inc ? ' ' + (ptsTreino(c.a, c.b, Math.floor(((s.ult || Date.now()) - s.inicio) / 1000)) ? t('{a} de {b} feitos: finalizando, você ganha +{n} pontos pelo que fez.', { ...c, n: ptsTreino(c.a, c.b, Math.floor(((s.ult || Date.now()) - s.inicio) / 1000)) }) : t('{a} de {b} feitos: fica no histórico, mas assim ainda não pontua.', c)) : ' ' + t('Finalizando, entram os pontos.'));
  const ops = metade ? [t('Ainda tô treinando'), t('Já terminei, finalizar')] : [t('Já terminei, finalizar'), t('Ainda tô treinando')];
  let o = await escolher(t('Terminou o treino? 💪'), txt, ops); if (metade && o >= 0) o = 1 - o;
  if (o === 0) { if (!s.fimEm) { s.fimEm = s.ult || Date.now(); s.pausadoEm = null; salvaSessao(); } go('fim'); }
}
// Inscreve o celular pros avisos com o app fechado (só se ela já liberou notificação). 1x por dia, em silêncio.
// App das lojas: avisos de verdade pela Apple e pelo Google (planilha liberada, recado do Igor, treino aberto). Migração 034.
const PN = () => NATIVO && window.Capacitor?.Plugins?.PushNotifications;
let pnLigado = false, pnChegou = null;
async function ligarAvisosNativos(pedir = false) {
  const P = PN(); if (!P || DEMO || !S.perfil || !db.push?.inscreverNativo) return;
  try {
    let p = await P.checkPermissions();
    if (p.receive === 'prompt' && pedir && !db.LS.get('pnPerguntou')) { db.LS.set('pnPerguntou', 1); p = await P.requestPermissions(); }
    if (p.receive !== 'granted') return;
    if (!pnLigado) {
      pnLigado = true;
      P.addListener('registration', x => db.push.inscreverNativo(x.value, window.Capacitor.getPlatform()).then(() => pnChegou?.(true)).catch(() => pnChegou?.(false)));
      P.addListener('pushNotificationActionPerformed', a => { const u = a?.notification?.data?.url || ''; const h = u.split('#')[1]; if (h && routes[h]) go(h); });
    }
    await P.register();
  } catch { /* sem permissão ou sem sinal: tenta de novo na próxima abertura */ }
}
async function ativarPush() {
  try {
    if (DEMO || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted' || !S.perfil) return; // o Igor também recebe (planilha de corrida pra conferir)
    const hoje = diaLocal(); if (db.LS.get('pushEm') === hoje) return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) { const k = await db.push.chave(); const raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.length + 3) % 4)), c => c.charCodeAt(0)); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); }
    await db.push.inscrever(sub.toJSON()); db.LS.set('pushEm', hoje);
  } catch { /* função ainda não publicada ou sem sinal: tenta de novo amanhã/no próximo treino */ }
}
// Avisos no celular do Igor (31/12): ele caía direto no painel e o celular dele nunca era cadastrado (nem o pedido de corrida chegava)
const avisosIgor = {
  async estado() { if (DEMO) return db.LS.get('demoAvIgor') ? 'ligado' : 'pedir';
    try { const P = PN(); if (P) { const r = (await P.checkPermissions()).receive; return r === 'granted' ? 'ligado' : r === 'denied' ? 'negado' : 'pedir'; }
      if (!matchMedia('(pointer: coarse)').matches || !('PushManager' in window) || !('Notification' in window)) return 'sem'; return Notification.permission === 'granted' ? 'ligado' : Notification.permission === 'denied' ? 'negado' : 'pedir'; } catch { return 'sem'; } },
  async ligar() { if (DEMO) { db.LS.set('demoAvIgor', 1); return 'ligado'; }
    const P = PN(); if (P) { const p = await P.requestPermissions(); if (p.receive !== 'granted') return 'negado'; const veio = new Promise(ok => { pnChegou = ok; setTimeout(() => ok(false), 12000); }); await ligarAvisosNativos(); return (await veio) ? 'ligado' : 'falhou'; }
    if (await Notification.requestPermission() !== 'granted') return 'negado'; db.LS.del('pushEm'); await ativarPush(); return db.LS.get('pushEm') ? 'ligado' : 'falhou'; }
};
// Conteúdo do Igor em outra língua: o que o glossário não dá conta, a IA traduz e a tela se atualiza sozinha
if (!DEMO && db.traduzir) ligarTradutor((id, textos) => db.traduzir(id, textos));
let redesenho = null;
window.addEventListener('traducoes', () => { clearTimeout(redesenho); redesenho = setTimeout(() => { if (!rotaAtual || !routes[rotaAtual] || ['sessao', 'fim', 'assistente', 'login', 'entrada', 'convite'].includes(rotaAtual) || document.querySelector('#overlay .modal') || document.activeElement?.matches?.('input,textarea')) return; routes[rotaAtual](argAtual); }, 300); });
// Alarme do descanso pelo servidor: no iPhone, com a tela apagada, é o único jeito de tocar e vibrar
{ const ps = new URLSearchParams(location.search), q = ps.get('garmin'); if (q) { ps.delete('garmin'); history.replaceState(null, '', location.pathname + (ps.toString() ? '?' + ps : '') + location.hash); setTimeout(() => toast(q === 'ok' ? t('Garmin conectado ✓ Seus treinos do relógio vão aparecer no app.') : t('Não deu pra conectar a Garmin agora. Tenta de novo.'), q !== 'ok'), 1200); } }
{ const ps = new URLSearchParams(location.search), q = ps.get('strava'); if (q) { ps.delete('strava'); history.replaceState(null, '', location.pathname + (ps.toString() ? '?' + ps : '') + location.hash); setTimeout(() => { if (q === 'ok') { db.LS.set('strava_on', true); toast(t('Strava conectado ✓ O próximo treino que você finalizar vai pro seu Strava.')); } else toast(q === 'sem_permissao' ? t('Pra lançar os treinos, o Strava precisa da permissão de publicar. Tenta de novo e deixa essa opção marcada.') : t('Não deu pra conectar o Strava agora. Tenta de novo.'), true); }, 1200); } }
// App das lojas: aviso do fim do descanso/tempo é notificação do próprio celular (toca com ela no WhatsApp ou com a tela
// bloqueada). O push do navegador não existe dentro do app das lojas: antes, fora do app, não chegava nada (Nicolle 23/11).
const LN = NATIVO && window.Capacitor?.Plugins?.LocalNotifications;
const nidLocal = s => (Math.abs([...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 2000000000) || 1;
if (LN) ligarAvisoRemoto({
  local: true,
  agendar: async d => { try { let p = await LN.checkPermissions(); if (p.display !== 'granted') p = await LN.requestPermissions(); if (p.display !== 'granted') return false;
    await LN.schedule({ notifications: [{ id: nidLocal(d.id), title: d.titulo, body: d.corpo, schedule: { at: new Date(d.em), allowWhileIdle: true } }] }); return true; } catch { return false; } },
  cancelar: id => LN.cancel({ notifications: [{ id: nidLocal(id) }] }).catch(() => {}),
  inscrever: () => {}
});
else if (!DEMO) ligarAvisoRemoto({
  agendar: d => (S.perfil && S.perfil.role !== 'admin' ? db.push.descanso(d) : Promise.resolve(false)),
  cancelar: id => db.push.cancelarDescanso(id).catch(() => {}),
  inscrever: () => { db.LS.del('pushEm'); ativarPush(); }
});
// HYROX NA ACADEMIA (opcional, 3 níveis, troca todo mês) ---------------------------------
const cardHyrox = mini => `<button class="lib ${mini ? 'mini' : ''}" data-go="hyrox" data-bg="icons/hyrox_igor.jpg"><b>${t('Hyrox')}</b><span>${emCasa() ? t('Precisa de academia') : t('Na academia · 3 níveis')}</span></button>`;
// Treina só em casa: Spinning e Hyrox (precisam de aparelho) vão pro fim da lista, com o aviso no card
const emCasa = () => /casa|ambos/.test(S.perfil?.local_treino || ''); // "os dois" também: Spinning/Hyrox vão pro fim (antes só "casa")
// Quem treina em casa vê primeiro os programas sem aparelho que já têm treino
const ordemProg = l => { if (!emCasa()) return l; const peso = x => !(x.programa_treinos || []).length ? 0 : /casa/i.test(x.slug) ? 3 : /mobilidade|abd/i.test(x.slug) ? 2 : /hiit/i.test(x.slug) ? 1 : 0; return [...l].sort((a, b) => peso(b) - peso(a)); }; // quem treina em casa: "Treino em casa" sempre em 1º (05/12)
const importaHyrox = () => import('./hyrox.js').catch(() => import('./hyrox.js?r=' + Date.now())).catch(() => { toast(t('Sem internet pra abrir agora. Depois da 1ª vez abre sem sinal.'), true); return null; });
const nivelHyrox = () => { const n = db.LS.get('hyroxNivel', null); return n && n.dono === S.perfil?.id ? n.id : null; };
// Mês em que ela começou o Hyrox (quem escolheu o nível antes disso começa agora, na Base)
const inicioHyrox = H => { const n = db.LS.get('hyroxNivel', null); if (!n || n.dono !== S.perfil?.id) return null; if (n.inicio == null) { n.inicio = H.mesDe(); db.LS.set('hyroxNivel', n); } return n.inicio; };
routes.hyrox = async (trocar) => {
  const H = await importaHyrox(); if (!H) { if (rotaAtual === 'hyrox') go('lib', null, { hist: false }); return; } if (rotaAtual !== 'hyrox') return;
  const nv = trocar === 'nivel' ? null : nivelHyrox(), topo = `<div class="topbar"><button class="back" data-go="lib">‹ ${t('Programas')}</button><h2>${t('Hyrox')}</h2></div>`;
  if (!nv) {
    render(`<div class="view fx">${topo}<div class="lib" style="aspect-ratio:16/9;background-position:50% 22%;background-image:url(icons/hyrox_igor.jpg), linear-gradient(160deg,#5c2a08,#1a1a1d 70%)"><b style="font-size:26px">${t('Hyrox na academia')}</b><span>${t('8 km de corrida + 8 estações, adaptado pra academia comum')}</span></div>
    <p class="muted">${t('Hyrox é uma prova: 8 vezes 1 km de corrida, com uma "estação" (um exercício, tipo wall ball ou remo) depois de cada 1 km. Aqui ele vem adaptado pra academia: trenó vira leg press, SkiErg vira puxada em pé na polia.')}</p>
    <p class="muted">${t('Qual é o seu nível agora? Dá pra trocar quando quiser.')}</p>
    ${H.NIVEIS.map(x => `<button class="card hy-nivel" data-nv="${x.id}" style="width:100%;text-align:left;color:var(--fg);border:1px solid ${x.id === nivelHyrox() ? 'var(--accent)' : 'var(--line)'}"><b>${t(x.nome)}</b><p class="muted">${t(x.sub)}</p></button>`).join('')}</div>`, 'home');
    $$('[data-nv]').forEach(b => b.onclick = () => { const ant = db.LS.get('hyroxNivel', null); db.LS.set('hyroxNivel', { id: b.dataset.nv, dono: S.perfil?.id, inicio: ant?.dono === S.perfil?.id && ant.inicio != null ? ant.inicio : H.mesDe() }); go('hyrox', null, { hist: false }); }); // trocar de nível não volta a fase
    return;
  }
  const f = H.faseDela(inicioHyrox(H)), fase = H.FASES[f], nome = H.NIVEIS.find(x => x.id === nv)?.nome, treinos = H.treinosDoMes(nv, new Date(), f), saude = cuidadoSaude(S.perfil || {}) && !db.LS.get('hyroxLib');
  const linha = e => `${e.series > 1 ? (e.circuito ? t('{n} voltas ×', { n: e.series }) : t('{n} séries ×', { n: e.series })) + ' ' : ''}${esc(tc(e.reps))}`;
  render(`<div class="view fx">${topo}
  <div class="card hero" style="color:#1a0d00"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Fase do mês')} · ${t('{a} de {b}', { a: f + 1, b: 3 })}</span>
    <div class="logo" style="font-size:1.9rem;margin:8px 0 2px;color:#1a0d00">${t(fase.nome)}</div><p style="font-weight:600">${t(fase.txt)}</p>
    <button class="btn dark sm" style="margin-top:8px" data-go="hyrox" data-arg="nivel">${t('Nível')}: ${t(nome)} · ${t('trocar')}</button></div>
  ${treinos.map((tr, ti) => { const exs = tr.exercicios; return `<div class="card"><div class="row between"><div><b>${esc(tc(tr.nome))}</b><p class="muted">${T('{n} min', { n: tr.duracao_min })}${kcalTxt(K.kcalTreino(S.perfil, exs, tr.duracao_min))}</p></div><button class="btn sm" data-ht="${ti}">${T('Iniciar')}</button></div>
    <div class="mt">${exs.map((e, j) => `<div class="ex${e.circuito ? ' hy-circ' : ''}"><div class="n">${e.ordem}</div><button class="t" data-hf="${ti}-${j}"><b>${esc(tc(e.nome))}</b><span>${linha(e)}${e.circuito && e.descanso_s ? ' · ' + t('descanso {n}s no fim da volta', { n: e.descanso_s }) : ''}</span></button></div>`).join('')}</div></div>`; }).join('')}
  <div class="card"><b>${t('Como encaixar na semana')}</b><p class="muted">${t('Faz 1 ou 2 desses por semana, além do seu treino do mês. Os itens ligados são um circuito: faz um atrás do outro e só descansa no fim da volta.')}</p></div>
  <div class="card" style="border:1px solid var(--accent)"><b>⚠ ${t('Cuidado com o joelho')}</b><p class="muted">${t('No Hyrox, a maioria das lesões vem de excesso de volume, principalmente no joelho. Dor que piora durante o treino: para e chama o Igor. Já teve lesão antes? Começa no Iniciante.')}</p></div>
  <p class="muted center small">${t('Treino novo todo mês. Sem o aparelho? Dentro do treino, toca em "Dica e opções" e troca pela opção.')}</p>
  <button class="btn ghost sm" id="hpdf" style="width:100%">📄 ${t('Baixar em PDF')}</button></div>`, 'home');
  $('#hpdf').onclick = () => baixarPdf($('#hpdf'), { mes: diaLocal(), treinos: treinos.map((x, j) => ({ letra: String(j + 1), nome: x.nome, duracao_min: x.duracao_min, exercicios: x.exercicios })) }, `Hyrox · ${t(nome)} · ${t(fase.nome)}`);
  $$('[data-ht]').forEach(b => b.onclick = async () => { if (saude) { const ok = await perguntar(t('Liberação do médico'), t('Na sua ficha você marcou um cuidado de saúde. O Hyrox é treino forte: só faz com a liberação do seu médico. Se sentir dor no peito, falta de ar ou tontura, para na hora.'), t('Já tenho liberação'), t('Voltar')); if (ok !== true) return; db.LS.set('hyroxLib', true); }
    const tr = treinos[+b.dataset.ht]; b.disabled = true; iniciarSessao({ titulo: `Hyrox · ${tr.nome}`, exercicios: tr.exercicios, duracao_min: tr.duracao_min }).finally(() => { b.disabled = false; }); });
  $$('[data-hf]').forEach(b => b.onclick = () => { const [ti, j] = b.dataset.hf.split('-').map(Number); const e = treinos[ti].exercicios[j]; abrirHistorico(e.nome, e); });
};
// PLANO DE CORRIDA (estilo Runna; opcional, nos dois planos; serve pra rua ou esteira) ---------
const cardCorrida = mini => `<button class="lib ${mini ? 'mini' : ''}" data-go="corrida" data-bg="icons/corrida_igor.jpg"><b>${t('Corrida')}</b><span>${t('Plano 5, 10 ou 21 km')}</span></button>`;
const importaCorrida = () => import('./corrida.js').catch(() => import('./corrida.js?r=' + Date.now())).catch(() => { toast(t('Sem internet pra abrir agora. Depois da 1ª vez abre sem sinal.'), true); return null; });
// Configuração dela fica no celular (igual ao nível do Hyrox): { dono, meta, dias, comeco, vdot, teste, prova, inicio, semanas, feitos }
const cfgCorrida = () => { const c = db.LS.get('corridaPlano', null); return c && c.dono === S.perfil?.id ? c : null; };
const salvaCorrida = c => db.LS.set('corridaPlano', { ...c, dono: S.perfil?.id });
const topoCorrida = (volta = 'lib') => `<div class="topbar"><button class="back" data-go="${volta}">‹ ${volta === 'lib' ? t('Programas') : t('Corrida')}</button><h2>${t('Corrida')}</h2></div>`;
// Pop-up pra digitar um tempo (teste, prova ou tempo recente)
function pedirTempo(titulo, texto, ph = '28:30') {
  return new Promise(res => {
    overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>${esc(titulo)}</h2><p class="muted">${esc(texto)}</p>
    <input class="input" id="cT" inputmode="numeric" placeholder="${esc(ph)}" aria-label="${t('Tempo')}" autocomplete="off"><p class="muted small">${t('Minutos:segundos (28:30) ou horas:minutos:segundos (1:58:00).')}</p>
    <button class="btn sm" id="cOk">${t('Salvar')}</button><button class="btn ghost sm" id="cNo">${t('Agora não')}</button></div></div>`);
    cancelarPopup = () => res(null);
    $('#cOk').onclick = () => { cancelarPopup = null; const v = $('#cT').value; closeOverlay(); res(v); };
    $('#cNo').onclick = () => { cancelarPopup = null; closeOverlay(); res(null); };
    setTimeout(() => $('#cT')?.focus(), 50);
  });
}

routes.corrida = async (modo) => {
  const R = await importaCorrida(); if (!R) { if (rotaAtual === 'corrida') go('lib', null, { hist: false }); return; } if (rotaAtual !== 'corrida') return;
  // Pedido com o Igor: aprovado vira a planilha dela; esperando mostra a espera; recado mostra o recado
  const ped = modo === 'novo' ? null : pedidoCorrida();
  if (ped && modo !== 'atual') {
    const r = await db.corridaPedidos?.meu(ped.id).catch(() => undefined); if (rotaAtual !== 'corrida') return;
    if (r?.status === 'aprovado') { const ant = cfgCorrida(); salvaCorrida({ ...ajustaInicio(R, r.cfg || ped.cfg), feitos: {}, aprovadoEm: r.decidido_em || null }); db.LS.del('corridaPedido'); toast(t('O Igor liberou sua planilha ✓')); if (ant) db.LS.set('corridaAnterior', ant); }
    else if (r === null || r?.status === 'cancelado') db.LS.del('corridaPedido');
    else return telaEsperaCorrida(R, ped, !!cfgCorrida(), r?.status === 'refazer' ? r.nota_igor || '' : '');
  }
  let c = modo === 'novo' ? null : cfgCorrida();
  // Celular novo (ou planilha que o Igor subiu direto pra ela): puxa a última planilha liberada
  if (!c && modo !== 'novo' && db.corridaPedidos?.ultimaAprovada) {
    const u = await db.corridaPedidos.ultimaAprovada().catch(() => null); if (rotaAtual !== 'corrida') return;
    if (u?.cfg) { salvaCorrida({ ...u.cfg, feitos: {}, aprovadoEm: u.decidido_em || null }); c = cfgCorrida(); }
  }
  // O Igor ajustou a planilha depois de liberada: a versão nova dele substitui a do celular (mantém o que ela já fez)
  if (c && db.corridaPedidos?.ultimaAprovada) {
    const u = await db.corridaPedidos.ultimaAprovada().catch(() => null); if (rotaAtual !== 'corrida') return;
    if (u?.cfg && u.decidido_em && (!c.aprovadoEm || u.decidido_em > c.aprovadoEm) && JSON.stringify({ ...u.cfg, feitos: 0, inicio: 0 }) !== JSON.stringify({ ...c, feitos: 0, inicio: 0, aprovadoEm: undefined, dono: undefined })) {
      salvaCorrida({ ...u.cfg, inicio: u.cfg.inicio || c.inicio, feitos: c.feitos || {}, aprovadoEm: u.decidido_em }); c = cfgCorrida(); toast(t('O Igor atualizou sua planilha ✓'));
    } else if (u?.decidido_em && !c.aprovadoEm) { salvaCorrida({ ...c, aprovadoEm: u.decidido_em }); c = cfgCorrida(); }
  }
  if (!c) return montarCorrida(R);
  if (c.v === 2) return telaPlanilha(R, c);
  const plano = R.gerarPlano(c), M = R.METAS[c.meta], wRaw = R.semanaAtual(c.inicio), w = Math.max(0, Math.min(plano.n - 1, wRaw)), sem = plano.semanas[w], fz = R.FASES[sem.fase];
  const prox = R.proxima(plano, c.inicio, c.feitos || {}), antes = wRaw < 0, acabou = !prox || wRaw >= plano.n;
  const prev = c.vdot ? R.previsao(c.vdot, M.km) : null, feitos = c.feitos || {};
  const linhaSessao = (s, destaque) => `<button class="card spin-aula" data-cs="${s.id}" style="${destaque ? 'border-color:var(--accent)' : ''}"><div class="row between" style="gap:10px"><div style="min-width:0"><b>${feitos[s.id] ? '✓ ' : ''}${esc(R.nomeT(s))}</b><p class="muted small">${t('{n} min', { n: s.min })}${kcalTxt(R.kcalSessao(S.perfil, s, c.vdot, M.km))}</p></div><span class="pill">${feitos[s.id] ? t('feito') : t('{n}º', { n: s.ordem + 1 })}</span></div>${R.trilha(s)}</button>`;
  const ritmos = ['leve', 'limiar', 'intervalo', 'prova'].map(z => `<div class="row between"><span>${t(R.ZONAS[z].nome)}</span><b>${c.vdot ? R.alvo({ zona: z }, c.vdot, M.km) : '—'}</b></div>`).join('');
  render(`<div class="view fx">${topoCorrida()}
  <div class="card hero" style="color:#1a0d00"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Meta')}: ${esc(t(M.nome))}${c.comeco ? ' · ' + t('do zero') : ''}</span>
    <div class="logo" style="font-size:1.8rem;margin:8px 0 2px;color:#1a0d00">${antes ? t('Começa em {d}', { d: fmtData(c.inicio) }) : t('Semana {a} de {b}', { a: w + 1, b: plano.n })}</div>
    <p style="font-weight:700">${t(fz.nome)}${sem.alivio ? ' · ' + t('semana de alívio') : ''}</p><p style="font-weight:500">${t(fz.txt)}</p>
    ${c.prova ? `<p style="font-weight:600;margin-top:6px">🏁 ${t('Prova: {d}', { d: fmtData(c.prova) })}${prev ? ' · ' + t('previsão {x}', { x: R.fmtTempo(prev) }) : ''}</p>` : prev ? `<p style="font-weight:600;margin-top:6px">${t('Previsão pra {k}: {x}', { k: t(M.nome), x: R.fmtTempo(prev) })}</p>` : ''}</div>
  ${antes ? `<div class="card"><b>${t('Até lá')}</b><p class="muted">${t('Corre leve 2 a 3 vezes por semana, 20 a 30 min, pra chegar no plano com o corpo acostumado.')}</p></div>` : ''}
  ${acabou ? `<div class="card"><b>${t('Plano concluído! 🏁')}</b><p class="muted">${t('Monta um plano novo com a próxima meta.')}</p><button class="btn mt" data-go="corrida" data-arg="novo" style="width:100%">${t('Novo plano')}</button></div>` : `<h3>${t('Próximo treino')}</h3>${linhaSessao(prox, true)}<button class="btn" data-cs="${prox.id}">▶ ${t('Começar')}</button>`}
  <h3>${t('Essa semana')}</h3><div class="spin-lista">${sem.sessoes.map(s => linhaSessao(s, false)).join('')}</div>
  <div class="card"><div class="row between"><b>${t('Seus ritmos')}</b><button class="back" style="color:var(--accent)" id="cRit">${t('atualizar')}</button></div>
    ${c.vdot ? `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">${ritmos}</div>` : `<p class="muted">${t('Sem um tempo seu, os treinos vão pela sensação (dá pra conversar, frases curtas, quase sem falar). Faz o teste de 3 km da semana 4 ou coloca um tempo recente.')}</p>`}</div>
  <details class="card"><summary><b>${t('Ver plano completo')}</b></summary><div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">${plano.semanas.map(s => `<div><b class="small">${t('Semana {n}', { n: s.n + 1 })} · ${t(R.FASES[s.fase].nome)}${s.alivio ? ' · ' + t('alívio') : ''}</b><p class="muted small">${s.sessoes.map(x => `${feitos[x.id] ? '✓ ' : ''}${esc(R.nomeT(x))} (${t('{n} min', { n: x.min })})`).join(' · ')}</p></div>`).join('')}</div></details>
  ${RELOGIO() && !acabou ? htmlRelogio() : `<div class="card"><b>📍 ${t('Distância e GPS')}</b><p class="muted">${t('O app guia o tempo e o ritmo de cada bloco. Pra ver a distância e o pace na hora, usa o relógio ou o Strava junto.')}</p></div>`}
  ${!acabou && db.garmin ? htmlGarmin() : ''}
  <div class="card" style="border:1px solid var(--accent)"><b>⚠ ${t('Cuidado com a canela e o joelho')}</b><p class="muted">${t('Dor que piora correndo ou que dura mais de 2 dias: para e chama o Igor. Treino perdido não se recupera dobrando: segue o plano de onde está.')}</p></div>
  <button class="link-fim" data-go="corrida" data-arg="novo">${t('Trocar meta / refazer plano')}</button></div>`, 'home');
  $$('[data-cs]').forEach(b => b.onclick = async () => {
    if (cuidadoSaude(S.perfil || {}) && !db.LS.get('corridaLib')) { const ok = await perguntar(t('Liberação do médico'), t('Na sua ficha você marcou um cuidado de saúde. Corrida forte só com a liberação do seu médico. Se sentir dor no peito, tontura ou falta de ar fora do normal, para na hora.'), t('Tenho liberação'), t('Voltar')); if (!ok) return; db.LS.set('corridaLib', 1); }
    go('corridaTreino', b.dataset.cs);
  });
  $('#cRit').onclick = () => atualizaRitmo(R, c);
  if (RELOGIO() && !acabou) ligaRelogio(R, c, plano, sem, prox);
  if (!acabou && db.garmin) ligaGarmin(R, c, sem, prox);
};

// Novo tempo (teste, prova ou de outra corrida) → recalcula todos os ritmos do plano
async function atualizaRitmo(R, c, km = null, titulo = null) {
  let dist = km;
  if (!dist) { const o = await escolher(t('Qual distância você correu?'), t('Usa um tempo de até 2 meses atrás, feito no seu máximo.'), ['3 km', '5 km', '10 km', '21 km', t('Cancelar')]); if (o < 0 || o > 3) return false; dist = [3, 5, 10, 21.0975][o]; }
  const txt = await pedirTempo(titulo || t('Seu tempo nos {k}', { k: dist > 21 ? '21 km' : dist + ' km' }), t('O plano recalcula os ritmos de todos os treinos com esse tempo.')); if (txt == null) return false;
  const seg = R.lerTempo(txt), v = seg && R.vdotDe(dist, seg);
  if (!v) { toast(t('Esse tempo não parece certo. Confere e tenta de novo.'), true); return false; }
  const ant = c.vdot; salvaCorrida({ ...c, vdot: v, comeco: false, teste: { km: dist, seg, em: diaLocal() } });
  const r = R.ritmo(v, 'leve');
  toast(ant && v > ant ? t('Evoluiu! 🔥 Seu leve agora é {p}/km.', { p: R.fmtPace(r[0]) + '–' + R.fmtPace(r[1]) }) : t('Ritmos atualizados ✓'));
  if (rotaAtual === 'corrida') routes.corrida(); return true;
}

// APPLE WATCH (só no app do iPhone, plugin nativo "Relogio": WorkoutKit pra agendar a corrida, HealthKit pra ler as corridas feitas)
// No navegador e no Android não aparece nada. Pra testar no modo demo (?demo): localStorage demo:relogioDemo = 1 (plugin de mentira).
const RELOGIO = () => (NATIVO && window.Capacitor?.getPlatform?.() === 'ios' && window.Capacitor?.Plugins?.Relogio) || (/[?&]demo/.test(location.search) && db.LS.get('relogioDemo') && relogioFake) || null;
const relogioFake = {
  disponivel: async () => ({ relogio: true, saude: true }),
  agendarCorrida: async () => ({ ok: true }),
  lerCorridas: async () => ({ corridas: [{ id: 'f1', inicio: new Date(Date.now() - 86400000).toISOString(), fim: new Date(Date.now() - 86400000 + 1920000).toISOString(), seg: 1920, km: 4.8, kcal: 310, fc: 152, origem: 'Apple Watch' }, { id: 'f2', inicio: new Date(Date.now() - 3 * 86400000).toISOString(), fim: new Date(Date.now() - 3 * 86400000 + 2700000).toISOString(), seg: 2700, km: 6.1, kcal: 420, fc: 147, origem: 'Apple Watch' }] })
};
const htmlRelogio = () => {
  const env = db.LS.get('relogioEnviados', {});
  return `<div class="card relogio"><b>⌚ ${t('Apple Watch')}</b><p class="muted">${t('Manda o treino pro relógio: ele avisa cada troca de bloco e se você está acima ou abaixo do ritmo, com distância e GPS de verdade.')}</p>
  <button class="btn mt" id="rwProx" style="width:100%">${t('Mandar o próximo treino pro relógio')}</button>
  <button class="btn ghost mt" id="rwSem" style="width:100%">${t('Mandar a semana toda')}</button>
  <p class="muted small mt" id="rwEnv">${Object.keys(env).length ? t('No relógio: abre o app Exercício e procura "Igor Sousa Team".') : ''}</p>
  <div class="row between mt"><b>${t('Corridas do relógio')}</b><button class="back" style="color:var(--accent)" id="rwLer">${t('puxar')}</button></div>
  <div id="rwLista"><p class="muted small">${t('Toca em puxar pra trazer as corridas que você fez com o relógio.')}</p></div></div>`;
};
// Treino do plano → formato do relógio (nome, segundos e faixa de ritmo de cada bloco)
const corridaPraRelogio = (R, c, s, data) => {
  const km = R.METAS[c.meta]?.km;
  return { titulo: R.nomeT(s), data, blocos: s.blocos.map(b => { const r = b.pace || R.ritmo(c.vdot, b.zona, km); return { nome: R.nomePt(b), seg: b.seg, zona: b.zona, ...(b.km ? { metros: Math.round(b.km * 1000) } : {}), ...(r ? { paceRapido: r[0], paceLento: r[1] } : {}) }; }) };
};
const erroRelogio = e => {
  const cod = e?.code || '';
  if (cod === 'NEGADO') return t('Sem permissão. No iPhone: Ajustes › Privacidade › Saúde › Igor Sousa Team, e libera.');
  if (cod === 'VERSAO' || cod === 'SEM_SUPORTE') return t('Pra mandar treino pro relógio, o iPhone precisa estar no iOS 17 ou mais novo.');
  return t('Não deu pra falar com o relógio agora. Tenta de novo.');
};
function ligaRelogio(R, c, plano, sem, prox) {
  const RW = RELOGIO(); if (!RW || !prox) return;
  const marca = ids => db.LS.set('relogioEnviados', { ...db.LS.get('relogioEnviados', {}), ...Object.fromEntries(ids.map(i => [i, Date.now()])) });
  const pronto = () => { const e = $('#rwEnv'); if (e) e.textContent = t('No relógio: abre o app Exercício e procura "Igor Sousa Team".'); };
  $('#rwProx').onclick = async () => {
    const b = $('#rwProx'); b.disabled = true;
    try { await RW.agendarCorrida(corridaPraRelogio(R, c, prox, diaLocal())); marca([prox.id]); pronto(); toast(t('Treino no relógio ✓')); }
    catch (e) { toast(erroRelogio(e), true); } finally { b.disabled = false; }
  };
  $('#rwSem').onclick = async () => {
    const feitos = c.feitos || {}, falta = sem.sessoes.filter(x => !feitos[x.id]); if (!falta.length) return toast(t('Essa semana já está toda feita ✓'));
    const b = $('#rwSem'); b.disabled = true; let n = 0;
    try {
      // Um a cada 2 dias a partir de hoje: é só a data em que aparece no relógio, dá pra fazer em outro dia
      for (const [k, x] of falta.entries()) { const d = new Date(); d.setDate(d.getDate() + k * 2); await RW.agendarCorrida(corridaPraRelogio(R, c, x, diaLocal(d))); n++; }
      marca(falta.map(x => x.id)); pronto(); toast(tp(n, '{n} treino no relógio ✓', '{n} treinos no relógio ✓'));
    } catch (e) { toast(erroRelogio(e), true); } finally { b.disabled = false; }
  };
  $('#rwLer').onclick = async () => {
    const box = $('#rwLista'); box.innerHTML = `<p class="muted small">${t('Buscando no app Saúde...')}</p>`;
    let lista = [];
    try { const desde = new Date((c.inicio || diaLocal()) + 'T00:00:00'); desde.setDate(desde.getDate() - 7); lista = (await RW.lerCorridas({ desde: desde.toISOString() }))?.corridas || []; }
    catch (e) { box.innerHTML = `<p class="muted small">${esc(erroRelogio(e))}</p>`; return; }
    if (!lista.length) { box.innerHTML = `<p class="muted small">${t('Nenhuma corrida encontrada. Se acabou de correr, espera o relógio sincronizar com o iPhone e puxa de novo.')}</p>`; return; }
    mostraCorridas(box, lista, R, prox);
  };
}
// Lista de corridas vindas de um relógio (Apple Watch ou Garmin): km, pace, batimento e "Contar" no próximo treino do plano
function mostraCorridas(box, lista, R, prox, origem = '') {
  const usadas = db.LS.get('relogioUsadas', {}), total = prox.blocos.reduce((a, b) => a + b.seg, 0);
  box.innerHTML = lista.slice(0, 6).map(x => {
    const pace = x.km > 0.2 ? R.fmtPace(x.seg / x.km) + ' /km' : '—';
    return `<div class="relogio-corrida"><div style="min-width:0"><b>${fmtData(x.inicio)} · ${x.km ? dec(x.km.toFixed(2)) + ' km' : t('sem distância')}</b>
      <p class="muted small">${R.fmtTempo(x.seg)} · ${pace}${x.fc ? ' · ' + t('{n} bpm', { n: x.fc }) : ''}${x.kcal ? ' · ' + t('{n} kcal', { n: x.kcal }) : ''}</p></div>
      ${usadas[x.id] ? `<span class="pill">✓ ${t('contou')}</span>` : `<button class="btn sm ghost" data-rw="${esc(x.id)}">${t('Contar')}</button>`}</div>`;
  }).join('') + `<p class="muted small mt">${t('"Contar" marca a corrida como o próximo treino do plano: {x}.', { x: R.nomeT(prox) })}</p>`;
  box.querySelectorAll('[data-rw]').forEach(b => b.onclick = async () => {
    const x = lista.find(y => y.id === b.dataset.rw); if (!x) return;
    const ok = await perguntar(t('Contar essa corrida?'), t('Ela entra como "{x}" no seu plano e no seu histórico.', { x: R.nomeT(prox) }), t('Contar'), t('Voltar')); if (!ok) return;
    if (!registraCorrida(prox, x.seg, total, R.nomePt(prox), x.fim, origem, x.km || 0)) return toast(t('Corrida muito curta pra contar.'), true);
    db.LS.set('relogioUsadas', { ...db.LS.get('relogioUsadas', {}), [x.id]: 1 }); toast(t('Corrida registrada ✓')); routes.corrida();
  });
}

// GARMIN (qualquer aparelho: navegador, Android, iPhone). A função "garmin" no servidor faz login, manda o treino e recebe as corridas.
const htmlGarmin = () => `<div class="card garmin" id="gmCard"><b>⌚ ${t('Relógio Garmin')}</b><div id="gmCorpo"><p class="muted small">${t('Carregando...')}</p></div></div>`;
async function ligaGarmin(R, c, sem, prox) {
  const box = $('#gmCorpo'); if (!box || !db.garmin) return;
  let st = null; try { st = await db.garmin.status(); db.LS.set('garmin_on', !!st.conectado); } catch { if (box.isConnected) box.closest('#gmCard')?.remove(); return; } // sem servidor/sinal: some, sem mensagem de erro
  // 16/12: enquanto a Garmin respondia, a aluna já tinha saído da tela (ou a tela foi redesenhada): o cartão antigo
  // não está mais na página e q('#gmOn') voltava null (erro "null is not an object" em iPhones). Agora só mexe no cartão se ele ainda estiver na tela,
  // e procura os botões dentro dele.
  if (!box.isConnected) return;
  const q = s => box.querySelector(s);
  if (!st.configurado) { box.closest('#gmCard')?.remove(); return; }
  if (!st.conectado) {
    box.innerHTML = `<p class="muted">${t('Conecta sua conta Garmin pra mandar os treinos do plano pro relógio e trazer as corridas de volta.')}</p><button class="btn mt" id="gmOn" style="width:100%">${t('Conectar Garmin')}</button>`;
    q('#gmOn').onclick = async () => {
      const b = q('#gmOn'); b.disabled = true;
      // No app de loja o login da Garmin abre no navegador do celular: quando ela voltar pro app, confere de novo
      const volta = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', volta); if ($('#gmCorpo')) ligaGarmin(R, c, sem, prox); };
      document.addEventListener('visibilitychange', volta);
      try { const { url } = await db.garmin.url(); location.href = url; } catch { b.disabled = false; document.removeEventListener('visibilitychange', volta); toast(t('Não deu pra abrir a Garmin agora. Tenta de novo.'), true); }
    };
    return;
  }
  const envia = async (x, data) => db.garmin.enviar(corridaPraRelogio(R, c, x, data));
  box.innerHTML = `<p class="muted">${t('O treino aparece no relógio depois que ele sincroniza com o app Garmin Connect, no dia marcado.')}</p>
    <button class="btn mt" id="gmProx" style="width:100%">${t('Mandar o próximo treino pro relógio')}</button>
    <button class="btn ghost mt" id="gmSem" style="width:100%">${t('Mandar a semana toda')}</button>
    <div class="row between mt"><b>${t('Corridas do relógio')}</b><button class="back" style="color:var(--accent)" id="gmLer">${t('puxar')}</button></div>
    <div id="gmLista"><p class="muted small">${t('As corridas chegam sozinhas depois que o relógio sincroniza. Toca em puxar pra ver.')}</p></div>
    <button class="back small mt" id="gmOff" style="color:var(--muted);text-decoration:underline">${t('Desconectar Garmin')}</button>`;
  const erro = e => toast(e?.codigo === 'sem_permissao' ? t('A Garmin não deixou receber treino. No app Garmin Connect, libera "importar treinos" pro Igor Sousa Team.') : t('Não deu pra falar com a Garmin agora. Tenta de novo.'), true);
  q('#gmProx').onclick = async () => { const b = q('#gmProx'); b.disabled = true; try { await envia(prox, diaLocal()); toast(t('Treino enviado pra Garmin ✓')); } catch (e) { erro(e); } finally { b.disabled = false; } };
  q('#gmSem').onclick = async () => {
    const feitos = c.feitos || {}, falta = sem.sessoes.filter(x => !feitos[x.id]); if (!falta.length) return toast(t('Essa semana já está toda feita ✓'));
    const b = q('#gmSem'); b.disabled = true; let n = 0;
    try { for (const [k, x] of falta.entries()) { const d = new Date(); d.setDate(d.getDate() + k * 2); await envia(x, diaLocal(d)); n++; } toast(tp(n, '{n} treino enviado pra Garmin ✓', '{n} treinos enviados pra Garmin ✓')); }
    catch (e) { erro(e); } finally { b.disabled = false; }
  };
  q('#gmLer').onclick = async () => {
    const l = q('#gmLista'); l.innerHTML = `<p class="muted small">${t('Buscando na Garmin...')}</p>`;
    let lista = [];
    try { const desde = new Date((c.inicio || diaLocal()) + 'T00:00:00'); desde.setDate(desde.getDate() - 7); lista = (await db.garmin.corridas(desde.toISOString()))?.corridas || []; }
    catch { l.innerHTML = `<p class="muted small">${t('Não deu pra falar com a Garmin agora. Tenta de novo.')}</p>`; return; }
    if (!lista.length) { l.innerHTML = `<p class="muted small">${t('Nenhuma corrida ainda. Depois de correr, abre o app Garmin Connect pra sincronizar e puxa de novo.')}</p>`; return; }
    mostraCorridas(l, lista, R, prox, 'garmin');
  };
  q('#gmOff').onclick = async () => {
    const ok = await perguntar(t('Desconectar a Garmin?'), t('As corridas que vieram da Garmin saem do app. As que você já contou continuam no seu histórico.'), t('Desconectar'), t('Voltar')); if (!ok) return;
    try { await db.garmin.desconectar(); toast(t('Garmin desconectado.')); ligaGarmin(R, c, sem, prox); } catch { toast(t('Não deu pra desconectar agora. Tenta de novo.'), true); }
  };
}
// Pernas na semana (quem faz musculação): pesada ~3 dias antes do longão, leve no dia seguinte a ele (planilha do Igor)
function diasPerna(pap, perna) {
  const L = +Object.keys(pap).find(d => pap[d] === 'longao'), r = {}; if (!perna || isNaN(L)) return r;
  const fortes = Object.keys(pap).map(Number).filter(d => ['longao', 'qualidade', 'ritmo'].includes(pap[d]));
  const ate = d => Math.min(...fortes.map(f => (f - d + 7) % 7 || 7)); // dias até o próximo treino forte
  // perna pesada: o dia com mais folga antes do próximo forte (≥ 2 dias = 48 h), que não seja forte nem o dia seguinte ao longão
  const cand = [0, 1, 2, 3, 4, 5, 6].filter(d => !fortes.includes(d) && d !== (L + 1) % 7 && ate(d) >= 2).sort((a, b) => ate(b) - ate(a) || (pap[a] ? 1 : 0) - (pap[b] ? 1 : 0));
  if (cand.length) r[cand[0]] = 'pesada';
  if (perna >= 2 && !r[(L + 1) % 7]) r[(L + 1) % 7] = 'leve';
  return r;
}
const linhaDiaPlanilha = (R, s, feitos, destaque) => `<div class="pl-dia ${destaque ? 'on' : ''} ${feitos[s.id] ? 'feito' : ''}">
  <div class="pl-dia-cab"><b>${t(R.DIAS_SEM[s.dia])}</b><span class="muted small">${fmtData(s.data)}${s.km ? ' · ' + dec(String(s.km)) + ' km' : ''}${s.min ? ' · ~' + t('{n} min', { n: s.min }) : ''}</span>${feitos[s.id] ? `<span class="pill">✓ ${t('feito')}</span>` : ''}</div>
  <p class="pl-desc">${esc(s.desc || R.nomeT(s))}</p>${s.nota ? `<p class="muted small">💡 ${esc(s.nota)}</p>` : ''}
  <button class="btn sm ${feitos[s.id] ? 'ghost' : ''}" data-cs="${s.id}">▶ ${feitos[s.id] ? t('Fazer de novo') : t('Começar treino guiado')}</button></div>`;

function telaPlanilha(R, c, rev = null) {
  const plano = R.gerarPlano(c), M = R.METAS[c.meta], wRaw = R.semanaAtual(c.inicio), w = Math.max(0, Math.min(plano.n - 1, wRaw)), sem = plano.semanas[w], fz = R.FASES2[sem.fase];
  const prox = R.proxima(plano, c.inicio, c.feitos || {}), antes = wRaw < 0, acabou = !prox || wRaw >= plano.n, feitos = c.feitos || {};
  const fc = R.fcMaxDe(c, rev ? rev.perfil || {} : S.perfil), cf = { ...c, fcMax: fc?.v || null }, rp = R.ritmoProva(c), av = R.avaliaMeta(c), prev = c.vdot ? R.previsao(c.vdot, M.km) : null;
  const pesoKg = +(rev ? rev.perfil?.peso_kg : S.perfil?.peso_kg) || null; // cafeína em mg/kg
  const pernas = diasPerna(plano.pap, c.perna || 0), papelNome = { longao: t('longão'), qualidade: t('qualidade'), ritmo: t('ritmo/rodagem'), leve: t('leve'), regen: t('regenerativo') };
  const alvoTempo = c.metaSeg || prev, testeKm = c.meta === '5k' ? 3 : 5, alvoTeste = alvoTempo && c.vdot ? R.fmtTempo(R.previsao(R.vdotDe(M.km, alvoTempo) || c.vdot, testeKm) * 1.02) : null;
  const semanaHtml = (sx, aberta) => {
    const porDia = Object.fromEntries(sx.sessoes.map(x => [x.dia, x]));
    return [0, 1, 2, 3, 4, 5, 6].map(d => porDia[d] ? linhaDiaPlanilha(R, porDia[d], feitos, prox && porDia[d].id === prox.id) + (pernas[d] && sx.fase !== 'prova' ? `<p class="pl-perna">🏋️ ${pernas[d] === 'pesada' ? t('Perna pesada na academia (corre primeiro, musculação depois)') : t('Perna leve na academia')}</p>` : '')
      : aberta ? `<div class="pl-dia off"><div class="pl-dia-cab"><b>${t(R.DIAS_SEM[d])}</b><span class="muted small">${t('descanso')}${pernas[d] && sx.fase !== 'prova' ? ' · 🏋️ ' + (pernas[d] === 'pesada' ? t('perna pesada') : t('perna leve')) : ''}</span></div></div>` : '').join('');
  };
  const ritmos = Object.keys(R.SIGLAS).map(k => { const p = R.paceSigla(k, cf), f = R.fcSigla(k, cf); return `<tr><td><b>${k}</b> – ${t(R.SIGLAS[k].nome)}</td><td>${p ? R.fmtPace(p[0]) + '–' + R.fmtPace(p[1]) : '—'}</td>${fc ? `<td>${f || '—'}</td>` : ''}</tr><tr class="pl-sente"><td colspan="${fc ? 3 : 2}">${t(R.SIGLAS[k].sente)}</td></tr>`; }).join('');
  const dias = Object.keys(plano.pap).map(Number).sort((a, b) => a - b).map(d => `${t(R.DIAS_CURTO[d])} ${papelNome[plano.pap[d]]}`).join(', ');
  render(`<div class="view fx">${rev ? topoRevisao(rev) : topoCorrida()}
  <div class="card hero" style="color:#1a0d00"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Meta')}: ${esc(t(M.nome))}${c.metaSeg ? ' · ' + R.fmtTempo(c.metaSeg) : ''}</span>
    <div class="logo" style="font-size:1.8rem;margin:8px 0 2px;color:#1a0d00">${antes ? t('Começa em {d}', { d: fmtData(c.inicio) }) : t('Semana {a} de {b}', { a: w + 1, b: plano.n })}</div>
    <p style="font-weight:700">${t(fz.nome)} · ${dec(String(sem.km))} km</p><p style="font-weight:500">${t(fz.txt)}</p>
    ${c.prova ? `<p style="font-weight:600;margin-top:6px">🏁 ${t('Prova: {d}', { d: fmtData(c.prova) })}</p>` : ''}</div>
  ${acabou ? `<div class="card"><b>${t('Plano concluído! 🏁')}</b><p class="muted">${t('Monta um plano novo com a próxima meta.')}</p><button class="btn mt" data-go="corrida" data-arg="novo" style="width:100%">${t('Novo plano')}</button></div>` : ''}
  <h3>${t('Sua semana')} <span class="muted small">${fmtData(sem.inicio)} ${t('a')} ${fmtData(sem.fim)}</span></h3>
  <div class="pl-semana">${semanaHtml(sem, true)}</div>
  <details class="card pl-resumo" ${w === 0 && !Object.keys(feitos).length ? 'open' : ''}><summary><b>${t('Resumo do plano')}</b></summary><ul class="pl-lista">
    ${rp ? `<li><b>${t('Meta')}:</b> ${c.metaSeg ? R.fmtTempo(c.metaSeg) + ', ' : ''}${t('no ritmo de prova de {p}/km', { p: R.fmtPace(rp) })}.${prev ? ' ' + (av?.nivel === 'alta' ? t('Hoje você correria em {x}. Essa meta ainda não dá com as semanas que você tem: uma meta possível agora é {y}. O plano usa o ritmo mais forte que faz sentido e a gente revê no teste.', { x: R.fmtTempo(prev), y: R.fmtTempo(av.possivel) }) : av?.nivel === 'puxada' ? t('Hoje você correria em {x}; o plano é feito pra puxar essa diferença.', { x: R.fmtTempo(prev) }) : t('Pelo seu tempo de hoje, a previsão é {x}.', { x: R.fmtTempo(prev) })) : ''}</li>` : `<li>${plano.comeco ? t('Tudo vai pelo relógio e pela sensação: sem ritmo pra seguir, só correr leve, no ritmo em que dá pra conversar.') : plano.testeW != null ? t('Sem um tempo seu, os treinos vão pela sensação. O teste do meio do plano acerta os ritmos.') : t('Sem um tempo seu, os treinos vão pela sensação.')}</li>`}
    ${plano.testeW != null ? `<li><b>${t('Checagem no meio do caminho')}:</b> ${t('teste de {k} km na semana {n}', { k: testeKm, n: plano.testeW + 1 })}${alvoTeste ? '. ' + t('Até ~{x}, a meta segue firme. Se passar disso, os ritmos se ajustam sozinhos.', { x: alvoTeste }) : '.'}</li>` : ''}
    <li><b>${t('Estrutura')}:</b> ${t('{n} semanas, {d} corridas por semana', { n: plano.n, d: plano.dias })}: ${dias}.${c.perna ? ' ' + t('Perna pesada pelo menos 48 h antes do treino forte ou do longão (nunca na véspera) e perna leve no dia seguinte ao longão.') : ''} ${t('Semana mais leve a cada 4 e polimento no fim.')}</li>
    <li><b>${t('Intensidade')}:</b> ${plano.comeco ? t('tudo leve. No começo é corre e caminha, e a caminhada diminui toda semana até você correr 30 min sem parar. Só no fim entram umas acelerações curtas.') : plano.nivel === 'iniciante' ? t('uns 80% do treino é leve e só 1 treino forte por semana: é assim que a base cresce sem lesão.') : t('uns 80% do treino é leve e no máximo 2 treinos fortes por semana, nunca em dias seguidos.')} ${plano.comeco ? '' : t('O volume sobe uns 10% por semana.')}</li>
    ${plano.comeco ? '' : `<li><b>${t('Longão máximo')}:</b> ${dec(String(plano.maxLg))} km.</li>`}
    <li><b>${t('Volume')}:</b> ${t('de {a} km na 1ª semana até o pico de {b} km. Total do plano: {c} km.', { a: plano.semanas[0].km, b: Math.max(...plano.semanas.map(x => x.km)), c: plano.total })}</li>
    <li><b>${t('Atenção às rodagens')}:</b> ${R.paceSigla('L', cf) ? t('leve de verdade é {p}/km. É isso que deixa você inteira pro longão e pros tiros.', { p: R.paceSigla('L', cf).map(R.fmtPace).join('–') }) : t('leve de verdade é no ritmo em que dá pra conversar. É isso que faz o fôlego crescer sem lesão.')}</li></ul></details>
  ${plano.comeco ? '' : `<div class="card"><div class="row between"><b>${t('Seus ritmos')}</b><button class="back" style="color:var(--accent)" id="cRit">${t('atualizar')}</button></div>
    <table class="pl-tab"><thead><tr><th>${t('Treino')}</th><th>${t('Ritmo (/km)')}</th>${fc ? `<th>${t('FC')}</th>` : ''}</tr></thead><tbody>${ritmos}</tbody></table>
    ${fc ? `<p class="muted small mt">${fc.est ? t('FC máxima estimada pela idade ({n} bpm). Se você souber a sua, coloca no plano pra ficar exata.', { n: fc.v }) : t('Pela sua FC máxima de {n} bpm.', { n: fc.v })} ${t('Use como guia e confie também na sensação.')}</p>` : ''}</div>`}
  <details class="card"><summary><b>${t('Planilha completa')}</b> <span class="muted small">${t('{n} semanas · {k} km', { n: plano.n, k: plano.total })}</span></summary>
    <div class="pl-todas">${plano.semanas.map(sx => `<div class="pl-sem ${sx.n === w ? 'atual' : ''}"><p class="pl-sem-cab"><b>${t('Semana {n}', { n: sx.n + 1 })}</b> · ${fmtData(sx.inicio)} ${t('a')} ${fmtData(sx.fim)} · ${t(R.FASES2[sx.fase].nome)}${sx.teste ? ' + ' + t('teste') : ''} · <b>${dec(String(sx.km))} km</b></p>
      ${sx.sessoes.map(x => `<p class="small"><b>${feitos[x.id] ? '✓ ' : ''}${t(R.DIAS_CURTO[x.dia])}</b> ${esc(x.desc || R.nomeT(x))}</p>`).join('')}</div>`).join('')}</div></details>
  <details class="card"><summary><b>${t('Recadinhos do Igor')}</b></summary><ul class="pl-lista">
    <li>${t('Leve é leve de verdade: se não der pra conversar, diminui.')}</li>
    <li>${t('Descanso entre os tiros é sempre caminhando, no tempo que está escrito. Ele não entra na conta dos km.')}</li>
    <li>${t('Dia muito quente ou com subida: vai pela sensação, não pelo relógio.')}</li>
    <li>${t('As semanas mais leves são de propósito, pra recuperar. Não precisa compensar.')}</li>
    <li>${t('Perdeu um treino? Sem drama, só segue a planilha. Não junta dois treinos fortes na mesma semana.')}</li>
    <li>${t('Dor que muda o jeito de correr = para e avisa o Igor.')}</li>
    ${c.meta !== '5k' ? `<li>${t('Gel sempre com água! Tudo que vai usar na prova (gel, café, tênis) é testado antes, nos longões.')}</li>` : ''}
    ${plano.ensaios ? `<li>${t('Nos longões com "ensaio de nutrição": 30 a 60 g de carboidrato por hora, gel sempre com água, no mesmo horário da prova.')}</li>` : ''}</ul></details>
  <details class="card"><summary><b>🏁 ${t('Dia da prova')}</b></summary><ul class="pl-lista">
    <li><b>${t('Véspera')}:</b> ${t('mais carboidrato nos 2 dias antes (arroz, massa, pão, banana) e menos fibra e gordura no dia anterior. Separa kit, número e tênis e dorme cedo.')}</li>
    <li><b>${t('Café da manhã')}:</b> ${t('2 a 3 horas antes da largada, carboidrato fácil que você já testou nos longões. Nada novo no dia da prova.')}</li>
    <li><b>${t('Cafeína')}:</b> ${pesoKg ? t('só se você já testou no treino: uns {a} a {b} mg (3 a 6 mg por kg), 30 a 60 min antes da largada.', { a: Math.round(pesoKg * 3 / 10) * 10, b: Math.round(pesoKg * 6 / 10) * 10 }) : t('só se você já testou no treino: 3 a 6 mg por kg, 30 a 60 min antes da largada.')}</li>
    <li><b>${t('Aquecimento')}:</b> ${c.meta === '21k' ? t('10 min de trote bem leve e 3 acelerações curtas. Nada de cansar antes.') : t('10 a 15 min de trote leve e 4 acelerações curtas: nos 5 e 10 km a largada já é forte.')}</li>
    <li><b>${t('Ritmo')}:</b> ${rp ? t('os primeiros km uns 5 a 10 s/km mais devagar que o RP (~{a}/km), depois o RP de {b}/km. Na subida e na descida, vai pela FC e não pelo relógio.', { a: R.fmtPace(rp + 8), b: R.fmtPace(rp) }) : t('começa contida e acelera aos poucos. Na subida e na descida, vai pela sensação.')}</li>
    <li><b>${t('Durante')}:</b> ${c.meta === '21k' ? t('gel aos 40 min e 1h20 (30 a 60 g de carboidrato por hora), sempre num posto de água. Pega água desde o começo, mesmo sem sede.') : c.meta === '10k' ? t('água nos postos, em goles. Gel só se a prova passar de 1 hora e você já testou nos treinos.') : t('prova curta: no máximo uns goles de água. Nada de gel.')}</li>
    <li><b>${t('Se o corpo pesar')}:</b> ${t('tira 10 a 15 s/km por 1 a 2 km, respira, toma água e volta pro ritmo. Terminar bem vale mais que forçar.')}</li>
    <li><b>${t('Depois')}:</b> ${t('carboidrato e proteína em até 1 hora e bastante água.')}</li></ul></details>
  ${rev ? '' : RELOGIO() && !acabou ? htmlRelogio() : `<div class="card"><b>📍 ${t('Distância e GPS')}</b><p class="muted">${t('O treino guiado avisa cada trecho pelo tempo, calculado pelo seu ritmo. Pra ver a distância certinha na hora, usa o relógio ou o Strava junto.')}</p></div>`}
  ${!acabou && db.garmin && !rev ? htmlGarmin() : ''}
  <div class="card" style="border:1px solid var(--accent)"><b>⚠ ${t('Cuidado com a canela e o joelho')}</b><p class="muted">${t('Dor que piora correndo ou que dura mais de 2 dias: para e chama o Igor. Treino perdido não se recupera dobrando: segue o plano de onde está.')}</p></div>
  ${rev ? '' : `<button class="link-fim" data-go="corrida" data-arg="novo">${t('Trocar meta / refazer plano')}</button>`}</div>`, rev ? 'admin' : 'home');
  if (rev) $$('[data-cs], #cRit').forEach(b => b.remove()); // o Igor só confere: sem começar treino nem mexer no ritmo dela
  $$('[data-cs]').forEach(b => b.onclick = async () => {
    if (cuidadoSaude(S.perfil || {}) && !db.LS.get('corridaLib')) { const ok = await perguntar(t('Liberação do médico'), t('Na sua ficha você marcou um cuidado de saúde. Corrida forte só com a liberação do seu médico. Se sentir dor no peito, tontura ou falta de ar fora do normal, para na hora.'), t('Tenho liberação'), t('Voltar')); if (!ok) return; db.LS.set('corridaLib', 1); }
    go('corridaTreino', b.dataset.cs);
  });
  if (rev) return ligaRevisao(R, c, rev);
  if ($('#cRit')) $('#cRit').onclick = () => atualizaRitmo(R, c);
  if (prox && RELOGIO() && !acabou) ligaRelogio(R, c, plano, sem, prox);
  if (prox && !acabou && db.garmin) ligaGarmin(R, c, sem, prox);
}

// O app das lojas não recebe push do servidor: o Início confere se o Igor já liberou a planilha de corrida dela
function avisoPlanilhaCorrida() {
  const ped = pedidoCorrida(); if (!ped || !db.corridaPedidos) return;
  db.corridaPedidos.meu(ped.id).then(r => {
    if (!r || !['aprovado', 'refazer'].includes(r.status)) return;
    setTimeout(() => { const v = rotaAtual === 'home' && $('.view .topbar'); if (!v || $('#plAviso')) return;
      v.insertAdjacentHTML('afterend', `<button class="card" id="plAviso" data-go="corrida" style="border:2px solid var(--accent);text-align:left;width:100%"><b>🏃 ${r.status === 'aprovado' ? t('O Igor liberou sua planilha ✓') : t('O Igor deixou um recado')}</b><p class="muted small">${r.status === 'aprovado' ? t('Toca pra ver a sua semana de corrida.') : t('Ele pediu um ajuste antes de liberar.')}</p></button>`); }, 400);
  }).catch(() => {});
}
// Resumo curto da planilha (vai no aviso pro Igor e na lista dele): "21k · 14 semanas · 3x/semana"
const resumoCorrida = (R, c) => { try { const P = R.gerarPlano(c); return `${R.METAS[c.meta].nome} · ${P.n} semanas · ${c.v === 2 ? c.diasSem.length : c.dias}x/semana${c.comeco ? ' · do zero' : ''}`; } catch { return c.meta; } };
const pedidoCorrida = () => { const p = db.LS.get('corridaPedido', null); return p && p.dono === S.perfil?.id ? p : null; };
// Aprovada dias depois e sem prova marcada: a planilha começa na semana de agora, não numa segunda que já passou
function ajustaInicio(R, c) {
  if (c.prova || R.semanaAtual(c.inicio) <= 0) return c;
  let ini = R.segundaDe(); if (!c.comeco && [5, 6, 0].includes(new Date().getDay())) ini = new Date(ini.getTime() + 7 * 86400000);
  return { ...c, inicio: diaLocal(ini) };
}
// Espera do Igor: ela vê que chegou e o que pediu, sem a planilha ainda
function telaEsperaCorrida(R, ped, atual, recado) {
  const c = ped.cfg, M = R.METAS[c.meta];
  render(`<div class="view fx">${topoCorrida()}
  <div class="card hero" style="color:#1a0d00"><span class="pill" style="background:rgba(0,0,0,.18);color:#1a0d00">${t('Meta')}: ${esc(t(M.nome))}</span>
    <div class="logo" style="font-size:1.6rem;margin:8px 0 2px;color:#1a0d00">${recado ? t('O Igor deixou um recado') : c.alerta ? t('O Igor vai falar com você antes') : t('O Igor está conferindo sua planilha')}</div>
    <p style="font-weight:600">${recado ? t('Ele pediu um ajuste antes de liberar.') : c.alerta ? t('Pelo que você marcou na saúde, ele conversa com você antes de montar a planilha. É cuidado, tá? Ele te chama em breve.') : t('Chega já já. Você recebe um aviso quando ele liberar.')}</p></div>
  ${recado ? `<div class="card" style="border:1px solid var(--accent)"><b>💬 ${t('Recado do Igor')}</b><p style="white-space:pre-wrap">${esc(recado)}</p><button class="btn mt" data-go="corrida" data-arg="novo" style="width:100%">${t('Ajustar meu pedido')}</button></div>` : ''}
  <div class="card"><b>${t('O que você pediu')}</b><ul class="pl-lista">
    <li>${esc(t(M.nome))}${c.metaSeg ? ' · ' + R.fmtTempo(c.metaSeg) : ''}${c.prova ? ' · 🏁 ' + fmtData(c.prova) : ''}</li>
    <li>${c.v === 2 ? c.diasSem.map(d => t(R.DIAS_CURTO[d])).join(', ') + ' · ' + t('longão') + ': ' + t(R.DIAS_SEM[c.longao]) : tp(c.dias, '{n} dia', '{n} dias')}</li>
    ${c.teste ? `<li>${t('Tempo recente')}: ${c.teste.km} km ${t('em')} ${R.fmtTempo(c.teste.seg)}</li>` : ''}</ul>
    ${recado ? '' : `<button class="btn ghost sm mt" id="cMuda" style="width:100%">${t('Mudar meu pedido')}</button>`}</div>
  ${atual ? `<button class="btn ghost" data-go="corrida" data-arg="atual" style="width:100%">${t('Enquanto isso, ver minha planilha atual')}</button>` : ''}</div>`, 'home');
  const m = $('#cMuda'); if (m) m.onclick = async () => { if (!(await perguntar(t('Mudar o pedido?'), t('O pedido que está com o Igor sai da fila e você monta de novo.'), t('Mudar'), t('Voltar')))) return; db.corridaPedidos.cancelar(ped.id).catch(() => {}); db.LS.del('corridaPedido'); go('corrida', 'novo', { hist: false }); };
}
// Igor confere a planilha que montei pra aluna: igual ela vai ver, com Liberar / Ajustar / Recado
const plN = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const topoRevisao = rev => rev.ver ? `<div class="topbar"><button class="back" data-go="corridaAlunas">‹ Planilhas de corrida</button><h2>${rev.ped.ajustada ? 'Conferir ajuste' : 'Planilha da ' + esc(rev.nome)}</h2></div>
  <div class="card" style="border:2px solid var(--accent)"><b style="font-size:1.05rem">🏃 Planilha da ${esc(rev.nome)}</b><p class="muted small">${esc(rev.ped.resumo || '')}${rev.ped.decidido_em ? ' · liberada em ' + fmtData(String(rev.ped.decidido_em).slice(0, 10)) : ''}${rev.ped.ajustada ? ' · <b>ajustada por você</b>' : ''}. ${rev.feitas != null ? `${plN(rev.feitas, 'corrida feita', 'corridas feitas')} (o ✓ marca o dia em que ela correu).` : ''} É assim que ela vê.</p>
  ${rev.ped.ajustada ? '<button class="btn mt" id="rvOk" style="width:100%">✓ Salvar ajuste</button>' : ''}<div class="row mt" style="gap:8px"><button class="btn ${rev.ped.ajustada ? 'ghost ' : ''}sm" id="rvAj" style="flex:1">${rev.ped.ajustada ? 'Ajustar de novo' : 'Ajustar planilha'}</button></div></div>`
  : `<div class="topbar"><button class="back" data-go="admin">‹ Painel</button><h2>Conferir planilha</h2></div>
  ${rev.ped.cfg?.alerta ? `<div class="card" style="border:2px solid #e5484d"><b>🚨 URGENTE: fala com ela antes de liberar</b><p class="muted small">Ela marcou: ${esc(rev.ped.cfg.alerta.map(k => ({ dor: 'dor ou lesão agora', coracao: 'problema no coração ou pressão', peito: 'dor no peito, tontura ou desmaio no esforço', gestante: 'gestação' })[k] || k).join('; '))}. A planilha abaixo só vale depois da conversa (e da liberação médica, se for o caso).</p></div>` : ''}
  <div class="card" style="border:2px solid var(--accent)"><b style="font-size:1.05rem">🏃 Planilha da ${esc(rev.nome)}</b><p class="muted small">${esc(rev.ped.resumo || '')}${rev.ped.ajustada ? ' · <b>ajustada por você</b>' : ''}. É exatamente assim que ela vai ver.</p>
  <button class="btn mt" id="rvOk" style="width:100%">✓ Pode subir</button><div class="row mt" style="gap:8px"><button class="btn ghost sm" id="rvAj" style="flex:1">Ajustar</button><button class="btn ghost sm" id="rvRec" style="flex:1">Pedir pra ela mudar</button></div></div>`;
function ligaRevisao(R, c, rev) {
  const fim = () => { toast('Pronto ✓'); go('admin', null, { hist: false }); };
  if ($('#rvOk')) $('#rvOk').onclick = async () => { $('#rvOk').disabled = true; const { feitos: _f, ...limpo } = c; try { await db.corridaPedidos.decidir(rev.ped.id, 'aprovado', null, rev.ped.ajustada ? (rev.ver ? { ...limpo, feitos: rev.feitosDela || {} } : c) : null); toast(rev.ver ? `Ajuste salvo ✓ A ${rev.nome} já vê a versão nova.` : `Liberada ✓ A ${rev.nome} recebe o aviso agora.`); go(rev.ver ? 'corridaAlunas' : 'admin', null, { hist: false }); } catch (e) { $('#rvOk').disabled = false; toast(traduzErro(e), true); } };
  $('#rvAj').onclick = () => montarCorrida(R, rev);
  if ($('#rvRec')) $('#rvRec').onclick = () => {
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Recado pra ${esc(rev.nome)}</h2><p class="muted small">Ela vê o recado e monta o pedido de novo. Ex.: "Com 15 km por semana, 21k em 8 semanas é arriscado. Coloca a prova de março."</p><textarea class="input" id="rvT" rows="4"></textarea><div class="row"><button class="btn ghost sm" id="rvC" style="flex:1">Cancelar</button><button class="btn sm" id="rvS" style="flex:1">Enviar</button></div></div></div>`);
    $('#rvC').onclick = closeOverlay;
    $('#rvS').onclick = async () => { const tx = $('#rvT').value.trim(); if (!tx) return toast('Escreve o recado antes.', true); $('#rvS').disabled = true; try { await db.corridaPedidos.decidir(rev.ped.id, 'refazer', tx); closeOverlay(); fim(); } catch (e) { $('#rvS').disabled = false; toast(traduzErro(e), true); } };
  };
}
routes.corridaRevisar = async (id, pedEditado = null) => {
  const R = await importaCorrida(); if (!R) return;
  let ped = pedEditado; if (!ped) { const l = await db.corridaPedidos.pendentes().catch(() => []); ped = l.find(x => x.id === id); }
  if (!ped && db.corridaPedidos.porId) ped = await db.corridaPedidos.porId(id).catch(() => null); // planilha já liberada (aba Planilhas de corrida)
  if (ped && !ped.status && !pedEditado) ped.status = 'aguardando'; // veio da lista de pendentes
  if (!ped || !['aguardando', 'aprovado'].includes(ped.status)) { db.registrarErro?.({ msg: 'conferir corrida: ' + (ped ? 'status ' + ped.status : 'não achou ' + id), onde: 'corridaRevisar', tela: 'corridaRevisar' }); toast('Essa planilha já foi conferida.'); return go('admin', null, { hist: false }); }
  const rev = { ped, nome: String(ped.profiles?.nome || 'aluna').split(' ')[0], perfil: ped.profiles || {}, ver: ped.status === 'aprovado' };
  if (rev.ver) ped.inicioOrig = ped.inicioOrig || ped.cfg?.inicio; // ajuste de planilha em andamento não recomeça do zero
  const c = rev.ver ? { ...ped.cfg } : ajustaInicio(R, ped.cfg); // liberada: a data de início é a dela, não muda
  if (rev.ver && c.v === 2) { // ✓ nos dias em que ela correu (corridas registradas no app)
    rev.feitosDela = ped.cfg.feitos || {};
    const P = R.gerarPlano(c), corr = await db.corridaPedidos.corridasDe?.([ped.aluna_id], P.semanas[0].inicio + 'T00:00:00').catch(() => []) || [], dias = new Set(corr.map(x => diaLocal(x.finalizada_em)));
    c.feitos = Object.fromEntries(P.semanas.flatMap(w => w.sessoes).filter(x => dias.has(x.data)).map(x => [x.id, 1])); rev.feitas = corr.length;
  }
  if (c.v === 2) return telaPlanilha(R, c, rev);
  // Plano do zero (corre/caminha): mostra as semanas em lista
  const P = R.gerarPlano(c);
  render(`<div class="view fx">${topoRevisao(rev)}<div class="card"><b>${esc(t(R.METAS[c.meta].nome))} do zero · ${P.n} semanas</b><div class="pl-todas">${P.semanas.map((w, i) => `<div class="pl-sem"><div class="pl-sem-cab"><b>Semana ${i + 1}</b></div><p class="muted small">${w.sessoes.map(x => esc(R.nomePt(x))).join(' · ')}</p></div>`).join('')}</div></div></div>`, 'admin');
  ligaRevisao(R, c, rev);
};
// Aba "Planilhas de corrida" (Igor, 10/12): quem está com planilha liberada, em que semana está e o que já correu
routes.corridaAlunas = async () => {
  if (S.perfil?.role !== 'admin') return go('home');
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="admin">‹ Painel</button><h2>Planilhas de corrida</h2></div><p class="muted">Carregando…</p></div>`, 'admin');
  const R = await importaCorrida(); if (!R) return;
  const [ativas, pend] = await Promise.all([db.corridaPedidos.ativas().catch(() => []), db.corridaPedidos.pendentes().catch(() => [])]);
  const desde = new Date(Date.now() - 14 * 86400000).toISOString(), corr = await db.corridaPedidos.corridasDe?.(ativas.map(x => x.aluna_id), desde).catch(() => []) || [];
  const linhas = ativas.map(x => {
    let info = '', estado = 0; try { const P = R.gerarPlano(x.cfg), w = R.semanaAtual(x.cfg.inicio); estado = w < 0 ? 1 : w >= P.n ? 3 : 2; info = w < 0 ? `começa ${fmtData(x.cfg.inicio)}` : w >= P.n ? 'plano concluído' : `semana ${w + 1} de ${P.n} · ${P.semanas[w].km} km na semana`; } catch { info = 'planilha antiga'; }
    const dela = corr.filter(c => c.aluna_id === x.aluna_id), ult = dela[0];
    return { x, info, estado, n14: dela.length, ult };
  }).sort((a, b) => (a.estado === 3) - (b.estado === 3) || String(a.x.profiles?.nome || '').localeCompare(String(b.x.profiles?.nome || '')));
  const card = ({ x, info, n14, ult, estado }) => `<button class="linhacard" style="width:100%;text-align:left;gap:8px" data-go="corridaRevisar" data-arg="${esc(x.id)}"><span style="flex:1;min-width:0"><b>${esc(x.profiles?.nome || 'Aluna')}</b><span class="muted small" style="display:block">${esc(R.METAS[x.cfg.meta]?.nome || '')}${x.cfg.comeco ? ' do zero' : ''} · ${x.cfg.v === 2 ? (x.cfg.diasSem || []).length : x.cfg.dias}x/semana · ${esc(info)}</span><span class="small" style="display:block;color:${estado === 2 && !n14 ? '#e5484d' : 'var(--muted)'}">${n14 ? `${plN(n14, 'corrida', 'corridas')} nos últimos 14 dias · última ${fmtData(diaLocal(ult.finalizada_em))}` : estado === 2 ? 'nenhuma corrida registrada nos últimos 14 dias' : ''}</span></span><span aria-hidden="true">›</span></button>`;
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="admin">‹ Painel</button><h2>Planilhas de corrida</h2></div>
    ${pend.length ? `<div class="card" style="border:1px solid var(--accent)"><b>${plN(pend.length, 'planilha esperando você', 'planilhas esperando você')}</b>${pend.map(p => `<div class="linhacard" style="gap:8px"><span style="flex:1"><b>${esc(p.profiles?.nome || 'Aluna')}</b><span class="muted small" style="display:block">${esc(p.resumo || '')}</span></span><button class="btn sm" style="width:auto" data-go="corridaRevisar" data-arg="${esc(p.id)}">Conferir</button></div>`).join('')}</div>` : ''}
    <p class="muted small">${plN(linhas.length, 'aluna com planilha de corrida', 'alunas com planilha de corrida')}. Toca no nome pra ver a planilha inteira, o que ela já correu e ajustar.</p>
    ${linhas.length ? linhas.map(card).join('') : '<div class="card"><p class="muted">Nenhuma aluna com planilha de corrida liberada ainda.</p></div>'}</div>`, 'admin');
};
function montarCorrida(R, rev = null) {
  const ant = rev ? rev.ped.cfg : cfgCorrida(), st = { meta: ant?.meta || '21k', comeco: !!ant?.comeco && ant?.meta === '5k', dist: 5, diasSem: ant?.diasSem || [1, 3, 6], longao: ant?.longao ?? 6, kmAtual: ant?.kmAtual || null, perna: ant?.perna ?? 0, fcMax: ant?.fcMax || '', maiorRecente: ant?.maiorRecente || null, objetivo: ant?.objetivo || (ant?.metaSeg ? 'alvo' : 'baixar'), kmDiaMax: ant?.kmDiaMax || 0, lgMax: ant?.lgMax || 0, saude: { ...(ant?.saude || {}) } };
  const opt = (k, v, rot, on) => `<button class="${on ? 'on' : ''}" data-k="${k}" data-v="${v}">${rot}</button>`;
  const lerCampos = () => { st.tempo = $('#cTempo')?.value ?? st.tempo; st.prova = $('#cProva')?.value ?? st.prova; st.alvo = $('#cAlvoT')?.value ?? st.alvo; st.fcMax = $('#cFc')?.value ?? st.fcMax; };
  const desenha = () => {
    const ds = [...st.diasSem].sort((a, b) => a - b); if (!ds.includes(st.longao)) st.longao = ds[ds.length - 1];
    render(`<div class="view fx">${rev ? `<div class="topbar"><button class="back" data-go="corridaRevisar" data-arg="${esc(rev.ped.id)}">‹ Voltar</button><h2>Ajustar planilha</h2></div><div class="card" style="border:1px solid var(--accent)"><b>Ajustando a planilha da ${esc(rev.nome)}</b><p class="muted small">Muda o que precisar e toca em "Montar minha planilha" pra ver de novo antes de liberar.</p></div>` : topoCorrida()}
    <div class="lib" style="aspect-ratio:16/9;background-position:50% 22%;background-image:url(icons/corrida_igor.jpg), linear-gradient(160deg,#5c2a08,#1a1a1d 70%)"><b style="font-size:26px">${t('Planilha de corrida')}</b><span>${t('Montada pra sua meta, dia a dia, com o ritmo certo de cada treino')}</span></div>
    <p class="muted">${t('Do mesmo jeito que o Igor monta: cada treino descrito em km, nos dias que você corre, com semanas mais leves, um teste no meio, um treino que imita a prova e semanas mais tranquilas antes dela.')}</p>
    <h3>${t('Qual a meta?')}</h3><div class="spin-filtro quebra" role="group">${['5k', '10k', '21k'].map(m => opt('meta', m, t(R.METAS[m].nome), st.meta === m)).join('')}</div>
    ${st.meta === '5k' ? `<div class="spin-filtro quebra" role="group">${opt('comeco', '0', t('Já corro 20 min seguidos'), !st.comeco)}${opt('comeco', '1', t('Ainda não'), st.comeco)}</div>` : ''}
    <h3>${t('Em quais dias você corre?')}</h3><div class="spin-filtro pl-dias" role="group">${R.DIAS_CURTO.map((n, d) => opt('dia', d, t(n), ds.includes(d))).join('')}</div>
    <p class="muted small">${t('De 2 a 5 dias. Escolhe dias com pelo menos um de folga entre eles, se der.')}</p>
    <h3>${t('Qual dia é a corrida mais comprida (longão)?')}</h3><div class="spin-filtro quebra" role="group">${ds.map(d => opt('longao', d, t(R.DIAS_CURTO[d]), st.longao === d)).join('')}</div>
    ${st.comeco ? '' : `<h3>${t('Quanto você corre por semana hoje?')}</h3><div class="spin-filtro quebra" role="group">${[[8, t('até 10 km')], [15, '10–20 km'], [25, '20–30 km'], [35, '30–40 km'], [45, t('40 km ou mais')]].map(([v, r]) => opt('kmAtual', v, r, st.kmAtual === v)).join('')}</div>
    <h3>${t('Maior corrida dos últimos 2 meses')}</h3><div class="spin-filtro quebra" role="group">${[[3, t('até 3 km')], [5, '5 km'], [8, '8 km'], [12, '12 km'], [16, t('16 km ou mais')]].map(([v, r]) => opt('maiorRecente', v, r, st.maiorRecente === v)).join('')}</div>
    <h3>${t('Um tempo recente seu')}</h3><p class="muted small">${t('O melhor que você fez nos últimos 2 meses. Não sabe? Deixa em branco: os treinos vão pela sensação e o teste do meio do plano acerta o ritmo.')}</p>
    <div class="spin-filtro quebra" role="group">${[3, 5, 10, 21.0975].map(k => opt('dist', k, k > 21 ? '21 km' : k + ' km', st.dist === k)).join('')}</div>
    <input class="input" id="cTempo" inputmode="numeric" placeholder="${t('ex.: 32:00')}" aria-label="${t('Tempo')}" autocomplete="off" value="${esc(st.tempo || '')}">
    <h3>${t('Qual o seu objetivo?')}</h3><div class="spin-filtro quebra" role="group">${opt('objetivo', 'terminar', t('Terminar bem'), st.objetivo === 'terminar')}${opt('objetivo', 'baixar', t('Baixar meu tempo'), st.objetivo === 'baixar')}${opt('objetivo', 'alvo', t('Um tempo-alvo'), st.objetivo === 'alvo')}</div>
    ${st.objetivo === 'alvo' ? `<input class="input" id="cAlvoT" inputmode="numeric" placeholder="${st.meta === '21k' ? t('ex.: 2:00:00') : st.meta === '10k' ? t('ex.: 55:00') : t('ex.: 27:00')}" aria-label="${t('Tempo-meta')}" autocomplete="off" value="${esc(st.alvo || '')}">` : ''}
    <h3>${t('Faz musculação de perna?')}</h3><div class="spin-filtro quebra" role="group">${opt('perna', 0, t('Não'), !st.perna)}${opt('perna', 1, t('1x por semana'), st.perna === 1)}${opt('perna', 2, t('2x por semana'), st.perna === 2)}</div>
    <h3>${t('Seu batimento máximo (opcional)')}</h3><input class="input" id="cFc" inputmode="numeric" placeholder="${t('do relógio · não sabe? deixa em branco')}" aria-label="${t('FC máxima')}" autocomplete="off" value="${esc(String(st.fcMax || ''))}">`}
    <h3>${t('Sua saúde')}</h3><p class="muted small">${t('Marca o que valer pra você. Se não for nada, deixa tudo desmarcado.')}</p><div class="pl-saude">${R.TRIAGEM.map(x => `<button class="chk ${st.saude[x.k] ? 'on' : ''}" data-k="saude" data-v="${x.k}" aria-pressed="${!!st.saude[x.k]}">${st.saude[x.k] ? '☑' : '☐'} ${t(x.txt)}</button>`).join('')}</div>
    <h3>${t('Data da prova (opcional)')}</h3><input class="input" id="cProva" type="date" min="${diaLocal()}" value="${esc(st.prova || '')}" aria-label="${t('Data da prova')}">
    <p class="muted small">${t('Sem data: o plano tem {n} semanas.', { n: st.comeco ? R.SEMANAS_COMECO : R.PADRAO2[st.meta] })}</p>
    <button class="btn" id="cGerar">${t('Montar minha planilha')}</button></div>`, 'home');
    $$('[data-k]').forEach(b => b.onclick = () => {
      lerCampos(); const k = b.dataset.k, v = b.dataset.v;
      if (k === 'dia') { const d = +v, i = st.diasSem.indexOf(d); if (i >= 0) { if (st.diasSem.length <= 2) return toast(t('Escolhe pelo menos 2 dias.'), true); st.diasSem.splice(i, 1); } else { if (st.diasSem.length >= 5) return toast(t('No máximo 5 dias: descanso também é treino.'), true); st.diasSem.push(d); } }
      else if (k === 'qtd') st.diasSem = [[1, 4], [1, 3, 6], [1, 3, 5, 6]][+v - 2];
      else if (k === 'saude') st.saude[v] = !st.saude[v];
      else if (k === 'objetivo') st.objetivo = v;
      else st[k] = k === 'meta' ? v : k === 'comeco' ? v === '1' : +v;
      if (k === 'meta' && v !== '5k') st.comeco = false; desenha();
    });
    $('#cGerar').onclick = async () => {
      lerCampos(); st.tempo = st.tempo || ''; st.prova = st.prova || '';
      let vdot = null;
      if (!st.comeco && st.tempo.trim()) { const seg = R.lerTempo(st.tempo); vdot = seg && R.vdotDe(st.dist, seg); if (!vdot) return toast(t('Esse tempo não parece certo. Confere e tenta de novo.'), true); }
      const metaSeg = !st.comeco && st.objetivo === 'alvo' && String(st.alvo || '').trim() ? R.lerTempo(st.alvo) : null;
      if (metaSeg && !R.vdotDe(R.METAS[st.meta].km, metaSeg)) return toast(t('Esse tempo-meta não parece certo. Confere e tenta de novo.'), true);
      const fcMax = +st.fcMax || null; if (fcMax && (fcMax < 140 || fcMax > 230)) return toast(t('Essa FC máxima não parece certa. Deixa em branco se não souber.'), true);
      const MAX = st.comeco ? R.MAX_SEMANAS : 20;
      // De sexta a domingo, a planilha começa na segunda que vem (a semana já foi quase toda)
      let semanas = null, inicio = R.segundaDe(); if (!st.comeco && [5, 6, 0].includes(new Date().getDay())) inicio = new Date(inicio.getTime() + 7 * 86400000);
      if (st.prova) {
        semanas = R.semanasAte(st.prova); const minimo = R.METAS[st.meta].min;
        if (semanas == null || semanas < (st.comeco ? 4 : 6)) return toast(t('A prova tá perto demais pra um plano. Escolhe outra data ou deixa sem data.'), true);
        if (semanas < minimo && !(await perguntar(t('Prazo curto'), t('Pra {k} o ideal são {n} semanas ou mais. Dá pra fazer um plano mais curto, focado em chegar bem. Seguir?', { k: t(R.METAS[st.meta].nome), n: minimo }), t('Seguir'), t('Trocar data')))) return;
        if (semanas > MAX) { inicio = new Date(inicio.getTime() + (semanas - MAX) * 7 * 86400000); semanas = MAX; }
      }
      const base = { meta: st.meta, comeco: st.comeco, vdot, teste: vdot ? { km: st.dist, seg: R.lerTempo(st.tempo), em: diaLocal() } : null, prova: st.prova || null, inicio: diaLocal(inicio), semanas, feitos: {} };
      const saude = Object.fromEntries(Object.entries(st.saude).filter(([, v]) => v)), alerta = R.alertaSaude(saude);
      const cfg = { ...base, v: 2, diasSem: [...st.diasSem].sort((a, b) => a - b), longao: st.longao, kmAtual: st.kmAtual || null, metaSeg, perna: st.perna || 0, fcMax,
        objetivo: st.objetivo, maiorRecente: st.maiorRecente || null, kmDiaMax: st.kmDiaMax || null, lgMax: st.lgMax || null, saude, lesaoRecente: !!saude.lesao6 };
      if (cfg.comeco) Object.assign(cfg, { kmAtual: null, maiorRecente: null, metaSeg: null, objetivo: 'terminar', vdot: null, teste: null }); // do zero: planilha de quem está começando (corre/caminha nas 4 primeiras semanas)
      if (alerta.length) cfg.alerta = alerta; // dor, coração, peito/tontura ou gestação: não monta; o Igor fala com ela antes (URGENTE)
      if (rev) { if (rev.ver && rev.ped.inicioOrig) cfg.inicio = rev.ped.inicioOrig; rev.ped.cfg = cfg; rev.ped.ajustada = true; return routes.corridaRevisar(rev.ped.id, rev.ped); } // o Igor ajustou: volta pra conferir antes de liberar
      if (S.perfil?.role === 'admin' || !db.corridaPedidos) { salvaCorrida(cfg); toast(t('Planilha montada ✓')); return go('corrida', null, { hist: false }); } // a do próprio Igor não espera
      // Aluna: a planilha vai pro Igor conferir antes de aparecer pra ela
      $('#cGerar').disabled = true;
      try {
        const r = await db.corridaPedidos.pedir(cfg, (cfg.alerta ? '🚨 URGENTE · ' + cfg.alerta.map(k => R.TRIAGEM.find(x => x.k === k)?.txt).join('; ') + ' · ' : '') + resumoCorrida(R, cfg));
        if (r.status === 'aprovado') { salvaCorrida(cfg); db.LS.del('corridaPedido'); toast(t('Planilha montada ✓')); }
        else db.LS.set('corridaPedido', { id: r.id, dono: S.perfil?.id, cfg, em: Date.now() });
        go('corrida', null, { hist: false });
      } catch (e) { $('#cGerar').disabled = false; toast(t('Sem internet pra mandar pro Igor agora. Tenta de novo daqui a pouco.'), true); }
    };
  };
  desenha();
}

// TREINO DE CORRIDA GUIADO ----------------------------------------------------------------------
const corridaGuardada = id => { const g = db.LS.get('corridaAberta', null); return g && g.dono === S.perfil?.id && g.id === id && Date.now() - g.em < 12 * 3600000 ? g : null; };
function registraCorrida(s, seg, total, nomePt, quando = null, origem = '', km = 0) {
  if (seg < 60) return false;
  const completa = seg >= total * 0.9 || (s.km > 0 && km >= s.km * 0.9); // planilha em km: vale a distância que o relógio mediu
  if (origem === 'celular') lancarCorridaNoStrava(s, seg, quando, completa ? s.km : (s.km || 0) * seg / Math.max(1, total), nomePt);
  novaFila({ s: { titulo: `Corrida · ${nomePt}${origem === 'garmin' ? ' · Garmin' : ''}`, total: 1 }, sid: null, seriesOk: true, series: [], patch: { duracao_s: seg, exercicios_feitos: completa ? 1 : 0, exercicios_total: 1, finalizada_em: quando || new Date().toISOString() } }); // " · Garmin": o tira-dúvidas (IA) pula esse treino (contrato da Garmin)
  S.sessoes = null;
  if (completa) { const c = cfgCorrida(); if (c) salvaCorrida({ ...c, feitos: { ...(c.feitos || {}), [s.id]: true } }); }
  return true;
}
routes.corridaTreino = async (id) => {
  const R = await importaCorrida(); if (!R || rotaAtual !== 'corridaTreino') return;
  const c = cfgCorrida(); if (!c) return go('corrida');
  const plano = R.gerarPlano(c), s = R.sessaoPorId(plano, id); if (!s) return go('corrida');
  pararSpin?.();
  render(`<div class="view fx spin-view"><div class="topbar"><button class="back" id="cVolta">‹ ${t('Corrida')}</button><span class="pill">${t('Semana {n}', { n: s.sem + 1 })} · ${t('{n} min', { n: s.min })}</span></div>${R.htmlPlayer(s, c, S.perfil)}</div>`);
  const km = R.METAS[c.meta].km;
  const feitoTela = async (seg, total, registrado) => {
    const completa = registrado && seg >= total * 0.9, mins = Math.max(1, Math.round(seg / 60)), k = R.kcalSessao(S.perfil, s, c.vdot, km, seg);
    render(`<div class="view fx"><div class="card hero" style="color:#1a0d00;text-align:center"><div class="logo" style="font-size:2.4rem;color:#1a0d00">${completa ? t('Corrida feita!') + ' 🔥' : registrado ? t('Boa, registrado!') : t('Treino pulado')}</div><p style="font-weight:700;font-size:1.1rem">${seg < 60 ? t('{n} s correndo', { n: seg }) : t('{n} min correndo', { n: mins })}${kcalTxt(k)}</p><p style="font-weight:600">${esc(R.nomeT(s))}</p></div>
    <p class="muted center">${!registrado ? t('Menos de 1 min não conta como treino.') : completa ? t('Bebe água e alonga panturrilha, posterior e quadril. Conta como treino da semana.') : t('Treino incompleto fica no seu histórico, mas não pontua nem conta na semana.')}</p>
    ${registrado ? `<button class="btn" id="crStory">${t('Postar no story')}</button>` : ''}<button class="btn ${registrado ? 'ghost' : ''}" data-go="corrida">${t('Voltar pro plano')}</button></div>`, 'home');
    if ($('#crStory')) $('#crStory').onclick = async () => {
      const bt = $('#crStory'), rot = bt.textContent; if (bt.disabled) return; bt.disabled = true; bt.textContent = t('Gerando imagem…');
      const stk = streakDias(await sessoesComFila(S.perfil).catch(() => []));
      let r; try { r = await cardImagem({ nome: primeiroNome(S.perfil.nome), titulo: `${t('Corrida')} · ${R.nomeT(s)}`, minutos: mins, exercicios: 1, series: 0, streak: stk.semanas, data: dataLocal(Date.now(), { day: 'numeric', month: 'short' }), insta: C.INSTAGRAM, completo: completa, rotulo: completa ? t('CORRIDA|FEITA') : t('CORRIDA|REGISTRADA'), stat2: k ? [`~${num(k)}`, 'kcal'] : [`${s.blocos.length}`, t('blocos')] }); } catch { r = 'erro'; } finally { if (document.body.contains(bt)) { bt.disabled = false; bt.textContent = rot; } }
      if (r === 'erro') return toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true);
      if (r !== 'cancel') pontosStory(r);
    };
    // Teste ou prova: pede o tempo e recalcula os ritmos
    if (registrado && (s.tipo === 'teste' || s.tipo === 'prova')) setTimeout(() => atualizaRitmo(R, cfgCorrida() || c, s.tipo === 'teste' ? 3 : km, s.tipo === 'teste' ? t('Quanto deu seu teste de 3 km?') : t('Qual foi seu tempo na prova?')), 600);
  };
  const g = corridaGuardada(s.id);
  pararSpin = R.iniciarPlayer(s, c, {
    manterTela: manterTelaAcesa, soltarTela, retomar: g,
    salvar: st => st ? db.LS.set('corridaAberta', { ...st, dono: S.perfil?.id }) : db.LS.del('corridaAberta'),
    aoTerminar: ({ seg, total }) => { pararSpin = null; db.LS.del('corridaAberta'); const ok = registraCorrida(s, seg, total, R.nomePt(s), null, 'celular'); feitoTela(seg, total, ok); beep('fim'); },
    aoSair: async ({ seg, total, comecou, voltar }) => {
      if (!comecou) { pararSpin?.(); pararSpin = null; db.LS.del('corridaAberta'); return go('corrida'); }
      const o = await escolher(t('Sair do treino?'), seg >= 60 ? t('Você correu {n} min desse treino.', { n: Math.round(seg / 60) }) : t('Menos de 1 min não conta como treino.'), seg >= 60 ? [t('Continuar correndo'), t('Registrar e sair'), t('Sair sem registrar')] : [t('Continuar correndo'), t('Sair')]);
      if (o <= 0 || rotaAtual !== 'corridaTreino') return voltar();
      pararSpin?.(); pararSpin = null; db.LS.del('corridaAberta');
      if (o === 1 && seg >= 60) { const ok = registraCorrida(s, seg, total, R.nomePt(s), null, 'celular'); return feitoTela(seg, total, ok); }
      go('corrida');
    },
  });
  if (g) toast(t('Seu treino ficou pausado. Toca em Seguir quando estiver pronta.'));
  $('#cVolta').onclick = () => $('#cSair').click();
};
// SPINNING GUIADO ---------------------------------------------------------------------
const cardSpin = mini => `<button class="lib ${mini ? 'mini' : ''}" data-go="spin" data-bg="icons/spin_s.jpg"><b>${t('Spinning')}</b><span>${emCasa() ? t('Precisa de bike') : t('Aulas guiadas · 10 a 30 min')}</span></button>`;
// Spinning sem sinal e sem o app instalado ainda: o import falha; avisa e tenta de novo com outro endereço
const importaSpin = () => import('./spin.js').catch(() => import('./spin.js?r=' + Date.now())).catch(() => { toast(t('Sem internet pra abrir as aulas agora. Depois da 1ª vez elas abrem sem sinal.'), true); return null; });
routes.spin = async (filtro) => {
  const SP = await importaSpin(); if (!SP) { if (rotaAtual === 'spin') go('lib', null, { hist: false }); return; } if (rotaAtual !== 'spin') return;
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="lib">‹ ${t('Programas')}</button><h2>${t('Spinning')}</h2></div>${SP.htmlLista(filtro, S.perfil)}</div>`, 'home');
  $$('[data-dur]').forEach(b => b.onclick = () => go('spin', b.dataset.dur || '', { hist: false }));
  $$('[data-spin]').forEach(b => b.onclick = e => { e.stopPropagation(); go('spinAula', b.dataset.spin); });
};
// Aula pela metade guardada no celular (12 h): recarregou ou o Android fechou o app, ela continua de onde parou
const spinGuardada = () => { const g = db.LS.get('spinAberta', null); return g && g.dono === S.perfil?.id && Date.now() - g.em < 12 * 3600000 ? g : null; };
const fezSpin = (g, a) => Math.max(0, Math.round((g.feito || 0) + (a.blocos[g.i]?.seg || 0) - (g.resta || 0)));
// Abriu o app com uma aula pela metade: continuar, registrar ou descartar (pergunta uma vez)
async function ofereceSpin() {
  const g = spinGuardada(); if (!g || g.perguntou || S.sessao || document.querySelector('#overlay .modal')) return;
  db.LS.set('spinAberta', { ...g, perguntou: true });
  const SP = await importaSpin(), a = SP?.AULAS.find(x => x.id === g.id); if (!a) return db.LS.del('spinAberta');
  if (rotaAtual !== 'home') return;
  const seg = fezSpin(g, a), total = a.blocos.reduce((x, b) => x + b.seg, 0);
  const o = await escolher(t('Aula pela metade'), t('Sua aula {x} ficou em {t}.', { x: SP.nomeAula(a), t: fmtMin(seg) }), [t('Continuar a aula'), ...(seg >= 60 ? [t('Registrar o que pedalei')] : []), t('Descartar')]);
  if (o === 0) return go('spinAula', a.id);
  if (o < 0) return;
  db.LS.del('spinAberta'); if (o === 1 && seg >= 60) { registraSpin(a, seg, total); toast(seg >= total * 0.9 ? t('Aula registrada ✓') : t('Aula registrada ✓ (incompleta não pontua)')); if (rotaAtual === 'home') routes.home(); }
}
// Só aula quase inteira (90%) conta como treino completo (pontos, desafio, semana), igual à regra do treino
function registraSpin(a, seg, total) {
  if (seg < 60) return false; // menos de 1 min pedalando não vira treino
  const completa = seg >= total * 0.9, titulo = `Spinning · ${a.nome} ${a.min}`, fim = new Date().toISOString();
  novaFila({ s: { titulo, total: 1 }, sid: null, seriesOk: true, series: [], patch: { duracao_s: seg, exercicios_feitos: completa ? 1 : 0, exercicios_total: 1, finalizada_em: fim } });
  S.sessoes = null; limpaFresco(); return true;
}
routes.spinAula = async (id) => {
  const SP = await importaSpin(); if (!SP || rotaAtual !== 'spinAula') return;
  const a = SP.AULAS.find(x => x.id === id); if (!a) return go('spin');
  pararSpin?.();
  render(`<div class="view fx spin-view"><div class="topbar"><button class="back" id="sVolta">‹ ${t('Aulas')}</button><span class="pill">${t('Spinning')} · ${t('{n} min', { n: SP.duracaoAula(a) })}</span></div>${SP.htmlPlayer(a, S.perfil)}</div>`);
  const feitoTela = (seg, total, registrado) => {
    const completa = registrado && seg >= total * 0.9, semSinal = registrado && navigator.onLine === false, mins = Math.max(1, Math.round(seg / 60));
    render(`<div class="view fx"><div class="card hero" style="color:#1a0d00;text-align:center"><div class="logo" style="font-size:2.4rem;color:#1a0d00">${completa ? t('Aula feita!') + ' 🔥' : registrado ? t('Boa, registrado!') : t('Aula pulada')}</div><p style="font-weight:700;font-size:1.1rem">${seg < 60 ? t('{n} s pedalando', { n: seg }) : t('{n} min pedalando', { n: mins })}${kcalTxt(SP.kcalFeitoSpin(S.perfil, a, seg))}</p><p style="font-weight:600">${esc(SP.nomeAula(a))}</p></div>
    <p class="muted center">${!registrado ? t('Menos de 1 min pedalando não conta como treino.') : completa ? t('Bebe água e alonga a panturrilha e o quadril. Conta como treino da semana.') : t('Aula incompleta fica no seu histórico, mas não pontua nem conta na semana.')}${semSinal ? ' ' + t('Sem internet agora: tá guardado no celular e eu envio quando o sinal voltar.') : ''}</p>
    ${registrado ? `<button class="btn" id="spStory">${t('Postar no story')}</button>` : ''}<button class="btn ${registrado ? 'ghost' : ''}" data-go="home">${t('Voltar pro início')}</button><button class="btn ghost" data-go="spin">${t('Ver outras aulas')}</button></div>`, 'home');
    if ($('#spStory')) $('#spStory').onclick = async () => {
      const bt = $('#spStory'), rot = bt.textContent; if (bt.disabled) return; bt.disabled = true; bt.textContent = t('Gerando imagem…');
      const st = streakDias(await sessoesComFila(S.perfil).catch(() => [])), k = SP.kcalFeitoSpin(S.perfil, a, seg);
      let r; try { r = await cardImagem({ nome: primeiroNome(S.perfil.nome), titulo: `${t('Spinning')} · ${SP.nomeAula(a)}`, minutos: mins, exercicios: 1, series: 0, streak: st.semanas, data: dataLocal(Date.now(), { day: 'numeric', month: 'short' }), insta: C.INSTAGRAM, completo: completa, rotulo: completa ? t('AULA|FEITA') : t('AULA|REGISTRADA'), stat2: k ? [`~${num(k)}`, 'kcal'] : [`${a.blocos.length}`, t('blocos')] }); } catch { r = 'erro'; } finally { if (document.body.contains(bt)) { bt.disabled = false; bt.textContent = rot; } }
      if (r === 'erro') return toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true);
      if (r !== 'cancel') pontosStory(r);
    };
  };
  const g = spinGuardada(), retomar = g && g.id === a.id ? g : null;
  pararSpin = SP.iniciarPlayer(a, {
    manterTela: manterTelaAcesa, soltarTela, retomar,
    salvar: st => st ? db.LS.set('spinAberta', { ...st, dono: S.perfil?.id }) : db.LS.del('spinAberta'),
    aoTerminar: ({ seg, total }) => { pararSpin = null; db.LS.del('spinAberta'); const ok = registraSpin(a, seg, total); feitoTela(seg, total, ok); beep('fim'); },
    aoSair: async ({ seg, total, comecou, voltar }) => {
      if (!comecou) { pararSpin?.(); pararSpin = null; db.LS.del('spinAberta'); return go('spin'); }
      const o = await escolher(t('Sair da aula?'), seg >= 60 ? t('Você pedalou {n} min dessa aula.', { n: Math.round(seg / 60) }) : t('Você pedalou menos de 1 min: isso não conta como treino.'), seg >= 60 ? [t('Continuar pedalando'), t('Registrar e sair'), t('Sair sem registrar')] : [t('Continuar pedalando'), t('Sair')]);
      if (o <= 0 || rotaAtual !== 'spinAula') return voltar(); // voltar do celular no pop-up: continua a aula
      pararSpin?.(); pararSpin = null; db.LS.del('spinAberta');
      if (o === 1 && seg >= 60) { const ok = registraSpin(a, seg, total); return feitoTela(seg, total, ok); }
      go('spin');
    },
  });
  if (retomar) toast(t('Sua aula ficou pausada em {t}. Toca em Seguir quando estiver pronta.', { t: fmtMin(fezSpin(retomar, a)) }));
  $('#sVolta').onclick = () => $('#sSair').click();
};
// O TIME (comunidade) -----------------------------------------------------------------
routes.comunidade = async () => {
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><h2>${t('O time')}</h2></div><div class="card"><p class="muted">${t('Carregando…')}</p></div></div>`, 'home');
  const d = await rapido(db.comunidade(), null, 8000); if (rotaAtual !== 'comunidade') return;
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><h2>${t('O time')}</h2></div>
  <button class="btn" data-go="mural">📣 ${t('Mural do time')}</button>
  ${d ? A.htmlTime(d) : `<div class="card"><b>${t('O time abre já já 🔥')}</b><p class="muted">${t('Sem conexão com o time agora. Tenta de novo daqui a pouco.')}</p><button class="btn ghost sm mt" id="tn" style="width:100%">↻ ${t('Tentar de novo')}</button></div>`}</div>`, 'home');
  if ($('#tn')) $('#tn').onclick = () => routes.comunidade();
};
// RESUMO DA SEMANA ---------------------------------------------------------------------
routes.semana = async (arg) => {
  const [key, aba] = String(arg || '').split('|'), p = S.perfil, k = key || isoWeek(new Date());
  const [sessoes, doBanco] = await Promise.all([sessoesComFila(p, 200), rapido(cache3('cr@' + p.id, () => db.cargasRecentes(p.id)), null, 4000)]);
  if (rotaAtual !== 'semana') return;
  const r = A.resumoSemana({ sessoes, cargas: { ...db.LS.get('cargas', {}), ...(doBanco || {}) }, perfil: p, semanaKey: k, isoWeek, kcalDe: x => K.kcalFeito(S.perfil, Math.round((x.duracao_s || 0) / 60), x.esforco), semanasSeguidas: streakDias(sessoes).semanas });
  const atual = k === isoWeek(new Date()), titulo = A.periodoSemana(atual), tab = aba === 'home' ? 'home' : 'evolucao';
  render(`<div class="view fx"><div class="topbar"><button class="back" id="semVolta">‹ ${t('Voltar')}</button><span class="row" style="gap:6px"><button class="pill big-pill ${atual ? '' : 'on'}" data-go="semana" data-arg="${isoWeek(new Date(Date.now() - 7 * 86400000))}|${tab}">${t('Semana passada')}</button><button class="pill big-pill ${atual ? 'on' : ''}" data-go="semana" data-arg="${isoWeek(new Date())}|${tab}">${t('Esta semana')}</button></span></div>
  ${A.htmlResumo(r, { nome: primeiroNome(p.nome), titulo })}
  ${r.treinos && (!atual || r.bateu) ? `<button class="btn" id="shSem">${t('Postar no story')}</button>` : `<button class="btn" data-go="treino">${t('Abrir treino')}</button>`}
  <p class="muted center small">${r.bateu ? t('Semana assim merece story. Marca o Igor!') : t('Toda semana conta. O que importa é não parar.')}</p>
  ${r.bateu && NATIVO && PLAT() === 'android' && db.LS.get('playAvaliarMes', null) !== mesLocal() && !db.LS.get('playAvaliou', false) ? `<a class="btn ghost sm" id="playAval" style="width:100%" href="https://play.google.com/store/apps/details?id=br.com.igorsousa.team" target="_blank" rel="noopener">⭐ ${t('Curtindo o app? Avalia na Play Store')}</a>` : '' /* crítico 27/12: Play com 0 avaliações; o pedido nativo do Google quase nunca aparece. 1x por mês, some depois do toque */}
  ${amigaBtn(p)}</div>`, tab);
  if ($('#playAval')) $('#playAval').onclick = () => { db.LS.set('playAvaliou', true); setTimeout(() => $('#playAval')?.remove(), 300); };
  if ($('#playAval')) db.LS.set('playAvaliarMes', mesLocal()); // aparece 1 vez por mês
  $('#semVolta').onclick = () => history.state && history.length > 1 ? history.back() : go('home'); // veio da Evolução: volta pra Evolução (igual o voltar do celular)
  if ($('#shSem')) $('#shSem').onclick = async () => { const b = $('#shSem'), rot = b.textContent; b.disabled = true; b.textContent = t('Gerando imagem…'); let x; try { x = await A.imagemResumo(r, { nome: primeiroNome(p.nome), titulo, insta: C.INSTAGRAM }); } catch { x = 'erro'; } b.disabled = false; b.textContent = rot; if (x === 'erro') toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true); else if (x !== 'cancel') pontosStory(x); };
};

// NUTRI DO TIME (09/12): plano alimentar da Laura liberado pelo Igor no painel
routes.nutri = () => NUT.tela(S.perfil, db.LS, { render, go, $, $$, esc });

// SEU MÊS (30/11): na virada do treino, o mês dela em uma tela — treinos, cargas que subiram, medidas e fotos, e o que vem
// Seu 2026 com o Igor (31/12 a 10/01): tudo que ela fez no app no ano, com arte pro story.
routes.ano = async () => {
  const p = S.perfil; render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button></div><p class="muted center" style="padding:40px 0">${t('Juntando o seu ano…')}</p></div>`, 'home');
  const [sessoes, series] = await Promise.all([sessoesComFila(p, 400), rapido(cache3('ano@' + p.id, () => db.seriesDoAno(p.id)), [], 9000)]);
  if (rotaAtual !== 'ano') return;
  const r = J.contaAno(sessoes, series || [], treinoCompleto, isoWeek); r.subiu.forEach(x => { x.nome = tc(x.nome); });
  if (!r.treinos) return go('home');
  db.LS.set('anoVisto', p.id); render(J.telaAno(r, primeiroNome(p.nome)), 'home');
  $('#shAno').onclick = async () => { const b = $('#shAno'), rot = b.textContent; b.disabled = true; b.textContent = t('Gerando imagem…'); let x; try { x = await A.imagemAno(r, { nome: primeiroNome(p.nome), insta: C.INSTAGRAM }); } catch { x = 'erro'; } b.disabled = false; b.textContent = rot; if (x === 'erro') toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true); else if (x !== 'cancel') pontosStory(x); };
};
routes.seumes = async () => {
  const p = S.perfil;
  const [plano, sessoes, doBanco, ev] = await Promise.all([rapido(cache3('plano@' + p.id, () => db.planoAtual(p.id)), (db.planoGuardado ? db.planoGuardado() : db.LS.get('plano'))), sessoesComFila(p, 200), rapido(cache3('cr@' + p.id, () => db.cargasRecentes(p.id)), null, 4000), rapido(cache3('ev@' + p.id, () => db.evolucao(p.id)), db.LS.get('evolucao', []))]);
  if (rotaAtual !== 'seumes') return;
  const fim = plano?.fim ? new Date(plano.fim + 'T23:59') : new Date(), ini0 = plano?.inicio ? new Date(plano.inicio + 'T00:00') : new Date(fim.getTime() - 30 * 86400000), entrou = p.created_at ? new Date(new Date(p.created_at).setHours(0, 0, 0, 0)) : null, ini = entrou && entrou > ini0 ? entrou : ini0, novata = fim - ini < 14 * 86400000, acabou = fim <= new Date(); // conta desde que ela entrou (novata não "faltou" no começo do bloco)
  const no = x => { const d = new Date(x); return d >= ini && d <= fim; };
  const da = sessoes.filter(x => x.finalizada_em && no(x.finalizada_em) && treinoCompleto(x));
  const min = Math.round(da.reduce((a, x) => a + (x.duracao_s || 0), 0) / 60), semanas = Math.max(1, Math.round((fim - ini) / (7 * 86400000))), meta = (p.dias_semana || 4) * semanas;
  const cargas = { ...db.LS.get('cargas', {}), ...(doBanco || {}) };
  const subiu = Object.entries(cargas).filter(([, c]) => c?.kg && c.ant && +c.kg > +c.ant && c.data && no(c.data)).map(([nome, c]) => ({ nome, de: +c.ant, para: +c.kg })).sort((a, b) => (b.para - b.de) - (a.para - a.de));
  const comPeso = ev.filter(e => e.peso_kg != null), comCint = ev.filter(e => e.cintura_cm != null), comFoto = ev.filter(e => e.foto_path);
  const dif = (a, b, u) => a && b && a !== b ? `${b[u] - a[u] > 0 ? '+' : ''}${dec(Math.round((b[u] - a[u]) * 10) / 10)}` : null;
  const dPeso = dif(comPeso[0], comPeso[comPeso.length - 1], 'peso_kg'), dCint = dif(comCint[0], comCint[comCint.length - 1], 'cintura_cm');
  const st = streakDias(sessoes), periodo = `${dataLocal(ini, { day: 'numeric', month: 'short' })} – ${dataLocal(fim, { day: 'numeric', month: 'short' })}`;
  const r = { treinos: da.length, meta, minutos: min, subiu, semanas: st.semanas, kcal: 0, bateu: da.length >= meta };
  const frase = novata ? tp(da.length, 'Seu começo com o Igor: {n} treino completo. Bora pro próximo bloco 💪', 'Seu começo com o Igor: {n} treinos completos. Bora pro próximo bloco 💪') : da.length >= meta ? (acabou ? t('Mês fechado! Você fez tudo que dava 🔥') : t('Meta do bloco batida! E ainda dá pra treinar até o fim 🔥')) : da.length >= meta * 0.6 ? t('Mês forte. Cada treino desses ficou no seu corpo.') : da.length ? t('Teve treino, e isso conta. O próximo bloco começa do zero, sem culpa.') : t('Esse mês não rolou, e tudo bem. O próximo bloco é a chance de voltar.');
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="pill">${esc(periodo)}</span></div>
  <div><p class="muted">${t('Seu mês com o Igor')}</p><h1>${t('Olha o que você fez, {n}', { n: esc(primeiroNome(p.nome)) })}</h1><p class="muted" style="margin-top:8px">${frase}</p><p class="muted small" style="margin-top:6px">${t('Conta o bloco do seu treino ({p}), não só o mês do calendário. Por isso pode dar diferente do desafio do mês.', { p: esc(periodo) })}</p></div>
  <div class="card hero" style="color:#1a0d00"><div class="row" style="gap:18px;align-items:flex-end;flex-wrap:wrap"><div><div class="logo" style="font-size:3.25rem;color:#1a0d00;line-height:1">${da.length}</div><b>${tp(da.length, 'treino completo', 'treinos completos')}</b></div><div><div class="logo" style="font-size:2rem;color:#1a0d00;line-height:1">${num(min)}</div><b>${t('minutos treinando')}</b></div>${st.semanas ? `<div><div class="logo" style="font-size:2rem;color:#1a0d00;line-height:1">🔥${st.semanas}</div><b>${tp(st.semanas, 'semana seguida', 'semanas seguidas')}</b></div>` : ''}</div></div>
  <div class="card"><b>💪 ${subiu.length ? tp(subiu.length, 'Subiu a carga em {n} exercício', 'Subiu a carga em {n} exercícios') : t('Cargas')}</b>${subiu.length ? subiu.slice(0, 6).map(x => `<div class="row between" style="font-size:0.9375rem;padding-top:8px;gap:8px"><span>${esc(tc(x.nome))}</span><b style="color:var(--accent-t);white-space:nowrap">${num(x.de)} → ${num(x.para)} kg</b></div>`).join('') : `<p class="muted">${t('Quando você anota o peso das séries, aqui aparece o que subiu no mês.')}</p>`}</div>
  ${dPeso || dCint || comFoto.length > 1 ? `<div class="card"><b>📏 ${t('Seu corpo desde o começo')}</b><div class="row" style="gap:18px;margin-top:6px;flex-wrap:wrap">${dPeso ? `<div><div class="big">${dPeso}<small> kg</small></div><p class="muted small">${t('peso')}</p></div>` : ''}${dCint ? `<div><div class="big">${dCint}<small> cm</small></div><p class="muted small">${t('cintura')}</p></div>` : ''}</div>${comFoto.length > 1 ? `<div class="grid2 mt" id="smFotos"><div><div class="sm-foto" data-ph="${esc(comFoto[0].foto_path)}"></div><p class="muted small center">${dataLocal(comFoto[0].data + 'T12:00', { day: 'numeric', month: 'short' })}</p></div><div><div class="sm-foto" data-ph="${esc(comFoto[comFoto.length - 1].foto_path)}"></div><p class="muted small center">${dataLocal(comFoto[comFoto.length - 1].data + 'T12:00', { day: 'numeric', month: 'short' })}</p></div></div>` : ''}</div>` : `<button class="card" data-go="evolucao" style="text-align:left;color:var(--fg);width:100%"><b>📸 ${t('Tira as fotos do mês')}</b><p class="muted">${t('Frente, lado e costas. No mês que vem a gente coloca lado a lado.')}</p></button>`}
  <div class="card" style="border:1px solid var(--accent)"><b>➡️ ${t('O que vem agora')}</b><p class="muted">${plano?.proximo ? esc(plano.proximo) : p.planilha_auto ? t('Na virada, a sua planilha nova do mês chega sozinha aqui no app.') : t('Na virada o Igor monta o próximo bloco a partir do que você fez nesse mês. Ele chega aqui no app, e você recebe um aviso.')}</p></div>
  ${da.length ? `<button class="btn" id="shMes">${t('Postar no story')}</button>` : `<button class="btn" data-go="treino">${t('Abrir treino')}</button>`}
  ${da.length ? `<p class="muted center small">${t('Marca o Igor no story 😉')}</p>` : ''}</div>`, 'home');
  $$('.sm-foto').forEach(async el => { const u = await rapido(db.fotoUrl(el.dataset.ph), null); if (u && el.isConnected) el.style.backgroundImage = `url("${u}")`; });
  if (plano?.fim) db.LS.set('seuMesVisto', plano.fim);
  if ($('#shMes')) $('#shMes').onclick = async () => { const b = $('#shMes'), rot = b.textContent; b.disabled = true; b.textContent = t('Gerando imagem…'); let x; try { x = await A.imagemResumo(r, { nome: primeiroNome(p.nome), titulo: periodo, insta: C.INSTAGRAM, cabeca: t('MEU|MÊS') }); } catch { x = 'erro'; } b.disabled = false; b.textContent = rot; if (x === 'erro') toast(t('Não consegui gerar a imagem agora. Tira um print dessa tela e posta 😉'), true); else if (x !== 'cancel') pontosStory(x); };
};

// PONTOS --------------------------------------------------------------------------
// Prêmios (Igor, 26/11/2026): só a camiseta do time (3 modelos, ela escolhe) e o plano trimestral da consultoria.
// A troca é com o Igor no WhatsApp (não é loja automática). Os pontos não zeram.
const PREMIOS = [
  { id: 'camiseta', pts: 3500, curto: 'pra camiseta', nome: 'Camiseta do time', sub: 'Você escolhe o modelo. Logo na frente, estampa nas costas.', falta: 'Faltam <b style="color:var(--fg)">{n} pts</b> pra camiseta do time.' },
  { id: 'plano', pts: 12000, curto: 'pro plano trimestral', nome: 'Plano trimestral da consultoria', sub: '3 meses de treino com o Igor, pagos com os seus pontos.', falta: 'Faltam <b style="color:var(--fg)">{n} pts</b> pro plano trimestral.' },
];
const CAMISETAS = [['essencial', 'Essencial'], ['treino-feito', 'Treino Feito'], ['constancia', 'Constância']];
// Recado do Igor em vídeo (.mp4): roda dentro do app, com som (09/12/2026). Link de YouTube/Drive continua abrindo fora.
const vidRecado = u => /\.(mp4|mov|webm)(\?|$)/i.test(u || '');
function abrirVideoRecado(u) {
  const cx = navigator.connection, dadosMoveis = !!cx && (cx.type === 'cellular' || cx.saveData || /2g|3g/.test(cx.effectiveType || '')); // 19/12 (Bia): no 4G não começa a baixar sozinho
  overlay(`<div class="modal" id="m" style="align-items:center"><div class="box" style="padding:8px;background:#000;max-width:480px;width:100%;position:relative">
    <button class="back" id="vrx" aria-label="${t('Fechar')}" style="position:absolute;right:8px;top:8px;z-index:2;color:#fff;font-size:1rem;min-width:44px;min-height:44px;padding:0 12px;border-radius:22px;background:rgba(0,0,0,.6)">✕ ${t('Fechar')}</button>
    ${navigator.onLine === false ? `<p style="color:#fff;text-align:center;padding:48px 16px">${t('Sem internet agora: o vídeo precisa de sinal. Assiste quando conectar.')}</p>` : `<video id="vrv" src="${esc(u)}" controls ${dadosMoveis ? 'preload="none"' : 'autoplay preload="metadata"'} playsinline poster="${esc(posterDe(u))}" style="width:100%;max-height:80vh;border-radius:12px;background:#000"></video>`}
    <p class="small" id="vrd" style="color:#bbb;text-align:center;margin:6px 4px 2px">${navigator.onLine === false ? '' : dadosMoveis ? t('Toca no ▶ pra ver (uns {n} de internet). Sem som? Aumenta o volume.', { n: '2 MB' }) : t('Carregando… Sem som? Aumenta o volume do celular.')}</p></div></div>`);
  if (dadosMoveis) fetch(u, { method: 'HEAD' }).then(r => { const b = +r.headers.get('content-length'), el = $('#vrd'); if (b > 0 && el && $('#vrv')?.paused) el.textContent = t('Toca no ▶ pra ver (uns {n} de internet). Sem som? Aumenta o volume.', { n: dec(Math.round(b / 1048576 * 10) / 10) + ' MB' }); }).catch(() => {});
  $('#vrx').onclick = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {} closeOverlay(); };
  if (!$('#vrv')) return; // 12/12 (Bia): sem sinal não tenta baixar nem manda abrir link
  // 11/12 (Thalia): o app deixa o som do iPhone no modo "aviso" (pro apito do descanso não parar a música dela),
  // e nesse modo o iPhone no silencioso tira o som do vídeo. Enquanto o recado toca, o som vira de vídeo; ao parar, volta.
  const v = $('#vrv'), modo = x => { try { if (navigator.audioSession) navigator.audioSession.type = x; } catch {} };
  modo('playback'); v.muted = false; v.volume = 1;
  v.addEventListener('play', () => modo('playback'));
  v.addEventListener('playing', () => { const d = $('#vrd'); if (d) d.textContent = t('Sem som? Aumenta o volume do celular.'); }, { once: true });
  ['pause', 'ended'].forEach(ev => v.addEventListener(ev, () => modo('transient')));
  v.addEventListener('error', () => { const d = $('#vrd'); if (d) d.innerHTML = navigator.onLine === false ? t('Sem internet agora: o vídeo precisa de sinal. Assiste quando conectar.') : `${t('Não consegui tocar o vídeo aqui.')} <a href="${esc(u)}" target="_blank" rel="noopener" style="color:var(--accent-t)">${t('Abrir o vídeo')}</a>`; });
  try { const pr = v.play(); if (pr) pr.catch(() => {}); } catch {} // se o celular não deixar tocar sozinho, fica o ▶ pra ela tocar
  $('#vrx').onclick = () => { modo('transient'); closeOverlay(); };
}
// DESAFIO DE NATAL ---------------------------------------------------------------
// 12/12 (Carla, Bia): sem sinal o cardio/tarefa/água do desafio não se perde: fica na fila com o DIA em que ela fez e sobe quando voltar.
async function natalMarca(meta, min = null, ct = null) {
  const dia = diaLocal(), ref = meta === 'cardio' ? 'nt' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : null;
  try { return await comLimite(db.natalMarcar(meta, min, ct, dia, ref), 12000); }
  catch (er) {
    if (!erroDeRede(er) && navigator.onLine !== false) throw er;
    if (meta === 'cardio' || !db.LS.get('fila', []).some(x => x.tipo === 'natal' && x.meta === meta && x.dia === dia)) novaFila({ tipo: 'natal', meta, min, ct, dia, ref });
    const st = db.LS.get('natalSt', null);
    if (st) { const x = JSON.parse(JSON.stringify(st)), h = (x.dias || []).find(d => d.dia === x.hoje) || {};
      if (meta === 'cardio') { x.cardio_hoje = (x.cardio_hoje || 0) + (min || 0); if (x.cardio_hoje >= 20) h.cardio = true; } else h[meta] = true;
      x.pendente = true; db.LS.set('natalSt', x); return x; }
    return null;
  }
}
// Inscrita no Natal: treino de 10 min ou mais já conta no dia, mesmo pela metade (19/12, Júlia)
const natalConta = () => { try { return N.noAr() && !!db.LS.get('natalSt', null)?.inscrita; } catch { return false; } };
let aguaNatal = null, aguaNatalLigado = false;
const natalPendente = () => db.LS.get('fila', []).some(x => x.tipo === 'natal' && daFila(x));
function natalNoInicio(p, sessoes) {
  const monta = st => { const el = $('#natalHome'); if (!el || rotaAtual !== 'home') return; el.outerHTML = N.cardHome(st) || '<div id="natalHome"></div>'; ligaNatalHome(st); };
  const guardado = db.LS.get('natalSt', null); if (guardado) monta(natalPendente() ? { ...guardado, pendente: true } : guardado); // 12/12 (Carla, Bia): aparece na hora com o guardado (sem sinal também); a rede só atualiza os números
  rapido(db.natalStatus(), null, 6000).then(async st => { if (!st) return; if (natalPendente()) return; db.LS.set('natalSt', st); monta(st);
    const novo = await N.checarAgua(st, p, sessoes, db.LS, natalMarca); if (novo) { monta(novo); toast(novo.pendente ? t('Meta de água batida! Conta no Desafio de Natal quando a internet voltar 💧') : t('Meta de água batida no Desafio de Natal: +1 ponto 💧')); } });
  // bateu a água pelo card do Início: o desafio confere de novo
  // Delegado no documento: o card de água se redesenha a cada toque (outerHTML) e o ouvinte antigo se perdia do 2º toque em diante (19/12, Bia)
  aguaNatal = { p, sessoes, monta }; if (!aguaNatalLigado) { aguaNatalLigado = true; document.addEventListener('click', ev => { if (!ev.target.closest?.('#agua') || rotaAtual !== 'home' || !aguaNatal) return; const { p, sessoes, monta } = aguaNatal; setTimeout(async () => { const st = db.LS.get('natalSt', null); const novo = await N.checarAgua(st, p, sessoes, db.LS, natalMarca); if (novo) { db.LS.set('natalSt', novo); monta(novo); toast(novo.pendente ? t('Meta de água batida! Conta no Desafio de Natal quando a internet voltar 💧') : t('Meta de água batida no Desafio de Natal: +1 ponto 💧')); } }, 400); }); }
}
function ligaNatalHome(st) {
  const b = $('#natalEntra'); if (!b) return;
  b.onclick = async () => { b.disabled = true; b.textContent = t('Entrando…');
    try { const novo = await db.natalInscrever(null); db.LS.set('natalSt', novo); toast(t('Você tá no Desafio de Natal! 🎄'), false, { curto: true }); go('natal'); }
    catch (e) { b.disabled = false; b.textContent = '🎅 ' + t('Quero participar'); toast(e.message === 'so_time' ? t('O desafio é só pras alunas do time.') : navigator.onLine === false || erroDeRede(e) ? t('Sem internet agora: entra no desafio quando o sinal voltar.') : t('Não consegui agora. Tenta de novo em um minutinho.'), true); } };
}
// PUXAR DO RELÓGIO (Igor, 10/12): o cardio que ela fez fora do app (parque, esteira, bike) entra com 1 toque, sem digitar.
// Lê o Apple Saúde / Health Connect no celular (app 1.0.6+) e o Garmin pelo servidor. Musculação fica de fora (essa é o treino do app ou o presencial).
const ROT_RLG = { corrida: '🏃 Corrida', caminhada: '🚶 Caminhada', bike: '🚴 Bike', hiit: '🔥 HIIT', eliptico: '⚙️ Elíptico', escada: '🪜 Escada', natacao: '🏊 Natação', danca: '💃 Dança', remo: '🚣 Remo', outro: '✨ Atividade' };
const tipoRelogio = x => { x = String(x || '').toUpperCase(); return /MUSCULA|STRENGTH|WEIGHT/.test(x) ? 'musculacao' : /RUN|CORRIDA/.test(x) ? 'corrida' : /WALK|HIK|CAMINH/.test(x) ? 'caminhada' : /CYCL|BIK|SPIN/.test(x) ? 'bike' : /HIIT|INTERVAL|CROSS|BOOT|FUNCIONAL/.test(x) ? 'hiit' : /ELLIP|ELIPT/.test(x) ? 'eliptico' : /STAIR|STEP|ESCADA/.test(x) ? 'escada' : /SWIM|NATA/.test(x) ? 'natacao' : /DANC/.test(x) ? 'danca' : /ROW|REMO/.test(x) ? 'remo' : 'outro'; };
const SAUDE_DIA = () => { const P = SAUDE(); return P && typeof P.lerTreinosDoDia === 'function' ? P : null; };
async function treinosDoRelogio() {
  const desde = new Date(Date.now() - 2 * 86400e3); desde.setHours(0, 0, 0, 0);
  const fontes = [], lista = []; let velho = false;
  const P = SAUDE_DIA();
  if (P) {
    fontes.push(PLAT() === 'ios' ? 'apple' : 'android');
    const ler = () => P.lerTreinosDoDia({ desde: desde.toISOString() });
    try { let r; try { r = await ler(); } catch (e) { if (/NEGADO|permiss/i.test(String(e?.code || '') + e?.message) && P.permitir) { await P.permitir({ dia: true }); r = await ler(); } else throw e; }
      lista.push(...(r?.treinos || []).map(x => ({ ...x, origem: P === saudeFake ? 'android' : PLAT() === 'ios' ? 'apple' : 'android' }))); } catch { /* sem permissão: segue pro Garmin */ }
  } else if (NATIVO && window.Capacitor?.Plugins?.Relogio) velho = true; // app da loja ainda sem a leitura do dia
  if (db.garmin) {
    let on = db.LS.get('garmin_on', false);
    if (!on) try { on = !!(await db.garmin.status()).conectado; db.LS.set('garmin_on', on); } catch { /* sem sinal */ }
    if (on) { fontes.push('garmin'); try { lista.push(...((await db.garmin.atividades(desde.toISOString()))?.atividades || [])); } catch { /* sem sinal */ } }
  }
  // Mesmo treino pelo Garmin e pelo Saúde (o Garmin Connect copia pro Saúde): fica um só. Treino que já é sessão do app também sai.
  const ses = (S.sessoes || []).filter(x => x.iniciada_em && x.finalizada_em);
  const out = [];
  for (const x of lista.map(x => ({ ...x, tipo: tipoRelogio(x.tipo) })).filter(x => x.tipo !== 'musculacao' && x.seg >= 60).sort((a, b) => new Date(b.inicio) - new Date(a.inicio))) {
    const i = new Date(x.inicio).getTime(), f = i + x.seg * 1000;
    if (out.some(o => Math.abs(new Date(o.inicio).getTime() - i) < 5 * 60e3)) continue;
    x.noApp = ses.some(s => new Date(s.iniciada_em).getTime() < f - 60e3 && new Date(s.finalizada_em).getTime() > i + 60e3 && /corrida|spin|hiit|hyrox|cardio|esteira|bike/i.test(s.titulo || ''));
    out.push(x);
  }
  return { fontes, lista: out, velho };
}
async function puxarDoRelogio(depois) {
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>⌚ ${t('Puxar do relógio')}</h2>
    <p class="muted small">${t('Seus treinos dos últimos 3 dias que estão no relógio. Toca em Puxar e ele entra como cardio, com os minutos certinhos.')}</p>
    <div id="rlgLista" style="display:flex;flex-direction:column;gap:8px"><p class="muted">${t('Procurando no seu relógio…')}</p></div>
    <button class="btn ghost sm" id="rlgX">${t('Fechar')}</button></div></div>`);
  $('#rlgX').onclick = closeOverlay;
  const [{ fontes, lista, velho }, ja] = await Promise.all([treinosDoRelogio(), db.cardioPuxados ? db.cardioPuxados() : []]);
  const box = $('#rlgLista'); if (!box) return;
  const semRede = navigator.onLine === false; // 12/12 (Bia): sem sinal a culpa é da internet, não do relógio
  if (semRede && !SAUDE_DIA()) { box.innerHTML = `<p>${t('Sem internet agora: pra puxar do relógio precisa de sinal. Tenta quando conectar, ou coloca os minutos à mão.')}</p>`; return; }
  if (!fontes.length && !NATIVO) { box.innerHTML = `<p>${t('Puxar do Apple Watch ou do relógio Android funciona no app Igor Sousa Team da loja. Aqui pelo navegador, coloca os minutos à mão. Tem Garmin? Dá pra ligar no Perfil → Relógio.')}</p><button class="btn sm" id="rlgMao">${t('Colocar à mão')}</button>`; $('#rlgMao').onclick = () => { closeOverlay(); $('#natalCardio')?.click(); }; return; } // 12/12 (Renata): antes mandava pro Perfil, que mandava pra loja
  if (!fontes.length) {
    box.innerHTML = `<p>${velho ? t('Atualiza o app Igor Sousa Team na loja pra puxar do Apple Watch ou do relógio Android. Tem Garmin? Liga ele no Perfil.') : t('Seu relógio ainda não está ligado ao app. Liga em Perfil → Relógio (Apple Watch, Android ou Garmin) e volta aqui.')}</p><button class="btn sm" id="rlgPerfil">${t('Ir pro Perfil')}</button>`;
    $('#rlgPerfil').onclick = () => { closeOverlay(); go('perfil'); }; return;
  }
  if (!lista.length) { box.innerHTML = `<p class="muted">${semRede ? t('Sem internet agora: pra puxar do relógio precisa de sinal. Tenta quando conectar, ou coloca os minutos à mão.') : t('Não achei treino nos últimos 3 dias. Se acabou agora, abre o app do relógio pra ele sincronizar e tenta de novo.')}</p>`; return; }
  const quando = x => { const d = new Date(x.inicio), dl = diaLocal(d), hj = diaLocal(), on = diaLocal(new Date(Date.now() - 86400e3)); return `${dl === hj ? t('Hoje') : dl === on ? t('Ontem') : d.toLocaleDateString(loc(), { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })}`; };
  box.innerHTML = lista.map((x, i) => { const feito = ja.includes(x.id) || x.noApp;
    return `<div class="card" style="display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0"><div style="flex:1;min-width:0"><b>${t(ROT_RLG[x.tipo] || ROT_RLG.outro)}</b>
      <p class="muted small">${quando(x)} · ${Math.round(x.seg / 60)} min${x.km ? ' · ' + num(x.km) + ' km' : ''}${x.kcal ? ' · ' + num(x.kcal) + ' kcal' : ''}</p></div>
      ${feito ? `<span class="small" style="color:var(--accent-t);font-weight:700">✓ ${t('no app')}</span>` : `<button class="btn sm" data-rlg="${i}">${t('Puxar')}</button>`}</div>`; }).join('');
  $$('[data-rlg]').forEach(b => b.onclick = async () => {
    const x = lista[+b.dataset.rlg]; b.disabled = true; b.textContent = '…';
    try { const r = await db.cardioImportar([{ id: x.id, tipo: x.tipo, inicio: x.inicio, seg: x.seg, km: x.km || 0, kcal: x.kcal || 0, origem: x.origem }]);
      b.outerHTML = `<span class="small" style="color:var(--accent-t);font-weight:700">✓ ${t('no app')}</span>`;
      toast(t('Puxei: {n} min de {x} ✓', { n: Math.round(x.seg / 60), x: t(ROT_RLG[x.tipo] || ROT_RLG.outro).replace(/^\S+\s/, '').toLowerCase() }));
      depois?.(r?.natal || null);
    } catch { b.disabled = false; b.textContent = t('Puxar'); toast(t('Não consegui salvar agora.'), true); }
  });
}
// RECADO PRO TIME (21/12, Pollyana): a tarefa surpresa pedia um recado pra dupla e o app não tinha onde mandar.
// Ela escolhe a dupla (já vem marcada) ou outra amiga, escreve e manda. A amiga vê no Início. Conta na tarefa do dia.
const sugestoesRecado = () => { const h = diaLocal(); return [t('Bora que hoje tem treino! 💪'), t('Tô orgulhosa de você, segue firme!'), N.noAr() ? t('Falta pouco pro Natal, não para agora! 🎄') : h.slice(5) >= '12-26' ? t('Bora fechar o ano treinando juntas! 💪') : h.slice(5) <= '01-10' ? t('Ano novo e a gente segue firme! 💪') : t('Um treino de cada vez, você consegue!')]; }; // 26/12 (as 5): a do Natal ficava depois do Natal
async function mandarRecado(depois, para) {
  const R = rascunho('recado');
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>💌 ${para?.nome ? t('Responder a {n}', { n: esc(para.nome) }) : t('Mandar um recado')}</h2>
    <label class="small muted" for="rcPara">${t('Pra quem')}</label><select id="rcPara" class="input"><option>${t('Carregando…')}</option></select>
    <div class="row" style="gap:6px;flex-wrap:wrap">${sugestoesRecado().map(x => `<button class="pill sugpill" style="white-space:normal;text-align:left;max-width:100%" data-rcsug="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <textarea id="rcTxt" class="input" rows="3" maxlength="500" placeholder="${t('Escreve seu recado de incentivo…')}"></textarea>
    <button class="btn" id="rcEnv">${t('Mandar recado')}</button><button class="btn ghost sm" id="rcX">${t('Cancelar')}</button></div></div>`);
  $('#rcX').onclick = closeOverlay;
  R.ler().then(r => { if (r?.txt && $('#rcTxt') && !$('#rcTxt').value) $('#rcTxt').value = r.txt; });
  $('#rcTxt').oninput = () => R.salva({ txt: $('#rcTxt').value });
  $$('[data-rcsug]').forEach(b => b.onclick = () => { $('#rcTxt').value = b.dataset.rcsug; R.salva({ txt: b.dataset.rcsug }); $('#rcTxt').focus(); });
  let amigas = [], semRede = false; try { amigas = await db.timeAmigas(); } catch { semRede = true; }
  const sel = $('#rcPara'); if (!sel) return;
  const alvo = para && (amigas.find(a => para.id && String(a.id) === String(para.id)) || amigas.find(a => para.nome && primeiroNome(a.nome) === primeiroNome(para.nome)));
  sel.innerHTML = amigas.length ? (para?.nome && !alvo ? `<option value="" selected>${t('Escolhe pra quem')}</option>` : '') /* quem mandou não tá na lista: ela escolhe (não manda pra dupla sem querer) */ + amigas.map(a => `<option value="${esc(a.id)}" ${alvo && a.id === alvo.id ? 'selected' : ''}>${esc(a.nome)}${a.dupla ? ' · ' + t('sua dupla do mês') : ''}</option>`).join('') : `<option value="">${semRede ? t('Sem internet agora. Tenta de novo em um minutinho.') : t('Ainda não tem amiga do time pra mandar.')}</option>`;
  $('#rcEnv').onclick = async () => {
    const para = sel.value, txt = $('#rcTxt').value.trim();
    if (!para && amigas.length) return toast(t('Escolhe pra quem vai o recado.'), true);
    if (!para) return toast(semRede ? t('Sem internet agora. Tenta de novo em um minutinho.') : t('Ainda não tem amiga do time pra mandar.'), true);
    if (!txt) return toast(t('Escreve o recado antes de mandar.'), true);
    $('#rcEnv').disabled = true;
    try { const r = await db.recadoEnviar(para, txt); R.apaga(); closeOverlay(); toast(r?.missao ? t('Recado enviado! Tarefa surpresa feita 🎁') : t('Recado enviado! 💌')); depois?.(r); }
    catch (e) { $('#rcEnv').disabled = false; toast((/limite/.test(e?.message) ? t('Você já mandou muitos recados hoje. Volta amanhã! 😉') : erroTime(e, t('Não consegui mandar agora. Tenta de novo em um minutinho.'))) + ' ' + t('O que você escreveu fica guardado.'), true); }
  };
}
routes.natal = async () => {
  let st = db.LS.get('natalSt', null);
  if (st?.inscrita) render(N.tela(st), 'home'); else render(`<div class="view fx"><p class="muted center">${t('Carregando…')}</p></div>`, 'home');
  const novo = await rapido(db.natalStatus(), null, 8000); if (rotaAtual !== 'natal') return;
  if (novo) { st = novo; db.LS.set('natalSt', st); }
  if (!st) { render(`<div class="view fx"><p class="muted center">${t('Sem conexão agora. Tenta de novo em um minutinho.')}</p><button class="btn" data-go="home">${t('Voltar')}</button></div>`, 'home'); return; }
  if (!st.inscrita && !N.noAr()) return go('home'); // 26/12: link antigo do Natal depois do fim não inscreve ninguém
  if (!st.inscrita) { await db.natalInscrever(null).then(x => { st = x; db.LS.set('natalSt', x); }).catch(() => {}); if (!st.inscrita) return go('home'); }
  const agua = await N.checarAgua(st, S.perfil, S.sessoes || [], db.LS, natalMarca); if (agua) { st = agua; db.LS.set('natalSt', st); }
  const vid = S.recado?.midia_url && vidRecado(S.recado.midia_url) && /natal/i.test(S.recado.texto || '') ? S.recado.midia_url : null;
  const pinta = () => {
    render(N.tela(st, { video: !!vid }), 'home');
    if ($('#natalVid')) $('#natalVid').onclick = () => abrirVideoRecado(vid);
    if ($('#natalPres')) $('#natalPres').onclick = () => registrarPresencial();
    if ($('#natalAgua')) $('#natalAgua').onclick = () => { S.rolarAgua = true; go('home'); };
    const atualiza = x => { if (x) { st = x; db.LS.set('natalSt', x); } pinta(); };
    $$('[data-tam]').forEach(b => b.onclick = async () => { try { atualiza(await db.natalInscrever(b.dataset.tam)); toast(t('Tamanho {x} anotado ✓', { x: b.dataset.tam })); } catch { toast(t('Não consegui salvar agora.'), true); } });
    if ($('#natalRecado')) $('#natalRecado').onclick = () => mandarRecado(async r => { if (r?.missao) { const x = await db.natalStatus().catch(() => null); atualiza(x); } });
    if ($('#natalMissao')) $('#natalMissao').onclick = async e => { const b = e.currentTarget; // 12/12 (Márcia): um toque sem querer não conta o que ela não fez
      if (!(await perguntar(t('Fez a tarefa surpresa?'), st.missao_hoje?.texto || '', t('Fiz!'), t('Ainda não')))) return;
      b.disabled = true; try { const x = await natalMarca('missao'); atualiza(x); toast(x?.pendente ? t('Tarefa guardada: conta quando a internet voltar 🎁') : t('Tarefa surpresa feita! 🎁')); } catch { toast(t('Não consegui salvar agora. Tenta de novo em um minutinho.'), true); pinta(); } };
    if ($('#natalCardio')) $('#natalCardio').onclick = () => {
      overlay(N.telaCardio()); let tipo = 'esteira', min = 20;
      $('#cRlg').onclick = () => { closeOverlay(); puxarDoRelogio(x => { if (x) atualiza(x); }); };
      $$('[data-ct]').forEach(b => b.onclick = () => { tipo = b.dataset.ct; $$('[data-ct]').forEach(x => x.classList.toggle('on', x === b)); });
      $$('[data-min]').forEach(b => b.onclick = () => { min = +b.dataset.min; $('#minX').value = ''; $$('[data-min]').forEach(x => x.classList.toggle('on', x === b)); });
      $('#minX').oninput = e => { const v = +e.target.value; if (v) { min = v; $$('[data-min]').forEach(x => x.classList.remove('on')); } };
      $('#c').onclick = closeOverlay;
      $('#s').onclick = async () => { if (!(min >= 1 && min <= 300)) return toast(t('Coloca os minutos (1 a 300).'), true); $('#s').disabled = true;
        try { const x = await natalMarca('cardio', Math.round(min), tipo); closeOverlay(); atualiza(x);
          toast(x?.pendente ? t('Sem sinal agora: anotei seus {n} min e envio quando a internet voltar.', { n: Math.round(min) }) : x?.dias?.find(d => d.dia === x.hoje)?.cardio ? t('Cardio do dia batido! +1 ponto 🏃') : t('Anotado: {n} min hoje.', { n: x?.cardio_hoje || min })); }
        catch { $('#s').disabled = false; toast(t('Não consegui salvar agora. Tenta de novo em um minutinho.'), true); } };
    };
  };
  pinta();
};
routes.pontos = async () => {
  const [p0, log0, ses0, des0] = await Promise.all([rapido(db.perfil(), null, 3000), rapido(db.meusPontos(S.perfil.id), null, 3000), rapido(sessoesComFila(S.perfil), [], 3000), rapido(db.desafioAtual(), null, 2000)]);
  const porId = Object.fromEntries((ses0 || []).map(x => [x.id, x])); // treino pela metade e presencial com o nome certo no histórico (antes tudo era "Treino completo")
  const nomeLog = l => { if (l.motivo === 'manual') return esc(String(l.ref || '').split(' · ')[0] || t('Bônus do Igor')); if (l.motivo === 'indicacao') return t('Indicação de amiga'); if (l.motivo === 'natal_grupo') return '🎄 ' + t('Desafio de Natal'); if (l.motivo === 'ranking') { const k = A.BONUS_RANKING.indexOf(+l.pontos); return k >= 0 ? t('{n}º lugar no ranking do mês', { n: k + 1 }) : t('Ranking do mês'); } if (l.motivo !== 'treino') return null; const x = porId[l.ref]; if (x?.titulo === 'Treino com o Igor') return t('Treino com o Igor'); if (/^⚡ Express/.test(x?.comentario || '')) return t('Treino Express'); if (+l.pontos < 50) return x?.exercicios_total ? t('Treino ({a} de {b})', { a: x.exercicios_feitos, b: x.exercicios_total }) : t('Treino pela metade'); return null; };
  const p = p0 || S.perfil; S.perfil = p; const log = log0 || db.LS.get('pontosLog', []); if (log0) db.LS.set('pontosLog', log0.slice(0, 30));
  if (rotaAtual !== 'pontos') return;
  const nomes = { treino: 'Treino completo', semana: 'Meta da semana batida', desafio: 'Desafio do mês', desafio_meio: 'Desafio do mês: meio caminho', story: 'Card no story', checkin: 'Check-in com foto', evolucao: 'Foto de evolução', indicacao: 'Amiga indicada', renovacao: 'Mês renovado', dupla: 'Dupla do mês bateu a meta', ranking: 'Bônus do ranking do mês', natal_treino: 'Desafio de Natal: treino', natal_agua: 'Desafio de Natal: água', natal_cardio: 'Desafio de Natal: cardio', natal_missao: 'Desafio de Natal: tarefa surpresa', mural: '📣 Post no mural', livro: '📚 Livro lido', livro_anulado: '📚 Livro anulado pelo Igor' }; // 26/12 (Júlia, Renata): saía "livro_anulado +-200"
  render(`<div class="view fx"><button class="back" id="ptsVolta" style="align-self:flex-start">‹ ${t('Voltar')}</button><div class="topbar"><h2>${t('Meus pontos')}</h2><span class="pill on">${t('{n} pts', { n: num(p.pontos) })}</span></div>
  <div class="row between"><h3>🎁 ${t('Loja do time')}</h3><span class="muted small">${t('Seus pontos não zeram.')}</span></div>
  ${(() => { const prox = PREMIOS.find(x => x.pts > p.pontos), ja = PREMIOS.some(x => p.pontos >= x.pts);
    return (ja ? `<p style="font-weight:600">${t('Já dá pra trocar seus pontos! Toca em "Quero esse" no prêmio que escolher.')}</p>` : '') + (prox ? `<p class="muted">${t(prox.falta, { n: num(prox.pts - p.pontos) })}</p>` : ''); })()}
  <div class="pontos-premios">${PREMIOS.map(x => `<div class="card premio">
    ${x.id === 'camiseta' ? `<div class="premio-camisas">${CAMISETAS.map(([arq, nome]) => `<figure><img src="icons/premios/premio-camiseta-${arq}.webp" width="360" height="391" loading="lazy" alt="${esc(t('Camiseta {x}, costas', { x: nome }))}"><figcaption>${esc(nome)}</figcaption></figure>`).join('')}</div>` : `<div class="premio-plano" aria-hidden="true"><b>3</b><span>${t('meses de consultoria')}</span></div>`}
    <div class="row between" style="gap:8px;align-items:baseline"><b class="premio-nome">${t(x.nome)}</b><b style="color:var(--accent-t);white-space:nowrap">${t('{n} pts', { n: num(x.pts) })}</b></div>
    <span class="muted small">${t(x.sub)}</span>
    <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${x.pts}" aria-valuenow="${Math.min(x.pts, p.pontos || 0)}" aria-label="${esc(t(x.nome))}"><i style="width:${Math.min(100, (p.pontos || 0) / x.pts * 100)}%"></i></div>
    <span class="small" style="font-weight:600">${p.pontos >= x.pts ? t('dá pra trocar') : t('faltam {n}', { n: num(x.pts - p.pontos) })}</span>${p.pontos >= x.pts ? `<a class="btn sm premio-quero" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(`Oi Igor! Quero trocar ${num(x.pts)} pontos pelo prêmio: ${x.nome} 🎁 (tenho ${num(p.pontos)} pts)`)}" target="_blank" rel="noopener">${t('Quero esse')}</a>` : ''}</div>`).join('')}</div>
  <details class="card ganhar"><summary class="row between"><h3>${t('Como ganhar pontos')}</h3><span class="muted small">${t('ver')} ▾</span></summary><div style="display:grid;gap:8px;margin-top:8px;font-size:0.875rem">
    ${[['Treino completo', 50], ['Treino pela metade (10 min ou mais)', t('uma parte')], ['Treino presencial com o Igor', 50], [t('Meta da semana batida ({n} treinos completos na semana)', { n: p.dias_semana || 4 }), 100, 1], [t('Desafio do mês ({n} treinos completos no mês)', { n: des0?.meta_treinos || 16 }), des0?.pontos_bonus || 200, 1], ['Card no story', 30], ['Foto de evolução (1x/mês)', 80], ['Amiga indicada assinou', 300], ['Post no mural do time (1x por dia)', 10], ['Livro lido (5 dias ou mais, até 2 por mês)', 200], [t('Top 3 do ranking do mês (1º, 2º e 3º)'), A.BONUS_RANKING.map(num).join(' · '), 1], ...(N.noAr() ? [['🎄 ' + t('Desafio de Natal: cada meta do dia (treino, água, cardio, surpresa)'), 1, 1]] : []) /* 19/12 (Júlia) */].map(([a, b, pronto]) => `<div class="row between" style="gap:8px"><span>${pronto ? a : t(a)}</span><b style="color:var(--accent-t);white-space:nowrap">+${b}</b></div>`).join('')}</div>
    <p class="muted mt small">${t('Não precisa mandar comprovante dos treinos: os pontos entram sozinhos.')} ${t('Completo é com todos os exercícios (o HIIT opcional não precisa). Fez só uma parte, com 10 min ou mais? Ganha proporcional: 3 de 7 = +20.')}</p></details>
  <p class="muted small">${t('Juntou pontos pra mais de um? O Igor te explica no WhatsApp como fica a troca.')}</p>
  <div class="card"><h3>${t('Histórico')}</h3>${log.length ? ((l2 => l2)(log.reduce((a, l) => { if (!/^natal_/.test(l.motivo)) a.push(l); else { const g = a.find(x => x.motivo === 'natal_grupo'); if (g) g.pontos += +l.pontos; else a.push({ ...l, motivo: 'natal_grupo', pontos: +l.pontos }); } return a; }, []))) /* 12/12 (Renata): os +1 do Natal viram uma linha só */.slice(0, 15).map(l => `<div class="row between" style="padding:6px 0;font-size:0.8125rem;gap:8px"><span>${nomeLog(l) || (nomes[l.motivo] ? t(nomes[l.motivo]) : esc(l.motivo))}<span class="muted"> · ${fmtData(l.created_at)}</span></span>${+l.pontos < 0 ? `<b style="color:#ff8a80">−${Math.abs(+l.pontos)}</b>` : `<b style="color:var(--accent-t)">+${l.pontos}</b>`}</div>`).join('') + (log.slice(0, 15).reduce((a, l) => a + (+l.pontos || 0), 0) < (p.pontos || 0) ? `<p class="muted small mt">${t('Aqui aparecem só os mais recentes. Os antigos continuam no seu saldo.')}</p>` : '') : `<p class="muted mt">${t('Seu primeiro treino concluído já vale 50.')}</p>`}</div></div>`, rotaAnterior === 'home' ? 'home' : 'pontos'); // 19/12 (Júlia): vindo do Início não acende "Evolução"
  $('#ptsVolta').onclick = () => history.state && history.length > 1 ? history.back() : go('evolucao'); // 12/12 (Júlia): veio do Início, volta pro Início
};

// EVOLUÇÃO -------------------------------------------------------------------------
// Número digitado do jeito dela ("72,5 kg", "72.5") vira número; fora da faixa, avisa em vez de salvar vazio.
// Reps: "12+4+4" (drop) = 20 repetições no total
const repsNum = v => { const ns = String(v ?? '').match(/\d+/g); return ns ? ns.reduce((a, b) => a + +b, 0) : null; };
// "4O" (letra O no lugar do zero) vira 40: erro comum de quem enxerga mal
const soNumero = v => String(v ?? '').replace(/(\d)[oO]/g, '$10').replace(/[oO](\d)/g, '0$1').replace(/(\d)[oO]/g, '$10');
const numero = v => { const m = String(v ?? '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
const virgula = v => dec(v); // separador decimal do idioma (64,5 / 64.5)
const ANG = [['foto_path', 'Frente'], ['foto_lado', 'Lado'], ['foto_costas', 'Costas']];
routes.evolucao = async () => {
  const p = S.perfil; if (!S.plano) S.plano = await rapido(db.planoAtual(p.id), (db.planoGuardado ? db.planoGuardado() : db.LS.get('plano')));
  const [ev, sessoes, log, doBanco] = await Promise.all([rapido(cache3('ev@' + p.id, () => db.evolucao(p.id)), db.LS.get('evolucao', [])), sessoesComFila(p, 200), rapido(cache3('mp@' + p.id, () => db.meusPontos(p.id)), []), rapido(cache3('cr@' + p.id, () => db.cargasRecentes(p.id)), null)]);
  if (rotaAtual !== 'evolucao') return;
  const mesAtual = mesLocal(), jaContou = log.some(l => l.motivo === 'evolucao' && (l.ref === mesAtual || (l.created_at && mesLocal(l.created_at) === mesAtual))) || db.LS.get('fila', []).some(x => x.tipo === 'evolucao' && x.ref === mesAtual);
  const comPeso = ev.filter(e => e.peso_kg != null), comCint = ev.filter(e => e.cintura_cm != null);
  const p1 = comPeso[0], p2 = comPeso[comPeso.length - 1], c1 = comCint[0], c2 = comCint[comCint.length - 1];
  const meses = {}; sessoes.forEach(s => { if (!treinoCompleto(s)) return; const k = mesLocal(s.finalizada_em); meses[k] = (meses[k] || 0) + 1; }); // igual ao desafio: só treino completo
  if (Object.keys(meses).length && meses[mesLocal()] == null) meses[mesLocal()] = 0; // mês de agora aparece mesmo zerado (não parece que o app perdeu o mês)
  const ks = Object.keys(meses).sort().slice(-4); const mx = Math.max(1, ...ks.map(k => meses[k]));
  // Minhas cargas: por treino, com a última carga e se subiu; inclui as trocas que ela já fez
  // Minhas cargas vem do banco (celular novo não "perde" nada); o celular completa com o treino que ainda não subiu
  const local = db.LS.get('cargas', {}), cargas = { ...(doBanco || {}) }, visto = new Set();
  Object.entries(local).forEach(([n, c]) => { if (!cargas[n] || String(c.data || '') > String(cargas[n].data || '')) cargas[n] = { ...c, ant: c.ant ?? cargas[n]?.kg ?? null }; });
  if (doBanco) db.LS.set('cargas', cargas);
  const reais = new Set((S.plano?.treinos || []).flatMap(tr => tr.exercicios.map(e => e.nome))); // exercício de verdade fica no treino dele, não no 1º que cita como alternativa (05/12)
  const grupos = (S.plano?.treinos || []).map(tr => ({ tit: T('Treino {l}', { l: tr.letra }), nomes: tr.exercicios.filter(e => !tempo(e.reps) && !semCarga(e)).flatMap(e => [e.nome, ...(e.alternativa && cargas[e.alternativa] && !reais.has(e.alternativa) ? [e.alternativa] : [])]).filter(n => !visto.has(n) && visto.add(n)) })).filter(g => g.nomes.length);
  const outros = Object.keys(cargas).filter(n => !visto.has(n) && !/·\s*reconhecimento$/i.test(n)); // aquecimento não é exercício de Minhas cargas
  if (outros.length) grupos.push({ tit: t('Outros'), nomes: outros });
  const nomes = grupos.flatMap(g => g.nomes);
  const linhaCarga = n => { const c = cargas[n], d = c && c.ant != null ? +c.kg - +c.ant : 0; return `<button class="linha" data-hist="${esc(n)}"><span style="color:var(--fg);flex:1;min-width:0">${esc(tc(n))}</span><span>${c ? `<b style="color:var(--fg)">${dec(c.kg)} kg</b>${/^\d+$/.test(String(c.reps ?? '')) ? ` × ${c.reps}` : ''}${d ? ` <i style="font-style:normal;color:${d > 0 ? 'var(--accent-t)' : 'var(--muted)'}">${d > 0 ? '+' : '−'}${dec(Math.abs(d))} kg</i>` : ''}` : t('sem registro')} ›</span></button>`; };
  render(`<div class="view fx"><div class="topbar"><h2>${t('Minha evolução')}</h2><button class="pill on" data-go="pontos">⭐ ${t('{n} pts', { n: num(S.perfil?.pontos || 0) })} ›</button></div>
  <button class="card row" data-go="semana" style="gap:12px;text-align:left;border:1px solid var(--accent);color:var(--fg);width:100%"><div style="font-size:1.5rem">📊</div><div style="flex:1"><b style="font-size:0.9375rem">${t('Resumo da semana')}</b><p class="muted">${t('Treinos, minutos e cargas que subiram. Dá pra postar no story.')}</p></div><span style="color:var(--accent-t)">›</span></button>
  ${diaLocal() >= '2026-12-31' && diaLocal() <= '2027-01-31' && sessoes.some(x => new Date(x.finalizada_em).getFullYear() === 2026 && treinoCompleto(x)) ? `<button class="card row" data-go="ano" style="gap:12px;text-align:left;color:var(--fg);width:100%"><div style="font-size:1.5rem">✨</div><div style="flex:1"><b style="font-size:0.9375rem">${t('Seu 2026 com o Igor')}</b></div><span aria-hidden="true">›</span></button>` : ''}
  <button class="card row" data-go="leituras" style="gap:12px;text-align:left;color:var(--fg);width:100%"><div style="font-size:1.5rem">📚</div><div style="flex:1"><b style="font-size:0.9375rem">${t('Leituras')}</b><p class="muted small">${t('Terminou um livro? +200 pontos')}</p></div><span aria-hidden="true">›</span></button>
  <div class="row" id="ang" style="gap:6px">${ANG.map(([k, l], i) => `<button class="pill big-pill ${i ? '' : 'on'}" data-a="${k}">${t(l)}</button>`).join('')}</div>
  <div id="fotos"></div>
  <button class="btn ghost sm" id="add" style="align-self:flex-start">+ ${t('Registro do mês')}${jaContou ? '' : ' (' + t('+{n} pts', { n: 80 }) + ')'}</button>
  <div class="grid2"><div class="card"><h3>${t('Peso')}</h3><div class="big" style="margin-top:4px">${p2 ? virgula(p2.peso_kg) : p.peso_kg ? virgula(p.peso_kg) : '–'}<small> kg</small></div><p class="muted">${p1 && p2 && p1 !== p2 ? t('{d} kg desde {data}', { d: (p2.peso_kg > p1.peso_kg ? '+' : '−') + virgula(Math.abs(p2.peso_kg - p1.peso_kg).toFixed(1)), data: fmtData(p1.data) }) : !p2 && p.peso_kg ? t('da sua ficha · seu ponto de partida') : t('registra pra acompanhar')}</p></div>
  <div class="card"><h3>${t('Cintura')}</h3><div class="big" style="margin-top:4px">${c2 ? virgula(c2.cintura_cm) : '–'}<small> cm</small></div><p class="muted">${c1 && c2 && c1 !== c2 ? t('{d} cm desde {data}', { d: (c2.cintura_cm > c1.cintura_cm ? '+' : '−') + Math.abs(c2.cintura_cm - c1.cintura_cm).toFixed(0), data: fmtData(c1.data) }) : c2 ? t('medida em {data}', { data: fmtData(c2.data) }) : ''}</p></div></div>
  <div class="card"><h3>${t('Treinos por mês')}</h3><p class="muted small">${t('Treinos completos em cada mês (igual ao desafio)')}</p><div class="row" style="align-items:flex-end;gap:10px;height:110px;margin-top:8px">${ks.length ? ks.map(k => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end"><b style="font-size:0.9375rem">${meses[k]}</b><div style="width:100%;height:${meses[k] / mx * 56}px;background:var(--accent);border-radius:6px"></div><span class="muted small">${dataLocal(k + '-15T12:00', { month: 'short' })}</span></div>`).join('') : `<p class="muted">${t('Seu primeiro treino aparece aqui.')}</p>`}</div></div>
  ${sessoes.length ? `<div class="card"><h3>${t('Meus treinos')}</h3><p class="muted small">${t('Toca num dia pra ver as séries que você fez.')}</p>${(ls => ls.length > 1 ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><button class="pill big-pill ${!S.filtroTreino ? 'on' : ''}" data-ftr="" style="min-width:44px">${t('Todos')}</button>${ls.map(l => `<button class="pill big-pill ${S.filtroTreino === l ? 'on' : ''}" data-ftr="${esc(l)}" style="min-width:44px">${esc(l)}</button>`).join('')}</div>` : '')([...new Set(sessoes.map(x => (String(x.titulo || '').match(/^Treino ([A-F])\b/) || [])[1]).filter(Boolean))].sort())}${(fl => fl.slice(0, S.nTreinos || 8).map(x => [x, sessoes.indexOf(x)]).map(([x, j]) => `<button class="linha" data-dia="${j}"><span style="color:var(--fg);flex:1;min-width:0">${fmtData(x.finalizada_em)} · ${esc(nomeCurto(x.titulo))}</span><span>${[x.duracao_s ? durCurta(x.duracao_s) : '', x.exercicios_total ? t('{a} de {b}', { a: x.exercicios_feitos ?? 0, b: x.exercicios_total }) : '', x.fc_media ? '❤️ ' + x.fc_media : '', x.exercicios_total > 1 && x.duracao_s != null && !ptsTreino(x.exercicios_feitos ?? 0, x.exercicios_total, x.duracao_s) ? t('não pontuou') : '' /* 19/12 (Carla): parecia um treino que valeu */, x.pendente ? '⏳' : ''].filter(Boolean).join(' · ')} ›</span></button>`).join('') + (fl.length > (S.nTreinos || 8) ? `<button class="btn ghost sm mt" id="maisTreinos" style="width:100%">${t('Ver mais treinos')}</button>` : ''))(S.filtroTreino ? sessoes.filter(x => new RegExp('^Treino ' + S.filtroTreino + '\\b').test(x.titulo || '')) : sessoes) /* 12/12 (Carla): mais que os 8 últimos e filtro por treino */}</div>` : ''}
  ${nomes.length ? `<div class="card"><h3>${t('Minhas cargas')}</h3><p class="muted">${t('O peso mais pesado do último treino e quanto mudou desde o anterior. Toca no exercício pra ver a evolução.')}</p>${(() => { const com = grupos.map(g => ({ ...g, nomes: g.nomes.filter(n => cargas[n]) })).filter(g => g.nomes.length), sem = nomes.filter(n => !cargas[n]);
    return (com.length ? com.map(g => `<p class="small" style="margin-top:12px;color:var(--accent-t);font-weight:600">${esc(g.tit)}</p>${g.nomes.map(linhaCarga).join('')}`).join('') : `<p class="muted mt">${t('Quando você anotar o peso durante o treino, ele aparece aqui.')}</p>`)
      + (sem.length ? `<details class="mt"><summary class="linha" style="cursor:pointer;color:var(--muted)"><span>${tp(sem.length, 'Ver {n} exercício ainda sem registro', 'Ver {n} exercícios ainda sem registro')}</span><span class="seta">▾</span></summary>${sem.map(linhaCarga).join('')}</details>` : ''); })()}</div>` : ''}</div>`, 'evolucao');
  $$('[data-hist]').forEach(b => b.onclick = () => abrirHistorico(b.dataset.hist));
  $$('[data-dia]').forEach(b => b.onclick = () => verTreinoDoDia(sessoes[+b.dataset.dia]));
  $$('[data-ftr]').forEach(b => b.onclick = () => { S.filtroTreino = b.dataset.ftr || null; S.nTreinos = 8; const y = window.scrollY; routes.evolucao().then(() => window.scrollTo(0, y)); });
  if ($('#maisTreinos')) $('#maisTreinos').onclick = () => { S.nTreinos = (S.nTreinos || 8) + 10; const y = window.scrollY; routes.evolucao().then(() => window.scrollTo(0, y)); };
  // Antes x agora, por ângulo: primeira foto que existe x a mais recente
  const fotos = async k => {
    const com = ev.filter(e => e[k]), a = com[0], z = com[com.length - 1], so1 = com.length === 1;
    const [u1, u2] = await Promise.all([rapido(db.fotoUrl(a?.[k]), null), so1 ? null : rapido(db.fotoUrl(z?.[k]), null)]); // 1 foto só: fica no lado do "Antes" (não pula de lado no mês seguinte)
    const el = $('#fotos'); if (!el) return;
    const semNet = t('Sem internet pra mostrar a foto');
    // Com uma foto só, ela aparece como "hoje"; o outro quadro espera a do mês que vem
    const vazio = (txt, foto) => foto ? '' : `<span>${txt}<br><b style="color:var(--accent-t)">+ 📷 ${t('tirar foto')}</b></span>`;
    if (!com.length) { el.innerHTML = `<button class="card row foto-vazia" style="gap:12px;width:100%;text-align:left;border:1px dashed var(--line);color:var(--fg)"><span style="font-size:1.75rem">📷</span><span style="flex:1"><b>${t('Tirar a primeira foto')} <span style="color:var(--accent-t)">(+80 pts)</span></b><br><span class="muted small">${t('Frente, lado e costas. Daqui a um mês você compara.')}</span></span></button>`; $('.foto-vazia', el).onclick = () => $('#add').click();
      idb('readonly', st => st.get('rascunho-mes')).then(r => { const ks = r && r.mes === mesLocal() ? ['frente', 'lado', 'costas'].filter(k => r.fotos?.[k]) : []; const b = $('.foto-vazia b', el); if (!ks.length || !b) return; const nm = { frente: t('Frente'), lado: t('Lado'), costas: t('Costas') }; b.innerHTML = ks.map(k => nm[k] + ' ✓').join(' · ') + ` <span style="color:var(--accent-t)">· ${ks.length < 3 ? t('falta {x}', { x: ['frente', 'lado', 'costas'].filter(k => !ks.includes(k)).map(k => nm[k].toLowerCase()).join(', ') }) : t('toca pra salvar')}</span>`; }).catch(() => {}); // escolheu só a de frente: o card mostra que ela ficou guardada
      return; } // sem foto nenhuma: card pequeno em vez de 2 quadros vazios (crítica 26/11)
    el.innerHTML = `<div class="grid2"><div class="photo ${u1 ? '' : 'vazia'}" style="${u1 ? `background-image:url(${u1})` : ''}">${u1 ? '' : a ? semNet : vazio(t('Sua primeira foto'))}</div><div class="photo ${u2 ? '' : 'vazia'}" style="${u2 ? `background-image:url(${u2})` : ''}">${u2 ? '' : so1 ? (mesLocal(a.data + 'T12:00') < mesLocal() ? vazio(t('Foto deste mês')) /* o mês da próxima já chegou: chama pra tirar (05/12) */ : `<span>${t('Próxima foto: {m}', { m: dataLocal(new Date(new Date(a.data + 'T12:00').setMonth(new Date(a.data + 'T12:00').getMonth() + 1)), { month: 'long' }) })}</span>`) : z ? semNet : vazio(t('Foto de hoje'))}</div></div>
      <div class="row between" style="margin-top:6px"><span class="muted small">${so1 ? t('Antes') + ' · ' + fmtData(a.data) : a ? t('Antes') + ' · ' + fmtData(a.data) : ''}</span><span class="muted small">${!so1 && z ? t('Agora') + ' · ' + fmtData(z.data) : ''}</span></div>`;
  };
  fotos('foto_path');
  if (S.abrirRegistro) { S.abrirRegistro = false; setTimeout(() => $('#add')?.click(), 50); }
  $('#fotos').onclick = e => { if (e.target.closest('.photo.vazia')) $('#add').click(); }; // quadro vazio abre o registro do mês
  $$('#ang [data-a]').forEach(b => b.onclick = () => { $$('#ang .pill').forEach(x => x.classList.toggle('on', x === b)); fotos(b.dataset.a); });
  $('#add').onclick = () => {
    // Já mandou as 3 desse mês (foto tremida, criança entrou): dá pra trocar só uma
    const mesCompleto = ev.some(e => String(e.data || '').slice(0, 7) === mesAtual && e.foto_path && e.foto_lado && e.foto_costas);
    const slot = (k, lab) => `<label class="photo" for="f-${k}" style="aspect-ratio:3/4;cursor:pointer;position:relative"><img src="icons/guia-${k}.jpg" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9"><span style="position:absolute;bottom:6px;left:0;right:0;font-weight:600;color:var(--fg);font-size:0.875rem;text-shadow:0 1px 3px #000">${lab}<br><span style="color:var(--accent-t)">+ 📷</span></span><input id="f-${k}" type="file" accept="image/*" hidden></label>`;
    overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px;margin-top:20px"><h2>${t('Registro do mês')}</h2>
      <p class="muted">${t('Três fotos, sempre do mesmo jeito: roupa de treino, mesmo lugar, luz de frente, celular na altura do umbigo. Só você e o Igor veem.')}</p>
      ${mesCompleto ? `<p class="small" style="color:var(--accent-t)">${t('Você já mandou as 3 desse mês: dá pra trocar só a que saiu ruim.')}</p>` : ''}<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">${slot('frente', t('Frente'))}${slot('lado', t('Lado'))}${slot('costas', t('Costas'))}</div>
      <div class="grid2"><div class="field"><label class="l" for="pk">${t('Peso (kg)')}</label><input class="input" id="pk" inputmode="decimal" placeholder="${t('ex. {v}', { v: dec(64.5) })}" value="">${p2?.peso_kg != null ? `<p class="muted small">${t('Última vez: {v} kg', { v: virgula(p2.peso_kg) })}</p>` : ''}</div><div class="field"><label class="l" for="ci">${t('Cintura (cm)')}</label><input class="input" id="ci" inputmode="decimal" placeholder="${t('ex. {v}', { v: 72 })}" value="">${c2?.cintura_cm != null ? `<p class="muted small">${t('Última vez: {v} cm', { v: virgula(c2.cintura_cm) })}</p>` : ''}</div></div>
      <p class="muted small">${t('Peso e cintura de hoje. Não mediu? Deixa em branco.')}</p>
      <p class="err" id="e" hidden></p>
      <div class="row"><button class="btn ghost sm" id="c" style="flex:1">${t('Cancelar')}</button><button class="btn sm" id="s" style="flex:1">${t('Salvar')}</button></div></div></div>`);
    // Fotos escolhidas ficam guardadas no celular (rascunho): cancelou ou a criança chamou, não precisa escolher de novo
    const escolhidas = {};
    const mostraFoto = (k, f) => { escolhidas[k] = f; const lb = $(`label[for="f-${k}"]`); if (!lb) return; lb.style.backgroundImage = `url(${URL.createObjectURL(f)})`; lb.querySelector('img').style.opacity = 0; lb.classList.add('tem'); const sp = lb.querySelector('span span'); if (sp) sp.textContent = '✓ ' + t('trocar'); }; // escolhida: borda laranja e "✓ trocar" (não confunde com a foto-guia)
    idb('readonly', st => st.get('rascunho-mes')).then(r => { if (r && r.mes === mesAtual) { Object.entries(r.fotos || {}).forEach(([k, f]) => { if (!escolhidas[k]) mostraFoto(k, f); }); if (r.peso && $('#pk') && !$('#pk').value) $('#pk').value = r.peso; if (r.cint && $('#ci') && !$('#ci').value) $('#ci').value = r.cint; } }).catch(() => {});
    const guardaRasc = () => idb('readwrite', st => st.put({ mes: mesAtual, fotos: { ...escolhidas }, peso: $('#pk')?.value.trim() || '', cint: $('#ci')?.value.trim() || '' }, 'rascunho-mes')).catch(() => {}); // peso e cintura também (mediu, a filha chamou, o app fechou)
    ['pk', 'ci'].forEach(id => { const x = $('#' + id); if (x) x.addEventListener('input', guardaRasc); });
    // Foto que o celular não abre (ex.: HEIC no Android): avisa na hora e não guarda (antes travava em "Salvando…")
    ['frente', 'lado', 'costas'].forEach(k => $(`#f-${k}`).onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { (await createImageBitmap(f)).close?.(); } catch { return erro(t('Essa foto não abriu aqui. Tira outra na hora ou escolhe uma em JPG.')); } if ($('#e')) $('#e').hidden = true; mostraFoto(k, f); guardaRasc(); });
    $('#c').onclick = closeOverlay;
    const erro = x => { if (!$('#e') || !$('#s')) return toast(x, true); $('#e').textContent = x; $('#e').hidden = false; $('#s').disabled = false; $('#s').textContent = t('Salvar'); }; // pop-up fechado pelo voltar: avisa embaixo
    $('#s').onclick = async () => {
      $('#s').disabled = true; $('#e').hidden = true;
      const pv = $('#pk').value.trim(), cv = $('#ci').value.trim(), peso = numero(pv), cint = numero(cv);
      if (pv && peso == null) return erro(t('Confere o peso: digita só o número, ex. {v}', { v: dec(64.5) }));
      if (pv && (peso < 30 || peso > 250)) return erro(t('{v} kg? Confere se não sobrou ou faltou um número (ex. {e}).', { v: dec(peso), e: dec(64.5) }));
      if (cv && (cint == null || cint < 40 || cint > 200)) return erro(t('Confere a cintura em centímetros, ex. 72'));
      const arquivos = { ...escolhidas }; // lido antes de esperar qualquer coisa: se ela tocar em voltar, as fotos não se perdem
      const n = ['frente', 'lado', 'costas'].filter(k => arquivos[k]).length;
      const parcial = n > 0 && n < 3 && !mesCompleto, faltaF = ['frente', 'lado', 'costas'].filter(k => !arquivos[k]).map(k => t(k[0].toUpperCase() + k.slice(1)).toLowerCase()).join(', '); // só 1 ou 2 fotos: o peso não se perde, as fotos esperam as 3
      if (parcial && peso == null && cint == null) return erro(t('Faltam fotos: manda as 3 (frente, lado e costas) pra comparar certinho. As que você já escolheu ficam guardadas.'));
      if (!n && peso == null && cint == null) return erro(t('Coloca as fotos ou pelo menos o peso.'));
      $('#s').textContent = t('Salvando…');
      const fotos = {}; try { for (const k of ['frente', 'lado', 'costas']) { const f = arquivos[k]; if (f && !parcial) fotos[k] = await comprimir(f); } } catch { return erro(t('Uma das fotos não abriu aqui. Troca ela (tira outra na hora ou escolhe em JPG).')); }
      // Trocar a foto que saiu ruim: grava no registro do mês que já existe (antes criava um novo e a ruim virava o "Antes" pra sempre; 19/12, Renata)
      const regMes = mesCompleto && n > 0 && n < 3 ? ev.filter(e => String(e.data || '').slice(0, 7) === mesAtual && e.foto_path && e.foto_lado && e.foto_costas).pop() : null;
      const row = regMes ? { data: regMes.data } : { data: diaLocal(), peso_kg: peso, cintura_cm: cint };
      try {
        await comLimite(db.salvarEvolucao(p.id, row, fotos), 25000); limpaFresco();
        if (regMes && (peso != null || cint != null)) await comLimite(db.salvarEvolucao(p.id, { data: diaLocal(), peso_kg: peso, cintura_cm: cint }, {}), 25000).catch(() => {});
        if (peso && peso !== p.peso_kg) db.salvarPerfil({ peso_kg: peso }).then(x => { if (x) S.perfil = x; }).catch(() => {});
        let ganhou = false; if (n === 3) ganhou = await comLimite(db.registrarPontos(p.id, 'evolucao', 80, mesAtual), 10000).catch(er => { if (!erroDeRede(er)) return false; novaFila({ tipo: 'pontos', motivo: 'evolucao', pontos: 80, ref: mesAtual }); return 'fila'; }); // 4G caiu só nos pontos: vão pra fila (não diz que já foram contados)
        if ($('#s')) closeOverlay(); if (!parcial) idb('readwrite', st => st.delete('rascunho-mes')).catch(() => {}); toast(parcial ? t('Peso e medidas salvos ✓ Fotos: falta {x}. As que você escolheu ficam guardadas aqui.', { x: faltaF }) : n === 3 ? (ganhou === 'fila' ? t('Registrado! Os +80 pts entram quando o sinal voltar.') : ganhou ? t('Registrado! +80 pts') : t('Registrado! (os pontos de foto desse mês já foram contados)')) : n ? t('Foto trocada ✓') : t('Medidas registradas ✓'));
      } catch (er) {
        // Sem sinal ou 4G travado: guarda fotos e medidas no celular e manda sozinha depois (as fotos não se perdem)
        if (!/fetch|network|Failed|lento|timeout|offline/i.test(String(er?.message)) && navigator.onLine !== false) return erro(traduzErro(er));
        try { await guardarEvolucaoOffline({ row, fotos, pontos: n === 3, ref: mesAtual }); } catch { return erro(traduzErro(er)); }
        if ($('#s')) closeOverlay(); if (!parcial) idb('readwrite', st => st.delete('rascunho-mes')).catch(() => {}); toast(t('Sem sinal agora: fotos e medidas guardadas no celular. Envio sozinha quando a internet voltar.'));
      }
      if (rotaAtual === 'evolucao' && S.perfil) routes.evolucao(); // não puxa ela de outra tela se o envio demorou
    };
  };
};
// Diário: as séries de um treino feito (o que ela usava no Mfit)
async function verTreinoDoDia(x) {
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:8px;margin-top:20px"><h2>${esc(nomeCurto(x.titulo))}</h2><p class="muted">${fmtData(x.finalizada_em)}${x.duracao_s ? ' · ' + durCurta(x.duracao_s) : ''}</p>${x.fc_media ? `<p style="font-weight:600">⌚ ${linhaRelogio(x)} <span class="muted small">(${esc(nomeRelogio(x.relogio))})</span></p>` : ''}<div id="dl"><p class="muted">${t('Carregando…')}</p></div><button class="btn ghost sm" id="c">${t('Fechar')}</button></div></div>`);
  let corrigiu = false; $('#c').onclick = () => { closeOverlay(); if (corrigiu && rotaAtual === 'evolucao') routes.evolucao(); }; // 26/12 (Carla): Minhas cargas acompanha a correção sem recarregar
  const rows = x.pendente ? (x.series?.length ? x.series : null) : !x.id ? null : await rapido(db.seriesDe(x.id), null, 6000), el = $('#dl'); if (!el) return;
  if (!rows) return el.innerHTML = `<p class="muted">${x.pendente ? t('Esse treino ainda tá esperando sinal pra subir. As séries aparecem aqui depois.') : t('Sem internet pra mostrar as séries agora.')}</p>`;
  // drop: no banco reps = soma (12+4+4); aqui mostra "40×12 → 30×4 → 20×4" e corrige só a 1ª parte
  const dropsR = r => Array.isArray(r.drops) && r.drops.length ? r.drops : null, repsP = r => dropsR(r) && r.reps != null ? Math.max(0, r.reps - r.drops.reduce((a, d) => a + (+d.reps || 0), 0)) || r.reps : r.reps;
  const txt = r => (r.trocado_de && r.trocado_de !== r.exercicio_nome ? `↔ ${esc(tc(r.exercicio_nome))}: ` : '') + txt0(r);
  const txt0 = r => dropsR(r) ? fmtDrops(r.kg, repsP(r), r.drops) : r.kg != null ? (r.reps != null ? t('{kg} kg, {n} vezes', { kg: dec(r.kg), n: r.reps }) : `${dec(r.kg)} kg`) : r.reps != null ? tp(r.reps, '{n} vez', '{n} vezes') : '✓';
  const desenha = () => {
    const por = {}; rows.forEach((r, j) => { const k = r.trocado_de || r.exercicio_nome; (por[k] = por[k] || []).push([r, j]); }); // troca no meio do exercício fica junto do original (crítico 06/12)
    const edita = !x.pendente && rows.some(r => r.id);
    el.innerHTML = (x.pendente ? `<p class="muted small">${t('Ainda esperando sinal pra subir. Tá guardado no celular.')}</p>` : edita ? `<p class="muted small">${t('Anotou errado? Toca na série pra corrigir.')}</p>` : '') + (Object.keys(por).length ? Object.entries(por).map(([n, l]) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(tc(n))}</b><p class="muted" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${l.map(([r, j]) => edita && r.id && (r.kg != null || r.reps != null) /* exercício de tempo (sem kg nem vezes): nada pra corrigir */ ? `<button class="chip" data-sr="${j}">${txt(r)} ✎</button>` : `<span>${txt(r)}</span>`).join('') /* 26/12 (Carla): o "·" virava item solto entre as pílulas */}</p></div>`).join('') : `<p class="muted">${t('Nenhuma série anotada nesse treino.')}</p>`);
    $$('#dl [data-sr]').forEach(b => b.onclick = () => corrige(rows[+b.dataset.sr]));
  };
  // Corrigir uma série de um treino que já passou (como no Mfit): muda só ela, as outras do dia ficam
  const corrige = r => {
    el.innerHTML = `<b>${esc(r.exercicio_nome)} · ${T('série {n}', { n: r.n })}</b><div class="row" style="gap:8px;margin-top:8px"><div class="field" style="flex:1;min-width:0"><label class="l" for="ekg">kg</label><input class="input" id="ekg" inputmode="decimal" value="${r.kg != null ? dec(r.kg) : ''}"></div><div class="field" style="flex:1;min-width:0"><label class="l" for="erp">${t('vezes')}</label><input class="input" id="erp" inputmode="numeric" value="${repsP(r) ?? ''}"></div></div>${dropsR(r) ? `<p class="muted small">${t('Quedas do drop (ficam como estão): {d}', { d: r.drops.map(d => `${d.kg != null ? dec(d.kg) : '–'}×${d.reps ?? '–'}`).join(' → ') })}</p>` : ''}<p class="err" id="ee" hidden></p><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><button class="btn sm" id="es" style="width:100%">${t('Salvar correção')}</button><button class="btn ghost sm" id="ev" style="width:100%">${t('Voltar')}</button></div>`;
    $('#ev').onclick = desenha;
    $('#es').onclick = async () => {
      const kg = $('#ekg').value.trim() === '' ? null : numero($('#ekg').value), reps = $('#erp').value.trim() === '' ? null : parseInt($('#erp').value, 10);
      if ((kg != null && (!(kg >= 0) || kg > 400)) || (reps != null && !(reps >= 0 && reps < 200))) { $('#ee').textContent = t('Confere os números (kg até 400, vezes até 200).'); $('#ee').hidden = false; return; }
      $('#es').disabled = true; $('#es').textContent = t('Salvando…');
      try {
        const somaD = dropsR(r) ? r.drops.reduce((a, d) => a + (+d.reps || 0), 0) : 0, repsBanco = reps != null && somaD ? reps + somaD : reps; // drop: guarda a soma de novo
        await comLimite(db.editarSerie(r.id, { kg, reps: repsBanco }), 12000);
        const cs = db.LS.get('cargas', {}), c = cs[r.exercicio_nome]; if (c && r.kg != null && +c.kg === +r.kg && kg != null) { cs[r.exercicio_nome] = { ...c, kg, reps: reps ?? c.reps }; db.LS.set('cargas', cs); } // a "Última" acompanha
        r.kg = kg; r.reps = repsBanco; S.sessoes = null; limpaFresco(); Object.keys(fresco).forEach(k => delete fresco[k]); corrigiu = true; desenha(); toast(t('Série corrigida ✓'), false, { curto: true });
      } catch (er) { $('#ee').textContent = erroDeRede(er) ? t('Sem sinal agora. Tenta de novo quando a internet voltar.') : traduzErro(er); $('#ee').hidden = false; $('#es').disabled = false; $('#es').textContent = t('Salvar correção'); }
    };
  };
  desenha();
}
// Fotos do registro do mês guardadas no celular (IndexedDB) quando não tem sinal; a fila manda depois.
const abrirIdb = () => new Promise((ok, no) => { const r = indexedDB.open('isteam', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idb(modo, fn) { const d = await abrirIdb(); return new Promise((ok, no) => { const tx = d.transaction('fotos', modo); const r = fn(tx.objectStore('fotos')); tx.oncomplete = () => ok(r?.result); tx.onerror = () => no(tx.error); }); }
async function guardarEvolucaoOffline({ row, fotos, pontos, ref }) {
  const uid = 'ev' + Date.now(); await idb('readwrite', st => st.put(fotos, uid));
  novaFila({ tipo: 'evolucao', idb: uid, row, pontos, ref });
  db.LS.set('evolucao', [...db.LS.get('evolucao', []).filter(e => e.data !== row.data), row].sort((a, b) => a.data.localeCompare(b.data)));
}
// 23/12 (Igor, foto do mural "não abriu"): foto grande de câmera (50 MP) estoura a memória do celular no
// createImageBitmap. Agora tenta 3 jeitos: decodificar já reduzida, depois pela <img>, e por fim manda o arquivo como está.
async function comprimir(file) {
  const max = 1080;
  const desenha = (src, w, h) => { const r = Math.min(1, max / Math.max(w, h)); const c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => b ? res(new File([b], 'foto.jpg', { type: 'image/jpeg' })) : rej(new Error('toBlob vazio')), 'image/jpeg', .8)); };
  const erros = [];
  // 23/12: Samsung salva foto em HEIC e o navegador do app não abre esse formato. Converte pra JPG antes (biblioteca só carrega quando precisa).
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '')) {
    try {
      if (!window.heic2any) await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'js/vendor/heic2any.min.js'; sc.onload = ok; sc.onerror = () => erro(new Error('não carregou o conversor')); document.head.appendChild(sc); });
      const jpg = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 });
      file = new File([Array.isArray(jpg) ? jpg[0] : jpg], 'foto.jpg', { type: 'image/jpeg' });
    } catch (e) { erros.push('heic: ' + (e?.message || e)); }
  }
  try { const img = await createImageBitmap(file); try { return await desenha(img, img.width, img.height); } finally { img.close?.(); } } catch (e) { erros.push('bitmap: ' + (e?.message || e)); }
  try { const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); return await desenha(im, im.naturalWidth, im.naturalHeight); } finally { URL.revokeObjectURL(u); } } catch (e) { erros.push('img: ' + (e?.message || e)); }
  db.registrarErro?.({ msg: 'foto não abriu: ' + erros.join(' | ').slice(0, 300), onde: 'comprimir', tela: rotaAtual, aparelho: `${file.type || '?'} ${Math.round(file.size / 1024)}KB ${navigator.userAgent.slice(0, 120)}` });
  if (/^image\/(jpe?g|png|webp)$/i.test(file.type) && file.size < 8e6) return file; // manda como está (o servidor aceita)
  throw new Error(erros.join(' | ') || 'foto');
}

// FOTO: tirar ou escolher da galeria (leituras e mural)
const fotoPicker = (id, rot) => `<div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn ghost sm" style="flex:1 1 8rem;display:flex;align-items:center;justify-content:center;gap:6px">📸 <span>${rot || t('Tirar foto')}</span><input type="file" accept="image/*" capture="environment" class="${id}" style="display:none"></label>
  <label class="btn ghost sm" style="flex:1 1 8rem;display:flex;align-items:center;justify-content:center;gap:6px">🖼️ <span>${t('Da galeria')}</span><input type="file" accept="image/*" class="${id}" style="display:none"></label></div>
  <img id="${id}Prev" alt="" style="display:none;width:100%;max-height:220px;object-fit:cover;border-radius:12px"><button type="button" class="btn ghost sm" id="${id}Tira" style="display:none">✕ ${t('Tirar a foto')}</button>`;
// 23/12: foto em HEIC leva alguns segundos pra converter; mostra "Preparando a foto…" na hora, trava o botão de enviar até terminar e desiste em 60 s
// 26/12: foto estragada (nem a prévia abre) é recusada com aviso; sucesso apaga o aviso vermelho de antes; "✕ Tirar a foto"; HEIC sem sinal diz que é a internet
let fotoOcupada = false;
const ehHeic = f => /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
const ligaFoto = (id, cb, inicial) => {
  const pv = () => $('#' + id + 'Prev'), tira = () => $('#' + id + 'Tira');
  const mostra = b => { const p = pv(); if (p) { p.src = URL.createObjectURL(b); p.style.display = 'block'; } if (tira()) tira().style.display = 'block'; };
  if (inicial) mostra(inicial);
  if (tira()) tira().onclick = () => { const p = pv(); if (p) { p.style.display = 'none'; p.removeAttribute('src'); } tira().style.display = 'none'; cb(null); };
  $$('.' + id).forEach(i => i.onchange = async ev => {
  const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return;
  const p0 = pv(), st = $('#' + id + 'St') || (() => { const d = document.createElement('p'); d.id = id + 'St'; d.className = 'small'; p0?.insertAdjacentElement('beforebegin', d); return d; })();
  if (ehHeic(f) && !window.heic2any && navigator.onLine === false) return toast(t('Foto do iPhone/Samsung (HEIC): preciso de internet uma vez pra converter. Ou tira um print da foto e manda o print.'), true);
  fotoOcupada = true; st.textContent = '⏳ ' + (ehHeic(f) && !window.heic2any ? t('Preparando a foto… (na 1ª vez baixa o conversor, uns 340 KB)') : t('Preparando a foto…')); st.style.display = 'block'; if (p0) p0.style.display = 'none'; if (tira()) tira().style.display = 'none';
  try { const b = await Promise.race([comprimir(f), new Promise((_, rej) => setTimeout(() => rej(new Error('demorou mais de 60 s')), 60000))]);
    if (b === f) await new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(b); im.onload = () => { URL.revokeObjectURL(u); ok(); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('estragada')); }; im.src = u; }); // mandada "como está": só aceita se pelo menos abrir
    st.style.display = 'none'; fecharToast(true); mostra(b); cb(b); }
  catch (e) { st.style.display = 'none'; db.registrarErro?.({ msg: 'foto: ' + (e?.message || e), onde: 'ligaFoto', tela: rotaAtual, aparelho: `${f.type || '?'} ${Math.round(f.size / 1024)}KB` });
    toast(ehHeic(f) ? (navigator.onLine === false ? t('Foto do iPhone/Samsung (HEIC): preciso de internet uma vez pra converter. Ou tira um print da foto e manda o print.') : t('Não consegui converter essa foto (HEIC). Tira um print dela e manda o print.')) : /estragada/.test(e?.message) ? t('Essa foto parece estragada (não abre nem aqui). Tenta outra.') : t('Essa foto não abriu aqui. Tenta outra.'), true); }
  finally { fotoOcupada = false; } }); };
const haTempo = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60000)); return m < 60 ? t('há {n} min', { n: m }) : m < 1440 ? tp(Math.round(m / 60), 'há {n} hora', 'há {n} horas') : tp(Math.round(m / 1440), 'há {n} dia', 'há {n} dias'); };
const diasDesde = d => Math.max(0, Math.round((new Date(diaLocal() + 'T12:00:00') - new Date(String(d).slice(0, 10) + 'T12:00:00')) / 86400000));
// 26/12 (Renata): rascunho do post / livro / recado (o app fechou com a criança chamando: texto e foto voltam)
const rascunho = k => ({ ler: () => idb('readonly', st => st.get('rasc-' + k)).catch(() => null), salva: v => idb('readwrite', st => st.put(v, 'rasc-' + k)).catch(() => {}), apaga: () => idb('readwrite', st => st.delete('rasc-' + k)).catch(() => {}) });
const temRasc = r => !!(r && (r.txt?.trim() || r.foto || r.autor?.trim()));
// 26/12: erro do servidor no mural/leituras diz o que aconteceu (antes tudo era "sem internet")
const erroTime = (e, padrao) => { const m = String(e?.message || e || '');
  if (/nao_achei|não achei/.test(m)) return t('Esse post saiu do mural.');
  if (/limite/.test(m)) return t('Muita coisa em pouco tempo: espera um pouquinho e tenta de novo.');
  if (/so_time|sem_login/.test(m)) return t('Isso é só pra quem tá no time. Entra de novo na sua conta.');
  if (navigator.onLine === false || erroDeRede(e)) return t('Sem internet agora. Tenta de novo quando o sinal voltar.');
  return padrao || t('Não deu certo agora. Tenta de novo em um minutinho.'); };

// LEITURAS (Igor, 21/12): livro começado e terminado com foto; +200 por livro (mín. 5 dias, até 2 por mês com ponto)
const valeEm = x => { const d = new Date(String(x.iniciado_em).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + 5); return d; };
routes.leituras = async () => {
  const deHome = rotaAnterior === 'home' || (rotaAnterior === 'leituras' && routes.leituras._deHome); routes.leituras._deHome = deHome; // 26/12 (as 5): quem entra pelo Início volta pro Início (igual o Mural)
  const aba = deHome ? 'home' : 'evolucao', topo = `<div class="topbar"><button class="back" data-go="${aba}">‹ ${deHome ? t('Início') : t('Evolução')}</button><h2>📚 ${t('Leituras')}</h2></div>`;
  render(`<div class="view fx">${topo}<div class="card"><p class="muted">${t('Carregando…')}</p></div></div>`, aba);
  let l = null; try { l = await db.livros.meus(); db.LS.set('livrosCache', { em: new Date().toISOString(), l }); } catch { /* sem sinal */ }
  if (rotaAtual !== 'leituras') return;
  const cache = l == null ? db.LS.get('livrosCache', null) : null, off = l == null; if (off && cache) l = cache.l; // 26/12 (Bia, Márcia): sem sinal mostra o que já tinha (antes o livro sumia)
  const lendo = (l || []).filter(x => !x.terminado_em), lidos = (l || []).filter(x => x.terminado_em);
  const r0 = await rascunho('livro').ler();
  render(`<div class="view fx">${topo}
  <div class="card"><b>${t('Terminou um livro? +200 pontos')}</b><p class="muted small">${t('Registra quando começar (foto da capa) e quando terminar (foto da última página). O app conta os dias. Vale ponto o livro lido em pelo menos 5 dias, até 2 livros por mês.')}</p>
    ${off ? '' : lendo.length < 3 ? `<button class="btn mt" id="livNovo" style="width:100%">📖 ${temRasc(r0) ? t('Continuar o livro que você começou a registrar') : t('Comecei um livro')}</button>` : `<p class="small mt">${t('Você já tem 3 livros em andamento. Termina um pra começar outro.')}</p>`}</div>
  ${off ? `<div class="card"><p class="muted">${cache ? t('Sem internet agora: seus livros de quando o sinal tava bom. Pra registrar começo ou fim, precisa de internet.') : t('Sem internet agora. Seus livros aparecem quando o sinal voltar.')}</p><button class="btn ghost sm mt" id="livTn">↻ ${t('Tentar de novo')}</button></div>` : ''}
  ${lendo.length ? `<h3>${t('Lendo agora')}</h3>${lendo.map(x => { const dd = diasDesde(x.iniciado_em); return `<div class="card"><b>${esc(x.titulo)}</b>${x.autor ? `<span class="muted small" style="display:block">${esc(x.autor)}</span>` : ''}
    <p class="muted small" style="margin-top:4px">${t('Começou em {d} · {n}', { d: fmtData(x.iniciado_em), n: tp(dd, '{n} dia de leitura', '{n} dias de leitura') })}${dd < 5 ? ' · ' + t('vale ponto a partir de {d}', { d: fmtData(valeEm(x)) }) : ''}</p>
    ${off ? '' : `<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-livfim="${esc(x.id)}" style="flex:2">✓ ${t('Terminei')}</button><button class="btn ghost sm" data-livdes="${esc(x.id)}" style="flex:1">${t('Desisti')}</button></div>`}</div>`; }).join('')}` : ''}
  ${lidos.length ? `<h3>${t('Minha estante')} · ${lidos.length}</h3>${lidos.map(x => { const n = diasDesde(x.iniciado_em) - diasDesde(x.terminado_em); return `<div class="card row" style="gap:10px"><span style="font-size:1.5rem">📕</span><span style="flex:1;min-width:0"><b>${esc(x.titulo)}</b><span class="muted small" style="display:block">${n < 1 ? t('Lido no mesmo dia') : t('Lido em {n}', { n: tp(n, '{n} dia', '{n} dias') })} · ${fmtData(x.terminado_em)}</span></span>${x.pontos ? `<b style="color:var(--accent-t)">+${x.pontos}</b>` : ''}</div>`; }).join('')}` : ''}
  </div>`, aba);
  if ($('#livTn')) $('#livTn').onclick = () => routes.leituras();
  if ($('#livNovo')) $('#livNovo').onclick = async () => {
    const R = rascunho('livro'), r = await R.ler() || {}; let foto = r.foto || null;
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>📖 ${t('Comecei um livro')}</h2>
      <input class="input" id="livT" maxlength="150" placeholder="${t('Nome do livro')}"><input class="input" id="livA" maxlength="100" placeholder="${t('Autor (opcional)')}">
      <p class="small muted">${t('Foto da capa (obrigatória; pode ser você com o livro)')}</p>${fotoPicker('livF')}
      <p class="small" id="livFalta" style="display:none;color:#ff8a80"></p>
      <button class="btn" id="livOk">${t('Registrar')}</button><button class="btn ghost sm" id="livX">${t('Cancelar')}</button></div></div>`);
    $('#livT').value = r.txt || ''; $('#livA').value = r.autor || '';
    const guarda = () => R.salva({ txt: $('#livT')?.value || '', autor: $('#livA')?.value || '', foto });
    $('#livT').oninput = $('#livA').oninput = () => { $('#livFalta').style.display = 'none'; guarda(); };
    ligaFoto('livF', b => { foto = b; $('#livFalta').style.display = 'none'; guarda(); }, foto); $('#livX').onclick = closeOverlay;
    $('#livOk').onclick = async () => { // 26/12 (Márcia, Júlia): o botão ficava apagado sem dizer que faltava a foto
      const falta = !$('#livT').value.trim() ? t('Falta o nome do livro.') : fotoOcupada ? t('Espera a foto terminar de carregar.') : !foto ? t('Falta a foto da capa: toca em Tirar foto ou Da galeria.') : '';
      if (falta) { $('#livFalta').textContent = falta; $('#livFalta').style.display = 'block'; return; }
      $('#livOk').disabled = true; $('#livOk').textContent = t('Salvando…');
      try { const path = await db.livros.foto(foto); await db.livros.comecar($('#livT').value.trim(), $('#livA').value.trim(), path); R.apaga(); closeOverlay(); toast(t('Boa leitura! 📖 Quando terminar, volta aqui.')); routes.leituras(); }
      catch (e) { $('#livOk').disabled = false; $('#livOk').textContent = t('Registrar'); toast(/muitos/.test(e?.message) ? t('Você já tem 3 livros em andamento. Termina um pra começar outro.') : erroTime(e, t('Não consegui salvar agora. Tenta de novo em um minutinho.')) + ' ' + t('O que você escreveu fica guardado.'), true); } };
  };
  $$('[data-livfim]').forEach(b => b.onclick = async () => {
    const x = lendo.find(y => y.id === b.dataset.livfim); let foto = null; const dd = diasDesde(x.iniciado_em);
    if (dd < 5 && (await perguntar(t('Faltam {n} pra esse livro valer +200', { n: tp(5 - dd, '{n} dia', '{n} dias') }), t('Começou há {n}. Se registrar agora, ele vai pra estante sem ponto (precisa de 5 dias). Vale ponto a partir de {d}.', { n: tp(dd, '{n} dia', '{n} dias'), d: fmtData(valeEm(x)) }), t('Ainda tô lendo'), t('Terminar mesmo assim'))) !== false) return; // 26/12 (Júlia, Márcia): antes só avisava depois de registrar
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>🎉 ${t('Terminei!')}</h2><p><b>${esc(x.titulo)}</b></p>
      <p class="small muted">${t('Foto da última página (ou de você com o livro fechado)')}</p>${fotoPicker('livG')}
      <p class="small" id="livFalta" style="display:none;color:#ff8a80"></p>
      <button class="btn" id="livFim">${t('Registrar livro lido')}</button><button class="btn ghost sm" id="livX">${t('Cancelar')}</button></div></div>`);
    ligaFoto('livG', bl => { foto = bl; $('#livFalta').style.display = 'none'; }); $('#livX').onclick = closeOverlay;
    $('#livFim').onclick = async () => {
      if (fotoOcupada || !foto) { $('#livFalta').textContent = fotoOcupada ? t('Espera a foto terminar de carregar.') : t('Falta a foto da última página: toca em Tirar foto ou Da galeria.'); $('#livFalta').style.display = 'block'; return; }
      $('#livFim').disabled = true; $('#livFim').textContent = t('Salvando…');
      try { const path = await db.livros.foto(foto); const r = await db.livros.terminar(x.id, path); closeOverlay();
        if (r.pontos) { S.perfil.pontos = (S.perfil.pontos || 0) + r.pontos; toast(t('Livro lido em {n}! +{p} pontos 🎉', { n: tp(r.dias, '{n} dia', '{n} dias'), p: r.pontos })); }
        else toast(r.sem_ponto === 'rapido' ? t('Livro na estante! 📕 Esse não vale ponto: precisa de pelo menos 5 dias entre começar e terminar.') : t('Livro na estante! 📕 Você já ganhou ponto em 2 livros este mês; esse fica só na estante.'));
        routes.leituras(); }
      catch (e) { $('#livFim').disabled = false; $('#livFim').textContent = t('Registrar livro lido'); toast(erroTime(e, t('Não consegui salvar agora. Tenta de novo em um minutinho.')), true); } };
  });
  $$('[data-livdes]').forEach(b => b.onclick = async () => { // 26/12 (Renata): o pop-up recebia a função no lugar do texto do botão e não fazia nada
    if (await perguntar(t('Desistir desse livro?'), t('Ele sai da lista. Sem problema: nem todo livro é pra gente.'), t('Desistir'), t('Continuar lendo')) !== true) return;
    try { await db.livros.desistir(b.dataset.livdes); routes.leituras(); } catch (e) { toast(erroTime(e, t('Não consegui salvar agora. Tenta de novo em um minutinho.')), true); } });
};
// Painel do Igor: todas as leituras, com as fotos, e "Anular" se não valeu
routes.leiturasAdmin = async () => {
  if (S.perfil?.role !== 'admin') return go('home');
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="admin">‹ Painel</button><h2>📚 Leituras</h2></div><p class="muted">Carregando…</p></div>`, 'admin');
  let l = []; try { l = await db.livros.todos(); } catch { /* sem sinal */ }
  if (rotaAtual !== 'leiturasAdmin') return;
  render(`<div class="view fx"><div class="topbar"><button class="back" data-go="admin">‹ Painel</button><h2>📚 Leituras</h2></div>
    <p class="muted small">${l.filter(x => !x.terminado_em && !x.anulado).length} lendo agora · ${l.filter(x => x.terminado_em && !x.anulado).length} livros terminados. Toca na foto pra ver grande. "Anular" tira o livro e os pontos.</p>
    ${l.length ? l.map(x => `<div class="card" style="${x.anulado ? 'opacity:.5' : ''}"><div class="row between" style="gap:8px"><b>${esc(x.profiles?.nome || 'Aluna')}</b><span class="small muted">${x.anulado ? 'anulado' : x.terminado_em ? `lido em ${Math.max(1, Math.round((new Date(x.terminado_em) - new Date(x.iniciado_em)) / 86400000))} dias · +${x.pontos}` : `lendo desde ${fmtData(x.iniciado_em)}`}</span></div>
      <p style="margin-top:2px">${esc(x.titulo)}${x.autor ? ` <span class="muted small">· ${esc(x.autor)}</span>` : ''}</p>
      <div class="row" style="gap:8px;margin-top:6px">${[x.foto_ini, x.foto_fim].filter(Boolean).map(f => `<img data-livimg="${esc(f)}" alt="" style="width:72px;height:96px;object-fit:cover;border-radius:8px;background:var(--line);cursor:pointer">`).join('')}
      ${!x.anulado ? `<button class="btn ghost sm" data-livanul="${esc(x.id)}" style="width:auto;margin-left:auto;align-self:flex-end">Anular</button>` : ''}</div></div>`).join('') : '<div class="card"><p class="muted">Ninguém registrou livro ainda.</p></div>'}</div>`, 'admin');
  $$('[data-livimg]').forEach(async im => { const u = await rapido(db.fotoUrl(im.dataset.livimg), null, 8000); if (u) { im.src = u; im.onclick = () => window.open(u, '_blank'); } });
  $$('[data-livanul]').forEach(b => b.onclick = async () => { if (await perguntar('Anular esse livro?', 'Ele sai da estante dela e os pontos dele são tirados.', 'Anular', 'Manter') !== true) return; try { const r = await db.livros.anular(b.dataset.livanul); toast(r.tirou ? `Anulado. -${r.tirou} pontos.` : 'Anulado.'); routes.leiturasAdmin(); } catch (e) { toast(traduzErro(e), true); } });
};

// MURAL DO TIME (Igor, 21/12): post de treino com foto opcional, 👏 💪 🔥, comentário curto. +10 por postar, 1x por dia.
const EMO = ['👏', '💪', '🔥'];
let muralEnviando = null; // 26/12 (Bia): 4G travado + Cancelar + postar de novo = 2 posts iguais. Enquanto um post tá indo, não sai outro
const muralUrls = {}; // endereço da foto guardado enquanto vale (antes cada abertura/comentário baixava todas as fotos de novo)
const ptsMuralHoje = () => db.LS.get('muralPtsHoje', '') === diaLocal();
function postarNoMural(depois) {
  if (muralEnviando) return toast(t('Seu post ainda tá indo (internet lenta). Espera um pouquinho antes de postar de novo.'), true);
  const R = rascunho('mural'); let foto = null;
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>📣 ${t('Postar no mural')}</h2>
    <textarea id="muT" class="input" rows="3" maxlength="300" placeholder="${t('Conta pro time: o que você treinou hoje?')}"></textarea>
    <p class="small muted">${t('Foto (opcional)')}</p>${fotoPicker('muF')}
    <button class="btn" id="muOk">${t('Postar')}</button><button class="btn ghost sm" id="muX">${t('Cancelar')}</button></div></div>`);
  const guarda = () => R.salva({ txt: $('#muT')?.value || '', foto });
  R.ler().then(r => { if (!r || !$('#muT')) return; if (!$('#muT').value) $('#muT').value = r.txt || ''; if (r.foto && !foto) { foto = r.foto; ligaFoto('muF', b => { foto = b; guarda(); }, foto); } });
  $('#muT').oninput = guarda;
  ligaFoto('muF', b => { foto = b; guarda(); }); $('#muX').onclick = closeOverlay;
  $('#muOk').onclick = async () => {
    if (fotoOcupada) return toast(t('Espera a foto terminar de carregar.'), true);
    if (muralEnviando) return;
    const txt = $('#muT').value.trim(); if (!txt && !foto) return toast(t('Escreve alguma coisa ou põe uma foto.'), true);
    $('#muOk').disabled = true; $('#muOk').textContent = t('Postando…');
    const lento = setTimeout(() => { if ($('#muOk')) $('#muX').textContent = t('Fechar (o post continua indo)'); toast(t('A internet tá lenta: o post continua indo. Se fechar, ele chega mesmo assim; confere o mural antes de postar de novo.'), false, { fixo: true }); }, 15000);
    muralEnviando = (async () => { const path = foto ? await db.mural.foto(foto) : null; return db.mural.postar(txt, path); })();
    try { const r = await muralEnviando; clearTimeout(lento); muralEnviando = null; R.apaga(); if ($('#muT')) closeOverlay(); fecharToast(true);
      if (r.pontos) S.perfil.pontos = (S.perfil.pontos || 0) + r.pontos; db.LS.set('muralPtsHoje', diaLocal());
      toast(r.pontos ? t('Postado! +{n} pontos 🔥', { n: r.pontos }) : t('Postado! 🔥 (o +10 de hoje você já ganhou)')); depois?.(); }
    catch (e) { clearTimeout(lento); muralEnviando = null; fecharToast(true); if ($('#muOk')) { $('#muOk').disabled = false; $('#muOk').textContent = t('Postar'); $('#muX').textContent = t('Cancelar'); }
      toast(/limite/.test(e?.message) ? t('Você já postou bastante hoje. Volta amanhã! 😉') : erroTime(e, t('Não consegui postar agora. Tenta de novo em um minutinho.')) + ' ' + t('O que você escreveu fica guardado.'), true); }
  };
}
routes.mural = async (arg) => {
  const ant = rotaAnterior === 'mural' ? routes.mural._de : rotaAnterior, de = ['home', 'admin'].includes(ant) ? ant : 'comunidade'; routes.mural._de = de; // 24/12: quem entra pelo Início volta pro Início; 26/12: o Igor volta pro Painel
  const topo = `<div class="topbar"><button class="back" data-go="${de}">‹ ${de === 'home' ? t('Início') : de === 'admin' ? 'Painel' : t('O time')}</button><h2>📣 ${t('Mural do time')}</h2></div>`, aba = de === 'admin' ? 'admin' : 'home';
  render(`<div class="view fx">${topo}<div class="card"><p class="muted">${t('Carregando…')}</p></div></div>`, aba);
  let d = null; try { d = await db.mural.lista(); } catch { /* sem sinal */ }
  if (rotaAtual !== 'mural') return;
  let off = null;
  if (d && !d.erro) { db.LS.set('muralVisto', new Date().toISOString()); try { db.LS.set('muralCache', { em: new Date().toISOString(), d: { ...d, posts: (d.posts || []).slice(0, 20) } }); } catch {} }
  else { const c = db.LS.get('muralCache', null); if (c?.d) { d = c.d; off = c.em; } } // 26/12 (Bia): sem sinal mostra o último mural visto (antes a tela ficava vazia)
  if (d?.erro || !d) { render(`<div class="view fx">${topo}<div class="card"><p class="muted">${t('Sem internet agora. Tenta de novo em um minutinho.')}</p><button class="btn ghost sm mt" id="muTn">↻ ${t('Tentar de novo')}</button></div></div>`, aba); if ($('#muTn')) $('#muTn').onclick = () => routes.mural(); return; }
  const adm = !!d.admin, posts = d.posts || [];
  const precisa = [...new Set(posts.map(p => p.foto).filter(f => f && !(muralUrls[f]?.ate > Date.now())))];
  const pedido = off || !precisa.length ? Promise.resolve({}) : db.mural.urls(precisa).then(u => { Object.entries(u || {}).forEach(([k, v]) => { muralUrls[k] = { u: v, ate: Date.now() + 50 * 60000 }; }); return u; }).catch(() => ({}));
  await rapido(pedido, {}, 6000);
  if (rotaAtual !== 'mural') return;
  const url = f => muralUrls[f]?.ate > Date.now() ? muralUrls[f].u : null;
  const card = p => `<div class="card" data-post="${esc(p.id)}" style="${p.fixado ? 'border:1px solid var(--accent)' : p.denunciado ? 'border:1px dashed #e5484d' : ''}">
    <div class="row between" style="gap:8px"><span><b>${esc(p.autor)}</b>${p.do_igor ? ' <span class="pill on" style="padding:1px 8px;font-size:.7rem">Coach</span>' : ''}<span class="muted small" style="display:block">${p.fixado ? '📌 ' + t('Fixado') + ' · ' : ''}${haTempo(p.criado_em)}${p.denunciado ? ' · ⚠️ ' + t('denunciado') : ''}</span></span>${off ? '' : `<button class="pill mpill" data-pmenu="${esc(p.id)}" aria-label="${t('Opções')}">⋯</button>`}</div>
    ${p.texto ? `<p style="margin-top:6px;white-space:pre-wrap">${esc(p.texto)}</p>` : ''}
    ${p.foto ? (url(p.foto) ? `<img src="${esc(url(p.foto))}" alt="" loading="lazy" style="width:100%;border-radius:12px;margin-top:8px;max-height:420px;object-fit:cover">` : `<p class="muted small mt" data-fotoesp="${esc(p.foto)}">📷 ${off || navigator.onLine === false ? t('A foto aparece quando o sinal voltar') : t('Carregando a foto… (internet lenta)')}</p>`) : ''}
    ${off ? '' : `<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${EMO.map(e => `<button class="pill mpill ${p.minhas.includes(e) ? 'on' : ''}" data-reage="${esc(p.id)}" data-e="${e}">${e} <b>${p.reacoes[e] || ''}</b></button>`).join('')}<button class="pill mpill" data-pcom="${esc(p.id)}" style="margin-left:auto">💬 ${p.n_coment || ''}</button></div>`}
    <div data-cbox="${esc(p.id)}" style="display:none;margin-top:8px">${p.comentarios.map(c => `<div class="row" style="gap:6px;margin:4px 0;align-items:center"><p class="small" style="flex:1;min-width:0"><b>${esc(c.autor)}</b> ${esc(c.texto)}</p>${c.meu || adm ? `<button class="pill mpill" data-capaga="${esc(c.id)}" data-cp="${esc(p.id)}" aria-label="${t('Apagar comentário')}">🗑</button>` : ''}</div>`).join('')}
      <div class="row" style="gap:6px;margin-top:6px"><input class="input" data-cinp="${esc(p.id)}" maxlength="150" placeholder="${t('Manda um incentivo…')}" style="flex:1"><button class="btn sm" data-cenv="${esc(p.id)}" style="width:auto">${t('Enviar')}</button></div></div></div>`;
  const rp = await rascunho('mural').ler();
  render(`<div class="view fx">${topo}
    ${off ? `<div class="card"><p class="muted">${t('Sem internet agora: esse é o mural de {h}. Pra postar, reagir ou comentar, precisa de internet.', { h: new Date(off).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) })}</p><button class="btn ghost sm mt" id="muTn">↻ ${t('Tentar de novo')}</button></div>`
      : `<button class="btn" id="muPost">📣 ${temRasc(rp) ? t('Continuar o post que você começou') : t('Postar no mural')}</button><p class="muted small center">${ptsMuralHoje() ? t('Seu +10 de hoje já entrou ✓ Pode postar mais, só não soma de novo.') : t('Postou hoje? +10 pontos (1 vez por dia). Só o time vê.')}</p>`}
    ${posts.length ? posts.map(card).join('') : `<div class="card"><b>${t('O mural tá esperando o primeiro post 🔥')}</b><p class="muted">${t('Conta como foi seu treino e puxa o time junto.')}</p></div>`}</div>`, aba);
  if ($('#muTn')) $('#muTn').onclick = () => routes.mural();
  if (off) { const volta = () => { window.removeEventListener('online', volta); if (rotaAtual === 'mural') routes.mural(); }; window.addEventListener('online', volta); return; }
  pedido.then(() => $$('[data-fotoesp]').forEach(el => { const u = url(el.dataset.fotoesp); if (u && rotaAtual === 'mural') el.outerHTML = `<img src="${esc(u)}" alt="" loading="lazy" style="width:100%;border-radius:12px;margin-top:8px;max-height:420px;object-fit:cover">`; })); // 4G lento: a foto entra quando o endereço chegar
  const reabre = () => { const y = window.scrollY; routes.mural().then(() => window.scrollTo(0, y)); };
  $('#muPost').onclick = () => postarNoMural(reabre);
  if (arg === 'postar') postarNoMural(reabre);
  $$('[data-reage]').forEach(b => b.onclick = async () => { const on = b.classList.toggle('on'), n = b.querySelector('b'), v = Math.max(0, (+n.textContent || 0) + (on ? 1 : -1)); n.textContent = v || ''; try { await db.mural.reagir(b.dataset.reage, b.dataset.e); } catch (e) { b.classList.toggle('on'); n.textContent = (+n.textContent || 0) + (on ? -1 : 1) || ''; toast(erroTime(e), true); if (/nao_achei/.test(e?.message)) reabre(); } });
  $$('[data-pcom]').forEach(b => b.onclick = () => { const bx = $(`[data-cbox="${b.dataset.pcom}"]`); bx.style.display = bx.style.display === 'none' ? 'block' : 'none'; if (bx.style.display === 'block') bx.querySelector('input')?.focus(); });
  $$('[data-cenv]').forEach(b => b.onclick = async () => { const i = $(`[data-cinp="${b.dataset.cenv}"]`), txt = i.value.trim(); if (!txt) return; b.disabled = true; try { await db.mural.comentar(b.dataset.cenv, txt); reabre(); setTimeout(() => { const bx = $(`[data-cbox="${b.dataset.cenv}"]`); if (bx) bx.style.display = 'block'; }, 400); } catch (e) { b.disabled = false; toast(erroTime(e, t('Não consegui mandar agora. Tenta de novo em um minutinho.')), true); if (/nao_achei/.test(e?.message)) reabre(); } });
  $$('[data-capaga]').forEach(b => b.onclick = async () => { if (await perguntar(t('Apagar esse comentário?'), t('Ele sai do mural pra todo mundo.'), t('Manter'), t('Apagar')) !== false) return; try { await db.mural.apagar(b.dataset.cp, b.dataset.capaga); reabre(); } catch (e) { toast(erroTime(e), true); } });
  $$('[data-pmenu]').forEach(b => b.onclick = () => {
    const p = posts.find(x => x.id === b.dataset.pmenu), ops = [];
    if (p.meu || adm) ops.push(['apagar', '🗑 ' + t('Apagar post')]);
    if (!p.meu && !p.do_igor && !adm) ops.push(['denunciar', '⚠️ ' + t('Denunciar')]); // 26/12 (Márcia): post do Igor não some com um toque
    if (adm) ops.push(p.fixado ? ['desafixar', '📌 Desafixar'] : ['fixar', '📌 Fixar no topo']);
    if (adm && p.denunciado) ops.push(['liberar', '✓ Liberar (não tem problema)']);
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:8px">${ops.length ? ops.map(([k, l]) => `<button class="btn ghost" data-op="${k}">${l}</button>`).join('') : `<p class="muted">${t('Nada pra fazer nesse post.')}</p>`}<button class="btn ghost sm" id="opX">${t('Cancelar')}</button></div></div>`);
    $('#opX').onclick = closeOverlay;
    $$('[data-op]').forEach(o => o.onclick = async () => { const k = o.dataset.op; closeOverlay();
      if (k === 'apagar' && await perguntar(t('Apagar esse post?'), t('Ele sai do mural pra todo mundo, com as reações e os comentários. Não dá pra desfazer.'), t('Manter'), t('Apagar')) !== false) return;
      if (k === 'denunciar' && await perguntar(t('Denunciar esse post?'), t('Ele some do mural pro time até o Igor olhar. Use se o post for ofensivo ou não for de treino.'), t('Não denunciar'), t('Denunciar')) !== false) return;
      try { if (k === 'apagar') await db.mural.apagar(p.id); else if (k === 'denunciar') { await db.mural.denunciar(p.id); toast(t('Obrigado. O post saiu do mural até o Igor olhar.')); } else await db.mural.moderar(p.id, k); reabre(); }
      catch (e) { toast(erroTime(e), true); if (/nao_achei/.test(e?.message)) reabre(); } });
  });
};

// PERFIL ----------------------------------------------------------------------------
const chipOff = () => { try { return localStorage.getItem('chip_on') !== '1'; } catch { return true; } }; // vem desligado: o áudio do chip pausava a música da aluna no Android
// tema é do aparelho (não da conta): fica no localStorage puro, igual ao idioma
const temaAtual = () => { try { return JSON.parse(localStorage.getItem('tema')) || 'escuro'; } catch { return 'escuro'; } };
routes.perfil = async () => {
  const [p0, ss] = await Promise.all([rapido(db.perfil(), null, 3000), rapido(db.minhasSessoes(S.perfil.id, 30), db.LS.get('sessoes', []), 3000)]);
  const p = p0 || S.perfil; S.perfil = p; const sessoes = ss || [];
  if (rotaAtual !== 'perfil') return;
  const resp = sessoes.filter(s => s.resposta_igor).sort((a, b) => String(b.respondida_em || b.finalizada_em).localeCompare(String(a.respondida_em || a.finalizada_em)));
  const lidasAntes = db.LS.get('respLidas', []), novas = resp.filter(r => !respLida(r, lidasAntes)).length;
  const podeResp = !!db.podeResponderIgor?.(); // sem a migração 020 fica o caminho antigo: recado ou WhatsApp. Sem sinal o campo fica (o rascunho é guardado)
  const rascR = db.LS.get('rascResp', {}), editaR = S.editaResp; S.editaResp = null;
  if (resp.length) db.LS.set('respLidas', [...new Set([...db.LS.get('respLidas', []), ...resp.map(chaveResp)])].slice(-80)); // viu aqui = lida
  render(`<div class="view fx"><div class="topbar"><h2>${t('Perfil')}</h2>${p.role === 'admin' ? `<button class="pill on" data-go="admin">${t('Painel do Igor')}</button>` : ''}</div>
  <div class="card row" style="gap:12px"><div style="width:52px;height:52px;border-radius:50%;background:var(--accent);display:grid;place-items:center;font-family:var(--display);font-size:1.375rem;font-weight:800;color:var(--accent-ink)">${esc((p.nome || '?')[0].toUpperCase())}</div><div><b style="font-size:1.0625rem">${esc(p.nome)}</b>${db.LS.get('selo8', null) === p.id || sessoes.some(x => J.contaSelo(diaLocal(x.finalizada_em), x.duracao_s, ptsTreino(x.exercicios_feitos, x.exercicios_total, x.duracao_s))) ? ' ' + J.pillSelo() : ''}${p.plano === 'personalizado' ? ` <span class="pill" style="vertical-align:middle">${t('Personalizado')}</span>` : ''}<p class="muted">${t('No time desde {data}', { data: dataLocal(p.created_at, { month: 'short', year: 'numeric' }) })} · ${t('{n} pts', { n: num(p.pontos) })}</p></div></div>
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">${t('Minha ficha (saúde e objetivo)')}</b><button class="btn ghost sm" id="ed">${t('editar')}</button></div><p class="muted">${esc([rotuloAnam('objetivo', p.objetivo), p.dias_semana ? t('{n}x/semana', { n: p.dias_semana }) : null, p.tempo_treino_min ? t('{n} min', { n: p.tempo_treino_min }) : null, rotuloAnam('local_treino', p.local_treino), (p.foco || []).length ? t('foco: {x}', { x: p.foco.map(f => rotuloAnam('foco', f)).join(', ') }) : null, p.limitacoes ? t('atenção: {x}', { x: tc(p.limitacoes.replace(/^\s*aten[cç][aã]o\s*:?\s*/i, '')) }) : null].filter(Boolean).join(' · ') || t('preencha pro Igor montar seu treino'))}</p>${(() => { const m = tmb(p); return m ? `<p class="muted mt">${t('Num dia sem treino, seu corpo gasta umas <b style="color:var(--fg)">{g} calorias</b>. No dia de treino, um pouco mais. É uma estimativa e atualiza quando você registra o peso.', { g: num(m.gasto) })}</p>` : ''; })()}</div>
  <div class="card" id="perfil-respostas"><div class="row between"><b style="font-size:0.9375rem">${t('Respostas do Igor')}</b>${novas ? `<span class="pill on">${tp(novas, '{n} nova', '{n} novas')}</span>` : ''}</div>${resp.length ? resp.slice(0, 3).map(s => `<div class="mt"><p class="muted small">${t('Seu {x}', { x: esc(s.titulo ? nomeCurto(s.titulo) : t('treino')) })} · ${fmtData(s.finalizada_em)}${soDela(s.comentario) ? ': "' + esc(soDela(s.comentario)) + '"' : ''}</p><p style="margin-top:2px;white-space:pre-line">↳ "${esc(conversa(tlivre(s.resposta_igor)))}"</p>${s.resposta_aluna && editaR !== s.id && !igorDepoisDela(s) ? `<p class="small resp-aluna">${t('Você:')} "${esc(s.resposta_aluna)}"${podeResp && s.resposta_aluna_em && Date.now() - new Date(s.resposta_aluna_em) < 15 * 60000 ? ` <button class="back small" data-redit="${esc(s.id)}" style="min-height:44px;padding:0 6px">✎ ${t('editar')}</button>` : ''}</p>` : podeResp ? `<div class="resp-in"><textarea class="input" data-rin="${esc(s.id)}" maxlength="1000" rows="3" placeholder="${t('Escreve sua resposta pro Igor…')}" aria-label="${t('Responder o Igor…')}">${esc(rascR[s.id] ?? (editaR === s.id ? s.resposta_aluna : '') ?? '')}</textarea><button class="btn sm" data-rsend="${esc(s.id)}">${t('Enviar pro Igor')}</button>${pedeVideo(ultimaFala(s.resposta_igor)) && C.WHATSAPP_IGOR ? `<a class="btn ghost sm" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}?text=${encodeURIComponent(t('Oi Igor! Segue o vídeo do {x} que você pediu.', { x: nomeTreino(s.titulo || '') }))}" target="_blank" rel="noopener">📎 ${t('Mandar vídeo/foto no WhatsApp')}</a>` : ''}</div>` : ''}</div>`).join('') + (podeResp ? '' : `<p class="muted small mt">${t('Quer responder? Escreve no recado do próximo treino ou')} <a href="https://wa.me/${esc(C.WHATSAPP_IGOR)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;min-height:44px;padding:0 6px;margin:-12px -2px">${t('chama no WhatsApp')}</a>.</p>`) : `<p class="muted">${t('Quando você mandar feedback no fim do treino, ele responde aqui.')}</p>`}</div>
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">${t('Indique uma amiga')}</b><b style="color:var(--accent-t)">${t('+{n} pts', { n: 300 })}</b></div><p class="muted">${t('Seu código:')} <b style="color:var(--fg)">${esc(p.cod_indicacao || '')}</b>. ${t('Manda seu link pra ela: ela se cadastra com o seu código e, quando virar aluna do time, os +300 entram pra você sozinhos.')}</p>${amigaBtn(p, true)}</div>
  <a class="btn ghost sm" style="width:100%" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}" target="_blank" rel="noopener">${t('Chamar o Igor')}</a>
  <div class="card" id="rlg"><b style="font-size:0.9375rem">⌚ ${t('Relógio')}</b><p class="muted">…</p></div>
  <details class="cfg" id="cfg" ${S.cfgAberto ? 'open' : ''}><summary class="card row between"><b style="font-size:0.9375rem">⚙️ ${t('Configurações')}</b><span class="muted small">${t('letra, tema, idioma, senha')} ▾</span></summary><div class="cfg-box">
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">${t('Cronômetro na tela de bloqueio')}</b><button class="sw ${chipOff() ? '' : 'on'}" id="chipOn" role="switch" aria-checked="${!chipOff()}" aria-label="${t('Cronômetro na tela de bloqueio')}"></button></div><p class="muted">${/iPhone|iPad|iPod/.test(navigator.userAgent) ? t('Mostra o descanso na tela de bloqueio, como o Spotify. No iPhone o apito só toca com o app aberto: no descanso, deixa a tela acesa.') : t('Mostra o descanso em cima, como o Spotify, e apita quando acaba. Pode pausar a música enquanto o descanso roda.')}</p></div>
  ${'<div class="card" id="stv"><div class="row between"><b style="font-size:0.9375rem">Strava</b></div><p class="muted">…</p></div>'}
  <div class="card"><b style="font-size:0.9375rem">Aa ${t('Tamanho da letra')}</b><div class="row opts3" style="gap:6px;margin-top:8px" role="radiogroup">${[['', 'Normal', 0.9375], ['g', 'Grande', 1.0625], ['gg', 'Maior', 1.1875]].map(([v, n, z]) => `<button class="btn sm ${letraAtual() === v ? '' : 'ghost'}" data-letra="${v}" role="radio" aria-checked="${letraAtual() === v}" style="flex:1;min-width:0;padding:0 6px;white-space:normal;line-height:1.1;font-size:${z}rem">${t(n)}</button>`).join('')}</div><p class="muted small mt">${t('Só nesse celular. Também segue a letra que você escolheu no celular.')}</p></div>
  <div class="card"><b style="font-size:0.9375rem">🎨 ${t('Aparência')}</b><div class="row opts3" style="gap:6px;margin-top:8px" id="tema" role="radiogroup">${[['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Igual ao celular']].map(([k, n]) => `<button class="btn sm ${temaAtual() === k ? '' : 'ghost'}" data-tema="${k}" role="radio" aria-checked="${temaAtual() === k}" style="flex:1;min-width:0;padding:0 6px;white-space:normal;line-height:1.1">${t(n)}</button>`).join('')}</div><p class="muted mt">${t('Escuro é o padrão do time. No claro o fundo fica branco.')}</p></div>
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">🌐 ${t('Idioma')}</b><button class="btn ghost sm" id="idi">${infoIdioma().flag} ${infoIdioma().nome}</button></div><p class="muted">${t('O app aparece nesse idioma. Treinos, dicas e recados do Igor continuam em português.')}</p></div>
  ${NATIVO ? '' : `<div class="card"><div class="row between"><b style="font-size:0.9375rem">${t('Lembretes')}</b>${A.lembreteSuportado() ? `<button class="sw ${A.lembreteLigado() ? 'on' : ''}" id="notif" aria-label="${t('Lembretes')}"></button>` : ''}</div><p class="muted">${A.lembreteSuportado() ? t('Aviso carinhoso se passar 3 dias sem treinar. Funciona com o app instalado na tela inicial.') : (/iPhone|iPad|iPod/.test(navigator.userAgent) ? t('Lembrete de 3 dias sem treinar: no iPhone chega em breve.') : t('Seu navegador não aceita lembrete automático. Abre o app pelo Chrome e instala na tela inicial pra ligar.') + ' ' + t('No descanso, deixa o app aberto: com a tela apagada o celular pode não apitar.'))}</p></div>`}
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">🔥 ${t('Aparecer no time')}</b><button class="sw ${p.comunidade === false ? '' : 'on'}" id="swTime" aria-label="${t('Aparecer no time')}"></button></div><p class="muted">${t('Seu primeiro nome e a inicial aparecem no ranking e em "treinou agora há pouco". Nada de carga ou peso. No Mural do time só aparece o que você mesma postar (texto e foto).')}</p></div>
  <button class="btn ghost sm" id="tour" style="width:100%">🧭 ${t('Ver o passeio pelo app de novo')}</button>
  <div class="card"><div class="row between"><b style="font-size:0.9375rem">${t('Senha')}</b><button class="btn ghost sm" id="pw">${t('trocar')}</button></div><p class="muted">${p.senha_trocada === false ? t('Ainda com a senha provisória do Igor? Troca aqui.') : t('Quer mudar sua senha? Troca aqui quando quiser.')}</p></div>
  <button class="link-fim" id="out" style="margin-top:14px">${t('Sair da minha conta')}</button>${p.role === 'admin' ? '' : `<button class="link-fim" id="delConta" style="margin-top:4px;opacity:.7">${t('Excluir minha conta')}</button>`}</div></details></div>`, 'perfil');
  if ($('#cfg')) $('#cfg').ontoggle = () => { S.cfgAberto = $('#cfg').open; }; // trocar a letra/tema redesenha: Configurações continua aberta
  $$('[data-letra]').forEach(b => b.onclick = () => { aplicaLetra(b.dataset.letra); routes.perfil(); });
  $$('#tema [data-tema]').forEach(b => b.onclick = () => { try { localStorage.setItem('tema', JSON.stringify(b.dataset.tema)); } catch {} window.aplicarTema?.(); $$('#tema [data-tema]').forEach(x => { x.classList.toggle('ghost', x !== b); x.setAttribute('aria-checked', x === b); }); });
  $('#idi').onclick = escolherIdioma; if ($('#stv')) cartaoStrava(); if ($('#rlg')) cartaoRelogio(); if ($('#chipOn')) $('#chipOn').onclick = () => { const b = $('#chipOn'), liga = !b.classList.contains('on'); b.classList.toggle('on', liga); b.setAttribute('aria-checked', liga); try { liga ? localStorage.setItem('chip_on', '1') : localStorage.removeItem('chip_on'); } catch {} };
  // Responder o Igor: vai pela função do banco (só a sessão dela, até 1000 letras) e aparece embaixo da resposta dele
  const enviarResp = async id => {
    const inp = $(`[data-rin="${id}"]`), bt = $(`[data-rsend="${id}"]`), tx = inp?.value.trim(); if (!inp || bt.disabled) return; if (!tx) { toast(t('Escreve sua resposta antes de enviar.'), true); return inp.focus(); }
    bt.disabled = true; bt.textContent = t('Enviando…');
    try { await db.responderIgor(id, tx); const r = db.LS.get('rascResp', {}); delete r[id]; db.LS.set('rascResp', r); toast(t('Enviado pro Igor ✓')); if (rotaAtual === 'perfil') routes.perfil(); }
    catch (e) { bt.disabled = false; bt.textContent = t('Enviar pro Igor'); if (e?.codigo === 'sem_coluna') { toast(t('Por enquanto responde pelo WhatsApp: essa parte ainda tá sendo ligada.'), true); if (rotaAtual === 'perfil') routes.perfil(); } else toast(navigator.onLine === false || erroDeRede(e) ? (db.LS.set('respPend', id), t('Sem internet agora. Sua resposta ficou guardada: envio sozinha quando o sinal voltar.')) : t('Não deu pra enviar agora. Tenta de novo.'), true); }
  };
  $$('[data-rsend]').forEach(b => b.onclick = () => enviarResp(b.dataset.rsend));
  // Rascunho guardado a cada letra (o Android fecha o app quando ela vai pro WhatsApp ou pra câmera); Enter pula linha, só o botão envia
  $$('[data-rin]').forEach(i => i.oninput = () => { const r = db.LS.get('rascResp', {}); if (i.value.trim()) r[i.dataset.rin] = i.value; else delete r[i.dataset.rin]; db.LS.set('rascResp', r); });
  $$('[data-redit]').forEach(b => b.onclick = () => { S.editaResp = b.dataset.redit; routes.perfil(); $(`[data-rin="${b.dataset.redit}"]`)?.focus(); });
  if (S.rolarResp) { S.rolarResp = false; $('#perfil-respostas')?.scrollIntoView({ block: 'start' }); }
  $('#out').onclick = async () => {
    const pend = db.LS.get('fila', []).filter(daFila).length;
    if (pend && navigator.onLine !== false) await sincronizarFila();
    const falta = db.LS.get('fila', []).filter(daFila).length;
    if ((await perguntar(t('Sair do app?'), (falta ? tp(falta, 'Você tem {n} registro que ainda não subiu (falta sinal). Ele fica guardado no celular e sobe quando você entrar de novo.', 'Você tem {n} registros que ainda não subiram (falta sinal). Eles ficam guardados no celular e sobem quando você entrar de novo.') + ' ' : '') + (S.sessao ? t('Seu treino pausado continua guardado neste celular.') + ' ' : '') + t('Pra entrar de novo vai precisar do seu e-mail e da sua senha.'), t('Ficar'), t('Sair'))) !== false) return; // "Ficar" em destaque: quem enxerga mal não sai sem querer
    if (S.sessao) { db.LS.set('sessao@' + S.perfil.id, S.sessao); db.LS.del('sessao'); S.sessao = null; } // treino pausado é só dela: quem entrar depois não vê
    A.limparLembrete(); await db.logout().catch(() => {}); ['chat', 'chatRasc', 'chatOff', 'respPend', 'chatPend', 'chatRest', 'chatEm', 'cargas', 'evolucao', 'sessoes', 'rascResp'].forEach(k => db.LS.del(k)); S.perfil = null; go('entrada'); // outra pessoa no mesmo celular não vê a conversa dela
  };
  if ($('#notif')) $('#notif').onclick = async () => { if (A.lembreteLigado()) { await A.desligarLembrete(); toast(t('Lembretes desligados.')); return routes.perfil(); } const r = await A.ligarLembrete(); toast(msgLembrete(r)); routes.perfil(); };
  $('#tour').onclick = () => { A.refazerPasseio(p); go('home'); setTimeout(() => { if (rotaAtual === 'home' && !$('#overlay')?.innerHTML && !document.querySelector('.tour')) A.passeio(p); }, 700); }; // pediu: mostra (também no demo)
  $('#swTime').onclick = async () => { const b = $('#swTime'), quer = !b.classList.contains('on'); b.classList.toggle('on', quer); try { S.perfil = await db.salvarPerfil({ comunidade: quer }); toast(quer ? t('Você aparece no time ✓') : t('Pronto: você não aparece mais no time.')); } catch { b.classList.toggle('on', !quer); toast(t('Não deu pra salvar agora. Tenta de novo com internet.'), true); } };
  $('#pw').onclick = () => {
    overlay(`<div class="modal" id="m"><form class="box" id="fs" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${t('Trocar senha')}</h2>
      <div class="field"><label class="l" for="n0">${t('Senha de agora')}</label>${campoSenha('n0', p.senha_trocada === false ? t('a provisória que o Igor mandou') : '', 'current-password')}</div>
      <div class="field"><label class="l" for="n1">${t('Nova senha')}</label>${campoSenha('n1', t('6 ou mais'))}</div><div class="field"><label class="l" for="n2">${t('Repete a senha')}</label>${campoSenha('n2', t('repete'))}</div>
      <p class="err" id="e" hidden></p><div class="row" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn ghost sm" id="c" style="flex:1 1 120px;min-width:0">${t('Cancelar')}</button><button class="btn sm" id="s" style="flex:1 1 120px;min-width:0">${t('Salvar')}</button></div></form></div>`);
    $('#c').onclick = closeOverlay;
    $('#fs').onsubmit = async ev => { ev.preventDefault(); const er = !$('#n0').value.trim() ? t('Digita a senha de agora (a que você usa pra entrar).') : !$('#n1').value ? t('Digita a senha nova.') : erroSenha($('#n1').value, $('#n2').value); /* tudo vazio: diz qual campo (05/12) */ if (er) { $('#e').textContent = er; $('#e').hidden = false; return; }
      if (!$('#n0').value.trim()) { $('#e').textContent = t('Digita a senha de agora (a que você usa pra entrar).'); $('#e').hidden = false; return; }
      $('#e').hidden = true; $('#s').disabled = true; try { if (!(await comLimite(db.conferirSenha($('#n0').value), 12000))) { $('#e').textContent = t('A senha de agora não confere. Esqueceu? Sai do app e toca em "Esqueci minha senha".'); $('#e').hidden = false; $('#s').disabled = false; return; } await db.trocarSenha($('#n1').value); await db.salvarPerfil({ senha_trocada: true }).catch(() => {}); closeOverlay(); toast(t('Senha trocada ✓ Na próxima vez, entra com ela.')); } catch (e) { $('#e').textContent = traduzErro(e); $('#e').hidden = false; $('#s').disabled = false; } };
  };
  $('#ed').onclick = () => anamneseForm(p, () => go('perfil'));
  if ($('#delConta')) $('#delConta').onclick = () => {
    overlay(`<div class="modal" id="m"><form class="box" id="fx" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${t('Excluir minha conta')}</h2>
      <p class="muted">${t('Isso apaga de vez seu acesso, seus treinos, cargas, fotos, medidas, pontos e conversas. Não dá pra desfazer.')}</p>
      <p class="muted">${t('Excluir a conta não cancela sua assinatura. Pra parar a cobrança, chama o Igor.')}</p>
      <div class="field"><label class="l" for="x0">${t('Digita sua senha pra confirmar')}</label>${campoSenha('x0', '', 'current-password')}</div>
      <p class="err" id="e" hidden></p><div class="row" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn sm" id="c" style="flex:1 1 120px;min-width:0">${t('Cancelar')}</button><button class="btn ghost sm" id="s" style="flex:1 1 120px;min-width:0">${t('Excluir de vez')}</button></div></form></div>`);
    $('#c').onclick = closeOverlay;
    $('#fx').onsubmit = async ev => { ev.preventDefault(); const sen = $('#x0').value; if (!sen.trim()) { $('#e').textContent = t('Digita a senha de agora (a que você usa pra entrar).'); $('#e').hidden = false; return; }
      if ($('#s').disabled) return; $('#e').hidden = true; $('#s').disabled = true; $('#s').textContent = t('Excluindo…');
      try { await comLimite(db.excluirConta(sen), 20000); }
      catch (e) { $('#s').disabled = false; $('#s').textContent = t('Excluir de vez'); $('#e').textContent = e?.codigo === 'senha' ? t('A senha não confere. Confere e tenta de novo.') : navigator.onLine === false || erroDeRede(e) ? t('Sem internet agora. Tenta de novo com sinal.') : t('Não deu pra excluir agora. Tenta de novo ou chama o Igor.'); $('#e').hidden = false; return; }
      closeOverlay(); S.sessao = null; db.LS.del('sessao'); db.LS.del('sessao@' + p.id); db.LS.del('fila');
      A.limparLembrete(); await db.logout().catch(() => {}); ['chat', 'chatRasc', 'chatPend', 'chatRest', 'chatEm', 'cargas', 'evolucao', 'sessoes', 'rascResp', 'anamnese'].forEach(k => db.LS.del(k)); S.perfil = null; go('entrada'); toast(t('Sua conta foi excluída. Obrigado por ter treinado com a gente 🧡'));
    };
  };
};
// Mesmas regras de senha no 1º acesso, no Perfil e no "esqueci a senha"
function erroSenha(a, b) {
  const w = String(S.perfil?.whatsapp || '').replace(/\D/g, '');
  return a.length < 6 ? T('A senha precisa ter pelo menos 6 letras ou números (você digitou {n}).', { n: a.length }) : a !== a.trim() || !a.trim() ? t('A senha não pode começar nem terminar com espaço.') : a !== b ? t('As duas senhas não estão iguais.') : w.length >= 8 && a.replace(/\D/g, '').endsWith(w.slice(-8)) && a.replace(/\D/g, '').length >= 8 ? t('Escolhe uma diferente do seu WhatsApp.') : '';
}
// Taxa metabólica basal (Mifflin-St Jeor) e gasto diário estimado
export function tmb(p) {
  if (!p.peso_kg || !p.altura_m || !p.nascimento || p.altura_m < 1.2 || p.altura_m > 2.2 || p.peso_kg < 30 || p.peso_kg > 250) return null;
  const idade = Math.floor((Date.now() - new Date(p.nascimento)) / 31557600000); if (!(idade >= 14 && idade <= 90)) return null;
  const base = 10 * p.peso_kg + 6.25 * (p.altura_m * 100) - 5 * idade + (p.sexo === 'M' ? 5 : -161);
  const fator = { sedentaria: 1.2, leve: 1.375, moderada: 1.55, alta: 1.725 }[p.atividade || 'leve'];
  return { tmb: Math.round(base), gasto: Math.round(base * fator), idade };
}
// ANAMNESE: uma pergunta por tela ------------------------------------------------
const PARTES = ['Glúteo', 'Pernas', 'Abdômen', 'Costas', 'Braços', 'Peito', 'Ombro'];
// Anamnese enxuta (27/10): base do app + o que funcionava na do Mfit (cardio, horário, tipo de academia) + sexo,
// triagem de segurança (PAR-Q) dentro de "saúde", equipamento de casa, exercício que evita e ciclo. `se` = só aparece quando faz sentido.
const ehF = r => r.sexo !== 'M';
const Q = [
  { k: 'objetivo', t: 'Qual seu objetivo principal?', tipo: 'um', op: ['Emagrecer', 'Ganhar massa', 'Os dois', 'Correr melhor', 'Saúde e disposição'], req: true },
  { k: 'sexo', t: 'Você é:', sub: 'Entra na conta de quanto você gasta em cada treino.', tipo: 'um', op: [['Mulher', 'F'], ['Homem', 'M']], req: true },
  { k: 'dias_semana', t: 'Quantos dias por semana você consegue treinar de verdade?', tipo: 'um', op: [2, 3, 4, 5, 6], req: true, num: true },
  { k: 'tempo_treino_min', t: 'Quanto tempo você tem por treino?', tipo: 'um', op: [['até 30 min', 30], ['40 min', 40], ['50 a 60 min', 60]], req: true, num: true },
  { k: 'horario', t: 'Que horas você costuma treinar?', tipo: 'um', op: [['De manhã cedo (antes das 9h)', 'cedo'], ['Manhã', 'manha'], ['Hora do almoço', 'almoco'], ['Tarde', 'tarde'], ['Noite', 'noite'], ['Varia muito', 'varia']] },
  { k: 'local_treino', t: 'Onde vai treinar?', tipo: 'um', op: [['Academia', 'academia'], ['Casa', 'casa'], ['Os dois', 'ambos']], req: true },
  { k: 'academia_tipo', t: 'Como é a sua academia?', sub: 'Muda as máquinas que o Igor pode usar no seu treino.', tipo: 'um', op: [['Grande, de rede (Smart Fit, Bluefit...)', 'rede'], ['De bairro, menor', 'bairro'], ['Do prédio ou condomínio', 'condominio']], se: r => r.local_treino !== 'casa' },
  { k: 'equipamento', t: 'O que você tem pra treinar em casa?', sub: 'Pode marcar mais de uma.', tipo: 'multi', op: ['Halteres', 'Elástico ou superband', 'Caneleira', 'Kettlebell', 'Nada, só o corpo'], excl: 'Nada, só o corpo', se: r => r.local_treino === 'casa' || r.local_treino === 'ambos', req: true },
  { k: 'experiencia', t: 'Há quanto tempo treina musculação?', tipo: 'um', op: ['Nunca treinei', 'Menos de 6 meses', '6 meses a 2 anos', 'Mais de 2 anos'], req: true },
  { k: 'foco', t: 'Que partes do corpo você quer focar mais?', sub: 'Pode marcar mais de uma.', tipo: 'multi', op: PARTES, req: true },
  { k: 'cardio', t: 'Topa fazer um cardio rápido no fim do treino?', tipo: 'um', op: [['Topo, sempre', 'sim'], ['Às vezes', 'as_vezes'], ['Prefiro não', 'nao']] },
  { k: 'limitacoes', t: 'Sente dor, tem lesão ou alguma limitação?', sub: 'Se não tiver, pode pular.', tipo: 'texto', ph: 'ex. lombar, joelho direito, ombro...' },
  { k: 'evita', t: 'Tem algum exercício que você não gosta ou não consegue fazer?', sub: 'Se não tiver, pode pular.', tipo: 'texto', ph: 'ex. agachamento livre, burpee, corrida...' },
  { k: 'saude', t: 'Alguma dessas se aplica a você?', sub: 'Pode marcar mais de uma. Se nenhuma, marca "Nenhuma".', tipo: 'multi', op: ['Nenhuma', 'Dor no peito quando faço esforço', 'Tontura forte ou já desmaiei', 'Médico disse pra só treinar com acompanhamento', 'Pressão alta', 'Diabetes', 'Problema cardíaco', 'Asma', 'Cirurgia (estética ou de saúde) no último ano', 'Tomo medicação contínua'], req: true, excl: 'Nenhuma' },
  { k: 'gestacao', t: 'Está grávida ou teve filho nos últimos 12 meses?', tipo: 'um', op: [['Não', 'nao'], ['Grávida', 'gravida'], ['Pós-parto', 'pos_parto']], req: true, se: ehF },
  { k: 'ciclo', t: 'E o seu ciclo menstrual?', sub: 'Ajuda o Igor a adaptar o treino nas semanas mais difíceis.', tipo: 'um', op: [['Regular', 'regular'], ['Irregular', 'irregular'], ['Tomo anticoncepcional', 'anticoncepcional'], ['Não menstruo (DIU, contínuo, menopausa...)', 'nao'], ['Prefiro não dizer', 'nd']], se: r => ehF(r) && r.gestacao !== 'gravida' },
  { k: 'sono_estresse', t: 'Como anda seu sono e seu estresse?', sub: 'Juntando os dois: escolhe o que mais parece com você.', tipo: 'um', op: [['😩 1 · durmo mal e vivo estressada', 1], ['😕 2 · durmo mal ou ando bem estressada', 2], ['😐 3 · mais ou menos', 3], ['🙂 4 · durmo bem, um pouco de estresse', 4], ['😄 5 · durmo bem e tô tranquila', 5]], num: true },
  { k: 'atividade', t: 'Fora do treino, como é seu dia a dia?', sub: 'Pra calcular quanto você gasta por dia.', tipo: 'um', op: [['Sentada a maior parte (escritório, estudo)', 'sedentaria'], ['Anda bastante, fica em pé', 'leve'], ['Trabalho ativo, carrego peso', 'moderada'], ['Muito ativo o dia inteiro', 'alta']], req: true },
  { k: 'nascimento', t: 'Sua data de nascimento', sub: 'Com a idade eu calculo quantas calorias seu corpo gasta por dia.', tipo: 'data', req: true },
  { k: 'medidas', t: 'Seu peso e altura', sub: 'Com isso o app calcula o gasto de cada treino.', tipo: 'medidas', req: true },
  { k: 'nutri', t: 'Faz acompanhamento com nutricionista?', tipo: 'um', op: ['Sim', 'Não', 'Quero fazer'] },
  { k: 'desistiu', t: 'O que já te fez desistir de treinar antes?', sub: 'Pra o Igor te ajudar a não repetir.', tipo: 'um', op: ['Falta de tempo', 'Falta de resultado', 'Dor ou lesão', 'Sem companhia ou motivação', 'Nunca desisti'] }
];
const CAMPOS_ANAM = ['objetivo', 'sexo', 'dias_semana', 'tempo_treino_min', 'horario', 'local_treino', 'academia_tipo', 'equipamento', 'experiencia', 'foco', 'cardio', 'limitacoes', 'evita', 'saude', 'gestacao', 'ciclo', 'sono_estresse', 'atividade', 'nascimento', 'nutri', 'peso_kg', 'altura_m', 'desistiu'];
// Rótulo de uma resposta salva (o valor no banco fica em português; aqui só o que aparece na tela)
function rotuloAnam(k, v) {
  if (v == null || v === '') return null;
  const q = Q.find(x => x.k === k), o = (q?.op || []).find(o => String(Array.isArray(o) ? o[1] : o) === String(v));
  return o ? t(Array.isArray(o) ? o[0] : o) : v;
}
// Rascunho fica no celular a cada resposta; voltar do celular = pergunta anterior; sem pular sozinho;
// no fim, uma tela pra conferir tudo antes de enviar.
const cuidadoSaude = r => (r.saude || []).some(x => /Pressão|cardíaco|Diabetes|Cirurgia|peito|desmaiei|acompanhamento/.test(x)) || (r.gestacao && r.gestacao !== 'nao');
// Logo depois da 1ª anamnese: as 3 fotos do início (viram a "foto zero" da evolução e a base da avaliação postural do Igor)
async function fotosDoInicio() {
  if (document.querySelector('#overlay .modal')) return setTimeout(fotosDoInicio, 1500);
  A.fecharPasseio(); // um de cada vez: primeiro as fotos, o passeio vem depois
  const o = await escolher(t('Agora, suas fotos do início 📸'), t('Três fotos rápidas: frente, lado e costas. Elas mostram sua evolução lá na frente e ajudam o Igor a ver sua postura. Só você e o Igor veem.'), [t('Tirar agora'), t('Depois')]);
  S.fotosPend = false;
  if (o === 0) { S.abrirRegistro = true; go('evolucao'); }
  else if (rotaAtual === 'home' && S.perfil && A.passeioPendente(S.perfil)) setTimeout(() => { if (rotaAtual === 'home' && !$('#overlay')?.innerHTML && !document.querySelector('.tour')) A.passeio(S.perfil); }, 400);
}
function anamneseForm(p, done, titulo = 'Me conta de você') {
  const primeira = !p.anamnese_em; // lido antes de salvar (o perfil é atualizado no lugar)
  const rasc = db.LS.get('anamnese');
  const r = rasc?.r || Object.fromEntries(CAMPOS_ANAM.map(k => [k, ['foco', 'saude', 'equipamento'].includes(k) ? (p[k] || []) : (p[k] ?? null)]));
  // -1 = boas-vindas (1ª vez); já respondeu antes = abre na revisão, ela toca só no que quer mudar
  let i = rasc ? rasc.i : (p.objetivo ? Q.length : -1), revisando = false;
  const val = o => Array.isArray(o) ? o[1] : o, lab = o => t(Array.isArray(o) ? o[0] : o);
  // O que ela digitou (dor, data, peso/altura) fica guardado também no Voltar e no Depois, não só no Próxima
  let lerAtual = () => {};
  const guarda = () => { try { lerAtual(); } catch {} db.LS.set('anamnese', { r, i: Math.max(0, i) }); };
  const fechar = () => { guarda(); voltarOverlay = null; closeOverlay(); };
  let naRevisao = false;
  // Pergunta que não se aplica (ex. tipo de academia pra quem só treina em casa) é pulada na ida, na volta e na revisão
  const ativa = q => !q.se || q.se(r);
  const prox = j => { while (j < Q.length && !ativa(Q[j])) j++; return j; };
  const ant = j => { while (j >= 0 && !ativa(Q[j])) j--; return j; };
  const ativas = () => Q.filter(ativa);
  voltarOverlay = () => { if (naRevisao) return fechar(); if (revisando || i === Q.length) { i = Q.length; return revisao(); } const a = ant(i - 1); if (a >= 0) { guarda(); i = a; guarda(); tela(); } else fechar(); };
  const caixa = (miolo, rodape) => overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:14px;margin-top:20px;min-height:70vh;overflow:visible">${miolo}<div class="row rodape">${rodape}</div></div></div>`);
  const falta = q => ativa(q) && q.req && !(q.tipo === 'medidas' ? (r.peso_kg && r.altura_m) : q.tipo === 'multi' ? (r[q.k] || []).length : r[q.k] != null && r[q.k] !== '');
  const resposta = q => {
    if (q.tipo === 'medidas') return [r.peso_kg ? virgula(r.peso_kg) + ' kg' : '', r.altura_m ? virgula(r.altura_m) + ' m' : ''].filter(Boolean).join(' · ');
    const v = r[q.k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
    if (q.tipo === 'data') return dataLocal(v + 'T12:00', { day: '2-digit', month: 'short', year: 'numeric' });
    const nome = x => { const o = (q.op || []).find(o => String(val(o)) === String(x)); return o ? lab(o) : x; }; // texto livre fica como ela escreveu
    return Array.isArray(v) ? v.map(nome).join(', ') : nome(v);
  };
  function boasVindas() {
    caixa(`<h3>${esc(t(titulo))}</h3><div style="flex:1;display:flex;flex-direction:column;gap:12px;justify-content:center"><h2 style="font-size:1.75rem">${t('Antes do primeiro treino')}</h2><p style="font-size:1.0625rem;line-height:1.45">${t('São {n} perguntas rápidas (uns 3 minutos). Com elas o Igor monta o <b>seu</b> treino.', { n: ativas().length })}</p><p class="muted">${t('Dá pra parar e continuar depois: o que você responder fica salvo.')}</p></div>`,
      `<button class="btn ghost sm" id="cancel" style="flex:1">${t('Depois')}</button><button class="btn sm" id="next" style="flex:2">${t('Começar')}</button>`);
    $('#cancel').onclick = fechar; $('#next').onclick = () => { i = prox(0); guarda(); tela(); };
  }
  function revisao() {
    revisando = true; naRevisao = true;
    caixa(`<div class="row between"><h3>${esc(t(titulo))}</h3>${(() => { const nf = Q.filter(falta).length; return nf ? `<span class="small" style="color:var(--accent-t);font-weight:700">${tp(nf, '{n} pra responder', '{n} pra responder')}</span>` : ''; })()}</div><h2 style="font-size:1.5rem">${t('Tá tudo certo?')}</h2><p class="muted">${primeira && p.objetivo ? t('O Igor já preencheu com o que você respondeu antes. Confere, completa o que estiver faltando e envia.') : t('Toca numa resposta pra mudar.')}</p>
      <div style="flex:1">${Q.map((q, j) => !ativa(q) ? '' : `<button class="linha" data-j="${j}" style="flex-direction:column;align-items:flex-start;gap:2px"><span class="muted small" style="text-align:left">${esc(t(q.t))}</span>${falta(q) ? `<b style="text-align:left;color:var(--accent-t)">${t('falta responder')} ›</b>` : (resposta(q) ? `<b style="text-align:left;font-weight:600">${esc(resposta(q))}</b>` : `<span class="muted" style="text-align:left">${t('opcional · toca pra responder')}</span>`)}</button>`).join('')}</div>
      <p class="err" id="e" hidden></p>`,
      `<button class="btn ghost sm" id="cancel" style="flex:1">${t('Fechar')}</button><button class="btn sm" id="next" style="flex:2">${t('Enviar pro Igor')}</button>`);
    $('#cancel').onclick = fechar;
    $$('[data-j]').forEach(b => b.onclick = () => { i = +b.dataset.j; tela(); });
    $('#next').onclick = salvar;
  }
  function tela() {
    naRevisao = false;
    if (i < 0) return boasVindas();
    i = prox(i);
    if (i >= Q.length) return revisao();
    const q = Q[i]; const sel = r[q.k];
    let corpo = '';
    const marcado = o => q.tipo === 'multi' ? (sel || []).includes(val(o)) : String(sel) === String(val(o));
    if (q.tipo === 'um' || q.tipo === 'multi') corpo = `<div id="ops" class="opcoes ${q.tipo === 'multi' ? 'multi' : ''}">${q.op.map(o => `<button type="button" class="opc ${marcado(o) ? 'on' : ''}" data-v="${esc(val(o))}">${esc(lab(o))}</button>`).join('')}</div>`;
    if (q.tipo === 'texto') corpo = `<input class="input" id="tx" value="${esc(sel || '')}" placeholder="${esc(t(q.ph || ''))}">`;
    if (q.tipo === 'data') { const hj = new Date(); corpo = `<input class="input" id="tx" type="date" value="${esc(sel || '')}" min="${hj.getFullYear() - 90}-01-01" max="${hj.getFullYear() - 14}-12-31">`; }
    if (q.tipo === 'medidas') corpo = `<div class="grid2 medidas"><div class="field"><label class="l" for="pk">${t('Peso (kg)')}</label><input class="input" id="pk" inputmode="decimal" value="${virgula(r.peso_kg)}" placeholder="${t('ex. {v}', { v: 64 })}"></div><div class="field"><label class="l" for="al">${t('Altura (m)')}</label><input class="input" id="al" inputmode="decimal" value="${virgula(r.altura_m)}" placeholder="${t('ex. {v}', { v: dec(1.65) })}"><p class="muted small" style="margin-top:4px">${t('Pode ser 1,58 ou 158')}</p></div></div>`;
    caixa(`<div class="row between"><h3>${esc(t(titulo))}</h3><span class="muted small" style="white-space:nowrap">${t('{a} de {b}', { a: ativas().indexOf(q) + 1, b: ativas().length })}</span></div><div class="bar"><i style="width:${ativas().indexOf(q) / ativas().length * 100}%"></i></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:10px"><h2 style="font-size:1.5rem">${esc(t(q.t))}</h2>${q.sub ? `<p class="muted">${esc(t(q.sub))}</p>` : ''}<p class="err" id="e" hidden>${t('Essa é importante pro Igor montar seu treino.')}</p>${corpo}</div>`, /* aviso logo embaixo da pergunta: não fica fora da tela nem atrás do rodapé */
      `${ant(i - 1) >= 0 ? `<button class="btn ghost sm" id="prev" style="flex:1">${t('Voltar')}</button>` : `<button class="btn ghost sm" id="cancel" style="flex:1">${t('Depois')}</button>`}<button class="btn sm" id="next" style="flex:2">${revisando ? t('Pronto') : prox(i + 1) >= Q.length ? t('Conferir') : t('Próxima')}</button>`);
    { const m = $('#m'), rod = m?.querySelector('.rodape'); if (m && rod && $('#ops')) { /* opções escondidas atrás do rodapé (ex.: "Problema cardíaco" na de saúde): avisa que tem mais embaixo */
      const pill = document.createElement('button'); pill.type = 'button'; pill.className = 'maisops'; pill.textContent = '↓ ' + t('mais opções'); rod.prepend(pill);
      const ver = () => { const ult = $$('#ops button').pop(); pill.hidden = !ult || ult.getBoundingClientRect().bottom <= rod.getBoundingClientRect().top + 2; };
      pill.onclick = () => m.scrollBy({ top: m.clientHeight * 0.6, behavior: 'smooth' }); m.addEventListener('scroll', ver, { passive: true }); requestAnimationFrame(ver); } }
    if ($('#ops')) $('#ops').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = q.num ? +b.dataset.v : b.dataset.v;
      if (q.tipo === 'multi') { let arr = r[q.k] || []; if (q.excl && v === q.excl) arr = [v]; else { arr = arr.filter(x => x !== q.excl); arr = arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]; } r[q.k] = arr; $$('#ops button').forEach(x => x.classList.toggle('on', arr.includes(q.num ? +x.dataset.v : x.dataset.v))); }
      else { r[q.k] = v; $$('#ops button').forEach(x => x.classList.toggle('on', x === b)); }
      $('#e').hidden = true; guarda(); };
    ['#tx', '#pk', '#al'].forEach(sl => { const x = $(sl); if (x) x.addEventListener('input', () => { $('#e').hidden = true; }); }); // preencheu: o aviso vermelho some
    lerAtual = () => { if (!$('#next')) return; if ((q.tipo === 'texto' || q.tipo === 'data') && $('#tx')) r[q.k] = $('#tx').value.trim() || null;
      if (q.tipo === 'medidas' && $('#pk')) { const pk = numero($('#pk').value); let al = numero($('#al').value); if (al && al > 3) al = +(al / 100).toFixed(2); r.peso_kg = pk; r.altura_m = al; } };
    if ($('#prev')) $('#prev').onclick = () => { guarda(); i = ant(i - 1); guarda(); tela(); };
    if ($('#cancel')) $('#cancel').onclick = fechar;
    $('#next').onclick = avancar;
    function avancar() {
      if (q.tipo === 'texto' || q.tipo === 'data') r[q.k] = $('#tx').value.trim() || null;
      if (q.tipo === 'data' && r[q.k]) { const idade = (Date.now() - new Date(r[q.k] + 'T12:00')) / 31557600000; if (!(idade >= 14 && idade <= 90)) { $('#e').textContent = t('Confere o ano: ex. {v}', { v: new Date().getFullYear() - 30 }); $('#e').hidden = false; r[q.k] = null; return; } }
      if (q.tipo === 'medidas') {
        let pk = numero(soNumero($('#pk').value)), al = numero(soNumero($('#al').value));
        const semNum = x => x.trim() !== '' && numero(soNumero(x)) == null; // "setenta e dois": pede só o número, no campo certo
        if (semNum($('#pk').value)) { $('#e').textContent = t('No peso, escreve só o número, ex. 72 ou {v}.', { v: dec(72.5) }); $('#e').hidden = false; $('#pk').focus(); return; }
        if (semNum($('#al').value)) { $('#e').textContent = t('Na altura, escreve só o número, ex. {v}.', { v: dec(1.65) }); $('#e').hidden = false; $('#al').focus(); return; }
        if (al && al > 3) al = +(al / 100).toFixed(2); // digitou 165 (cm) → 1,65 m
        if (pk != null && (pk < 30 || pk > 250)) { $('#e').textContent = t('Confere o peso: ex. 64 ou {v}', { v: dec(64.5) }); $('#e').hidden = false; return; }
        if (al != null && (al < 1.2 || al > 2.2)) { $('#e').textContent = t('Confere a altura: ex. {v}', { v: dec(1.65) }); $('#e').hidden = false; return; }
        r.peso_kg = pk; r.altura_m = al;
      }
      const ok = q.tipo === 'medidas' ? (r.peso_kg && r.altura_m) : q.tipo === 'multi' ? (r[q.k] || []).length : r[q.k] != null && r[q.k] !== '';
      if (q.req && !ok) { $('#e').textContent = q.tipo === 'data' ? t('Toca no campo e escolhe o dia, o mês e o ano em que você nasceu.') : q.tipo === 'multi' || q.tipo === 'um' ? t('Toca numa das opções aqui embaixo. Essa é importante pro Igor montar seu treino.') : t('Essa é importante pro Igor montar seu treino.'); $('#e').hidden = false; try { $('#e').scrollIntoView({ block: 'center' }); } catch {} return; }
      { const nx = prox(i + 1); i = revisando ? (nx < Q.length && falta(Q[nx]) ? nx : Q.length) : nx; } guarda(); tela(); // revisão: trocou pra Casa → já pergunta o que tem em casa
    }
  }
  async function salvar() {
    const f = Q.findIndex(falta);
    if (f >= 0) { i = f; return tela(); }
    $('#next').disabled = true; $('#next').textContent = t('Enviando…');
    Q.forEach(q => { if (!ativa(q)) r[q.k] = q.k === 'gestacao' ? 'nao' : q.tipo === 'multi' ? [] : null; });
    try { const novo = await db.salvarPerfil({ ...r, anamnese_em: new Date().toISOString() }); if (novo && S.perfil?.id === novo.id) S.perfil = novo; voltarOverlay = null; closeOverlay(); db.LS.del('anamnese'); if (primeira && S.perfil?.role !== 'admin') S.fotosPend = true; done();
      // Pressão alta, coração, diabetes, cirurgia recente ou gravidez: orientação na hora (o Igor também vê o alerta no painel)
      const cuidado = cuidadoSaude(r), urgente = (r.saude || []).some(x => /peito|desmaiei|acompanhamento/.test(x)), fotos = primeira && S.perfil?.role !== 'admin';
      if (cuidado) { /* aviso de saúde num pop-up com "Entendi": antes sumia atrás do pop-up das fotos em 2,6 s */
        escolher(t('Enviado ✓'), urgente ? t('Você marcou dor no peito, desmaio ou acompanhamento médico: antes de qualquer treino, passa no médico e leva a liberação pro Igor. Ele vai falar com você.') : t('Como você marcou um cuidado de saúde, pede pro seu médico uma liberação pra treinar e manda pro Igor antes de treino intenso (tiros, pular, correr) e de cargas altas. Até lá, cardio leve.'), [t('Entendi')]).then(() => { if (fotos) setTimeout(fotosDoInicio, 300); });
      } else { toast(S.perfil?.planilha_auto ? t('Enviado ✓ Já tô liberando sua planilha…') : S.plano?.treinos?.length ? t('Enviado ✓ Enquanto o Igor ajusta, já pode começar pelo seu treino.') : t('Enviado! O Igor monta seu treino a partir disso ✓')); if (S.perfil?.planilha_auto) db.LS.del('planilhaTent'); if (fotos) setTimeout(fotosDoInicio, 900); } }
    catch (e) { $('#e').textContent = traduzErro(e) + ' ' + t('Suas respostas ficaram salvas no celular.'); $('#e').hidden = false; $('#next').disabled = false; $('#next').textContent = t('Enviar pro Igor'); }
  }
  tela();
}

routes.admin = async () => (await import('./admin.js')).adminView(S, { render, go, anamneseForm, db, avisosIgor });

// BOOT ------------------------------------------------------------------------
// Tamanho da letra escolhido no Perfil (Dona Márcia, 07/11): Normal / Grande (115%) / Maior (130%), guardado no celular
function letraAtual() { try { return localStorage.getItem('isteam:letra') || ''; } catch { return ''; } }
function aplicaLetra(v) { if (v != null) { try { localStorage.setItem('isteam:letra', v); } catch {} } const l = v ?? letraAtual(); document.documentElement.classList.remove('letra-g', 'letra-gg'); if (l) document.documentElement.classList.add('letra-' + l); }
aplicaLetra();
async function boot() {
  if (!(C0.DEMO || new URLSearchParams(location.search).has('demo')) && (!C.SUPABASE_URL || C.SUPABASE_URL.includes('SEU-PROJETO'))) return render(`<div class="view noTabs"><div class="logo big" style="margin-top:40px">IGOR<br>SOUSA <b>TEAM</b></div><div class="card"><b>Falta ligar o banco.</b><p class="muted">Preencha js/config.js com a URL e a anon key do projeto Supabase. O passo a passo está no README.</p></div></div>`);
  // 4G que "conecta mas não passa nada": com o perfil guardado no celular, abre em até 4 s e atualiza depois.
  const guardado = db.LS.get('perfil'), ESPERA = Symbol();
  const pronto = (p, ms) => guardado ? Promise.race([p, new Promise(r => setTimeout(() => r(ESPERA), ms))]) : p;
  S.user = await pronto(db.sessionUser().catch(() => null), 4000);
  if (S.user === ESPERA) { S.user = { id: guardado.id }; redeTravada = Date.now(); }
  if (!S.user) return go(location.hash === '#convite' ? 'convite' : 'entrada'); // link do convite no navegador abre direto no cadastro
  let semRede = false;
  S.perfil = await pronto(db.perfil().catch(er => { semRede = erroDeRede(er); return null; }), redeTravada ? 800 : 4000);
  if (S.perfil === ESPERA) { redeTravada = Date.now(); S.perfil = guardado; db.perfil().then(p => { if (p && S.perfil?.id === p.id) S.perfil = p; }).catch(() => {}); }
  if (!S.perfil && (semRede || navigator.onLine === false)) { render(`<div class="view noTabs"><div class="logo big" style="margin-top:40px">IGOR<br>SOUSA <b>TEAM</b></div><h2>${t('Sem internet pra carregar sua conta')}</h2><p class="muted">${t('Na 1ª vez neste celular o app precisa de sinal. Depois ele abre mesmo sem internet.')}</p><button class="btn" id="o">↻ ${t('Tentar de novo')}</button></div>`); $('#o').onclick = () => boot(); return; }
  if (!S.perfil) { render(`<div class="view noTabs"><h2>${t('Conta sem perfil')}</h2><p class="muted">${t('Chama o Igor no WhatsApp pra liberar seu acesso.')}</p><button class="btn ghost" id="o">${t('Sair')}</button></div>`); $('#o').onclick = async () => { await db.logout(); go('entrada'); }; return; }
  if (S.perfil.aguardando && !S.perfil.ativa && S.perfil.role !== 'admin') return telaAguardando(); // cadastro pelo convite: anamnese e espera o Igor liberar
  if (emDesafio()) { S.sessao = db.LS.get('sessao'); if (S.sessao?.dono && S.sessao.dono !== S.perfil.id) S.sessao = null; return go(S.sessao && !S.sessao.fimEm ? 'sessao' : 'desafio'); }
  if (!S.perfil.ativa && S.perfil.role !== 'admin') { A.limparLembrete(); render(`<div class="view noTabs"><h2>${t('Acesso pausado')}</h2><p class="muted">${NATIVO ? t('Seu acesso tá pausado. Fala comigo que eu te ajudo.') : t('Sua assinatura tá pausada. Renovou? É só me chamar que libero na hora.')}</p><a class="btn" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}">${t('Falar com o Igor')}</a><button class="btn ghost" id="o">${t('Sair')}</button></div>`); $('#o').onclick = async () => { await db.logout(); go('entrada'); }; return; }
  sincronizarFila();
  // Igor também treina pelo app: com treino aberto no celular dele, volta pro treino (antes caía no painel e o treino parecia sumido)
  if (S.perfil.role === 'admin') setTimeout(() => { ativarPush(); ligarAvisosNativos(); }, 2500); // só se ele já deixou; o botão de ligar fica no painel
  if (S.perfil.role === 'admin') { const ab = db.LS.get('sessao') || db.LS.get('sessao@' + S.perfil.id); if (!ab || (ab.dono && ab.dono !== S.perfil.id)) return go('admin'); }
  if (S.perfil.senha_trocada === false && S.perfil.role !== 'admin' && !emDesafio()) return criarSenha();
  S.sessao = db.LS.get('sessao');
  // Treino pausado de outra conta neste celular: guarda pra dona dele; o desta conta (se saiu com ele pausado) volta
  if (S.sessao?.dono && S.sessao.dono !== S.perfil.id) { db.LS.set('sessao@' + S.sessao.dono, S.sessao); S.sessao = null; db.LS.del('sessao'); }
  if (!S.sessao && db.LS.get('sessao@' + S.perfil.id)) { S.sessao = db.LS.get('sessao@' + S.perfil.id); db.LS.del('sessao@' + S.perfil.id); db.LS.set('sessao', S.sessao); }
  if (S.sessao && !S.sessao.pausadoEm && !S.sessao.fimEm) { const ult = S.sessao.ocultoEm || S.sessao.ult; if (ult && Date.now() - ult > FORA_MAX) { S.sessao.pausadoEm = ult; S.sessao.ocultoEm = null; db.LS.set('sessao', S.sessao); } else if (S.sessao.ocultoEm) { const g = descontaFora(S.sessao); if (g >= 60000) setTimeout(() => toast(t('Você ficou fora: tirei {n} min de tempo parado do relógio do treino.', { n: Math.round(g / 60000) })), 1500); } } // o celular fechou o app em menos de 5 min: desconta igual
  const h = location.hash.slice(1);
  // Encerrou o treino e fechou o app sem tocar em Enviar: depois de 2 h registra sozinho com o que ela já tinha marcado
  if (S.sessao?.fimEm && Date.now() - S.sessao.fimEm > 2 * 3600000 && seriesFeitas(S.sessao)) {
    const s0 = S.sessao; S.sessao = null; db.LS.del('sessao'); const fb = s0.fb || {}, dor = s0.dor?.length ? `⚠ dor: ${s0.dor.join(', ')}` : '';
    enviarSessao(s0, { esforco: fb.esf ?? null, nota: fb.nota ?? null, comentario: [String(fb.txt || '').trim(), dor].filter(Boolean).join(' · ') || null }).then(ok => { toast(ok ? t('Seu {x} foi registrado ✓ (você tinha saído antes de enviar)', { x: nomeTreino(s0.titulo) }) : t('{x} guardado no celular. Envio quando o sinal voltar.', { x: nomeCurto(s0.titulo) }), false, { fixo: true }); if (rotaAtual === 'home') routes.home(); }); // Início redesenha com o treino já contado (não manda fazer de novo)
  }
  // Treino esquecido há mais de 12h: não apaga, pergunta se ela quer registrar o que fez
  const s = S.sessao, velho = s && Date.now() - (s.pausadoEm || (s.toqueEm || s.ult) || s.inicio) > 12 * 3600000;
  if (velho && !seriesFeitas(s)) { S.sessao = null; db.LS.del('sessao'); }
  else if (velho) {
    go('home');
    const qd = s.pausadoEm || (s.toqueEm || s.ult) || s.inicio, quando = diaLocal(qd) === diaLocal() ? t('hoje') : diaLocal(qd) === diaLocal(Date.now() - 86400000) ? t('ontem') : dataLocal(qd, { weekday: 'long' }); // "de sábado" no próprio sábado (05/12)
    const o = await escolher(t('Treino pela metade'), tp(seriesFeitas(s), 'Seu {x} de {dia} ficou com {n} série marcada. Quer registrar o que você fez?', 'Seu {x} de {dia} ficou com {n} séries marcadas. Quer registrar o que você fez?', { x: nomeTreino(s.titulo), dia: quando }) + ((dm => dm < 10 ? ' ' + t('Foram {n} min: fica no histórico, mas não pontua (menos de 10 min).', { n: Math.max(1, dm) }) : '')(Math.round(Math.max(0, qd - s.inicio) / 60000))) /* 12/12 (Renata) */, [t('Registrar o que fiz'), t('Continuar o treino'), t('Descartar')]);
    if (o < 0) { if (!s.pausadoEm) s.pausadoEm = s.ocultoEm || (s.toqueEm || s.ult) || Date.now(); salvaSessao(); return routes.home(); } // voltar: fica pausado, nada se perde
    if (o === 0) { s.fimEm = s.registrarEm = s.pausadoEm || s.ocultoEm || (s.toqueEm || s.ult) || Date.now(); s.pausadoEm = null; salvaSessao(); go('fim'); } // fica no dia em que ela parou
    else if (o === 1) { if (!s.pausadoEm) s.pausadoEm = s.ocultoEm || (s.toqueEm || s.ult) || Date.now(); salvaSessao(); go('sessao'); }
    else { db.desfazerCargas(s.chave); S.sessao = null; db.LS.del('sessao'); toast(t('Treino descartado')); routes.home(); }
    return;
  }
  if (S.sessao && ['sessao', 'fim'].includes(h)) { go(h); setTimeout(perguntaTreinoAberto, 900); return; }
  if (S.sessao && !h && !S.sessao.fimEm && (!S.sessao.dono || S.sessao.dono === S.perfil?.id) && S.perfil?.role !== 'admin' && Date.now() - (S.sessao.toqueEm || S.sessao.ult || 0) < 30 * 60000) { go('sessao'); return; } // fechou o app entre séries e abriu de novo: volta direto pro treino (05/12)
  if (A.lembreteLigado()) A.ligarLembrete({ silencioso: true });
  ativarPush(); setTimeout(() => ligarAvisosNativos(true), 4000);
  setTimeout(perguntaTreinoAberto, 900);
  if (A.boasVindasPendente(S.perfil)) await A.boasVindas(S.perfil);
  const vp = db.LS.get('voltaPerfil', 0); if (vp) db.LS.del('voltaPerfil');
  go(['treino', 'videos', 'pontos', 'evolucao', 'perfil', 'lib', 'assistente', 'comunidade', 'seumes', 'natal', 'nutri', 'mural', 'leituras'].includes(h) ? h : vp && Date.now() - vp < 15 * 60000 ? 'perfil' : 'home'); // seumes: aviso de "Seu mês" (2 dias antes da virada)
  // Sem anamnese enviada: abre sozinha. Já preenchida pelo Igor (veio do Mfit) = abre na tela de conferir, ela só revisa e envia.
  if (!S.perfil.anamnese_em && S.perfil.role !== 'admin') anamneseForm(S.perfil, () => go('home'), S.perfil.objetivo ? 'Confere sua anamnese' : 'Me conta de você');
}
// 1º acesso: entrou com a senha provisória do Igor (migração 036); ela cria uma só dela antes de entrar.
function criarSenha() {
  render(`<div class="view noTabs fx" style="padding-top:28px"><div class="row between" style="align-items:flex-start"><div class="logo big" style="font-size:1.875rem">IGOR<br>SOUSA <b>TEAM</b></div>${botaoLetra(true)}</div>
  <div><h1>${t('Bem-vinda, {nome}!', { nome: esc(primeiroNome(S.perfil.nome)) })}</h1><p class="mt" style="font-size:1rem;line-height:1.45">${S.perfil.desafio_ini ? t('Falta só criar a sua senha (pelo menos 6 letras ou números) pra entrar no app de qualquer celular.') : t('Você entrou com a senha provisória que o Igor mandou. Agora cria uma senha só sua (pelo menos 6 letras ou números) pra ninguém entrar no seu app.')}</p></div>
  <form id="fs" style="display:flex;flex-direction:column;gap:14px"><div class="field"><label class="l" for="n1">${t('Nova senha')}</label>${campoSenha('n1', t('6 ou mais'))}</div>
  <div class="field"><label class="l" for="n2">${t('Repete a senha')}</label>${campoSenha('n2', t('repete'))}</div>
  <p class="muted small">${t('Dica: algo fácil pra você lembrar e difícil pros outros adivinharem. Não use o WhatsApp.')}</p>
  <p class="err" id="e" hidden></p><button class="btn" id="s">${t('Salvar e entrar')}</button></form>
  <a class="btn ghost sm" href="https://wa.me/${esc(C.WHATSAPP_IGOR)}" target="_blank" rel="noopener">${t('Chamar o Igor no WhatsApp')}</a>
  <button class="link-fim" id="naoSou">${t('Não é você, {nome}? Sair', { nome: esc(primeiroNome(S.perfil.nome)) })}</button></div>`);
  $('#naoSou').onclick = async () => { await db.logout().catch(() => {}); S.perfil = null; go('entrada'); };
  $('#fs').onsubmit = async ev => {
    ev.preventDefault(); fecharToast(true);
    const a = $('#n1').value, erro = erroSenha(a, $('#n2').value);
    if (erro) { $('#e').textContent = erro; $('#e').hidden = false; return; }
    $('#e').hidden = true; $('#s').disabled = true; $('#s').textContent = t('Salvando…');
    try { await db.trocarSenha(a); db.LS.del('desafioSemSenha'); S.perfil = await db.salvarPerfil({ senha_trocada: true }); if (S.perfil?.anamnese_em) toast(t('Senha criada ✓ Guarda ela!'), false, { curto: true }); boot(); } // anamnese abrindo logo depois: o aviso não cobre o título dela
    catch (er) { $('#e').textContent = traduzErro(er); $('#e').hidden = false; $('#s').disabled = false; }
  };
}
window.addEventListener('online', sincronizarFila);
// Voltou o sinal: pergunta do tira-dúvidas e resposta pro Igor guardadas saem sozinhas, igual ao treino (antes esperavam ela tocar de novo)
window.addEventListener('online', () => setTimeout(async () => {
  if (!S.perfil || navigator.onLine === false) return;
  if (db.LS.get('chatOff') && db.LS.get('chatRasc', '') && rotaAtual === 'assistente' && $('#tx') && $('#env')) { if (!$('#tx').value.trim()) $('#tx').value = db.LS.get('chatRasc', ''); $('#env').click(); }
  else if (db.LS.get('chatOff') && db.LS.get('chatRasc', '')) toast(t('Voltou o sinal: abre o tira-dúvidas que eu mando sua pergunta.'));
  const id = db.LS.get('respPend', null), tx = id && db.LS.get('rascResp', {})[id];
  if (id && tx) { try { await db.responderIgor(id, tx); const r = db.LS.get('rascResp', {}); delete r[id]; db.LS.set('rascResp', r); db.LS.del('respPend'); toast(t('Voltou o sinal: sua resposta foi pro Igor ✓')); if (rotaAtual === 'perfil') routes.perfil(); } catch {} } else if (id) db.LS.del('respPend');
}, 1500));
// 21/11: o pop-up tem ids próprios (r*). Antes usava #fs/#n1/#n2 iguais aos da tela "Bem-vinda" de baixo: o Salvar lia a tela de trás e o erro aparecia escondido atrás do pop-up
db.sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') { overlay(`<div class="modal" id="m"><form class="box" id="rfs" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${t('Cria sua nova senha')}</h2><div class="field"><label class="l" for="rn1">${t('Nova senha')}</label>${campoSenha('rn1', t('6 ou mais'))}</div><div class="field"><label class="l" for="rn2">${t('Repete a senha')}</label>${campoSenha('rn2')}</div><p class="err" id="re" hidden></p><button class="btn sm" id="rs">${t('Salvar')}</button><button type="button" class="btn ghost sm" id="rc">${t('Agora não')}</button></form></div>`); $('#rc').onclick = () => closeOverlay(); $('#rfs').onsubmit = async ev => { ev.preventDefault(); const er = erroSenha($('#rn1').value, $('#rn2').value); if (er) { $('#re').textContent = er; $('#re').hidden = false; return; } if ($('#rs').disabled) return; $('#re').hidden = true; $('#rs').disabled = true; $('#rs').textContent = t('Salvando…'); try { await db.trocarSenha($('#rn1').value); await db.salvarPerfil({ senha_trocada: true }).then(p => { if (p && S.perfil?.id === p.id) S.perfil = p; }).catch(() => {}); closeOverlay(); toast(t('Senha criada ✓')); boot(); } catch (e) { $('#re').textContent = traduzErro(e); $('#re').hidden = false; $('#rs').disabled = false; $('#rs').textContent = t('Salvar'); } }; } }); // link do e-mail: a senha nova já vale como a dela (não pede de novo no 1º acesso)
boot();
// Toque no botão da série responde na hora, antes do redesenho (Android lento: ✓→A2 levava meio segundo e ela tocava de novo) (05/12)
document.addEventListener('pointerdown', ev => { const b = ev.target.closest?.('.set .rest'); if (b) { b.classList.add('pressing'); setTimeout(() => b.classList.remove('pressing'), 700); } }, { passive: true });
