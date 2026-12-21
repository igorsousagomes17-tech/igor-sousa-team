// Painel do Igor › Presencial (21/12): aulas do dia, encaixe na vaga que abriu, alunos e fechamento do mês (migração 046)
import { $, $$, esc, toast, overlay, closeOverlay, traduzErro } from './ui.js';

export const PESO = { marcada: 0, dada: 1, desmarcou: 1, avisou: 0.5, igor: 0 };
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
const reais = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const vaga = a => ['desmarcou', 'avisou', 'igor'].includes(a.status);
const vale = a => ['marcada', 'dada'].includes(a.status);
const erro = e => toast(/fetch|network/i.test(e?.message || '') ? 'Sem internet: não salvou. Tenta de novo.' : e?.code === '42P01' || e?.code === 'PGRST205' ? 'Falta ligar o banco do Presencial.' : /vaga|aluno/.test(e?.message || '') ? e.message : traduzErro(e), true);

// Contas de um aluno no mês: feitas (com peso), ainda marcadas e quantas faltam agendar pra fechar o contratado
export function conta(al, aulas) {
  const m = aulas.filter(x => x.aluno_id === al.id), feitas = m.reduce((s, x) => s + PESO[x.status], 0), marcadas = m.filter(x => x.status === 'marcada').length;
  return { feitas, marcadas, repor: al.tipo === 'mensal' && al.aulas_mes ? Math.max(0, Math.floor(al.aulas_mes - feitas - marcadas)) : 0, cobrar: al.valor == null ? null : al.tipo === 'por_aula' ? feitas * al.valor : +al.valor };
}

let aba = 'dia', dia = null, mes = null, avisouAgenda = false;

