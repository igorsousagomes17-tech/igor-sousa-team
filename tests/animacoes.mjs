// Animações provisórias dos exercícios + foto/vídeo enviado na Biblioteca de exercícios (31/10)
import { chromium } from 'playwright';
import path from 'path'; import fs from 'fs';
const APP = process.env.APP || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const D = process.env.OUT || '/tmp'; const W = +(process.env.W || 375);
const { animDe, videoDe, comAnimacoes } = await import(APP + '/js/animacoes.js');
const falhas = [], errs = [], ok = (c, m) => { console.log((c ? '  ok  ' : '  FALHOU ') + m); if (!c) falhas.push(m); };

// 1. Nome do exercício → animação certa (e nada pros parecidos)
const casos = { 'Cadeira Extensora': 'cadeira-extensora', 'Cadeira extensora unilateral': 'extensora-unilateral', 'Agachamento Hack': 'agachamento-hack', 'Panturrilha Hack': null,
  'Agachamento livre com barra': 'agachamento-livre', 'Agachamento Smith': 'agachamento-smith', 'Agachamento no Smith': 'agachamento-smith', 'Leg Press 45°': 'leg-press-45',
  'Leg Press 45 pés mais fechados': 'leg-press-45', 'Leg press horizontal': 'leg-press-horizontal', 'Afundo no Smith': 'afundo-smith', 'Afundo alternado no smith': 'afundo-alternado-smith',
  'Afundo com Halteres entre Steps': null, 'Rosca direta com halter': 'rosca-direta-halter', 'Rosca Direta com Halteres': 'rosca-direta-halter', 'Rosca Scott maquina': 'rosca-scott-maquina',
  'Agachamento Pêndulo': 'agachamento-pendulo', 'Búlgaro no Smith': 'bulgaro-smith', 'Agachamento búlgaro com halter': 'bulgaro-halter', 'Búlgaro com halteres': 'bulgaro-halter',
  'Búlgaro com barra livre': 'bulgaro-barra', 'Búlgaro goblet': 'bulgaro-goblet', 'Búlgaro segurando o halter em cima': 'bulgaro-goblet', 'Agachamento Goblet': 'agachamento-goblet',
  'Goblet com anilha no calcanhar': null, 'Agachamento Frontal com Barra Livre': 'agachamento-frontal', 'Agachamento Frontal Smith': null,
  'Afundo com step atrás no Smith': 'afundo-step-smith', 'Afundo com step atrás com halter': 'afundo-step-halter', 'Afundo com stept atrás com halteres': 'afundo-step-halter',
  'Agachamento sumô no step com halter': 'agachamento-sumo-step', 'Levantamento sumô com barra': 'levantamento-sumo', 'Levantamento terra Sumo': 'levantamento-sumo',
  'Levantamento terra': 'levantamento-terra', 'Levantamento terra com barra': 'levantamento-terra', 'Stiff com halteres': 'stiff-halter', 'Stiff com barra': null,
  'Romênia dead lift com halter': 'rdl-halter', 'Romanian deadlift com barra': 'rdl-barra', 'Levantamento romeno com barra': 'rdl-barra',
  'Elevação de quadril unilateral solo': 'elevacao-uni-solo', 'Elevação de quadril unilateral banco': 'elevacao-uni-banco', 'Elevação de quadril unilateral com halter no banco': 'elevacao-uni-halter-banco',
  'Elevação de quadril com barra': 'elevacao-barra', 'Elevação de Quadril': 'elevacao-barra', 'Elevaçao de quadril solo com barra': null, 'Elevação de quadril na máquina': 'elevacao-maquina',
  'Elevação de quadril unilateral na máquina': 'elevacao-uni-maquina', 'Hip thrust': 'elevacao-barra',
  'Step up com halter': 'step-up-halter', 'Step-up com halteres': 'step-up-halter', 'Step up com caneleira': 'step-up-caneleira', 'Step up na polia': 'step-up-polia', 'Step up': null,
  'Extensão de quadril polia': 'extensao-quadril-polia', 'Glúteo coice na polia': 'coice-polia', 'Coice na polia': 'coice-polia', 'Abdução de quadril na polia': 'abducao-polia',
  'Abdução de Quadril Máquina com Tronco à Frente': null, 'Coice na polia em quatro apoio no banco': 'coice-polia-4-apoios',
  'Supino inclinado com halter': 'supino-inclinado-halter', 'Supino inclinado com barra': 'supino-inclinado-barra', 'Supino inclinado': 'supino-inclinado-barra',
  'Supino inclinado articulado': 'supino-inclinado-articulado', 'Supino inclinado maquina': 'supino-inclinado-articulado', 'Supino inclinado no Smith': 'supino-inclinado-smith',
  'Supino com Halteres Inclinado Baixo': 'supino-inclinado-baixo', 'Supino reto com barra': null,
  'Cadeira Flexora': 'cadeira-flexora', 'Cadeira Flexora com Tronco Inclinado': 'cadeira-flexora', 'Mesa flexora': 'mesa-flexora', 'Flexão de joelho em pé na máquina': 'flexao-joelho-em-pe',
  'Desenvolvimento sentado com halter': 'desenvolvimento-halter', 'Desenvolvimento com halteres': 'desenvolvimento-halter', 'Desenvolvimento máquina articulada': 'desenvolvimento-articulado',
  'Desenvolvimento com barra': 'desenvolvimento-barra', 'Desenvolvimento no Smith': 'desenvolvimento-smith',
  'Elevação lateral com halter': 'elevacao-lateral-halter', 'Elevação Lateral em Y': 'elevacao-y-banco', 'Elevação lateral na máquina': 'elevacao-lateral-maquina', 'Elevação unilateral na polia baixa': 'elevacao-lateral-polia',
  'Elevação lateral unilateral na polia baixa': 'elevacao-lateral-polia', 'Flexão de braço no chão': 'flexao-braco', 'Flexão': 'flexao-braco', 'Abdominal reto': 'abdominal-reto',
  'Abdominal canivete alternado': 'canivete-alternado', 'Abdominal Canivete': 'abdominal-canivete', 'Prancha': 'prancha', 'Ponte isométrica': 'ponte-isometrica', 'Ponte isométrica unilateral': 'ponte-isometrica-uni',
  'Flexão de joelho na bola suíça': 'flexao-joelho-bola', 'Abdominal na rodinha': 'abdominal-rodinha', 'Abdominal com Rodinha Solo com Apoio': 'abdominal-rodinha', 'Abdominal na paralelo': 'abdominal-paralela', 'Abdominal na paralela': 'abdominal-paralela' };
