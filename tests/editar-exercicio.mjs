// Igor 30/11: "prescreveu 2 elevação pélvica, eu tentei editar, não tem como". Editor da aluna igual ao Mfit:
// tocar no nome troca (biblioteca) ou corrige o nome, ⧉ duplica, chips de método, e publica certo.
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 375, height: 812 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
p.on('pageerror', e => errs.push(e.message));
const w = (ms = 600) => p.waitForTimeout(ms);
const nomes = () => p.$$eval('#mt .exc .exn-ed', a => a.map(x => x.textContent.replace('✎', '').replace(/^\d+/, '').trim()));
await p.goto('http://app.local/?demo'); await w(); await p.click('text=ENTRAR'); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(1500);
await p.click('#ir-alunas'); await w(400); await p.click('[data-fa="todas"]').catch(() => {}); await w(300);
await p.click('#lista .aluna >> nth=0'); await w(700); await p.click('#m [data-treino]'); await w(900); await p.click('#rot [data-rslot] >> nth=0'); await w(1200);
const n0 = await nomes(); ok(n0.length > 1, 'editor abriu com exercícios: ' + n0.slice(0, 3).join(', '));
// duplicar o 1º (simula as 2 elevações iguais)
await p.click('#mt [data-dup="0"]'); await w(400);
let n1 = await nomes(); ok(n1.length === n0.length + 1 && n1[0] === n1[1], 'duplicar: ficou 2x ' + n1[0]);
// trocar a cópia pela biblioteca
await p.fill('#mt [data-f="series"][data-j="1"]', '4');
await p.click('#mt [data-troca="1"]'); await w(500);
ok(/Trocar exercício/i.test(await p.innerText('.camada h2')), 'tocar no nome abre "Trocar exercício"');
await p.screenshot({ path: `${D}/editar-troca.png` });
await p.fill('#sxQ', 'búlgaro'); await w(300);
const item = await p.$('.camada [data-lx]'); ok(!!item, 'achou búlgaro na biblioteca');
const novo = item ? (await item.$eval('b', x => x.textContent)) : ''; if (item) await item.click(); await w(400);
n1 = await nomes(); ok(n1[1] === novo && n1[0] !== novo, 'trocou só a cópia: ' + n1[1]);
ok(await p.inputValue('#mt [data-f="series"][data-j="1"]') === '4', 'manteve as séries que eu já tinha mudado');
// corrigir nome
await p.click('#mt [data-troca="0"]'); await w(400); await p.fill('#sxQ', 'Elevação pélvica com pausa'); await w(200);
await p.click('#sxRen'); await w(300); ok((await nomes())[0] === 'Elevação pélvica com pausa', 'corrigiu o nome do 1º');
// método
await p.click('#mt [data-met="0"][data-m="Drop-set"]'); await w(300);
ok((await p.inputValue('#mt [data-f="dica"][data-j="0"]')).startsWith('Drop-set'), 'chip Drop-set vai pra dica');
ok(await p.$eval('#mt [data-met="0"][data-m="Drop-set"]', x => x.classList.contains('on')), 'chip fica aceso');
await p.click('#mt [data-met="0"][data-m="Drop-set"]'); await w(300);
ok(!/Drop-set/.test(await p.inputValue('#mt [data-f="dica"][data-j="0"]')), 'tocar de novo tira o método');
await p.click('#mt [data-met="0"][data-m="Rest-pause"]'); await w(200);
await p.screenshot({ path: `${D}/editar-exercicio.png`, fullPage: true });
// publicar e reabrir
await p.click('#mtS'); await w(1200);
await p.click('#lista .aluna >> nth=0').catch(() => {}); await w(700); if (await p.$('#m [data-treino]')) { await p.click('#m [data-treino]'); await w(900); await p.click('#rot [data-rslot] >> nth=0'); await w(1200); }
const n2 = await nomes(); ok(n2[0] === 'Elevação pélvica com pausa' && n2[1] === novo, 'publicado: reabrindo continua editado');
ok(/Rest-pause/.test(await p.inputValue('#mt [data-f="dica"][data-j="0"]')), 'método salvo');
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
