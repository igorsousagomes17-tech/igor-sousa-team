// Crítico 06/12 (pacotes critico-0612 e critico-0612-noite): desafio grátis, dupla do mês, Início enxuto, bi-set à vista,
// troca no meio do exercício no histórico, #admin pra aluna, semana protegida, "Hoje você precisa", desafio no painel.
import { vaiEVolta } from './_vaievolta.mjs';
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
async function nova(w = 375, h = 667) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: w < 900, isMobile: w < 900 });
  const p = vaiEVolta(await ctx.newPage());
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } return r.abort(); });
  p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); p.on('dialog', d => { erros.push('DIALOG ' + d.message()); d.dismiss(); });
  return { ctx, p };
}
const w = (p, ms = 400) => p.waitForTimeout(ms);
const entrar = async (p, email = 'ana@demo.com') => { await p.goto('http://app.local/?demo'); await w(p, 500); await p.click('text=ENTRAR'); await p.fill('#em', email); await p.press('#pw', 'Enter'); await w(p, 1300); };

// 1) Desafio grátis: cadastro pela entrada, tela do desafio, nada do time, treino começa
{ const { ctx, p } = await nova(); await p.goto('http://app.local/?demo'); await w(p, 600);
  ok(await p.locator('[data-go="convite"][data-arg="desafio"]').count() === 1, 'entrada tem "Testar grátis: desafio de 21 dias"');
  await p.screenshot({ path: D + '/c06-entrada.png' });
  await p.click('[data-go="convite"][data-arg="desafio"]'); await w(p);
  ok(/Desafio grátis de 21 dias/.test(await p.textContent('h1')), 'cadastro do desafio com título próprio');
  await p.fill('#cn', 'Carla Menezes'); await p.fill('#cw', '62981112222'); await p.fill('#ce', 'carla@teste.com'); await p.click('#cbt'); await w(p, 1800);
  const txt = await p.textContent('body');
  ok(/Dia 1 de 21/.test(txt) && /0\/12/.test(txt), 'tela do desafio: dia 1 de 21, 0/12 treinos');
  await p.screenshot({ path: D + '/c06-desafio.png', fullPage: true });
  await p.evaluate(() => { location.hash = '#comunidade'; }); await w(p, 800);
  ok(!(await p.locator('#rankHome').count()) && /Desafio 21 dias/.test(await p.textContent('body')), 'conta do desafio não vê o time');
  if (await p.$('#dSaude')) { for (const q of ['dor', 'gest', 'pres', 'les']) await p.click(`[data-sq="${q}"][data-v="0"]`); await p.click('#dSaudeOk'); await w(p, 800); }
  await p.click('[data-dl="casa"]'); await w(p); ok(await p.locator('[data-dt]').count() === 3, '3 treinos em casa');
  await p.click('[data-dt] >> nth=0'); await w(p, 900); if (await p.locator('#m [data-o]').count()) { await p.locator('#m [data-o]').last().click(); await w(p, 500); }
  ok(await p.locator('[data-passo]').count() > 0, 'treino do desafio abre na tela de execução');
  await ctx.close(); }

// 2) Início: treino + 1 card acima da dobra; dupla do mês; 🔥 protege a semana
{ const { ctx, p } = await nova(); await entrar(p);
  ok(await p.locator('#duplaHome .dupla-linhas').count() === 1, 'card "Sua dupla do mês" no Início');
  if (await p.locator('#semPula').count()) { await p.click('#semPula'); await w(p, 600); } // segunda-feira: o Início pergunta por qual treino começar a semana
  const hero = await p.locator('.card.hero').first().boundingBox(); ok(!!hero && hero.y < 400, 'treino de hoje no topo');
  const antesGrid = await p.evaluate(() => { const g = document.querySelector('.card.hoje'); let n = 0, el = document.querySelector('.card.hero'); if (!el || !g) return -1; for (let x = el.nextElementSibling; x && x !== g; x = x.nextElementSibling) if (x.id !== 'natalHome' && !x.classList.contains('mais-av') && (x.classList.contains('card') || x.querySelector?.('.card'))) n++; return n; }); // Desafio de Natal (09/12, pedido do Igor) fica fora da conta até 24/12
  ok(antesGrid >= 0 && antesGrid <= 1, 'no máximo 1 card entre o treino e o resumo (' + antesGrid + ')');
  await p.screenshot({ path: D + '/c06-home.png' });
  if (await p.locator('#fogo').count()) { await p.click('#fogo'); await w(p); ok(/sequência não zera|já está protegida|já treinou esta semana|já protegeu/.test(await p.textContent('#m')), '🔥 explica e deixa proteger a semana');
    if (await p.locator('#protOk').count()) { await p.click('#protOk'); await w(p, 800); ok((await p.textContent('#fogo')).includes('🛡️'), 'pílula vira 🛡️'); }
    else await p.click('#protX'); }
  await p.evaluate(() => { location.hash = '#admin'; }); await w(p, 800); ok(!(await p.locator('#hojePrecisa').count()), '#admin pra aluna não abre o painel');
  await ctx.close(); }

// 3) Bi-set: séries 1 e 2 à vista sem rolar (375×667)
{ const { ctx, p } = await nova(); await entrar(p);
  await p.click('.tabs [data-go="treino"]'); await w(p); await p.click('[data-go="treino"][data-arg="A"]'); await w(p); await p.click('#ini'); await w(p, 700); if (await p.locator('#m [data-o]').count()) { await p.locator('#m [data-o]').last().click(); await w(p, 500); }
  const j = await p.$$eval('[data-passo]', bs => bs.findIndex(x => /Smith/i.test(x.getAttribute('aria-label') || ''))); await p.click(`[data-passo="${j}"]`); await w(p, 600);
  const fundo = await p.evaluate(() => document.querySelector('.bivista .set[data-k="1"]')?.getBoundingClientRect().bottom || 9999);
  ok(fundo <= 667, 'bi-set: série 2 visível sem rolar (fundo ' + Math.round(fundo) + ')');
  await p.screenshot({ path: D + '/c06-biset.png' });
  await ctx.close(); }

// 4) Painel: "Hoje você precisa", desafio grátis, 🛡️ e sem buracos no computador
for (const [nome, vw, vh] of [['cel', 375, 812], ['pc', 1440, 900]]) { const { ctx, p } = await nova(vw, vh); await entrar(p, 'igor@demo.com'); await w(p, 600);
  ok(await p.locator('#hojePrecisa').count() === 1, nome + ': "Hoje você precisa" no topo');
  ok(/Protegeram a semana.*: Patrícia/.test(await p.textContent('#hojePrecisa')), nome + ': linha 🛡️ com quem protegeu');
  ok(await p.locator('#desafioG [data-libera]').count() === 2, nome + ': "No desafio grátis" com Liberar');
  await p.screenshot({ path: D + `/c06-painel-${nome}.png`, fullPage: true });
  if (nome === 'cel') { await p.click('#desafioG summary'); await p.click('#desafioG [data-libera] >> nth=0'); await w(p); await p.click('[data-pl="basico"]'); await w(p, 900); ok(await p.locator('#desafioG [data-libera]').count() === 1, 'Liberar tira do desafio'); }
  await ctx.close(); }

console.log('erros:', JSON.stringify(erros)); await b.close(); process.exit(erros.length ? 1 : 0);
