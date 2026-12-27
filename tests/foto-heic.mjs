// 23/12: foto HEIC (Samsung/iPhone) no mural — o navegador não abre HEIC; o app converte pra JPG antes
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path';
const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const ctx=await b.newContext({locale:'pt-BR',viewport:{width:360,height:780},serviceWorkers:'block'}); const p=await ctx.newPage();
await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
await p.goto('http://app.local/?demo'); await p.waitForTimeout(500); await p.click('text=ENTRAR'); await p.fill('#em','ana@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(2200);
await p.click('#muralHome [data-go="mural"]'); await p.waitForTimeout(900); await p.click('#muPost');
const heic = fs.existsSync('/tmp/teste.heic') ? fs.readFileSync('/tmp/teste.heic') : null;
if (!heic) { console.log('sem /tmp/teste.heic, pulando'); process.exit(0); }
await p.setInputFiles('.muF >> nth=1', { name:'20261223_101500.heic', mimeType:'image/heic', buffer: heic }); await p.waitForTimeout(300); const st1 = await p.innerText('#muFSt').catch(()=>''); console.log('status:', st1); await p.waitForTimeout(6000);
ok(await p.$eval('#muFPrev', i=>i.style.display==='block' && i.naturalWidth > 0), 'foto HEIC da galeria aparece na prévia');
ok(!/não abriu/.test(await p.innerText('body')), 'sem o erro "foto não abriu"');
await p.fill('#muT','teste heic'); await p.click('#muOk'); await p.waitForTimeout(1200);
ok(/Postado/.test(await p.innerText('body')), 'postou com a foto');
console.log(errs.length?'ERROS: '+errs.join(' | '):'tudo certo'); await b.close(); process.exit(errs.length?1:0);
