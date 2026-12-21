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
  await cart('Beatriz').locator('[data-st="dada"]').click(); await p.waitForSelector('.pill.good'); ok(/restam 11 aulas pagas/.test(await cart('Beatriz').innerText()), w + ': dada conta 1');
  await cart('Carlos').locator('[data-st="desmarcou"]').click(); await p.waitForSelector('[data-enc]');
  ok(/Vaga aberta/i.test(await p.innerText('#m')) && /Carlos saiu: hoje às 6h/.test(await p.innerText('#m')), w + ': desmarcou abre a vaga sozinha');
  ok(!(await p.locator('.pr-c b').allInnerTexts()).includes('Carlos'), w + ': quem desmarcou não aparece pra encaixar'); await p.screenshot({ path: `${D}/pr-vaga-${w}.png` });
  ok(/wa\.me\/556299999000/.test(await p.getAttribute('.pr-c .wa >> nth=0', 'href')), w + ': Chamar abre o WhatsApp com a mensagem');
  await p.click('.pr-c:has-text("Fernando") [data-enc]'); await p.waitForSelector('text=Vaga preenchida por Fernando');
  ok(await p.locator('.pr-a:has-text("encaixe no lugar de Carlos")').count() === 1 && /acabaram as aulas pagas/.test(await cart('Carlos').innerText()), w + ': encaixe entrou e desmarcou em cima conta 1');
  await cart('Débora').locator('[data-st="avisou"]').click(); await p.click('#c'); ok(/restam 7,5 aulas pagas/.test(await cart('Débora').innerText()) && await cart('Débora').locator('[data-vaga]').count() === 1, w + ': avisou conta 0,5 e a vaga segue aberta');
  await cart('Débora').locator('[data-st="marcada"]').click(); await cart('Débora').locator('[data-st="dada"]').waitFor(); ok(/restam 8 aulas pagas/.test(await cart('Débora').innerText()), w + ': desfazer volta a conta');
  await cart('Débora').locator('[data-st="igor"]').click(); await p.fill('#prOut', 'Pessoa Nova'); await p.click('#prOutOk'); await p.waitForSelector('text=Vaga preenchida por Pessoa Nova'); ok(/encaixe no lugar de Débora/.test(await cart('Pessoa Nova').innerText()), w + ': encaixa pessoa que não estava cadastrada');
  await cart('Débora').locator('[data-st="marcada"]').click(); await cart('Débora').locator('[data-st="dada"]').waitFor();
  await p.evaluate(() => window.__presFalha = 1); await cart('Débora').locator('[data-st="dada"]').click(); await p.waitForTimeout(400); ok(/não salvou/i.test(await p.innerText('#toast')) && await cart('Débora').locator('[data-st="dada"]').isEnabled(), w + ': sem sinal avisa e não finge que salvou'); await p.evaluate(() => window.__presFalha = 0);
  await cart('Helena').locator('[data-st="dada"]').click(); await cart('Helena').locator('.pill.good').waitFor(); ok(/1 aula pra cobrar/.test(await cart('Helena').innerText()), w + ': por aula acumula o que falta cobrar'); ok(await p.evaluate(() => window.__agenda) >= 4, w + ': cada mudança vai pra agenda');
  await p.click('[data-pra="pag"]'); await p.waitForSelector('.pr-cob'); const cob = p.locator('.pr-cob'); let tx = await cob.innerText();
  ok(/Carlos/.test(tx) && /Fernando/.test(tx) && /Helena/.test(tx) && !/Beatriz|Débora/.test(tx), w + ': Hora de cobrar tem quem zerou, quem não pagou e quem deve aula'); ok(/70,00/.test(await cob.locator('.pr-f:has-text("Helena")').innerText()), w + ': por aula = aulas feitas x valor');
  await p.waitForTimeout(4500); await p.screenshot({ path: `${D}/pr-pag-${w}.png`, style: '#toast{display:none!important}' });
  ok(await cob.locator('[data-rel]').count() === 2, w + ': relatório só pra quem já fez aula');
  await cob.locator('.pr-f:has-text("Carlos") [data-rel]').click(); await p.waitForSelector('#rlT'); let mg = await p.inputValue('#rlT'); ok(/Oi Carlos! Fechamos 1 aula/.test(mg) && /11\/01 seg: desmarcou em cima/.test(mg) && /Próximo pacote: 12 aulas, R\$\s720,00/.test(mg), w + ': mensagem com as aulas e o próximo pacote');
  ok(/wa\.me\/\?text=/.test(await p.getAttribute('#rlW', 'href')), w + ': sem número, abre o WhatsApp pra escolher'); await p.screenshot({ path: `${D}/pr-rel-${w}.png`, style: '#toast{display:none!important}' });
  await p.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); }); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#rlP')]); await dl.saveAs(`${D}/rel-${w}.pdf`); ok(dl.suggestedFilename() === 'Aulas-Carlos.pdf', w + ': PDF sai com o nome do aluno'); await p.waitForTimeout(300); await p.click('#c');
  await cob.locator('.pr-f:has-text("Helena") [data-rel]').click(); await p.waitForSelector('#rlT'); await p.fill('#rlT', 'Texto meu'); ok(/wa\.me\/5562999990005\?text=Texto%20meu$/.test(await p.getAttribute('#rlW', 'href')), w + ': abre na conversa do aluno, com o texto editado'); await p.click('#c');
  await cob.locator('.pr-f:has-text("Fernando") button').click(); ok(await p.inputValue('#rcA') === '4' && await p.inputValue('#rcV') === '300,00', w + ': Recebi já vem com o pacote de 4'); await p.click('#ok'); await p.waitForSelector('text=restam 4 aulas pagas · pacote de 4');
  await cob.locator('.pr-f:has-text("Helena") [data-rec]').click(); await p.click('#ok'); await p.waitForSelector('text=nada pra cobrar');
  await cob.locator('.pr-f:has-text("Carlos") [data-rec]').click(); await p.click('summary'); await p.fill('#rcS', '5'); await p.screenshot({ path: `${D}/pr-rec-${w}.png` }); await p.click('#rcSok'); await p.waitForSelector('text=restam 5 aulas pagas · pacote de 12');
  ok(/1\.960,00/.test(await p.innerText('.pr-v')), w + ': recebido no mês soma pagamentos e ignora acerto de saldo');
  const hr = p.locator('.pr-f:has-text("Helena"):has([data-dr])'); await hr.locator('button').click(); ok(/Certeza/i.test(await hr.innerText()), w + ': desfazer pede confirmação'); await hr.locator('button').click(); await p.waitForSelector('.pr-cob:has-text("Helena")'); await p.waitForTimeout(4500);
  await p.click('[data-pra="alunos"]'); await p.click('#prN'); await p.fill('#pfN', 'Teste Novo'); await p.fill('#pfV', '1.080,00'); await p.click('[data-pc="8"]'); await p.click('[data-dw="1"]'); await p.fill('[data-hi="0"]', '17:15'); await p.screenshot({ path: `${D}/pr-form-${w}.png` }); await p.click('#ok');
  await p.waitForSelector('text=Seg 17h15'); await p.click('[data-pra="dia"]'); await cart('Teste Novo').waitFor(); ok(/17h15/.test(await cart('Teste Novo').innerText()), w + ': aluno novo já entra nas aulas');
  ok(await p.evaluate(async () => (await (await import('/js/db-mock.js')).presencial.alunos()).find(a => a.nome === 'Teste Novo').valor) === 1080, w + ': 1.080,00 vira 1080');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': nada vaza pro lado'); await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
