// NUTRI DO TIME (09/12/2026, aprovado pelo Igor: "está autorizado a subir"). Nutricionista parceira: Laura Guimarães Ferreira (CRN-1 28900).
// Cardápio por faixa de calorias (1300, 1500 e 1700 kcal): os 3 são os planos oficiais da Laura (PDFs de 08 e 09/12/2026).
// TROCA A CADA 3 MESES: quando a Laura mandar o cardápio novo, troca só VERSAO e PLANOS aqui embaixo (o resto do app não muda).
// Como a faixa é escolhida (sugestão; quem libera é o Igor no painel → profiles.nutri_kcal):
//   desde 10/12, regra da Laura: peso × 22,5 kcal (ela usa 20 a 25 kcal/kg, média 22–23). Arredonda pra faixa mais
//   perto (empate vai pra de cima: não punir). (Antes era TMB × atividade × objetivo: jogava quase todas no 1700.) Gestante, pós-parto, menor de idade ou quem marcou diabetes, problema cardíaco ou
//   "médico disse pra só treinar com acompanhamento" vai pro plano individual com a Laura (nutri_kcal = 0).
// Marcar refeição e trocar alimento ficam guardados só no celular (abre sem sinal). Nunca tira ponto.

import { t } from './i18n.js';

export const VERSAO = { id: '2026-12', periodo: 'dez/2026 a fev/2027', troca: '2027-03-09' };
export const LAURA = { nome: 'Laura Guimarães Ferreira', crn: 'CRN-1 28900', wa: '5562992584802' };
export const FAIXAS = [1300, 1500, 1700];
export const KCAL_KG = 22.5; // regra da Laura (10/12): 20–25 kcal/kg, média 22–23

