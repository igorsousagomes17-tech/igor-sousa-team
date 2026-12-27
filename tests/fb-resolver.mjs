import { chromium } from 'playwright'; const APP='/home/claude/igor-sousa-team';
const b=await chromium.launch({executablePath:process.env.PW_PATH||'/opt/pw-browsers/chromium'});
const ctx=await b.newContext({locale:'pt-BR',timezoneId:'America/Sao_Paulo',viewport:{width:375,height:812},serviceWorkers:'block'}); const p=await ctx.newPage();
await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); let falhas=0; const ok=(c,m)=>{ console.log((c?'ok  ':'FALHA ')+m); if(!c) falhas++; };
await p.goto('http://app.local/?demo'); await p.waitForTimeout(500); if(!(await p.$('#em'))) await p.click('.btn >> nth=0'); await p.waitForTimeout(300);
await p.fill('#em','igor@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(2500);
await p.evaluate(()=>{ const st=JSON.parse(localStorage.getItem('demo:state')||'null'); if(!st) return; const ag=Date.now(); for(let i=0;i<3;i++) st.sessoes.push({ id:'x'+i, titulo:'Treino '+'ABC'[i], iniciada_em:new Date(ag-3e6).toISOString(), finalizada_em:new Date(ag-i*864e5).toISOString(), esforco:6, nota:10, comentario:'⚡ Express', exercicios_feitos:8, exercicios_total:8, duracao_s:1800 }); localStorage.setItem('demo:state', JSON.stringify(st)); });
await p.reload(); await p.waitForTimeout(2500);
await p.click('#a-fb'); await p.waitForTimeout(1000);
const n0=await p.$$eval('[data-resolve]',x=>x.length); ok(n0>0,'cada feedback em aberto tem ✓ Resolver ('+n0+')');
await p.screenshot({path:'/tmp/crit/fb1.png'});
await p.click('[data-resolve] >> nth=0'); await p.waitForTimeout(900);
const n1=await p.$$eval('[data-resolve]',x=>x.length); ok(n1===n0-1,'resolvido sai da lista ('+n1+')');
if(await p.$('#resolveTodos')){ await p.click('#resolveTodos'); await p.waitForTimeout(300); ok(/de novo/i.test(await p.innerText('#resolveTodos')),'Resolver todos pede 2º toque'); await p.click('#resolveTodos'); await p.waitForTimeout(1200);
 ok((await p.$$eval('[data-resolve]',x=>x.length))===0,'Resolver todos limpa a lista'); ok(/Nada em aberto/.test(await p.innerText('body')),'mostra "Nada em aberto"'); }
await p.reload(); await p.waitForTimeout(2500); await p.click('#a-fb'); await p.waitForTimeout(1000);
ok((await p.$$eval('[data-resolve]',x=>x.length))===0,'continua resolvido depois de recarregar');
ok(!errs.length,'sem erro na tela '+errs.join(' | ')); console.log(falhas?'FALHOU':'tudo certo'); await b.close(); process.exit(falhas?1:0);
