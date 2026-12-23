// Gestão (23/12): retenção, avisos, pagamentos, cargas, anotações e aniversários no painel, no celular e no computador.
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch(); const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
for (const [W, H] of [[375, 740], [1366, 850]]) {
  const cel = W < 900, ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: W, height: H }, serviceWorkers: 'block', hasTouch: cel, isMobile: cel, deviceScaleFactor: cel ? 2 : 1 }), p = await ctx.newPage(), w = (ms = 500) => p.waitForTimeout(ms), n = W + ': ';
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') return r.fulfill({ path: APP + decodeURIComponent((u.pathname === '/' ? '/index.html' : u.pathname).split('?')[0]) }); return r.abort(); });
  p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); const foto = x => p.screenshot({ path: `${D}/g-${x}-${W}.png` });
  const cabe = async x => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll('.gs-box,.pa-box')].some(e => e.scrollWidth > e.clientWidth + 1)), n + x + ' cabe na tela');
  const volta = async () => { if (cel) await p.click('#volta'); else await p.click('[data-desk="inicio"]'); await w(); };
  await p.goto('http://app.local/?demo'); await w(); await p.click('text=ENTRAR'); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
  ok(/é hoje!/.test(await p.textContent('#anivers')), n + 'aniversário de hoje no Início'); await p.locator('#anivers').scrollIntoViewIfNeeded(); await foto('inicio'); await cabe('Início');
  await p.click('#ir-ret'); await w(800); const cl = await p.$$eval('[data-cl]', l => Object.fromEntries(l.map(x => [x.dataset.cl, +x.querySelector('b').textContent])));
  ok(Object.values(cl).reduce((a, x) => a + x, 0) === 7 && cl.nunca === 1 && cl.recuperada === 1 && cl.risco >= 1, n + 'retenção separa as 7 alunas ' + JSON.stringify(cl)); await cabe('Retenção'); await foto('retencao');
  await p.click('#gsAv'); await w(900); ok(await p.locator('#avT').count() === 1 && /1 aluna|2 alunas/.test(await p.textContent('#avN')), n + 'Avisar abre o aviso já com elas');
  await p.click('#avOk'); await w(200); ok(await p.locator('#avT').count() === 1, n + 'sem texto não envia');
  await p.fill('#avT', 'Bora voltar 💪'); await p.fill('#avC', 'Seu treino tá te esperando. 20 minutos já valem!'); await foto('aviso'); await cabe('Novo aviso');
  await p.click('#avOk'); await w(1200); ok(/Bora voltar/.test(await p.textContent('#gs')) && /chegou pra/.test(await p.textContent('#gs')), n + 'aviso enviado aparece em Enviados');
  await p.click('#avNovo'); await w(300); await p.fill('#avT', 'Segundou'); await p.fill('#avC', 'Semana nova'); await p.click('[data-w="rep"]'); await p.click('[data-d="4"]'); await p.click('#avOk'); await w(900);
  ok(/toda seg, qui às 08:00/.test(await p.textContent('#gs')), n + 'aviso que repete seg e qui'); await foto('avisos'); await cabe('Avisos');
  await volta(); await p.click('#ir-pag'); await w(800); ok(/Atrasada \(2\)/.test(await p.textContent('#gs')), n + 'atrasada pela data e pela Kiwify'); await foto('pagamentos'); await cabe('Pagamentos');
  await p.click('[data-pf="sem"]'); await p.click('[data-pl="a6"]'); await w(300); ok(/ainda não foram colocados|Qual plano/.test(await p.textContent('#m')), n + 'Mandar link'); await p.click('#c');
  ok(!/Pix direto|Recebi</.test(await p.innerHTML('#gs')), n + 'sem Pix direto');
  await p.click('[data-pf="sem"]'); await p.click('[data-pe="a6"] >> nth=0'); await w(300); await p.fill('#pgV', '99,90'); await p.click('#pgOk'); await w(200); ok(await p.locator('#pgOk').count() === 1, n + 'sem data de vencimento não salva');
  await p.fill('#pgD', '2030-01-10'); await cabe('Cadastro de pagamento'); await p.click('#pgOk'); await w(600); ok(!/Fora da Kiwify/.test(await p.textContent('#gs')), n + 'cadastro salvo');
  await volta(); await p.click('#ir-alunas'); await w(); await p.click('[data-aluna="a2"]'); await w(1200);
  ok(/Joelho direito/.test(await p.textContent('#paGs')) && /R\$\s99,90/.test(await p.textContent('#paGs')), n + 'perfil mostra anotação e pagamento');
  await p.click('#bpN'); await p.fill('#bpT', 'Joelho ok. <b>teste</b>'); await p.click('#bpS'); await w(500); ok(/<b>teste<\/b>/.test(await p.textContent('.gs-nota')), n + 'anotação salva como texto');
  await p.click('[data-paaba="cargas"]'); await w(1000); ok(/\+30 kg/.test(await p.textContent('#paConteudo')) && await p.locator('.gs-graf svg').count() === 1, n + 'cargas com gráfico'); await cabe('Perfil'); await foto('cargas');
  await p.click('[data-paaba="treinos"]'); await w(900); await p.click('#pa [data-rslot] >> nth=0'); await w(1200); ok(/Joelho ok/.test(await p.textContent('#mt')), n + 'anotação aparece ao montar o treino');
  await ctx.close();
}
await b.close(); console.log(erros.length ? 'ERROS: ' + erros.join(' | ') : 'TUDO OK'); process.exit(erros.length ? 1 : 0);
