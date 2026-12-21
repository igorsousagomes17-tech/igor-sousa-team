// 21/12 (Pollyana): tarefa surpresa "manda um recado pra sua dupla" — agora tem onde mandar, conta na tarefa e a amiga vê no Início
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const ctx=await b.newContext({locale:'pt-BR',viewport:{width:360,height:780},serviceWorkers:'block'}); const p=await ctx.newPage();
await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
await p.addInitScript(()=>{ localStorage.setItem('demo:natalMissaoDemo', JSON.stringify({ dia:'2026-12-12', texto:'Manda um recado de incentivo pra sua dupla do mês ou pra uma amiga do time.', pontos:1 })); localStorage.setItem('demo:recadosDemo', JSON.stringify([{ id:'r1', de:'Marcela', texto:'Bora Ana, hoje é perna!' }])); });
await p.goto('http://app.local/?demo'); await p.waitForTimeout(500);
await p.click('text=ENTRAR'); await p.fill('#em','ana@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(2500);
ok(/Recado da Marcela/i.test(await p.innerText('#recadosTime').catch(()=>'')), 'Início mostra o recado que a amiga mandou');
await p.click('[data-rcok="r1"]'); await p.waitForTimeout(300);
ok(!(await p.$('[data-rc="r1"]')), '"Valeu" tira o recado da tela');
ok(!!(await p.$('#duplaRecado')), 'card da dupla tem "Mandar um recado"');
await p.screenshot({ path: '/tmp/recado-home.png', fullPage: true });
// desafio: tarefa surpresa do recado tem botão Mandar
await p.click('#natalEntra').catch(()=>{}); await p.waitForTimeout(400); await p.click('#natalHome').catch(()=>{}); await p.waitForTimeout(1200);
ok(!!(await p.$('#natalRecado')) && !(await p.$('#natalMissao')), 'tarefa do recado tem botão 💌 Mandar');
await p.click('#natalRecado'); await p.waitForTimeout(700);
ok(/Marcela D\. · sua dupla do mês/.test(await p.innerText('#rcPara')), 'a dupla já vem escolhida');
await p.click('[data-rcsug] >> nth=0'); await p.screenshot({ path: '/tmp/recado-modal.png' });
await p.click('#rcEnv'); await p.waitForTimeout(800);
const env = await p.evaluate(()=>window.__recados||[]);
ok(env.length===1 && env[0].para==='m1' && /Bora/.test(env[0].texto), 'recado enviado pra dupla');
ok(/Tarefa surpresa feita/.test(await p.innerText('body')), 'avisa que a tarefa contou');
console.log(errs.length?'ERROS: '+errs.join(' | '):'tudo certo'); await b.close(); process.exit(errs.length?1:0);