export async function montarPresencial(el, db) {
  const P = db.presencial; let alunos = [], aulas = [];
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
    el.innerHTML = `<div class="row" style="gap:8px" role="group" aria-label="Presencial">${[['dia', 'Aulas'], ['alunos', 'Alunos'], ['mes', 'Fechamento']].map(([k, t]) => `<button class="pill big-pill ${aba === k ? 'on' : ''}" style="min-height:44px;flex:1" data-pra="${k}" aria-pressed="${aba === k}">${t}</button>`).join('')}</div>
      <p class="muted small" id="prAg" ${avisouAgenda ? '' : 'hidden'}>A agenda do Google ainda não recebeu as últimas mudanças. Aqui no app tá tudo salvo.</p><div id="prC" style="display:flex;flex-direction:column;gap:12px"><p class="muted">Carregando…</p></div>`;
    $$('[data-pra]', el).forEach(b => b.onclick = () => { aba = b.dataset.pra; desenhar(); });
    await corpo();
  }
  async function corpo() {
    const c = $('#prC', el), qual = aba, ref = aba === 'mes' ? mes : dia;
    try { const r = await Promise.all([P.alunos(), P.aulas(mes1(ref), mesFim(ref))]); if (!vivo() || aba !== qual || ref !== (aba === 'mes' ? mes : dia)) return; [alunos, aulas] = r; }
    catch (e) { if (vivo()) { c.innerHTML = '<p class="muted">Não deu pra carregar agora.</p><button class="btn ghost sm" id="prDn">Tentar de novo</button>'; $('#prDn', c).onclick = corpo; erro(e); } return; }
    ({ dia: telaDia, alunos: telaAlunos, mes: telaMes })[aba](c);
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
    const x = al(a.aluno_id), k = conta(x, aulas), b = (st, t, cls = 'ghost') => `<button class="btn ${cls} sm" data-st="${st}" data-id="${a.id}">${t}</button>`;
    const quem = a.encaixe_de && al(aulas.find(y => y.id === a.encaixe_de)?.aluno_id).nome, cheio = aulas.find(y => y.encaixe_de === a.id && vale(y));
    const saldo = x.tipo === 'por_aula' ? `${num(k.feitas)} no mês · paga por aula` : x.aulas_mes ? `${num(k.feitas)} de ${x.aulas_mes} no mês` : `${num(k.feitas)} no mês`;
    return `<div class="card pr-a ${vaga(a) ? 'fora' : ''}" data-aula="${a.id}"><div class="pr-h">${hh(a.hora)}</div><div class="pr-t"><b>${esc(x.nome)}</b><span class="muted small">${saldo}${quem ? ` · encaixe no lugar de ${esc(quem)}` : ''}</span></div>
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
    // Primeiro quem tem aula pra repor; quem já treina nesse dia vai pro fim
    const lista = alunos.filter(x => x.ativo && !naHora.has(x.id)).map(x => ({ ...x, ...conta(x, aulas), noDia: aulas.find(y => y.aluno_id === x.id && y.dia === v.dia && vale(y)) }))
      .sort((a, b) => !!a.noDia - !!b.noDia || b.repor - a.repor || a.nome.localeCompare(b.nome));
    overlay(`<div class="modal" id="m"><div class="box" role="dialog" aria-label="Vaga aberta" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Vaga aberta</h2><p class="muted">${esc(al(v.aluno_id).nome)} saiu: ${quando}. Quer encaixar alguém?</p>
      <div class="pr-lista">${lista.map(x => `<div class="pr-c"><div><b>${esc(x.nome)}</b><span class="muted small">${x.noDia ? `já treina às ${hh(x.noDia.hora)} nesse dia` : x.repor ? `tem ${x.repor} pra repor no mês` : x.tipo === 'por_aula' ? 'paga por aula' : 'mês completo'}</span></div>
        ${x.whatsapp ? `<a class="btn wa sm" href="https://wa.me/55${x.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')}?text=${encodeURIComponent(`Oi ${x.nome.split(' ')[0]}! Abriu uma vaga ${quando}. Quer treinar nesse horário?`)}" target="_blank" rel="noopener">Chamar</a>` : ''}<button class="btn sm" data-enc="${x.id}">Encaixar</button></div>`).join('') || '<p class="muted">Nenhum outro aluno livre nesse horário.</p>'}</div>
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
      <div><label class="l" for="pfT">Como paga</label><select class="input" id="pfT"><option value="mensal">Mensalidade</option><option value="por_aula" ${x.tipo === 'por_aula' ? 'selected' : ''}>Por aula, no mês seguinte</option></select></div>
      <div class="grid2"><div><label class="l" for="pfV" id="pfVl"></label><input class="input" id="pfV" inputmode="decimal" value="${x.valor == null ? '' : num(x.valor)}"></div><div id="pfAb"><label class="l" for="pfA">Aulas por mês</label><input class="input" id="pfA" inputmode="numeric" value="${x.aulas_mes || ''}"></div></div>
      <div><label class="l">Dias e horários</label><div class="pr-dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="pill" data-dw="${d}">${DIAS[d]}</button>`).join('')}</div><div id="pfH"></div></div>
      <div><label class="l" for="pfI">Conta a partir de</label><input class="input" type="date" id="pfI" value="${x.inicio}"></div>
      ${x.id ? `<label class="row"><input type="checkbox" id="pfAt" ${x.ativo ? 'checked' : ''} style="width:22px;height:22px"> Treinando comigo</label>` : ''}
      <button class="btn" id="ok">Salvar</button><button class="btn ghost sm" id="c" style="width:100%">Cancelar</button></div></div>`);
    const tipo = () => { const pa = $('#pfT').value === 'por_aula'; $('#pfVl').textContent = pa ? 'Valor da aula' : 'Mensalidade'; $('#pfAb').hidden = pa; };
    const hor = () => { $$('[data-dw]').forEach(b => { const on = hs.some(h => h.dow === +b.dataset.dw); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); hs.sort((a, b) => (a.dow || 7) - (b.dow || 7) || a.hora.localeCompare(b.hora)); $('#pfH').innerHTML = hs.map((h, i) => `<label class="row between" style="margin-top:8px"><span>${DIAS[h.dow]}</span><input class="input" type="time" data-hi="${i}" value="${h.hora}" style="width:140px"></label>`).join(''); $$('[data-hi]').forEach(n => n.onchange = () => { hs[+n.dataset.hi].hora = n.value; }); };
    tipo(); hor(); $('#pfT').onchange = tipo; $('#c').onclick = closeOverlay;
    $$('[data-dw]').forEach(b => b.onclick = () => { const d = +b.dataset.dw; if (hs.some(h => h.dow === d)) { for (let i = hs.length - 1; i >= 0; i--) if (hs[i].dow === d) hs.splice(i, 1); } else hs.push({ dow: d, hora: hs[0]?.hora || '06:00' }); hor(); });
    $('#ok').onclick = async () => {
      const v = $('#pfV').value.trim().replace(/R\$|\s/g, ''), valor = v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v, pa = $('#pfT').value === 'por_aula', am = $('#pfA').value.trim();
      if (!$('#pfN').value.trim()) return toast('Coloca o nome.', true); if (valor && !(+valor >= 0)) return toast('Confere o valor.', true);
      if (!pa && am && !(/^\d+$/.test(am) && +am >= 1 && +am <= 60)) return toast('Aulas por mês: de 1 a 60.', true); if (hs.some(h => !h.hora)) return toast('Falta um horário.', true); if (!$('#pfI').value) return toast('Falta a data de início.', true);
      $('#ok').disabled = true;
      try { await P.salvar({ id: x.id || '', nome: $('#pfN').value.trim(), whatsapp: $('#pfW').value.trim(), tipo: $('#pfT').value, aulas_mes: pa ? '' : am, valor, inicio: $('#pfI').value, ativo: x.id ? $('#pfAt').checked : true, horarios: hs }); closeOverlay(); toast('Salvo ✓'); await corpo(); agenda(); }
      catch (e) { $('#ok').disabled = false; erro(e); }
    };
  }

  /* ---------- Fechamento ---------- */
  async function telaMes(c) {
    const m = mes; let pg; try { pg = await P.pagamentos(m); } catch (e) { return erro(e); } if (!vivo() || aba !== 'mes' || mes !== m) return;
    const hj = iso(new Date()), semMarcar = aulas.filter(x => x.status === 'marcada' && x.dia < hj).length;
    const lin = alunos.filter(x => (x.ativo && x.inicio <= mesFim(m)) || aulas.some(a => a.aluno_id === x.id)).map(x => ({ x, k: conta(x, aulas), p: pg.find(p => p.aluno_id === x.id) }));
    const tot = lin.reduce((s, l) => s + (l.p ? +l.p.valor : l.k.cobrar || 0), 0), rec = lin.reduce((s, l) => s + (l.p ? +l.p.valor : 0), 0);
    c.innerHTML = `<div class="row between"><button class="btn ghost sm" data-mm="-1" aria-label="Mês anterior">‹</button><b>${mesNome(m)}</b><button class="btn ghost sm" data-mm="1" aria-label="Próximo mês">›</button></div>
      <div class="grid2"><div class="card"><span class="muted small">Já pago</span><div class="pr-v">${reais(rec)}</div></div><div class="card"><span class="muted small">Falta receber</span><div class="pr-v">${reais(tot - rec)}</div></div></div>
      ${semMarcar ? `<p class="small" style="color:var(--warn)">${semMarcar === 1 ? '1 aula que já passou está' : semMarcar + ' aulas que já passaram estão'} sem marcar. A conta só fecha certo depois.</p>` : ''}
      <div class="card">${lin.map(({ x, k, p }) => `<div class="pr-f"><div><b>${esc(x.nome)}</b><span class="muted small">${num(k.feitas)}${x.tipo === 'mensal' && x.aulas_mes ? ` de ${x.aulas_mes}` : ''} ${k.feitas === 1 && x.tipo !== 'mensal' ? 'aula' : 'aulas'}${x.tipo === 'por_aula' ? ` · cobra em ${dt(mesMais(m, 1)).toLocaleDateString('pt-BR', { month: 'long' })}` : ''}</span></div><b>${p ? reais(p.valor) : k.cobrar == null ? 'sem valor' : reais(k.cobrar)}</b><button class="btn ${p ? 'ghost' : ''} sm" data-pg="${x.id}" ${!p && !k.cobrar ? 'disabled' : ''}>${p ? 'Pago ✓' : 'Recebi'}</button></div>`).join('') || '<p class="muted">Nenhum aluno nesse mês.</p>'}</div>`;
    $$('[data-mm]', c).forEach(b => b.onclick = () => { mes = mesMais(mes, +b.dataset.mm); corpo(); });
    $$('[data-pg]', c).forEach(b => b.onclick = async () => { const l = lin.find(y => y.x.id === b.dataset.pg); b.disabled = true; try { if (l.p) await P.desfazerPago(l.x.id, m); else await P.pagar(l.x.id, m, l.k.cobrar); toast(l.p ? 'Pagamento desfeito.' : `${l.x.nome}: ${reais(l.k.cobrar)} recebido ✓`); corpo(); } catch (e) { b.disabled = false; erro(e); } });
  }

  await desenhar();
  P.gerar().then(async () => { if (vivo() && aba === 'dia' && !$('#overlay').innerHTML) await corpo(); agenda(); }).catch(() => {});
}
