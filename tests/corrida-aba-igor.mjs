// Aba "Planilhas de corrida" do Igor (10/12): vê quem tem planilha liberada, abre a planilha inteira e ajusta sem recomeçar.
// E a planilha "do zero" (ainda não corre 20 min): corre/caminha por tempo, sem pular de 10 min pra 40 min seguidos.
// Uso: node tests/corrida-aba-igor.mjs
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

for (const vw of [375]) {
  const { ctx, p } = await abrir(vw);
  // aluna monta "do zero", 2 dias
  await p.click('[data-go="lib"]'); await p.waitForTimeout(500); await p.click('.grid2 [data-go="corrida"]'); await p.waitForTimeout(700);
  await p.click('[data-k="meta"][data-v="5k"]'); await p.waitForTimeout(200); await p.click('[data-k="comeco"][data-v="1"]'); await p.waitForTimeout(200);
  ok(!!(await p.$('[data-k="dia"]')) && !(await p.$('[data-k="kmAtual"]')), `${vw} do zero: escolhe os dias e não pergunta km/semana`);
  // deixa só terça e domingo
  for (const d of await p.$$eval('[data-k="dia"].on', x => x.map(b => b.dataset.v))) if (!['1', '6'].includes(d)) { await p.click(`[data-k="dia"][data-v="${d}"]`); await p.waitForTimeout(100); }
  if (!(await p.$('[data-k="dia"][data-v="1"].on'))) await p.click('[data-k="dia"][data-v="1"]');
  if (!(await p.$('[data-k="dia"][data-v="6"].on'))) await p.click('[data-k="dia"][data-v="6"]');
  await p.click('#cGerar'); await p.waitForTimeout(800);
  const ped = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed')).find(x => x.status === 'aguardando'));
  ok(ped?.cfg?.v === 2 && ped.cfg.comeco && /do zero/.test(ped.resumo), `${vw} pedido do zero na planilha nova (${ped?.resumo})`);
  // Igor confere: semana 1 é corre/caminha por tempo
  await papel(p, 'admin'); await p.click('#corridasPed [data-go="corridaRevisar"]'); await p.waitForTimeout(900);
  let tx = await texto(p);
  ok(/corre 3 min \+ caminha 2 min/.test(tx) && !/\b5 km L\b/.test(tx), `${vw} semana 1 do zero é corre 3 min / caminha 2 min`);
  await p.click('#rvOk'); await p.waitForTimeout(900);
  // atalho Corrida no painel → lista
  await p.click('.atalho[data-go="corridaAlunas"]'); await p.waitForTimeout(1200);
  tx = await texto(p);
  ok(/Planilhas de corrida/i.test(tx) && /1 aluna com planilha de corrida/.test(tx) && /5 km do zero · 2x\/semana · (semana|começa)/i.test(tx), `${vw} aba lista a aluna com meta, dias e semana (${tx.slice(0, 260)})`);
  await larg(p, vw, 'lista'); await p.screenshot({ path: `${D}/corrida-aba-${vw}.png`, fullPage: true });
  await p.click('.linhacard[data-go="corridaRevisar"]'); await p.waitForTimeout(1000);
  tx = await texto(p);
  ok(/Planilha da/.test(tx) && /Ajustar planilha/i.test(tx) && !/Pode subir/i.test(tx) && !!(await p.$('.pl-semana')) && /Planilha completa/.test(tx), `${vw} abre a planilha inteira dela, sem "Pode subir"`);
  await p.screenshot({ path: `${D}/corrida-aba-ver-${vw}.png`, fullPage: true });
  const ini0 = (await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed'))[0])).cfg.inicio;
  await p.click('#rvAj'); await p.waitForTimeout(500); await p.click('[data-k="dia"][data-v="3"]'); await p.click('#cGerar'); await p.waitForTimeout(900);
  ok(/Salvar ajuste/i.test(await texto(p)) && (await p.$$eval('.pl-semana .pl-dia:not(.off)', x => x.length)) === 3, `${vw} ajuste mostra 3 corridas e "Salvar ajuste"`);
  await p.click('#rvOk'); await p.waitForTimeout(1000);
  const dep = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPed'))[0]);
  ok(dep.status === 'aprovado' && dep.cfg.diasSem.length === 3 && dep.cfg.inicio === ini0, `${vw} ajuste salvo, 3 dias, sem mudar o início (${dep.cfg.inicio})`);
  ok(/Planilhas de corrida/i.test(await texto(p)) && /3x\/semana/.test(await texto(p)), `${vw} volta pra aba com 3x/semana`);
  await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
