// Planilha de corrida montada à mão pelo Igor (cfg.fixo, 01/12/2026): sobe aprovada direto pro perfil,
// aparece num celular sem planilha guardada, com as datas, km, ritmos e FC exatamente como ele escreveu.
// Uso: CFG=/caminho/cfg.json OUT=/tmp/shots node tests/corrida-planilha-igor.mjs
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp';
if (!process.env.CFG) { console.log('pulado: precisa do arquivo CFG com a planilha do Igor'); process.exit(0); }
const CFG = JSON.parse(fs.readFileSync(process.env.CFG, 'utf8'));
const errs = []; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FALHOU ') + m); if (!c) errs.push(m); };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });
for (const vw of [375, 360]) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: vw, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-01T08:00:00-03:00') });
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname.replace(/\?.*$/, ''); return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push(vw + ' pageerror ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await p.addInitScript(cfg => { try { localStorage.setItem('demo:corridaPed', JSON.stringify([{ id: 'pcIgor', aluna_id: 'x', cfg, resumo: '21 km · 14 semanas · 4x/semana', status: 'aprovado', decidido_em: '2026-12-01T08:00:00Z' }])); } catch {} }, CFG);
  await p.goto('http://app.local/?demo'); await p.clock.runFor(400); if (!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.clock.runFor(300); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.clock.runFor(1200);
  await p.click('[data-go="lib"]'); await p.clock.runFor(600); await p.click('.grid2 [data-go="corrida"]'); await p.clock.runFor(1500);
  const tx = (await p.innerText('.view')).replace(/\s+/g, ' ');
  ok(/Semana 1 de 14/i.test(tx), `${vw} abre na semana 1 de 14 sem planilha no celular`);
  ok((await p.$$eval('.pl-semana .pl-dia:not(.off)', x => x.length)) === 4, `${vw} 4 corridas na semana`);
  ok(/5 km leves \(30 a 40 min\)/.test(tx) && /6x \(1 min forte \/ 1 min trote\)/.test(tx) && /12 km progressivo/.test(tx), `${vw} textos do Igor na semana`);
  ok(/6:20–6:50/.test(tx) && /5:35–5:40/.test(tx) && /163–171/.test(tx), `${vw} ritmos e FC do Igor na tabela`);
  ok(/507 km/.test(tx) && /Longão máximo:? ?20 km/.test(tx), `${vw} total 507 km e longão máximo 20 km`);
  ok(/Prova: 7 de mar/i.test(tx), `${vw} data da prova`);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${vw} sem estouro de largura`);
  await p.screenshot({ path: `${D}/corrida-igor-${vw}.png`, fullPage: true });
  // treino guiado de hoje (terça 01/12)
  await p.click('.pl-dia.on [data-cs]'); await p.clock.runFor(900);
  const tg = (await p.innerText('.view')).replace(/\s+/g, ' ');
  ok(/Rodagem leve/i.test(tg) && /33 min/i.test(tg), `${vw} treino guiado de hoje com o ritmo leve (${tg.slice(0, 120)})`);
  await p.screenshot({ path: `${D}/corrida-igor-treino-${vw}.png` });
  await ctx.close();
}
await b.close();
console.log(errs.length ? `\n${errs.length} FALHA(S)\n` + errs.join('\n') : '\nTudo certo.'); process.exit(errs.length ? 1 : 0);
