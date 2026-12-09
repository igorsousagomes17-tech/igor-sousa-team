// Desafio de Natal (09/12/2026, migração 039): card "Quero participar" no Início, entra, tela do desafio,
// registrar cardio, tamanho da camiseta, recado em vídeo rodando dentro do app.
import { vaiEVolta } from './_vaievolta.mjs';
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const W = +(process.env.W || 375);
const b = await chromium.launch(process.env.PW_PATH ? { executablePath: process.env.PW_PATH } : {});
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: W, height: 740 }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
const p = vaiEVolta(await ctx.newPage());
await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } return r.abort(); });
p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); p.on('dialog', d => { erros.push('DIALOG ' + d.message()); d.dismiss(); });
const w = (ms = 400) => p.waitForTimeout(ms);
await p.goto('http://app.local/?demo'); await w(500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(1600);
ok(await p.locator('#natalEntra').count() === 1, 'Início mostra o card com "Quero participar"');
await p.screenshot({ path: D + '/natal-home.png', fullPage: true });
await p.click('#natalEntra'); await w(1200);
const txt = await p.textContent('body');
ok(/Desafio de Natal/.test(txt) && /Dia 3 de 15/.test(txt), 'entrou e abriu a tela do desafio (dia 3 de 15)');
ok(/Ranking do desafio/.test(txt) && /Tamanho da sua camiseta/.test(txt), 'tela tem ranking e tamanho da camiseta');
await p.screenshot({ path: D + '/natal-tela.png', fullPage: true });
await p.click('#natalCardio'); await w(); ok(await p.locator('[data-ct]').count() === 6, 'registro de cardio abre com os tipos');
await p.click('[data-min="30"]'); await p.click('#s'); await w(800); ok(!(await p.locator('[data-ct]').count()), 'cardio salvo fecha o pop-up');
await p.click('[data-tam="M"]'); await w(600); ok(await p.locator('[data-tam="M"].on').count() === 1, 'tamanho M marcado');
await p.click('[data-go="home"] >> nth=0'); await w(1500);
ok(await p.locator('#natalHome[data-go="natal"]').count() === 1, 'Início: card do desafio vira o progresso do dia');
await p.screenshot({ path: D + '/natal-home2.png' });
// overflow horizontal
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sem rolagem pro lado');
console.log(erros.length ? '\n' + erros.length + ' FALHA(S)\n' + erros.join('\n') : '\nTUDO OK'); await b.close(); process.exit(erros.length ? 1 : 0);
