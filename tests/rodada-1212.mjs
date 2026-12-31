// Rodada 12/12/2026 (5 críticas): Desafio de Natal sem sinal vai pra fila (com dia e código) e sobe uma vez só,
// card do Natal com treino pausado e sem sinal, "🎄 N no desafio", Treinar/Água/presencial na tela do desafio, tarefa surpresa pergunta,
// recado em vídeo à vista mesmo com resposta nova (e sem sinal não tenta baixar), pop-up do presencial que rola em tela baixa,
// Nutri com "✓ Comi" e sem abreviação, Meus pontos volta de onde veio, voltar não reabre o card, Meus treinos "Ver mais",
// "Puxar do relógio" no navegador oferece colocar à mão, 288 px com letra Maior sem botão pra fora no desafio.
//   W=360 OUT=/tmp/shots NODE_OPTIONS=--import=./tests/_abre-detalhes.mjs node tests/rodada-1212.mjs
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const W = +(process.env.W || 375);
const b = await chromium.launch(process.env.PW_PATH ? { executablePath: process.env.PW_PATH } : {});
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
// demo com recado em vídeo sobre o Natal e uma tarefa surpresa hoje
const mock = fs.readFileSync(APP + '/js/db-mock.js', 'utf8')
  .replace("recadoAtual() { return { texto: '\"Essa semana é de carga. Anota tudo!\"', midia_url: null }; }", "recadoAtual() { return { texto: 'Vídeo do Desafio de Natal', midia_url: 'videos/recado-natal.mp4' }; }")
  .replace("missao_hoje: LS.get('natalMissaoDemo', null),", "missao_hoje: { texto: 'Manda uma foto do seu tênis no story', pontos: 1 },").replace('agua: i < 3,', 'agua: i < 2,');
async function nova({ width = W, height = 740, letra = '', semVideo = false } = {}) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width, height }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
  if (letra) await ctx.addInitScript(l => { try { localStorage.setItem('isteam:letra', l); } catch {} }, letra);
  const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'app.local') return r.abort();
    const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (f === '/js/db-mock.js') return r.fulfill({ body: semVideo ? fs.readFileSync(APP + '/js/db-mock.js', 'utf8') : mock, contentType: 'text/javascript' });
    return r.fulfill({ path: APP + f }).catch(() => r.abort()); });
  p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); p.on('dialog', d => { erros.push('DIALOG ' + d.message()); d.dismiss(); });
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(1800);
  return { ctx, p, w: (ms = 400) => p.waitForTimeout(ms) };
}
const corpo = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));