const casos2 = { 'Leg press 45 unilateral': 'lp45-uni', 'Leg Press Horizontal Unilateral': 'lph-uni', 'Leg press 45': 'leg-press-45', 'Passadas com halter': 'passada-halter', 'Passada sem peso': 'passada-livre', 'Passada dupla': 'passada-dupla',
  'Puxada pronada': 'puxada-pronada', 'Puxada Frontal': 'puxada-pronada', 'Puxada fechada supinada': 'puxada-supinada', 'Puxada triângulo': 'puxada-triangulo', 'Puxada articulada': 'puxada-articulada', 'Barra fixa': 'barra-fixa', 'Barra fixa assistida': null,
  'Remada curvada com barra pronada': 'remada-curvada-pronada', 'Remada curvada com barra supinada': 'remada-curvada-supinada', 'Remada curvada com halter': 'remada-curvada-halter', 'Remada unilateral com halter': 'remada-unilateral-halter', 'Serrote': 'remada-unilateral-halter',
  'Remada com halter normal': 'remada-halter-banco', 'Remada cavalinho': 'remada-cavalinho', 'Pull down com corda': 'pulldown-corda', 'Pulldown com barra aberta': 'pulldown-barra',
  'Remada baixa triângulo': 'remada-baixa-triangulo', 'Remada baixa pronada': 'remada-baixa-pronada', 'Remada Sentada Supinada': 'remada-baixa-supinada', 'Face pull com corda': 'face-pull-corda',
  'Tríceps na polia com barra reta': 'triceps-polia-barra', 'Tríceps Pulley': 'triceps-polia-barra', 'Tríceps na polia com corda': 'triceps-polia-corda', 'Tríceps corda': 'triceps-polia-corda', 'Tríceps na polia unilateral': 'triceps-polia-unilateral',
  'Tríceps francês na polia': 'triceps-frances-polia', 'Tríceps testa na polia com barra': 'triceps-testa-polia-pe', 'Tríceps Testa na Polia com Corda': 'triceps-testa-polia-pe-corda', 'Tríceps Francês na Polia com Barra Reta': 'triceps-frances-polia-barra', 'Tríceps Francês Sentado com Halteres': 'triceps-frances-sentado', 'Tríceps testa com halter': 'triceps-testa-halter',
  'Rosca direta na polia com barra': 'rosca-polia-barra', 'Rosca invertida na polia com barra': 'rosca-invertida-polia', 'Rosca direta na polia com corda': 'rosca-polia-corda', 'Rosca martelo': 'rosca-martelo-halter', 'Rosca martelo com halter': 'rosca-martelo-halter', 'Rosca direta com halter': 'rosca-direta-halter',
  'Rosca Martelo Sentado com Halteres': 'rosca-martelo-sentado',
  'Supino reto com halter': 'supino-reto-halter', 'Supino reto máquina': 'supino-reto-maquina', 'Supino reto máquina articulada': 'supino-reto-articulado', 'Crucifixo máquina': 'crucifixo-maquina', 'Voador': 'crucifixo-maquina',
  'Crucifixo inverso com máquina': 'crucifixo-inverso-maquina', 'Crucifixo na polia': 'crucifixo-polia', 'Crucifixo com halter': 'crucifixo-halter', 'Crucifixo inclinado com halter': null };
