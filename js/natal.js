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
export const encerrado = () => hojeStr() > FIM && hojeStr() <= '2026-12-31'; // 26/12 (Júlia, Márcia): até o fim do ano, card com o resultado dela
export function cardFim(st) {
  if (!st?.inscrita) return '';
  const completos = (st.dias || []).filter(d => d.treino && d.agua && d.cardio).length, todos = completos >= 15;
  return `<div class="card natal" id="natalFim"><div class="natal-neve" aria-hidden="true">🎄</div><b style="font-size:1.0625rem">${t('O Desafio de Natal acabou!')}</b>
    <p style="margin-top:4px">${t('Você fechou {n} de 15 dias com as 3 metas e fez {p} pontos no desafio.', { n: completos, p: st.pontos || 0 })}</p>
    <p class="muted small" style="margin-top:4px">${todos ? t('👕 Você ganhou a camiseta do time! O Igor fala com você pra combinar a entrega.') : t('Cada meta que você fez já entrou no seu saldo da Loja. Valeu por treinar com o time no Natal!')}</p>
    <button class="btn sm mt" data-go="natal" style="width:100%">${t('Ver meu resultado e o ranking')}</button>
    <button class="btn ghost sm" id="natalFimOk" style="width:100%;margin-top:6px">${t('Valeu! 💪')}</button></div>`; /* 26/12: liga o card da rodada à tela de resultado do fechamento */
}
// 23/12 (fechamento): de 25 a 31/12 quem participou vê o resultado no Início; depois some de vez
export const RESULTADO_ATE = '2026-12-31';
export const noInicio = () => hojeStr() <= RESULTADO_ATE;
export const acabou = st => hojeStr() > FIM || String(st?.hoje || '') > FIM; // o guardado do dia 24 não segura a tela velha no dia 25
const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG'];
const CARDIOS = [['esteira', '🚶 Esteira/caminhada'], ['corrida', '🏃 Corrida'], ['bike', '🚴 Bike'], ['escada', '🪜 Escada'], ['eliptico', '⚙️ Elíptico'], ['outro', '✨ Outro']];
const diaN = d => +String(d).slice(8, 10);
const diaDoDesafio = h => Math.min(15, Math.max(1, diaN(h) - 9));
const faltam = h => Math.max(1, 25 - diaN(h)); // dias até a véspera (24) contando hoje: 12/12 → 13 (antes dizia sempre 15)
const ptsTxt = st => '🎄 ' + t('{n} no desafio', { n: st.pontos }); // 12/12 (Júlia, Renata): "7 PTS" parecia o saldo da Loja

function hojeDe(st) { return (st?.dias || []).find(d => d.dia === st.hoje) || null; }
const marca = (ok, txt) => `<span class="natal-meta ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${txt}</span>`;

