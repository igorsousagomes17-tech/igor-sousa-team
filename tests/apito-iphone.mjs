// 23/12: alarme do descanso mudo no iPhone ("Failed to start the audio device" / "The operation was aborted." na tela do treino).
// Roda só com Node (sem navegador): pega o bloco do apito de js/ui.js e simula o AudioContext do iPhone
// quebrando (ligação, Siri, outro app tocando). Uso: node tests/apito-iphone.mjs  (REF=main compara com a versão antiga)
import fs from 'node:fs'; import vm from 'node:vm'; import { execSync } from 'node:child_process';
const fonte = process.env.REF ? execSync(`git show ${process.env.REF}:js/ui.js`).toString() : fs.readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
const ini = fonte.indexOf('// Apito: um só AudioContext'), fim = fonte.indexOf('// Pede permissão de notificação');
const bloco = fonte.slice(ini, fim).replace(/export function/g, 'function');

function ambiente() {
  const ouvintes = {}, soltos = [], tocados = { osc: 0, audio: 0 }; let modo = 'ok'; const contextos = [];
  class AC {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; contextos.push(this); }
    resume() { if (modo === 'falha') return Promise.reject(new Error('Failed to start the audio device')); if (modo === 'aborta') return Promise.reject(new Error('The operation was aborted.')); return Promise.resolve().then(() => { this.state = 'running'; this.onstatechange?.(); }); } // como no celular: liga depois, não na hora
    close() { this.state = 'closed'; return Promise.resolve(); }
    createBuffer() { return {}; } createBufferSource() { return { connect() {}, start() {} }; }
    createGain() { return { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { return { frequency: {}, connect() {}, start() { tocados.osc++; }, stop() {} }; }
    interromper() { this.state = 'interrupted'; this.onstatechange?.(); }
  }
  class Audio { constructor(src) { this.src = src; } play() { tocados.audio++; return Promise.resolve(); } }
  const document = { hidden: false, addEventListener(ev, fn) { (ouvintes[ev] ||= new Set()).add(fn); }, removeEventListener(ev, fn) { ouvintes[ev]?.delete(fn); } };
  const sandbox = { window: { AudioContext: AC }, document, navigator: {}, Audio, Blob, URL: { createObjectURL: () => 'blob:x' }, ArrayBuffer, DataView, Uint8Array, Math, Promise, console };
  vm.createContext(sandbox);
  vm.runInContext(bloco + '\n;this.__som = { beep };', sandbox);
  const toque = () => [...(ouvintes.pointerdown || [])].forEach(f => f());
  return { beep: sandbox.__som.beep, toque, ouvintes, tocados, contextos, soltos, setModo: m => { modo = m; } };
}
const soltos = []; process.on('unhandledRejection', e => soltos.push(e.message));
const espera = () => new Promise(r => setTimeout(r, 10));
let falhas = 0; const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FALHA ') + msg); if (!c) falhas++; };

// 1) Caminho normal: toque destrava, apito sai pelo AudioContext
{ const A = ambiente(); A.toque(); await espera(); const antes = A.tocados.osc; A.beep('fim'); ok(A.tocados.osc > antes && A.tocados.audio === 0, 'normal: apito pelo AudioContext'); }

// 2) iPhone não consegue ligar o som (Failed to start the audio device)
{ soltos.length = 0; const A = ambiente(); A.setModo('falha'); A.toque(); await espera();
  A.beep('fim'); await espera();
  ok(soltos.length === 0, 'falha ao ligar o som: nenhum erro solto (era o que ia pro registro de erros) ' + JSON.stringify(soltos));
  ok(A.tocados.audio > 0, 'falha ao ligar o som: o apito sai pelo plano B (antes saía mudo)');
  A.setModo('ok'); A.toque(); await espera(); const osc = A.tocados.osc; A.beep('fim');
  ok(A.contextos.length >= 2 && A.tocados.osc > osc, 'próximo toque troca o contexto quebrado por um novo e o apito volta normal'); }

// 3) Resume abortado (The operation was aborted.)
{ soltos.length = 0; const A = ambiente(); A.setModo('aborta'); A.toque(); A.beep('forte'); await espera();
  ok(soltos.length === 0 && A.tocados.audio > 0, 'resume abortado: sem erro solto e apito pelo plano B'); }

// 4) Ligação/Siri no meio do treino: o contexto fica "interrupted"
{ const A = ambiente(); A.toque(); await espera(); ok(!(A.ouvintes.pointerdown?.size), 'depois de destravar, para de escutar os toques');
  A.contextos.at(-1).interromper(); ok(A.ouvintes.pointerdown?.size > 0, 'som interrompido: volta a escutar o próximo toque pra religar');
  const au = A.tocados.audio; A.beep('fim'); ok(A.tocados.audio > au, 'som interrompido: alarme do descanso sai pelo plano B');
  A.toque(); await espera(); const osc = A.tocados.osc; A.beep('fim'); ok(A.tocados.osc > osc, 'depois do toque, apito volta pelo AudioContext'); }

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo'); process.exit(falhas ? 1 : 0);
