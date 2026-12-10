// DESAFIO DE NATAL (09/12/2026, pedido do Igor; banco na migração 039).
// 15 dias, de 10/12 a 24/12, só pro time. A aluna entra tocando em "Quero participar".
// Todo dia: treino do app (conta sozinho), meta de água do app (o celular confere e avisa o banco) e 20+ min de cardio.
// Tarefa surpresa umas 3x por semana; a do dia 24 vale em dobro. Cada meta = +1 ponto. Só soma, nunca tira.
import { t } from './i18n.js';
import { esc } from './ui.js';
import * as W from './agua.js';

export const INICIO = '2026-12-10', FIM = '2026-12-24';
const hojeStr = () => W.diaDe();
export const noAr = () => hojeStr() <= FIM; // depois do Natal o card some do Início
const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG'];
const CARDIOS = [['esteira', '🚶 Esteira/caminhada'], ['corrida', '🏃 Corrida'], ['bike', '🚴 Bike'], ['escada', '🪜 Escada'], ['eliptico', '⚙️ Elíptico'], ['outro', '✨ Outro']];
const diaN = d => +String(d).slice(8, 10);
const diaDoDesafio = h => Math.min(15, Math.max(1, diaN(h) - 9));

function hojeDe(st) { return (st?.dias || []).find(d => d.dia === st.hoje) || null; }
const marca = (ok, txt) => `<span class="natal-meta ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${txt}</span>`;

// Card do Início
export function cardHome(st) {
  if (!st || !noAr()) return '';
  if (!st.inscrita) {
    return `<div class="card natal" id="natalHome"><div class="natal-neve" aria-hidden="true">🎄</div>
      <b style="font-size:1.0625rem">${t('Desafio de Natal')}</b>
      <p style="margin-top:4px">${st.hoje < INICIO ? t('Começa amanhã: 15 dias até o Natal.') : t('15 dias até o Natal. Ainda dá tempo de entrar!')}</p>
      <p class="muted small" style="margin-top:4px">${t('Todo dia: seu treino do app, a meta de água e 20 min de cardio. Tem tarefa surpresa e quem completar ganha a camiseta do time.')}</p>
      <button class="btn mt" id="natalEntra" style="width:100%">🎅 ${t('Quero participar')}</button>
      ${st.inscritas > 2 ? `<p class="muted small center" style="margin-top:6px">${t('{n} do time já entraram', { n: st.inscritas })}</p>` : ''}</div>`;
  }
  if (st.hoje < INICIO) return `<button class="card natal" id="natalHome" data-go="natal" style="text-align:left;width:100%;color:var(--fg)"><b>🎄 ${t('Você tá no Desafio de Natal!')}</b><p class="muted small">${t('Começa amanhã. Toca pra ver como funciona.')}</p></button>`;
  const h = hojeDe(st) || {};
  return `<button class="card natal" id="natalHome" data-go="natal" style="text-align:left;width:100%;color:var(--fg)">
    <div class="row between"><b>🎄 ${t('Desafio de Natal · dia {n} de 15', { n: diaDoDesafio(st.hoje) })}</b><span class="pill on">${t('{n} pts', { n: st.pontos })}</span></div>
    <div class="natal-metas">${marca(h.treino, t('Treino'))}${marca(h.agua, t('Água'))}${marca(h.cardio, t('Cardio 20 min'))}${st.missao_hoje ? marca(h.missao, t('Surpresa')) : ''}</div>
    <p class="small" style="margin-top:6px;color:var(--accent-t)">${st.missao_hoje && !h.missao ? '🎁 ' + t('Tem tarefa surpresa hoje! Toca pra ver') : t('toca pra ver o desafio')}</p></button>`;
}

// O celular confere a água (fica guardada no aparelho) e avisa o banco quando bateu a meta
export async function checarAgua(st, p, sessoes, LS, marcar) {
  if (!st?.inscrita || st.hoje < INICIO || st.hoje > FIM || hojeDe(st)?.agua) return null;
  const m = W.metaDia(p, W.minutosTreinoHoje(sessoes), LS.get('aguaMetaManual', null));
  const tot = W.totalDe(W.ler(LS)[W.diaDe()]);
  if (tot > 0 && tot >= m.ml) { try { return await marcar('agua'); } catch { return null; } }
  return null;
}

