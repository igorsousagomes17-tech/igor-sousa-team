// Início simples (30/12): treino em 1 toque, 1 card do momento, "Hoje" (plano + água), "Seu mês" recolhido, extras na aba Treino.
// APP=$PWD OUT=/tmp/shots node tests/inicio-simples.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: process.env.PW_PATH || '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok  ' : 'FALHA ') + m); if (!c) errs.push(m); };
async function abre({ w = 375, data = '2026-12-30T10:00:00-03:00', ls = {}, locale = 'pt-BR' } = {}) {
  const ctx = await b.newContext({ locale, timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: 780 }, serviceWorkers: 'block' }), p = await ctx.newPage();
  await p.clock.install({ time: new Date(data) });
  await p.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname === 'app.local' ? r.fulfill({ path: APP + (u.pathname === '/' ? '/index.html' : u.pathname) }) : r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message));
  await p.addInitScript(l => { for (const [k, v] of Object.entries(l)) localStorage.setItem('demo:' + k, JSON.stringify(v)); }, ls);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(700); await p.click('[data-go="login"]'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(2200);
  return { ctx, p };
}
const shot = (p, n) => p.screenshot({ path: `${D}/simples-${n}.png`, fullPage: true });
const largo = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
for (const w of [320, 375, 412]) { const { ctx, p } = await abre({ w });
  const h = await p.evaluate(() => document.documentElement.scrollHeight); ok(h < 1250, `${w}: Início curto (${h} px; antes 2.057 em 375)`); ok(await largo(p), `${w}: nada estoura a largura`);
  ok(/2\/4/.test(await p.innerText('#placar > summary')) && /no ranking/i.test(await p.innerText('#plRank')) && /Marcela/i.test(await p.innerText('#plDupla')), `${w}: semana, ranking e dupla à vista sem abrir`);
  ok(!(await p.isVisible('#rankHome')), `${w}: detalhes recolhidos`); await p.click('#placar > summary'); ok(await p.isVisible('#rankHome') && await p.isVisible('#duplaRecado'), `${w}: "ver tudo" abre ranking e dupla`);
  await p.click('.tabs [data-go="perfil"]'); await p.waitForTimeout(500); await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(1200); ok(await p.isVisible('#rankHome'), `${w}: voltou pro Início e segue aberto`);
  await p.click('#comecar'); await p.waitForTimeout(900); ok(/#sessao/.test(p.url()) && /Treino B/i.test(await p.innerText('body')), `${w}: 1 toque começa o treino do dia`);
  await ctx.close(); }
{ const { ctx, p } = await abre(); await p.click('.ver-ex'); await p.waitForTimeout(800); await p.click('[data-ver="1"]'); await p.waitForTimeout(500);
  ok(!!(await p.$('.hscroll [data-go="corrida"]')) && !!(await p.$('.hscroll [data-go="spin"]')) && !!(await p.$('.hscroll [data-go="hyrox"]')), 'programas extras na aba Treino');
  await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(1200); await p.click('#comecar'); await p.waitForTimeout(900);
  ok(/Express/i.test(await p.innerText('body')), 'escolheu Express hoje: o 1 toque começa no Express');
  await p.evaluate(() => history.back()); await p.waitForTimeout(1500); await shot(p, 'pausado'); ok(!!(await p.$('#comecar')), 'tocou sem querer e voltou sem marcar série: o Início segue normal, sem treino pendurado'); await ctx.close(); }
for (const [n, data] of [['0101', '2027-01-01T09:00:00-03:00'], ['segunda', '2027-01-04T09:00:00-03:00'], ['1201', '2027-01-12T09:00:00-03:00']]) { const { ctx, p } = await abre({ data }); await shot(p, n);
  ok(await largo(p), `${n}: largura ok`); console.log('    ', n, await p.evaluate(() => [document.documentElement.scrollHeight, [...document.querySelector('.view').children].map(e => e.id || e.className || '-').join(' | ')].join(' · '))); await ctx.close(); }
{ const { ctx, p } = await abre({ ls: { semPlano: 1 } }); await shot(p, 'semplano'); console.log('     sem plano:', (await p.innerText('.view')).replace(/\s+/g, ' ').slice(0, 330)); await ctx.close(); }
{ const { ctx, p } = await abre({ locale: 'en-US' }); const T = await p.innerText('.view'); ok(/Start workout/i.test(T) && !/Começar|Semana|Mês|Programas/.test(T), 'inglês sem sobra de português'); await ctx.close(); }
console.log(errs.length ? `\n${errs.length} FALHA(S): ${errs.join(' | ')}` : '\nTudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
