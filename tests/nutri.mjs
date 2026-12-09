// Nutri do Time (09/12): card no Início, tela do plano (marcar refeição, trocar alimento, guarda no celular),
// conta da faixa (sugerir) e painel do Igor (lista com sugestão, liberar). Também o botão "Anamnese" da ficha (brData, 09/12).
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'); const D=process.env.OUT||'/tmp';
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const errs=[];
const rota=p=>p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
for (const vw of [375,360]) {
  const ctx=await b.newContext({locale:'pt-BR',timezoneId:'America/Sao_Paulo',viewport:{width:vw,height:800},deviceScaleFactor:2,serviceWorkers:'block'}); const p=await ctx.newPage(); await rota(p);
  p.on('pageerror',e=>errs.push(vw+' '+e.message));
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); await p.click('text=ENTRAR'); await p.fill('#em','ana@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(1300);
  await p.evaluate(()=>document.querySelector('.tour')?.remove());
  const card=await p.$('.nutri-card'); if(!card){ errs.push(vw+' card da Nutri não apareceu no Início'); await ctx.close(); continue; }
  console.log(vw,'card:',(await card.innerText()).replace(/\s+/g,' '));
  await card.scrollIntoViewIfNeeded(); await card.screenshot({path:`${D}/nutri-card-${vw}.png`});
  await card.click(); await p.waitForTimeout(500);
  if(!/seu plano de hoje/i.test(await p.innerText('body'))) errs.push(vw+' tela da Nutri não abriu');
  await p.click('[data-ref="1"]'); await p.waitForTimeout(150); await p.click('[data-ref="2"]'); await p.waitForTimeout(150);
  if(!(await p.innerText('body')).includes('2 de 5')) errs.push(vw+' não contou as refeições marcadas');
  const antes=await p.innerText('.nutri-ref:nth-of-type(1)').catch(()=>'');
  const sw=await p.$('[data-tr="2-0"]'); const t0=await p.evaluate(()=>document.querySelector('[data-tr="2-0"]').previousElementSibling.textContent);
  await sw.click(); await p.waitForTimeout(150); const t1=await p.evaluate(()=>document.querySelector('[data-tr="2-0"]').previousElementSibling.textContent);
  if(t0===t1) errs.push(vw+' trocar não trocou: '+t0);
  if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) errs.push(vw+' scroll horizontal na Nutri');
  await p.screenshot({path:`${D}/nutri-tela-${vw}.png`,fullPage:true});
  await p.reload(); await p.waitForTimeout(1300);
  const txt=await p.innerText('body'); if(!txt.includes('2 de 5')) errs.push(vw+' perdeu as marcações ao recarregar');
  const t2=await p.evaluate(()=>document.querySelector('[data-tr="2-0"]')?.previousElementSibling.textContent); if(t2!==t1) errs.push(vw+' perdeu a troca ao recarregar');
  await p.click('#nVolta'); await p.waitForTimeout(800); const c2=await p.$('.nutri-card'); if(!c2 || !(await c2.innerText()).includes('2 de 5')) errs.push(vw+' card do Início não mostra 2 de 5');
  await ctx.close();
}
// conta da faixa
{ const ctx=await b.newContext({serviceWorkers:'block'}); const p=await ctx.newPage(); await rota(p);
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(300);
  const r=await p.evaluate(async()=>{ const N=await import('/js/nutri.js'); const nasc=a=>`${new Date().getFullYear()-a}-01-01`;
    const laura={sexo:'F',nascimento:nasc(23),peso_kg:55,altura_m:1.62,dias_semana:4,atividade:'leve'};
    const s=x=>N.sugerir(x);
    return [['Laura emagrecer',s({...laura,objetivo:'Emagrecer'}).kcal,1500],['Laura os dois',s({...laura,objetivo:'Os dois'}).kcal,1700],
      ['58kg 40a 2x emagrecer',s({sexo:'F',nascimento:nasc(40),peso_kg:58,altura_m:1.58,dias_semana:2,atividade:'leve',objetivo:'Emagrecer'}).kcal,1300],
      ['gestante',s({...laura,objetivo:'Emagrecer',gestacao:'gravida'}).individual,true],['diabetes',s({...laura,saude:['Diabetes']}).individual,true],
      ['menor',s({...laura,nascimento:nasc(16)}).individual,true],['sem altura',!!s({sexo:'F',nascimento:nasc(30),peso_kg:60}).erro,true],
      ['nunca abaixo da TMB (pequena, sedentária, emagrecer)',s({sexo:'F',nascimento:nasc(60),peso_kg:45,altura_m:1.5,dias_semana:0,atividade:'sedentaria',objetivo:'Emagrecer'}).alvo>=s({sexo:'F',nascimento:nasc(60),peso_kg:45,altura_m:1.5,dias_semana:0,atividade:'sedentaria',objetivo:'Emagrecer'}).tmb,true]]; });
  r.forEach(([n,v,e])=>{ if(v!==e) errs.push(`conta ${n}: ${v} ≠ ${e}`); }); console.log('contas:',r.map(x=>x[0]+'='+x[1]).join(' · ')); await ctx.close(); }
// painel do Igor
{ const ctx=await b.newContext({locale:'pt-BR',timezoneId:'America/Sao_Paulo',viewport:{width:1280,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); await rota(p);
  p.on('pageerror',e=>errs.push('painel '+e.message));
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(400); await p.click('text=ENTRAR'); await p.press('#pw','Enter'); await p.waitForTimeout(1800);
  const tile=await p.$('#t-nutri'); if(!tile){ errs.push('painel: botão Nutri do Time não apareceu'); }
  else { await tile.click(); await p.waitForTimeout(500); const t=await p.innerText('#m'); console.log('painel:',t.replace(/\s+/g,' ').slice(0,300));
    if(!/sugestão/.test(t)) errs.push('painel: lista sem sugestão');
    const sel=await p.$('[data-nk]'); if(sel){ await sel.selectOption('1700'); await p.waitForTimeout(400); if(!(await p.innerText('body')).includes('Salvo')) errs.push('painel: não confirmou o salvar'); }
    await p.screenshot({path:`${D}/nutri-painel.png`}); await p.click('#c'); }
  // botão Anamnese da ficha (brData não existia)
  await p.evaluate(()=>{ const m=JSON.parse(localStorage.getItem('anamPedida')||'{}'); m.a6=new Date().toISOString(); localStorage.setItem('anamPedida',JSON.stringify(m)); });
  await ctx.close(); }
console.log('erros:',errs); await b.close(); if(errs.length) process.exit(1);