const FRUTAS = ['Banana · 1 un (70 g)', 'Maçã · 1 un (130 g)', 'Mamão papaia · ½ un (155 g)', 'Mamão formosa · 1 fatia (170 g)', 'Morango · 20 un (240 g)', 'Melão · 3 fatias médias (300 g)', 'Melancia · 2 fatias médias (300 g)', 'Abacaxi · 2 fatias (150 g)', 'Uva · 30 un (150 g)', 'Goiaba · 1 un (150 g)', 'Laranja · 1 un (140 g)', 'Pera · 1 un (130 g)', 'Kiwi · 2 un pequenas (114 g)', 'Manga · ½ un média (110 g)', 'Pitaia · ½ un grande (170 g)', 'Ameixa · 3 un (135 g)', 'Pêssego · 3 un pequenas (180 g)', 'Caqui · 1 un (110 g)'];
const PROT = ['Filé de frango grelhado · 2 filés médios (100 g)', 'Carne magra grelhada ou cozida · 90 g (patinho, músculo, coxão mole ou duro, filé mignon, lagarto)', 'Peixe grelhado · 150 g'];
const PROT13 = ['Filé de frango grelhado · 90 g', 'Carne magra grelhada ou cozida · 80 g (patinho, músculo, coxão mole ou duro, filé mignon, lagarto)', 'Peixe grelhado · 140 g'];
const PROT17 = ['Filé de frango grelhado · 120 g', 'Carne magra grelhada ou cozida · 100 g (patinho, músculo, coxão mole ou duro, filé mignon, lagarto)', 'Peixe grelhado · 180 g'];
const CARBO = {
  1300: ['Arroz branco · 3 colh. de sopa (60 g)', 'Batata cozida · 90 g', 'Mandioca cozida · 60 g'],
  1500: ['Arroz branco · 4 colh. de sopa (80 g)', 'Batata cozida · 120 g', 'Mandioca cozida · 80 g'],
  1700: ['Arroz branco · 5 colh. de sopa (100 g)', 'Batata cozida · 150 g', 'Mandioca cozida · 100 g']
};
const FEIJAO = ['Feijão carioca cozido · ½ concha (50 g) · opcional'];
const LEGUMES = ['Legumes cozidos · à vontade (cenoura, chuchu, abobrinha, berinjela, beterraba, brócolis, quiabo, couve-flor, vagem)'];
const SALADA = ['Salada crua · à vontade (alface, rúcula, agrião, couve, acelga, repolho, tomate, pepino, cenoura, rabanete)'];
// Cada item: [opções] (a 1ª é a do plano; as outras são as trocas que a Laura deu)
const PLANOS = {
  1300: [ // plano oficial da Laura (PDF emitido em 09/12/2026 às 23h12)
    { n: 'Pré-treino', i: [['Banana · 1 un (70 g)']] },
    { n: 'Café da manhã', i: [['Flocos de milho (seco) · 20 g', 'Pão de forma integral · 1 fatia (25 g)'], ['Ovo · 2 un (100 g)', 'Queijo minas frescal · 2 fatias médias (60 g)'], FRUTAS], obs: 'A fruta pode ser no café ou no meio da manhã.' },
    { n: 'Almoço', i: [PROT13, CARBO[1500], FEIJAO, LEGUMES, SALADA] },
    { n: 'Lanche · sanduíche natural', i: [['Pão de forma integral · 2 fatias (50 g)'], ['Frango cozido desfiado · 3 colh. de sopa (60 g)', 'Carne magra cozida · 50 g'], ['Requeijão light · 1 colh. de sopa rasa (15 g)', 'Queijo minas · 10 g', 'Queijo muçarela · 10 g'], ['Salada · à vontade (alface, rúcula, agrião, tomate, cenoura)'], FRUTAS] },
    { n: 'Jantar', i: [PROT13, CARBO[1300], FEIJAO, LEGUMES, SALADA] }
  ],
  1500: [
    { n: 'Pré-treino', i: [['Banana · 1 un (70 g)']] },
    { n: 'Café da manhã', i: [['Flocos de milho (seco) · 40 g', 'Pão de forma integral · 2 fatias (50 g)'], ['Ovo · 2 un (100 g)', 'Queijo minas frescal · 2 fatias médias (60 g)'], FRUTAS], obs: 'A fruta pode ser no café ou no meio da manhã.' },
    { n: 'Almoço', i: [PROT, CARBO[1500], FEIJAO, LEGUMES, SALADA] },
    { n: 'Lanche · sanduíche natural', i: [['Pão de forma integral · 2 fatias (50 g)'], ['Frango cozido desfiado · 3 colh. de sopa (60 g)', 'Carne magra cozida · 50 g'], ['Requeijão light · 1 colh. de sopa cheia (30 g)', 'Queijo minas · 20 g', 'Queijo muçarela · 20 g'], ['Salada · à vontade (alface, rúcula, agrião, tomate, cenoura)'], FRUTAS] },
    { n: 'Jantar', i: [PROT, CARBO[1500], FEIJAO, LEGUMES, SALADA] }
  ],
  1700: [ // plano oficial da Laura (PDF emitido em 09/12/2026 às 23h07)
    { n: 'Pré-treino', i: [['Banana · 1 un (70 g)']] },
    { n: 'Café da manhã', i: [['Flocos de milho (seco) · 40 g', 'Pão de forma integral · 2 fatias (50 g)'], ['Ovo · 3 un (150 g)', 'Queijo minas frescal · 3 fatias médias (90 g)'], FRUTAS], obs: 'A fruta pode ser no café ou no meio da manhã.' },
    { n: 'Almoço', i: [PROT17, CARBO[1700], ['Feijão carioca cozido · 1 concha (100 g) · opcional'], LEGUMES, SALADA] },
    { n: 'Lanche · sanduíche natural', i: [['Pão de forma integral · 2 fatias (50 g)'], ['Frango cozido desfiado · 3 colh. de sopa (60 g)', 'Carne magra cozida · 50 g'], ['Requeijão light · 1 colh. de sopa cheia (30 g)', 'Queijo minas · 20 g', 'Queijo muçarela · 20 g'], ['Salada · à vontade (alface, rúcula, agrião, tomate, cenoura)'], FRUTAS] },
    { n: 'Jantar', i: [PROT17, CARBO[1700], FEIJAO, LEGUMES, SALADA] }
  ]
};
export const hojeVencida = () => hojeK() >= VERSAO.troca;
export const plano = kcal => PLANOS[kcal] || null;

