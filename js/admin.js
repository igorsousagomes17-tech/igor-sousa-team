// Painel do Igor
import { saudeTrava, saudeCuidado } from './desafio.js';
import { $, $$, esc, toast, overlay, closeOverlay, fmtData, campoSenha, traduzErro } from './ui.js';
import * as N from './nutri.js'; // Nutri do Time (09/12)
import * as G from './gestao.js'; // avisos, pagamentos, retenção, cargas, anotações, aniversários (23/12)
import { construtor, montarExercicios, montarModelos, hojeStr as hojeIso, somaFim, somaDias, brDia, camposDatas, ligarDatas } from './biblioteca.js';

const C = window.ISTEAM_CONFIG;
const msgInativa = (nome, dias) => (d => d >= new Date('2027-01-05T03:00:00Z') && d < new Date('2027-01-18T03:00:00Z'))(new Date()) /* crítico 27/12: 2ª semana de janeiro, sem cobrança */
  ? `Oi ${nome.split(' ')[0]}! Passando pra te dar um empurrãozinho: essa é a semana que mais gente larga o treino de janeiro, e você não vai ser uma delas 💪 Faz o Express de 25 min hoje que já conta. Me fala se precisar ajustar alguma coisa!`
  : `Oi ${nome.split(' ')[0]}! Vi aqui que faz ${dias} dias que você não treina. Tá acontecendo alguma coisa? Bora voltar hoje? Me fala o que tá precisando 💪`;
// Links das lojas (os mesmos da página igorsousa.com.br/app)
const LOJA_IOS = 'https://apps.apple.com/br/app/id6833244242';
const LOJA_ANDROID = 'https://play.google.com/store/apps/details?id=br.com.igorsousa.team';
const bemVinda = sexo => sexo === 'M' ? 'bem-vindo' : 'bem-vinda';
// Curta, do jeito que o Igor pediu (29/11): boas-vindas, links das lojas, login e senha. Nada mais.
// 01/12: senha provisória aleatória (migração 036) no lugar do WhatsApp; no 1º acesso o app obriga a criar a dela
const msgAcesso = (nome, email, sexo, senha) => `Olá, ${nome.split(' ')[0]}! Seja ${bemVinda(sexo)} ao time 🧡\n\nBaixe o app:\niPhone: ${LOJA_IOS}\nAndroid: ${LOJA_ANDROID}\n\nLogin: ${email}\nSenha provisória: ${senha}\n(copia e cola do jeito que está. No 1º acesso o app pede pra você criar a sua)`;
// Anamnese pelo WhatsApp (igual o "enviar anamnese" do MFit). Ela abre o app e a anamnese aparece logo na entrada.
const msgAnamnese = (nome, deNovo) => deNovo
  ? `Oi, ${nome.split(' ')[0]}! Quero atualizar sua anamnese pra ajustar seu treino. Abre o app que ela aparece já preenchida, é só conferir o que mudou e enviar 😉`
  : `Oi, ${nome.split(' ')[0]}! Pra eu montar seu treino, preciso da sua anamnese. Abre o app que ela aparece logo na entrada, leva uns 3 minutinhos 😉\n\nAinda não baixou?\niPhone: ${LOJA_IOS}\nAndroid: ${LOJA_ANDROID}`;
const wa = (num, txt) => `https://wa.me/55${String(num || '').replace(/\D/g, '').replace(/^55/, '')}?text=${encodeURIComponent(txt)}`;

