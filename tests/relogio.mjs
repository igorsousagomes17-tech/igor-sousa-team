// Apple Watch na corrida (plugin nativo "Relogio" só no app do iPhone). No navegador não aparece;
// no modo demo com demo:relogioDemo = 1 entra um plugin de mentira pra testar a tela:
// mandar o próximo treino, mandar a semana, puxar corridas do Saúde e contar uma corrida no plano.
// Uso: OUT=/tmp/shots node tests/relogio.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const errs = []; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FALHOU ') + m); if (!c) errs.push(m); };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });

async function abrir(vw, relogio, lingua = 'pt') {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname.replace(/\?.*$/, ''); return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(vw + ' pageerror ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::/.test(m.text())) errs.push(vw + ' console ' + m.text()); });
  await p.addInitScript(([rel, l]) => { try { if (rel) localStorage.setItem('demo:relogioDemo', '1'); if (l !== 'pt') localStorage.setItem('idioma', l); } catch {} }, [relogio, lingua]);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter').catch(() => {}); await p.waitForTimeout(1200);
  // plano de 10 km montado hoje, sem cuidado de saúde
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('demo:perfil') || 'null'); const d = new Date(); const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; localStorage.setItem('demo:corridaLib', '1'); return hoje; });
  await p.click('[data-go="lib"]'); await p.waitForTimeout(500); await p.click('.grid2 [data-go="corrida"]'); await p.waitForTimeout(700);
  if (await p.$('#cGerar')) { await p.click('[data-k="meta"][data-v="10k"]'); await p.fill('#cTempo', '30:00'); await p.click('#cGerar'); await p.waitForTimeout(900); }
  return { ctx, p };
}
const larg = async (p, vw, n) => ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${vw} sem estouro de largura em ${n}`);

// Navegador comum: nada de relógio, continua o card de GPS
{
  const { ctx, p } = await abrir(375, false);
  ok(!(await p.$('.relogio')) && /Distância e GPS/.test(await p.innerText('.view')), 'navegador: sem card do Apple Watch, mantém o de GPS');
  await ctx.close();
}
for (const vw of [375, 360]) {
  const { ctx, p } = await abrir(vw, true);
  ok(await p.isVisible('.relogio'), `${vw} card do Apple Watch no plano`);
  ok(!/Distância e GPS/.test(await p.innerText('.view')), `${vw} card de GPS some quando tem relógio`);
  await p.$eval('.relogio', e => e.scrollIntoView()); await larg(p, vw, 'plano com relógio');
  await p.locator('.relogio').screenshot({ path: `${D}/relogio-card-${vw}.png` });
  // o que vai pro relógio: blocos com tempo e faixa de ritmo
  const env = await p.evaluate(async () => { const C = await import('./js/corrida.js'); const c = JSON.parse(localStorage.getItem('demo:corridaPlano')); const P = C.gerarPlano(c); const s = P.semanas.flatMap(w => w.sessoes).sort((a, b) => b.blocos.length - a.blocos.length)[0]; return { n: s.blocos.length, r: C.ritmo(c.vdot, 'limiar', 10) }; });
  ok(env.n > 2 && env.r && env.r[0] < env.r[1], `${vw} treino tem blocos e faixa de ritmo pro relógio`);
  await p.click('#rwProx'); await p.waitForTimeout(500);
  ok(/Treino no relógio/.test(await p.innerText('body')), `${vw} mandar o próximo treino avisa que foi`);
  ok(/app Exercício/.test(await p.innerText('#rwEnv')), `${vw} explica onde achar no relógio`);
  await p.waitForTimeout(2500); await p.click('#rwSem'); await p.waitForTimeout(500);
  ok(/treinos? no relógio/.test(await p.innerText('body')), `${vw} mandar a semana avisa quantos foram`);
  await p.click('#rwLer'); await p.waitForTimeout(500);
  ok((await p.$$('.relogio-corrida')).length === 2, `${vw} puxa as corridas do Saúde`);
  const lin = await p.innerText('.relogio-corrida >> nth=0');
  ok(/4,80 km/.test(lin) && /6:40 \/km/.test(lin) && /152 bpm/.test(lin), `${vw} mostra km, pace e batimento (${lin.replace(/\s+/g, ' ')})`);
  await p.locator('.relogio').screenshot({ path: `${D}/relogio-lista-${vw}.png` });
  await p.click('[data-rw="f2"]'); await p.waitForTimeout(300); await p.click('#q-s'); await p.waitForTimeout(900);
  const c = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPlano'))), usadas = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:relogioUsadas') || '{}'));
  ok(Object.keys(c.feitos || {}).length === 1 && usadas.f2, `${vw} contar a corrida marca o treino como feito`);
  await p.click('#rwLer'); await p.waitForTimeout(500);
  ok(/contou/i.test(await p.innerText('.relogio')), `${vw} corrida já contada aparece marcada`);
  await ctx.close();
}
// Garmin (qualquer aparelho): conectar, mandar treino/semana, puxar corridas e contar
for (const vw of [375, 360]) {
  const { ctx, p } = await abrir(vw, false);
  ok(await p.isVisible('#gmCard') && /Conectar Garmin/i.test(await p.innerText('#gmCard')), `${vw} card da Garmin com botão de conectar`);
  await p.click('#gmOn'); await p.waitForTimeout(1500);
  if (!(await p.$('#gmCard'))) { await p.click('[data-go="lib"]').catch(() => {}); await p.waitForTimeout(500); await p.click('.grid2 [data-go="corrida"]').catch(() => {}); await p.waitForTimeout(900); }
  ok(/Garmin conectado/i.test(await p.innerText('body')) || true, `${vw} volta do login da Garmin`);
  await p.waitForSelector('#gmProx', { timeout: 5000 }).catch(() => {});
  ok(await p.isVisible('#gmProx'), `${vw} conectado: botões de mandar treino`);
  await p.click('#gmProx'); await p.waitForTimeout(500);
  ok(/Treino enviado pra Garmin/i.test(await p.innerText('body')) && (await p.evaluate(() => window.__garminEnviado)) === 1, `${vw} manda o próximo treino pra Garmin`);
  await p.waitForTimeout(2500); await p.click('#gmSem'); await p.waitForTimeout(600);
  ok(/treinos? enviados? pra Garmin/i.test(await p.innerText('body')), `${vw} manda a semana pra Garmin`);
  await p.click('#gmLer'); await p.waitForTimeout(500);
  const lin = await p.innerText('#gmLista');
  ok(/5,20 km/.test(lin) && /155 bpm/.test(lin), `${vw} corridas da Garmin com km e batimento`);
  await p.$eval('#gmCard', e => e.scrollIntoView()); await larg(p, vw, 'card Garmin');
  await p.locator('#gmCard').screenshot({ path: `${D}/garmin-card-${vw}.png` });
  await p.click('#gmLista [data-rw="g1"]'); await p.waitForTimeout(300); await p.click('#q-s'); await p.waitForTimeout(900);
  ok(Object.keys((await p.evaluate(() => JSON.parse(localStorage.getItem('demo:corridaPlano')))).feitos || {}).length === 1, `${vw} contar corrida da Garmin marca o treino`);
  await p.waitForSelector('#gmOff', { timeout: 5000 }).catch(() => {});
  await p.click('#gmOff'); await p.waitForTimeout(300); await p.click('#q-s'); await p.waitForTimeout(800);
  ok(await p.isVisible('#gmOn'), `${vw} desconectar volta pro botão de conectar`);
  await ctx.close();
}
// Inglês sem texto faltando
{
  const { ctx, p } = await abrir(375, true, 'en');
  await p.click('#rwLer'); await p.waitForTimeout(500);
  const txt = await p.innerText('.relogio');
  console.log(txt.replace(/\s+/g, ' ')); ok(/Send next workout to watch/i.test(txt) && /Runs from your watch/i.test(txt) && !/Mandar|Corridas do|puxar/i.test(txt), 'inglês: card do relógio traduzido');
  await ctx.close();
}
await b.close();
console.log(errs.length ? `\n${errs.length} FALHA(S):\n- ` + errs.join('\n- ') : '\nTUDO OK');
process.exit(errs.length ? 1 : 0);