// ---------- sugestão de faixa ----------
const idade = p => p?.nascimento ? Math.floor((Date.now() - new Date(p.nascimento)) / 31557600000) : null;
const SAUDE_IND = /diabetes|card[ií]ac|m[eé]dico disse/i;
export function sugerir(p) {
  if (!p) return { erro: 'sem ficha' };
  const id = idade(p);
  if (p.gestacao === 'gravida' || p.gestacao === 'pos_parto') return { individual: true, motivo: p.gestacao === 'gravida' ? 'gestante' : 'pós-parto' };
  if (id != null && id < 18) return { individual: true, motivo: 'menor de idade' };
  const sd = (p.saude || []).find(x => SAUDE_IND.test(x)); if (sd) return { individual: true, motivo: sd.toLowerCase() };
  // 10/12 (regra da Laura, "regra de bolso"): 20 a 25 kcal por kg, média 22–23 → peso × 22,5. Faixa mais perto (empate vai pra de cima).
  const peso = +p.peso_kg; if (!peso) return { erro: 'falta o peso na ficha' };
  const alvo = peso * KCAL_KG;
  let kcal = FAIXAS[0]; for (const f of FAIXAS) if (Math.abs(f - alvo) <= Math.abs(kcal - alvo)) kcal = f;
  return { kcal, alvo: Math.round(alvo), peso, fora: alvo > 1850 || alvo < 1150 };
}

// ---------- guardado no celular ----------
const hojeK = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function lerDia(LS) { return (LS.get('nutri', {}) || {})[hojeK()] || []; }
function gravarDia(LS, arr) { const t = LS.get('nutri', {}) || {}; t[hojeK()] = arr; const ks = Object.keys(t).sort().slice(-14), o = {}; ks.forEach(k => o[k] = t[k]); LS.set('nutri', o); }
const trocas = LS => LS.get('nutriTroca', {}) || {};
// 12/12 (Márcia): sem abreviação na tela ("1 un" → "1 unidade", "3 colh. de sopa" → "3 colheres de sopa")
const extenso = x => String(x).replace(/(\d+|½)\s*un\b\.?/g, (m, n) => n + (n === '1' || n === '½' ? ' unidade' : ' unidades')).replace(/(\d+|½)\s*colh\.?/g, (m, n) => n + (n === '1' || n === '½' ? ' colher' : ' colheres')).replace(/\bcolh\.\s?/g, 'colher ');
const nomeRef = n => n === 'Pré-treino' ? t('Antes do treino (pré-treino)') : t(n);

const waLaura = p => `https://wa.me/${LAURA.wa}?text=${encodeURIComponent(`Oi, Laura! Sou ${String(p?.nome || '').split(' ')[0]}, aluna do Igor (Nutri do Time). Queria saber sobre o plano alimentar individual.`)}`;
// 10/12: o Igor quer a dieta aparecendo pra todas na hora. Sem faixa escolhida no painel, vale a sugestão da ficha
// (individual -> 0; ficha incompleta -> 1500, o plano base da Laura). O que o Igor escolher no painel sempre ganha.
export function faixaDe(p) {
  if (p?.nutri_kcal != null) return p.nutri_kcal;
  const s = sugerir(p); return s.individual ? 0 : s.kcal || 1500;
}
const temPlano = p => !!PLANOS[faixaDe(p)];

// ---------- card do Início ----------
export function cardHtml(p, LS, esc) {
  const fx = faixaDe(p);
  if (fx === 0) return `<div class="card nutri-card"><b style="font-size:0.9375rem">🥗 ${t('Nutri do Time')}</b><p class="muted">${t('Pro seu caso, o melhor é um plano feito só pra você com a nutri do time, a {x}.', { x: esc(LAURA.nome.split(' ')[0]) })}</p><a class="btn ghost sm" style="margin-top:8px" href="${waLaura(p)}" target="_blank" rel="noopener">${t('Falar com a Laura')}</a></div>`;
  if (!temPlano(p)) return '';
  const feitas = lerDia(LS).filter(Boolean).length, tot = PLANOS[fx].length;
  return `<button class="card nutri-card" data-go="nutri" style="text-align:left;border:1px solid var(--line);color:var(--fg);width:100%"><div class="row between"><b style="font-size:0.9375rem">🥗 ${t('Seu plano alimentar')}</b><span class="pill">${t('{n} calorias', { n: fx })}</span></div>
  <p class="muted">${feitas ? t('{a} de {b} refeições hoje', { a: feitas, b: tot }) + (feitas === tot ? ' · ' + t('dia completo 🧡') : '') : t('Toca pra ver as refeições de hoje e as trocas')}</p>
  <div class="row" style="gap:4px;margin-top:6px">${Array.from({ length: tot }, (_, i) => `<i class="dot ${i < feitas ? 'on' : ''}"></i>`).join('')}</div></button>`;
}