let db;
// Precisa da resposta do Igor: comentou, ou deu nota baixa / esforço no limite sem escrever nada
// 12/12 (Renata): o recado dela aparece sozinho entre aspas; o que o app anotou (faltou, pausas, Express) vai numa linha cinza embaixo
const APP_RX = /^(⏸ \d+ pausas?|faltou: |⚡ Express$)/;
const comentDela = c => String(c || '').split(' · ').filter(x => !APP_RX.test(x)).join(' · ').trim();
const comentApp = c => String(c || '').split(' · ').filter(x => APP_RX.test(x)).map(x => { if (!/^faltou: /.test(x)) return x; const n = x.slice(8).split(', ').filter(Boolean); return `<span title="${esc(n.join(', '))}">${n.length === 1 ? 'faltou ' + esc(n[0]) : 'faltaram ' + n.length + ' exercícios'}</span>`; }).join(' · ');
const txtDela = c => String(c || '').replace(/^⚡ Express(\s*·\s*)?/, '').trim(); // "⚡ Express" é marca do app, não texto dela (05/12)
const resolvida = f => !f.resposta_igor && !!f.respondida_em; // 27/12: Igor resolveu sem responder (aluna não vê nada)
const precisa = f => !f.resposta_igor && !f.respondida_em && !!(txtDela(f.comentario) || (f.nota != null && f.nota <= 4) || (f.esforco != null && f.esforco >= 9));
// Dos que esperam: com texto dela ou nota baixa, o Igor escreve. Só "No limite" sem texto: regra dele (igual no Mfit) é responder com 👏, num toque.
const escrever = f => precisa(f) && !!(txtDela(f.comentario) || (f.nota != null && f.nota <= 4));
const soAplauso = f => precisa(f) && !escrever(f);
const APLAUSO = '👏';
const DOR = /⚠ dor|\bdor(es)?\b|doeu|doendo|les[aã]o|machuc|incomod|senti (a|o|na|no|minha|meu) (lombar|joelho|ombro|coluna|costas|quadril|tornozelo|punho|cotovelo|pesco[cç]o)|\blombar\b|\bpain|hurt|dolor|duel|doli|douleur|疼|痛|दर्द/i; // "senti a lombar" também é dor (Renata 07/11)
const parou = f => f.exercicios_total > 0 && (f.exercicios_feitos ?? 0) / f.exercicios_total < 0.6;
const selo = f => (parou(f) ? ' <span class="pill warn">parou no meio</span>' : '') + seloDor(f);
const seloDor = f => DOR.test((f.comentario || '') + ' ' + (f.resposta_aluna || '')) ? ' <span class="pill warn">dor</span>' : !String(f.comentario || '').trim() && f.nota != null && f.nota <= 4 ? ' <span class="pill warn">nota baixa</span>' : !String(f.comentario || '').trim() && f.esforco >= 9 ? ' <span class="pill warn">esforço no limite</span>' : '';
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// Ícones do painel (traço simples, herdam a cor)
const ic = {
  fb: '<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-4"/>',
  duv: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><circle cx="12" cy="17.5" r=".6" fill="currentColor"/>',
  rec: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  ver: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  add: '<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
  lote: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0"/>',
  alunas: '<circle cx="12" cy="7" r="3.5"/><circle cx="5" cy="9" r="2.5"/><circle cx="19" cy="9" r="2.5"/><path d="M6 21a6 6 0 0 1 12 0M1 19a4 4 0 0 1 5-3.9M23 19a4 4 0 0 0-5-3.9"/>',
  treino: '<path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>',
  anam: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v3H9zM8.5 12l2 2 4-4M8 17h8"/>',
  post: '<circle cx="12" cy="4" r="2"/><path d="M12 6v8M8 9h8M12 14l-3 7M12 14l3 7"/><path d="M4 2v20" stroke-dasharray="2 2"/>',
  alerta: '<path d="M12 3 2 20h20z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  libT: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5 3.5-1 3 15.5-3.5 1z"/>',
  libE: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M10 12.5v5l4-2.5z"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[k]}</svg>`;
let secao = 'inicio', modo = null, vtab = 'pend', filtroA = 'ativas'; // seção aberta do painel; modo = o que acontece ao tocar numa aluna da lista; filtroA = pílula da lista de alunas

export async function adminView(S, { render, go, anamneseForm, db: _db, avisosIgor = null }) {
  db = _db;
  let alunas = [], fb = [], venc = [], vencOk = true;
  let anam = [], pres = [];
  let novos = []; // cadastros pelo convite esperando liberar (migração 026)
  let desafio = []; // desafio grátis de 21 dias (migração 037)
  try { [alunas, fb, anam, venc] = await Promise.all([db.admin.alunas(), db.admin.feedbacks(), db.admin.anamneses().catch(() => []), db.admin.vencimentos().catch(() => { vencOk = false; return []; }), db.admin.presenciais?.().catch(() => []) || []]).then(r => { pres = r.pop() || []; return r; }); } catch (e) { toast(e.message, true); }
  novos = await db.admin.aguardando?.().catch(() => []) || [];
  desafio = await db.admin.noDesafio?.().catch(() => []) || [];
  { const ids = new Set(desafio.map(d => d.id)); alunas = alunas.filter(a => !ids.has(a.id)); } // quem está no desafio não é aluna (não entra na lista nem nas contas)
  const assin = await db.admin.assinaturas?.().catch(() => []) || []; // 31/12: pagamentos vencendo/atrasados no Hoje você precisa
  const nasc = await db.admin.nascimentos?.().catch(() => []) || []; let avisoIni = null; // avisoIni: alunas já escolhidas na Retenção
  const corridas = await db.corridaPedidos?.pendentes().catch(() => []) || []; // planilhas de corrida esperando o Igor (migração 033)
  // Erros que aconteceram no celular das alunas nos últimos 3 dias (migração 035), agrupados pela mensagem
  const errosL = await db.admin.erros?.(72).catch(() => []) || [];
  const errosG = Object.values(errosL.reduce((m, e) => { const k = e.msg + '|' + (e.onde || ''); (m[k] = m[k] || { ...e, n: 0, quem: new Set() }).n++; if (e.profiles?.nome) m[k].quem.add(e.profiles.nome.split(' ')[0]); return m; }, {})).sort((a, b) => b.n - a.n);
  const fichas = new Map(anam.filter(temFicha).map(x => [x.id, x])); // sem resposta nenhuma = sem ficha (não mostra os valores padrão do banco)
  let ativas = alunas.filter(a => a.ativa); // let: inativar/reativar no painel recalcula (30/12)
  const dia = d => { d = new Date(d); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }; // dia no fuso do celular
  const treinaramHoje = ativas.filter(a => a.ultimo_treino && dia(a.ultimo_treino) === dia(Date.now())).length;
  // Semana protegida (migração 038): quem protegeu a semana (viagem, doença) não aparece como sumida; vira uma linha 🛡️
  const semanaAgora = (d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-${Math.ceil((((t - y) / 86400000) + 1) / 7)}`; })(new Date());
  const protegeram = new Set(await db.admin.protegidas?.(semanaAgora).catch(() => []) || []);
  const atencao = ativas.filter(a => a.dias_sem_treinar >= 4 && !protegeram.has(a.id)).sort((a, b) => b.dias_sem_treinar - a.dias_sem_treinar);
  const comEscudo = ativas.filter(a => protegeram.has(a.id));
  // Crítico 27/12: quem está no desafio grátis com 6+ treinos ou do dia 14 em diante é "lead quente" (hora de conversar)
  const diaDesafio = n => Math.max(1, Math.min(21, Math.floor((Date.now() - new Date(n.desafio_ini + 'T03:00:00Z')) / 864e5) + 1));
  const quente = n => (n.treinos || 0) >= 6 || diaDesafio(n) >= 14, leadsQuentes = desafio.filter(quente);
  const saudeDesafio = saudeCuidado;
  const travadas = desafio.filter(n => saudeTrava(n) && !n.desafio_ok_em); // treino do desafio travado até o Igor liberar
  const marcou = n => [...(n.saude || []).filter(x => x && x !== 'Nenhuma'), n.gestacao && n.gestacao !== 'nao' ? 'Grávida ou pós-parto' : ''].filter(Boolean);
  const zapLead = n => wa(n.whatsapp, `Oi ${n.nome.split(' ')[0]}! Aqui é o Igor. Vi que você tá fazendo o desafio de 21 dias no app 🔥 `);
  // 31/12: "em risco" = mesma régua da Retenção (4 a 29 dias). Quem passou de 30 ou nunca treinou aparece à parte.
  const risco = atencao.filter(a => a.dias_sem_treinar < 30), sumiram = atencao.length - risco.length;
  // Crítico 27/12: 2ª semana de janeiro é quando mais gente larga (2ª terça = "Dia da Desistência")
  const janRisco = (d => d >= new Date('2027-01-05T03:00:00Z') && d < new Date('2027-01-18T03:00:00Z'))(new Date());
  let semResposta = fb.filter(precisa), delasNovas = fb.filter(f => f.resposta_aluna && !f.resposta_aluna_lida_em); // ela respondeu a resposta dele (migração 020)
  // Atualizações (igual ao Mfit): treino vencido ou vencendo em até 3 dias. Pendentes = ainda não marcou como lida.
  const hojeD = new Date(); hojeD.setHours(12, 0, 0, 0);
  let pendentes = [], resolvidas = [];
  const recalcUpd = () => { const u = venc.filter(v => v.fim && alunas.find(a => a.id === v.aluna_id)?.ativa).map(v => ({ ...v, nome: alunas.find(a => a.id === v.aluna_id).nome, dias: Math.round((new Date(v.fim + 'T12:00') - hojeD) / 86400000) })).filter(v => v.dias <= 3).sort((a, b) => a.dias - b.dias); pendentes = u.filter(v => !v.visto_em); resolvidas = u.filter(v => v.visto_em); };
  recalcUpd();
  // Plano de cada aluna (o último, com o vencimento). Sem a lista de planos (erro), cai no jeito antigo: nunca treinou e nada no mês
  const planoDa = new Map(venc.map(v => [v.aluna_id, v]));
  const diasPraVencer = a => { const f = planoDa.get(a.id)?.fim; return f ? Math.round((new Date(f + 'T12:00') - hojeD) / 86400000) : null; };
  const semPlano = a => vencOk ? !planoDa.has(a.id) : a.treinos_mes === 0 && a.dias_sem_treinar === 999;
  const semTreino = alunas.filter(a => a.ativa && semPlano(a));
  // Filtros da lista (pra 130 alunas não ficar só na ordem alfabética). Personalizado só aparece se alguma tiver esse plano.
  const FILTROS = [['ativas', 'Ativas', a => a.ativa], ['inativas', 'Inativas', a => !a.ativa], /* 30/12: igual ao Mfit */ ['vencendo', 'Vencendo', a => a.ativa && diasPraVencer(a) != null && diasPraVencer(a) <= 7], ['parada', 'Sem treinar 7+ dias', a => a.ativa && a.dias_sem_treinar >= 7], ['semplano', 'Sem plano', a => a.ativa && semPlano(a)], ...(alunas.some(a => a.plano === 'personalizado') ? [['personalizado', 'Personalizado', a => a.ativa && a.plano === 'personalizado']] : []), ['todas', 'Todas', () => true]];
  const comSaude = () => alunas.filter(a => a.ativa && alertaPendente(fichas.get(a.id)));
  let duvidas = null; // carrega quando abre
  let recarregar = false;

  const badge = n => n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : '';
  const topo = titulo => `<div class="topbar"><button class="back" id="volta" aria-label="Voltar pro início do painel">‹ ${titulo}</button></div>`;
  const MODOS = { treino: ['Montar treino', 'Toca na aluna pra abrir o treino dela'], ficha: ['Anamneses', 'Toca na aluna pra ver a anamnese'], postural: ['Avaliação postural', 'Toca na aluna pra avaliar pelas fotos'] };

  function telaInicio() {
    return `<div class="topbar"><div class="logo sm">PAINEL DO <b>IGOR</b></div></div>
    <div id="painelIni" style="display:contents"><div class="atalhos">
      <button class="atalho" id="a-upd"><span class="ico">${svg('treino')}${badge(pendentes.length)}</span>Atualizações</button>
      <button class="atalho" id="a-fb"><span class="ico">${svg('fb')}${badge(semResposta.length + delasNovas.length)}</span>Feedbacks</button>
      <button class="atalho" id="a-duv"><span class="ico">${svg('duv')}</span>Dúvidas</button>
      <button class="atalho" id="a-avisos"><span class="ico" style="font-size:1.25rem">🔔</span>Avisos</button>
      <button class="atalho" id="recado"><span class="ico">${svg('rec')}</span>Recado</button>
      <button class="atalho" data-go="corridaAlunas"><span class="ico" style="font-size:1.25rem">🏃</span>Corrida</button>
      ${new Date() <= new Date('2027-01-01T03:00:00Z') /* 23/12: até 31/12 pra ver o resultado final */ ? `<button class="atalho" id="natalAdm"><span class="ico" style="font-size:1.25rem">🎄</span>Natal</button>` : ''}
      <button class="atalho" data-go="mural"><span class="ico" style="font-size:1.25rem">📣</span>Mural</button>
      <button class="atalho" data-go="leiturasAdmin"><span class="ico" style="font-size:1.25rem">📚</span>Leituras</button>
      <button class="atalho" data-go="home"><span class="ico">${svg('ver')}</span>Ver como aluna</button>
    </div>
    ${(() => { // "Hoje você precisa" (crítico 06/12): o que pede ação hoje, cada um com o botão da ação
      const itens = [
        semTreino.length && [`${pl(semTreino.length, 'aluna sem plano', 'alunas sem plano')} de treino`, 'Montar', 'hp-semplano'],
        pendentes.length && [`${pl(pendentes.length, 'treino vencendo', 'treinos vencendo')} (até 3 dias)`, 'Renovar', 'hp-venc'],
        semResposta.filter(escrever).length + delasNovas.length && [`${pl(semResposta.filter(escrever).length + delasNovas.length, 'feedback pra responder', 'feedbacks pra responder')}`, 'Responder', 'hp-fb'],
        atencao.length && [(risco.length ? `${janRisco ? pl(risco.length, 'aluna em risco de largar janeiro', 'alunas em risco de largar janeiro') : pl(risco.length, 'aluna em risco', 'alunas em risco')} (4 a 29 dias sem treinar)` : '') + (sumiram ? `${risco.length ? ' + ' : ''}${pl(sumiram, 'aluna', 'alunas')} há 30+ dias ou sem começar` : ''), janRisco ? 'Chamar' : 'Ver', 'hp-sumidas'],
        (() => { const ids = new Set(ativas.map(a => a.id)), n = assin.filter(x => ids.has(x.aluna_id) && ['vencendo', 'atrasada'].includes(G.situacao(x))).length; return n && [`${pl(n, 'pagamento vencendo ou atrasado', 'pagamentos vencendo ou atrasados')} (7 dias)`, 'Ver', 'hp-pag']; })(),
        leadsQuentes.length > 3 && [`🔥 mais ${pl(leadsQuentes.length - 3, 'lead quente', 'leads quentes')} no desafio grátis`, 'Ver', 'hp-leads']
      ].filter(Boolean);
      return `<section class="bloco hoje-precisa" id="hojePrecisa"><h3>Hoje você precisa</h3>${travadas.map(n => `<div class="linhacard"><span class="emp"><b>⚠️ ${esc(n.nome)}</b><span class="muted small" style="display:block">desafio grátis: marcou cuidado de saúde, treino travado</span></span><button class="btn sm" style="width:auto" data-saude="${n.id}">Ver</button></div>`).join('')}${itens.length || travadas.length || leadsQuentes.length ? itens.map(([txt, bt, id]) => `<div class="linhacard"><span><b>${txt}</b></span><button class="btn sm" style="width:auto" id="${id}">${bt}</button></div>`).join('') + leadsQuentes.slice(0, 3).map(n => `<div class="linhacard lead-hoje"><span class="emp"><b>🔥 ${esc(n.nome)}</b><span class="muted small" style="display:block">lead quente · ${pl(n.treinos || 0, 'treino', 'treinos')}, dia ${diaDesafio(n)} de 21 no desafio</span></span>${n.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${zapLead(n)}" target="_blank" rel="noopener">Chamar</a>` : ''}</div>`).join('') : '<p class="muted">Nada pendente agora ✓</p>'}
        ${comEscudo.length ? `<p class="muted small" style="margin-top:4px">🛡️ Protegeram a semana (não contam como risco): ${esc(comEscudo.map(a => a.nome.split(' ')[0]).join(', '))}</p>` : ''}</section>`; })()}
    <div id="avIgor" hidden></div>
    ${G.blocoAniversarios(G.aniversarios(nasc.filter(x => ativas.some(a => a.id === x.id))))}
    ${novos.length ? `<section class="bloco" id="novos"><h3>Cadastros novos pelo convite <span class="pill warn">${novos.length}</span></h3>
      <p class="muted small">Se cadastraram sozinhas pelo link. Só entram no time quando você liberar.</p>
      ${novos.map(n => `<div class="linhacard" style="flex-wrap:wrap;gap:8px"><span class="emp" style="flex:1;min-width:150px"><b>${esc(n.nome)}</b><span class="muted small" style="display:block">${esc(n.whatsapp || '')} · ${n.anamnese_em ? 'anamnese ✓' : 'ainda sem anamnese'}</span></span>
        <span class="row" style="gap:6px;width:auto">${n.anamnese_em && fichas.get(n.id) ? `<button class="btn ghost sm" style="width:auto" data-ficha="${n.id}">ficha</button>` : ''}<button class="btn ghost sm" style="width:auto" data-dispensa="${n.id}">não é aluna</button><button class="btn sm" style="width:auto" data-libera="${n.id}">Liberar</button></span></div>`).join('')}
    </section>` : ''}
    ${desafio.length ? `<section class="bloco" id="desafioG"><details><summary><h3 style="display:inline">🔥 No desafio grátis <span class="pill">${desafio.length}</span>${desafio.some(saudeDesafio) ? ` <span class="pill warn">⚠️ ${desafio.filter(saudeDesafio).length} saúde</span>` : ''}</h3></summary>
      <p class="muted small">Ainda não são alunas: fazem o desafio de 21 dias pelo app. Chama no WhatsApp e, se fechar, toca em Virou aluna.</p>
      ${[...desafio].sort((a, b) => quente(b) - quente(a)).map(n => { const d = Math.min(21, Math.floor((Date.now() - new Date(n.desafio_ini + 'T03:00:00Z')) / 864e5) + 1); return `<div class="linhacard" style="flex-wrap:wrap;gap:8px"><span class="emp" style="flex:1;min-width:150px"><b>${esc(n.nome)}</b>${quente(n) ? ' <span class="pill warn">🔥 lead quente</span>' : ''}${saudeDesafio(n) ? ` <span class="pill warn" title="${esc([...(n.saude || []).filter(x => x !== 'Nenhuma'), n.gestacao === 'gravida' ? 'grávida ou pós-parto' : ''].filter(Boolean).join(' · '))}">⚠️ saúde${n.desafio_ok_em ? ' ✓' : ''}</span>` : ''}<span class="muted small" style="display:block">dia ${Math.max(1, d)} de 21 · ${pl(n.treinos || 0, 'treino', 'treinos')}${d >= 21 || (n.treinos || 0) >= 12 ? ' · <b>terminou</b>' : ''}</span></span>
        <span class="row" style="gap:6px;width:auto">${n.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${zapLead(n)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button class="btn sm" style="width:auto" data-libera="${n.id}">Virou aluna</button></span></div>`; }).join('')}
    </details></section>` : ''}
    ${corridas.length ? `<section class="bloco" id="corridasPed"><h3>🏃 Planilhas de corrida pra conferir <span class="pill warn">${corridas.length}</span></h3>
      <p class="muted small">Montei a planilha de cada uma. Confere e libera (ou ajusta) que ela recebe o aviso na hora.</p>
      ${corridas.map(c => `<div class="linhacard" style="gap:8px"><span style="flex:1;min-width:0"><b>${esc(c.profiles?.nome || 'Aluna')}</b><span class="muted small" style="display:block">${esc(c.resumo || '')} · pediu ${fmtData(c.criado_em)}</span></span><button class="btn sm" style="width:auto" data-go="corridaRevisar" data-arg="${esc(c.id)}">Conferir</button></div>`).join('')}
    </section>` : ''}
    ${errosG.length ? `<section class="bloco" id="errosApp"><details><summary><h3 style="display:inline">⚠️ Erros no app (3 dias) <span class="pill warn">${errosG.length}</span></h3></summary>
      <p class="muted small">Coisas que quebraram no celular das alunas. Me manda print dessa lista que eu corrijo.</p>
      ${errosG.slice(0, 15).map(e => `<div class="linhacard" style="display:block"><b class="small">${esc(e.msg)}</b><span class="muted small" style="display:block">${e.n}× · tela: ${esc(e.tela || '?')} · ${esc(e.onde || '')} · ${esc(e.versao || '')} · ${esc([...e.quem].slice(0, 3).join(', '))} · ${fmtData(e.criado_em)}</span></div>`).join('')}
    </details></section>` : ''}
    <button class="bigcard" id="ir-pres">${svg('cal')}<span><b>Presencial</b><span class="muted small" style="display:block;margin-top:4px">Aulas do dia, encaixes e fechamento</span></span>${svg('seta')}</button>
    <section class="bloco"><h3>Suas alunas</h3>
      <div class="grid2"><button class="tile cheio" id="nova">${svg('add')}<b>Cadastrar aluna</b></button><button class="tile cheio" id="linkCad"><span aria-hidden="true" style="font-size:1.25rem">🔗</span><b>Link de cadastro</b></button></div>
      <button class="bigcard" id="ir-alunas">${svg('alunas')}<span><b>Alunas</b><span class="row wrap" style="gap:6px;margin-top:6px"><span class="pill good" data-fa-card="ativas">Ativas: ${ativas.length}</span><span class="pill warn" data-fa-card="inativas">Inativas: ${alunas.length - ativas.length}</span></span></span>${svg('seta')}</button>
      <button class="linhacard" id="ir-ret"><span>${svg('alunas')}<b>Retenção</b></span><span class="muted"><span class="desc">quem tá firme e quem tá sumindo</span> ${svg('seta')}</span></button>
      <button class="linhacard" id="ir-pag"><span>${svg('anam')}<b>Pagamentos</b></span><span class="muted"><span class="desc">em dia, vencendo, atrasada</span> ${svg('seta')}</span></button>
      <button class="linhacard" id="ir-atencao"><span>${svg('alerta')}<b>Precisam de atenção</b></span><span class="muted">${atencao.length ? pl(atencao.length, 'aluna', 'alunas') : 'ninguém 🔥'} ${svg('seta')}</span></button>
      <div class="linhacard est"><span><b>Treinaram hoje</b></span><span class="muted">${treinaramHoje} de ${ativas.length} · ${Math.round(treinaramHoje / Math.max(1, ativas.length) * 100)}%</span></div>
    </section>
    <details class="bloco gr" id="grTreinos" ${matchMedia('(min-width:601px)').matches || db.LS.get('grTreinos') ? 'open' : ''}><summary><h3>Treinos, avaliação e bibliotecas</h3></summary>
      <div class="grid2 tres">
        <button class="tile" id="t-modelos"><span class="ico">${svg('libT')}</span><b>Biblioteca de treinos</b></button>
        <button class="tile" id="t-exercicios"><span class="ico">${svg('libE')}</span><b>Biblioteca de exercícios</b></button>
        <button class="tile" id="t-treino"><span class="ico">${svg('treino')}</span><b>Montar treino da aluna</b></button>
        <button class="tile" id="t-ficha"><span class="ico">${svg('anam')}</span><b>Anamneses</b>${comSaude().length ? `<span class="pill warn" style="align-self:flex-start">${comSaude().length} ⚠ saúde</span>` : ''}</button>
        <button class="tile" id="t-postural"><span class="ico">${svg('post')}</span><b>Avaliação postural</b></button>
        <button class="tile" id="t-nutri"><span class="ico" style="font-size:1.25rem">🥗</span><b>Nutri do Time</b>${N.hojeVencida() ? '<span class="pill warn" style="align-self:flex-start">trocar cardápio</span>' : ''}</button>
        <button class="tile" id="t-fb"><span class="ico">${svg('fb')}</span><b>Feedbacks dos treinos</b>${semResposta.filter(escrever).length ? `<span class="pill warn quebra" style="align-self:flex-start;max-width:100%">${semResposta.filter(escrever).length} pra responder</span>` : ''}${semResposta.filter(soAplauso).length ? `<span class="pill quebra" style="align-self:flex-start;max-width:100%">${semResposta.filter(soAplauso).length} só 👏</span>` : ''}${delasNovas.length ? `<span class="pill on quebra" style="align-self:flex-start;max-width:100%">${pl(delasNovas.length, 'resposta nova', 'respostas novas')}</span>` : ''}</button>
      </div>
      ${semTreino.length ? `<button class="linhacard mt" id="ir-semplano"><span>${svg('alerta')}<b>${pl(semTreino.length, 'aluna ainda sem plano', 'alunas ainda sem plano')} de treino</b></span><span class="muted">montar ${svg('seta')}</span></button>` : ''}
      <button class="btn ghost sm mt" id="lote" style="width:100%">Cadastrar várias alunas de uma vez</button>
    </details>
    <button class="btn ghost sm" id="minhaSenha" style="margin:8px 0 0">Trocar minha senha</button>
    <button class="btn ghost sm" id="out" style="margin:8px 0 24px">Sair do painel</button></div>`;
  }

  function linhaAluna(a) {
    const fi = fichas.get(a.id), attr = modo === 'treino' ? `data-treino="${a.id}" data-n="${esc(a.nome)}"` : modo === 'ficha' ? (fi ? `data-ficha="${a.id}"` : `data-semficha="${a.id}"`) : modo === 'postural' ? `data-postural="${a.id}"` : `data-aluna="${a.id}"`;
    const dv = diasPraVencer(a), fim = planoDa.get(a.id)?.fim, venceTxt = !vencOk ? '' : semPlano(a) ? ' · sem plano' : fim ? ` · ${dv < 0 ? 'venceu' : 'vence'} ${brDia(fim).slice(0, 5)}` : '';
    const sub = modo === 'ficha' && !fi ? 'ainda não respondeu a anamnese' : `${a.dias_sem_treinar === 999 ? 'nunca treinou no app' : a.dias_sem_treinar === 0 ? 'treinou hoje' : pl(a.dias_sem_treinar, 'dia', 'dias') + ' sem treinar'} · ${pl(a.treinos_mes, 'treino', 'treinos')} no mês${venceTxt}`;
    return `<button class="aluna" ${attr} data-nome="${esc(a.nome.toLowerCase())}"><span class="av">${esc(a.nome.trim()[0] || '?').toUpperCase()}</span><span class="t"><b>${esc(a.nome)}</b><span>${sub}</span><span class="row wrap" style="gap:4px">${a.plano === 'personalizado' ? '<span class="pill">Personalizado</span>' : ''}${a.ativa ? '' : '<span class="pill">inativa</span>'}${a.ativa && dv != null && dv <= 7 ? `<span class="pill warn">${dv < 0 ? 'vencido' : dv === 0 ? 'vence hoje' : 'vencendo'}</span>` : ''}${alertaPendente(fi) ? '<span class="pill warn">⚠ saúde</span>' : ''}</span></span>${svg('seta')}</button>`;
  }
  function telaAlunas() {
    const [tit, dica] = MODOS[modo] || ['Alunas', ''];
    const [, , fn] = FILTROS.find(f => f[0] === filtroA) || FILTROS[0];
    // Vencendo: quem vence primeiro em cima. Os outros: ativas primeiro, alfabética
    const lista = alunas.filter(fn).sort((a, b) => (filtroA === 'vencendo' ? diasPraVencer(a) - diasPraVencer(b) : 0) || (b.ativa - a.ativa) || a.nome.localeCompare(b.nome, 'pt-BR'));
    return `${topo(tit)}${dica ? `<p class="muted">${dica}</p>` : ''}
    <input class="input" id="busca" placeholder="Buscar aluna" autocomplete="off">
    <div class="chips" role="group" aria-label="Filtrar alunas">${FILTROS.map(([k, txt, f]) => `<button class="pill big-pill ${k === filtroA ? 'on' : ''}" style="min-height:44px" data-fa="${k}" aria-pressed="${k === filtroA}">${txt} (${alunas.filter(f).length})</button>`).join('')}</div>
    <div id="lista" class="lista">${lista.map(linhaAluna).join('') || `<p class="muted mt">${alunas.length ? 'Nenhuma aluna nesse filtro.' : 'Nenhuma aluna ainda.'}</p>`}</div>`;
  }
  function telaAtencao() {
    const nunca = a => a.dias_sem_treinar === 999, zap = (a, msg) => a.whatsapp ? `<a class="btn wa sm" style="width:auto;flex-shrink:0" href="${wa(a.whatsapp, msg)}" target="_blank" rel="noopener">WhatsApp</a>` : '';
    const grupo = (tit, exp, l, linha) => l.length ? `<section class="bloco"><h3>${tit} <span class="pill">${l.length}</span></h3><p class="muted small">${exp}</p>${l.map(a => `<div class="linhacard"><span class="emp"><b>${esc(a.nome)}</b>${linha(a)}`).join('</div>')}</div></section>` : '';
    const sub = x => `<span class="muted small" style="display:block">${x}</span></span>`;
    return `${topo('Precisam de atenção')}<p class="muted">Toca em WhatsApp e a conversa abre com a mensagem pronta. Você revisa e envia.</p>
    ${grupo('Em risco', 'De 4 a 29 dias sem treinar.', atencao.filter(a => a.dias_sem_treinar < 30), a => sub(pl(a.dias_sem_treinar, 'dia', 'dias') + ' sem treinar') + zap(a, msgInativa(a.nome, a.dias_sem_treinar)))}
    ${grupo('Sumidas', '30 dias ou mais sem treinar.', atencao.filter(a => a.dias_sem_treinar >= 30 && !nunca(a)), a => sub(pl(a.dias_sem_treinar, 'dia', 'dias') + ' sem treinar') + zap(a, msgInativa(a.nome, a.dias_sem_treinar)))}
    ${grupo('Ainda não começaram', 'Nunca treinaram pelo app. A mensagem é de boas-vindas, não de cobrança.', atencao.filter(nunca), a => sub(semPlano(a) ? 'sem plano de treino' : 'já tem treino, falta começar') + (semPlano(a) ? `<button class="btn sm" style="width:auto" data-treino="${a.id}" data-n="${esc(a.nome)}">Montar</button>` : zap(a, `Oi, ${a.nome.split(' ')[0]}! Seu treino já tá no app te esperando. Conseguiu entrar? Se travou em alguma coisa me fala que eu te ajudo a começar 💪`)))}
    ${grupo('🛡️ Protegeram a semana', 'Avisaram no app que não iam treinar nesta semana. Não contam como risco e a sequência delas não zera.', comEscudo, a => sub(a.dias_sem_treinar === 0 ? 'treinou hoje' : nunca(a) ? 'ainda não treinou' : pl(a.dias_sem_treinar, 'dia', 'dias') + ' sem treinar'))}
    ${atencao.length || comEscudo.length ? '' : '<p class="muted">Todo mundo em dia 🔥</p>'}`;
  }
  function telaFeedbacks() {
    const esc1 = semResposta.filter(escrever), aplau = semResposta.filter(soAplauso);
    // 27/12: só o que está em aberto aparece; respondido ou resolvido sai da lista (igual ao Mfit)
    const abertos = fb.filter(f => !f.resposta_igor && !f.respondida_em && !precisa(f) && !delasNovas.includes(f));
    const ord = [...esc1, ...aplau, ...delasNovas.filter(f => !precisa(f)), ...abertos];
    const presAb = pres.filter(x => !x.respondida_em); // 27/12: presencial conferido (✓ Resolver) sai da lista
    const nTodos = semResposta.length + abertos.length + delasNovas.length + presAb.length;
    // Botões embaixo do texto (linha inteira), pra nunca ficarem espremidos no canto em tela de celular
    const bResolver = f => `<button class="btn ghost sm" style="flex:0 0 auto;width:auto;min-height:44px;padding:7px 14px" data-resolve="${f.id}" aria-label="Resolver sem responder">✓ Resolver</button>`;
    const acoes = f => (precisa(f) || (!f.resposta_igor && !f.respondida_em && !delasNovas.includes(f))) ? `<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm" style="flex:1;min-height:44px" data-resp="${f.id}">Responder</button><button class="btn ghost sm" style="flex:0 0 auto;width:auto;min-height:44px;padding:7px 14px" data-aplaude="${f.id}" aria-label="Responder com palmas">${APLAUSO}</button>${bResolver(f)}</div>` : '';
    return `${topo('Feedbacks')}<p class="muted">${esc1.length ? pl(esc1.length, 'feedback com texto ou nota baixa esperando sua resposta', 'feedbacks com texto ou nota baixa esperando sua resposta') + ' (em cima).' : semResposta.length ? '' : 'Tudo respondido ✓'}${delasNovas.length ? ' ' + pl(delasNovas.length, 'aluna te respondeu', 'alunas te responderam') + '.' : ''}</p>
    ${nTodos > 1 ? `<button class="btn ghost sm" id="resolveTodos" style="min-height:44px;margin-bottom:10px">✓ Resolver todos (${nTodos})</button>` : ''}
    ${aplau.length ? `<div class="card" style="display:flex;flex-direction:column;gap:8px"><b>${pl(aplau.length, 'treino marcado "No limite" sem nada escrito', 'treinos marcados "No limite" sem nada escrito')}</b><span class="muted small">Do jeito que você faz no Mfit: responde com ${APLAUSO} e sai da lista. A aluna vê as palmas na tela inicial dela.</span><button class="btn sm" id="aplaudeTodos" style="min-height:44px">${APLAUSO} Responder ${aplau.length === 1 ? 'esse' : 'os ' + aplau.length} com palmas</button></div>` : ''}
    <div class="card">${ord.length ? ord.map(f => `<div class="r" style="grid-template-columns:1fr"><div><b>${esc(f.profiles?.nome || 'Aluna')}${f.profiles?.plano === 'personalizado' ? ' <span class="pill">Personalizado</span>' : ''}${f.titulo ? ' · ' + esc(f.titulo) : ''}${selo(f)}</b><span>${fmtData(f.finalizada_em)} · esforço ${f.esforco ?? '–'} · nota ${f.nota ?? '–'}${f.exercicios_total ? ` · ${f.exercicios_feitos ?? 0} de ${f.exercicios_total} exercícios` : ''}${f.duracao_s ? ` · ${f.duracao_s < 60 ? "&lt;1" : Math.round(f.duracao_s / 60)} min` : ''}${f.fc_media ? ` · ❤️ ${f.fc_media} bpm${f.kcal_relogio ? ' · 🔥 ' + f.kcal_relogio + ' kcal' : ''} (relógio)` : ''}${comentDela(f.comentario) ? ' · "' + esc(comentDela(f.comentario)) + '"' : ''}${comentApp(f.comentario) ? '<br><span class="muted small">' + comentApp(f.comentario) + '</span>' : ''}${f.resposta_igor ? `<br>↳ você: ${esc(f.resposta_igor)} <button class="back small" data-edita="${f.id}" style="color:var(--accent-t);padding:6px 4px">editar</button>` : ''}${f.resposta_aluna ? `<br>↳ ${esc(String(f.profiles?.nome || 'ela').split(' ')[0])}: "${esc(f.resposta_aluna)}"${f.resposta_aluna_lida_em ? '' : ` <span class="pill on">nova</span> <button class="back small" data-lida="${f.id}" style="color:var(--accent-t);padding:6px 4px;min-height:40px">já vi</button>`} <button class="back small" data-resp2="${f.id}" style="color:var(--accent-t);padding:6px 4px;min-height:40px">responder ela</button>` : ''}</span>${acoes(f)}</div></div>`).join('') : (presAb.length ? '<p class="muted">Feedbacks em dia ✓</p>' : '<p class="muted">Nada em aberto ✓</p>')}</div>
    ${presAb.length ? `<h3 class="mt">🤝 Treinos presenciais pra conferir</h3><p class="muted small">Os pontos já entraram (+50 cada). Confere a foto e toca ✓ Resolver que sai daqui.</p>
    <div class="card">${presAb.map(x => `<div class="r" style="grid-template-columns:1fr"><div><b>${esc(x.profiles?.nome || '')}</b><span>${fmtData(x.finalizada_em)}</span></div><div class="row" style="gap:8px">${x.foto_path ? `<button class="btn ghost sm" style="padding:7px 10px;font-size:13px;min-height:40px" data-pfoto="${esc(x.foto_path)}" data-pnome="${esc(x.profiles?.nome || '')}">📸 Ver foto</button>` : '<span class="muted small">sem foto</span>'}${bResolver(x)}</div></div>`).join('')}</div>` : ''}`;
  }
  function telaAtualizacoes() {
    const lista = vtab === 'pend' ? pendentes : resolvidas, dd = v => new Date(v.fim + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const quando = v => v.dias < 0 ? `venceu em ${dd(v)} (há ${pl(-v.dias, 'dia', 'dias')})` : v.dias === 0 ? `vence hoje (${dd(v)})` : `vence em ${dd(v)} (${v.dias === 1 ? 'falta 1 dia' : `faltam ${v.dias} dias`})`;
    return `${topo('Atualizações')}<p class="muted">Treinos vencidos ou que vencem em até 3 dias. Toca em Renovar: o novo treino começa no dia seguinte ao vencimento e já sai da lista.</p>
    <div class="row" style="gap:8px"><button class="pill big-pill ${vtab === 'pend' ? 'on' : ''}" data-vtab="pend">Pendentes (${pendentes.length})</button><button class="pill big-pill ${vtab === 'res' ? 'on' : ''}" data-vtab="res">Resolvidas (${resolvidas.length})</button></div>
    <div class="card">${lista.length ? lista.map(v => `<div class="r" style="grid-template-columns:1fr"><div><button class="nome-link" data-aluna="${v.aluna_id}">${esc(v.nome)}</button><span>${esc(v.titulo || 'Treino')} · ${quando(v)}</span></div><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" style="flex:1;white-space:nowrap" data-treino="${v.aluna_id}" data-n="${esc(v.nome)}" data-renova="1" data-slot="${v.slot || 1}">Renovar</button><button class="btn ghost sm" style="flex:1;white-space:nowrap" data-visto="${v.id}" data-v="${v.visto_em ? 0 : 1}">${v.visto_em ? 'Reabrir' : 'Já resolvi'}</button></div></div>`).join('') : `<p class="muted">${vtab === 'pend' ? 'Nenhum treino vencendo agora ✓' : 'Nada resolvido ainda.'}</p>`}</div>`;
  }
  const telaExercicios = () => `${topo('Biblioteca de exercícios')}<div id="bib" class="painel-sec"><p class="muted">Carregando…</p></div>`;
  const telaModelos = () => `${topo('Biblioteca de treinos')}<div id="bib" class="painel-sec"><p class="muted">Carregando…</p></div>`;
  const telaPresencial = () => `${topo('Presencial')}<div id="pres" class="painel-sec" style="display:flex;flex-direction:column;gap:12px"><p class="muted">Carregando…</p></div>`;
  const telaGestao = tit => () => `${topo(tit)}<div id="gs" class="painel-sec" style="display:flex;flex-direction:column;gap:12px"><p class="muted">Carregando…</p></div>`;
  function telaDuvidas() {
    return `${topo('Dúvidas na IA')}<p class="muted">O que as alunas perguntam pro tira-dúvidas. Bom pra pauta de conteúdo e pra ver quem precisa de você.</p><div class="card" id="duv"><p class="muted">Carregando…</p></div>`;
  }

  function desenhar() {
    const corpo = { inicio: telaInicio, alunas: telaAlunas, atencao: telaAtencao, feedbacks: telaFeedbacks, duvidas: telaDuvidas, atualizacoes: telaAtualizacoes, exercicios: telaExercicios, modelos: telaModelos, presencial: telaPresencial, retencao: telaGestao('Retenção'), avisos: telaGestao('Avisos no celular'), pagamentos: telaGestao('Pagamentos') }[secao] || telaInicio;
    // Computador (04/12): menu fixo à esquerda e área larga, parecido com o MFit. Celular continua igual.
    const desk = matchMedia('(min-width: 1024px)').matches; document.body.classList.toggle('desk-admin', desk);
    if (desk) {
      const it = (s, txt, n, m) => `<button class="desk-it ${secao === s && (m === undefined || modo === m) ? 'on' : ''}" data-desk="${s}" ${m ? `data-dm="${m}"` : ''}>${txt}${n ? `<span class="desk-n">${n}</span>` : ''}</button>`;
      render(`<div class="desk"><nav class="desk-nav" aria-label="Menu do painel"><div class="desk-logo">Igor Sousa<br><span>Team</span></div>
        ${it('inicio', 'Início')}${it('presencial', 'Presencial')}${it('alunas', 'Alunas', alunas.length, null)}${it('atualizacoes', 'Atualizações', pendentes.length)}${it('feedbacks', 'Feedbacks', semResposta.filter(escrever).length)}${it('atencao', 'Precisam de atenção', atencao.length)}${it('retencao', 'Retenção')}${it('pagamentos', 'Pagamentos')}${it('avisos', 'Avisos no celular')}
        ${it('alunas', 'Montar treino', 0, 'treino')}${it('modelos', 'Biblioteca de treinos')}${it('exercicios', 'Exercícios e vídeos')}${it('duvidas', 'Dúvidas na IA')}
        <span style="flex:1"></span><button class="desk-it desk-aluna" id="deskAluna">Ver o app como aluna</button></nav>
        <div class="view noTabs fx painel desk-main">${corpo()}</div></div>`);
      $$('[data-desk]').forEach(b => b.onclick = () => abrir(b.dataset.desk, b.dataset.dm || null));
      $('#deskAluna').onclick = () => { document.body.classList.remove('desk-admin'); go('home'); };
    } else render(`<div class="view noTabs fx painel">${corpo()}</div>`);
    window.scrollTo(0, 0); ligar();
  }
  const abrir = (s, m = null) => { secao = s; modo = m; desenhar(); };

  function ligar() {
    const on = (sel, fn) => { const e = $(sel); if (e) e.onclick = fn; };
    // Cadastro do convite: Liberar pergunta o plano; "não é aluna" só tira da lista (a conta continua pausada)
    $$('[data-libera]').forEach(b => b.onclick = () => { const n = novos.find(x => x.id === b.dataset.libera) || desafio.find(x => x.id === b.dataset.libera); if (!n) return;
      overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Liberar ${esc(n.nome.split(' ')[0])}</h2><p class="muted small">Qual o plano dela? Depois é só montar o treino em "Montar treino da aluna".</p>
        <button class="btn" data-pl="planilha">Planilha R$ 29,90 (treino sai sozinho)</button><button class="btn" data-pl="basico">Essencial</button><button class="btn" data-pl="personalizado">Personalizado</button><button class="btn ghost sm" id="c">Cancelar</button></div></div>`);
      $('#c').onclick = closeOverlay;
      $$('[data-pl]').forEach(x => x.onclick = async () => { $$('[data-pl]').forEach(y => y.disabled = true); try { const pl = x.dataset.pl; if (n.desafio_ini && db.admin.liberarDesafio) await db.admin.liberarDesafio(n.id); else await db.admin.liberarCadastro(n.id, pl === 'planilha' ? 'basico' : pl, pl === 'planilha', !!n.desafio_ini); closeOverlay(); toast(pl === 'planilha' ? `${n.nome.split(' ')[0]} liberada ✓ A planilha dela sai sozinha pelos dias da anamnese.` : `${n.nome.split(' ')[0]} liberada ✓ Agora monta o treino dela.`); go('admin'); } catch (e) { toast(traduzErro(e), true); $$('[data-pl]').forEach(y => y.disabled = false); } });
    });
    if ($('#avIgor') && avisosIgor) avisosIgor.estado().then(e => { const el = $('#avIgor'); if (!el || !['pedir', 'negado'].includes(e) || (e === 'negado' && db.LS.get('avIgorNegado'))) return;
      el.hidden = false; el.innerHTML = `<div class="linhacard" style="border:1px solid var(--accent)"><span class="emp"><b>🔔 ${e === 'pedir' ? 'Liga os avisos neste celular' : 'Avisos bloqueados neste celular'}</b><span class="muted small" style="display:block">${e === 'pedir' ? 'Te aviso quando alguém travar no desafio por saúde ou pedir planilha de corrida.' : 'Libera nos ajustes do celular, em Apps, Igor Sousa Team, Notificações.'}</span></span><button class="btn sm" style="width:auto" id="avIgorOk">${e === 'pedir' ? 'Ligar' : 'Entendi'}</button></div>`;
      $('#avIgorOk').onclick = async () => { if (e === 'negado') { db.LS.set('avIgorNegado', 1); el.hidden = true; return; } $('#avIgorOk').disabled = true;
        const r = await avisosIgor.ligar().catch(() => 'falhou'); if (r !== 'ligado') { toast(r === 'negado' ? 'Você não deixou. Dá pra liberar nos ajustes do celular, em Notificações.' : 'Não consegui ligar agora. Confere a internet e tenta de novo.', true); if ($('#avIgorOk')) $('#avIgorOk').disabled = false; return; }
        el.hidden = true; try { await db.admin.avisoTeste(); toast('Avisos ligados ✓ Mandei um de teste pra você.'); } catch { toast('Avisos ligados ✓'); } }; });
    if ($('#grTreinos')) $('#grTreinos').ontoggle = e => db.LS.set('grTreinos', e.target.open ? 1 : 0);
    $$('[data-saude]').forEach(b => b.onclick = () => { const n = desafio.find(x => x.id === b.dataset.saude); if (!n) return; const p1 = esc(n.nome.split(' ')[0]);
      overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>${p1} marcou um cuidado</h2><ul style="margin:0;padding-left:20px">${marcou(n).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="muted small">O treino do desafio tá travado pra ela até você liberar. Conversa antes. Dor no peito, desmaio, pressão alta ou gestação: só libera com o ok do médico dela.</p>
        ${n.whatsapp ? `<a class="btn wa" href="${wa(n.whatsapp, `Oi ${n.nome.split(' ')[0]}! Aqui é o Igor. Vi que você marcou um cuidado de saúde no desafio. Me conta o que é pra eu ver se dá pra liberar seu treino com segurança?`)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}<button class="btn ghost" id="sLib">Já conversei, liberar o treino</button><button class="btn ghost sm" id="c">Fechar</button></div></div>`);
      $('#c').onclick = closeOverlay;
      $('#sLib').onclick = async () => { $('#sLib').disabled = true; try { await db.admin.liberarSaudeDesafio(n.id); closeOverlay(); toast(`Treino de ${n.nome.split(' ')[0]} liberado ✓`); go('admin'); } catch (e) { toast(traduzErro(e), true); $('#sLib').disabled = false; } }; });
    $$('[data-dispensa]').forEach(b => b.onclick = () => { const n = novos.find(x => x.id === b.dataset.dispensa); if (!n) return;
      overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Tirar da lista?</h2><p class="muted">${esc(n.nome)} sai dos cadastros novos e a conta fica pausada, sem acesso a nada. Dá pra liberar depois em Alunas.</p>
        <div class="row"><button class="btn ghost sm" id="c" style="flex:1">Cancelar</button><button class="btn sm" id="ok" style="flex:1">Tirar</button></div></div></div>`);
      $('#c').onclick = closeOverlay;
      $('#ok').onclick = async () => { $('#ok').disabled = true; try { await db.admin.dispensarCadastro(n.id); closeOverlay(); toast('Tirada da lista.'); go('admin'); } catch (e) { toast(traduzErro(e), true); $('#ok').disabled = false; } };
    });
    on('#volta', () => { if (recarregar) { recarregar = false; secao = 'inicio'; modo = null; go('admin'); } else abrir('inicio'); }); // mandou treino pra várias: recarrega os vencimentos
    $$('[data-fa]').forEach(b => b.onclick = () => { filtroA = b.dataset.fa; const q = $('#busca')?.value || ''; desenhar(); const bu = $('#busca'); if (bu && q) { bu.value = q; bu.oninput(); } });
    on('#ir-semplano', () => { filtroA = 'semplano'; abrir('alunas', 'treino'); });
    on('#hp-semplano', () => { filtroA = 'semplano'; abrir('alunas', 'treino'); }); on('#hp-venc', () => abrir('atualizacoes')); on('#hp-fb', () => abrir('feedbacks')); on('#hp-pag', () => abrir('pagamentos')); on('#hp-sumidas', () => abrir('atencao')); on('#hp-leads', () => { const d = $('#desafioG details'); if (d) d.open = true; $('#desafioG')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    on('#out', async () => { await db.logout(); S.perfil = null; secao = 'inicio'; go('entrada'); });
    on('#minhaSenha', trocarMinhaSenha);
    on('#a-fb', () => abrir('feedbacks')); on('#t-fb', () => abrir('feedbacks'));
    on('#a-duv', () => abrir('duvidas')); on('#a-upd', () => abrir('atualizacoes'));
    $$('[data-vtab]').forEach(b => b.onclick = () => { vtab = b.dataset.vtab; desenhar(); });
    $$('[data-visto]').forEach(b => b.onclick = async () => { try { await db.admin.marcarVisto(b.dataset.visto, b.dataset.v === '1'); const v = venc.find(x => x.id === b.dataset.visto); if (v) v.visto_em = b.dataset.v === '1' ? new Date().toISOString() : null; recalcUpd(); desenhar(); } catch (e) { toast(e.message, true); } });
    on('#ir-alunas', ev => { filtroA = ev?.target?.closest?.('[data-fa-card]')?.dataset.faCard || 'ativas'; abrir('alunas'); }); // 30/12: tocar em Inativas abre direto as inativas
    on('#ir-atencao', () => abrir('atencao')); // 31/12: estava dentro do comentário e o botão não abria nada
    on('#t-treino', () => { filtroA = 'ativas'; abrir('alunas', 'treino'); }); on('#t-ficha', () => { filtroA = 'ativas'; abrir('alunas', 'ficha'); }); on('#t-postural', () => { filtroA = 'ativas'; abrir('alunas', 'postural'); });
    on('#linkCad', linkCadastro); on('#nova', () => formAluna(null, go)); on('#lote', () => formLote(go)); on('#recado', recado); on('#natalAdm', natalPainel);
    const bu = $('#busca'); if (bu) bu.oninput = () => { const q = bu.value.toLowerCase().trim(); $$('#lista .aluna').forEach(r => r.hidden = !r.dataset.nome.includes(q)); };
    $$('[data-aluna]').forEach(b => b.onclick = () => perfilAluna(alunas.find(x => x.id === b.dataset.aluna))); // toque no nome abre o perfil dela (07/12)
    $$('[data-ficha]').forEach(b => b.onclick = () => fichaAnamnese(fichas.get(b.dataset.ficha), desenhar));
    $$('[data-semficha]').forEach(b => b.onclick = () => semAnamnese(alunas.find(x => x.id === b.dataset.semficha) || { id: b.dataset.semficha, nome: 'Aluna' }));
    $$('[data-postural]').forEach(b => b.onclick = () => avaliacaoPostural(alunas.find(x => x.id === b.dataset.postural)));
    $$('[data-treino]').forEach(b => b.onclick = () => b.dataset.renova === '1' ? editorTreino(b.dataset.treino, b.dataset.n, go, { renovar: true, slot: +b.dataset.slot || 1 }) : rotinasAluna(b.dataset.treino, b.dataset.n, go));
    $$('[data-resp],[data-edita],[data-resp2]').forEach(b => b.onclick = () => responder(b));
    // 👏 num toque (um ou todos os "No limite" sem texto): grava a resposta e já tira da contagem
    const aplaudir = async (ids, b) => { if (b) b.disabled = true; try { await db.admin.aplaudir(ids); const agora = new Date().toISOString(); fb.forEach(f => { if (ids.includes(f.id)) { f.resposta_igor = APLAUSO; f.respondida_em = agora; } }); semResposta = fb.filter(precisa); toast(ids.length > 1 ? `${APLAUSO} Respondido em ${ids.length} treinos ✓` : `${APLAUSO} Respondido ✓`); desenhar(); } catch (e) { if (b) b.disabled = false; toast(e.message, true); } };
    $$('[data-aplaude]').forEach(b => b.onclick = () => { const f = fb.find(x => String(x.id) === b.dataset.aplaude); if (f) aplaudir([f.id], b); });
    // ✓ Resolver: sai da lista sem mandar nada pra aluna. "Resolver todos" pede um 2º toque (não tem desfazer)
    const resolver = async (ids, lidas, b) => { if (b) b.disabled = true; try { if (ids.length) await db.admin.resolver(ids); for (const id of lidas) await db.admin.marcarRespostaLida(id); const agora = new Date().toISOString(); fb.forEach(f => { if (ids.includes(f.id)) f.respondida_em = agora; if (lidas.includes(f.id)) f.resposta_aluna_lida_em = agora; }); pres.forEach(x => { if (ids.includes(x.id)) x.respondida_em = agora; }); semResposta = fb.filter(precisa); delasNovas = delasNovas.filter(f => !lidas.includes(f.id)); toast(ids.length + lidas.length > 1 ? `✓ ${ids.length + lidas.length} resolvidos` : '✓ Resolvido'); desenhar(); } catch (e) { if (b) b.disabled = false; toast(e.message, true); } };
    $$('[data-resolve]').forEach(b => b.onclick = () => { const f = fb.find(x => String(x.id) === b.dataset.resolve) || pres.find(x => String(x.id) === b.dataset.resolve); if (f) resolver([f.id], [], b); });
    on('#resolveTodos', () => { const b = $('#resolveTodos'); if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Toca de novo pra resolver todos'; b.classList.remove('ghost'); setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; b.textContent = '✓ Resolver todos'; b.classList.add('ghost'); } }, 4000); return; } resolver([...fb.filter(f => !f.resposta_igor && !f.respondida_em), ...pres.filter(x => !x.respondida_em)].map(f => f.id), delasNovas.map(f => f.id), b); });
    on('#aplaudeTodos', () => aplaudir(semResposta.filter(soAplauso).map(f => f.id), $('#aplaudeTodos')));
    $$('[data-pfoto]').forEach(b => b.onclick = async () => { const url = await db.fotoUrl(b.dataset.pfoto).catch(() => null); if (!url) return toast('Não consegui abrir a foto agora.', true); overlay(`<div class="modal" id="pm"><div class="box" style="padding:12px;display:flex;flex-direction:column;gap:10px"><b>${esc(b.dataset.pnome)} · treino presencial</b><img src="${url}" alt="" style="width:100%;max-height:70vh;object-fit:contain;border-radius:10px"><button class="btn ghost sm" id="pmX">Fechar</button></div></div>`); $('#pmX').onclick = closeOverlay; $('#pm').addEventListener('click', e => { if (e.target.id === 'pm') closeOverlay(); }); });
    $$('[data-lida]').forEach(b => b.onclick = async () => { const f = fb.find(x => String(x.id) === b.dataset.lida); try { await db.admin.marcarRespostaLida(b.dataset.lida); if (f) f.resposta_aluna_lida_em = new Date().toISOString(); const i = delasNovas.indexOf(f); if (i >= 0) delasNovas.splice(i, 1); desenhar(); } catch (e) { toast(e.message, true); } });
    if (secao === 'duvidas') carregarDuvidas();
    on('#t-nutri', () => N.painel(alunas.filter(a => a.ativa), new Map(anam.map(x => [x.id, x])), { overlay, closeOverlay, $, $$, esc, toast, salvar: (id, v) => db.admin.setNutri(id, v) }));
    on('#ir-ret', () => abrir('retencao')); on('#ir-pag', () => abrir('pagamentos')); on('#a-avisos', () => abrir('avisos'));
    if (secao === 'retencao') G.telaRetencao($('#gs'), { db, alunas: ativas, protegidas: protegeram, abrirPerfil: id => perfilAluna(alunas.find(a => a.id === id)), avisar: (ids, rot) => { avisoIni = { ids, rot }; abrir('avisos'); } });
    if (secao === 'pagamentos') G.telaPagamentos($('#gs'), { db, alunas });
    if (secao === 'avisos') { G.telaAvisos($('#gs'), { db, alunas, filtros: [['parada', 'Sem treinar 7+ dias', a => a.dias_sem_treinar >= 7], ['vencendo', 'Treino vencendo', a => diasPraVencer(a) != null && diasPraVencer(a) <= 7]], inicial: avisoIni }); avisoIni = null; }
    on('#ir-pres', () => abrir('presencial'));
    if (secao === 'presencial') { const el = $('#pres'); import('./presencial.js').then(m => m.montarPresencial(el, db)).catch(() => { el.innerHTML = '<p class="muted">Não abriu agora. Confere a internet e tenta de novo.</p>'; }); }
    on('#t-exercicios', () => abrir('exercicios')); on('#t-modelos', () => abrir('modelos'));
    if (secao === 'exercicios') montarExercicios($('#bib'), db);
    if (secao === 'modelos') montarModelos($('#bib'), db, { aoEnviar: () => { recarregar = true; } });
  }

  async function carregarDuvidas() {
    try { duvidas = duvidas || await (db.assistente?.duvidasRecentes?.() || Promise.resolve([])); } catch { const el = $('#duv'); if (el) el.innerHTML = '<p class="muted">Não deu pra carregar agora.</p>'; return; }
    const el = $('#duv'); if (el) el.innerHTML = duvidas.length ? duvidas.map(d => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b style="font-size:13px">${esc(d.profiles?.nome || 'Aluna')}</b>${DOR.test(d.texto || '') ? ' <span class="pill warn">dor</span>' : ''} <span class="muted small">· ${new Date(d.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span><p class="muted" style="margin-top:2px">${esc(d.texto)}</p></div>`).join('') : '<p class="muted">Nenhuma dúvida ainda.</p>';
  }

  // Ficha da aluna: tudo dela num lugar só (no lugar dos 4 botões em cada nome)
  function fichaAluna(a) {
    if (!a) return; const fi = fichas.get(a.id);
    const linha = (id, icone, txt, sub = '') => `<button class="linhacard" ${id}><span>${svg(icone)}<b>${txt}</b></span><span class="muted">${sub} ${svg('seta')}</span></button>`;
    overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;margin-top:20px">
      <div class="row between"><h2>${esc(a.nome)}</h2><button class="btn ghost sm" id="c" style="width:auto">Fechar</button></div>
      <p class="muted">${a.dias_sem_treinar === 999 ? 'Nunca treinou no app' : a.dias_sem_treinar === 0 ? 'Treinou hoje' : pl(a.dias_sem_treinar, 'dia', 'dias') + ' sem treinar'} · ${pl(a.treinos_mes, 'treino', 'treinos')} no mês · ${a.pontos} pts${a.ativa ? '' : ' · <b>pausada</b>'}</p>
      ${alertaSaude(fi) ? '<p class="pill warn" style="align-self:flex-start">⚠ pede liberação médica antes de HIIT/carga alta</p>' : ''}
      ${linha(`data-treino="${a.id}" data-n="${esc(a.nome)}"`, 'treino', 'Treino')}
      ${linha(fi ? `data-ficha="${a.id}"` : `data-semficha="${a.id}"`, 'anam', 'Anamnese', statusAnamnese(fi, a.id))}
      ${linha(`data-postural="${a.id}"`, 'post', 'Avaliação postural')}
      ${linha(`data-ac="${a.id}"`, 'ver', 'Acesso ao app', a.ativa ? '' : 'pausado')}
      ${a.whatsapp ? `<a class="btn wa sm" href="${wa(a.whatsapp, `Oi ${a.nome.split(' ')[0]}! `)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}
    </div></div>`);
    $('#c').onclick = closeOverlay;
    const box = $('#m');
    box.querySelector('[data-treino]').onclick = () => { closeOverlay(); rotinasAluna(a.id, a.nome, go); };
    box.querySelector('[data-ficha],[data-semficha]').onclick = () => { closeOverlay(); fi ? fichaAnamnese(fi, desenhar) : semAnamnese(a); };
    box.querySelector('[data-postural]').onclick = () => { closeOverlay(); avaliacaoPostural(a); };
    box.querySelector('[data-ac]').onclick = () => { closeOverlay(); acesso(a).catch(e => toast('Não abriu o acesso: ' + (e?.message || e), true)); };
  }

  // Pontos à mão (10/12): indicação de amiga (+300, uma vez por amiga) ou outro motivo. Some na hora no saldo dela.
  function darPontos(a) {
    const outras = alunas.filter(x => x.id !== a.id).sort((x, y) => x.nome.localeCompare(y.nome));
    overlay(`<div class="modal" id="m"><div class="box" style="padding:18px;display:flex;flex-direction:column;gap:12px"><h2>Pontos pra ${esc(a.nome.split(' ')[0])}</h2>
      <div class="pills" style="display:flex;gap:6px"><button class="pill on" data-tp="ind">Indicação +300</button><button class="pill" data-tp="out">Outro</button></div>
      <div id="dpInd"><label class="l">Quem ela indicou (a amiga que entrou)</label><select class="input" id="dpAmiga"><option value="">Escolhe a amiga…</option>${outras.map(x => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select>
        <p class="muted small" style="margin-top:6px">Uma vez por amiga: se essa indicação já foi paga, não paga de novo.</p></div>
      <div id="dpOut" hidden><label class="l">Quantos pontos</label><input class="input" id="dpN" type="number" inputmode="numeric" min="1" max="5000" value="100"><label class="l" style="margin-top:8px">Motivo (aparece pra ela)</label><input class="input" id="dpM" maxlength="60" placeholder="ex. bônus do desafio"></div>
      <button class="btn" id="dpOk">Dar pontos</button><button class="btn ghost sm" id="dpX">Cancelar</button></div></div>`);
    let tipo = 'ind';
    $$('[data-tp]').forEach(b => b.onclick = () => { tipo = b.dataset.tp; $$('[data-tp]').forEach(x => x.classList.toggle('on', x === b)); $('#dpInd').hidden = tipo !== 'ind'; $('#dpOut').hidden = tipo !== 'out'; });
    $('#dpX').onclick = closeOverlay;
    $('#dpOk').onclick = async () => {
      const b = $('#dpOk'); let motivo, pts, ref;
      if (tipo === 'ind') { ref = $('#dpAmiga').value; if (!ref) return toast('Escolhe a amiga que ela indicou.', true); motivo = 'indicacao'; pts = 300; }
      else { pts = Math.round(+$('#dpN').value); if (!(pts > 0 && pts <= 5000)) return toast('Coloca de 1 a 5000 pontos.', true); motivo = 'manual'; ref = ($('#dpM').value.trim() || 'Bônus do Igor').slice(0, 60) + ' · ' + Date.now().toString(36); }
      b.disabled = true; b.textContent = 'Salvando…';
      try { const ok = await db.registrarPontos(a.id, motivo, pts, ref); closeOverlay(); toast(ok ? `+${pts} pontos pra ${a.nome.split(' ')[0]} ✓` : 'Essa indicação já tinha sido paga.', !ok); }
      catch (e) { b.disabled = false; b.textContent = 'Dar pontos'; toast('Não salvou: ' + (e?.message || e), true); }
    };
  }

  // Perfil da aluna (07/12, Igor: "quero que todo aluno tenha um perfil igual o MFIT tem"). Página inteira, abre ao tocar no nome.
  // Cabeçalho com os dados dela + abas Treinos (rotinas), Histórico (treinos feitos com nota e comentário), Ficha e Avaliação.
  async function perfilAluna(a, aba = 'treinos') {
    if (!a) return; const fi = fichas.get(a.id);
    let d = { perfil: {}, sessoes: [] }; try { d = await db.admin.perfilAluna(a.id); } catch {}
    const p = { ...a, ...d.perfil }, idade = p.nascimento ? Math.floor((Date.now() - new Date(p.nascimento)) / 31557600000) : null;
    const desde = p.created_at ? new Date(p.created_at).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '') : '';
    const ult = a.dias_sem_treinar === 999 ? 'nunca treinou no app' : a.dias_sem_treinar === 0 ? 'treinou hoje' : a.dias_sem_treinar === 1 ? 'treinou ontem' : `último treino há ${a.dias_sem_treinar} dias`;
    const sub = [OBJ_TXT[p.objetivo] || p.objetivo, NIVEL_TXT[p.experiencia]].filter(Boolean).join(' | ');
    const abas = [['treinos', 'Treinos'], ['historico', 'Histórico'], ['cargas', 'Cargas'], ['ficha', 'Ficha'], ['avaliacao', 'Avaliação']];
    const dt = s => new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const hist = d.sessoes.length ? d.sessoes.map(x => `<div class="pa-treino"><div class="row between"><b>${esc(x.titulo || 'Treino')}</b><span class="muted small">${dt(x.finalizada_em)}</span></div>
        <span class="muted small">${x.duracao_s ? Math.round(x.duracao_s / 60) + ' min · ' : ''}${x.exercicios_total ? `${x.exercicios_feitos}/${x.exercicios_total} exercícios` : 'presencial'}${x.nota ? ` · nota ${x.nota / 2}★` : ''}${x.esforco ? ` · esforço ${x.esforco}/10` : ''}</span>
        ${comentDela(x.comentario) ? `<p class="pa-coment">“${esc(comentDela(x.comentario))}”</p>` : ''}${comentApp(x.comentario) ? `<p class="muted small">${comentApp(x.comentario)}</p>` : ''}${x.resposta_igor ? `<span class="muted small">Você: ${esc(x.resposta_igor)}</span>` : ''}</div>`).join('') : '<p class="muted">Ela ainda não fez treino no app.</p>';
    const item = (k, v) => v ? `<div class="pa-item"><span class="muted small">${k}</span><b>${esc(String(v))}</b></div>` : '';
    const ficha = `<div class="pa-grade">${item('Objetivo', OBJ_TXT[p.objetivo] || p.objetivo)}${item('Nível', NIVEL_TXT[p.experiencia] || p.experiencia)}${item('Idade', idade && idade + ' anos')}${item('Peso', p.peso_kg && p.peso_kg + ' kg')}${item('Altura', p.altura_m && String(p.altura_m).replace('.', ',') + ' m')}${item('Dias por semana', p.dias_semana)}${item('Onde treina', p.local_treino)}${item('Tempo de treino', p.tempo_treino_min && p.tempo_treino_min + ' min')}</div>
      ${p.limitacoes ? `<div class="pa-item"><span class="muted small">Limitações / dores</span><b>${esc(p.limitacoes)}</b></div>` : ''}
      ${alertaSaude(fi) ? '<p class="pill warn" style="align-self:flex-start">⚠ pede liberação médica antes de HIIT/carga alta</p>' : ''}
      <button class="btn ghost sm" id="paAnam">${fi ? 'Ver anamnese completa' + (statusAnamnese(fi, a.id) ? ' · ' + statusAnamnese(fi, a.id) : '') : 'Anamnese: ' + statusAnamnese(fi, a.id)}</button>`;
    const aval = `<p class="muted">Fotos e avaliação postural dela.</p><button class="btn ghost sm" id="paPost">Avaliação postural</button>`;
    overlay(`<div class="modal pa-modal" id="pa"><div class="box pa-box">
      <div class="row between"><button class="btn ghost sm" id="paF" style="width:auto">‹ Voltar</button><span class="row" style="gap:6px;width:auto"><button class="btn ghost sm" id="paPts" style="width:auto">＋ Pontos</button><button class="btn ghost sm" id="paAc" style="width:auto">Opções</button></span></div>
      <div class="pa-cab"><span class="pa-av">${esc((a.nome || '?').trim()[0] || '?')}</span><div style="min-width:0"><h2>${esc(a.nome)}</h2>
        <p class="muted small">${[idade && idade + ' anos', p.plano === 'personalizado' ? 'Personalizado' : 'Essencial', desde && 'aluna desde ' + desde].filter(Boolean).join(' · ')}</p>
        ${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><span class="pill ${a.ativa ? 'on' : 'warn'}">${a.ativa ? 'ativa' : 'inativa'}</span>${p.whatsapp ? `<a class="btn wa sm" style="width:auto" href="${wa(p.whatsapp, `Oi ${a.nome.split(' ')[0]}! `)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div></div></div>
      <div class="pa-nums"><div><b>${a.treinos_mes ?? 0}</b><span>treinos no mês</span></div><div><b>${a.dias_sem_treinar === 999 ? '–' : a.dias_sem_treinar}</b><span>${a.dias_sem_treinar === 999 ? 'nunca treinou' : 'dias sem treinar'}</span></div><div><b>${a.pontos ?? 0}</b><span>pontos</span></div></div>
      <p class="muted small">${ult}</p>
      <div id="paGs" style="display:flex;flex-direction:column;gap:8px"></div>
      <div class="pa-abas" role="tablist">${abas.map(([k, t]) => `<button role="tab" class="${k === aba ? 'on' : ''}" data-paaba="${k}">${t}</button>`).join('')}</div>
      <div id="paConteudo" class="pa-conteudo">${aba === 'historico' ? hist : aba === 'ficha' ? ficha : aba === 'avaliacao' ? aval : '<p class="muted">Carregando…</p>'}</div>
    </div></div>`);
    $('#paF').onclick = closeOverlay;

    $('#paPts').onclick = () => darPontos(a);
    $('#paAc').onclick = () => { closeOverlay(); acesso(a).catch(e => toast('Não abriu o acesso: ' + (e?.message || e), true)); };
    $$('[data-paaba]').forEach(b => b.onclick = () => perfilAluna(a, b.dataset.paaba));
    G.blocoPerfil($('#paGs'), db, a); if (aba === 'cargas') G.abaCargas($('#paConteudo'), db, a.id);
    if (aba === 'treinos') rotinasAluna(a.id, a.nome, go, { alvo: $('#paConteudo') });
    if ($('#paAnam')) $('#paAnam').onclick = () => { closeOverlay(); fi ? fichaAnamnese(fi, desenhar) : semAnamnese(a); };
    if ($('#paPost')) $('#paPost').onclick = () => { closeOverlay(); avaliacaoPostural(a); };
  }

  function trocarMinhaSenha() {
    overlay(`<div class="modal" id="m"><form class="box" id="fs" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>Trocar minha senha</h2>
      <div class="field"><label class="l" for="n0">Senha de agora</label>${campoSenha('n0', '', 'current-password')}</div>
      <div class="field"><label class="l" for="n1">Nova senha</label>${campoSenha('n1', '6 ou mais')}</div><div class="field"><label class="l" for="n2">Repete a senha</label>${campoSenha('n2', 'repete')}</div>
      <p class="err" id="e" hidden></p><div class="row" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn ghost sm" id="c" style="flex:1 1 120px;min-width:0">Cancelar</button><button class="btn sm" id="s" style="flex:1 1 120px;min-width:0">Salvar</button></div></form></div>`);
    $('#c').onclick = closeOverlay;
    $('#fs').onsubmit = async ev => { ev.preventDefault(); const e = $('#e'), n0 = $('#n0').value, n1 = $('#n1').value, n2 = $('#n2').value;
      const er = !n0.trim() ? 'Digita a senha de agora (a que você usa pra entrar).' : n1.length < 6 ? `A senha precisa ter pelo menos 6 letras ou números (você digitou ${n1.length}).` : n1 !== n1.trim() ? 'A senha não pode começar nem terminar com espaço.' : n1 !== n2 ? 'As duas senhas não estão iguais.' : '';
      if (er) { e.textContent = er; e.hidden = false; return; } if ($('#s').disabled) return; e.hidden = true; $('#s').disabled = true; $('#s').textContent = 'Salvando…';
      try { if (!(await db.conferirSenha(n0))) { e.textContent = 'A senha de agora não confere.'; e.hidden = false; $('#s').disabled = false; $('#s').textContent = 'Salvar'; return; }
        await db.trocarSenha(n1); closeOverlay(); toast('Senha trocada ✓ Na próxima vez, entra com ela.'); }
      catch (x) { e.textContent = traduzErro(x); e.hidden = false; $('#s').disabled = false; $('#s').textContent = 'Salvar'; } };
  }

  async function acesso(a) {
    const { data } = await db.sb.from('profiles').select('*').eq('id', a.id).single(); // '*': planilha_auto (031) sem quebrar se a coluna ainda não existir
    { const al = alunas.find(x => x.id === a.id); if (al && data) data.ativa = al.ativa; } // mesmo estado da lista (acabou de inativar/reativar)
    const { data: u } = await db.sb.rpc('email_de', { uid: a.id }).then(r => r, () => ({ data: null })); // o rpc do Supabase não tem .catch: travava o "Acesso ao app"
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${esc(data.nome)}</h2>
      <button class="btn wa sm" id="envAc">Enviar acesso no WhatsApp</button>
      <div class="card" id="vol"><b>🏋️ Volume por semana</b><p class="muted small">Carregando…</p></div>
      <button class="btn ghost sm" id="zera">Zerar senha (gera uma senha provisória nova)</button>
      ${'planilha_auto' in data ? `<button class="btn ghost sm" id="pauto">${data.planilha_auto ? '📋 Planilha automática (R$ 29,90): ligada · desligar' : '📋 Ligar planilha automática (R$ 29,90)'}</button>` : ''}
      <button class="btn ghost sm" id="c">Fechar</button>
      <div style="border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:6px">
        <button class="btn sm" id="pausa" style="min-height:48px${data.ativa ? ';background:#c62828;color:#fff' : ''}">${data.ativa ? 'Inativar aluna' : 'Reativar aluna'}</button>
        <p class="muted small">${data.ativa ? 'Ela vai pra Inativas e o app dela mostra "acesso pausado". Treinos, pontos e histórico ficam guardados.' : 'Ela tá inativa. Reativando, volta pra Ativas e o app libera tudo como estava.'}</p>
      </div></div></div>`);
    // Plano de planilha: ela recebe sozinha o modelo marcado na Biblioteca (pelos dias e local da anamnese) e, quando vence, o modelo do mês
    if ($('#pauto')) $('#pauto').onclick = async () => { const b = $('#pauto'), estava = !!data.planilha_auto; b.disabled = true; try { await db.admin.setPlanilhaAuto(a.id, !estava); closeOverlay(); toast(estava ? 'Planilha automática desligada: o treino dela volta a ser montado por você' : 'Planilha automática ligada ✓ Ela recebe a planilha quando abrir o app (se já mandou a anamnese e não tem treino valendo)'); } catch (e) { b.disabled = false; toast(traduzErro(e), true); } };
    // Gera a senha provisória (migração 036) e mostra o botão de mandar no WhatsApp (abrir o WhatsApp depois de esperar o servidor é bloqueado no celular)
    const pn = String(data.nome || '').split(' ')[0];
    const gera = (b, rotulo, boasVindas) => async () => {
      if (b.disabled) return;
      if (b.dataset.ok !== '1' && (!boasVindas || data.senha_trocada)) { b.dataset.ok = '1'; b.textContent = boasVindas ? `${pn} já criou senha própria. Toca de novo pra gerar uma nova` : 'Toca de novo pra confirmar'; return; }
      b.disabled = true; b.textContent = 'Gerando senha…';
      const { data: w, error } = await db.sb.rpc('zerar_senha', { uid: a.id });
      if (error) { b.disabled = false; b.dataset.ok = ''; b.textContent = rotulo; toast(traduzErro(error), true); return; }
      closeOverlay();
      const msg = boasVindas ? msgAcesso(data.nome, u || '(e-mail dela)', data.sexo, w) : `Oi ${pn}! Gerei uma senha nova pro app 🔑\n\nLogin: ${u || '(seu e-mail)'}\nSenha provisória: ${w}\n(copia e cola do jeito que está)\n\nQuando entrar, o app pede pra você criar a sua.`;
      overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>Senha provisória pronta ✓</h2><p class="muted">A senha de ${esc(pn)} agora é <b style="font-size:1.125rem;letter-spacing:.04em;user-select:all">${esc(w)}</b>. Ela vai na mensagem. No 1º acesso o app obriga ${esc(pn)} a criar a senha dela.</p>
        <a class="btn wa sm" href="${wa(data.whatsapp, msg)}" target="_blank" rel="noopener">Mandar no WhatsApp</a>
        <button class="btn ghost sm" id="c">Fechar</button></div></div>`); $('#c').onclick = closeOverlay; };
    $('#envAc').onclick = gera($('#envAc'), 'Enviar acesso no WhatsApp', true);
    $('#zera').onclick = gera($('#zera'), 'Zerar senha (gera uma senha provisória nova)', false);
    db.admin.volumeSemanal(a.id).then(v => { const el = $('#vol'); if (!el) return; const mx = Math.max(1, ...v.map(x => x.kg)), ult = v[v.length - 1].kg, ant = v[v.length - 2].kg;
      el.innerHTML = `<b>🏋️ Volume por semana</b><p class="muted small">Peso × repetições de todas as séries com carga (últimas 6 semanas)</p>` + v.map(x => `<div class="row" style="gap:8px;align-items:center;margin-top:4px"><span class="small muted" style="width:44px">${x.semana.slice(8, 10)}/${x.semana.slice(5, 7)}</span><span style="flex:1;height:10px;border-radius:5px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:${Math.round(x.kg / mx * 100)}%;background:var(--accent)"></i></span><span class="small" style="width:76px;text-align:right">${x.kg.toLocaleString('pt-BR')} kg</span></div>`).join('') + (ant ? `<p class="small mt">${ult >= ant ? '↑' : '↓'} ${Math.abs(Math.round((ult - ant) / ant * 100))}% em relação à semana passada</p>` : ''); })
      .catch(() => { const el = $('#vol'); if (el) el.innerHTML = '<b>🏋️ Volume por semana</b><p class="muted small">Não deu pra carregar agora.</p>'; });
    $('#c').onclick = closeOverlay; $('#pausa').onclick = async () => { const b = $('#pausa'); if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = data.ativa ? `Toca de novo pra inativar ${pn}` : `Toca de novo pra reativar ${pn}`; return; } b.disabled = true; try { await db.admin.setAtiva(a.id, !data.ativa); closeOverlay(); toast(data.ativa ? `${pn} inativada ✓` : `${pn} reativada ✓`); const al = alunas.find(x => x.id === a.id); if (al) al.ativa = !data.ativa; a.ativa = !data.ativa; ativas = alunas.filter(x => x.ativa); filtroA = data.ativa ? 'inativas' : 'ativas'; desenhar(); } catch (e) { b.disabled = false; toast(e.message, true); } };
  }

  // Responder (ou editar a resposta) vendo o que ela escreveu
  function responder(b) {
    const id = b.dataset.resp || b.dataset.edita || b.dataset.resp2, f = fb.find(x => String(x.id) === String(id)) || {}, de2 = !!b.dataset.resp2, nomeA = String(f.profiles?.nome || 'Ela').split(' ')[0];
    // Conversa sem coluna nova: a resposta nova vai embaixo da anterior, com o que ela escreveu no meio (ela vê tudo e pode responder de novo)
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${de2 ? 'Responder ' + esc(nomeA) : b.dataset.edita ? 'Editar resposta' : 'Responder'}</h2><div class="card" style="background:#101012"><b>${esc(f.profiles?.nome || '')} · ${esc(f.titulo || '')} · ${fmtData(f.finalizada_em)}</b><p class="muted">esforço ${f.esforco ?? '–'} · nota ${f.nota ?? '–'}${f.exercicios_total ? ` · ${f.exercicios_feitos ?? 0} de ${f.exercicios_total} exercícios` : ''}${f.duracao_s ? ` · ${f.duracao_s < 60 ? "&lt;1" : Math.round(f.duracao_s / 60)} min` : ''}</p>${comentDela(f.comentario) ? `<p style="margin-top:6px">"${esc(comentDela(f.comentario))}"</p>` : ''}${comentApp(f.comentario) ? `<p class="muted small">${comentApp(f.comentario)}</p>` : ''}${f.resposta_igor && (de2 || f.resposta_aluna) ? `<p class="muted small" style="margin-top:6px;white-space:pre-line">↳ você: ${esc(f.resposta_igor)}</p>` : ''}${f.resposta_aluna ? `<p style="margin-top:6px">↳ ${esc(nomeA)}: "${esc(f.resposta_aluna)}"</p>` : ''}<details id="sers" style="margin-top:8px"><summary class="small" style="color:var(--accent-t);font-weight:700;min-height:36px">Ver as cargas dela nesse treino ▾</summary><div class="small muted" id="sersL">Carregando…</div></details></div><textarea class="input" id="t" placeholder="No seu jeito...">${esc(b.dataset.edita ? f.resposta_igor || '' : '')}</textarea><div class="row"><button class="btn ghost sm" id="c" style="flex:1">Cancelar</button><button class="btn sm" id="s" style="flex:1">Enviar</button></div></div></div>`);
    // Personalizado: responde vendo kg × reps de cada exercício (antes só via esforço/nota e o comentário)
    const semAc = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), com = semAc(f.comentario);
    Promise.resolve().then(() => db.seriesDe(id)).then(rows => { const el = $('#sersL'); if (!el) return; if (!rows?.length) { el.textContent = 'Nenhuma série registrada nesse treino.'; return; }
      const por = {}; rows.forEach(r => (por[r.exercicio_nome] ||= []).push(r));
      el.innerHTML = Object.entries(por).map(([n, l]) => { const cita = com && semAc(n).split(/\s+/).filter(w => w.length > 4).some(w => com.includes(w)); return `<p style="margin-top:4px${cita ? ';color:var(--fg)' : ''}">${cita ? '⚠️ ' : ''}<b>${esc(n)}</b>: ${l.map(r => `${r.kg ?? '–'}${r.kg != null ? ' kg' : ''} × ${r.reps ?? '–'}${r.drops?.length ? ' + ' + r.drops.map(d => `${d.kg ?? '–'}×${d.reps ?? '–'}`).join(' + ') : ''}`).join(' · ')}</p>`; }).join(''); })
      .catch(() => { const el = $('#sersL'); if (el) el.textContent = 'Não consegui carregar as séries agora.'; });
    // Ela pediu troca de exercício: o Igor já abre o treino dela daqui (a troca vale a partir do próximo treino, sem ela trocar toda vez)
    if (f.aluna_id && $('#sersL')) { $('#sersL').insertAdjacentHTML('afterend', '<button class="btn ghost sm" id="edtA" style="margin-top:6px">✎ Mudar o treino dela (vale a partir do próximo)</button>'); $('#edtA').onclick = () => { closeOverlay(); editorTreino(f.aluna_id, f.profiles?.nome || '', go); }; }
    $('#c').onclick = closeOverlay; $('#s').onclick = async () => { const tx = $('#t').value.trim(); if (!tx) { toast('Escreve a resposta antes de enviar.', true); $('#t').focus(); return; } try { await db.admin.responder(id, de2 ? `${f.resposta_igor}\n\n${nomeA}: "${f.resposta_aluna}"\n\n${tx}` : tx); if (de2) await db.admin.marcarRespostaLida(id).catch(() => {}); closeOverlay(); toast('Respondido ✓ (aparece na tela inicial dela)'); go('admin'); } catch (e) { toast(e.message, true); } };
  }
  // Desafio de Natal (09/12): quem entrou, tamanho da camiseta, pontos e dias com as 3 metas
  async function natalPainel() {
    overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;max-height:85vh;overflow:auto"><h2>🎄 Desafio de Natal</h2><p class="muted small">Carregando…</p></div></div>`);
    const l = (db.natalPainel ? await db.natalPainel() : null) || [];
    const tam = {}; l.forEach(x => { if (x.tamanho) tam[x.tamanho] = (tam[x.tamanho] || 0) + 1; });
    $('#m .box').innerHTML = `<h2>🎄 Desafio de Natal</h2><p class="muted small">${l.length} inscritas · completa quem bate as 3 metas (treino, água, cardio) nos 15 dias</p>
      ${(() => { const fim = new Date() >= new Date('2026-12-25T03:00:00Z'), g = l.filter(x => x.dias_completos >= 15); return `<p class="small"><b>${fim ? 'Resultado final' : 'Até agora'}:</b> ${g.length ? `👕 camiseta pra ${g.map(x => `${esc(x.nome || '')} (${x.tamanho || 'sem tamanho'})`).join(', ')}` : 'ninguém fechou os 15 dias'}${l[0] ? ` · 🥇 mais pontos: ${esc(l.filter(x => x.pontos === l[0].pontos).map(x => x.nome || '').join(', '))} (${l[0].pontos})` : ''}</p>`; })() /* 23/12: fechamento do desafio */}
      <p class="small"><b>Camisetas:</b> ${Object.entries(tam).map(([k, n]) => `${k}: ${n}`).join(' · ') || 'ninguém escolheu ainda'}${l.some(x => !x.tamanho) ? ` · sem tamanho: ${l.filter(x => !x.tamanho).length}` : ''}</p>
      <div>${l.map((x, i) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line);gap:8px"><b style="width:1.6rem">${i + 1}º</b><span style="flex:1">${esc(x.nome || '')}</span><span class="small muted">${x.tamanho || '–'} · ${x.dias_completos}/15 dias</span><b>${x.pontos}</b></div>`).join('') || '<p class="muted">Ninguém entrou ainda.</p>'}</div>
      <button class="btn ghost sm" id="c">Fechar</button>`;
    $('#c').onclick = closeOverlay;
  }
  function recado() { overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>Recado da semana</h2><p class="muted small">Aparece na tela inicial de todas as alunas.</p><textarea class="input" id="t" placeholder="Essa semana é de carga. Anota tudo!"></textarea><input class="input" id="u" placeholder="Link de áudio/vídeo (opcional)"><div class="row"><button class="btn ghost sm" id="c" style="flex:1">Cancelar</button><button class="btn sm" id="s" style="flex:1">Publicar</button></div></div></div>`); $('#c').onclick = closeOverlay; $('#s').onclick = async () => { try { await db.admin.publicarRecado($('#t').value.trim(), $('#u').value.trim() || null); closeOverlay(); toast('Publicado pra todas ✓'); } catch (e) { toast(e.message, true); } }; }

  desenhar();
}

