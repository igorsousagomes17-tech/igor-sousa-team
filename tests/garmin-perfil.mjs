// Igor 30/11: "quem não for correr, só quer lançar os treinos, como vai conectar?" Garmin direto no Perfil.
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
const p = await (await b.newContext({ locale: 'pt-BR', viewport: { width: 375, height: 812 }, serviceWorkers: 'block' })).newPage();
await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
p.on('pageerror', e => errs.push(e.message)); const w = (ms = 600) => p.waitForTimeout(ms);
await p.goto('http://app.local/?demo'); await w(); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
await p.evaluate(() => { history.pushState({ name: 'perfil' }, '', '#perfil'); dispatchEvent(new PopStateEvent('popstate', { state: { name: 'perfil' } })); }); await w(1500);
ok(!!(await p.$('#rlg #rlgGm')), 'Perfil: botão Conectar Garmin no card Relógio (sem ter corrida)');
await p.$eval('#rlg', e => { e.querySelector('details')?.setAttribute('open', ''); e.scrollIntoView(); }); /* sem relógio ligado o card vem recolhido (05/12) */ await p.screenshot({ path: `${D}/garmin-perfil.png` });
await p.click('#rlgGm'); await w(2500);
await p.evaluate(() => { history.pushState({ name: 'perfil' }, '', '#perfil'); dispatchEvent(new PopStateEvent('popstate', { state: { name: 'perfil' } })); }); await w(1500);
ok(/Conectado/i.test(await p.innerText('#rlg')), 'depois de conectar: Garmin aparece Conectado');
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
