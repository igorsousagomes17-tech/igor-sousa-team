import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp';
// Igor 04/12: no computador o painel abre largo, com menu à esquerda e o treino da aluna em tabela (igual ao MFit). Celular igual.
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); const ctx = await b.newContext({ locale:'pt-BR', viewport:{width:1440,height:900}, serviceWorkers: 'block' }); const p = await ctx.newPage();
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
const w = ms => p.waitForTimeout(ms);
await p.goto('http://app.local/?demo'); await w(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await w(300); await p.fill('#em','igor@demo.com'); await p.press('#pw','Enter'); await w(2500);
await p.screenshot({ path: `${D}/desk-inicio.png` });
await p.click('[data-desk="alunas"] >> nth=0'); await w(800); await p.screenshot({ path: `${D}/desk-alunas.png` });
await p.click('#lista .aluna >> nth=0'); await w(800); await p.screenshot({ path: `${D}/desk-aluna.png` });
await p.click('#m [data-treino]'); await w(900); await p.click('#rot [data-rslot] >> nth=0'); await w(1500);
await p.click('[data-abre="1"]').catch(e => errs.push('abre ' + e.message)); await w(500);
await p.click('.tx-menu summary >> nth=3').catch(()=>{}); await w(300);
await p.screenshot({ path: `${D}/desk-editor.png` });
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
ok(!!(await p.$('.tabex .tx')), 'editor em tabela no computador');
ok(!!(await p.$('.mt-res')), 'resumo do treino ao lado');
// arrastar: 2º vira 1º
const n0 = await p.$$eval('.tx .exn-ed', a => a.map(x => x.textContent.trim()));
await p.dragAndDrop('.tx[data-row="1"] .tx-drag', '.tx[data-row="0"]').catch(e => errs.push('drag ' + e.message)); await w(500);
const n1 = await p.$$eval('.tx .exn-ed', a => a.map(x => x.textContent.trim()));
ok(n1[0] === n0[1], 'arrastar muda a ordem');
// celular continua em cartões
await p.setViewportSize({ width: 375, height: 812 }); await p.click('#mtC'); await w(300); await p.click('#dsS').catch(() => {}); await w(300);
await p.goto('http://app.local/?demo'); await w(1500);
ok(!(await p.$('.desk-nav')), 'celular: sem menu lateral');
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
