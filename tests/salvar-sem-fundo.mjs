// Igor 30/11 (reclamou várias vezes): salvar a arte SEM FUNDO na galeria.
// App Android (Capacitor): grava PNG transparente em Pictures/Igor Sousa Team. Navegador Android: baixa o PNG.
// Rodar com a pré-carga: NODE_OPTIONS=--import=./tests/_abre-detalhes.mjs OUT=/tmp/shots node tests/salvar-sem-fundo.mjs
import { chromium } from 'playwright';
import path from 'path'; const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
const UA = 'Mozilla/5.0 (Linux; Android 15; SM-S731B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
for (const modo of ['app', 'navegador']) {
  const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 375, height: 812 }, serviceWorkers: 'block', userAgent: UA, acceptDownloads: true }); const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(modo + ': ' + e.message));
  if (modo === 'app') await p.addInitScript(() => {
    // Só o Filesystem/Share do app nativo, sem ligar o resto (o app "nativo" de verdade é testado na loja)
    window.__gravou = [];
    Object.defineProperty(window, 'Capacitor', { configurable: true, get() { return window.__cap; }, set() {} });
    window.__cap = { isNativePlatform: () => !!window.__ligado, getPlatform: () => 'android', Plugins: { Filesystem: { writeFile: async o => { window.__gravou.push(o); return { uri: 'file:///storage/emulated/0/' + o.path }; } }, Share: { share: async () => ({}) } } };
  });
  const w = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('http://app.local/?demo'); await w(800);
  await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(1800);
  await p.evaluate(() => { history.pushState({ name: 'treino' }, '', '#treino'); dispatchEvent(new PopStateEvent('popstate', { state: { name: 'treino' } })); }); await w(900);
  await p.click('[data-go="treino"][data-arg="A"]'); await w(500); await p.click('#ini'); await w(900);
  await terminarTudo(p); await w(800); await p.click('#esf button >> nth=2'); await p.click('#nota button >> nth=4'); await p.click('#env'); await w(1500);
  await p.click('#shareFoto'); await w(1500);
  ok(!!(await p.$('#fsSalva')), `${modo}: botão "Salvar sem fundo na galeria" na tela do story`);
  if (modo === 'app') {
    await p.evaluate(() => { window.__ligado = true; });
    await p.click('#fsSalva'); await w(1200);
    const g = await p.evaluate(() => window.__gravou[0] && { path: window.__gravou[0].path, dir: window.__gravou[0].directory, b64: window.__gravou[0].data.slice(0, 40), alfa: null });
    ok(g && g.dir === 'EXTERNAL_STORAGE' && /^Pictures\/Igor Sousa Team\/.+\.png$/.test(g.path), `app: gravou em ${g?.path}`);
    const alfa = await p.evaluate(async () => { const d = window.__gravou[0].data, im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(2, 2, 1, 1).data[3]; });
    ok(alfa === 0, `app: PNG continua sem fundo (canto transparente, alfa ${alfa})`);
    ok(/galeria/i.test(await p.innerText('body')), 'app: avisa que salvou na galeria');
    await p.screenshot({ path: `${D}/salvar-sem-fundo-app.png` });
  } else {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('#fsSalva')]);
    ok(!!dl && /\.png$/.test(dl.suggestedFilename()), `navegador: baixou ${dl?.suggestedFilename()}`);
  }
  await ctx.close();
}
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); await b.close(); process.exit(errs.length ? 1 : 0);
