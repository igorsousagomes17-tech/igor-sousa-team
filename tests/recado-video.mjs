// Recado do Igor em vídeo (11/12/2026, Thalia não ouviu o vídeo do Desafio de Natal):
// abre dentro do app sem mudo, troca o som do iPhone pra "vídeo" enquanto toca e devolve pro modo do apito ao fechar.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const W = +(process.env.W || 375);
const b = await chromium.launch(process.env.PW_PATH ? { executablePath: process.env.PW_PATH } : {});
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: W, height: 740 }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
// finge o navigator.audioSession do iPhone (o Chromium não tem)
await ctx.addInitScript(() => { const s = { type: 'auto' }; Object.defineProperty(navigator, 'audioSession', { value: s, configurable: true }); });
const p = await ctx.newPage();
// demo com recado em vídeo (no mock o recado vem sem mídia)
const mock = fs.readFileSync(APP + '/js/db-mock.js', 'utf8').replace("recadoAtual() { return { texto: '\"Essa semana é de carga. Anota tudo!\"', midia_url: null }; }", "recadoAtual() { return { texto: 'Vídeo do desafio', midia_url: 'videos/recado-natal.mp4' }; }");
ok(/recado-natal\.mp4/.test(mock), 'demo preparado com recado em vídeo');
await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'app.local') return r.abort();
  const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
  if (f === '/js/db-mock.js') return r.fulfill({ body: mock, contentType: 'text/javascript' });
  return r.fulfill({ path: APP + f }).catch(() => r.abort()); });
p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); p.on('dialog', d => { erros.push('DIALOG ' + d.message()); d.dismiss(); });
const w = (ms = 400) => p.waitForTimeout(ms);
await p.goto('http://app.local/?demo'); await w(500); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
ok(await p.evaluate(() => navigator.audioSession.type) === 'transient', 'depois do 1º toque o som do app fica no modo do apito');
const card = p.locator('#recVid');
ok(await card.count() === 1, 'Início mostra o recado em vídeo');
if (await card.count()) {
  await card.scrollIntoViewIfNeeded(); await card.click(); await w(800);
  const v = await p.evaluate(() => { const x = document.querySelector('#vrv'); return x && { muted: x.muted, vol: x.volume, controls: x.controls, inline: x.playsInline, src: x.getAttribute('src'), tipo: navigator.audioSession.type, dica: document.querySelector('#vrd')?.textContent }; });
  ok(v && !v.muted && v.vol === 1 && v.controls && v.inline, 'vídeo abre dentro do app, com som, controle e sem tela cheia forçada');
  ok(v && v.tipo === 'playback', 'com o vídeo aberto o iPhone toca o som mesmo no silencioso (playback)');
  ok(v && /volume/.test(v.dica || ''), 'dica de volume embaixo do vídeo');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sem rolagem pro lado com o vídeo aberto');
  await p.screenshot({ path: D + '/recado-video-' + W + '.png' });
  await p.click('#vrx'); await w(400);
  ok(await p.evaluate(() => !document.querySelector('#vrv') && navigator.audioSession.type === 'transient'), 'fechou: vídeo some e o som volta pro modo do apito');
  // voltar do celular / fechar por fora: o pause devolve o modo
  await card.click(); await w(500); await p.evaluate(() => { document.querySelector('#overlay').innerHTML = ''; }); await w(400);
  ok(await p.evaluate(() => navigator.audioSession.type) === 'transient', 'fechado por fora (voltar do celular) também devolve o modo do apito');
  // vídeo que não carrega: mostra o link pra abrir fora
  await p.evaluate(() => { const x = document.querySelector('#recVid'); x.dataset.v = 'videos/nao-existe.mp4'; }); await card.click(); await w(1200);
  ok(/Abrir o vídeo/.test(await p.textContent('#overlay')), 'vídeo que não toca oferece "Abrir o vídeo"');
  await p.click('#vrx');
}
// apito depois do vídeo continua no modo de aviso
await p.evaluate(async () => { navigator.audioSession.type = 'playback'; (await import('/js/ui.js')).beep('tic'); });
ok(await p.evaluate(() => navigator.audioSession.type) === 'transient', 'apito volta o som pro modo de aviso');
console.log(erros.length ? '\n' + erros.length + ' FALHA(S)\n' + erros.join('\n') : '\nTUDO OK'); await b.close(); process.exit(erros.length ? 1 : 0);
