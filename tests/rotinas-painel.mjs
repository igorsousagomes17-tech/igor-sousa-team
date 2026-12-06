// Igor 06/12: no painel, a tela de rotinas da aluna igual à do Mfit (cards com nome, período, objetivo | nível), só pra ele.
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
for (const [nome, vp] of [['cel', { width: 375, height: 812 }], ['pc', { width: 1440, height: 900 }]]) {
  const ctx = await b.newContext({ locale: 'pt-BR', viewport: vp, serviceWorkers: 'block', acceptDownloads: true }); const p = await ctx.newPage();
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } if (/cdnjs|jsdelivr|unpkg/.test(u.hostname)) return r.continue(); return r.abort(); });
  p.on('pageerror', e => errs.push(e.message)); const w = ms => p.waitForTimeout(ms);
  await p.goto('http://app.local/?demo'); await w(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await w(300); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
  if (nome === 'pc') { await p.click('[data-desk="alunas"] >> nth=0'); await w(800); await p.click('#lista .aluna >> nth=0'); await w(800); await p.click('#m [data-treino]'); }
  else { await p.click('#ir-alunas'); await w(400); await p.click('[data-fa="todas"]').catch(() => {}); await w(300); await p.click('#lista .aluna >> nth=0'); await w(700); await p.click('#m [data-treino]'); }
  await w(1000);
  ok(!!(await p.$('#rot .rot-criar')), nome + ': tela de rotinas abriu com "Criar rotina"');
  const txt = await p.textContent('#rot'); ok(/\d{2}\/\d{2}\/\d{4} – \d{2}\/\d{2}\/\d{4}/.test(txt), nome + ': mostra o período'); ok(/Redução de gordura\/hipertrofia \| Intermediário/.test(txt), nome + ': mostra objetivo | nível');
  await p.screenshot({ path: `${D}/rotinas-${nome}.png`, fullPage: true });
  await p.click('#rotAnt'); await w(500); ok((await p.$$('#rot .rot-card.velha')).length === 2, nome + ': anteriores aparecem');
  await p.click('#rot .rot-card:not(.velha) .rot-menu summary'); await w(300); await p.screenshot({ path: `${D}/rotinas-${nome}-menu.png` });
  await p.click('#rot .rot-menu[open] [data-rslot]'); await w(1200); ok(!!(await p.$('#pdfAl')), nome + ': Editar abre o editor');
  await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
