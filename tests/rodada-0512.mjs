// Rodada 05/12 (Júlia, Carla, Márcia, Renata, Bia):
//   W=360 OUT=/tmp NODE_OPTIONS=--import=./tests/_abre-detalhes.mjs node tests/rodada-0512.mjs
import { vaiEVolta } from './_vaievolta.mjs';
import { chromium } from 'playwright';
import path from 'path'; import { readFileSync } from 'fs';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp'; const W = +(process.env.W || 360);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) errs.push(m); };
async function nova({ w = W, h = 780, iphone = false } = {}) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: true, isMobile: true, ...(iphone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' } : {}) });
  const p = vaiEVolta(await ctx.newPage());
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } return r.abort(); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  return { ctx, p };
}
const w = (p, ms = 400) => p.waitForTimeout(ms);
const entrar = async (p, q = '') => { await p.goto('http://app.local/?demo' + q); await w(p, 500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(p, 1000); };
const treino = async (p, l) => { await p.click('.tabs [data-go="treino"]'); await w(p); await p.click(`[data-go="treino"][data-arg="${l}"]`); await w(p); await p.click('#ini'); await w(p, 700); if (await p.locator('#m [data-o]').count()) { await p.locator('#m [data-o]').last().click(); await w(p, 500); } };
const passo = async (p, rx) => { const j = await p.$$eval('[data-passo]', (bs, s) => bs.findIndex(x => new RegExp(s, 'i').test(x.getAttribute('aria-label') || '')), rx); await p.click(`[data-passo="${j}"]`); await w(p, 500); return j; };
const estado = p => p.evaluate(() => JSON.parse(localStorage.getItem('demo:state') || '{}'));
const fechar = async p => { if (await p.locator('#rest-skip').count()) { await p.click('#rest-skip'); await w(p, 300); } await p.click('#fim'); await w(p); for (let j = 0; j < 3 && !(await p.locator('#enc').count()) && await p.locator('#m [data-o]').count(); j++) { await p.locator('#m [data-o]').last().click(); await w(p, 500); } if (await p.locator('#enc').count()) { await p.click('#enc'); await w(p, 600); } await p.click('#esf button >> nth=2'); await p.click('#nota button >> nth=3'); await p.click('#env'); await w(p, 1200); };

// 1. Drop na 1ª vez (Carla): as quedas sugeridas na tela (75%) ficam salvas
{ const { ctx, p } = await nova(); await entrar(p); await treino(p, 'B'); await passo(p, 'Abdu');
  await p.fill('.set[data-k="0"] input[data-f="kg"]', '40');
  const ph = await p.getAttribute('.dl[data-k="0"][data-d="0"] input[data-df="kg"]', 'placeholder');
  await p.click('.set[data-k="0"] .rest'); await w(p, 600); await p.click('.set[data-k="0"] .rest'); await w(p, 600); /* drop: 2º toque no ⏱ depois das quedas */ await fechar(p);
  const r = (await estado(p)).series.filter(x => /Abdu/.test(x.exercicio_nome) && x.n === 1).pop();
  ok(r?.drops?.length === 2 && r.drops[0].kg === 30 && r.drops[1].kg === 22.5, `drop 1ª vez: quedas sugeridas (${ph}) salvas ${JSON.stringify(r?.drops)}`);
  await ctx.close(); }

// 2. "Ocupado?" à vista junto de Execução/Dúvida/Dor; troca não oferece a mesma máquina; nome parecido avisa
{ const { equivalentes } = await import(path.join(APP, 'js/conteudo.js'));
  ok(!equivalentes('Cadeira Flexora com Tronco Inclinado').some(x => /cadeira flexora/i.test(x)), 'flexora ocupada não oferece a própria cadeira flexora');
  ok(!equivalentes('Elevação Pélvica na Máquina').some(x => /m[aá]quina|abdu/i.test(x)), 'elevação na máquina: nem a mesma máquina nem abdução');
  const { ctx, p } = await nova(); await entrar(p); await treino(p, 'A'); await passo(p, 'Leg');
  ok(/ocupado/i.test(await p.innerText('.rapidos [data-ajuda]')), 'o botão de ajuda diz "ocupado"'); if (!(await p.isVisible('.ajuda-box [data-ocup]'))) await p.click('[data-ajuda]'); ok(await p.isVisible('.ajuda-box [data-ocup]'), 'um toque mostra "Ocupado?"');
  const est = await p.$$eval('.rapidos .btn,.ajuda-box .btn', bs => bs.filter(x => x.scrollWidth > x.clientWidth + 2).map(x => x.textContent)); ok(!est.length, `atalhos cabem em ${W} px (${est})`);
  await p.screenshot({ path: path.join(D, '0512-ocupado.png') });
  await ctx.close(); }

// 3. Cardio rodando quando o celular fechou o app (Renata): pergunta, não marca 20 min sozinho
{ const { ctx, p } = await nova(); await entrar(p); await treino(p, 'A'); await passo(p, 'HIIT');
  await p.click('.set.tset[data-k="0"] .rest.tm'); await w(p, 800);
  await ctx.addInitScript(() => { if (sessionStorage.getItem('mexi')) return; sessionStorage.setItem('mexi', '1'); const s = JSON.parse(localStorage.getItem('demo:sessao')); s.trab.ini -= 25 * 60000; s.inicio -= 25 * 60000; s.ult = s.toqueEm = Date.now() - 20 * 60000; s.ocultoEm = Date.now() - 20 * 60000; s.descansoAte = null; localStorage.setItem('demo:sessao', JSON.stringify(s)); });
  await p.reload(); await w(p, 1800);
  if (await p.locator('#m [data-o]').count() && !/Fez tudo/i.test(await p.innerText('#m').catch(() => ''))) { await p.locator('#m [data-o="1"]').click().catch(() => {}); await w(p, 800); }
  if (!(await p.locator('.sessao').count())) { await p.click('[data-go="sessao"]').catch(() => {}); await w(p, 1500); }
  const txt = await p.innerText('#m').catch(() => '');
  ok(/Fez tudo/i.test(txt) && /Fiz só/i.test(txt), `pergunta "Fez tudo? / Fiz só" (${txt.replace(/\s+/g, ' ').slice(0, 80)})`);
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:sessao')));
  ok(!Object.values(s.sets || {}).flat().some(x => x?.done && x.seg == null && /HIIT/.test(x.nome || '')), 'não marcou o HIIT inteiro sozinho');
  await ctx.close(); }

// 4. 1º acesso sem "seu WhatsApp" (senha provisória aleatória desde 01/12)
{ const src = readFileSync(path.join(APP, 'js/app.js'), 'utf8');
  ok(!/senha (de agora|inicial)? ?é o seu WhatsApp|se nunca trocou, é seu WhatsApp|1ª vez: seu WhatsApp|Se ainda é o seu número de WhatsApp/.test(src), 'nenhum texto diz que a senha é o WhatsApp');
  const { ctx, p } = await nova(); await p.goto('http://app.local/?demo'); await w(p, 500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.fill('#pw', ''); await p.click('#entrar, form button.btn >> nth=0').catch(() => {}); await w(p, 400);
  ok(!/WhatsApp, só números/.test(await p.innerText('body')), 'login vazio não fala de WhatsApp');
  await ctx.close(); }

// 5. Card do fim: treino completo e curto diz o motivo (menos de 10 min), sem "8/7"; Express aparece
{ const { ctx, p } = await nova(); await entrar(p, '&regra10'); await treino(p, 'C');
  await globalThis.terminarTudo?.(p); await w(p, 600);
  if (await p.locator('#enc').count()) { await p.click('#enc'); await w(p, 600); }
  if (await p.locator('#esf').count()) { await p.click('#esf button >> nth=2'); await p.click('#nota button >> nth=3'); await p.click('#env'); await w(p, 1400); }
  const card = (await p.innerText('.view')).replace(/\s+/g, ' ');
  ok(!/\d+\/\d+ exerc/.test(card) || !/(\d+)\/\1 /.test(card), 'card sem "8/7" nem "7/7" quando fez tudo');
  ok(/menos de 10 min/i.test(card) && !/faz inteiro/i.test(card), `card diz que não pontuou por ser curto (${card.slice(0, 140)})`);
  await p.screenshot({ path: path.join(D, '0512-card-curto.png') });
  await ctx.close(); }

// 6. Descanso antes da última série não diz "Última série!" (parecia que já tinha acabado)
{ const src = readFileSync(path.join(APP, 'js/app.js'), 'utf8'); ok(/série \{n\} de \{t\} \(a última\)/.test(src), 'próxima é a última: "série 2 de 2 (a última)"'); }

// 7. Express sem texto não vira feedback pra responder; "Seu mês" explica o bloco; ranking com "⋯" no pulo
{ const src = readFileSync(path.join(APP, 'js/admin.js'), 'utf8'); const F = new Function(src.match(/const txtDela = .*\n/)[0] + src.match(/const precisa = .*\n/)[0] + 'return { precisa };')();
  ok(!F.precisa({ comentario: '⚡ Express', nota: 5, esforco: 6 }) && F.precisa({ comentario: '⚡ Express · doeu o joelho', nota: 5 }), 'Express sem texto não pede resposta do Igor; com texto pede');
  const { ctx, p } = await nova(); await entrar(p); await p.evaluate(() => { history.pushState({ name: 'seumes' }, '', '#seumes'); dispatchEvent(new PopStateEvent('popstate', { state: { name: 'seumes' } })); }); await w(p, 1500);
  ok(/bloco do seu treino/i.test(await p.innerText('.view')), '"Seu mês" explica que conta o bloco, não o mês do calendário');
  await ctx.close(); }

// 8. Vírgula: série marcada só no ⏱ grava "22,5" (não "22.5")
{ const { ctx, p } = await nova(); await entrar(p); await treino(p, 'B'); await passo(p, 'Eleva');
  await p.fill('.set[data-k="0"] input[data-f="kg"]', '22,5'); await p.click('.set[data-k="0"] .rest'); await w(p, 500); if (await p.locator('#rest-skip').count()) { await p.click('#rest-skip'); await w(p, 300); }
  await p.click('.set[data-k="1"] .rest'); await w(p, 500); if (await p.locator('#rest-skip').count()) { await p.click('#rest-skip'); await w(p, 300); }
  const v = await p.inputValue('.set[data-k="1"] input[data-f="kg"]'); ok(v === '22,5', `série só no ⏱ grava "22,5" (${v})`);
  await ctx.close(); }

// 9. Letra Maior: botão do exercício de tempo não corta
{ const { ctx, p } = await nova(); await p.addInitScript(() => localStorage.setItem('isteam:letra', 'gg')); await entrar(p); await treino(p, 'A'); await passo(p, 'Mobil');
  const c = await p.$$eval('.set .rest.tm', bs => bs.filter(x => x.scrollWidth > x.clientWidth + 2).map(x => x.textContent)); ok(!c.length, `letra Maior: "▶ 1:00" inteiro (${c})`);
  await ctx.close(); }

console.log('erros:', errs); await b.close(); if (errs.length) process.exit(1);
