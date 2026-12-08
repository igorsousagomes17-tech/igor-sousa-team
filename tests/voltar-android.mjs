// 07/12: botão voltar do Android no app da loja. Simula o Capacitor (Android) e aperta o voltar.
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: 375, height: 667 }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { window.__min = 0; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: { addListener: (ev, fn) => { if (ev === 'backButton') window.__voltar = fn; return { remove() {} }; }, minimizeApp: () => { window.__min++; } } } }; });
const p = await ctx.newPage(); p.on('pageerror', e => erros.push('PAGEERR ' + e.message));
await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } return r.abort(); });
const w = (ms = 500) => p.waitForTimeout(ms);
const voltar = async () => { await p.evaluate(() => window.__voltar({ canGoBack: history.length > 1 })); await w(700); };
const rota = () => p.evaluate(() => location.hash);
await p.goto('http://app.local/?demo'); await w(); await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await w(1300);
ok(await p.evaluate(() => typeof window.__voltar === 'function'), 'app escuta o voltar do Android');
await p.click('.tabs [data-go="treino"]'); await w(); await p.click('[data-go="treino"][data-arg="A"]'); await w();
const antes = await rota(); await voltar(); ok((await rota()) !== antes, 'voltar sai do treino A (' + antes + ' → ' + (await rota()) + ')');
await voltar(); ok(/home/.test(await rota()), 'voltar chega no Início');
await voltar(); ok(await p.evaluate(() => window.__min) >= 1 && /home/.test(await rota()), 'no Início, voltar minimiza o app (não fecha nem some)');
await p.click('.tabs [data-go="treino"]'); await w(); await p.click('[data-go="treino"][data-arg="A"]'); await w(); await p.click('#ini'); await w(800);
if (await p.locator('#m [data-o]').count()) { await voltar(); ok(!(await p.locator('#m [data-o]').count()), 'voltar fecha o pop-up primeiro'); }
console.log('erros:', JSON.stringify(erros)); await b.close(); process.exit(erros.length ? 1 : 0);
