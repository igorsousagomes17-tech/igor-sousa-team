// Relógio no treino de musculação (29/11/2026): liga o relógio no Perfil (Android/Health Connect no demo),
// faz um treino e, ao finalizar, o card mostra FC média, máxima e kcal medidas; o histórico mostra o batimento.
// Uso: OUT=/tmp/shots node tests/relogio-treino.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const errs = []; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FALHOU ') + m); if (!c) errs.push(m); };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });
for (const vw of [375, 360]) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname.replace(/\?.*$/, ''); return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(vw + ' pageerror ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await p.addInitScript(() => { try { localStorage.setItem('demo:saudeDemo', 'true'); } catch {} });
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(900);
  // Perfil › Configurações › Relógio
  await p.click('.tabs [data-go="perfil"]'); await p.waitForTimeout(1500);
  ok(await p.$eval('#rlg', e => !e.closest('details')), `${vw} card Relógio à vista no Perfil (fora de Configurações)`);
  await p.click('#rlg summary'); await p.waitForTimeout(200); // sem relógio ligado: "⌚ Usa relógio?" recolhido (05/12)
  ok(/Relógio Android/.test(await p.innerText('#rlg')) && !!(await p.$('#rlgOn')), `${vw} card do relógio com botão Ligar`);
  await p.$eval('#rlg', e => e.scrollIntoView()); await p.locator('#rlg').screenshot({ path: `${D}/relogio-perfil-${vw}.png` });
  await p.click('#rlgOn'); await p.waitForTimeout(700);
  ok(/Ligado/i.test(await p.innerText('#rlg')), `${vw} relógio ligado`);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${vw} sem estouro de largura no perfil`);
  // treino rápido e finalizar
  await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(500); await p.click('[data-go="treino"][data-arg="A"]'); await p.waitForTimeout(400); await p.click('#ini'); await p.waitForTimeout(600);
  await p.click('.rest.tm'); await p.waitForTimeout(700); await p.click('#rest-skip').catch(() => {}); await p.waitForTimeout(400); if (await p.$('#q-s')) { await p.click('#q-s'); await p.waitForTimeout(400); }
  await p.evaluate(() => { const r = Date.now; Date.now = () => r() + 25 * 60000; });
  await p.click('#fim'); await p.waitForTimeout(400); if (await p.$('#enc')) { await p.click('#enc'); await p.waitForTimeout(500); }
  await p.click('#esf button >> nth=3'); await p.click('#nota button >> nth=4'); await p.click('#env'); await p.waitForTimeout(1500);
  ok(!!(await p.$('#rlgFim')) && /138 bpm/.test(await p.innerText('#rlgFim')) && /412 kcal/.test(await p.innerText('#rlgFim')), `${vw} card do fim mostra FC e kcal do relógio`);
  ok(/412/.test(await p.innerText('#kcalBig')) && !/~/.test(await p.innerText('#kcalBig')), `${vw} número grande das kcal vira o do relógio (412, sem ~)`);
  await p.screenshot({ path: `${D}/relogio-fim-${vw}.png`, fullPage: true });
  // histórico
  await p.click('.tabs [data-go="evolucao"]'); await p.waitForTimeout(1200);
  const hist = await p.innerText('.view');
  ok(/❤️ 138/.test(hist), `${vw} histórico mostra o batimento`);
  await ctx.close();
}
console.log('\nerros:', errs); await b.close(); if (errs.length) process.exit(1);
