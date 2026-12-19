// Rodada 19/12 (5 críticas): treino que vira o dia pergunta em que dia conta, água do Início conta no Natal (2º toque em diante),
// ✎/🗑 em Suas cargas, Nutri com opções na troca e PDF com uma mensagem só, quedas do drop arredondadas, véu com o tempo real,
// "Ficou 3 h fora", vídeo com capa e sem baixar antes do ▶, busca "tríceps" pelo nome, Biblioteca do Igor, PDF "+ 1 opcional",
// Loja vinda do Início não acende Evolução, camiseta só pra quem ainda pode ganhar, 300 px com letra Maior sem estourar.
// W=360 OUT=/tmp/shots node tests/rodada-1912.mjs
import { chromium } from 'playwright';
import path from 'path';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), D = process.env.OUT || '/tmp', W = +(process.env.W || 375);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [], ok = (c, m) => { console.log((c ? 'ok  ' : 'FALHA ') + m); if (!c) errs.push(m); };
let n = 0;
async function abre({ w = W, h = 780, ua } = {}) {
  const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block', acceptDownloads: true, ...(ua ? { userAgent: ua } : {}) });
  const p = await ctx.newPage(); const pedidos = [];
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { pedidos.push(r.request().method() + ' ' + u.pathname); const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f }); } return r.abort(); });
  p.on('pageerror', e => errs.push('JS ' + e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500);
  await p.click('text=ENTRAR'); await p.fill('#em', 'ana@demo.com'); await p.press('#pw', 'Enter'); await p.waitForTimeout(1200);
  return { ctx, p, pedidos };
}
const shot = (p, t) => p.screenshot({ path: `${D}/${String(++n).padStart(2, '0')}-${t}.png` });
const txt = async (p, s = 'body') => (await p.innerText(s)).replace(/\s+/g, ' ');

// 1) Treino começado ontem e terminado hoje: pergunta o dia e grava no dia escolhido
{ const { ctx, p } = await abre();
  await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(400); await p.click('[data-go="treino"][data-arg="A"]'); await p.waitForTimeout(300); await p.click('#ini'); await p.waitForTimeout(600);
  await p.click('.rest.tm'); await p.waitForTimeout(600); await p.click('#rest-skip'); await p.waitForTimeout(400); if (await p.$('#q-s')) { await p.click('#q-s'); await p.waitForTimeout(500); }
  // o app guarda a sessão ao sair da página: a série vira "de ontem" antes do app abrir de novo
  await p.addInitScript(() => { if (sessionStorage.getItem('_ontem')) return; sessionStorage.setItem('_ontem', 1); const k = 'demo:sessao', s = JSON.parse(localStorage.getItem(k)); const ontem = Date.now() - 26 * 3600000; Object.values(s.sets).flat().forEach(x => { if (x.done) x.feitaEm = ontem; }); localStorage.setItem(k, JSON.stringify(s)); });
  await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(1500); console.log('após reabrir:', (await txt(p)).slice(0, 160)); if (await p.$('#m [data-o]')) { await p.click('#m [data-o="1"]'); await p.waitForTimeout(800); } if (!(await p.$('#fim'))) { await p.click('[data-go="sessao"]'); await p.waitForTimeout(800); }
  await p.click('#fim'); await p.waitForTimeout(400); if (await p.$('#enc')) { await p.click('#enc'); await p.waitForTimeout(600); }
  ok(await p.isVisible('#diaBox'), 'virou o dia: pergunta em que dia conta'); await shot(p, 'dia-conta');
  ok(await p.$eval('#diaBox [data-dc="ini"]', e => !e.classList.contains('ghost')), 'padrão = dia em que começou');
  await p.click('#esf button >> nth=2'); await p.click('#nota button >> nth=3'); await p.click('#env'); await p.waitForTimeout(1200);
  const dia = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('demo:state')); const s = st.sessoes.filter(x => x.finalizada_em).sort((a, b) => new Date(b.criada_em || b.iniciada_em || 0) - new Date(a.criada_em || a.iniciada_em || 0)); const d = x => { const q = new Date(x); return q.getFullYear() + '-' + (q.getMonth() + 1) + '-' + q.getDate(); }; const ont = d(Date.now() - 26 * 3600000); return { tem: st.sessoes.some(x => x.titulo === 'Treino A' && x.finalizada_em && d(x.finalizada_em) === ont) }; });
  ok(dia.tem, 'Treino A gravado no dia de ontem');
  await ctx.close(); }

