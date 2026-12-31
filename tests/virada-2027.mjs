// Virada 2026/2027 (31/12): cadastro de 3 campos com senha depois do 1º treino, capas do Igor, "Seu 2026" e Dia da Desistência (08/01).
// APP=$PWD OUT=/tmp/shots node tests/virada-2027.mjs
import { chromium } from 'playwright';
import fs from 'fs'; import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: process.env.PW_PATH || '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok  ' : 'FALHA ') + m); if (!c) errs.push(m); };
async function abre({ w = 375, data = '2026-12-31T10:00:00-03:00', entra = true, locale = 'pt-BR', sessoes } = {}) {
  const ctx = await b.newContext({ locale, timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: 780 }, serviceWorkers: 'block', acceptDownloads: true }), p = await ctx.newPage();
  await p.clock.install({ time: new Date(data) });
  await p.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname === 'app.local' ? r.fulfill({ path: APP + (u.pathname === '/' ? '/index.html' : u.pathname) }).catch(() => r.abort()) : r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message)); await p.goto('http://app.local/?demo'); await p.waitForTimeout(700);
  if (entra) { await p.click('[data-go="login"]'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(2200); }
  if (sessoes) { await p.evaluate(s => { const st = JSON.parse(localStorage.getItem('demo:state')); st.sessoes = s; localStorage.setItem('demo:state', JSON.stringify(st)); }, sessoes); await p.reload(); await p.waitForTimeout(2200); }
  return { ctx, p };
}
const S = (id, em, seg = 1500, f = 7) => ({ id, titulo: 'Treino A', finalizada_em: em, duracao_s: seg, exercicios_feitos: f, exercicios_total: 7 });
const larg = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
for (const w of [320, 375]) { const { ctx, p } = await abre({ w, entra: false });
  await p.click('[data-go="convite"][data-arg="desafio"]'); await p.waitForTimeout(500);
  ok(await p.locator('#fc .input:visible').count() === 3 && !(await p.$('#cs')), `${w}: cadastro do desafio com 3 campos e sem senha`); ok(await larg(p), `${w}: cadastro cabe na largura`);
  await p.fill('#cn', 'Maria Teste'); await p.fill('#cw', '62999998888'); await p.fill('#ce', 'maria@teste.com'); await p.click('#cbt'); await p.waitForTimeout(2200);
  ok(/#desafio/.test(p.url()) && !(await p.$('#dSenha')), `${w}: entrou direto, sem pedir senha antes de treinar`);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:state'))); ok(st.perfil.senha_trocada === false && st.convite.senha.length === 24, `${w}: senha sorteada forte e marcada como provisória`);
  for (const q of ['dor', 'gest', 'pres', 'les']) await p.click(`[data-sq="${q}"][data-v="0"]`); await p.click('#dSaudeOk'); await p.waitForTimeout(700);
  await p.evaluate(s => { const x = JSON.parse(localStorage.getItem('demo:state')); x.sessoes = [s]; localStorage.setItem('demo:state', JSON.stringify(x)); }, S('x', '2026-12-31T12:50:00Z')); await p.reload(); await p.waitForTimeout(2200);
  ok(await p.isVisible('#dSenha'), `${w}: depois do 1º treino pede a senha`); await p.fill('#ds1', 'abc'); await p.click('#dsOk'); ok(await p.isVisible('#dse'), `${w}: senha curta avisa`);
  await p.fill('#ds1', 'minha123'); await p.click('#dsOk'); await p.waitForTimeout(1500); ok(!(await p.$('#dSenha')) && await p.evaluate(() => JSON.parse(localStorage.getItem('demo:state')).perfil.senha_trocada === true), `${w}: salvou a senha e o card saiu`); await ctx.close(); }
{ const { ctx, p } = await abre({ entra: false }); await p.click('[data-go="convite"]:not([data-arg])'); await p.waitForTimeout(500); ok(await p.$('#cs') && await p.$('#cs2'), 'cadastro de aluna (convite) segue com senha'); await ctx.close(); }
{ const { ctx, p } = await abre(); await p.click('#anoCard'); await p.waitForTimeout(1500); const T = await p.innerText('.view');
  ok(/32\s*treinos completos/i.test(T) && /Elevação de Quadril\s*40 → 80 kg/i.test(T) && !/Remada Baixa/.test(T), 'Seu 2026: total e só cargas que subiram');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#shAno')]); await d.saveAs(`${D}/virada-arte.jpg`); ok(fs.statSync(`${D}/virada-arte.jpg`).size > 40000, 'arte do story gerada');
  await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(1200); ok(!(await p.$('#anoCard')), 'viu uma vez: sai do Início'); await p.click('.tabs [data-go="evolucao"]'); await p.waitForTimeout(1200); ok(!!(await p.$('[data-go="ano"]')), 'e continua na Evolução em janeiro');
  await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(900); const capas = await p.$$eval('.hscroll [data-bg]', l => l.map(x => x.dataset.bg)); ok(capas.filter(c => /_igor\.jpg$/.test(c)).length >= 7 && capas.every(c => fs.existsSync(path.join(APP, c))) && !capas.some(c => /(corrida|hyrox|casa|abdomen|mobilidade|hiit2)_s/.test(c)), 'capas com o Igor: ' + capas.join(' ')); await ctx.close(); }
{ const { ctx, p } = await abre({ sessoes: [S('a', '2026-12-30T12:00:00Z')] }); ok(!(await p.$('#anoCard')), 'quem mal começou (menos de 3 treinos) não vê "Seu 2026"'); await ctx.close(); }
for (const [data, s, re, m] of [['2027-01-03T10:00:00-03:00', [], null, 'dia 3: sem faixa'], ['2027-01-05T10:00:00-03:00', [], /Faltam 3 dias/, 'dia 5: faltam 3'], ['2027-01-07T10:00:00-03:00', [], /Falta 1 dia/, 'dia 7: falta 1'], ['2027-01-08T10:00:00-03:00', [], /É hoje/, 'dia 8: é hoje'], ['2027-01-08T20:00:00-03:00', [S('b', '2027-01-08T12:00:00Z')], /Você treinou no dia 8/, 'treinou no dia 8'], ['2027-01-11T10:00:00-03:00', [], /Ainda dá/, 'dia 11: ainda dá'], ['2027-01-11T10:00:00-03:00', [S('b', '2027-01-09T12:00:00Z')], null, 'já tem o selo: faixa sai'], ['2027-01-11T10:00:00-03:00', [S('b', '2027-01-09T12:00:00Z', 900)], /Ainda dá/, 'treino de 15 min não vale o selo'], ['2027-01-15T10:00:00-03:00', [], null, 'dia 15: acabou']]) {
  const { ctx, p } = await abre({ data, sessoes: s }); const t = await p.evaluate(() => document.querySelector('#faixaDia')?.textContent || ''); ok(re ? re.test(t) : !t, m + ' · ' + t.slice(0, 40)); if (/já tem o selo/.test(m)) { await p.click('.tabs [data-go="perfil"]'); await p.waitForTimeout(1000); ok(await p.isVisible('#selo8'), 'selo aparece no Perfil'); } await ctx.close(); }
{ const { ctx, p } = await abre({ locale: 'en-US', data: '2027-01-08T10:00:00-03:00' }); const T = await p.innerText('.view'); ok(/Quitter's Day/.test(T) && !/Desistência/.test(T), 'inglês traduzido'); await ctx.close(); }
console.log(errs.length ? `\n${errs.length} FALHA(S): ${errs.join(' | ')}` : '\nTudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