{ // 1. Desafio de Natal: entra, sem sinal o cardio vai pra fila com dia e código, volta o sinal e sobe 1 vez
  const { ctx, p, w } = await nova();
  ok(await p.locator('#recVid').count() === 1, 'recado em vídeo aparece no Início (não some atrás de "O Igor te respondeu")');
  const home = await corpo(p); ok(/Faltam 13 dias pro Natal/.test(home), 'card de entrada conta os dias que faltam de verdade (13, não 15)');
  await p.click('#natalEntra'); await w(1200);
  let t = await corpo(p);
  ok(/🎄 7 no desafio/i.test(t) && !/7 PTS/i.test(t), 'pontos do desafio com o nome do desafio (não parece o saldo da Loja)');
  ok(/HIIT do fim do treino/.test(t) && /10 min ou mais/.test(t), 'textos dizem que o HIIT do treino e o Express contam');
  ok(await p.locator('#natalVid').count() === 1, 'tela do desafio tem o vídeo do Igor explicando');
  ok(await p.locator('#natalPres').count() === 1, 'atalho "Treinei com o Igor" na meta do treino');
  // tarefa surpresa pergunta antes
  await p.click('#natalMissao'); await w(400);
  ok(/Fez a tarefa surpresa/.test(await p.textContent('#m')), '"Fiz!" pergunta antes de contar');
  await p.click('#q-n'); await w(300);
  // sem sinal
  await ctx.setOffline(true); await w(200);
  await p.click('#natalCardio'); await w(); await p.click('[data-min="20"]'); await p.click('#s'); await w(900);
  const fila = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:fila') || '[]').filter(x => x.tipo === 'natal'));
  ok(fila.length === 1 && fila[0].min === 20 && /^\d{4}-\d\d-\d\d$/.test(fila[0].dia) && fila[0].ref, 'sem sinal: cardio guardado na fila com o dia e um código');
  t = await corpo(p); ok(/Sem sinal: o que você marcou fica guardado/.test(t), 'tela avisa que ficou guardado');
  ok(/Feito! \+1 ponto/.test(t) || /Hoje: 20 min/.test(t) || await p.locator('.natal-item.ok').count() >= 2, 'tela já mostra o cardio feito');
  // Início sem sinal: card do desafio aparece com o guardado
  await p.click('[data-go="home"] >> nth=0'); await w(1200);
  ok(await p.locator('#natalHome[data-go="natal"]').count() === 1, 'sem sinal, o card do desafio aparece no Início (do guardado)');
  await p.screenshot({ path: D + '/1212-natal-offline.png' });
  await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online'))); await w(400);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await w(3500);
  const env = await p.evaluate(() => (window.__natalMarcados || []).filter(x => x.tipo === 'cardio'));
  const fila2 = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:fila') || '[]').filter(x => x.tipo === 'natal'));
  ok(env.length === 1 && env[0].min === 20 && env[0].dia && env[0].ref, 'sinal voltou: o cardio subiu 1 vez, com o dia e o código');
  ok(fila2.length === 0, 'fila do desafio esvaziou');
  await ctx.close();
}
{ // 2. Treino pausado não esconde o Natal; Treinar/Água; voltar não reabre o card
  const { ctx, p, w } = await nova();
  await p.click('#natalEntra'); await w(1200);
  await p.click('#natalAgua'); await w(900);
  const vis = await p.evaluate(() => { const a = document.querySelector('#agua'); if (!a) return false; const r = a.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  ok(vis, '"Água" do desafio leva até o card de água');
  await p.click('.tabs [data-go="treino"]'); await w(600);
  await p.click('#ini'); await w(800);
  if (await p.$('#q-s')) { await p.click('#q-s'); await w(500); }
  const t1 = await p.$('.set .rest:not(.tm)'); if (t1) { await t1.click(); await w(600); }
  if (await p.$('#rest-x')) { await p.click('#rest-x'); await w(300); }
  for (let i = 0; i < 3 && await p.evaluate(() => location.hash) !== '#home'; i++) { await p.goBack(); await w(700); }
  await w(1200); await p.screenshot({ path: D + '/1212-pausado.png' });
  ok(await p.locator('[data-go="sessao"]').count() >= 1, 'treino pausado no Início');
  ok(await p.locator('#natalHome[data-go="natal"]').count() === 1, 'com treino pausado o card do Natal continua no Início');
  await ctx.close();
}
{ // 3. Abriu o treino e saiu sem marcar nada: não vira "treino pausado"
  const { ctx, p, w } = await nova();
  await p.click('.tabs [data-go="treino"]'); await w(600); await p.click('#ini'); await w(800);
  if (await p.$('#q-s')) { await p.click('#q-n').catch(() => {}); await w(300); }
  await p.goBack(); await w(900);
  ok(!(await p.locator('#pausaPill').count()), 'abriu e saiu sem marcar nada: sem "treino pausado"');
  await ctx.close();
}
{ // 4. Recado em vídeo sem sinal não tenta baixar; ✕ Fechar grande
  const { ctx, p, w } = await nova();
  await ctx.setOffline(true);
  await p.locator('#recVid').scrollIntoViewIfNeeded(); await p.click('#recVid'); await w(500);
  ok(!(await p.locator('#vrv').count()) && /precisa de sinal/.test(await p.textContent('#m')), 'sem sinal: avisa que o vídeo precisa de sinal (não baixa nada)');
  const bx = await p.locator('#vrx').boundingBox(); ok(bx && bx.width >= 44 && bx.height >= 44, '"✕ Fechar" do vídeo com 44 px');
  await p.click('#vrx'); await w(300);
  await ctx.setOffline(false);
  await p.locator('#recVid').click(); await w(500);
  ok(await p.evaluate(() => document.querySelector('#vrv')?.getAttribute('preload') === 'metadata'), 'com sinal: vídeo não pré-baixa o arquivo inteiro (preload metadata)');
  await ctx.close();
  const tam = fs.statSync(APP + '/videos/recado-natal.mp4').size; ok(tam < 5e6, `vídeo do recado leve (${(tam / 1e6).toFixed(1)} MB)`);
}
{ // 5. Presencial em tela baixa: pop-up rola e o Registrar dá pra alcançar
  const { ctx, p, w } = await nova({ height: 600, letra: 'gg' });
  await p.click('.tabs [data-go="treino"]'); await w(600);
  await p.locator('#presencial').scrollIntoViewIfNeeded(); await p.click('#presencial'); await w(500);
  const m = await p.evaluate(() => { const o = document.querySelector('#m'); const st = getComputedStyle(o); return { ov: st.overflowY }; });
  ok(m.ov === 'auto', 'pop-up rola quando passa da tela');
  await p.locator('#pX').scrollIntoViewIfNeeded(); const r = await p.locator('#pX').boundingBox();
  ok(r && r.y + r.height <= 600 && r.y >= 0, 'Cancelar/Registrar alcançáveis em tela de 600 px com letra Maior');
  const h = await p.locator('#m h2').boundingBox(); await p.evaluate(() => document.querySelector('#m').scrollTop = 0); const h2 = await p.locator('#m h2').boundingBox();
  ok(h2 && h2.y >= 0, 'título do pop-up não fica acima da tela');
  await ctx.close();
}
{ // 6. Nutri: "✓ Comi" à vista, sem abreviação, PDF; Meus pontos volta pro Início; Meus treinos "Ver mais"
  const { ctx, p, w } = await nova();
  await p.locator('[data-go="nutri"]').first().click(); await w(700);
  let t = await corpo(p);
  ok(/✓ Comi/.test(t), 'refeição com "✓ Comi" escrito');
  ok(!/\d un\b/.test(t) && !/colh\./.test(t), 'sem "un" e "colh." abreviados');
  ok(/Baixar pra imprimir/i.test(t), 'botão de baixar o cardápio pra imprimir');
  ok(/calorias/i.test(t) && !/\bkcal\b/i.test(t), '"calorias" no lugar de "KCAL"');
  await p.locator('[data-ref="0"]').click(); await w(300); ok(/✓ Feito/.test(await p.textContent('[data-ref="0"]')), 'tocou: vira "✓ Feito"');
  const bx = await p.locator('[data-ref="0"]').boundingBox(); ok(bx.height >= 44, 'botão da refeição com 44 px');
  await p.click('#nVolta'); await w(900);
  await p.locator('[data-go="pontos"]').first().scrollIntoViewIfNeeded(); await p.locator('[data-go="pontos"]').first().click(); await w(900);
  await p.click('#ptsVolta'); await w(900);
  ok(await p.evaluate(() => location.hash) === '#home', 'Meus pontos aberto pelo Início volta pro Início');
  await p.click('.tabs [data-go="evolucao"]'); await w(1200);
  t = await corpo(p);
  const n0 = await p.locator('[data-dia]').count();
  if (await p.locator('#maisTreinos').count()) { await p.click('#maisTreinos'); await w(900); ok(await p.locator('[data-dia]').count() > n0, '"Ver mais treinos" mostra mais que os 8'); }
  else ok(n0 <= 8, 'Meus treinos sem "Ver mais" quando tem 8 ou menos');
  await ctx.close();
}
{ // 7. Voltar do celular não reabre o card de "Treino feito"
  const { ctx, p, w } = await nova();
  await p.evaluate(() => { history.pushState({ name: 'card', arg: JSON.stringify({ titulo: 'Treino B', min: 42, seg: 2520, ex: 9, total: 9, series: 20, completo: true, kcal: 270 }) }, '', '#card'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }); await w(900);
  await p.locator('.view [data-go="home"]').first().click(); await w(800);
  await p.click('.tabs [data-go="treino"]'); await w(600); await p.goBack(); await w(600); await p.goBack(); await w(800);
  ok(await p.evaluate(() => location.hash) !== '#card', 'voltar não reabre o card do treino feito');
  await ctx.close();
}
{ // 8. "Puxar do relógio" pelo navegador oferece colocar à mão; 288 px letra Maior sem botão pra fora
  const { ctx, p, w } = await nova({ width: 288, letra: 'gg' });
  await p.click('#natalEntra'); await w(1200);
  const fora = await p.evaluate(() => [...document.querySelectorAll('.natal-item .btn')].some(b => b.getBoundingClientRect().right > b.closest('.card').getBoundingClientRect().right + 1));
  ok(!fora, '288 px com letra Maior: botões do desafio dentro do card');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '288 px: sem rolagem pro lado');
  await p.screenshot({ path: D + '/1212-natal-288.png', fullPage: true });
  const tam = await p.locator('[data-tam="M"]').boundingBox(); ok(tam && tam.height >= 44 && tam.width >= 44, 'tamanho da camiseta com 44 px');
  await p.click('#natalCardio'); await w(400); await p.click('#cRlg'); await w(1200);
  const tt = await p.textContent('#m').catch(() => '');
  ok(/Colocar à mão|não achei|Puxar/i.test(tt), 'puxar do relógio responde (navegador: colocar à mão / lista)');
  await ctx.close();
}
console.log('erros:', erros); await b.close(); if (erros.length) process.exit(1);