// Tela do desafio
export function tela(st) {
  const antes = st.hoje < INICIO, h = hojeDe(st) || {}, dia = diaDoDesafio(st.hoje);
  const completos = (st.dias || []).filter(d => d.treino && d.agua && d.cardio).length;
  const passou = (st.dias || []).filter(d => d.dia < st.hoje);
  const rank = (st.ranking || []).slice(0, 10), eu = (st.ranking || []).findIndex(r => r.eu);
  const linhaRank = (r, i) => `<div class="row natal-rk ${r.eu ? 'eu' : ''}"><b style="width:2rem">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1 + 'º'}</b><span style="flex:1">${esc(r.eu ? t('Você') : r.nome)}</span><b>${r.pts}</b></div>`;
  return `<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="pill on">${t('{n} pts', { n: st.pontos })}</span></div>
  <div class="card natal"><div class="natal-neve" aria-hidden="true">🎄</div><h2>${t('Desafio de Natal')}</h2>
    <p class="muted">${antes ? t('Começa amanhã, dia 10, e vai até a véspera do Natal.') : t('Dia {n} de 15 · até a véspera do Natal', { n: dia })}</p>
    <div class="natal-cal">${(st.dias || []).map(d => { const c = d.treino && d.agua && d.cardio, hj = d.dia === st.hoje, fut = d.dia > st.hoje;
      return `<i class="${c ? 'ok' : ''} ${hj ? 'hj' : ''} ${fut ? 'fut' : ''}" title="${diaN(d.dia)}/12">${diaN(d.dia)}${d.tem_missao ? '<small>🎁</small>' : ''}</i>`; }).join('')}</div>
    <p class="small" style="margin-top:6px">${t('{n} de 15 dias com as 3 metas', { n: completos })}${passou.length && completos < passou.length ? ' · ' + t('não desanima: o que vale é continuar') : ''}</p></div>
  ${antes ? `<div class="card"><b>${t('Como funciona')}</b><p class="muted" style="margin-top:4px">${t('Todo dia conta 3 metas: fazer o seu treino do app, bater a meta de água do app e pelo menos 20 minutos de cardio. Umas 3 vezes por semana aparece uma tarefa surpresa. Cada meta cumprida é +1 ponto. Quem completar o desafio ganha a camiseta do time, e quem fizer mais pontos ganha um prêmio especial.')}</p></div>` : `
  <div class="card"><b>${t('Hoje')}</b>
    <div class="natal-item ${h.treino ? 'ok' : ''}"><span>🏋️</span><div style="flex:1"><b>${t('Treino do app')}</b><p class="muted small">${h.treino ? t('Feito! +1 ponto') : t('Conta sozinho quando você finaliza o treino no app.') + ' ' + t('Treinou com o Igor? Registra no 🤝 Treino presencial.')}</p></div>${h.treino ? '✓' : `<button class="btn sm" data-go="home">${t('Treinar')}</button>`}</div>
    <div class="natal-item ${h.agua ? 'ok' : ''}"><span>💧</span><div style="flex:1"><b>${t('Meta de água')}</b><p class="muted small">${h.agua ? t('Batida! +1 ponto') : t('Marca os copos no card de água do Início. Bateu a meta, conta sozinho.')}</p></div>${h.agua ? '✓' : `<button class="btn sm ghost" data-go="home">${t('Água')}</button>`}</div>
    <div class="natal-item ${h.cardio ? 'ok' : ''}"><span>🏃</span><div style="flex:1"><b>${t('Cardio de 20 min')}</b><p class="muted small">${h.cardio ? t('Feito! +1 ponto') : st.cardio_hoje ? t('Hoje: {n} min. Falta {f} min.', { n: st.cardio_hoje, f: Math.max(0, 20 - st.cardio_hoje) }) : t('Corrida, spinning e HIIT do app contam sozinhos. Fez fora do app? Registra ou puxa do relógio.')}</p></div>${h.cardio ? '✓' : `<button class="btn sm" id="natalCardio">${t('Registrar')}</button>`}</div>
    ${st.missao_hoje ? `<div class="natal-item surpresa ${h.missao ? 'ok' : ''}"><span>🎁</span><div style="flex:1"><b>${t('Tarefa surpresa')}${st.missao_hoje.pontos > 1 ? ' · ' + t('vale em dobro') : ''}</b><p class="small" style="margin-top:2px">${esc(st.missao_hoje.texto)}</p></div>${h.missao ? '✓' : `<button class="btn sm" id="natalMissao">${t('Fiz!')}</button>`}</div>` : ''}
  </div>`}
  <div class="card"><b>🏆 ${t('Ranking do desafio')}</b><div style="margin-top:6px">${rank.map(linhaRank).join('')}${eu >= 10 ? linhaRank(st.ranking[eu], eu) : ''}</div>
    <p class="muted small" style="margin-top:6px">${t('Quem completar os 15 dias ganha a camiseta do time. Quem fizer mais pontos ganha um prêmio especial.')}</p></div>
  <div class="card"><b>👕 ${t('Tamanho da sua camiseta')}</b><div class="row natal-tam" style="gap:6px;margin-top:8px">${TAMANHOS.map(x => `<button class="pill ${st.tamanho === x ? 'on' : ''}" data-tam="${x}">${x}</button>`).join('')}</div></div>
  </div>`;
}

