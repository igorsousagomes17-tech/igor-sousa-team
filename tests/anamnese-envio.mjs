// Igor 29/11: enviar a anamnese pelo painel (igual o MFit), ficha sem valores padrão e mensagem de acesso curta
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'); const OUT=process.env.OUT||'/tmp/shots';
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const p=await (await b.newContext({locale:'pt-BR',viewport:{width:+(process.env.W||360),height:780},serviceWorkers:'block'})).newPage();
await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
const tela=async n=>p.screenshot({path:`${OUT}/anam-${n}.png`});
await p.goto('http://app.local/?demo'); await p.waitForTimeout(600);
await p.click('text=ENTRAR'); await p.fill('#em','igor@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(1500);

// Anamneses: "Nova aluna" não respondeu -> abre o envio (não a ficha com 4 dias / academia / leve)
await p.click('#t-ficha'); await p.waitForTimeout(700);
await p.click('[data-semficha="a6"]'); await p.waitForTimeout(400); await tela('1-sem-anamnese');
let t=await p.innerText('#m'); ok(/Ainda não respondeu/.test(t) && !/academia|leve/.test(t), 'quem não respondeu: aviso, sem valores padrão');
let href=await p.getAttribute('#envA','href'); let msg=decodeURIComponent(href.split('text=')[1]);
ok(/^https:\/\/wa\.me\/5562999990000/.test(href) && /anamnese/.test(msg) && /apps\.apple\.com/.test(msg) && /play\.google\.com/.test(msg), 'botão Enviar anamnese abre o WhatsApp com a mensagem e os links');
await p.evaluate(()=>{ const a=document.querySelector('#envA'); a.removeAttribute('href'); }); await p.click('#envA'); await p.waitForTimeout(600);
await p.click('[data-semficha="a6"]'); await p.waitForTimeout(400); t=await p.innerText('#m'); ok(/Você mandou em/i.test(t) && /Mandar de novo/i.test(t), 'depois de enviar: mostra a data e "Mandar de novo"');
await p.click('#m #c'); await p.waitForTimeout(300);

// Quem respondeu: ficha com data e "Pedir anamnese de novo"
await p.click('[data-ficha="a2"]'); await p.waitForTimeout(400); t=await p.innerText('#m'); ok(/Respondida em/.test(t), 'ficha mostra quando respondeu');
await p.click('#deNovo'); await p.waitForTimeout(200); ok(/confirmar/i.test(await p.innerText('#deNovo')), 'pedir de novo pede confirmação');
await p.click('#deNovo'); await p.waitForTimeout(900); await tela('2-pedida-de-novo');
href=await p.getAttribute('#avisa','href'); msg=decodeURIComponent(href.split('text=')[1]);
ok(/atualizar sua anamnese/.test(msg), 'depois de pedir: link pra avisar ela no WhatsApp');
await p.click('#m #c').catch(()=>{}); await p.waitForTimeout(300);
await p.reload(); await p.waitForTimeout(1500); await p.click('#t-ficha'); await p.waitForTimeout(700);
await p.click('[data-ficha="a2"]'); await p.waitForTimeout(400); t=await p.innerText('#m'); await tela('3-esperando');
ok(/Ainda não enviou/i.test(t) && /pedida em/i.test(t) && /Lembrar ela/i.test(t), 'pedida de novo: ficha antiga com "ainda não enviou"');
await p.click('#m #c'); await p.waitForTimeout(300);

// Mensagem de acesso curta
await p.click('[data-go="painel"]').catch(()=>{});
await p.evaluate(()=>{ location.hash=''; }); await p.reload(); await p.waitForTimeout(1500);
await p.click('#ir-alunas'); await p.waitForTimeout(600); await p.click('[data-aluna="a2"]'); await p.waitForTimeout(400);
await p.click('[data-paaba="ficha"]'); await p.waitForTimeout(900); ok(/esperando ela enviar/i.test(await p.innerText('#pa')), 'ficha da aluna mostra "esperando ela enviar"');
await p.click('#paAc, [data-ac], #pa button:has-text("Acesso ao app")'); await p.waitForTimeout(800); await tela('4-acesso');
await p.click('#envAc'); await p.waitForTimeout(500); if (await p.$('#envAc')) await p.click('#envAc'); await p.waitForTimeout(800); /* 24/12: gera a senha provisória antes (2º toque confirma) */ href=await p.getAttribute('#m a.btn.wa:has-text("Mandar no WhatsApp")','href'); msg=decodeURIComponent(href.split('text=')[1]); console.log('---\n'+msg+'\n---');
ok(/^Olá, \S+! Seja bem-vind[ao] ao time/.test(msg) && /iPhone: https:\/\/apps\.apple\.com/.test(msg) && /Android: https:\/\/play\.google\.com/.test(msg) && /Login: /.test(msg) && /Senha provisória: /.test(msg) && !/github|instalar|Insta|domingo/.test(msg), 'mensagem de acesso curta: boas-vindas, lojas, login e senha');
console.log(errs.length?'ERROS: '+errs.join(' | '):'tudo certo'); await b.close(); process.exit(errs.length?1:0);
