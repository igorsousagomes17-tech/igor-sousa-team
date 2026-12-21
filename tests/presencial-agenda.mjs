// Igor 21/12: aba Presencial no painel — marcar aula, encaixar na vaga, fechamento e fila da agenda
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: process.env.PW_PATH || '/opt/pw-browsers/chromium' }); const errs = []; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) errs.push(m); };
for (const [w, h] of [[360, 780], [375, 812], [1440, 900]]) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.clock.install({ time: new Date('2027-01-11T10:00:00-03:00') }); // segunda
  await p.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname === 'app.local' ? r.fulfill({ path: APP + (u.pathname === '/' ? '/index.html' : u.pathname) }) : r.abort(); });
  p.on('pageerror', e => errs.push(w + ': ' + e.message));
  await p.goto('http://app.local/?demo'); await p.click('text=ENTRAR'); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter');
  await p.click(w > 1000 ? '[data-desk="presencial"]' : '#ir-pres'); await p.waitForSelector('.pr-a');
  const cart = n => p.locator('.pr-a', { has: p.locator('.pr-t b', { hasText: new RegExp('^' + n) }) });
  ok(await p.locator('.pr-a').count() === 5, w + ': 5 aulas no dia'); await p.waitForTimeout(700); await p.screenshot({ path: `${D}/pr-dia-${w}.png` });
  await cart('Beatriz').locator('[data-st="dada"]').click(); await p.waitForSelector('.pill.good'); ok(/1 de 12/.test(await cart('Beatriz').innerText()), w + ': dada conta 1');
  await cart('Carlos').locator('[data-st="desmarcou"]').click(); await p.waitForSelector('[data-enc]');
  ok(/Vaga aberta/i.test(await p.innerText('#m')) && /Carlos saiu: hoje às 6h/.test(await p.innerText('#m')), w + ': desmarcou abre a vaga sozinha');
  ok(!(await p.locator('.pr-c b').allInnerTexts()).includes('Carlos'), w + ': quem desmarcou não aparece pra encaixar'); await p.screenshot({ path: `${D}/pr-vaga-${w}.png` });
  ok(/wa\.me\/556299999000/.test(await p.getAttribute('.pr-c .wa >> nth=0', 'href')), w + ': Chamar abre o WhatsApp com a mensagem');
  await p.click('.pr-c:has-text("Fernando") [data-enc]'); await p.waitForSelector('text=Vaga preenchida por Fernando');
  ok(await p.locator('.pr-a:has-text("encaixe no lugar de Carlos")').count() === 1 && /1 de 12/.test(await cart('Carlos').innerText()), w + ': encaixe entrou e desmarcou em cima conta 1');
  await cart('Débora').locator('[data-st="avisou"]').click(); await p.click('#c'); ok(/0,5 de 12/.test(await cart('Débora').innerText()) && await cart('Débora').locator('[data-vaga]').count() === 1, w + ': avisou conta 0,5 e a vaga segue aberta');
  await cart('Débora').locator('[data-st="marcada"]').click(); await cart('Débora').locator('[data-st="dada"]').waitFor(); ok(/0 de 12/.test(await cart('Débora').innerText()), w + ': desfazer volta a conta');
  await cart('Débora').locator('[data-st="igor"]').click(); await p.fill('#prOut', 'Pessoa Nova'); await p.click('#prOutOk'); await p.waitForSelector('text=Vaga preenchida por Pessoa Nova'); ok(/encaixe no lugar de Débora/.test(await cart('Pessoa Nova').innerText()), w + ': encaixa pessoa que não estava cadastrada');
  await cart('Débora').locator('[data-st="marcada"]').click(); await cart('Débora').locator('[data-st="dada"]').waitFor();
  await p.evaluate(() => window.__presFalha = 1); await cart('Débora').locator('[data-st="dada"]').click(); await p.waitForTimeout(400); ok(/não salvou/i.test(await p.innerText('#toast')) && await cart('Débora').locator('[data-st="dada"]').isEnabled(), w + ': sem sinal avisa e não finge que salvou'); await p.evaluate(() => window.__presFalha = 0);
  await cart('Helena').locator('[data-st="dada"]').click(); await cart('Helena').locator('.pill.good').waitFor(); ok(await p.evaluate(() => window.__agenda) >= 4, w + ': cada mudança vai pra agenda');
  await p.waitForTimeout(4500); await p.click('[data-pra="mes"]'); await p.waitForSelector('.pr-f'); const hel = p.locator('.pr-f:has-text("Helena")'); ok(/70,00/.test(await hel.innerText()) && /cobra em fevereiro/.test(await hel.innerText()), w + ': por aula = aulas x valor, cobrado no mês seguinte');
  await p.locator('.pr-f:has-text("Beatriz") button').click(); await p.waitForSelector('text=Pago ✓'); ok(/700,00/.test(await p.innerText('.pr-v >> nth=0')), w + ': recebimento soma'); await p.waitForTimeout(300); await p.screenshot({ path: `${D}/pr-mes-${w}.png` });
  await p.click('[data-pra="alunos"]'); await p.click('#prN'); await p.fill('#pfN', 'Teste Novo'); await p.fill('#pfV', '1.080,00'); await p.fill('#pfA', '12'); await p.click('[data-dw="1"]'); await p.fill('[data-hi="0"]', '17:15'); await p.screenshot({ path: `${D}/pr-form-${w}.png` }); await p.click('#ok');
  await p.waitForSelector('text=Seg 17h15'); await p.click('[data-pra="dia"]'); await cart('Teste Novo').waitFor(); ok(/17h15/.test(await cart('Teste Novo').innerText()), w + ': aluno novo já entra nas aulas');
  ok(await p.evaluate(async () => (await (await import('/js/db-mock.js')).presencial.alunos()).find(a => a.nome === 'Teste Novo').valor) === 1080, w + ': 1.080,00 vira 1080');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': nada vaza pro lado'); await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