// Card do Início
export function cardHome(st) {
  if (!st || !noInicio()) return '';
  if (acabou(st)) { // 25 a 31/12: só pra quem participou, leva pro resultado
    if (!st.inscrita) return '';
    const r = resumo(st);
    return `<button class="card natal" id="natalHome" data-go="natal" style="text-align:left;width:100%;color:var(--fg)"><div class="natal-neve" aria-hidden="true">🎄</div>
      <b>${t('Desafio de Natal encerrado!')}</b>
      <p class="small" style="margin-top:4px">${r.campea ? '👕 ' + t('Você fechou os 15 dias e ganhou a camiseta do time!') : t('Você fechou {d} de 15 dias e fez {p} pontos no desafio.', { d: r.completos, p: r.pts })}</p>
      <p class="small" style="margin-top:6px;color:var(--accent-t)">${t('toca pra ver seu resultado')}</p></button>`;
  }
  if (!st.inscrita) {
    return `<div class="card natal" id="natalHome"><div class="natal-neve" aria-hidden="true">🎄</div>
      <b style="font-size:1.0625rem">${t('Desafio de Natal')}</b>
      <p style="margin-top:4px">${st.hoje < INICIO ? t('Começa amanhã: 15 dias até o Natal.') : t('Faltam {n} dias pro Natal. Ainda dá tempo de entrar!', { n: faltam(st.hoje) })}</p>
      <p class="muted small" style="margin-top:4px">${st.hoje <= INICIO ? t('Todo dia: seu treino do app, a meta de água e 20 min de cardio. Tem tarefa surpresa e quem completar ganha a camiseta do time.') : t('Todo dia: seu treino do app, a meta de água e 20 min de cardio. Cada meta vale ponto no ranking do desafio e quem fizer mais ganha um prêmio especial. A camiseta é de quem fechar as 3 metas todos os dias desde 10/12.')}</p>
      <button class="btn mt" id="natalEntra" style="width:100%">🎅 ${t('Quero participar')}</button>
      ${st.inscritas > 2 ? `<p class="muted small center" style="margin-top:6px">${t('{n} do time já entraram', { n: st.inscritas })}</p>` : ''}</div>`;
  }
  if (st.hoje < INICIO) return `<button class="card natal" id="natalHome" data-go="natal" style="text-align:left;width:100%;color:var(--fg)"><b>🎄 ${t('Você tá no Desafio de Natal!')}</b><p class="muted small">${t('Começa amanhã. Toca pra ver como funciona.')}</p></button>`;
  const h = hojeDe(st) || {};
  return `<button class="card natal" id="natalHome" data-go="natal" style="text-align:left;width:100%;color:var(--fg)">
    <div class="row between"><b>🎄 ${t('Desafio de Natal · dia {n} de 15', { n: diaDoDesafio(st.hoje) })}</b><span class="pill on">${ptsTxt(st)}</span></div>
    <div class="natal-metas">${marca(h.treino, t('Treino'))}${marca(h.agua, t('Água'))}${marca(h.cardio, t('Cardio 20 min'))}${st.missao_hoje ? marca(h.missao, t('Surpresa')) : ''}</div>
    <p class="small" style="margin-top:6px;color:var(--accent-t)">${st.pendente ? '📶 ' + t('Sem sinal: o que você marcou fica guardado e sobe quando a internet voltar.') : st.missao_hoje && !h.missao ? '🎁 ' + t('Tem tarefa surpresa hoje! Toca pra ver') : t('toca pra ver o desafio')}</p></button>`;
}

// O celular confere a água (fica guardada no aparelho) e avisa o banco quando bateu a meta
export async function checarAgua(st, p, sessoes, LS, marcar) {
  if (!st?.inscrita || st.hoje < INICIO || st.hoje > FIM || hojeDe(st)?.agua) return null;
  const m = W.metaDia(p, W.minutosTreinoHoje(sessoes), LS.get('aguaMetaManual', null));
  const tot = W.totalDe(W.ler(LS)[W.diaDe()]);
  if (tot > 0 && tot >= m.ml) { try { return await marcar('agua'); } catch { return null; } }
  return null;
}

// Resultado de quem participou (vale durante e depois)
function resumo(st) {
  const dias = st?.dias || [];
  const completos = dias.filter(d => d.treino && d.agua && d.cardio).length;
  const rk = st?.ranking || [], eu = rk.find(r => r.eu), pts = st?.pontos ?? eu?.pts ?? 0;
  const pos = eu ? rk.filter(r => r.pts > eu.pts).length + 1 : null; // empate fica na mesma posição
  return { completos, pts, pos, total: rk.length, campea: completos >= 15 };
}