// ---------- tela da aluna ----------
export function tela(p, LS, { render, go, $, $$, esc }) {
  if (!temPlano(p)) {
    render(`<div class="view fx"><div class="topbar"><button class="back" id="nVolta">‹ ${t('Voltar')}</button></div><h1>${t('Nutri do Time')}</h1>
    ${faixaDe(p) === 0 ? `<div class="card"><p>${t('Pro seu caso, o melhor é um plano feito só pra você com a nutri do time, a {x}.', { x: esc(LAURA.nome.split(' ')[0]) })}</p><a class="btn" style="margin-top:10px" href="${waLaura(p)}" target="_blank" rel="noopener">${t('Falar com a Laura')}</a></div>`
      : `<div class="card"><p>${t('Seu plano alimentar ainda não foi liberado. O Igor libera pelo painel, com base na sua ficha.')}</p></div>`}</div>`, 'home');
    $('#nVolta').onclick = () => go('home'); return;
  }
  const kcal = faixaDe(p), M = PLANOS[kcal]; let aberto = null;
  const desenha = () => {
    const feito = lerDia(LS), tr = trocas(LS), n = feito.filter(Boolean).length;
    render(`<div class="view fx nutri"><div class="topbar"><button class="back" id="nVolta">‹ ${t('Voltar')}</button><span class="pill on">${t('{n} calorias', { n: kcal })}</span></div>
    <div><p class="muted">${t('Nutri do Time')}</p><h1>${t('Seu plano de hoje')}</h1></div>
    <div class="card row" style="gap:12px;align-items:center"><div class="nutri-av">LG</div><div style="flex:1;min-width:0"><b>${esc(LAURA.nome)}</b><p class="muted small">${t('Nutricionista')} · ${esc(LAURA.crn)} · ${t('cardápio de {p}', { p: esc(VERSAO.periodo) })}</p></div></div>
    ${p?.nutri_kcal == null ? `<p class="muted small">${(s => s.kcal && !s.erro ? t('Cardápio-base do time pra quem pesa uns {p} kg ({k} calorias por dia). Quer um ajuste só seu? Fala com a Laura lá embaixo.', { p: Math.round(s.peso), k: kcal }) : t('Esse é o cardápio-base do time (1500 calorias por dia). Completa seu peso na ficha, no Perfil, pra ver a faixa certa pra você.'))(sugerir(p))}</p>` : '' /* 12/12 (Júlia): de onde saiu o número */}
    <div><div class="row between small"><span>${t('Refeições feitas')}</span><b style="color:var(--accent-t)">${t('{a} de {b}', { a: n, b: M.length })}</b></div><div class="nutri-bar"><i style="width:${Math.round(n / M.length * 100)}%"></i></div></div>
    ${M.map((m, a) => `<div class="card nutri-ref ${feito[a] ? 'ok' : ''}"><div class="row between" style="gap:8px"><b style="font-size:1rem">${esc(nomeRef(m.n))}</b><button class="nutri-ck" data-ref="${a}" aria-pressed="${feito[a] ? 'true' : 'false'}" aria-label="${esc(nomeRef(m.n))}">${feito[a] ? '✓ ' + t('Feito') : '✓ ' + t('Comi')}</button></div>
      ${m.i.map((o, b) => { const k = `${a}-${b}`, ix = (tr[k] || 0) % o.length; return `<div class="nutri-it"><span>${esc(extenso(o[ix]))}</span>${o.length > 1 ? `<button class="nutri-sw" data-tr="${k}" aria-expanded="${aberto === k}">↻ ${t('trocar')} <span class="small">(${o.length})</span></button>` : ''}</div>${aberto === k ? `<div class="nutri-op" role="group">${o.map((x, j) => `<button class="${j === ix ? 'on' : ''}" data-op="${k}" data-j="${j}">${j === ix ? '✓ ' : ''}${esc(extenso(x))}${j === 0 ? ` <span class="muted small">· ${t('do plano')}</span>` : ''}</button>`).join('')}</div>` : ''}`; }).join('')}
      ${m.obs ? `<p class="muted small" style="margin-top:6px">${esc(m.obs)}</p>` : ''}</div>`).join('')}
    <p class="muted small center">${t('Toca em "✓ Comi" quando fizer a refeição. Os itens com "trocar" têm substituições equivalentes: toca e escolhe. Marcar é só pra você acompanhar: não mexe nos seus pontos.')}</p>
    <button class="btn ghost" id="nPdf">📄 ${t('Baixar pra imprimir')}</button><p class="muted small center" id="nPdfMsg" hidden></p>
    <a class="btn ghost" href="${waLaura(p)}" target="_blank" rel="noopener">${t('Quer um plano só seu? Falar com a Laura')}</a></div>`, 'home');
    $('#nVolta').onclick = () => history.state && history.length > 1 ? history.back() : go('home');
    $$('[data-ref]').forEach(b => b.onclick = () => { const f = lerDia(LS); f[+b.dataset.ref] = !f[+b.dataset.ref]; gravarDia(LS, f); desenha(); });
    // 19/12 (Bia): uma mensagem só (antes empilhava "Sem internet" e não sumia depois de baixar) e diz quando salvou
    const msgPdf = x => { const el = $('#nPdfMsg'); if (!el) return; el.textContent = x || ''; el.hidden = !x; };
    $('#nPdf').onclick = async e => { const b = e.currentTarget, tr2 = trocas(LS); b.disabled = true; b.textContent = t('Gerando PDF…'); msgPdf('');
      const lento = setTimeout(() => msgPdf(t('Internet lenta: na 1ª vez baixa o gerador de PDF (uns 150 KB). Espera um pouquinho…')), 4000); let r;
      try { const m = await import('./pdf.js'); r = await m.gerarPdfCardapio({ titulo: `Meu cardápio · ${kcal} calorias`, subtitulo: `Nutri do Time · ${LAURA.nome} (${LAURA.crn}) · ${VERSAO.periodo}`,
        refeicoes: M.map((r, a) => ({ n: nomeRef(r.n), obs: r.obs, itens: r.i.map((o, k) => extenso(o[(tr2[`${a}-${k}`] || 0) % o.length]) + (o.length > 1 ? `  (ou: ${o.filter((_, j) => j !== (tr2[`${a}-${k}`] || 0) % o.length).map(extenso).join('; ')})` : '')) })),
        rodape: 'Igor Sousa Team · Nutri do Time. As trocas entre parênteses são equivalentes.' }); clearTimeout(lento); msgPdf(r === 'download' ? t('PDF salvo ✓ Tá na pasta Downloads (ou Arquivos, no iPhone).') : ''); }
      catch { clearTimeout(lento); msgPdf(navigator.onLine === false ? t('Sem internet: na 1ª vez o PDF precisa de sinal pra baixar o gerador. Depois funciona sem.') : t('Não consegui gerar o PDF agora. Tenta de novo em um minutinho.')); }
      if (b.isConnected) { b.disabled = false; b.textContent = '📄 ' + t('Baixar pra imprimir'); } };
    // ↻ trocar abre as opções equivalentes (a atual marcada, a do plano indicada) em vez de trocar às cegas (19/12, Márcia)
    $$('[data-tr]').forEach(b => b.onclick = () => { aberto = aberto === b.dataset.tr ? null : b.dataset.tr; const y = b.getBoundingClientRect().top; desenha(); const nb = $(`[data-tr="${b.dataset.tr}"]`); if (nb) window.scrollBy(0, nb.getBoundingClientRect().top - y); });
    $$('[data-op]').forEach(b => b.onclick = () => { const tt = trocas(LS); tt[b.dataset.op] = +b.dataset.j; LS.set('nutriTroca', tt); aberto = null; const y = b.closest('.nutri-ref')?.getBoundingClientRect().top; desenha(); });
  };
  desenha();
}