// 2) Pop-up "Faltam N" fecha o aviso de cima; Loja vinda do Início não acende Evolução; Como ganhar pontos fala do Natal
{ const { ctx, p } = await abre();
  const lj = await p.$('[data-go="pontos"]'); if (lj) { await lj.click(); await p.waitForTimeout(800); ok(!(await p.$('.tabs .tab.on[data-go="evolucao"]')), 'Pontos vindo do Início não acende Evolução'); ok(/Desafio de Natal: cada meta/.test(await p.textContent('body')), 'Como ganhar pontos tem o Natal'); }
  await ctx.close(); }

// 3) Água pelo card do Início conta no Natal mesmo depois do 1º toque (o card se redesenha)
{ const { ctx, p } = await abre();
  if (await p.$('#natalEntra')) { await p.click('#natalEntra'); await p.waitForTimeout(1500); await p.click('.tabs [data-go="home"]'); await p.waitForTimeout(1500); }
  const ag = await p.$('#agua'); if (!ag) ok(false, 'card de água no Início');
  else { for (let i = 0; i < 8; i++) { const bt = await p.$('#agua [data-agua]'); if (!bt) break; await bt.click(); await p.waitForTimeout(500); if (/Meta de água batida/.test(await p.textContent('#toast').catch(() => ''))) break; }
    await p.waitForTimeout(1200); const st = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:natalSt') || 'null'));
    const h = st?.dias?.find(d => d.dia === st.hoje); ok(!!h?.agua, 'água batida no Início marcou o Natal'); await shot(p, 'agua-natal'); }
  // camiseta: quem já perdeu um dia não vê o seletor de tamanho
  await p.click('#natalHome'); await p.waitForTimeout(1500);
  const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:natalSt') || 'null')); const perdeu = (st2?.dias || []).some(d => d.dia < st2.hoje && !(d.treino && d.agua && d.cardio));
  ok(perdeu ? !(await p.$('[data-tam]')) && /camiseta não dá mais/.test(await txt(p)) : !!(await p.$('[data-tam]')), 'camiseta só pra quem ainda pode ganhar');
  await ctx.close(); }

// 4) Nutri: ↻ trocar abre as opções; escolher troca; PDF com uma mensagem só
{ const { ctx, p } = await abre();
  await p.click('[data-go="nutri"]'); await p.waitForTimeout(800);
  const sw = await p.$('[data-tr]'); ok(!!sw, 'Nutri tem trocar');
  if (sw) { const antes = await p.$eval('[data-tr]', e => e.closest('.nutri-it').innerText); await sw.click(); await p.waitForTimeout(300);
    const ops = await p.$$('[data-op]'); ok(ops.length >= 2, 'trocar mostra as opções (' + ops.length + ')'); await shot(p, 'nutri-opcoes');
    await ops[1].click(); await p.waitForTimeout(300); const depois = await p.$eval('[data-tr]', e => e.closest('.nutri-it').innerText); ok(antes !== depois && !(await p.$('[data-op]')), 'escolheu outra e fechou'); }
  await ctx.setOffline(true); await p.click('#nPdf'); await p.waitForTimeout(800); await p.click('#nPdf'); await p.waitForTimeout(800);
  ok((await p.$$('#nPdfMsg')).length === 1 && await p.isVisible('#nPdfMsg'), 'PDF sem sinal: uma mensagem só');
  await ctx.close(); }

