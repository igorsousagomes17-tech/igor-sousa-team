// Planilha de corrida passa pelo Igor (29/11/2026): a aluna monta → espera → o Igor confere no painel
// (igual ela vai ver) → libera, ajusta ou manda recado → a planilha aparece pra ela. Em 375 e 360 px.
// Uso: OUT=/tmp/shots node tests/corrida-aprovacao.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const errs = []; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FALHOU ') + m); if (!c) errs.push(m); };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });

async function abrir(vw) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname.replace(/\?.*$/, ''); return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(vw + ' pageerror ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) errs.push(vw + ' console ' + m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('demo:corridaRevisar', 'true'); } catch {} });
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(900);
  return { ctx, p };
}
const larg = async (p, vw, n) => ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${vw} sem estouro de largura em ${n}`);
const papel = async (p, role) => { await p.evaluate(r => { const st = JSON.parse(localStorage.getItem('demo:state')); st.perfil.role = r; localStorage.setItem('demo:state', JSON.stringify(st)); location.hash = r === 'admin' ? '#admin' : '#home'; }, role); await p.reload(); await p.waitForTimeout(1200); };
const texto = async p => (await p.innerText('.view')).replace(/\s+/g, ' ');

for (const vw of [375, 360]) {
  const { ctx, p } = await abrir(vw);
  // aluna monta → espera
  await p.click('[data-go="lib"]'); await p.waitForTimeout(500); await p.click('.grid2 [data-go="corrida"]'); await p.waitForTimeout(700);
  await p.fill('#cTempo', '28:00'); await p.click('#cGerar'); await p.waitForTimeout(800);
  let tx = await texto(p);
  ok(/O Igor está conferindo sua planilha/i.test(tx) && !(await p.$('.pl-semana')), `${vw} aluna vê a espera, sem a planilha`);
  ok(/O que você pediu/i.test(tx) && /21 km/.test(tx), `${vw} espera mostra o que ela pediu (${tx.slice(0, 80)})`);
  await larg(p, vw, 'espera'); await p.screenshot({ path: `${D}/corrida-espera-${vw}.png`, fullPage: true });
  const ped = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed')));
  ok(ped.length === 1 && ped[0].status === 'aguardando' && /21|Meia/.test(ped[0].resumo) && /semanas/.test(ped[0].resumo), `${vw} pedido na fila com resumo (${ped[0]?.resumo})`);
  // Igor vê no painel
  await papel(p, 'admin');
  ok(!!(await p.$('#corridasPed')), `${vw} painel do Igor mostra a planilha pra conferir`);
  await p.locator('#corridasPed').screenshot({ path: `${D}/corrida-painel-${vw}.png` }).catch(() => {});
  await p.click('#corridasPed [data-go="corridaRevisar"]'); await p.waitForTimeout(900);
  tx = await texto(p);
  ok(/Planilha da/.test(tx) && /Pode subir/i.test(tx) && !!(await p.$('.pl-semana')) && /Resumo do plano/.test(tx), `${vw} Igor vê a planilha inteira com Pode subir`);
  ok(!(await p.$('[data-cs]')) && !(await p.$('#cRit')), `${vw} na conferência não dá pra começar treino nem mexer no ritmo`);
  await larg(p, vw, 'conferência'); await p.screenshot({ path: `${D}/corrida-conferir-${vw}.png`, fullPage: true });
  // ajusta: muda pra 4 dias e volta pra conferir
  await p.click('#rvAj'); await p.waitForTimeout(500);
  ok(/Ajustando a planilha da/.test(await texto(p)), `${vw} ajustar abre a montagem com os dados dela`);
  await p.click('[data-k="dia"][data-v="4"]'); await p.click('#cGerar'); await p.waitForTimeout(800);
  tx = await texto(p);
  ok(/ajustada por você/.test(tx) && (await p.$$eval('.pl-semana .pl-dia:not(.off)', x => x.length)) === 4, `${vw} ajuste volta pra conferência com 4 corridas`);
  await p.click('#rvOk'); await p.waitForTimeout(900);
  ok((await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed'))[0])).status === 'aprovado', `${vw} pode subir aprova`);
  ok(!(await p.$('#corridasPed')), `${vw} sai da lista do painel`);
  // aluna abre e a planilha (ajustada) aparece
  await papel(p, 'aluna'); await p.waitForTimeout(600);
  ok(!!(await p.$('#plAviso')), `${vw} Início avisa que o Igor liberou`); await p.screenshot({ path: `${D}/corrida-aviso-home-${vw}.png` });
  await p.click('#plAviso'); await p.waitForTimeout(900);
  ok(!!(await p.$('.pl-semana')) && (await p.$$eval('.pl-semana .pl-dia:not(.off)', x => x.length)) === 4, `${vw} aluna recebe a planilha ajustada pelo Igor`);
  // recado: novo pedido → Igor pede pra mudar → ela vê o recado
  await p.click('text=Trocar meta / refazer plano'); await p.waitForTimeout(500); await p.click('[data-k="meta"][data-v="10k"]'); await p.click('#cGerar'); await p.waitForTimeout(800);
  ok(/conferindo/i.test(await texto(p)) && /planilha atual/i.test(await texto(p)), `${vw} pedido novo com planilha antiga: espera com atalho pra atual`);
  await papel(p, 'admin'); const id = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed')).find(x => x.status === 'aguardando').id);
  await p.click('#corridasPed [data-go="corridaRevisar"]'); await p.waitForTimeout(800);
  await p.click('#rvRec'); await p.waitForTimeout(300); await p.fill('#rvT', 'Coloca a data da prova que eu ajusto o volume.'); await p.click('#rvS'); await p.waitForTimeout(800);
  await papel(p, 'aluna'); await p.click('[data-go="lib"]'); await p.waitForTimeout(500); await p.click('.grid2 [data-go="corrida"]'); await p.waitForTimeout(900);
  tx = await texto(p);
  ok(/O Igor deixou um recado/i.test(tx) && /Coloca a data da prova/i.test(tx) && /Ajustar meu pedido/i.test(tx), `${vw} aluna vê o recado do Igor`);
  await larg(p, vw, 'recado'); await p.screenshot({ path: `${D}/corrida-recado-${vw}.png`, fullPage: true });
  // triagem de saúde: dor agora → não monta, vai URGENTE pro Igor
  await p.click('[data-go="corrida"][data-arg="novo"]'); await p.waitForTimeout(600);
  await p.click('[data-k="saude"][data-v="dor"]'); await p.waitForTimeout(200); await p.click('#cGerar'); await p.waitForTimeout(800);
  ok(/O Igor vai falar com você antes/i.test(await texto(p)), `${vw} alerta de saúde: não monta e avisa que o Igor fala antes`);
  const urg = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed')).find(x => x.status === 'aguardando'));
  ok(/^🚨 URGENTE/.test(urg?.resumo || ''), `${vw} pedido vai como URGENTE (${urg?.resumo?.slice(0, 40)})`);
  await papel(p, 'admin'); await p.click('#corridasPed [data-go="corridaRevisar"]'); await p.waitForTimeout(800);
  ok(/URGENTE: fala com ela antes/.test(await texto(p)), `${vw} Igor vê o alerta na conferência`);
  await p.screenshot({ path: `${D}/corrida-urgente-${vw}.png` });
  await ctx.close();
}
console.log('\nerros:', errs); await b.close(); if (errs.length) process.exit(1);
