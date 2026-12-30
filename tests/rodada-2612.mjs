// Rodada 26/12 (5 críticas): Leituras (volta pro Início, Desistir funciona, Terminei antes de 5 dias pergunta, falta foto avisa),
// Recado: Responder vai pra quem mandou e só some depois de enviar, sem sugestão de Natal e sem caixa alta,
// Mural: apagar/denunciar perguntam, post do Igor não tem Denunciar, 2º post diz que o +10 já entrou, botões de 44 px, rascunho volta,
// sem sinal mostra o último mural; Histórico de pontos sem "livro_anulado +-200"; Como ganhar com Mural/Leituras;
// treino vencido "venceu" na aba Treino; voltar do celular com pop-up aberto no app recém-aberto não fecha o app.
// W=360 OUT=/tmp/shots node tests/rodada-2612.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp', W = +(process.env.W || 375);
const b = await chromium.launch({ executablePath: process.env.PW_PATH || '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok  ' : 'FALHA ') + m); if (!c) errs.push(m); };
let n = 0;
async function abre({ w = W, h = 780, antes } = {}) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { if (p.__off) return r.abort('internetdisconnected'); const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  if (antes) await antes(p);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500);
  await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(1200);
  return { ctx, p };
}
const shot = (p, t) => p.screenshot({ path: `${D}/${String(++n).padStart(2, '0')}-${t}.png` });
const txt = async (p, s = 'body') => (await p.innerText(s)).replace(/\s+/g, ' ');
const casa = async p => { await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(900); };

