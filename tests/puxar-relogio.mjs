// Igor 10/12: aluna puxa o cardio do dia que está no relógio (Saúde/Health Connect ou Garmin) e ele conta no desafio
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'}); const ctx=await b.newContext({locale:'pt-BR',viewport:{width:360,height:780},serviceWorkers:'block'}); const p=await ctx.newPage();
await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
await p.goto('http://app.local/?demo'); await p.waitForTimeout(500);
await p.click('text=ENTRAR'); await p.fill('#em','ana@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(900);
let entrou=false; const abrir = async () => { if(!entrou){ await p.click('#natalEntra'); entrou=true; } else { await p.click('[data-go="home"] >> nth=0'); await p.waitForTimeout(1200); await p.click('#natalHome'); } await p.waitForTimeout(1200); await p.click('#natalCardio'); await p.waitForTimeout(300); await p.click('#cRlg'); await p.waitForTimeout(900); };
// 1) sem relógio ligado: explica onde ligar
await abrir();
ok(/Perfil/.test(await p.innerText('#rlgLista')) && (await p.locator('#rlgPerfil').count()===1 || await p.locator('#rlgMao').count()===1), 'sem relógio: explica (navegador: app da loja ou Garmin no Perfil) e oferece colocar à mão (12/12)');
await p.click('#rlgX');
// 2) Health Connect (demo) + Garmin ligados
await p.evaluate(async()=>{ const {LS}=await import('/js/db-mock.js'); LS.set('saudeDemo',true); LS.set('saudeDemoOk',true); LS.set('garmin_demo',true); });
await abrir();
const txt = await p.innerText('#rlgLista');
ok(/Corrida/.test(txt) && /Caminhada/.test(txt), 'lista a corrida do relógio Android e a caminhada do Garmin');
ok(!/Atividade.*50 min|musculação/i.test(txt) && await p.locator('[data-rlg]').count()===2, 'musculação do relógio fica de fora');
ok(/25 min/.test(txt) && /33 min/.test(txt), 'mostra os minutos certos');
await p.screenshot({ path: '/tmp/puxar-lista.png' });
await p.locator('[data-rlg]').first().click(); await p.waitForTimeout(700);
ok((await p.evaluate(()=>window.__cardioImportado||[])).includes('g901'), 'puxou a caminhada do Garmin (a mais recente) pro app');
ok(await p.locator('[data-rlg]').count()===1 && /no app/.test(await p.innerText('#rlgLista')), 'item puxado vira "✓ no app"');
await p.click('#rlgX'); await p.waitForTimeout(300);
await abrir();
ok(await p.locator('[data-rlg]').count()===1, 'ao reabrir não deixa puxar a mesma corrida de novo');
await p.screenshot({ path: '/tmp/puxar-depois.png' });
console.log(errs.length?'ERROS: '+errs.join(' | '):'tudo certo'); await b.close(); process.exit(errs.length?1:0);
