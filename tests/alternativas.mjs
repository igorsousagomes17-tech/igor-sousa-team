// Igor 03/12: todo exercício prescrito tem troca específica pra "aparelho ocupado" (Ana: elevação pélvica ocupada abria a lista inteira).
import { equivalentes } from '../js/conteudo.js';
import fs from 'fs';
const errs = []; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) errs.push(m); };
const e = equivalentes('Elevação de Quadril com Barra', null, null, []);
ok(e.length >= 2 && e.some(x => /b[uú]lgaro/i.test(x)) && e.some(x => /sumo/i.test(x)), 'elevação pélvica/quadril → búlgaro e terra sumô: ' + e.join(' / '));
ok(equivalentes('Elevação pélvica', null, null, []).length >= 2, '"elevação pélvica" escrita assim também tem troca');
ok(equivalentes('Cadeira Extensora', 'Leg press 45', null, [])[0] === 'Leg press 45', 'a alternativa que o Igor escreveu vem primeiro');
// todo exercício da biblioteca com carga (fora mobilidade/alongamento) tem pelo menos 1 troca
const lib = fs.readFileSync(new URL('../js/animacoes.js', import.meta.url), 'utf8');
const nomes = ['Rosca Spider', 'Tríceps Banco com Pernas Esticadas', 'Abdominal Máquina', 'Face Pull', 'Remada Alta na Polia Baixa com Barra Reta', 'Agachamento Hack Invertido', 'Afundo reverso com déficit', 'Panturrilha Sentado Máquina', 'Kettlebell swing', 'Pallof Press', 'Crucifixo Inverso Máquina', 'Supino inclinado no smith', 'Flexão Nórdica Reversa', 'Barra fixa no Graviton', 'Bíceps mais desenvolvimento', 'Agachamento Isométrico'];
const sem = nomes.filter(n => !equivalentes(n, null, null, []).length); ok(!sem.length, 'variados da biblioteca têm troca' + (sem.length ? ': faltam ' + sem.join(', ') : ''));
// não sugere o que já está no treino de hoje
ok(!equivalentes('Elevação de Quadril com Barra', null, null, ['Levantamento terra Sumo']).includes('Levantamento terra Sumo'), 'não sugere exercício que já está no treino');
console.log(errs.length ? 'ERROS: ' + errs.join(' | ') : 'tudo certo'); process.exit(errs.length ? 1 : 0);