Object.assign(casos, casos2, { 'Abdominal na paralela com perna estendida': 'abdominal-paralela-estendida', 'Abdominal na paralela': 'abdominal-paralela', 'Crucifixo na polia baixa': 'crucifixo-polia-baixa',
  'Abdução de quadril na máquina': 'abducao-maquina', 'Cadeira abdutora': 'abducao-maquina', 'Abdução de quadril na máquina em pé': 'abducao-maquina-em-pe', 'Abdução de quadril na máquina 45 graus': 'abducao-maquina-45',
  'Adução de quadril na máquina': 'aducao-maquina', 'Cadeira adutora': 'aducao-maquina', 'Abdução de quadril na polia': 'abducao-polia', 'Remada máquina': 'remada-maquina', 'Remada na máquina': 'remada-maquina', 'Remada máquina unilateral': 'remada-maquina-unilateral', 'Remada máquina articulada': 'remada-maquina-articulada', 'Remada articulada': 'remada-maquina-articulada', 'Remada cavalinho com apoio no peito': 'remada-cavalinho-apoio', 'Remada cavalinho apoiada': 'remada-cavalinho-apoio', 'Remada cavalinho': 'remada-cavalinho', 'Crucifixo na Polia de Baixo pra Cima': 'crucifixo-polia-baixa', 'Remada Curvada com Barra Reta': 'remada-curvada-pronada', 'Remada com Peito Apoiado': 'remada-halter-banco', 'Tríceps Acima da Cabeça na Polia': 'triceps-frances-polia', 'Stiff B-stance com Halteres': 'stiff-b-stance', 'Hip Thrust B-stance': 'hip-thrust-b-stance', 'Agachamento Goblet com calcanhar elevado': 'cyclist-squat', 'Cadeira Extensora unilateral': 'extensora-unilateral', 'Hiperextensão 45° Foco Glúteo': 'hiperextensao-45', 'Hiperextensão 45° Foco Posterior': 'hiperextensao-45', 'Hiperextensão 45°': 'hiperextensao-45', 'Puxada Unilateral': 'puxada-unilateral', 'Pulldown Unilateral Ajoelhada': null, 'Tríceps Francês com Halteres': 'triceps-frances-halter', 'Tríceps francês com halter': 'triceps-frances-halter', 'Abdominal na Polia Ajoelhado': 'abdominal-polia-ajoelhado', 'Prancha Copenhagen (adutor)': 'prancha-copenhagen', 'Panturrilha em Pé + Parciais Alongadas': 'panturrilha-em-pe', 'Afundo com Halteres entre Steps': 'afundo-entre-steps', 'Abdominal na polia ajoelhado de costas': 'abdominal-polia-costas', 'Rosca unilateral na polia': 'rosca-bayesiana', 'Rosca bayesiana na polia': 'rosca-bayesiana', 'Leg Press Pés Baixos e Juntos': null, 'Pull-through na Polia': 'pull-through-polia' });
