// Painel do Igor › Presencial (21/12): aulas do dia, encaixe na vaga que abriu, alunos e fechamento do mês (migração 046)
import { $, $$, esc, toast, overlay, closeOverlay, traduzErro } from './ui.js';

const ROT = { dada: 'Dada', desmarcou: 'Desmarcou em cima · conta 1', avisou: 'Avisou antes · conta 0,5', igor: 'Você desmarcou · não conta' };
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const z = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const dt = s => new Date(s + 'T12:00');
const mais = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const mes1 = s => s.slice(0, 7) + '-01';
const mesFim = s => { const d = dt(mes1(s)); d.setMonth(d.getMonth() + 1); d.setDate(0); return iso(d); };
const mesMais = (s, n) => { const d = dt(mes1(s)); d.setMonth(d.getMonth() + n); return iso(d); };
const mesNome = s => dt(s).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const hh = h => { const [a, b] = h.split(':'); return +a + 'h' + (b === '00' ? '' : b); };
const num = n => String(n).replace('.', ',');
const qt = n => `${num(n)} aula${n > 1 ? 's' : ''}`;
const reais = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "1.080,00" → 1080 · vazio ou inválido → NaN
const nBr = t => { const v = String(t).trim().replace(/R\$|\s/g, ''); return v === '' ? NaN : +(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v); };
const vaga = a => ['desmarcou', 'avisou', 'igor'].includes(a.status);
const vale = a => ['marcada', 'dada'].includes(a.status);
const erro = e => toast(/fetch|network/i.test(e?.message || '') ? 'Sem internet: não salvou. Tenta de novo.' : e?.code === '42P01' || e?.code === 'PGRST205' ? 'Falta ligar o banco do Presencial.' : /vaga|aluno/.test(e?.message || '') ? e.message : traduzErro(e), true);

// Conta do aluno: pacote pago antes (saldo desce até zerar) ou por aula, paga depois (saldo negativo = o que falta pagar)
export function conta(al, saldos) {
  const s = saldos.find(x => x.aluno_id === al.id) || {}, saldo = +(s.pagas || 0) - +(s.feitas || 0), pos = al.tipo === 'por_aula', deve = pos ? Math.max(0, -saldo) : 0;
  const nunca = !pos && !+(s.pagas || 0), cobrar = pos ? deve > 0 : saldo <= 0;
  const txt = pos ? (deve ? `${qt(deve)} pra cobrar` : 'nada pra cobrar') : nunca ? (saldo < 0 ? `ainda não pagou · fez ${qt(-saldo)}` : 'ainda não pagou') : saldo > 0 ? (saldo <= 1 ? 'última aula paga' : `restam ${qt(saldo)} pagas`) : saldo < 0 ? `acabou · passou ${qt(-saldo)}` : 'acabaram as aulas pagas';
  return { saldo, deve, pos, cobrar, acabando: !pos && saldo > 0 && saldo <= 2, txt, valor: al.valor == null ? null : pos ? deve * al.valor : +al.valor };
}

const PESO = { dada: 1, desmarcou: 1, avisou: 0.5 };
const SIT = { dada: 'Aula feita', desmarcou: 'Desmarcou em cima da hora (conta 1)', avisou: 'Avisou antes (conta 0,5)' };
// "Débora e Elisa" fica inteiro; "Carlos Silva (ter e qui)" vira "Carlos"
export const chamar = n => { const s = n.replace(/\(.*?\)/g, '').trim(); return / e /.test(s) ? s : s.split(/\s+/)[0]; };
// Aulas do relatório: as do pacote atual (ou as que faltam cobrar), da mais antiga pra mais nova
export function aulasDoRelatorio(k, h) {
  const alvo = k.pos ? k.deve || +(h.ultimo?.aulas || 0) : h.ultimo ? +h.ultimo.aulas - k.saldo : -k.saldo, l = []; let soma = 0;
  for (const a of h.aulas) { if (soma >= alvo) break; soma += PESO[a.status]; l.push(a); }
  return { lista: l.reverse(), total: soma };
}
const wpp = n => { const d = String(n || '').replace(/\D/g, ''); return !d ? '' : d.length <= 11 ? '55' + d : d; };