// 1) Leituras pelo Início: volta pro Início; Registrar sem foto diz o que falta; Terminei antes de 5 dias pergunta; Desistir funciona
{ const { ctx, p } = await abre();
  await p.click('#leiturasHome'); await p.waitForTimeout(700);
  ok(/Início/i.test(await txt(p, '.topbar .back')), 'Leituras aberta pelo Início mostra "‹ Início"');
  await p.click('#livNovo'); await p.waitForTimeout(300); await p.fill('#livT', 'Hábitos Atômicos'); await p.click('#livOk'); await p.waitForTimeout(300);
  ok(/Falta a foto/i.test(await txt(p, '#m')), 'Registrar sem foto diz que falta a foto');
  await p.setInputFiles('#m input.livF >> nth=1', { name: 'capa.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await p.waitForTimeout(800); await p.click('#livOk'); await p.waitForTimeout(900);
  ok(!!(await p.$('[data-livfim]')), 'livro começado aparece em Lendo agora');
  ok(/vale ponto a partir de/i.test(await txt(p)), 'card diz a partir de quando o livro vale ponto');
  await p.click('[data-livfim]'); await p.waitForTimeout(400); await shot(p, 'terminei-cedo');
  ok(/Faltam 5 dias/i.test(await txt(p, '#m')) && /Ainda tô lendo/i.test(await txt(p, '#q-s')), 'Terminei no mesmo dia pergunta antes, "Ainda tô lendo" em destaque');
  await p.click('#q-s'); await p.waitForTimeout(300);
  await p.click('[data-livdes]'); await p.waitForTimeout(300);
  ok(!/=>|async/.test(await txt(p, '#m')), 'Desistir mostra texto no botão (não código)');
  await p.click('#q-s'); await p.waitForTimeout(700);
  ok(!(await p.$('[data-livfim]')), 'Desistir tira o livro de Lendo agora');
  await p.click('.topbar .back'); await p.waitForTimeout(500); ok(await p.evaluate(() => location.hash) === '#home', '‹ Início volta pro Início');
  await ctx.close(); }

// 2) Recado recebido: Responder vai pra quem mandou; cancelar não apaga o recado; sem sugestão de Natal depois do Natal
{ const { ctx, p } = await abre({ antes: p => p.addInitScript(() => { if (!localStorage.getItem('demo:recadosDemo')) localStorage.setItem('demo:recadosDemo', JSON.stringify([{ id: 'r1', texto: 'Bora!!', de: 'Júlia', de_id: 'm2' }])); }) });
  await p.waitForSelector('[data-rcvolta]', { timeout: 5000 }).catch(() => {});
  await p.click('[data-rcvolta]'); await p.waitForTimeout(600); await shot(p, 'responder');
  ok(await p.$eval('#rcPara', s => s.value) === 'm2', 'Responder já escolhe quem mandou (Júlia)');
  ok(/Responder a Júlia/i.test(await txt(p, '#m h2')), 'título "Responder a Júlia"');
  const hoje = await p.evaluate(() => new Date().toISOString().slice(5, 10));
  if (hoje > '12-24') ok(!/Natal/.test(await txt(p, '#m')), 'sem sugestão de Natal depois do Natal');
  ok(await p.$eval('.sugpill', e => getComputedStyle(e).textTransform) === 'none', 'sugestões sem caixa alta');
  await p.click('#rcX'); await p.waitForTimeout(300);
  ok(!!(await p.$('[data-rcvolta]')), 'Cancelar não some com o recado recebido');
  await p.click('[data-rcvolta]'); await p.waitForTimeout(500); await p.fill('#rcTxt', 'Valeu Júlia!'); await p.click('#rcEnv'); await p.waitForTimeout(700);
  ok(!(await p.$('[data-rcvolta]')), 'depois de enviar o recado sai do Início');
  ok((await p.evaluate(() => window.__recados || [])).some(r => r.para === 'm2'), 'a resposta foi pra Júlia (m2), não pra dupla');
  await ctx.close(); }

// 3) Mural: botões grandes, sem Denunciar no post do Igor, apagar pergunta, 2º post, rascunho volta depois de recarregar, sem sinal mostra o último
{ const { ctx, p } = await abre();
  await p.click('#muralHome [data-go="mural"]'); await p.waitForTimeout(800);
  const alt = await p.$$eval('[data-reage],[data-pmenu],[data-pcom]', l => Math.min(...l.map(e => e.getBoundingClientRect().height)));
  ok(alt >= 44, `reações/⋯/💬 com 44 px (${Math.round(alt)})`);
  await p.click('[data-post="p0"] [data-pmenu]'); await p.waitForTimeout(300);
  ok(!/Denunciar/.test(await txt(p, '#m')), 'post do Igor sem Denunciar'); await p.click('#opX');
  await p.click('[data-post="p1"] [data-pmenu]'); await p.waitForTimeout(300); await p.click('[data-op="denunciar"]'); await p.waitForTimeout(300);
  ok(/Denunciar esse post/i.test(await txt(p, '#m')), 'Denunciar pergunta antes'); await p.click('#q-s'); await p.waitForTimeout(500);
  ok(!!(await p.$('[data-post="p1"]')), '"Não denunciar" mantém o post');
  await p.click('#muPost'); await p.waitForTimeout(300); await p.fill('#muT', 'Treino A feito 💪'); await p.waitForTimeout(400);
  await p.reload(); await p.waitForTimeout(1500); await p.evaluate(() => { location.hash = 'mural'; }); await p.waitForTimeout(1000);
  ok(/Continuar o post/i.test(await txt(p, '#muPost')), 'rascunho do post: botão "Continuar o post"');
  await p.click('#muPost'); await p.waitForTimeout(600);
  ok(await p.inputValue('#muT') === 'Treino A feito 💪', 'texto do post voltou depois de recarregar');
  await p.click('#muOk'); await p.waitForTimeout(800);
  await p.click('#muPost'); await p.waitForTimeout(300); await p.fill('#muT', 'De novo'); await p.click('#muOk'); await p.waitForTimeout(700);
  ok(/já ganhou/i.test(await txt(p, '#toast')), '2º post do dia diz que o +10 já entrou');
  const meu = await p.$eval('[data-post]:not([data-post="p0"]):not([data-post="p1"])', e => e.dataset.post);
  await p.click(`[data-post="${meu}"] [data-pmenu]`); await p.waitForTimeout(300); await p.click('[data-op="apagar"]'); await p.waitForTimeout(300);
  ok(/Apagar esse post/i.test(await txt(p, '#m')) && /Manter/i.test(await txt(p, '#q-s')), 'Apagar post pergunta, "Manter" em destaque'); await p.click('#q-s'); await p.waitForTimeout(300);
  ok(!!(await p.$(`[data-post="${meu}"]`)), 'Manter não apaga');
  await shot(p, 'mural');
  p.__off = true; await ctx.setOffline(true); await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(900); await p.click('#muralHome [data-go="mural"]'); await p.waitForTimeout(1200);
  ok(/mural de/i.test(await txt(p)) && !!(await p.$('[data-post="p0"]')), 'sem sinal mostra o último mural visto');
  await shot(p, 'mural-off');
  await ctx.setOffline(false); p.__off = false; await ctx.close(); }

// 4) Pontos: nomes de mural/livro, negativo com "−"; Como ganhar com Mural e Leituras
{ const { ctx, p } = await abre({ antes: p => p.addInitScript(() => { const k = 'demo:state', s = JSON.parse(localStorage.getItem(k) || 'null'); if (s && !s._pts) { s._pts = 1; s.pontos = [{ motivo: 'livro_anulado', pontos: -200, created_at: new Date().toISOString() }, { motivo: 'livro', pontos: 200, created_at: new Date().toISOString() }, { motivo: 'mural', pontos: 10, created_at: new Date().toISOString() }]; localStorage.setItem(k, JSON.stringify(s)); } }) });
  await p.evaluate(() => { location.hash = 'pontos'; }); await p.reload(); await p.waitForTimeout(1500);
  const tx = await txt(p); await shot(p, 'pontos');
  ok(!/livro_anulado|\+-/.test(tx) && /Livro anulado pelo Igor/i.test(tx) && /−200/.test(tx), 'Histórico: "Livro anulado pelo Igor −200"');
  ok(/Post no mural/i.test(tx), 'Histórico: "Post no mural"');
  await p.evaluate(() => document.querySelector('details.ganhar').open = true);
  ok(/Livro lido \(5 dias/i.test(await txt(p, 'details.ganhar')) && /Post no mural do time/i.test(await txt(p, 'details.ganhar')), 'Como ganhar pontos com Mural e Leituras');
  await ctx.close(); }

// 5) Treino vencido: aba Treino diz "venceu"; Início sem "venceu" de boleto
{ const { ctx, p } = await abre({ antes: p => p.clock.install({ time: new Date('2026-12-26T10:00:00-03:00') }) });
  await p.clock.setSystemTime(new Date('2027-01-02T10:00:00-03:00')); await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(900);
  const pill = await txt(p, '.topbar'); ok(/venceu/i.test(pill) && !/até 28/.test(pill), `aba Treino com treino vencido: "${pill.slice(0, 60)}"`);
  await casa(p); const h = await txt(p); ok(/treino novo tá chegando/i.test(h), 'Início: "Seu treino novo tá chegando"');
  await shot(p, 'vencido');
  await ctx.close(); }

// 6) Voltar do celular com pop-up aberto no app recém-aberto: fecha o pop-up, não sai do app
{ const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: W, height: 780 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message));
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(1200);
  // abre "do zero" (como o PWA): página nova direto no Início
  const p2 = await ctx.newPage(); await p2.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p2.on('pageerror', e => errs.push('JS ' + e.message)); await p.close();
  await p2.goto('http://app.local/?demo#home'); await p2.waitForTimeout(1500);
  console.log('history.length no app recém-aberto:', await p2.evaluate(() => history.length));
  await p2.evaluate(() => { document.querySelector('#placar').open = true; }); await p2.waitForSelector('#duplaRecado', { timeout: 6000 }).catch(() => {});
  await p2.click('#duplaRecado'); await p2.waitForTimeout(500); await p2.fill('#rcTxt', 'Bora Marcela, hoje é perna!'); await p2.waitForTimeout(300);
  await p2.goBack(); await p2.waitForTimeout(700);
  ok(p2.url().startsWith('http://app.local') && !(await p2.$('#m')), 'voltar com o recado aberto no Início fecha o pop-up e continua no app');
  await p2.click('#duplaRecado'); await p2.waitForTimeout(800);
  ok(await p2.inputValue('#rcTxt') === 'Bora Marcela, hoje é perna!', 'o recado digitado volta (rascunho)');
  await ctx.close(); }

console.log('erros:', errs); await b.close(); if (errs.length) process.exit(1);
