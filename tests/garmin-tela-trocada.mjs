import fs from 'fs';
// 16/12: erro "null is not an object ($('#gmOn'))" em iPhones: a aluna saía da tela (ou ela era redesenhada) antes da Garmin responder.
// Roda sem navegador: node tests/garmin-tela-trocada.mjs
const src = fs.readFileSync(process.argv[2] || new URL('../js/app.js', import.meta.url), 'utf8');
const fn = src.slice(src.indexOf('async function ligaGarmin'), src.indexOf('// Pernas na semana'));
// DOM mínimo: elementos com id; innerHTML cria filhos pelos id="..."
class El { constructor(id, parent) { this.id = id; this.parent = parent; this.kids = []; this.onclick = null; } get isConnected() { let e = this; while (e.parent) e = e.parent; return e === doc; }
  set innerHTML(h) { this.kids = [...h.matchAll(/id="([^"]+)"/g)].map(m => new El(m[1], this)); } querySelector(s) { const id = s.slice(1); for (const k of this.kids) { if (k.id === id) return k; const r = k.querySelector(s); if (r) return r; } return null; }
  closest(s) { let e = this; while (e) { if (e.id === s.slice(1)) return e; e = e.parent; } return null; } remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; } }
const doc = new El('doc', null);
const render = () => { doc.kids = []; const card = new El('gmCard', doc); doc.kids.push(card); const c = new El('gmCorpo', card); card.kids.push(c); };
const $ = s => doc.querySelector(s); let resolver;
const db = { garmin: { status: () => new Promise(r => resolver = r) }, LS: { set() {} } };
const t = x => x, toast = () => {}, document = { addEventListener() {}, removeEventListener() {} };
const ligaGarmin = new Function('$', 'db', 't', 'toast', 'document', fn + '; return ligaGarmin;')($, db, t, toast, document);
let falhou = 0;
// 1) sai da tela durante a espera
render(); let p = ligaGarmin({}, {}, {}, {}); doc.kids = []; resolver({ configurado: true, conectado: false });
await p.then(() => console.log('✓ saiu da tela: sem erro'), e => { falhou++; console.log('✗ saiu da tela:', e.message); });
// 2) tela redesenhada durante a espera (cartão novo no lugar)
render(); p = ligaGarmin({}, {}, {}, {}); render(); resolver({ configurado: true, conectado: false });
await p.then(() => console.log('✓ redesenhada: sem erro'), e => { falhou++; console.log('✗ redesenhada:', e.message); });
// 3) caminho normal: botão aparece com clique ligado
render(); p = ligaGarmin({}, {}, {}, {}); resolver({ configurado: true, conectado: false }); await p;
const b = $('#gmOn'); console.log(b && b.onclick ? '✓ normal: botão Conectar Garmin com clique' : (falhou++, '✗ normal: sem botão'));
// 4) conectada: botões de mandar treino ligados
render(); p = ligaGarmin({}, {}, {}, {}); resolver({ configurado: true, conectado: true }); await p;
console.log(['#gmProx','#gmSem','#gmLer','#gmOff'].every(s => $(s)?.onclick) ? '✓ conectada: 4 botões com clique' : (falhou++, '✗ conectada'));
process.exit(falhou ? 1 : 0);
