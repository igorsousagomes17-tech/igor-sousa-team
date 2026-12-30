// Igor 30/11 (ponto 7): tela "Seu mês" na virada do treino + card no Início 2 dias antes; ranking "você contra você"; Início com o treino primeiro.
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
for (const vw of [375, 360]) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(vw + ': ' + e.message));
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelector('#placar').open = true; }); const rk = await p.innerText('#rankHome');
  ok(!/Você está em/.test(rk), `${vw} ranking sem "Você está em Xº"`); ok(/Você contra você/i.test(rk) || /você/i.test(rk), `${vw} ranking mostra você contra você (ou ela no top 3)`);
  // Seu mês
  await p.evaluate(() => { history.pushState({ name: 'seumes' }, '', '#seumes'); dispatchEvent(new PopStateEvent('popstate', { state: { name: 'seumes' } })); }); await p.waitForTimeout(1800);
  const txt = await p.innerText('.view');
  ok(/Seu mês com o Igor/i.test(txt) && /treinos? completos?/i.test(txt), `${vw} tela Seu mês abre com os treinos do período`);
  ok(/O que vem agora/i.test(txt), `${vw} mostra o que vem no próximo bloco`);
  ok(!!(await p.$('#shMes')) || !!(await p.$('[data-go="treino"]')), `${vw} botão de story (ou abrir treino)`);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${vw} sem estouro de largura`);
  await p.screenshot({ path: `${D}/seu-mes-${vw}.png`, fullPage: true });
  await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