// 25 a 31/12: tela de resultado (o desafio acabou, nada mais pra marcar)
function telaFinal(st) {
  const r = resumo(st), rank = (st.ranking || []).slice(0, 10), eu = (st.ranking || []).findIndex(x => x.eu);
  const posDe = x => (st.ranking || []).filter(y => y.pts > x.pts).length; // empate = mesma medalha
  const linhaRank = x => { const k = posDe(x); return `<div class="row natal-rk ${x.eu ? 'eu' : ''}"><b style="width:2rem">${k < 3 ? ['🥇', '🥈', '🥉'][k] : k + 1 + 'º'}</b><span style="flex:1">${esc(x.eu ? t('Você') : x.nome)}</span><b>${x.pts}</b></div>`; };
  return `<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="pill on">${ptsTxt({ pontos: r.pts })}</span></div>
  <div class="card natal"><div class="natal-neve" aria-hidden="true">🎄</div><h2>${t('Desafio de Natal encerrado!')}</h2>
    <p class="muted">${t('Obrigado por treinar no Natal com o time. Olha o que você fez de 10 a 24/12:')}</p>
    <div class="natal-fim">
      <div><b>${r.completos}<small>/15</small></b><span>${t('dias com as 3 metas')}</span></div>
      <div><b>${r.pts}</b><span>${t('pontos no desafio')}</span></div>
      ${r.pos ? `<div><b>${r.pos}º</b><span>${t('lugar de {n}', { n: r.total })}</span></div>` : ''}
    </div>
    <div class="natal-cal">${(st.dias || []).map(d => { const c = d.treino && d.agua && d.cardio;
      return `<i class="${c ? 'ok' : ''}" title="${diaN(d.dia)}/12">${diaN(d.dia)}</i>`; }).join('')}</div></div>
  ${r.campea ? `<div class="card" style="border:1.5px solid var(--accent)"><b>👕 ${t('Você ganhou a camiseta do time!')}</b>
    <p class="muted small" style="margin-top:4px">${st.tamanho ? t('Tamanho {x} anotado. O Igor combina a entrega com você.', { x: st.tamanho }) : t('Escolhe o tamanho pro Igor separar a sua:')}</p>
    <div class="row natal-tam" style="gap:6px;margin-top:8px">${TAMANHOS.map(x => `<button class="pill ${st.tamanho === x ? 'on' : ''}" data-tam="${x}">${x}</button>`).join('')}</div></div>`
    : `<div class="card"><p class="small">${t('A camiseta era de quem fechasse as 3 metas nos 15 dias. Seus {p} pontos do desafio já estão no seu saldo da Loja.', { p: r.pts })}</p></div>`}
  <div class="card"><b>🏆 ${t('Ranking final')}</b><div style="margin-top:6px">${rank.map(linhaRank).join('')}${eu >= 10 ? linhaRank(st.ranking[eu]) : ''}</div>
    <p class="muted small" style="margin-top:6px">${t('O Igor fala com quem ficou no topo sobre o prêmio especial.')}</p></div>
  <div class="card"><b>${t('E agora?')}</b><p class="muted small" style="margin-top:4px">${t('O que você construiu nesses 15 dias não acaba no Natal. Seu treino continua aqui no app.')}</p>
    <button class="btn mt" data-go="treino" style="width:100%">${t('Ir pro meu treino')}</button></div>
  </div>`;
}