ok(videoDe('Step up com halter') === './videos/step-up-com-halter.mp4' && fs.existsSync(`${APP}/videos/step-up-com-halter.mp4`), 'vídeo gravado do step up com halter existe');
{ const pl = { treinos: [{ exercicios: [{ nome: 'Step up com halter' }, { nome: 'Step up com halter', video_url: 'https://youtu.be/x' }] }] }; comAnimacoes(pl); ok(pl.treinos[0].exercicios[0].video_url === './videos/step-up-com-halter.mp4' && pl.treinos[0].exercicios[1].video_url === 'https://youtu.be/x', 'vídeo gravado vem antes da animação e não passa por cima do link do Igor'); }
for (const n of ['Abdução de quadril 45° máquina', 'Abdução de quadril na máquina 45 graus', 'Abdutora 45°']) ok(videoDe(n) === './videos/abducao-quadril-45-maquina.mp4', `vídeo gravado: "${n}"`);
ok(fs.existsSync(`${APP}/videos/abducao-quadril-45-maquina.mp4`) && videoDe('Abdução de quadril na máquina') === null && videoDe('Abdução de quadril na máquina em pé') === null, 'vídeo da abdução 45° existe e não pega a abdução sentada/em pé');
// Vídeos gravados em 17/12 (nome do treino → vídeo certo; parecidos sem vídeo)
{ const v17 = { 'Alongamento de Posteriores': 'alongamento-posterior-sentado-banco', 'Alongamento de posteriores em pé no caixote': 'alongamento-posterior-em-pe-caixote',
  'Alongamento sacrifício no banco': 'alongamento-sacrificio-banco', 'Alongamento sacrifício no caixote': 'alongamento-sacrificio-caixote', 'Alongamento de cadeia anterior no solo': 'alongamento-cadeia-anterior-solo',
  'Mobilidade de quadril': 'mobilidade-quadril-solo', 'Mobilidade de quadril lateral no solo': 'mobilidade-quadril-lateral-solo', 'Mobilidade de quadril com pé no banco': 'mobilidade-quadril-pe-banco', 'Mobilidade de Tornozelo': 'mobilidade-tornozelo',
  'Mesa flexora': 'mesa-flexora', 'Mesa Flexora Unilateral com Parciais': 'mesa-flexora-unilateral', 'Elevação de Quadril Unilateral': 'elevacao-quadril-unilateral-solo',
  'Agachamento búlgaro com halter': 'bulgaro-halter', 'Búlgaro com Halteres': 'bulgaro-halter', 'Ponte isométrica': 'ponte-isometrica', 'Ponte isométrica unilateral': 'ponte-unilateral-isometrica',
  'Perdigueiro Alternado': 'perdigueiro-iniciante', 'Perdigueiro avançado': 'perdigueiro-avancado', 'Abdominal rotação isométrica': 'abdominal-rotacao-isometrica',
  'Tríceps na polia unilateral': 'triceps-unilateral-polia', 'Tríceps testa unilateral na polia': 'triceps-testa-unilateral-polia', 'Tríceps unilateral na polia acima da cabeça': 'triceps-frances-unilateral-polia',
  'Tríceps Francês na Polia com Corda': 'triceps-frances-corda', 'Tríceps Testa na Polia com Corda': 'triceps-testa-corda', 'Tríceps na Polia com Corda': 'triceps-corda',
  'Tríceps Francês Sentado com Halteres': 'triceps-frances-halter-a', 'Tríceps Banco com Pernas Esticadas': 'triceps-banco', 'Tríceps testa com halter': 'triceps-testa-halter', 'Tríceps Testa com Barra W': 'triceps-testa-barra' };
  for (const [n, s] of Object.entries(v17)) ok(videoDe(n) === `./videos/${s}.mp4` && fs.existsSync(`${APP}/videos/${s}.mp4`), `vídeo 17/12: "${n}"`);
  for (const n of ['Búlgaro no Smith', 'Búlgaro goblet', 'Cadeira Flexora Unilateral', 'Elevação de quadril unilateral com halter no banco', 'Tríceps Banco com Pernas Dobradas', 'Tríceps na polia barra reta', 'Tríceps Francês na Polia Barra Reta', 'Mobilidade de Quadril I'])
    ok(!/17|alongamento|mobilidade|mesa-flexora|bulgaro-halter|elevacao-quadril-unilateral|triceps-(banco|frances|testa|corda|unilateral)/.test(String(videoDe(n))), `sem vídeo novo errado: "${n}"`); }
