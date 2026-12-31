// 31/12: mensagem de feliz ano novo do Igor no Início (31/12 a 02/01), no lugar do card "Seu 2026"
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path';
const APP = process.env.APP || process.cwd(), T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => fs.readFile(path.join(APP, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); })).listen(0);
const er = [], ok = (c, m) => { console.log(c ? 'ok' : 'FALHA', m); if (!c) er.push(m); }, b = await chromium.launch({ executablePath: process.env.PW_PATH, args: ['--no-sandbox'] });
for (const [data, tem, w, h, gg] of [['2026-12-31T18:00:00-03:00', /Feliz ano novo, Ana/i, 375, 812, 0], ['2027-01-01T09:00:00-03:00', /Feliz 2027, Ana/i, 375, 812, 0], ['2027-01-02T23:00:00-03:00', /Feliz 2027, Ana/i, 320, 640, 2], ['2027-01-03T09:00:00-03:00', null, 375, 812, 0]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => er.push('JS ' + e.message)); await p.clock.install({ time: new Date(data) });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?demo`); await p.waitForTimeout(1000); for (let i = 0; i < gg; i++) await p.click('.aabtn');
  await p.click('.hero-entrada [data-go=login]'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(2500);
  const x = await p.$('#anoNovo'); if (tem) { ok(x && await x.isVisible() && tem.test(await x.innerText()), data.slice(0, 10) + ': mensagem à vista'); ok((await p.$$('#anoCard')).length === 1, 'um link só pro Seu 2026'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe em ' + w); }
  else ok(!x, data.slice(0, 10) + ': saiu sozinha');
  if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/an-${data.slice(0, 10)}.png` });
  if (tem) { await p.click('#anoCard'); await p.waitForTimeout(800); ok(/2026/.test(await p.innerText('.view')), 'abre o Seu 2026'); } await c.close(); }
await b.close(); srv.close(); console.log(er.length ? 'ERROS: ' + er.join(' | ') : 'Tudo certo'); process.exit(er.length ? 1 : 0);