// Tela do desafio
export function tela(st, extra = {}) {
  if (acabou(st)) return telaFinal(st);
  const antes = st.hoje < INICIO, h = hojeDe(st) || {}, dia = diaDoDesafio(st.hoje);
  const completos = (st.dias || []).filter(d => d.treino && d.agua && d.cardio).length;
  const passou = (st.dias || []).filter(d => d.dia < st.hoje);
  const rank = (st.ranking || []).slice(0, 10), eu = (st.ranking || []).findIndex(r => r.eu);
  const linhaRank = (r, i) => `<div class="row natal-rk ${r.eu ? 'eu' : ''}"><b style="width:2rem">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1 + 'º'}</b><span style="flex:1">${esc(r.eu ? t('Você') : r.nome)}</span><b>${r.pts}</b></div>`;
  return `<div class="view fx"><div class="topbar"><button class="back" data-go="home">‹ ${t('Início')}</button><span class="pill on">${ptsTxt(st)}</span></div>
  <div class="card natal"><div class="natal-neve" aria-hidden="true">🎄</div><h2>${t('Desafio de Natal')}</h2>
    <p class="muted">${antes ? t('Começa amanhã, dia 10, e vai até a véspera do Natal.') : t('Dia {n} de 15 · até a véspera do Natal', { n: dia })}</p>
    <div class="natal-cal">${(st.dias || []).map(d => { const c = d.treino && d.agua && d.cardio, hj = d.dia === st.hoje, fut = d.dia > st.hoje;
      return `<i class="${c ? 'ok' : ''} ${hj ? 'hj' : ''} ${fut ? 'fut' : ''}" title="${diaN(d.dia)}/12">${diaN(d.dia)}${d.tem_missao ? '<small>🎁</small>' : ''}</i>`; }).join('')}</div>
    <p class="small" style="margin-top:6px">${t('{n} de 15 dias com as 3 metas', { n: completos })}${passou.length && completos < passou.length ? ' · ' + t('cada meta ainda vale ponto pro prêmio de quem fizer mais') : ''}</p>
    ${st.pendente ? `<p class="small" style="margin-top:6px">📶 ${t('Sem sinal: o que você marcou fica guardado e sobe quando a internet voltar.')}</p>` : ''}
    ${extra.video ? `<button class="btn ghost sm mt" id="natalVid" style="width:100%">▶ ${t('O Igor explica o desafio')}</button>` : ''}</div>
  ${antes ? `<div class="card"><b>${t('Como funciona')}</b><p class="muted" style="margin-top:4px">${t('Todo dia conta 3 metas: fazer o seu treino do app, bater a meta de água do app e pelo menos 20 minutos de cardio. Umas 3 vezes por semana aparece uma tarefa surpresa. Cada meta cumprida é +1 ponto. Quem completar o desafio ganha a camiseta do time, e quem fizer mais pontos ganha um prêmio especial.')}</p></div>` : `
  <div class="card"><b>${t('Hoje')}</b>
    <div class="natal-item ${h.treino ? 'ok' : ''}"><span>🏋️</span><div style="flex:1"><b>${t('Treino do app')}</b><p class="muted small">${h.treino ? t('Feito! +1 ponto') : t('Vale qualquer treino do app com 10 min ou mais, até o ⚡ Express. Conta sozinho quando você finaliza.')}</p>${h.treino ? '' : `<button class="back small" id="natalPres" style="color:var(--accent-t);text-decoration:underline;padding:6px 0;min-height:44px">🤝 ${t('Treinei com o Igor (presencial)')}</button>`}</div>${h.treino ? '✓' : `<button class="btn sm" data-go="treino">${t('Treinar')}</button>`}</div>
    <div class="natal-item ${h.agua ? 'ok' : ''}"><span>💧</span><div style="flex:1"><b>${t('Meta de água')}</b><p class="muted small">${h.agua ? t('Batida! +1 ponto') : t('Marca os copos no card de água do Início. Bateu a meta, conta sozinho.')}</p></div>${h.agua ? '✓' : `<button class="btn sm ghost" id="natalAgua">${t('Água')}</button>`}</div>
    <div class="natal-item ${h.cardio ? 'ok' : ''}"><span>🏃</span><div style="flex:1"><b>${t('Cardio de 20 min')}</b><p class="muted small">${h.cardio ? t('Feito! +1 ponto') : st.cardio_hoje ? t('Hoje: {n} min. Falta {f} min.', { n: st.cardio_hoje, f: Math.max(0, 20 - st.cardio_hoje) }) : t('Corrida, spinning e HIIT do app contam sozinhos, até o HIIT do fim do treino. Fez fora do app? Registra ou puxa do relógio.')}</p></div>${h.cardio ? '✓' : `<button class="btn sm" id="natalCardio">${t('Registrar')}</button>`}</div>
    ${st.missao_hoje ? `<div class="natal-item surpresa ${h.missao ? 'ok' : ''}"><span>🎁</span><div style="flex:1"><b>${t('Tarefa surpresa')}${st.missao_hoje.pontos > 1 ? ' · ' + t('vale em dobro') : ''}</b><p class="small" style="margin-top:2px">${esc(st.missao_hoje.texto)}</p></div>${h.missao ? '✓' : /recado/i.test(st.missao_hoje.texto || '') ? `<button class="btn sm" id="natalRecado">💌 ${t('Mandar')}</button>` : `<button class="btn sm" id="natalMissao">${t('Fiz!')}</button>`}</div>` : ''}
  </div>`}
  <div class="card"><b>🏆 ${t('Ranking do desafio')}</b><div style="margin-top:6px">${rank.map(linhaRank).join('')}${eu >= 10 ? linhaRank(st.ranking[eu], eu) : ''}</div>
    <p class="muted small" style="margin-top:6px">${t('A camiseta é de quem fechar as 3 metas todos os dias, de 10 a 24/12. Quem fizer mais pontos ganha um prêmio especial. Cada meta vale +1 ponto, que também entra no seu saldo da Loja. A camiseta do desafio é presente: não sai dos seus pontos.')}</p></div>
  ${passou.every(d => d.treino && d.agua && d.cardio) ? `<div class="card"><b>👕 ${t('Tamanho da sua camiseta')}</b><div class="row natal-tam" style="gap:6px;margin-top:8px">${TAMANHOS.map(x => `<button class="pill ${st.tamanho === x ? 'on' : ''}" data-tam="${x}">${x}</button>`).join('')}</div></div>` : `<p class="muted small center">👕 ${t('A camiseta não dá mais pra esse desafio (faltou meta em algum dia), mas cada meta ainda vale ponto pro prêmio de quem fizer mais.')}</p>` /* 19/12 (Júlia): pedia o tamanho de quem já não podia ganhar */}
  </div>`;
}

