// 10/12: indicação de amiga. Link com ?ind= preenche o código no cadastro; mensagem da amiga leva o link; Igor dá pontos à mão no perfil.
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(process.env.PW_PATH ? { executablePath: process.env.PW_PATH } : {});
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
const nova = async () => { const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 375, height: 812 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); p.on('pageerror', e => erros.push('PAGEERR ' + e.message));
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } return r.abort(); }); return { ctx, p }; };
const w = (p, ms = 500) => p.waitForTimeout(ms);
{ const { ctx, p } = await nova(); await p.goto('http://app.local/?demo&ind=AB12cd34'); await w(p, 700);
  await p.click('[data-go="convite"][data-arg="desafio"]'); await w(p); ok((await p.inputValue('#ci')) === 'ab12cd34', 'link da amiga preenche o código no cadastro'); await ctx.close(); }
{ const { ctx, p } = await nova(); await p.goto('http://app.local/?demo'); await w(p); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(p, 1300);
  await p.click('.tabs [data-go="perfil"]').catch(() => p.evaluate(() => { location.hash = '#perfil'; })); await w(p, 900);
  const href = await p.getAttribute('a[href*="wa.me/?text="]', 'href').catch(() => ''); ok(/ind%3D/.test(href || ''), 'mensagem pra amiga leva o link com o código'); await ctx.close(); }
{ const { ctx, p } = await nova(); await p.goto('http://app.local/?demo'); await w(p); await p.click('text=ENTRAR'); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(p, 1500);
  await p.click('#ir-alunas'); await w(p, 600); await p.click('[data-fa="todas"]').catch(() => {}); await w(p, 300); await p.click('#lista .aluna >> nth=0'); await w(p, 1200);
  await p.click('#paPts'); await w(p); await p.selectOption('#dpAmiga', { index: 1 }); await p.click('#dpOk'); await w(p, 800);
  ok(/\+300 pontos/.test(await p.textContent('body')), 'Igor dá +300 de indicação pelo perfil');
  await p.screenshot({ path: '/tmp/indicacao-painel.png' }); await ctx.close(); }
console.log('erros:', JSON.stringify(erros)); await b.close(); process.exit(erros.length ? 1 : 0);