for (const n of ['Ativação de glúteo em pé com elástico', 'Ativação glúteo em pé com mini band', 'Coice de glúteo com elástico em pé']) ok(videoDe(n) === './videos/ativacao-gluteo-em-pe-elastico.mp4', `vídeo gravado: "${n}"`);
ok(fs.existsSync(`${APP}/videos/ativacao-gluteo-em-pe-elastico.mp4`) && videoDe('Glúteo coice polia') === null && videoDe('Caminhada lateral com mini band') === null, 'vídeo da ativação em pé existe e não pega coice na polia nem caminhada lateral');
for (const n of ['Rosca direta halter com rotação', 'Rosca direta com halter com rotação', 'Rosca direta com halteres e rotação']) ok(videoDe(n) === './videos/rosca-direta-halter-rotacao.mp4', `vídeo gravado: "${n}"`);
ok(fs.existsSync(`${APP}/videos/rosca-direta-halter-rotacao.mp4`) && videoDe('Rosca direta com halter') === null && videoDe('Rosca martelo com halter') === './videos/rosca-martelo-halter.mp4', 'vídeo da rosca com rotação existe e não pega rosca direta simples ; martelo tem o vídeo próprio (29/11)');
for (const n of ['Desenvolvimento sentado com halter', 'Desenvolvimento com halteres', 'Desenvolvimento sentado com halteres']) ok(videoDe(n) === './videos/desenvolvimento-sentado-halter.mp4', `vídeo gravado: "${n}"`);
ok(fs.existsSync(`${APP}/videos/desenvolvimento-sentado-halter.mp4`) && videoDe('Desenvolvimento Arnold') === null && videoDe('Desenvolvimento Arnold com halteres') === null && videoDe('Desenvolvimento no smith') === null && videoDe('Desenvolvimento com barra') === './videos/desenvolvimento-sentado-barra.mp4' && videoDe('Desenvolvimento sentado com barra') === './videos/desenvolvimento-sentado-barra.mp4', 'vídeo do desenvolvimento com halter não pega Arnold nem smith; o com barra tem vídeo próprio');
for (const [n, a] of Object.entries(casos)) ok(animDe(n) === (a && `./anim/${a}.mp4`), `"${n}" → ${a || 'sem animação'}`);
for (const a of new Set(Object.values(casos).filter(Boolean))) ok(fs.existsSync(`${APP}/anim/${a}.mp4`), `arquivo anim/${a}.mp4 existe`);

const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
async function nova() {
  const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: W, height: 800 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'app.local') { const f = u.pathname === '/' ? '/index.html' : u.pathname; return r.fulfill({ path: APP + f.split('?')[0] }).catch(() => r.abort()); } return r.abort(); });
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  return { ctx, p };
}
const w = (p, ms = 400) => p.waitForTimeout(ms);
const entrar = async (p, em) => { await p.goto('http://app.local/?demo'); await w(p, 500); await p.click('text=ENTRAR'); await p.fill('#em', em); await p.press('#pw', 'Enter'); await w(p, 1200); };

