// 07/12: perfil da aluna no painel (igual ao Mfit). Toque no nome (Atualizações e lista de alunas) abre o perfil com abas.
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const erros = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHOU ') + m); if (!c) erros.push(m); };
for (const [nome, vw, vh] of [['cel', 375, 812], ['pc', 1440, 900]]) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: vh }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.on('pageerror', e => erros.push('PAGEERR ' + e.message)); const w = (ms = 500) => p.waitForTimeout(ms);
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + decodeURIComponent(f.split('?')[0]) }).catch(() => r.abort()); } if (/cdnjs|jsdelivr/.test(u.hostname)) return r.continue(); return r.abort(); });
  await p.goto('http://app.local/?demo'); await w(); await p.click('text=ENTRAR'); await p.fill('#em', 'igor@demo.com'); await p.press('#pw', 'Enter'); await w(1600);
  if (nome === 'cel') { await p.click('#a-upd'); await w(700); ok(await p.locator('.nome-link').count() > 0, 'Atualizações: nome é tocável'); await p.click('.nome-link >> nth=0'); }
  else { await p.click('[data-desk="alunas"] >> nth=0'); await w(800); await p.click('#lista [data-aluna] >> nth=0'); }
  await w(1300);
  ok(await p.locator('#pa .pa-cab h2').count() === 1, nome + ': perfil abriu com o nome');
  ok(await p.locator('#pa .rot-criar').count() === 1, nome + ': aba Treinos mostra as rotinas');
  await p.screenshot({ path: `${D}/perfil-${nome}.png`, fullPage: true });
  await p.click('[data-paaba="historico"]'); await w(900); ok(/exercícios|presencial|ainda não fez/.test(await p.textContent('#paConteudo')), nome + ': aba Histórico');
  await p.screenshot({ path: `${D}/perfil-${nome}-hist.png`, fullPage: true });
  await p.click('[data-paaba="ficha"]'); await w(900); ok(/Objetivo/.test(await p.textContent('#paConteudo')), nome + ': aba Ficha');
  await p.screenshot({ path: `${D}/perfil-${nome}-ficha.png`, fullPage: true });
  await p.click('[data-paaba="treinos"]'); await w(900); await p.click((await p.$('#pa [data-rslot]')) ? '#pa [data-rslot] >> nth=0' : '#pa .rot-criar'); await w(600); if (!(await p.$('#pdfAl')) && await p.$('#m button')) await p.click('#m button >> nth=0'); await w(1200); ok(!!(await p.$('#pdfAl')), nome + ': editar rotina pelo perfil abre o editor');
  await ctx.close();
}
console.log('erros:', JSON.stringify(erros)); await b.close(); process.exit(erros.length ? 1 : 0);
