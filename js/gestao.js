// Gestão das alunas (23/12, itens 1 a 6 da comparação com o MFit): avisos, pagamentos, retenção,
// evolução de carga, anotações e aniversários. Só o painel do Igor carrega este arquivo.
import { $, $$, esc, toast, overlay, closeOverlay } from './ui.js';

const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const p2 = n => String(n).padStart(2, '0');
const isoL = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const br = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
const nome1 = n => String(n || '').trim().split(' ')[0];
const wa = (num, txt) => `https://wa.me/55${String(num || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')}?text=${encodeURIComponent(txt)}`;
const reais = v => v == null ? '–' : (+v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const diasAte = iso => Math.round((new Date(iso + 'T12:00') - new Date(isoL(new Date()) + 'T12:00')) / 864e5);
const falta = e => /PGRST20|does not exist|schema cache|Could not find/i.test((e?.code || '') + ' ' + (e?.message || '')) ? 'Essa parte ainda não foi ligada no servidor.' : 'Não carregou agora. Confere a internet e tenta de novo.';
const caixa = html => `<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box gs-box">${html}</div></div>`;

// ---------- Aniversários: os próximos 7 dias ----------
export function aniversarios(lista, hoje = new Date(), dias = 7) {
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 12);
  return lista.filter(a => a.nascimento).map(a => {
    const [, m, d] = a.nascimento.split('-').map(Number), no = y => { const x = new Date(y, m - 1, d, 12); return x.getMonth() === m - 1 ? x : new Date(y, 1, 28, 12); }; // 29/02 em ano comum = 28/02
    let x = no(h.getFullYear()); if (x < h) x = no(h.getFullYear() + 1);
    return { ...a, em: Math.round((x - h) / 864e5), dia: isoL(x) };
  }).filter(a => a.em <= dias).sort((a, b) => a.em - b.em);
}
// 31/12: quem faz hoje fica à vista; o resto da semana recolhido
const anivLinhas = l => l.map(a => `<div class="linhacard"><span class="emp"><b>${esc(a.nome)}</b><span class="muted small" style="display:block">${a.em === 0 ? 'é hoje!' : a.em === 1 ? 'amanhã' : `em ${a.em} dias`} · ${br(a.dia)}</span></span>${a.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${wa(a.whatsapp, `${nome1(a.nome)}, feliz aniversário! 🎉 Muita saúde e bora pra mais um ano de treino 🚀`)}" target="_blank" rel="noopener">Dar parabéns</a>` : ''}</div>`).join('');
export const blocoAniversarios = l => { if (!l.length) return ''; const hoje = l.filter(a => a.em === 0), outros = l.filter(a => a.em !== 0);
  return `<section class="bloco" id="anivers">${hoje.length ? `<h3>🎂 Aniversário hoje</h3>${anivLinhas(hoje)}` : ''}${outros.length ? `<details class="gr"><summary><h3>🎂 Aniversários da semana <span class="pill">${outros.length}</span></h3></summary>${anivLinhas(outros)}</details>` : ''}</section>`; };

// ---------- Retenção ----------
export const CLASSES = [['abandono', 'Abandono', '30 dias ou mais sem treinar'], ['risco', 'Em risco', 'de 4 a 29 dias sem treinar'], ['oscilando', 'Oscilando', '3 dias parada, ou treinando menos que o combinado'], ['recuperada', 'Recuperada', 'voltou depois de 10 dias ou mais parada'], ['engajada', 'Engajada', 'no ritmo'], ['nunca', 'Não começou', 'nenhum treino no app ainda']];
// semanas = 8 números, a última é a dos últimos 7 dias. meta = dias por semana da anamnese dela.
export function classe({ dias, semanas = [], maior_pausa = 0, meta = 3 }) {
  if (dias == null) return 'nunca'; if (dias >= 30) return 'abandono'; if (dias >= 4) return 'risco'; // 31/12: mesma régua do Hoje você precisa
  if (maior_pausa >= 10) return 'recuperada'; if (dias >= 3) return 'oscilando';
  const m = (semanas.at(-1) + semanas.at(-2)) / 2; return m >= Math.min(3, meta || 3) * 0.66 ? 'engajada' : 'oscilando';
}
let filtroR = 'risco';
export async function telaRetencao(el, { db, alunas, protegidas, abrirPerfil, avisar }) {
  let r; try { r = await db.admin.retencao(); } catch (e) { el.innerHTML = `<p class="muted">${falta(e)}</p>`; return; }
  const por = new Map(alunas.map(a => [a.id, a]));
  const l = r.filter(x => por.has(x.id)).map(x => { const a = por.get(x.id), dias = !x.ultimo ? null : a.dias_sem_treinar != null && a.dias_sem_treinar < 999 ? a.dias_sem_treinar : Math.floor((Date.now() - new Date(x.ultimo)) / 864e5);
    return { ...x, a, dias, media: (x.semanas.slice(-4).reduce((s, n) => s + n, 0) / 4), cl: protegidas.has(x.id) && dias != null && dias < 30 ? 'engajada' : classe({ dias, semanas: x.semanas, maior_pausa: x.maior_pausa, meta: a.dias_semana }), prot: protegidas.has(x.id) }; });
  const n = Object.fromEntries(CLASSES.map(([k]) => [k, l.filter(x => x.cl === k).length]));
  if (!n[filtroR]) filtroR = (CLASSES.find(([k]) => n[k]) || CLASSES[0])[0];
  const sem = [0, 1, 2, 3, 4, 5, 6, 7].map(i => l.filter(x => x.semanas[i] > 0).length), mx = Math.max(1, ...sem);
  function desenha() {
    const [k, tit, exp] = CLASSES.find(c => c[0] === filtroR), ls = l.filter(x => x.cl === k).sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0) || a.a.nome.localeCompare(b.a.nome, 'pt-BR'));
    el.innerHTML = `<p class="muted">Só você vê essas cores. As alunas não sabem em qual estão.</p>
      <div class="gs-cls">${CLASSES.map(([c, t]) => `<button class="gs-cl c-${c} ${c === k ? 'on' : ''}" data-cl="${c}" aria-pressed="${c === k}"><b>${n[c]}</b><span>${t}</span></button>`).join('')}</div>
      <div class="card"><b>Alunas que treinaram, por semana</b><div class="gs-bars">${sem.map((v, i) => `<div><b>${v}</b><i style="height:${Math.round(v / mx * 64) + 3}px${i === 7 ? ';background:var(--accent)' : ''}"></i><span>${i === 7 ? 'agora' : `-${7 - i}`}</span></div>`).join('')}</div><p class="muted small">"agora" = últimos 7 dias. -1 = a semana antes dessa.</p></div>
      <div class="row between"><div><h3 style="margin:0">${tit}</h3><p class="muted small">${exp}</p></div>${ls.length ? `<button class="btn sm" style="width:auto" id="gsAv">Avisar ${ls.length === 1 ? 'ela' : 'as ' + ls.length}</button>` : ''}</div>
      <div class="card">${ls.map(x => `<div class="r gs-r"><div><button class="nome-link" data-rp="${x.id}">${esc(x.a.nome)}</button><span>${x.dias == null ? 'sem treino no app' : x.dias === 0 ? 'treinou hoje' : pl(x.dias, 'dia', 'dias') + ' sem treinar'}${x.dias == null ? '' : ` · média ${x.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x por semana`}${x.prot ? ' · 🛡️ semana protegida' : ''}</span></div>${x.a.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${wa(x.a.whatsapp, msg(x))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>`).join('') || '<p class="muted">Ninguém aqui.</p>'}</div>`;
    $$('[data-cl]', el).forEach(b => b.onclick = () => { filtroR = b.dataset.cl; desenha(); });
    $$('[data-rp]', el).forEach(b => b.onclick = () => abrirPerfil(b.dataset.rp));
    const av = $('#gsAv', el); if (av) av.onclick = () => avisar(ls.map(x => x.id), tit);
  }
  const msg = x => x.cl === 'nunca' ? `Oi, ${nome1(x.a.nome)}! Vi que você ainda não fez nenhum treino no app novo. Conseguiu entrar? Se travou em alguma coisa me fala que eu te ajudo 💪`
    : x.cl === 'engajada' || x.cl === 'recuperada' ? `${nome1(x.a.nome)}, tô vendo seus treinos aqui. É isso aí, bora bora 🚀` : `Oi, ${nome1(x.a.nome)}! Vi aqui que faz uns dias que você não treina. Tá tudo bem? Me fala o que tá precisando que a gente ajusta 💪`;
  desenha();
}

// ---------- Avisos no celular ----------
const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export function proxima(dias, hora, agora = new Date()) {
  const [h, m] = hora.split(':').map(Number);
  for (let i = 0; i <= 7; i++) { const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i, h, m); if (dias.includes(d.getDay()) && d > agora) return d.toISOString(); }
  return null;
}
export async function telaAvisos(el, { db, alunas, filtros, inicial = null }) {
  el.innerHTML = '<p class="muted">Carregando…</p>';
  let av, alc = null; try { [av, alc] = await Promise.all([db.admin.avisos(), db.admin.avisosAlcance().catch(() => null)]); } catch (e) { el.innerHTML = `<p class="muted">${falta(e)}</p>`; return; }
  const ativas = alunas.filter(a => a.ativa), com = alc && new Set(alc), dh = s => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
  const desenha = () => {
    const prog = av.filter(a => a.proximo_em), foi = av.filter(a => !a.proximo_em).slice(0, 15);
    const linha = a => `<div class="r gs-r"><div><b>${esc(a.titulo)}</b><span>${esc(a.corpo)}</span><span class="small">${esc(a.para_txt)}${a.proximo_em ? (a.dias?.length ? ` · toda ${a.dias.map(d => DS[d]).join(', ')} às ${String(a.hora).slice(0, 5)}` : ` · ${dh(a.proximo_em)}`) : ` · ${a.ultimo_em ? 'enviado ' + dh(a.ultimo_em) : 'parado'}${a.alcance != null ? ` · chegou pra ${pl(a.alcance, 'aluna', 'alunas')}` : ''}`}</span></div><button class="btn ghost sm" style="width:auto" data-del="${a.id}">${a.proximo_em ? 'Cancelar' : 'Apagar'}</button></div>`;
    el.innerHTML = `<button class="btn" id="avNovo">Criar aviso</button>
      ${com ? `<p class="muted small">${pl(com.size, 'aluna está', 'alunas estão')} com aviso ligado, de ${ativas.length} ativas. As outras não recebem no celular.</p>` : ''}
      ${prog.length ? `<h3>Programados</h3><div class="card">${prog.map(linha).join('')}</div>` : ''}
      ${foi.length ? `<h3>Enviados</h3><div class="card">${foi.map(linha).join('')}</div>` : ''}
      <div class="card"><b>Já saem sozinhos</b><p class="muted small">Sua resposta num feedback, recado novo e treino novo. Das 22h às 7h eles esperam e chegam às 7h.</p></div>`;
    $('#avNovo', el).onclick = () => form();
    $$('[data-del]', el).forEach(b => b.onclick = async () => { if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Certeza?'; return; } b.disabled = true; try { await db.admin.avisoApagar(b.dataset.del); av = av.filter(a => a.id !== b.dataset.del); desenha(); } catch (e) { b.disabled = false; toast(falta(e), true); } });
  };
  function form(ids = null, rot = null) {
    let para = ids ? 'esc' : 'todas', quando = 'ja'; const sel = new Set(ids || []), dias = new Set([1]);
    const amanha = isoL(new Date(Date.now() + 864e5));
    overlay(caixa(`<div class="row between"><h2>Novo aviso</h2><button class="btn ghost sm" id="c" style="width:auto">Fechar</button></div>
      <label class="campo">Título<input class="input" id="avT" maxlength="60" placeholder="Ex.: Bora treinar 💪"></label>
      <label class="campo">Mensagem<textarea class="input" id="avC" maxlength="180" rows="3" placeholder="Curto: é o que aparece na tela do celular"></textarea></label>
      <span class="l">Pra quem</span><div class="chips" id="avP"></div><p class="muted small" id="avN"></p><div id="avL" hidden><input class="input" id="avQ" placeholder="Buscar aluna" autocomplete="off"><div class="gs-lista" id="avLi">${ativas.map(a => `<label data-n="${esc(a.nome.toLowerCase())}"><input type="checkbox" value="${a.id}" ${sel.has(a.id) ? 'checked' : ''}> ${esc(a.nome)}${com && !com.has(a.id) ? ' <span class="muted small">sem aviso ligado</span>' : ''}</label>`).join('')}</div></div>
      <span class="l">Quando</span><div class="chips" id="avW"></div>
      <div id="avD" class="grid2" hidden><label class="campo">Dia<input class="input" type="date" id="avDia" value="${amanha}"></label><label class="campo">Hora<input class="input" type="time" id="avH" value="08:00"></label></div>
      <div id="avR" class="chips" hidden></div>
      <button class="btn" id="avOk">Enviar agora</button>`));
    const F = [['todas', 'Todas', () => true], ...filtros, ['esc', rot || 'Escolher', null]];
    const quem = () => para === 'esc' ? ativas.filter(a => sel.has(a.id)) : ativas.filter(F.find(f => f[0] === para)[2]);
    const pinta = () => {
      $('#avP').innerHTML = F.map(([k, t]) => `<button class="pill big-pill ${k === para ? 'on' : ''}" data-p="${k}" aria-pressed="${k === para}">${esc(t)}</button>`).join('');
      $('#avW').innerHTML = [['ja', 'Agora'], ['ag', 'Agendar'], ['rep', 'Toda semana']].map(([k, t]) => `<button class="pill big-pill ${k === quando ? 'on' : ''}" data-w="${k}" aria-pressed="${k === quando}">${t}</button>`).join('');
      $('#avR').innerHTML = DS.map((d, i) => `<button class="pill big-pill ${dias.has(i) ? 'on' : ''}" data-d="${i}" aria-pressed="${dias.has(i)}">${d}</button>`).join('');
      $('#avL').hidden = para !== 'esc'; $('#avD').hidden = quando === 'ja'; $('#avDia').closest('label').hidden = quando !== 'ag'; $('#avR').hidden = quando !== 'rep';
      const q = quem(); $('#avN').textContent = `${pl(q.length, 'aluna', 'alunas')}${com ? `, ${q.filter(a => com.has(a.id)).length} com aviso ligado` : ''}`;
      $('#avOk').textContent = quando === 'ja' ? `Enviar agora pra ${q.length}` : 'Programar';
      $$('[data-p]').forEach(b => b.onclick = () => { para = b.dataset.p; pinta(); }); $$('[data-w]').forEach(b => b.onclick = () => { quando = b.dataset.w; pinta(); });
      $$('[data-d]').forEach(b => b.onclick = () => { const d = +b.dataset.d; dias.has(d) ? dias.delete(d) : dias.add(d); pinta(); });
    };
    pinta(); $('#c').onclick = closeOverlay;
    $$('#avLi input').forEach(i => i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); pinta(); });
    $('#avQ').oninput = e => { const q = e.target.value.toLowerCase().trim(); $$('#avLi label').forEach(x => x.hidden = !x.dataset.n.includes(q)); };
    $('#avOk').onclick = async () => {
      const titulo = $('#avT').value.trim(), corpo = $('#avC').value.trim(), q = quem(), b = $('#avOk'), h = $('#avH').value, ds = [...dias].sort();
      if (!titulo || !corpo) return toast('Coloca o título e a mensagem.', true); if (!q.length) return toast('Escolhe pelo menos uma aluna.', true);
      let em = new Date().toISOString(); if (quando !== 'ja' && !h) return toast('Coloca a hora.', true);
      if (quando === 'ag') { const d = new Date($('#avDia').value + 'T' + h); if (isNaN(d) || d <= new Date()) return toast('Essa hora já passou.', true); em = d.toISOString(); }
      if (quando === 'rep') { if (!ds.length) return toast('Escolhe os dias.', true); em = proxima(ds, h); }
      b.disabled = true; b.textContent = quando === 'ja' ? 'Enviando…' : 'Salvando…';
      const f = F.find(x => x[0] === para), row = { titulo, corpo, para: para === 'todas' ? null : q.map(a => a.id), para_txt: para === 'todas' ? 'Todas' : para === 'esc' && !rot ? (q.length <= 3 ? q.map(a => nome1(a.nome)).join(', ') : `${q.length} alunas`) : `${f[1]} (${q.length})`, dias: quando === 'rep' ? ds : null, hora: quando === 'rep' ? h : null, proximo_em: em };
      let novo; try { novo = await db.admin.avisoCriar(row); } catch (e) { b.disabled = false; pinta(); return toast(falta(e), true); }
      let n = null; if (quando === 'ja') { try { n = (await db.admin.avisosEnviar())?.resultado?.[novo.id] ?? null; } catch { /* o servidor manda sozinho em até 5 min */ } }
      closeOverlay(); toast(quando !== 'ja' ? 'Aviso programado ✓' : n == null ? 'Salvo ✓ Sai em até 5 minutos.' : `Chegou pra ${pl(n, 'aluna', 'alunas')} ✓`);
      try { av = await db.admin.avisos(); } catch {} desenha();
    };
  }
  desenha(); if (inicial) form(inicial.ids, inicial.rot);
}

// ---------- Pagamentos ----------
const PLANOS = { planilha: 'Planilha', mensal: 'Mensal', trimestral: 'Trimestral', black: 'Black Friday', outro: 'Outro' };
const brA = d => `${br(d)}/${d.slice(0, 4)}`; // Black Friday vai até 2028: precisa do ano
export function situacao(s) { if (!s) return 'sem'; if (s.status === 'isenta') return 'isenta'; if (s.status === 'cancelada') return 'cancelada'; if (s.status === 'atrasada') return 'atrasada'; if (!s.vence) return 'sem'; const d = diasAte(s.vence); return d < 0 ? 'atrasada' : d <= 7 ? 'vencendo' : 'dia'; }
const SIT = { atrasada: ['Atrasada', 'warn'], vencendo: ['Vencendo', 'warn'], cancelada: ['Cancelada', 'warn'], dia: ['Em dia', 'good'], isenta: ['Não paga', ''], sem: ['Fora da Kiwify', ''] };
export const seloPg = s => { const [t, c] = SIT[situacao(s)]; return `<span class="pill ${c}">${t}</span>`; };
const linhaPg = s => !s || situacao(s) === 'sem' ? 'ainda não paga pela Kiwify' : s.status === 'isenta' ? 'não paga' : `${PLANOS[s.plano]} ${reais(s.valor)}${s.vence ? ` · ${s.plano === 'black' ? (diasAte(s.vence) < 0 ? 'valeu até' : 'vale até') : diasAte(s.vence) < 0 ? 'venceu' : 'vence'} ${brA(s.vence)}` : ''}`;
let filtroP = null;
export async function telaPagamentos(el, { db, alunas }) {
  let m, log; try { [m, log] = await Promise.all([db.admin.assinaturas(), db.admin.pagosDesde(isoL(new Date()).slice(0, 7) + '-01')]); } catch (e) { el.innerHTML = `<p class="muted">${falta(e)}</p>`; return; }
  const por = new Map(m.map(s => [s.aluna_id, s])), ORD = ['atrasada', 'cancelada', 'vencendo', 'sem', 'dia', 'isenta'];
  const desenha = () => {
    const l = alunas.filter(a => a.ativa || por.has(a.id)).map(a => ({ a, s: por.get(a.id), k: situacao(por.get(a.id)) })), n = k => l.filter(x => x.k === k).length;
    if (!filtroP || !n(filtroP)) filtroP = ORD.find(n) || 'sem';
    const ls = l.filter(x => x.k === filtroP).sort((x, y) => (x.s?.vence || '').localeCompare(y.s?.vence || '') || x.a.nome.localeCompare(y.a.nome, 'pt-BR'));
    el.innerHTML = `<div class="grid2"><div class="card"><span class="muted small">Recebido no mês</span><div class="gs-v">${reais(log.reduce((s, x) => s + +(x.valor || 0), 0))}</div></div><div class="card"><span class="muted small">Atrasado</span><div class="gs-v">${reais(l.filter(x => x.k === 'atrasada').reduce((s, x) => s + +(x.s.valor || 0), 0))}</div></div></div>
      <div class="chips">${ORD.filter(n).map(k => `<button class="pill big-pill ${k === filtroP ? 'on' : ''}" data-pf="${k}" aria-pressed="${k === filtroP}">${SIT[k][0]} (${n(k)})</button>`).join('')}</div>
      <div class="card">${ls.map(({ a, s, k }) => `<div class="r gs-r"><div><button class="nome-link" data-pe="${a.id}">${esc(a.nome)}</button><span>${linhaPg(s)}${a.ativa ? '' : ' · acesso pausado'}</span></div><span class="row" style="gap:6px;width:auto">${['atrasada', 'vencendo'].includes(k) && a.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${wa(a.whatsapp, k === 'atrasada' ? `Oi, ${nome1(a.nome)}! Sua consultoria venceu dia ${br(s.vence)}. Consegue acertar pra eu manter seu treino liberado? Qualquer coisa me fala 🧡` : s.plano === 'black' ? `Oi, ${nome1(a.nome)}! Seu plano da Black Friday vai até dia ${br(s.vence)}. Bora continuar? 🧡` : `Oi, ${nome1(a.nome)}! Passando pra lembrar que sua consultoria renova dia ${br(s.vence)} 🧡`)}" target="_blank" rel="noopener">Cobrar</a>` : ''}${k === 'sem' && a.whatsapp ? `<button class="btn wa sm" style="width:auto" data-pl="${a.id}">Mandar link</button>` : ''}<button class="btn ghost sm" style="width:auto" data-pe="${a.id}">Ver</button></span></div>`).join('') || '<p class="muted">Ninguém aqui.</p>'}</div>
      <p class="muted small">Tudo aqui vem da Kiwify. Atrasou não pausa ninguém sozinho: quem decide é você, em Acesso ao app no perfil dela.</p>`;
    $$('[data-pf]', el).forEach(b => b.onclick = () => { filtroP = b.dataset.pf; desenha(); });
    $$('[data-pe]', el).forEach(b => b.onclick = () => editarPg(alunas.find(a => a.id === b.dataset.pe), por.get(b.dataset.pe), db, s => { por.set(s.aluna_id, s); desenha(); }));
    $$('[data-pl]', el).forEach(b => b.onclick = () => mandarLink(alunas.find(a => a.id === b.dataset.pl)));
  };
  desenha();
}
// Quem ainda não paga pela Kiwify: escolhe o plano e o WhatsApp abre com o link (quem envia é o Igor). Links em config.js.
function mandarLink(a) {
  const K = window.ISTEAM_CONFIG?.KIWIFY_LINKS || {}, l = Object.keys(PLANOS).filter(k => K[k]);
  overlay(caixa(`<div class="row between"><h2>Link pra ${esc(nome1(a.nome))}</h2><button class="btn ghost sm" id="c" style="width:auto">Fechar</button></div>${l.length ? `<p class="muted">Qual plano ela vai pagar na Kiwify?</p>${l.map(k => `<a class="btn wa" href="${wa(a.whatsapp, `Oi, ${nome1(a.nome)}! Agora o pagamento da consultoria é todo pela Kiwify, no cartão ou Pix, e renova sozinho. É só entrar aqui: ${K[k]}\n\nUsa o mesmo e-mail do seu login no app, tá? Qualquer coisa me fala 🧡`)}" target="_blank" rel="noopener">${PLANOS[k]}</a>`).join('')}` : '<p class="muted">Os links dos planos da Kiwify ainda não foram colocados no app.</p>'}`));
  $('#c').onclick = closeOverlay;
}
export function editarPg(a, s, db, depois) {
  const v = s || { plano: a.plano === 'basico' ? 'planilha' : 'mensal', status: 'ativa' }, op = (o, x) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === x ? 'selected' : ''}>${t}</option>`).join('');
  overlay(caixa(`<div class="row between"><h2>${esc(a.nome)}</h2><button class="btn ghost sm" id="c" style="width:auto">Fechar</button></div>
    <div class="grid2"><label class="campo">Plano<select class="input" id="pgP">${op(PLANOS, v.plano)}</select></label><label class="campo">Situação<select class="input" id="pgS">${op({ ativa: 'Normal', atrasada: 'Atrasada', cancelada: 'Cancelada', isenta: 'Não paga (parceira, família)' }, v.status)}</select></label>
    <label class="campo">Valor (R$)<input class="input" id="pgV" inputmode="decimal" value="${v.valor == null ? '' : String(v.valor).replace('.', ',')}"></label><label class="campo">Vence em<input class="input" type="date" id="pgD" value="${v.vence || ''}"></label></div>
    <p class="muted small">Isso vem da Kiwify sozinho a cada pagamento. Mexe aqui só pra corrigir ou marcar quem não paga.</p>
    <button class="btn" id="pgOk">Salvar</button><div id="pgH"></div>`));
  $('#c').onclick = closeOverlay;
  if (s) db.admin.pagosDe(a.id).then(l => { const h = $('#pgH'); if (h && l.length) h.innerHTML = `<b>Pagamentos</b>${l.map(x => `<div class="row between small" style="padding:6px 0;border-top:1px solid var(--line)"><span>${br(x.pago_em)}/${x.pago_em.slice(0, 4)}</span><b>${reais(x.valor)}</b></div>`).join('')}`; }).catch(() => {});
  $('#pgOk').onclick = async () => {
    const t = $('#pgV').value.trim().replace(/R\$|\s/g, ''), valor = t ? +(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) : null, st = $('#pgS').value, vence = $('#pgD').value || null;
    if (valor != null && !(valor >= 0)) return toast('Confere o valor.', true); if (st === 'ativa' && !vence) return toast('Coloca quando vence.', true);
    const row = { aluna_id: a.id, plano: $('#pgP').value, valor, vence, status: st }, b = $('#pgOk'); b.disabled = true;
    try { await db.admin.salvarAssinatura(row); closeOverlay(); toast('Salvo ✓'); depois?.(row); } catch (e) { b.disabled = false; toast(falta(e), true); }
  };
}

// ---------- Perfil da aluna: cargas, anotação e pagamento ----------
export async function abaCargas(el, db, id) {
  let l; try { l = await db.admin.cargasDe(id); } catch (e) { el.innerHTML = `<p class="muted">${falta(e)}</p>`; return; } if (!el.isConnected) return;
  l = l.map(x => ({ ...x, dias: x.dias.map(d => ({ ...d, kg: +d.kg })).filter(d => d.kg > 0) })).filter(x => x.dias.length);
  if (!l.length) { el.innerHTML = '<p class="muted">Ela ainda não anotou carga em nenhum treino.</p>'; return; }
  const kg = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }), dif = x => x.dias.at(-1).kg - x.dias[0].kg;
  const sobe = l.filter(x => dif(x) > 0).length;
  el.innerHTML = `<p class="muted">Maior carga de cada dia, últimos 6 meses. ${sobe ? `<b style="color:var(--fg)">Subiu em ${pl(sobe, 'exercício', 'exercícios')}.</b>` : ''}</p>${l.length > 8 ? '<input class="input" id="cgQ" placeholder="Buscar exercício" autocomplete="off">' : ''}
    <div class="gs-cg">${l.map((x, i) => { const d = dif(x), u = x.dias.at(-1); return `<details class="pa-treino" data-n="${esc(x.nome.toLowerCase())}" data-i="${i}"><summary><span><b>${esc(x.nome)}</b><span class="muted small">${pl(x.dias.length, 'dia', 'dias')} · último ${br(u.dia)}</span></span><span class="gs-kg"><b>${kg(u.kg)} kg</b>${x.dias.length > 1 ? `<span class="${d > 0 ? 'sobe' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d ? kg(Math.abs(d)) + ' kg' : 'igual'}</span>` : ''}</span></summary><div class="gs-graf"></div></details>`; }).join('')}</div>`;
  $$('details', el).forEach(d => d.ontoggle = () => { const g = $('.gs-graf', d); if (d.open && !g.innerHTML) g.innerHTML = grafico(l[+d.dataset.i].dias, kg); });
  $('details', el).open = true;
  const q = $('#cgQ', el); if (q) q.oninput = () => { const s = q.value.toLowerCase().trim(); $$('details', el).forEach(d => d.hidden = !d.dataset.n.includes(s)); };
}
function grafico(dias, kg) {
  const tab = `<div class="gs-tab">${[...dias].reverse().slice(0, 8).map(d => `<div><span class="muted">${br(d.dia)}</span><b>${kg(d.kg)} kg × ${esc(d.reps ?? '–')}</b></div>`).join('')}</div>`;
  if (dias.length < 2) return tab;
  const W = 320, H = 120, t = dias.map(d => +new Date(d.dia)), k = dias.map(d => d.kg), t0 = t[0], t1 = t.at(-1), mn = Math.min(...k), mx = Math.max(...k), f = mx - mn || 1;
  const X = v => 30 + (v - t0) / (t1 - t0 || 1) * (W - 60), Y = v => 90 - (v - mn) / f * 60, pt = dias.map((d, i) => [X(t[i]), Y(k[i])]);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Carga de ${kg(k[0])} kg para ${kg(k.at(-1))} kg"><polyline points="${pt.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${pt.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="var(--accent)"/>`).join('')}
    <text x="30" y="${Y(k[0]) - 10}" text-anchor="middle">${kg(k[0])}</text><text x="${W - 30}" y="${Y(k.at(-1)) - 10}" text-anchor="middle">${kg(k.at(-1))}</text><text x="30" y="114" text-anchor="middle" class="d">${br(dias[0].dia)}</text><text x="${W - 30}" y="114" text-anchor="middle" class="d">${br(dias.at(-1).dia)}</text></svg>${tab}`;
}
export async function blocoPerfil(el, db, a) {
  const [nt, sg] = await Promise.allSettled([db.admin.notaDe(a.id), db.admin.assinaturaDe(a.id)]); if (!el.isConnected) return;
  if (nt.status === 'rejected' && sg.status === 'rejected') { el.innerHTML = ''; return; }
  let nota = nt.value || '', s = sg.value || null;
  const desenha = () => {
    el.innerHTML = `${sg.status === 'fulfilled' ? `<button class="linhacard" id="bpPg"><span style="text-align:left"><b>Pagamento</b><span class="muted small" style="display:block">${linhaPg(s)}</span></span>${seloPg(s)}</button>` : ''}
      ${nt.status === 'fulfilled' ? `<div class="gs-nota"><div class="row between"><b>Anotações <span class="muted small">só você vê</span></b><button class="btn ghost sm" id="bpN" style="width:auto">${nota ? 'Editar' : 'Anotar'}</button></div>${nota ? `<p>${esc(nota)}</p>` : ''}</div>` : ''}`;
    const g = $('#bpPg', el); if (g) g.onclick = () => editarPg(a, s, db, () => {});
    const n = $('#bpN', el); if (n) n.onclick = () => {
      const box = $('.gs-nota', el); box.innerHTML = `<b>Anotações <span class="muted small">só você vê</span></b><textarea class="input" id="bpT" rows="5" maxlength="4000" placeholder="Ex.: joelho direito, academia do prédio, viaja em janeiro">${esc(nota)}</textarea><div class="row" style="gap:8px"><button class="btn ghost sm" id="bpC" style="flex:1">Cancelar</button><button class="btn sm" id="bpS" style="flex:1">Salvar</button></div>`;
      $('#bpT', el).focus(); $('#bpC', el).onclick = desenha;
      $('#bpS', el).onclick = async () => { const t = $('#bpT', el).value.trim(); $('#bpS', el).disabled = true; try { await db.admin.salvarNota(a.id, t); nota = t; desenha(); toast('Anotado ✓'); } catch (e) { $('#bpS', el).disabled = false; toast(falta(e), true); } };
    };
  };
  desenha();
}