export function telaCardio() {
  return `<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${t('Registrar cardio')}</h2>
    <button class="btn sm" id="cRlg">⌚ ${t('Puxar do relógio')}</button><p class="muted small" style="text-align:center">${t('ou coloca à mão:')}</p>
    <div class="row" style="gap:6px;flex-wrap:wrap">${CARDIOS.map(([k, n], i) => `<button class="pill ${i === 0 ? 'on' : ''}" data-ct="${k}">${t(n)}</button>`).join('')}</div>
    <label class="small muted">${t('Quantos minutos?')}</label>
    <div class="row" style="gap:6px;flex-wrap:wrap">${[20, 30, 40, 60].map(n => `<button class="pill ${n === 20 ? 'on' : ''}" data-min="${n}">${n} min</button>`).join('')}<input class="input" id="minX" type="number" inputmode="numeric" min="1" max="300" placeholder="${t('outro')}" style="width:6rem"></div>
    <div class="row"><button class="btn ghost sm" id="c" style="flex:1">${t('Cancelar')}</button><button class="btn sm" id="s" style="flex:1">${t('Salvar')}</button></div></div></div>`;
}

export const CSS = `
.natal{position:relative;overflow:hidden;border:1px solid var(--accent);background:linear-gradient(135deg,rgba(214,28,36,.16),rgba(255,106,0,.10) 60%,transparent)}
.natal-neve{position:absolute;right:12px;top:8px;font-size:2rem;opacity:.9}
.natal-metas{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.natal-meta{font-size:.8125rem;padding:3px 9px;border-radius:99px;background:var(--n2);color:var(--muted)}
.natal-meta.ok{background:var(--accent);color:var(--accent-ink);font-weight:700}
.natal-cal{display:grid;grid-template-columns:repeat(8,1fr);gap:5px;margin-top:10px}
.natal-cal i{font-style:normal;position:relative;aspect-ratio:1;border-radius:10px;display:grid;place-items:center;font-weight:700;font-size:.875rem;background:var(--n2)}
.natal-cal i.ok{background:var(--accent);color:var(--accent-ink)}
.natal-cal i.hj{outline:2px solid var(--accent);outline-offset:1px}
.natal-cal i.fut{opacity:.5}
.natal-cal i small{position:absolute;right:-2px;top:-6px;font-size:.625rem}
.natal-item{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.natal-item:first-of-type{border-top:0}
.natal-item>span{font-size:1.375rem}
.natal-item.ok b{color:var(--accent-t)}
.natal-item.surpresa{background:rgba(255,106,0,.08);margin:0 -12px;padding:10px 12px;border-radius:12px}
.natal-rk{padding:6px 0;border-top:1px solid var(--line)}
.natal-rk.eu{color:var(--accent-t)}
`;
