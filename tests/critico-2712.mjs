// Crítico 27/12 (aprovado pelo Igor): semana de festas protegida pra todas, card "Mês fechado" de 1 a 5,
// meta do mês em degraus (migração 052), resposta do Igor 1 vez só no Início, atalhos numa linha,
// desafio grátis com senha 1 vez + 3 perguntas de saúde + oferta no dia 19, lead quente no painel.
// APP=$PWD OUT=/tmp/shots node tests/critico-2712.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp', W = +(process.env.W || 375);
const b = await chromium.launch({ executablePath: process.env.PW_PATH || '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok  ' : 'FALHA ') + m); if (!c) errs.push(m); };
async function abre({ w = W, h = 780, data, email = 'ana@demo.com', login = true, antes } = {}) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage(); if (data) await p.clock.install({ time: new Date(data) });
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  if (antes) await antes(p);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(600);
  if (login) { await p.click('text=ENTRAR'); await p.fill('#em', email); await p.press('#pw', 'Enter'); await p.waitForTimeout(1500); }
  return { ctx, p };
}
const shot = (p, t, full) => p.screenshot({ path: `${D}/c2712-${t}.png`, fullPage: !!full });
const txt = async (p, s = 'body') => (await p.innerText(s)).replace(/\s+/g, ' ');

// 1) Semana de festas (30/12): sequência protegida sem tocar em nada; resposta do Igor 1 vez; atalhos numa linha
{ const { ctx, p } = await abre({ data: '2026-12-30T10:00:00-03:00' }); await shot(p, 'home-3012'); await shot(p, 'home-3012-full', true);
  const T = await txt(p);
  ok(/O Igor te respondeu/.test(T) && !!(await p.$('#respTopo')) && !(await p.$('#resp')), 'resposta do Igor aparece só no card do treino (sem o card repetido)');
  ok(!!(await p.$('.home-chips .chip-at[data-go="mural"]')) && !!(await p.$('.home-chips #leiturasHome')) && !!(await p.$('.home-chips .home-loja')) && !!(await p.$('.home-chips .home-ia')), 'Mural, Leituras, Loja e Tira-dúvidas numa linha de atalhos');
  const tops = await p.$$eval('.home-chips .chip-at', e => [...new Set(e.map(x => Math.round(x.getBoundingClientRect().top)))]); ok(tops.length === 1, 'os 4 atalhos na mesma linha em ' + W + ' px');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada estoura a largura');
  await p.click('#fogo').catch(() => {}); await p.waitForTimeout(400); const F = await txt(p, '#m').catch(() => '');
  ok(/Semana de festas/.test(F) && !/Proteger esta semana/.test(F), 'semana de festas: já protegida pro time todo, sem botão de proteger');
  await ctx.close(); }
// 2) 01/01: card do mês fechado com ranking, desafio e pontos; meta em degraus
{ const { ctx, p } = await abre({ data: '2027-01-01T09:00:00-03:00' }); await p.waitForSelector('#mfOk', { timeout: 6000 }).catch(() => {}); await shot(p, 'home-0101');
  const M = await txt(p, '#mesFechado').catch(() => '');
  ok(/Dezembro fechado/i.test(M) && /treinos em dezembro/.test(M), 'card "Dezembro fechado!" com os treinos de dezembro');
  ok(/3º no ranking \+200/i.test(M) && /Desafio do mês \+200/i.test(M) && /\+400 pontos já estão na sua Loja/.test(M), 'mostra o bônus do ranking e do desafio que caíram no dia 1º');
  ok(/com 8 treinos você já ganha \+100; com 16, mais \+200/.test(M), 'janeiro em degraus: 8 = +100, 16 = +200');
  ok(/Faltam 8 pra \+100 \(meio caminho\)/.test(await txt(p, '#plMeta')), 'card do desafio do mês mostra o degrau do meio');
  ok(!!(await p.$('.bar.degrau .meio')), 'barra com a marca do meio');
  await p.click('#mfOk'); await p.waitForTimeout(300); ok(!(await p.$('#mesFechado')), '"Bora!" tira o card');
  await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(500); await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(1500);
  ok(!(await p.$('#mesFechado')), 'não volta depois de dispensado');
  await ctx.close(); }
{ const { ctx, p } = await abre({ data: '2027-01-08T09:00:00-03:00' }); ok(!(await p.$('#mesFechado')), 'dia 8: card do mês fechado não aparece'); await ctx.close(); }
// 3) Desafio grátis: senha 1 vez, código escondido, 3 perguntas de saúde antes do 1º treino
{ const { ctx, p } = await abre({ login: false, antes: p => p.addInitScript(() => { try { localStorage.removeItem('demo:perfil'); } catch {} }) });
  await p.click('[data-go="convite"][data-arg="desafio"]'); await p.waitForTimeout(600); await shot(p, 'desafio-cadastro');
  ok(!(await p.$('#cs2')), 'cadastro do desafio sem "repete a senha"');
  ok(!(await p.isVisible('#ci')), 'código de indicação escondido atrás do link');
  await p.fill('#cn', 'Bruna Teste Silva'); await p.fill('#cw', '62999998888'); await p.fill('#ce', 'bruna@teste.com'); await p.click('#cbt'); await p.waitForTimeout(2000);
  await shot(p, 'desafio-saude'); const T = await txt(p);
  ok(/perguntas rápidas/.test(T) && !(await p.$('[data-dt]')), 'antes do 1º treino: 3 perguntas, treinos escondidos');
  ok(await p.$eval('#dSaudeOk', e => e.disabled), '"Pronto" só acende com as 3 respondidas');
  await p.click('[data-sq="dor"][data-v="0"]'); await p.click('[data-sq="gest"][data-v="0"]'); await p.click('[data-sq="pres"][data-v="0"]'); await p.click('[data-sq="les"][data-v="1"]'); await p.click('#dSaudeOk'); await p.waitForTimeout(800);
  await shot(p, 'desafio-depois'); const T2 = await txt(p);
  ok(/Você marcou um cuidado de saúde/.test(T2) && !!(await p.$('[data-dt]')), 'marcou lesão: aviso pra falar com o Igor e os treinos aparecem');
  await ctx.close(); }
// 4) Painel: lead quente no Hoje você precisa, saúde marcada na lista do desafio
{ const { ctx, p } = await abre({ w: 1440, h: 900, email: 'igor@demo.com' }); await shot(p, 'painel');
  const H = await txt(p, '#hojePrecisa'); ok(/lead quente/.test(H), 'Hoje você precisa: lead quente do desafio grátis');
  await p.click('#desafioG summary'); const L = await txt(p, '#desafioG'); console.log('   ', L.slice(0, 300)); ok(/lead quente/i.test(L) && /saúde/i.test(L), 'lista do desafio marca lead quente e saúde');
  await ctx.close(); }
{ const { ctx, p } = await abre({ w: 1440, h: 900, email: 'igor@demo.com', data: '2027-01-12T09:00:00-03:00' });
  ok(/em risco de largar janeiro/.test(await txt(p, '#hojePrecisa')), '05–17/01: sumidas viram "em risco de largar janeiro"'); await ctx.close(); }
console.log(errs.length ? `\n${errs.length} FALHA(S): ${errs.join(' | ')}` : '\nTudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