export function telaCardio() {
  return `<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${t('Registrar cardio')}</h2>
    <button class="btn sm" id="cRlg">⌚ ${t('Puxar do relógio')}</button><p class="muted small" style="text-align:center">${t('ou coloca à mão:')}</p>
    <div class="row natal-ct" style="gap:6px;flex-wrap:wrap">${CARDIOS.map(([k, n], i) => `<button class="pill ${i === 0 ? 'on' : ''}" data-ct="${k}">${t(n)}</button>`).join('')}</div>
    <label class="small muted">${t('Quantos minutos?')}</label>
    <div class="row natal-ct" style="gap:6px;flex-wrap:wrap">${[20, 30, 40, 60].map(n => `<button class="pill ${n === 20 ? 'on' : ''}" data-min="${n}">${n} min</button>`).join('')}<input class="input" id="minX" type="number" inputmode="numeric" min="1" max="300" placeholder="${t('outro')}" style="width:6rem;min-height:44px"></div>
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
.natal-cal i.fut{background:transparent;border:1px solid var(--line);color:var(--muted)}
.natal-cal i small{position:absolute;right:-3px;bottom:-7px;font-size:.6875rem;line-height:1}
.natal-item{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.natal-item>div{min-width:9rem}
.natal-tam .pill,.natal-ct .pill{min-height:44px;min-width:44px;font-size:.9375rem}
@media (max-width:340px){.natal-item>.btn{flex:1 1 100%}.natal-cal{grid-template-columns:repeat(5,1fr)}}
html.letra-gg .natal-item>.btn{flex:1 1 100%}
html.letra-gg .natal-cal{grid-template-columns:repeat(5,1fr)}
.natal-item:first-of-type{border-top:0}
.natal-item>span{font-size:1.375rem}
.natal-item.ok b{color:var(--accent-t)}
.natal-item.surpresa{background:rgba(255,106,0,.08);margin:0 -12px;padding:10px 12px;border-radius:12px}
.natal-rk{padding:6px 0;border-top:1px solid var(--line)}
.natal-fim{display:grid;grid-template-columns:repeat(auto-fit,minmax(5.5rem,1fr));gap:8px;margin-top:10px}
.natal-fim>div{background:var(--n2);border-radius:12px;padding:10px 8px;text-align:center;display:flex;flex-direction:column;gap:2px}
.natal-fim b{font-size:1.5rem;line-height:1.1}
.natal-fim small{font-size:.875rem;color:var(--muted)}
.natal-fim span{font-size:.75rem;color:var(--muted)}
.natal-rk.eu{color:var(--accent-t)}
`;