// Cadastro de aluna: chama a Edge Function (cria usuário no Auth + perfil) ------------
async function criarAlunas(rows) {
  const { data: { session } } = await db.sb.auth.getSession();
  const r = await fetch(`${C.SUPABASE_URL}/functions/v1/criar-aluna`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify({ alunas: rows }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Falha ao cadastrar'); return j;
}
// Link do convite (migração 026): a aluna cria a própria conta, faz a ficha e espera o Igor liberar em "Cadastros novos"
const LINK_CADASTRO = 'https://igorsousagomes17-tech.github.io/igor-sousa-team/#convite';
const TXT_CADASTRO = `Oi! Segue o link pra você fazer seu cadastro no app do Igor Sousa Team 💪\n\n${LINK_CADASTRO}\n\nLeva 1 minutinho: cria seu login, responde a ficha rápida e eu libero seu treino.`;
function linkCadastro() {
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px"><h2>Link de cadastro</h2>
    <p class="muted small">A aluna abre o link, cria o login dela e responde a ficha. Ela aparece em "Cadastros novos pelo convite" e só entra quando você liberar.</p>
    <input class="input" id="lcUrl" value="${LINK_CADASTRO}" readonly onclick="this.select()">
    <textarea class="input" id="lcTxt" rows="5">${esc(TXT_CADASTRO)}</textarea>
    <button class="btn" id="lcWa">Mandar no WhatsApp</button>
    <div class="row" style="gap:8px"><button class="btn ghost sm" id="lcCopia" style="flex:1">Copiar mensagem</button>${navigator.share ? '<button class="btn ghost sm" id="lcShare" style="flex:1">Compartilhar</button>' : ''}</div>
    <button class="btn ghost sm" id="lcC">Fechar</button></div></div>`);
  const txt = () => $('#lcTxt').value;
  $('#lcC').onclick = closeOverlay;
  $('#lcWa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(txt()), '_blank'); // abre o WhatsApp dele pra escolher a aluna: quem manda é ele
  $('#lcCopia').onclick = async () => { try { await navigator.clipboard.writeText(txt()); toast('Mensagem copiada ✓'); } catch { $('#lcTxt').select(); toast('Seleciona e copia a mensagem.'); } };
  const sh = $('#lcShare'); if (sh) sh.onclick = () => navigator.share({ title: 'Cadastro Igor Sousa Team', text: txt() }).catch(() => {});
}
function formAluna(_, go) {
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;margin-top:20px"><h2>Nova aluna</h2>
    <input class="input" id="n" placeholder="Nome completo"><input class="input" id="e" type="email" placeholder="E-mail (vai ser o login)"><input class="input" id="w" inputmode="tel" placeholder="WhatsApp com DDD (vai ser a senha inicial)">
    <div class="grid2"><input class="input" id="d" type="date" placeholder="Nascimento"><select class="input" id="s"><option value="F">Feminino</option><option value="M">Masculino</option></select></div>
    <p class="muted small">Depois de cadastrar, toca na aluna e em "Enviar acesso no WhatsApp": o app gera uma senha provisória e ela cria a dela no 1º acesso.</p>
    <div class="row"><button class="btn ghost sm" id="c" style="flex:1">Cancelar</button><button class="btn sm" id="ok" style="flex:1">Cadastrar</button></div></div></div>`);
  $('#c').onclick = closeOverlay;
  $('#ok').onclick = async () => { $('#ok').disabled = true; try { const r = await criarAlunas([{ nome: $('#n').value.trim(), email: $('#e').value.trim(), whatsapp: $('#w').value.trim(), nascimento: $('#d').value || null, sexo: $('#s').value }]); closeOverlay(); toast(`Cadastrada ✓ (${r.criadas} ok, ${r.erros?.length || 0} erro)`); go('admin'); } catch (e) { toast(e.message, true); $('#ok').disabled = false; } };
}
function formLote(go) {
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;margin-top:20px"><h2>Cadastro em lote</h2>
    <p class="muted small">Cola uma linha por aluna: <b>nome; e-mail; whatsapp; nascimento(AAAA-MM-DD); F/M</b>. Pode copiar da planilha do MFIT.</p>
    <textarea class="input" id="t" style="min-height:160px" placeholder="Ana Paula Silva; ana@gmail.com; 62999990000; 1995-03-10; F"></textarea>
    <div class="row"><button class="btn ghost sm" id="c" style="flex:1">Cancelar</button><button class="btn sm" id="ok" style="flex:1">Cadastrar todas</button></div><p class="muted small" id="st"></p></div></div>`);
  $('#c').onclick = closeOverlay;
  $('#ok').onclick = async () => {
    const rows = $('#t').value.split('\n').map(l => l.split(/[;\t]/).map(x => x.trim())).filter(l => l[0] && l[1]).map(([nome, email, whatsapp, nascimento, sexo]) => ({ nome, email, whatsapp, nascimento: nascimento || null, sexo: (sexo || 'F').toUpperCase() }));
    if (!rows.length) return toast('Nenhuma linha válida', true);
    $('#ok').disabled = true; $('#st').textContent = `Cadastrando ${rows.length}...`;
    try { const r = await criarAlunas(rows); $('#st').textContent = `${r.criadas} cadastradas. ${r.erros?.length ? 'Erros: ' + r.erros.map(e => e.email + ' (' + e.erro + ')').join(', ') : ''}`; setTimeout(() => { closeOverlay(); go('admin'); }, 2500); } catch (e) { toast(e.message, true); $('#ok').disabled = false; }
  };
}

// Editor de treino mensal (texto simples, no padrão do PDF) -----------------------------
const EXEMPLO = `# A | Inferior · glúteo e quadríceps | 40
Mobilidade quadril 90/90 | 1 | 1 min cada | 0 | | mobilidade importante
Agachamento no Smith | 4 | 10 | 60 | https://youtu.be/XXXX | pé na largura do quadril | Agachamento livre
Agachamento goblet (calcanhar elevado) | 3 | 12 | 60 | | | | bi 2
Elevação pélvica | 4 | 12 | 60 | | segura 1s em cima
Búlgaro com halter | 3 | 10 cada | 60
Cadeira extensora | 3 | 15 | 45
HIIT na bike | 1 | 10 min | 0 | | 30s forte / 30s leve

# B | Superior · costas e ombro | 40
Puxada alta | 4 | 10 | 60
Remada baixa | 3 | 12 | 60
Elevação lateral | 3 | 15 | 45
Dead bug | 3 | 10 cada | 30
Prancha | 3 | 30s | 30`;

function parseTreinos(txt) {
  const treinos = []; let cur = null;
  txt.split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    if (l.startsWith('#')) { const [letra, nome, dur] = l.slice(1).split('|').map(x => x.trim()); cur = { letra, nome: nome || '', duracao_min: +dur || 40, exercicios: [] }; treinos.push(cur); return; }
    if (!cur) return;
    const [nome, series, reps, descanso, video, dica, alternativa, bi] = l.split('|').map(x => (x || '').trim());
    // bi-set: 8ª coluna "bi 2" (ou só o número), ou a dica "bi-set com o 2"
    const mb = String(bi || '').match(/\d+/), md = String(dica || '').match(/^bi-?set com (?:o )?(\d+)\.?$/i);
    cur.exercicios.push({ nome, series: +series || 3, reps: reps || '12', descanso_s: descanso === '' ? 60 : +descanso, video_url: video || null, dica: md ? null : (dica || null), alternativa: alternativa || null, biset_com: mb ? +mb[0] : md ? +md[1] : null });
  });
  return treinos;
}
function serializar(plano) {
  return plano.treinos.map(t => `# ${t.letra} | ${t.nome} | ${t.duracao_min || 40}\n` + t.exercicios.sort((a, b) => a.ordem - b.ordem).map(e => [e.nome, e.series, e.reps, e.descanso_s, e.video_url || '', e.dica || '', e.alternativa || '', e.biset_com ? 'bi ' + e.biset_com : ''].join(' | ').replace(/( \| )+$/, '')).join('\n')).join('\n\n');
}
// Até 3 planilhas por aluna (027): Academia, Em casa, Viagem... Cada uma tem nome e datas próprias; ela escolhe qual usar no app.
const NOME_PADRAO = 'Treino mensal';
async function editorTreino(alunaId, nome, go, { renovar = false, slot = 1 } = {}) {
  const [atual, planilhas, nota] = await Promise.all([db.admin.planoDe(alunaId, slot), db.admin.planilhasDe ? db.admin.planilhasDe(alunaId).catch(() => []) : [], db.admin.notaDe(alunaId).catch(() => '')]);
  const livre = [1, 2, 3].find(n => !planilhas.some(x => x.slot === n));
  const nomeAtual = atual?.titulo && atual.titulo !== NOME_PADRAO ? atual.titulo : '';
  const seletor = `<div class="cab-planilhas" style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px"><span class="muted small">Planilhas dela (até 3)</span><div class="row" style="gap:6px;flex-wrap:wrap">${planilhas.map(x => `<button type="button" class="pill ${x.slot === slot ? 'on' : ''}" data-plslot="${x.slot}">${x.slot} · ${esc(x.titulo && x.titulo !== NOME_PADRAO ? x.titulo : 'Planilha ' + x.slot)}</button>`).join('')}${!planilhas.some(x => x.slot === slot) ? `<span class="pill on">${slot} · nova</span>` : ''}${livre && planilhas.some(x => x.slot === slot) ? `<button type="button" class="pill" data-plslot="${livre}">＋ nova planilha</button>` : ''}</div>
    <label class="campo">Nome da planilha (ela vê no app)<input class="input" id="plTit" maxlength="30" placeholder="Ex.: Academia, Em casa, Viagem" value="${esc(nomeAtual)}"></label></div>`;
  const hojeStr = hojeIso();
  // Igual ao Mfit: início + duração = vencimento. Treino já vencido ou sem datas começa hoje; senão mantém as datas dela.
  // Vindo das Atualizações (renovar): começa no dia seguinte ao vencimento, com a mesma duração do anterior.
  // (Se venceu há mais de 7 dias, começa hoje: não faz sentido um treino novo que já nasce com uma semana gasta.)
  const venceu = !atual?.fim || atual.fim < hojeStr;
  const durAnt = atual?.inicio && atual?.fim ? Math.max(1, Math.round((new Date(atual.fim) - new Date(atual.inicio)) / 604800000)) : 4;
  const depois = atual?.fim ? somaDias(atual.fim, 1) : null;
  const ini0 = renovar && depois ? (depois < somaDias(hojeStr, -7) ? hojeStr : depois) : !atual?.inicio || venceu ? hojeStr : atual.inicio;
  const sem0 = [1, 2, 3, 4, 5, 6, 8, 12].reduce((m, n) => Math.abs(n - durAnt) < Math.abs(m - durAnt) ? n : m, 4); // o select só tem essas durações
  const sem0b = renovar || !venceu ? sem0 : 4;
  construtor({
    db, titulo: `Treino de ${nome.split(' ')[0]}`, treinos: atual?.treinos || [], salvarTxt: 'Publicar pra aluna',
    cabecalho: (nota ? `<div class="gs-nota" style="margin-bottom:8px"><b>Suas anotações sobre ela</b><p>${esc(nota)}</p></div>` : '') + seletor + camposDatas(ini0, sem0b) + (renovar && depois ? `<p class="muted small">Renovação: o anterior vence em ${brDia(atual.fim)}.</p>` : ''),
    textoParaTreinos: parseTreinos, treinosParaTexto: tr => serializar({ treinos: tr.map(t => ({ ...t, exercicios: t.exercicios.map((e, j) => ({ ...e, ordem: j + 1 })) })) }),
    extras: [
      { id: 'usarLib', txt: '📚 usar da biblioteca', fn: est => escolherModelo(est) },
      { id: 'pAlib', txt: '💾 salvar na biblioteca', fn: est => salvarComoModelo(est.get(), nome) },
      { id: 'pdfAl', txt: '📄 baixar PDF', fn: est => pdfDaAluna(est.get(), nome, $('#ini')?.value || hojeStr) } // 04/12: Igor baixar o treino da aluna em PDF (o mesmo PDF que ela baixa no app, com o que está na tela, publicado ou não)
    ],
    onSalvar: async treinos => { const ini = $('#ini').value || hojeStr, fim = somaFim(ini, +$('#sem').value || 4); await db.admin.salvarPlano(alunaId, ini.slice(0, 7) + '-01', treinos, { inicio: ini, fim, slot, titulo: ($('#plTit')?.value || '').trim() || (slot === 1 ? NOME_PADRAO : 'Planilha ' + slot) }); toast(`Publicado ✓ ${treinos.length} treinos, ${treinos.reduce((n, t) => n + t.exercicios.length, 0)} exercícios · vence em ${brDia(fim)}`); go('admin'); }
  });
  $$('[data-plslot]', $('#mt')).forEach(b => b.onclick = () => { closeOverlay(); editorTreino(alunaId, nome, go, { slot: +b.dataset.plslot }); }); // troca de planilha (o que não foi publicado nessa se perde, igual fechar)
  ligarDatas($('#mt')); // escuta no pop-up do editor (antes somava um listener no document a cada abertura)
}
// Rotinas da aluna (06/12, Igor: "a mesma página de visualização de quanto treino as pessoas têm", igual à do Mfit, só no painel).
// Ativas = a mais recente de cada planilha (até 3); Anteriores = as que já foram substituídas (só pra consultar/baixar PDF).
const OBJ_TXT = { 'Emagrecer': 'Redução de gordura', 'Ganhar massa': 'Hipertrofia', 'Os dois': 'Redução de gordura/hipertrofia', 'Correr melhor': 'Corrida', 'Saúde e disposição': 'Saúde e disposição' };
const NIVEL_TXT = { 'Nunca treinei': 'Iniciante', 'Menos de 6 meses': 'Iniciante', '6 meses a 2 anos': 'Intermediário', 'Mais de 2 anos': 'Avançado' };
const dataCheia = d => d ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "";
async function rotinasAluna(alunaId, nome, go, { verAnt = false, alvo = null } = {}) { // alvo: desenha dentro do perfil da aluna (aba Treinos) em vez de abrir por cima
  let dados; try { dados = await db.admin.rotinasDe(alunaId); } catch (e) { return toast(traduzErro(e), true); }
  const vistos = new Set(), ativas = [], antigas = [], programadas = [], hoje0 = hojeIso();
  // 15/12: rotina com início no futuro = programada (a aluna só vê no dia); a ativa é a mais recente que já começou
  // 23/12 (Igor, "igual o Mfit"): a ativa é a mais recente de cada planilha que ainda está no prazo; a que venceu e as substituídas vão pra Arquivadas
  const ultimaDoSlot = new Set();
  dados.planos.forEach(p => { if (p.inicio && p.inicio > hoje0) return programadas.push(p); const k = p.slot || 1;
    if (vistos.has(k)) return antigas.push(p); vistos.add(k); ultimaDoSlot.add(p.id);
    (p.fim && p.fim < hoje0 ? antigas : ativas).push(p); });
  antigas.sort((a, b) => ((b.fim || b.inicio || '') > (a.fim || a.inicio || '') ? 1 : -1));
  programadas.sort((a, b) => (a.inicio > b.inicio ? 1 : -1));
  ativas.sort((a, b) => (a.slot || 1) - (b.slot || 1));
  const pf = dados.perfil || {}, sub = [OBJ_TXT[pf.objetivo] || pf.objetivo, NIVEL_TXT[pf.experiencia]].filter(Boolean).join(' | ');
  const hoje = hojeIso(), dias = d => Math.round((new Date(d + 'T12:00') - new Date(hoje + 'T12:00')) / 864e5);
  const status = p => { if (p.inicio && p.inicio > hoje) return `<span class="pill">programada · aparece pra ela em ${dataCheia(p.inicio)}</span>`; if (!p.fim) return ''; const n = dias(p.fim); return n < 0 ? `<span class="pill warn">venceu há ${pl(-n, 'dia', 'dias')}</span>` : n <= 5 ? `<span class="pill warn">vence ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'em ' + n + ' dias'}</span>` : `<span class="pill on">em dia</span>`; };
  const tit = p => esc(p.titulo && p.titulo !== NOME_PADRAO ? p.titulo : 'Treino mensal');
  const card = (p, velha) => `<div class="rot-card${velha ? ' velha' : ''}">
      <button class="rot-abre" ${velha ? `data-rver="${p.id}"` : `data-rslot="${p.slot || 1}"`}>
        <span class="rot-ico">${svg('treino')}</span>
        <span class="rot-tx"><b>${tit(p)}</b>
          ${p.inicio ? `<span class="rot-dt">${svg('cal')}${dataCheia(p.inicio)} – ${dataCheia(p.fim)}</span>` : '<span class="rot-dt">sem datas</span>'}
          ${sub ? `<span class="muted small">${esc(sub)}</span>` : ''}
          <span class="muted small">${(p.treinos || []).length ? (p.treinos || []).sort((a, b) => (a.letra || '').localeCompare(b.letra || '')).map(t => esc(t.letra + (t.nome ? ' ' + t.nome : ''))).join(' · ') : 'sem treinos'}</span>
          ${velha ? (p.fim ? `<span class="pill">${p.fim < hoje ? 'terminou em ' + dataCheia(p.fim) : 'substituída'}</span>` : '') : status(p)}</span>
      </button>
      <details class="rot-menu"><summary aria-label="Mais opções">⋮</summary><div>
        ${velha ? `<button data-rver="${p.id}">Ver treinos</button>${ultimaDoSlot.has(p.id) ? `<button data-rrenova="${p.slot || 1}">Renovar (nova rotina a partir desta)</button>` : ''}` : `<button data-rslot="${p.slot || 1}">Editar</button><button data-rrenova="${p.slot || 1}">Renovar (nova rotina a partir desta)</button>`}
        <button data-rpdf="${p.id}">Baixar PDF</button></div></details>
    </div>`;
  const livre = [1, 2, 3].find(n => !ativas.some(x => (x.slot || 1) === n));
  const corpo = `<button class="rot-criar" id="rotN">＋ Criar rotina</button>
    ${ativas.length ? ativas.map(p => card(p, false)).join('') : `<p class="muted">${antigas.length ? 'Nenhuma rotina no prazo agora. As que terminaram estão em Arquivadas, aqui embaixo: dá pra ver ou renovar.' : 'Ela ainda não tem rotina. Cria a primeira aqui em cima.'}</p>`}
    ${programadas.length ? `<p class="muted small" style="margin-top:10px">Programadas (${programadas.length}): já prontas, aparecem pra ela na data de início.</p>${programadas.map(p => card(p, true).replace('rot-card velha', 'rot-card').replace('</b>', '</b>' + status(p))).join('')}` : ''}
    ${antigas.length ? `<button class="btn ghost sm" id="rotAnt">${verAnt ? 'Esconder arquivadas' : `🗂 Arquivadas (${antigas.length})`}</button>${verAnt ? `<p class="muted small">Rotinas que já terminaram ou foram substituídas. Toca pra ver os treinos.</p>${antigas.map(p => card(p, true)).join('')}` : ''}` : ''}
`;
  if (alvo) alvo.innerHTML = corpo;
  else overlay(`<div class="modal" id="rot" style="align-items:flex-start;overflow:auto"><div class="box rot-box">
    <div class="row between"><div class="rot-cab"><span class="av">${esc((nome || '?').trim()[0] || '?')}</span><h2>${esc(nome)}</h2></div><button class="btn ghost sm" id="rotF" style="width:auto">Fechar</button></div>
    <p class="muted small">Rotinas de treino</p>
    ${corpo}
  </div></div>`);
  const box = alvo || $('#rot');
  box.addEventListener('click', e => $$('.rot-menu[open]', box).forEach(d => { if (!d.contains(e.target)) d.open = false; })); // abre um ⋮ por vez; toque fora fecha
  if ($('#rotF')) $('#rotF').onclick = closeOverlay;
  $('#rotN', box).onclick = () => { if (!livre) return toast('Ela já tem 3 rotinas ativas. Edita ou renova uma delas.', true); closeOverlay(); editorTreino(alunaId, nome, go, { slot: livre }); };
  $('#rotAnt', box) && ($('#rotAnt', box).onclick = () => rotinasAluna(alunaId, nome, go, { verAnt: !verAnt, alvo }));
  $$('[data-rslot]', box).forEach(b => b.onclick = () => { closeOverlay(); editorTreino(alunaId, nome, go, { slot: +b.dataset.rslot }); });
  $$('[data-rrenova]', box).forEach(b => b.onclick = () => { closeOverlay(); editorTreino(alunaId, nome, go, { renovar: true, slot: +b.dataset.rrenova }); });
  $$('[data-rver]', box).forEach(b => b.onclick = () => verRotina(b.dataset.rver, nome, { renovar: ultimaDoSlot.has(b.dataset.rver) ? () => { closeOverlay(); const p = dados.planos.find(x => x.id === b.dataset.rver); editorTreino(alunaId, nome, go, { renovar: true, slot: p?.slot || 1 }); } : null }));
  $$('[data-rpdf]', box).forEach(b => b.onclick = async () => {
    if (b.disabled) return; b.disabled = true; const rot = b.innerHTML; if (b.tagName === 'BUTTON' && !b.classList.contains('rot-abre')) b.textContent = 'Gerando PDF…';
    try { const pl0 = await db.admin.planoPorId(b.dataset.rpdf); await pdfDaAluna(pl0?.treinos || [], nome, pl0?.inicio || pl0?.mes || hoje); } catch (e) { toast('Não deu pra gerar o PDF agora. Tenta de novo.', true); }
    if (b.isConnected) { b.disabled = false; b.innerHTML = rot; }
  });
}
// Ver uma rotina arquivada (só leitura): os treinos e exercícios como estavam, com PDF e "Renovar" se for a última daquela planilha
async function verRotina(id, nome, { renovar = null } = {}) {
  let p; try { p = await db.admin.planoPorId(id); } catch (e) { return toast(traduzErro(e), true); }
  if (!p) return toast('Não achei essa rotina.', true);
  const tr = (p.treinos || []).slice().sort((a, b) => (a.letra || '').localeCompare(b.letra || ''));
  const ex = (e, j, a) => { const bi = e.biset_com || a[j - 1]?.biset_com === j + 1; return `<div class="row" style="gap:10px;padding:8px 0;border-top:1px solid #26262a${bi ? ';border-left:3px solid var(--accent);padding-left:8px' : ''}"><b style="min-width:1.4rem;color:var(--muted)">${j + 1}</b><div style="flex:1;min-width:0"><b>${esc(e.nome)}</b><span class="muted small" style="display:block">${esc(String(e.series || ''))}x ${esc(String(e.reps || ''))}${e.descanso_s ? ' · descanso ' + e.descanso_s + 's' : ''}${bi ? ' · bi-set' : ''}</span>${e.dica ? `<span class="small" style="display:block">${esc(e.dica)}</span>` : ''}${e.alternativa ? `<span class="muted small" style="display:block">Ou: ${esc(e.alternativa)}</span>` : ''}</div></div>`; };
  const c = document.createElement('div'); c.className = 'modal camada'; c.style.cssText = 'align-items:flex-start;overflow:auto;z-index:55';
  c.innerHTML = `<div class="box rot-box" style="margin:20px 0">
    <div class="row between"><div><h2>${esc(p.titulo && p.titulo !== NOME_PADRAO ? p.titulo : 'Treino mensal')}</h2><p class="muted small">${esc(nome)}${p.inicio ? ' · ' + dataCheia(p.inicio) + ' – ' + dataCheia(p.fim) : ''} · arquivada</p></div><button class="btn ghost sm" id="vrF" style="width:auto">Fechar</button></div>
    <div class="row" style="gap:8px">${renovar ? '<button class="btn sm" id="vrR" style="flex:1">Renovar a partir desta</button>' : ''}<button class="btn ghost sm" id="vrP" style="flex:1">Baixar PDF</button></div>
    ${tr.length ? tr.map(t => `<div class="card" style="margin:0"><b style="color:var(--accent-t)">Treino ${esc(t.letra || '')}${t.nome ? ' · ' + esc(t.nome) : ''}</b>${t.duracao_min ? `<span class="muted small"> · ~${t.duracao_min} min</span>` : ''}${(t.exercicios || []).length ? t.exercicios.map(ex).join('') : '<p class="muted small">sem exercícios</p>'}</div>`).join('') : '<p class="muted">Essa rotina não tem treinos.</p>'}
  </div>`;
  $('#overlay').appendChild(c);
  $('#vrF', c).onclick = () => c.remove();
  $('#vrP', c).onclick = async () => { $('#vrP', c).disabled = true; await pdfDaAluna(tr, nome, p.inicio || p.mes || hojeIso()); if (c.isConnected) $('#vrP', c).disabled = false; };
  if ($('#vrR', c)) $('#vrR', c).onclick = () => { c.remove(); renovar(); };
}
async function pdfDaAluna(treinos, nome, ini) {
  const b = $('#pdfAl'), rot = b?.textContent; if (b) { if (b.disabled) return; b.disabled = true; b.textContent = 'Gerando PDF…'; }
  try {
    const tr = (treinos || []).filter(x => x.exercicios?.length); if (!tr.length) throw new Error('vazio');
    const m = await import('./pdf.js').catch(() => import('./pdf.js?r=' + Date.now()));
    const r = await m.gerarPdfTreino({ mes: ini, treinos: tr.map(t => ({ ...t, exercicios: t.exercicios.map((e, j) => ({ ...e, ordem: j + 1 })) })) }, { nome }, null, () => true);
    if (r === 'download') toast('PDF salvo na pasta Downloads ✓');
  } catch (e) { toast(e?.message === 'vazio' ? 'Esse treino ainda não tem exercício.' : 'Não deu pra gerar o PDF agora. Confere a internet e tenta de novo.', true); }
  if (b?.isConnected) { b.disabled = false; b.textContent = rot; }
}
async function escolherModelo(est) {
  let ms = []; try { ms = await db.admin.modelos(); } catch (e) { return toast(e.message, true); }
  if (!ms.length) return toast('Ainda não tem treino na biblioteca. Salva um primeiro (Biblioteca de treinos).', true);
  const c = document.createElement('div'); c.className = 'modal camada'; c.style.cssText = 'align-items:flex-start;overflow:auto;z-index:55';
  c.innerHTML = `<div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;margin:20px 0;max-width:460px;width:100%"><div class="row between"><h2>Usar da biblioteca</h2><button class="btn ghost sm" id="emC" style="width:auto">Voltar</button></div><p class="muted small">Substitui o que está no editor. Depois você ajusta o que quiser antes de publicar.</p><div class="lista">${ms.map(m => `<button class="aluna" data-em="${m.id}"><span class="av">${(m.treinos || []).length}</span><span class="t"><b>${esc(m.nome)}</b><span>${(m.treinos || []).map(t => t.letra + (t.nome ? ' ' + esc(t.nome) : '')).join(' · ')}</span></span></button>`).join('')}</div></div>`;
  $('#overlay').appendChild(c); $('#emC', c).onclick = () => c.remove();
  $$('[data-em]', c).forEach(b => b.onclick = () => { const m = ms.find(x => x.id === b.dataset.em); c.remove(); est.set(m.treinos); toast(`"${m.nome}" carregado. Ajusta e publica.`); });
}
async function salvarComoModelo(treinos, nomeAluna) {
  const pronto = treinos.filter(t => t.exercicios.length).map((t, i) => ({ letra: 'ABCDEFGH'[i], nome: t.nome, duracao_min: t.duracao_min, exercicios: t.exercicios.map((e, j, a) => ({ nome: e.nome, series: e.series, reps: String(e.reps), descanso_s: e.descanso_s, video_url: e.video_url || null, dica: e.dica || null, alternativa: e.alternativa || null, biset_com: e.bi ? j + 2 : a[j - 1]?.bi ? j : null })) }));
  if (!pronto.length) return toast('Monta pelo menos um exercício antes.', true);
  const c = document.createElement('div'); c.className = 'modal camada'; c.style.cssText = 'z-index:55';
  c.innerHTML = `<div class="box" style="padding:16px;display:flex;flex-direction:column;gap:10px;max-width:420px;width:100%"><h2>Salvar na biblioteca</h2><label class="campo">Nome do treino<input class="input" id="smN" placeholder="Ex.: Full Body 3x · iniciante" value="${esc(`Treino ${pronto.length}x (de ${nomeAluna.split(' ')[0]})`)}"></label><div class="row"><button class="btn ghost sm" id="smC" style="flex:1">Cancelar</button><button class="btn sm" id="smS" style="flex:1">Salvar</button></div></div>`;
  $('#overlay').appendChild(c); $('#smC', c).onclick = () => c.remove(); $('#smN', c).select();
  $('#smS', c).onclick = async () => { const n = $('#smN', c).value.trim(); if (!n) return toast('Dá um nome.', true); try { await db.admin.salvarModelo({ nome: n, treinos: pronto }); c.remove(); toast('Salvo na biblioteca de treinos ✓'); } catch (e) { toast(e.message, true); } };
}

// Anamnese com problema de saúde ou gestação: o Igor precisa ver antes de passar HIIT/carga
// Antes (até 26/11) entrava tudo: medicação contínua, asma, pressão, cirurgia estética, pós-parto... e o selo virava ruído (20 "⚠ saúde").
// Agora o alerta é só o que pede liberação médica de verdade (triagem PAR-Q): dor no peito, tontura/desmaio, médico pediu acompanhamento,
// problema cardíaco, grávida. O resto aparece na ficha como "cuidado", sem contar no painel.
const SAUDE_SERIO = /peito|desmai|acompanhamento|card[ií]ac/i;
const SAUDE_CUIDADO = /press[aã]o|diabet|cirurgia|medica[cç][aã]o|asma/i;
const alertaSaude = fi => !!fi && (((fi.saude || []).some(x => x !== 'Nenhuma' && SAUDE_SERIO.test(x))) || fi.gestacao === 'gravida');
const cuidadosSaude = fi => !fi ? [] : [...(fi.saude || []).filter(x => x !== 'Nenhuma' && !SAUDE_SERIO.test(x) && SAUDE_CUIDADO.test(x)), ...(fi.gestacao === 'pos_parto' ? ['Pós-parto'] : [])];
// "Já vi" fica guardado no aparelho do Igor, por aluna e pela data da anamnese: se ela refizer a anamnese, o alerta volta
const vistoKey = fi => fi.id + '|' + (fi.anamnese_em || '');
// Tem ficha = respondeu, ou tem respostas guardadas (veio do MFit / pedida de novo). Só o padrão do banco não conta.
const temFicha = x => !!(x && (x.anamnese_em || x.objetivo));
// "Enviada em" fica guardado no aparelho do Igor (igual o "já vi" da saúde)
// 09/12: brData era usada aqui e nunca foi criada (o botão "Anamnese" da ficha não abria: ReferenceError). Data local dd/mm/aaaa.
const brData = iso => { if (!iso) return ''; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso + 'T12:00' : iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); };
const pedidaEm = id => (db?.LS?.get('anamPedida', {}) || {})[id] || null;
const marcarPedida = id => { const m = db?.LS?.get('anamPedida', {}) || {}; m[id] = new Date().toISOString(); db?.LS?.set('anamPedida', m); };