// 2. Aluna: exercício sem vídeo do Igor mostra a animação (play), os outros continuam com a dica
{ const { ctx, p } = await nova(); await entrar(p, 'ana@demo.com');
  await p.click('.tabs [data-go="treino"]'); await w(p); await p.click('[data-go="treino"][data-arg="A"]'); await w(p);
  const url = await p.getAttribute('.ex:has-text("Agachamento Smith") .play', 'data-url').catch(() => null);
  ok(url === './anim/agachamento-smith.mp4', `Agachamento Smith no treino tem play com a animação (${url})`);
  ok(await p.locator('.ex:has-text("Goblet") .play[data-ficha]').count() === 1 && await p.locator('.ex .play.info').count() === 0, 'exercício sem animação: mesmo botão ▶, abre como fazer (crítica 26/11)');
  await p.click('.ex:has-text("Agachamento Smith") .play'); await w(p, 600);
  await p.waitForTimeout(400); ok(await p.locator('#vm .area.anim video[loop]').count() === 1 && /^(blob:|\.\/anim\/agachamento-smith\.mp4)/.test(await p.getAttribute('#vm .area.anim video', 'src') || ''), 'abre a animação em loop (baixada uma vez só)');
  ok(/Animação de como fazer/.test(await p.innerText('#vm')), 'avisa que é animação e o vídeo do Igor tá chegando');
  await p.screenshot({ path: `${D}/anim-1-aluna.png` });
  await ctx.close(); }

// 3. Igor: os exercícios animados entram na biblioteca; editar mostra a prévia e o botão de foto/vídeo
{ const { ctx, p } = await nova(); await entrar(p, 'igor@demo.com');
  await p.click('#t-exercicios'); await w(p, 800);
  const lista = await p.innerText('.lista');
  for (const n of ['Leg press horizontal', 'Afundo alternado no smith', 'Rosca direta com halter', 'Agachamento hack']) ok(lista.includes(n), `biblioteca tem "${n}"`);
  ok(/animação provisória/.test(await p.innerText('#bib')), 'contador mostra quantos estão com animação');
  await p.fill('#bq', 'leg press horizontal'); await w(p, 300); await p.click('[data-ex] >> nth=0'); await w(p, 500);
  ok(await p.locator('#fxP video[src="./anim/leg-press-horizontal.mp4"]').count() === 1, 'editar mostra a animação atual');
  ok(await p.locator('#fxU', { hasText: 'Adicionar foto/vídeo' }).count() === 1, 'botão "Adicionar foto/vídeo"');
  await p.screenshot({ path: `${D}/anim-2-editar.png` });
  await p.fill('#fxN', 'Leg press horizontal (máquina do Igor)');
  await p.setInputFiles('#fxF', { name: 'teste.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(`${APP}/anim/leg-press-horizontal.mp4`) }); await w(p, 600);
  ok((await p.inputValue('#fxV')).startsWith('blob:'), 'arquivo enviado vira o vídeo do exercício');
  ok(/Vídeo atual/.test(await p.innerText('#fxP')), 'prévia troca pro vídeo enviado');
  await p.click('#fxS'); await w(p, 600);
  const lib = await p.evaluate(() => JSON.parse(localStorage.getItem('demo:state')).lib);
  const x = lib.find(e => e.nome === 'Leg press horizontal (máquina do Igor)');
  ok(x && x.video_url?.startsWith('blob:'), 'salvou nome novo + vídeo novo');
  await p.fill('#bq', ''); await p.fill('#bq', 'cadeira extensora'); await w(p, 300); await p.click('[data-ex] >> nth=0'); await w(p, 500);
  await p.fill('#fxV', 'https://youtube.com/shorts/abc123XYZ00'); await p.dispatchEvent('#fxV', 'change'); await w(p, 300);
  ok(await p.locator('#fxP iframe').count() === 1, 'link do YouTube mostra a prévia do YouTube');
  await ctx.close(); }

await b.close();
if (errs.length) { console.log('ERROS NA PÁGINA:', errs); falhas.push(...errs); }
console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : '\nTUDO OK'); process.exit(falhas.length ? 1 : 0);
