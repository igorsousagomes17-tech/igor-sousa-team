import { chromium } from 'playwright'; const APP=process.env.APP||process.cwd();
const b=await chromium.launch({executablePath:process.env.PW_PATH||'/opt/pw-browsers/chromium'});
let falhas=0; const ok=(c,m)=>{ console.log((c?'ok  ':'FALHA ')+m); if(!c) falhas++; };
const abre=async (email, renova)=>{ const ctx=await b.newContext({locale:'pt-BR',timezoneId:'America/Sao_Paulo',viewport:{width:375,height:812},serviceWorkers:'block'}); const p=await ctx.newPage();
  await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://app.local/?demo'); await p.waitForTimeout(500);
  if (renova!==undefined) await p.evaluate(v=>localStorage.setItem('demo:renovaDemo', JSON.stringify(v)), renova);
  if(!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300);
  await p.fill('#em',email); await p.press('#pw','Enter'); await p.waitForTimeout(3000); return {p,errs,ctx}; };
const dia=n=>{ const d=new Date(Date.now()+n*864e5-3*3600e3); return d.toISOString().slice(0,10); };
// aluna a 3 dias do fim
let {p,errs,ctx}=await abre('ana@demo.com', dia(3));
ok(!!(await p.$('#renovaHome')),'card de renovação aparece a 3 dias do fim');
const txt=await p.innerText('#renovaHome').catch(()=> ''); ok(/239,90/.test(txt) && /WhatsApp/i.test(txt),'tem trimestral R$ 239,90 e WhatsApp');
ok((await p.getAttribute('#renovaHome a >> nth=0','href'))==='https://pay.kiwify.com.br/nqizpT9','link do trimestral certo');
await p.screenshot({path:'/tmp/crit/renova.png'}); ok(!errs.length,'sem erro '+errs.join('|')); await ctx.close();
// aluna longe do fim
({p,errs,ctx}=await abre('ana@demo.com', dia(30))); ok(!(await p.$('#renovaHome')),'não aparece a 30 dias'); await ctx.close();
// admin: linha no Hoje você precisa
({p,errs,ctx}=await abre('igor@demo.com'));
ok(/pagamentos? vencendo ou atrasados?/i.test(await p.innerText('#hojePrecisa')),'painel mostra pagamentos vencendo');
await p.click('#hp-pag'); await p.waitForTimeout(1000); ok(/recebido no mês/i.test(await p.innerText('body')),'botão abre Pagamentos'); ok(!errs.length,'painel sem erro '+errs.join('|')); await ctx.close();
console.log(falhas?'FALHOU':'tudo certo'); await b.close(); process.exit(falhas?1:0);
