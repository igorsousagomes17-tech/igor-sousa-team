// Igor 04/12: no treino da aluna (painel) tem que dar pra baixar o PDF.
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 375, height: 812 }, serviceWorkers: 'block', acceptDownloads: true }); const p = await ctx.newPage();
await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } if (/cdnjs|jsdelivr|unpkg/.test(u.hostname)) return r.continue(); return r.abort(); });
p.on('pageerror', e => errs.push(e.message)); const w = ms => p.waitForTimeout(ms);
await p.goto('http://app.local/?demo'); await w(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await w(300); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
await p.click('#ir-alunas'); await w(400); await p.click('[data-fa="todas"]').catch(() => {}); await w(300);
await p.click('#lista .aluna >> nth=0'); await w(700); await p.click('#m [data-treino]'); await w(900); await p.click('#rot [data-rslot] >> nth=0'); await w(1200);
ok(!!(await p.$('#pdfAl')), 'editor do treino tem "baixar PDF"');
await p.screenshot({ path: `${D}/pdf-admin.png` });
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }).catch(() => null), p.click('#pdfAl')]);
ok(!!dl && /\.pdf$/i.test(dl.suggestedFilename()), 'baixou ' + (dl?.suggestedFilename() || 'nada'));
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