// ---------- painel do Igor ----------
// lista: alunas ativas do painel ({id,nome}); fichas: Map id -> ficha (anamneses) com nutri_kcal
export function painel(lista, fichas, { overlay, closeOverlay, $, $$, esc, toast, salvar }) {
  const rot = v => v == null ? '—' : v === 0 ? 'Individual (Laura)' : v + ' kcal';
  const linhas = lista.map(a => { const f = fichas.get(a.id), s = sugerir(f), atual = f?.nutri_kcal ?? null; return { a, f, s, atual, sug: s.individual ? 0 : s.kcal ?? null }; });
  const pend = linhas.filter(l => l.atual == null && l.sug != null);
  const vencida = hojeVencida();
  const opc = (l) => `<select class="input" data-nk="${l.a.id}" style="min-height:40px;width:auto">${[['', `Automático (${l.sug === 0 ? 'individual' : (l.sug ?? 1500) + ' kcal'})`], ['1300', '1300 kcal'], ['1500', '1500 kcal'], ['1700', '1700 kcal'], ['0', 'Individual (Laura)']].map(([v, t]) => `<option value="${v}" ${String(l.atual ?? '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;margin-top:20px;max-width:760px">
    <div class="row between"><h2>Nutri do Time</h2><button class="btn ghost sm" id="c" style="width:auto">Fechar</button></div>
    <p class="muted">Cardápio da Laura de ${esc(VERSAO.periodo)}. A sugestão é a regra da Laura: peso × 22,5 kcal (20 a 25 kcal/kg), na faixa mais perto. Desde 10/12 toda aluna já vê o plano da sugestão (automático). Se escolher outra faixa aqui, a sua escolha vale.</p>
    ${vencida ? '<p class="pill warn" style="align-self:flex-start">Já passou dos 3 meses: pede o cardápio novo pra Laura</p>' : ''}
    ${pend.length ? `<button class="btn" id="todas">Liberar as ${pend.length} sugestões que faltam</button>` : '<p class="muted small">Todas com sugestão já estão liberadas.</p>'}
    <input class="input" id="nb" placeholder="Buscar aluna" autocomplete="off">
    <div id="nl" style="display:flex;flex-direction:column;gap:6px">${linhas.map(l => `<div class="linhacard nl" data-nome="${esc(l.a.nome.toLowerCase())}" style="align-items:center;gap:8px;flex-wrap:wrap"><span style="flex:1;min-width:160px"><b>${esc(l.a.nome)}</b><span class="muted small" style="display:block">${l.s.individual ? `sugestão: individual (${esc(l.s.motivo)})` : l.s.erro ? esc(l.s.erro) : `sugestão: ${l.s.kcal} kcal · ${l.s.peso} kg × 22,5 = ~${l.s.alvo}${l.s.fora ? ' · fora das faixas, confere' : ''}`}</span></span>${opc(l)}</div>`).join('')}</div>
  </div></div>`);
  $('#c').onclick = closeOverlay;
  const nb = $('#nb'); nb.oninput = () => { const q = nb.value.toLowerCase().trim(); $$('#nl .nl').forEach(r => r.hidden = !r.dataset.nome.includes(q)); };
  const grava = async (id, v) => { await salvar(id, v); const f = fichas.get(id); if (f) f.nutri_kcal = v; };
  $$('[data-nk]').forEach(s => s.onchange = async () => { const v = s.value === '' ? null : +s.value; s.disabled = true; try { await grava(s.dataset.nk, v); toast(`Salvo: ${rot(v)} ✓`); } catch (e) { toast('Não salvou: ' + (e?.message || e), true); } s.disabled = false; });
  const bt = $('#todas'); if (bt) bt.onclick = async () => { bt.disabled = true; bt.textContent = 'Liberando…'; let ok = 0; for (const l of pend) { try { await grava(l.a.id, l.sug); ok++; } catch {} } toast(`${ok} planos liberados ✓`); painel(lista, fichas, { overlay, closeOverlay, $, $$, esc, toast, salvar }); };
}
