// Igor 29/11: plano de planilha (R$ 29,90) com treino entregue sozinho (migração 033)
import { chromium } from 'playwright';
import path from 'path'; const APP=process.env.APP||path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'); const OUT=process.env.OUT||'/tmp/shots';
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const errs=[]; const ok=(c,m)=>{ console.log((c?'OK   ':'FALHA ')+m); if(!c) errs.push(m); };
async function pagina(){ const p=await (await b.newContext({locale:'pt-BR',viewport:{width:+(process.env.W||375),height:780},serviceWorkers:'block'})).newPage();
  await p.route('**/*', r=>{ const u=new URL(r.request().url()); if(u.hostname==='app.local'){ const f=u.pathname==='/'?'/index.html':u.pathname; return r.fulfill({path:APP+f}); } return r.abort(); });
  p.on('pageerror',e=>errs.push(e.message)); return p; }

// 1) Aluna do plano de planilha, anamnese feita e sem treino: o app entrega a planilha sozinho
let p=await pagina(); const tela=async n=>p.screenshot({path:`${OUT}/planilha-${n}.png`});
await p.goto('http://app.local/?demo'); await p.waitForTimeout(600);
await p.click('text=ENTRAR'); await p.fill('#em','ana@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(1500);
await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('demo:state')); s.perfil.planilha_auto=true; s.perfil.anamnese_em=s.perfil.anamnese_em||new Date().toISOString(); localStorage.setItem('demo:state',JSON.stringify(s)); localStorage.setItem('demo:semPlano','true'); localStorage.removeItem('demo:plano'); localStorage.removeItem('plano'); localStorage.removeItem('demo:planilhaTent'); localStorage.removeItem('planilhaTent'); });
await p.reload(); await p.waitForTimeout(700); await tela('1-chegando');
const txt1=await p.innerText('body'); ok(/planilha de treino tá pronta/i.test(txt1), 'aviso "Sua planilha de treino tá pronta"');
await p.waitForTimeout(1800); await tela('2-inicio-com-treino');
ok(await p.evaluate(()=>localStorage.getItem('demo:semPlano'))==='false', 'planilha entregue (servidor chamado)');
await p.click('[data-go="treino"]').catch(()=>{}); await p.waitForTimeout(900); await tela('3-aba-treino');
ok(!/Ainda não tem treino montado/.test(await p.innerText('body')), 'aba Treino mostra a planilha (não "ainda não tem treino")');
await p.context().close();

// 2) Painel do Igor: marcar o modelo como "Planilha 4x · academia", liberar cadastro como planilha, ligar/desligar na aluna
p=await pagina();
await p.goto('http://app.local/?demo'); await p.waitForTimeout(600);
await p.click('text=ENTRAR'); await p.fill('#em','igor@demo.com'); await p.press('#pw','Enter'); await p.waitForTimeout(1500);
await p.click('#t-modelos'); await p.waitForTimeout(800);
await p.click('[data-m="m1"]'); await p.waitForTimeout(700);
ok(await p.$('#mPd')!==null, 'editor do modelo tem "Planilha automática (R$ 29,90)"');
await p.selectOption('#mPd','4:academia:normal'); await p.screenshot({path:`${OUT}/planilha-4-marcar-modelo.png`});
await p.click('#mtS'); await p.waitForTimeout(800);
const lista=await p.innerText('#bib'); ok(/Planilha 4x academia/i.test(lista), 'lista da biblioteca mostra o selo "Planilha 4x · academia"');
await p.screenshot({path:`${OUT}/planilha-5-biblioteca.png`});
await p.evaluate(()=>{ location.hash=''; }); await p.reload(); await p.waitForTimeout(1500);
const lib=await p.$('[data-libera]'); if(lib){ await lib.click(); await p.waitForTimeout(400); ok(/Planilha R\$ 29,90/i.test(await p.innerText('#m')), 'liberar cadastro tem a opção "Planilha R$ 29,90"'); await p.screenshot({path:`${OUT}/planilha-6-liberar.png`}); await p.click('[data-pl="planilha"]'); await p.waitForTimeout(800); }
else ok(false,'sem cadastro novo no demo pra testar o liberar');
await p.evaluate(()=>{ location.hash=''; }); await p.reload(); await p.waitForTimeout(1500);
await p.click('#ir-alunas'); await p.waitForTimeout(600); await p.click('[data-aluna="a2"]'); await p.waitForTimeout(400);
await p.click('#paAc, [data-ac], #pa button:has-text("Acesso ao app")'); await p.waitForTimeout(800);
ok(await p.$('#pauto')!==null, 'Acesso ao app tem o botão da planilha automática'); await p.screenshot({path:`${OUT}/planilha-7-acesso.png`});
await p.click('#pauto'); await p.waitForTimeout(600); await p.screenshot({path:`${OUT}/planilha-8-ligou.png`}); ok(/Planilha automática ligada/i.test(await p.innerText('body')), 'ligar planilha automática confirma');

console.log(errs.length?'\nFALHOU: '+errs.join(' | '):'\nTudo certo'); await b.close(); process.exit(errs.length?1:0);