const statusAnamnese = (fi, id) => !fi ? (pedidaEm(id) ? 'enviada em ' + brData(pedidaEm(id)) : 'não respondeu') : !fi.anamnese_em ? 'esperando ela enviar' : '';
const saudeVista = fi => !!(db?.LS?.get('saudeVista', {}) || {})[vistoKey(fi)];
const marcarSaudeVista = fi => { const m = db?.LS?.get('saudeVista', {}) || {}; m[vistoKey(fi)] = new Date().toISOString(); db?.LS?.set('saudeVista', m); };
const alertaPendente = fi => alertaSaude(fi) && !saudeVista(fi);
function fichaAnamnese(fi, aoVer) {
  if (!fi) return;
  const linhas = [['Objetivo', fi.objetivo], ['Dias por semana', fi.dias_semana], ['Tempo por treino', fi.tempo_treino_min && fi.tempo_treino_min + ' min'], ['Sexo', { F: 'mulher', M: 'homem' }[fi.sexo]], ['Horário', { cedo: 'manhã cedo', manha: 'manhã', almoco: 'almoço', tarde: 'tarde', noite: 'noite', varia: 'varia' }[fi.horario]], ['Onde treina', fi.local_treino], ['Academia', { rede: 'grande, de rede', bairro: 'de bairro', condominio: 'de prédio/condomínio' }[fi.academia_tipo]], ['Tem em casa', (fi.equipamento || []).join(', ')], ['Experiência', fi.experiencia], ['Foco', (fi.foco || []).join(', ')], ['Mais incomoda', fi.incomoda], ['Cardio no fim', { sim: 'topa sempre', as_vezes: 'às vezes', nao: 'prefere não' }[fi.cardio]], ['Dor / lesão', fi.limitacoes], ['Não gosta / não consegue', fi.evita], ['Saúde', (fi.saude || []).join(', ')], ['Gestação', { nao: 'não', gravida: 'grávida', pos_parto: 'pós-parto' }[fi.gestacao] || fi.gestacao], ['Ciclo', { regular: 'regular', irregular: 'irregular', anticoncepcional: 'anticoncepcional', nao: 'não menstrua', nd: 'prefere não dizer' }[fi.ciclo]], ['Sono e estresse (1-5)', fi.sono_estresse], ['Dia a dia', fi.atividade], ['Nascimento', fi.nascimento && fmtData(fi.nascimento)], ['Nutricionista', fi.nutri], ['Já desistiu por', fi.desistiu], ['Peso / altura', [fi.peso_kg && fi.peso_kg + ' kg', fi.altura_m && fi.altura_m + ' m'].filter(Boolean).join(' · ')], ['Respondeu em', fi.anamnese_em && fmtData(fi.anamnese_em)]].filter(([, v]) => v != null && v !== '');
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:8px;margin-top:20px"><h2>${esc(fi.nome || 'Anamnese')}</h2>${alertaSaude(fi) ? '<p class="pill warn" style="align-self:flex-start">⚠ pede liberação médica antes de HIIT/carga alta</p>' : ''}${cuidadosSaude(fi).length ? `<p class="small muted" style="margin:0">Cuidado (sem alerta no painel): ${esc(cuidadosSaude(fi).join(', '))}</p>` : ''}${alertaSaude(fi) && !saudeVista(fi) ? '<button class="btn ghost sm" id="saudeOk">✓ Já vi, tá tudo certo</button>' : ''}${!fi.anamnese_em ? `<p class="pill warn" style="align-self:flex-start">Ainda não enviou${pedidaEm(fi.id) ? ' · pedida em ' + brData(pedidaEm(fi.id)) : ''}</p><p class="small muted" style="margin:0">As respostas abaixo são as anteriores. Quando ela conferir e enviar, atualiza aqui.</p>` : `<p class="small muted" style="margin:0">Respondida em ${brData(fi.anamnese_em)}</p>`}${linhas.map(([k, v]) => `<div class="r" style="grid-template-columns:1fr"><div><span>${esc(k)}</span><b style="font-weight:600">${esc(v)}</b></div></div>`).join('')}${fi.whatsapp ? (fi.anamnese_em ? '<button class="btn ghost sm" id="deNovo">Pedir anamnese de novo</button>' : `<a class="btn wa sm" id="lembra" href="${wa(fi.whatsapp, msgAnamnese(fi.nome || '', true))}" target="_blank" rel="noopener">Lembrar ela no WhatsApp</a>`) : ''}<button class="btn ghost sm" id="c">Fechar</button></div></div>`);
  $('#c').onclick = closeOverlay;
  const ok = $('#saudeOk'); if (ok) ok.onclick = () => { marcarSaudeVista(fi); closeOverlay(); toast('Ok, saiu do alerta de saúde ✓'); aoVer?.(); };
  const lb = $('#lembra'); if (lb) lb.onclick = () => { marcarPedida(fi.id); setTimeout(closeOverlay, 300); };
  const dn = $('#deNovo'); if (dn) dn.onclick = async () => {
    if (dn.disabled) return; if (dn.dataset.ok !== '1') { dn.dataset.ok = '1'; dn.textContent = 'Toca de novo pra confirmar'; return; }
    dn.disabled = true; dn.textContent = 'Pedindo…';
    try { await db.admin.pedirAnamnese(fi.id); } catch (e) { dn.disabled = false; dn.dataset.ok = ''; dn.textContent = 'Pedir anamnese de novo'; return toast(traduzErro(e), true); }
    fi.anamnese_em = null; marcarPedida(fi.id); aoVer?.();
    // o link do WhatsApp aparece depois de gravar (abrir sozinho depois de esperar o banco é bloqueado no celular)
    dn.outerHTML = `<p class="small" style="margin:0">✓ Pronto. Quando ela abrir o app, a anamnese aparece já preenchida pra conferir e enviar.</p><a class="btn wa sm" id="avisa" href="${wa(fi.whatsapp, msgAnamnese(fi.nome || '', true))}" target="_blank" rel="noopener">Avisar ela no WhatsApp</a>`;
    const av = $('#avisa'); if (av) av.onclick = () => setTimeout(closeOverlay, 300);
  };
}