let aba = 'dia', dia = null, mes = null, avisouAgenda = false;

export async function montarPresencial(el, db) {
  const P = db.presencial; let alunos = [], aulas = [], saldos = [];
  dia = dia || iso(new Date()); mes = mes || mes1(iso(new Date()));
  const al = id => alunos.find(x => x.id === id) || { nome: 'Aluno' };
  const vivo = () => el.isConnected;

  // Leva pra agenda do Google em segundo plano; se falhar, fica na fila e vai na próxima
  async function agenda() {
    try { let r; for (let i = 0; i < 6; i++) { r = await P.agenda(); if (!r?.pendentes || r.falhas || r.erro || r.configurado === false) break; }
      if (r?.configurado === false || r?.erro || r?.falhas) throw new Error('agenda');
    } catch { if (!avisouAgenda && vivo()) { avisouAgenda = true; const n = $('#prAg', el); if (n) n.hidden = false; } return; }
    avisouAgenda = false; const n = $('#prAg', el); if (n) n.hidden = true;
  }
  async function desenhar() {
    el.innerHTML = `<div class="row" style="gap:8px" role="group" aria-label="Presencial">${[['dia', 'Aulas'], ['alunos', 'Alunos'], ['pag', 'Pagamentos']].map(([k, t]) => `<button class="pill big-pill ${aba === k ? 'on' : ''}" style="min-height:44px;flex:1" data-pra="${k}" aria-pressed="${aba === k}">${t}</button>`).join('')}</div>
      <p class="muted small" id="prAg" ${avisouAgenda ? '' : 'hidden'}>A agenda do Google ainda não recebeu as últimas mudanças. Aqui no app tá tudo salvo.</p><div id="prC" style="display:flex;flex-direction:column;gap:12px"><p class="muted">Carregando…</p></div>`;
    $$('[data-pra]', el).forEach(b => b.onclick = () => { aba = b.dataset.pra; desenhar(); });
    await corpo();
  }
  async function corpo() {
    const c = $('#prC', el), qual = aba, ref = aba === 'pag' ? mes : dia;
    try { const r = await Promise.all([P.alunos(), P.aulas(mes1(ref), mesFim(ref)), P.saldos()]); if (!vivo() || aba !== qual || ref !== (aba === 'pag' ? mes : dia)) return; [alunos, aulas, saldos] = r; }
    catch (e) { if (vivo()) { c.innerHTML = '<p class="muted">Não deu pra carregar agora.</p><button class="btn ghost sm" id="prDn">Tentar de novo</button>'; $('#prDn', c).onclick = corpo; erro(e); } return; }
    ({ dia: telaDia, alunos: telaAlunos, pag: telaPag })[aba](c);
  }

  /* ---------- Aulas do dia ---------- */
  function telaDia(c) {
    const hj = iso(new Date()), doDia = aulas.filter(x => x.dia === dia), faltam = doDia.filter(x => x.status === 'marcada').length;
    const seg = mais(dia, -((dt(dia).getDay() + 6) % 7));
    c.innerHTML = `<div class="row between"><button class="btn ghost sm" data-ir="${mais(dia, -7)}" aria-label="Semana anterior">‹</button><b>${dia === hj ? 'Hoje, ' : ''}${dt(dia).toLocaleDateString('pt-BR', { weekday: dia === hj ? 'short' : 'long', day: 'numeric', month: 'short' })}</b><button class="btn ghost sm" data-ir="${mais(dia, 7)}" aria-label="Próxima semana">›</button></div>
      <div class="pr-sem">${[0, 1, 2, 3, 4, 5, 6].map(i => mais(seg, i)).map(d => `<button data-ir="${d}" class="${d === dia ? 'on' : ''} ${d === hj ? 'hj' : ''}" aria-pressed="${d === dia}">${DIAS[dt(d).getDay()]}<b>${+d.slice(8)}</b></button>`).join('')}</div>
      ${doDia.length ? `<p class="muted">${doDia.filter(vale).length} aulas${faltam ? ` · ${faltam} pra marcar` : ' · tudo marcado ✓'}</p>${doDia.map(cartao).join('')}` : `<div class="card"><p class="muted">${alunos.length ? 'Nenhuma aula nesse dia.' : 'Cadastra os alunos e os horários em Alunos que as aulas aparecem aqui sozinhas.'}</p></div>`}`;
    $$('[data-ir]', c).forEach(b => b.onclick = () => { dia = b.dataset.ir; corpo(); });
    $$('[data-st]', c).forEach(b => b.onclick = () => marcar(b));
    $$('[data-vaga]', c).forEach(b => b.onclick = () => encaixe(b.dataset.vaga));
    $$('[data-tr]', c).forEach(b => b.onclick = () => treino(b.dataset.tr));
  }
  function cartao(a) {
    const x = al(a.aluno_id), k = conta(x, saldos), b = (st, t, cls = 'ghost') => `<button class="btn ${cls} sm" data-st="${st}" data-id="${a.id}">${t}</button>`;
    const quem = a.encaixe_de && al(aulas.find(y => y.id === a.encaixe_de)?.aluno_id).nome, cheio = aulas.find(y => y.encaixe_de === a.id && vale(y));
    return `<div class="card pr-a ${vaga(a) ? 'fora' : ''}" data-aula="${a.id}"><div class="pr-h">${hh(a.hora)}</div><div class="pr-t"><b>${esc(x.nome)}</b><span class="muted small"${(k.cobrar && !k.pos) || k.acabando ? ' style="color:var(--warn)"' : ''}>${k.txt}${quem ? ` · encaixe no lugar de ${esc(quem)}` : ''}</span></div>
      ${a.status === 'marcada' ? `<div class="pr-b">${b('dada', 'Dada', '')}${b('desmarcou', 'Desmarcou em cima')}${b('avisou', 'Avisou antes')}</div><div class="pr-l">${a.encaixe_de ? `<button data-st="cancelada" data-id="${a.id}">Tirar encaixe</button>` : `<button data-st="igor" data-id="${a.id}">Eu desmarquei</button>`}</div>`
      : `<div class="pr-e"><span class="pill ${a.status === 'dada' ? 'good' : 'warn'}" style="white-space:normal">${ROT[a.status]}</span></div>${vaga(a) ? cheio ? `<p class="muted small pr-w">Vaga preenchida por ${esc(al(cheio.aluno_id).nome)} ✓</p>` : `<button class="btn sm pr-w" data-vaga="${a.id}">Encaixar aluno nessa vaga</button>` : ''}
        <div class="pr-l">${a.status === 'dada' ? `<button data-tr="${a.id}">${a.treino ? 'Ver treino anotado' : 'Anotar o treino'}</button>` : ''}<button data-st="marcada" data-id="${a.id}">Desfazer</button></div>`}</div>`;
  }
  async function marcar(b) {
    const { id, st } = b.dataset, irmaos = $$('button', b.closest('.pr-a')); irmaos.forEach(x => x.disabled = true);
    try { await P.marcar(id, st); } catch (e) { irmaos.forEach(x => x.disabled = false); return erro(e); }
    const y = scrollY; await corpo(); scrollTo(0, y); agenda();
    const a = aulas.find(x => x.id === id); if (a && vaga(a) && !aulas.some(x => x.encaixe_de === id && vale(x))) encaixe(id);
  }

  /* ---------- Vaga aberta: quem encaixar ---------- */
  function encaixe(id) {
    const v = aulas.find(x => x.id === id); if (!v) return;
    const quando = `${v.dia === iso(new Date()) ? 'hoje' : dt(v.dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'numeric' })} às ${hh(v.hora)}`;
    const naHora = new Set(aulas.filter(x => x.dia === v.dia && x.hora === v.hora).map(x => x.aluno_id));
    // Primeiro quem tem aula paga; quem já treina nesse dia vai pro fim
    const lista = alunos.filter(x => x.ativo && !naHora.has(x.id)).map(x => ({ ...x, k: conta(x, saldos), noDia: aulas.find(y => y.aluno_id === x.id && y.dia === v.dia && vale(y)) }))
      .sort((a, b) => !!a.noDia - !!b.noDia || (a.k.pos || a.k.cobrar) - (b.k.pos || b.k.cobrar) || a.nome.localeCompare(b.nome));
    overlay(`<div class="modal" id="m"><div class="box" role="dialog" aria-label="Vaga aberta" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Vaga aberta</h2><p class="muted">${esc(al(v.aluno_id).nome)} saiu: ${quando}. Quer encaixar alguém?</p>
      <div class="pr-lista">${lista.map(x => `<div class="pr-c"><div><b>${esc(x.nome)}</b><span class="muted small">${x.noDia ? `já treina às ${hh(x.noDia.hora)} nesse dia` : x.k.pos ? 'paga por aula' : x.k.txt}</span></div>
        ${x.whatsapp ? `<a class="btn wa sm" href="https://wa.me/${wpp(x.whatsapp)}?text=${encodeURIComponent(`Oi ${chamar(x.nome)}! Abriu uma vaga ${quando}. Quer treinar nesse horário?`)}" target="_blank" rel="noopener">Chamar</a>` : ''}<button class="btn sm" data-enc="${x.id}">Encaixar</button></div>`).join('') || '<p class="muted">Nenhum outro aluno livre nesse horário.</p>'}</div>
      <div class="row" style="gap:6px"><input class="input" id="prOut" maxlength="80" aria-label="Outra pessoa" placeholder="Outra pessoa (nome)"><button class="btn sm" id="prOutOk" style="flex:0 0 auto">Encaixar</button></div>
      <button class="btn ghost sm" id="c" style="width:100%">Deixar vago</button></div></div>`);
    $('#c').onclick = closeOverlay;
    // Quem não está cadastrado: entra na lista sem horário fixo, pagando por aula (o valor ele completa em Alunos)
    let novo = null;
    $('#prOutOk').onclick = async () => { const nome = $('#prOut').value.trim(), bt = $('#prOutOk'); if (!nome) return toast('Coloca o nome.', true); bt.disabled = true;
      try { if (!novo || novo.nome !== nome) novo = { nome, id: await P.salvar({ id: '', nome, whatsapp: '', tipo: 'por_aula', aulas_mes: '', valor: '', inicio: iso(new Date()), ativo: true, horarios: [] }) }; await P.encaixar(id, novo.id); closeOverlay(); toast(`${nome} ${quando} ✓`); await corpo(); agenda(); } catch (e) { bt.disabled = false; erro(e); } };
    $$('[data-enc]').forEach(b => b.onclick = async () => { $$('[data-enc]').forEach(x => x.disabled = true); try { await P.encaixar(id, b.dataset.enc); closeOverlay(); toast(`${al(b.dataset.enc).nome} ${quando} ✓`); await corpo(); agenda(); } catch (e) { $$('[data-enc]').forEach(x => x.disabled = false); erro(e); } });
  }
  function treino(id) {
    const a = aulas.find(x => x.id === id);
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>${esc(al(a.aluno_id).nome)}</h2><label class="l" for="prTx">O que treinou</label><textarea class="input" id="prTx" maxlength="2000" rows="6" placeholder="Ex.: 3x mesa flexora + puxada pronada">${esc(a.treino || '')}</textarea><button class="btn" id="ok">Salvar</button><button class="btn ghost sm" id="c" style="width:100%">Cancelar</button></div></div>`);
    $('#c').onclick = closeOverlay;
    $('#ok').onclick = async () => { $('#ok').disabled = true; try { await P.anotar(id, $('#prTx').value.trim()); closeOverlay(); toast('Treino anotado ✓'); corpo(); } catch (e) { $('#ok').disabled = false; erro(e); } };
  }

  /* ---------- Alunos ---------- */
  function telaAlunos(c) {
    const hor = x => [...x.presencial_horarios].sort((a, b) => (a.dow || 7) - (b.dow || 7)).map(h => `${DIAS[h.dow]} ${hh(h.hora)}`).join(' · ') || 'sem horário fixo';
    c.innerHTML = `<button class="btn" id="prN">Cadastrar aluno presencial</button><div class="lista">${[...alunos].sort((a, b) => b.ativo - a.ativo).map(x => `<button class="linhacard" data-al="${x.id}"><span style="display:block;text-align:left;min-width:0"><b>${esc(x.nome)}</b>${x.ativo ? '' : ' <span class="pill">parado</span>'}<span class="muted small" style="display:block">${hor(x)}</span>${x.valor == null || (x.tipo === 'mensal' && !x.aulas_mes) ? '<span class="small" style="display:block;color:var(--warn)">falta completar aulas ou valor</span>' : ''}</span><span class="muted">editar</span></button>`).join('')}</div>`;
    $('#prN', c).onclick = () => form(); $$('[data-al]', c).forEach(b => b.onclick = () => form(al(b.dataset.al)));
  }
  function form(x = { nome: '', tipo: 'mensal', ativo: true, inicio: iso(new Date()), presencial_horarios: [] }) {
    const hs = x.presencial_horarios.map(h => ({ dow: h.dow, hora: h.hora.slice(0, 5) }));
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>${x.id ? 'Editar aluno' : 'Novo aluno'}</h2>
      <div><label class="l" for="pfN">Nome</label><input class="input" id="pfN" maxlength="80" value="${esc(x.nome)}"></div>
      <div><label class="l" for="pfW">WhatsApp (opcional)</label><input class="input" id="pfW" inputmode="tel" value="${esc(x.whatsapp || '')}"></div>
      <div><label class="l" for="pfT">Como paga</label><select class="input" id="pfT"><option value="mensal">Pacote, paga antes</option><option value="por_aula" ${x.tipo === 'por_aula' ? 'selected' : ''}>Por aula, paga depois</option></select></div>
      <div class="grid2"><div><label class="l" for="pfV" id="pfVl"></label><input class="input" id="pfV" inputmode="decimal" value="${x.valor == null ? '' : num(x.valor)}"></div><div id="pfAb"><label class="l" for="pfA">Aulas do pacote</label><input class="input" id="pfA" inputmode="numeric" value="${x.aulas_mes || ''}"></div></div>
      <div class="pr-dias" id="pfP">${[12, 8, 4].map(n => `<button type="button" class="pill" data-pc="${n}">${n} aulas</button>`).join('')}</div>
      <div><label class="l">Dias e horários</label><div class="pr-dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="pill" data-dw="${d}">${DIAS[d]}</button>`).join('')}</div><div id="pfH"></div></div>
      <div><label class="l" for="pfI">Conta a partir de</label><input class="input" type="date" id="pfI" value="${x.inicio}"></div>
      ${x.id ? `<label class="row"><input type="checkbox" id="pfAt" ${x.ativo ? 'checked' : ''} style="width:22px;height:22px"> Treinando comigo</label>` : ''}
      <button class="btn" id="ok">Salvar</button><button class="btn ghost sm" id="c" style="width:100%">Cancelar</button></div></div>`);
    const tipo = () => { const pa = $('#pfT').value === 'por_aula'; $('#pfVl').textContent = pa ? 'Valor da aula' : 'Valor do pacote'; $('#pfAb').hidden = $('#pfP').hidden = pa; };
    const pac = () => $$('[data-pc]').forEach(b => { const on = b.dataset.pc === $('#pfA').value.trim(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    pac(); $('#pfA').oninput = pac; $$('[data-pc]').forEach(b => b.onclick = () => { $('#pfA').value = b.dataset.pc; pac(); });
    const hor = () => { $$('[data-dw]').forEach(b => { const on = hs.some(h => h.dow === +b.dataset.dw); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); hs.sort((a, b) => (a.dow || 7) - (b.dow || 7) || a.hora.localeCompare(b.hora)); $('#pfH').innerHTML = hs.map((h, i) => `<label class="row between" style="margin-top:8px"><span>${DIAS[h.dow]}</span><input class="input" type="time" data-hi="${i}" value="${h.hora}" style="width:140px"></label>`).join(''); $$('[data-hi]').forEach(n => n.onchange = () => { hs[+n.dataset.hi].hora = n.value; }); };
    tipo(); hor(); $('#pfT').onchange = tipo; $('#c').onclick = closeOverlay;
    $$('[data-dw]').forEach(b => b.onclick = () => { const d = +b.dataset.dw; if (hs.some(h => h.dow === d)) { for (let i = hs.length - 1; i >= 0; i--) if (hs[i].dow === d) hs.splice(i, 1); } else hs.push({ dow: d, hora: hs[0]?.hora || '06:00' }); hor(); });
    $('#ok').onclick = async () => {
      const vazio = !$('#pfV').value.trim(), nv = nBr($('#pfV').value), valor = vazio ? '' : String(nv), pa = $('#pfT').value === 'por_aula', am = $('#pfA').value.trim();
      if (!$('#pfN').value.trim()) return toast('Coloca o nome.', true); if (!vazio && !(nv >= 0)) return toast('Confere o valor.', true);
      if (!pa && am && !(/^\d+$/.test(am) && +am >= 1 && +am <= 60)) return toast('Aulas do pacote: de 1 a 60.', true); if (hs.some(h => !h.hora)) return toast('Falta um horário.', true); if (!$('#pfI').value) return toast('Falta a data de início.', true);
      $('#ok').disabled = true;
      try { await P.salvar({ id: x.id || '', nome: $('#pfN').value.trim(), whatsapp: $('#pfW').value.trim(), tipo: $('#pfT').value, aulas_mes: pa ? '' : am, valor, inicio: $('#pfI').value, ativo: x.id ? $('#pfAt').checked : true, horarios: hs }); closeOverlay(); toast('Salvo ✓'); await corpo(); agenda(); }
      catch (e) { $('#ok').disabled = false; erro(e); }
    };
  }

  /* ---------- Pagamentos ---------- */
  async function telaPag(c) {
    const m = mes; let rec; try { rec = await P.recebidos(m, mesFim(m)); } catch (e) { return erro(e); } if (!vivo() || aba !== 'pag' || mes !== m) return;
    const lin = alunos.map(x => ({ x, k: conta(x, saldos) })).filter(l => l.x.ativo || l.k.deve || l.k.saldo < 0);
    const linha = ({ x, k }) => `<div class="pr-f"><div><b>${esc(x.nome)}</b><span class="muted small">${k.txt}${!k.pos && x.aulas_mes ? ` · pacote de ${x.aulas_mes}` : ''}</span></div><b>${x.valor == null ? 'sem valor' : k.cobrar || !k.pos ? reais(k.valor) : ''}</b><button class="btn ${k.cobrar ? '' : 'ghost'} sm" data-rec="${x.id}">${k.cobrar ? 'Recebi' : 'Abrir'}</button>${k.cobrar && !/ainda não pagou$/.test(k.txt) ? `<button class="btn wa sm pr-w" data-rel="${x.id}">Relatório e cobrança</button>` : ''}</div>`;
    const bloco = (t, l, cls = '') => l.length ? `<div class="card ${cls}"><h3>${t} (${l.length})</h3>${l.map(linha).join('')}</div>` : '';
    const cob = lin.filter(l => l.k.cobrar), aca = lin.filter(l => !l.k.cobrar && l.k.acabando), dia1 = lin.filter(l => !l.k.cobrar && !l.k.acabando), tot = rec.reduce((s, r) => s + +r.valor, 0);
    c.innerHTML = `${bloco('Hora de cobrar', cob, 'pr-cob')}${bloco('Acabando', aca)}${bloco('Em dia', dia1)}${lin.length ? '' : '<div class="card"><p class="muted">Cadastra os alunos em Alunos.</p></div>'}
      <div class="row between"><button class="btn ghost sm" data-mm="-1" aria-label="Mês anterior">‹</button><b>${mesNome(m)}</b><button class="btn ghost sm" data-mm="1" aria-label="Próximo mês">›</button></div>
      <div class="card"><span class="muted small">Recebido no mês</span><div class="pr-v">${reais(tot)}</div>${rec.map(r => `<div class="pr-f"><div><b>${esc(al(r.aluno_id).nome)}</b><span class="muted small">${dt(r.pago_em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${qt(+r.aulas)}</span></div><b>${reais(r.valor)}</b><button class="btn ghost sm" data-dr="${r.id}">Desfazer</button></div>`).join('')}</div>`;
    $$('[data-mm]', c).forEach(b => b.onclick = () => { mes = mesMais(mes, +b.dataset.mm); corpo(); });
    $$('[data-rec]', c).forEach(b => b.onclick = () => receber(b.dataset.rec));
    $$('[data-rel]', c).forEach(b => b.onclick = () => relatorio(b.dataset.rel));
    // Desfazer pede um segundo toque: tira dinheiro e aulas do aluno
    $$('[data-dr]', c).forEach(b => b.onclick = async () => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Certeza?'; return; } b.disabled = true; try { await P.desfazerRecebido(b.dataset.dr); toast('Recebimento desfeito.'); corpo(); } catch (e) { b.disabled = false; erro(e); } });
  }
  // Relatório: mensagem pronta que abre na conversa do aluno, ou PDF pelo compartilhar do celular. Quem envia é sempre o Igor.
  async function relatorio(id) {
    const x = al(id), k = conta(x, saldos); let h; try { h = await P.historico(id); } catch (e) { return erro(e); }
    const { lista, total } = aulasDoRelatorio(k, h); if (!lista.length) return toast('Ainda não tem aula marcada pra esse aluno.', true);
    const d = (s, o) => dt(s).toLocaleDateString('pt-BR', o).replace('.', ''), curto = s => `${d(s, { day: '2-digit', month: '2-digit' })} ${d(s, { weekday: 'short' })}`;
    const fecho = !k.cobrar ? '' : k.valor ? k.pos ? `Total: ${reais(k.valor)}` : `Próximo pacote: ${x.aulas_mes ? qt(x.aulas_mes) + ', ' : ''}${reais(k.valor)}` : '';
    const msg = [`Oi ${chamar(x.nome)}! ${k.cobrar ? 'Fechamos' : 'Até aqui foram'} ${qt(total)} 💪 Segue o resumo:`, '', ...lista.map(a => `${curto(a.dia)}: ${a.status === 'dada' ? (a.treino ? a.treino.replace(/\s*\n\s*/g, ', ').slice(0, 90) : 'treino feito') : SIT[a.status].toLowerCase()}`), ...(k.pos || k.cobrar ? [] : ['', `Ainda ${k.saldo === 1 ? 'resta' : 'restam'} ${qt(k.saldo)}.`]), ...(fecho ? ['', fecho, `Pode me mandar o comprovante por aqui 🧡`] : [])].join('\n');
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>${esc(x.nome)}</h2><label class="l" for="rlT">Mensagem (pode editar)</label><textarea class="input" id="rlT" rows="11">${esc(msg)}</textarea>
      ${x.whatsapp ? '' : '<p class="small" style="color:var(--warn)">Sem número no cadastro: o WhatsApp vai pedir pra você escolher a conversa.</p>'}${k.cobrar && x.valor == null ? '<p class="small" style="color:var(--warn)">Sem valor no cadastro: a cobrança não entrou na mensagem.</p>' : ''}
      <a class="btn wa" id="rlW" target="_blank" rel="noopener">${x.whatsapp ? 'Abrir na conversa' : 'Abrir o WhatsApp'}</a><button class="btn ghost" id="rlP">Compartilhar PDF</button><button class="btn ghost sm" id="c" style="width:100%">Fechar</button></div></div>`);
    const link = () => { $('#rlW').href = `https://wa.me/${wpp(x.whatsapp)}?text=${encodeURIComponent($('#rlT').value)}`; }; link(); $('#rlT').oninput = link; $('#c').onclick = closeOverlay;
    $('#rlP').onclick = async () => { const b = $('#rlP'); b.disabled = true; b.textContent = 'Gerando PDF…';
      try { const { gerarPdfAulas } = await import('./pdf.js'); const r = await gerarPdfAulas({ nome: x.nome, periodo: `${d(lista[0].dia, { day: '2-digit', month: '2-digit' })} a ${d(lista.at(-1).dia, { day: '2-digit', month: '2-digit', year: 'numeric' })}`, total: `${qt(total)} no período`, linhas: lista.map(a => ({ dia: curto(a.dia), situacao: SIT[a.status], treino: a.treino })), fecho }); if (r === 'download') toast('PDF salvo ✓ Tá em Downloads.'); }
      catch { toast('Não deu pra gerar o PDF agora. Tenta de novo.', true); } if (b.isConnected) { b.disabled = false; b.textContent = 'Compartilhar PDF'; } };
  }
  function receber(id) {
    const x = al(id), k = conta(x, saldos), n0 = k.pos ? k.deve || '' : x.aulas_mes || '';
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>${esc(x.nome)}</h2><p class="muted">${k.txt}</p>
      <div class="grid2"><div><label class="l" for="rcA">${k.pos ? 'Aulas pagas' : 'Aulas do pacote'}</label><input class="input" id="rcA" inputmode="decimal" value="${n0 && num(n0)}"></div><div><label class="l" for="rcV">Valor</label><input class="input" id="rcV" inputmode="decimal" value="${k.valor ? num(k.valor.toFixed(2)) : ''}"></div></div>
      <div><label class="l" for="rcD">Dia que pagou</label><input class="input" type="date" id="rcD" value="${iso(new Date())}"></div>
      <button class="btn" id="ok">Recebi</button>
      ${k.pos ? '' : `<details><summary class="muted">Acertar o saldo sem pagamento</summary><p class="muted small" style="margin:8px 0">Pra quem já estava no meio do pacote. Quantas aulas pagas ainda tem?</p><div class="row" style="gap:6px"><input class="input" id="rcS" inputmode="decimal" aria-label="Aulas pagas que ainda tem"><button class="btn ghost sm" id="rcSok" style="flex:0 0 auto">Acertar</button></div></details>`}
      <button class="btn ghost sm" id="rcRel" style="width:100%">Relatório das aulas</button>
      <button class="btn ghost sm" id="c" style="width:100%">Fechar</button></div></div>`);
    $('#rcRel').onclick = () => relatorio(id);
    $('#c').onclick = closeOverlay;
    if (k.pos && x.valor != null) $('#rcA').oninput = () => { const n = nBr($('#rcA').value); if (n > 0) $('#rcV').value = num((n * x.valor).toFixed(2)); };
    const grava = async (b, r, msg) => { b.disabled = true; try { await P.receber({ aluno_id: id, ...r }); closeOverlay(); toast(msg); corpo(); } catch (e) { b.disabled = false; erro(e); } };
    const meia = n => n >= 0 && n <= 200 && Number.isInteger(n * 2);
    $('#ok').onclick = () => { const n = nBr($('#rcA').value), v = nBr($('#rcV').value); if (!(n > 0 && meia(n))) return toast('Confere as aulas.', true); if (!(v > 0)) return toast('Confere o valor.', true); if (!$('#rcD').value) return toast('Falta o dia.', true); grava($('#ok'), { aulas: n, valor: v, pago_em: $('#rcD').value }, `${x.nome}: ${reais(v)} recebido ✓`); };
    if ($('#rcSok')) $('#rcSok').onclick = () => { const n = nBr($('#rcS').value); if (!meia(n)) return toast('Coloca quantas aulas ainda tem.', true); if (n === k.saldo) return toast('O saldo já é esse.'); grava($('#rcSok'), { aulas: n - k.saldo, valor: 0, acerto: true }, `${x.nome}: saldo acertado ✓`); };
  }

  await desenhar();
  P.gerar().then(async () => { if (vivo() && aba === 'dia' && !$('#overlay').innerHTML) await corpo(); agenda(); }).catch(() => {});
}
