// 21/12: Leituras (+200 por livro, mín. 5 dias) e Mural do time (post, 👏, comentário, +10/dia, moderação do Igor)
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const errs=[]; const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==','base64');
async function abrir(email, init) { const ctx=await b.newContext({locale:'pt-BR',viewport:{width:360,height:780},serviceWorkers:'block'}); const p=await ctx.newPage();
  await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
  p.on('pageerror',e=>errs.push(e.message)); if (init) await p.addInitScript(init);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500); await p.click('text=ENTRAR'); await p.fill('#em',email); await p.press('#pw','Enter'); await p.waitForTimeout(2200); return { ctx, p }; }
// LEITURAS
{ const { ctx, p } = await abrir('ana@demo.com', () => localStorage.setItem('demo:livroIniDemo', JSON.stringify(new Date(Date.now()-12*86400e3).toISOString().slice(0,10))));
  await p.click('[data-go="evolucao"] >> nth=0'); await p.waitForTimeout(900);
  ok(!!(await p.$('[data-go="leituras"]')), 'Evolução tem o card Leituras');
  await p.click('[data-go="leituras"]'); await p.waitForTimeout(700);
  await p.click('#livNovo'); await p.fill('#livT','Hábitos Atômicos'); await p.fill('#livA','James Clear');
  await p.click('#livOk'); await p.waitForTimeout(300); ok(/falta a foto/i.test(await p.innerText('#m')), 'sem foto o Registrar diz que falta a foto (26/12: antes ficava apagado sem explicar)');
  await p.setInputFiles('.livF >> nth=1', { name:'c.png', mimeType:'image/png', buffer: png }); await p.waitForTimeout(500);
  await p.click('#livOk'); await p.waitForTimeout(900);
  let tx = await p.innerText('body'); ok(/Lendo agora/i.test(tx) && /Hábitos Atômicos/.test(tx) && /1[12] dias de leitura/.test(tx), 'livro aparece em "Lendo agora" com os dias');
  await p.screenshot({ path: '/tmp/leituras.png', fullPage: true });
  const pts0 = await p.evaluate(()=>JSON.parse(localStorage.getItem('demo:state')||'{}').perfil?.pontos||0);
  await p.click('[data-livfim]'); await p.setInputFiles('.livG >> nth=1', { name:'f.png', mimeType:'image/png', buffer: png }); await p.waitForTimeout(400); await p.click('#livFim'); await p.waitForTimeout(900);
  tx = await p.innerText('body'); ok(/\+200 pontos/.test(tx) && /Minha estante/i.test(tx), 'terminou: +200 e vai pra estante');
  await ctx.close(); }
// MURAL
{ const { ctx, p } = await abrir('ana@demo.com', () => localStorage.setItem('demo:muralAvisosDemo', JSON.stringify([{ nome:'Marcela D.', emoji:'👏', em:new Date().toISOString() }])));
  await p.waitForTimeout(600);
  ok(/Marcela D\. deixou 👏 no seu post/.test(await p.innerText('#muralAviso').catch(()=>'')), 'Início avisa quem reagiu no post dela');
  await p.click('#muralHome [data-go="mural"]'); await p.waitForTimeout(1000);
  let tx = await p.innerText('body'); ok(/Mural do time/i.test(tx) && /Fixado/i.test(tx) && /Coach/i.test(tx), 'mural abre com o post fixado do Igor');
  await p.click('#muPost'); await p.fill('#muT','Perna feita hoje 🦵🔥'); await p.click('#muOk'); await p.waitForTimeout(1200);
  tx = await p.innerText('body'); ok(/Perna feita hoje/.test(tx) && /\+10 pontos/.test(tx), 'postou e ganhou +10');
  await p.click('#muPost'); await p.fill('#muT','De novo'); await p.click('#muOk'); await p.waitForTimeout(1200);
  ok(!/\+10 pontos/.test(await p.innerText('.toast').catch(()=>'')), '2º post do dia não dá ponto de novo');
  const r = p.locator('[data-reage][data-e="👏"]').nth(0); await r.click(); await p.waitForTimeout(400);
  ok(/on/.test(await r.getAttribute('class')), '👏 marca');
  await p.click('[data-pcom] >> nth=0'); await p.fill('[data-cinp] >> nth=0','Arrasou!'); await p.click('[data-cenv] >> nth=0'); await p.waitForTimeout(1200);
  ok(/Arrasou!/.test(await p.innerText('body')), 'comentário aparece');
  await p.screenshot({ path: '/tmp/mural.png', fullPage: true });
  await ctx.close(); }
// IGOR: atalhos no painel
{ const { ctx, p } = await abrir('igor@demo.com'); await p.waitForTimeout(800);
  ok(!!(await p.$('.atalho[data-go="mural"]')) && !!(await p.$('.atalho[data-go="leiturasAdmin"]')) && !!(await p.$('.atalho[data-go="corridaAlunas"]')), 'painel tem Mural, Leituras e Corrida');
  await p.click('.atalho[data-go="leiturasAdmin"]'); await p.waitForTimeout(900);
  ok(/Leituras/i.test(await p.innerText('body')), 'painel de leituras abre');
  await ctx.close(); }
console.log(errs.length?'ERROS: '+errs.join(' | '):'tudo certo'); await b.close(); process.exit(errs.length?1:0);