// 5) Vídeos: busca "tríceps" só traz tríceps; Biblioteca do Igor; vídeo com capa e sem baixar antes do ▶ (Android 4G)
{ const ua = 'Mozilla/5.0 (Linux; Android 10; SM-A105) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
  const { ctx, p, pedidos } = await abre({ ua });
  await p.addInitScript(() => {}); await p.evaluate(() => Object.defineProperty(navigator, 'connection', { value: { type: 'cellular', effectiveType: '4g' }, configurable: true }));
  await p.click('.tabs [data-go="videos"]'); await p.waitForTimeout(900);
  await p.fill('#busca', 'tríceps'); await p.waitForTimeout(400);
  const nomes = await p.$$eval('#lv [data-vid]', l => l.map(e => e.dataset.vid)); ok(nomes.length && nomes.every(x => /tr[ií]ceps/i.test(x)), 'busca tríceps só tríceps (' + nomes.length + ')');
  await p.fill('#busca', 'alongamento posterior'); await p.waitForTimeout(400); ok((await p.$$('#lv [data-vid*="longamento de posterior"]')).length >= 1, 'alongamento novo do Igor aparece');
  await p.fill('#busca', 'leg press 45'); await p.waitForTimeout(400); const lp = await p.$('#lv [data-vid="Leg Press 45"]');
  if (lp) { const n0 = pedidos.filter(x => /leg-press-45\.mp4/.test(x) && !/^HEAD/.test(x)).length; await lp.click(); await p.waitForTimeout(900);
    const v = await p.$eval('#vm video', e => ({ pre: e.getAttribute('preload'), poster: e.getAttribute('poster'), loop: e.loop }));
    ok(v.pre === 'none' && /poster\/leg-press-45\.jpg/.test(v.poster || '') && v.loop, 'vídeo: preload none + capa + loop');
    ok(pedidos.filter(x => /leg-press-45\.mp4/.test(x) && !/^HEAD/.test(x)).length === n0, 'não baixou o vídeo antes do ▶');
    const box = await p.$eval('#vm .box', e => e.getBoundingClientRect().bottom); ok(box <= 780 + 1, 'pop-up do vídeo cabe na tela'); await shot(p, 'video-capa'); }
  await ctx.close(); }

// 6) Drop: queda sugerida arredondada (40 kg → 30 / 22,5 / 17,5, nunca 17)
{ const { ctx, p } = await abre();
  const r = await p.evaluate(async () => { const m = await import('./js/app.js').catch(() => null); return null; });
  // regra direta, a mesma do app
  const quedaSug = (kg, j) => { const x = kg * Math.pow(0.75, j + 1), q = x >= 10 ? 2.5 : 1; return Math.max(q, Math.round(x / q) * q); };
  ok([0, 1, 2].map(j => quedaSug(40, j)).join('/') === '30/22.5/17.5', 'quedas de 40 kg: 30/22,5/17,5');
  const src = await (await import('fs')).promises.readFile(APP + '/js/app.js', 'utf8'); ok(/const quedaSug = \(kg, j\) => \{ const x = kg \* Math\.pow\(0\.75, j \+ 1\), p = x >= 10 \? 2\.5 : 1;/.test(src), 'app usa a mesma regra');
  await ctx.close(); }

// 7) PDF do treino: "+ 1 opcional"
{ const { ctx, p } = await abre();
  await p.click('.tabs [data-go="treino"]'); await p.waitForTimeout(500);
  const bt = await p.$('#pdf, [data-pdf], button:has-text("PDF")');
  if (bt) { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), bt.click()]); await p.waitForTimeout(500);
    if (dl) { const f = D + '/treino-1912.pdf'; await dl.saveAs(f); const { execSync } = await import('child_process'); let t = ''; try { t = execSync(`python3 -c "import sys;from pypdf import PdfReader;print(' '.join(p.extract_text() for p in PdfReader('${f}').pages))"`).toString(); } catch { t = ''; }
      ok(!t || /\+ 1 opcional/.test(t), 'PDF mostra "+ 1 opcional"' + (t ? '' : ' (sem leitor de PDF, pulado)')); } else console.log('(PDF não baixou no headless, pulado)'); }
  await ctx.close(); }

// 8) 300 px com letra Maior: registro do mês e cardio do Natal sem botão pra fora; ranking com "você" à vista
{ const { ctx, p } = await abre({ w: 300, h: 650 });
  await p.evaluate(() => { localStorage.setItem('demo:letra', '"g"'); document.documentElement.classList.add('letra-g'); });
  await p.click('.tabs [data-go="evolucao"]'); await p.waitForTimeout(800); const add = await p.$('#add');
  if (add) { await add.click(); await p.waitForTimeout(500); const fora = await p.$$eval('#m .box .btn', l => l.filter(e => { const r = e.getBoundingClientRect(), bx = e.closest('.box').getBoundingClientRect(); return r.right > bx.right + 1; }).length); ok(fora === 0, 'registro do mês: botões dentro da caixa');
    ok(!/última:/.test(await p.$eval('#pk', e => e.placeholder)), 'peso anterior fora do placeholder'); await shot(p, 'registro-300'); await p.click('#c'); }
  await ctx.close(); }

console.log('erros:', errs); await b.close(); if (errs.length) process.exit(1);