// Quem ainda não respondeu: tela pra mandar a anamnese no WhatsApp (igual o MFit)
function semAnamnese(a) {
  if (!a) return; const env = pedidaEm(a.id);
  overlay(`<div class="modal" id="m"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px"><h2>${esc(a.nome)}</h2>
    <p class="muted">Ainda não respondeu a anamnese.${env ? ` Você mandou em ${brData(env)}.` : ''} Ela aparece sozinha quando ela abre o app.</p>
    ${a.whatsapp ? `<a class="btn wa sm" id="envA" href="${wa(a.whatsapp, msgAnamnese(a.nome, false))}" target="_blank" rel="noopener">${env ? 'Mandar de novo no WhatsApp' : 'Enviar anamnese no WhatsApp'}</a>` : '<p class="small muted">Sem WhatsApp no cadastro dela.</p>'}
    <button class="btn ghost sm" id="c">Fechar</button></div></div>`);
  $('#c').onclick = closeOverlay;
  const e = $('#envA'); if (e) e.onclick = () => { marcarPedida(a.id); setTimeout(closeOverlay, 300); };
}

// AVALIAÇÃO POSTURAL (só o Igor): as fotos da evolução dela com grade e linha de prumo por cima,
// uma lista de achados de um toque e observação. Fica no perfil dela pra montar o treino; ela não vê.
const ACHADOS = [
  ['Cabeça e ombros', ['Cabeça projetada à frente', 'Ombros desnivelados', 'Ombros projetados à frente', 'Escápula alada']],
  ['Coluna', ['Costas curvadas (hipercifose)', 'Lombar acentuada (hiperlordose)', 'Lombar reta (retificação)', 'Escoliose aparente']],
  ['Quadril', ['Quadril desnivelado', 'Quadril pra frente (anteversão)', 'Quadril pra trás (retroversão)']],
  ['Joelhos e pés', ['Joelho pra dentro (valgo)', 'Joelho pra fora (varo)', 'Joelho estendido demais (hiperextensão)', 'Pé chato / pisada pra dentro', 'Pé cavo / pisada pra fora']]
];
const ANGULOS = [['foto_path', 'Frente'], ['foto_lado', 'Lado'], ['foto_costas', 'Costas']];
async function avaliacaoPostural(a) {
  if (!a) return;
  overlay(`<div class="modal" id="m" style="align-items:flex-start;overflow:auto"><div class="box" style="padding:16px;display:flex;flex-direction:column;gap:12px;margin-top:20px"><h2>Postural · ${esc(a.nome)}</h2><p class="muted" id="pst">Carregando as fotos…</p></div></div>`);
  let ev = [], hist = [];
  try { [ev, hist] = await Promise.all([db.admin.evolucaoDe(a.id), db.admin.posturais(a.id)]); } catch (e) { if ($('#pst')) $('#pst').textContent = 'Não deu pra carregar agora: ' + e.message; return; }
  const comFoto = ev.filter(e => e.foto_path || e.foto_lado || e.foto_costas).reverse(); // mais recente primeiro
  let reg = comFoto[0], ang = 'foto_path', grade = true;
  const marcados = new Set(hist[0]?.achados || []); // começa do que ele marcou da última vez
  const box = $('#m .box'); if (!box) return;
  box.innerHTML = `<div class="row between"><h2>Postural · ${esc(a.nome.split(' ')[0])}</h2><button class="btn ghost sm" id="c">Fechar</button></div>
    ${comFoto.length ? `<div class="row wrap" style="gap:6px">${comFoto.length > 1 ? `<select class="input" id="dt" style="width:auto;min-height:40px">${comFoto.map((e, i) => `<option value="${i}">${fmtData(e.data)}</option>`).join('')}</select>` : `<span class="muted small">Fotos de ${fmtData(reg.data)}</span>`}
      ${ANGULOS.map(([k, l]) => `<button class="pill big-pill ${k === ang ? 'on' : ''}" data-ang="${k}">${l}</button>`).join('')}<button class="pill big-pill on" id="gr">Grade</button></div>
      <div id="ft" style="position:relative;aspect-ratio:3/4;border-radius:14px;overflow:hidden;background:#101012"></div>`
    : `<p class="muted">Ela ainda não mandou as fotos. Dá pra marcar o que você observou pessoalmente ou pelo vídeo.</p>`}
    ${hist.length ? `<p class="small muted">Última avaliação: ${fmtData(hist[0].created_at)}. Os achados dela já vêm marcados abaixo.</p>` : ''}
    ${ACHADOS.map(([g, l]) => `<div><p class="small" style="color:var(--accent-t);font-weight:600;margin-bottom:6px">${g}</p><div class="opcoes multi">${l.map(x => `<button type="button" class="opc ${marcados.has(x) ? 'on' : ''}" data-ach="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`).join('')}
    <div class="field"><label class="l" for="obs">Observação (o que considerar no treino)</label><textarea class="input" id="obs" rows="3" placeholder="ex. reforçar glúteo médio, mobilidade de tornozelo, cuidado com carga axial">${esc(hist[0]?.obs || '')}</textarea></div>
    <button class="btn sm" id="s">Salvar avaliação</button>
    ${hist.length ? `<details><summary class="linha" style="cursor:pointer;color:var(--muted)"><span>Avaliações anteriores (${hist.length})</span><span class="seta">▾</span></summary>${hist.map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b style="font-size:13px">${fmtData(h.created_at)}</b><p class="muted">${esc((h.achados || []).join(', ') || 'sem achados')}${h.obs ? ' · ' + esc(h.obs) : ''}</p></div>`).join('')}</details>` : ''}`;
  const foto = async () => {
    const el = $('#ft'); if (!el || !reg) return;
    const path = reg[ang]; const url = path ? await db.fotoUrl(path).catch(() => null) : null; if (!$('#ft')) return;
    // grade de 8 colunas x 10 linhas + linha de prumo no meio (laranja), como no papel quadriculado da avaliação
    el.innerHTML = url ? `<img src="${url}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">${grade ? `<div aria-hidden="true" style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.28) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.28) 1px,transparent 1px);background-size:12.5% 10%"></div><div aria-hidden="true" style="position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:#ff6a00"></div>` : ''}`
      : `<p class="muted" style="position:absolute;inset:0;display:grid;place-items:center;padding:16px;text-align:center">${path ? 'Sem internet pra mostrar a foto' : 'Sem foto desse ângulo nesse dia'}</p>`;
  };
  foto();
  $('#c').onclick = closeOverlay;
  if ($('#dt')) $('#dt').onchange = () => { reg = comFoto[+$('#dt').value]; foto(); };
  $$('[data-ang]').forEach(b => b.onclick = () => { ang = b.dataset.ang; $$('[data-ang]').forEach(x => x.classList.toggle('on', x === b)); foto(); });
  if ($('#gr')) $('#gr').onclick = () => { grade = !grade; $('#gr').classList.toggle('on', grade); foto(); };
  $$('[data-ach]').forEach(b => b.onclick = () => { const x = b.dataset.ach; marcados.has(x) ? marcados.delete(x) : marcados.add(x); b.classList.toggle('on', marcados.has(x)); });
  $('#s').onclick = async () => {
    $('#s').disabled = true; $('#s').textContent = 'Salvando…';
    try { await db.admin.salvarPostural({ aluna_id: a.id, achados: [...marcados], obs: $('#obs').value.trim() || null, foto_data: reg?.data || null }); closeOverlay(); toast('Avaliação postural salva ✓'); }
    catch (e) { toast(e.message, true); if ($('#s')) { $('#s').disabled = false; $('#s').textContent = 'Salvar avaliação'; } }
  };
}
