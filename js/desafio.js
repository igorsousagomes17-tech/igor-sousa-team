// Desafio grátis de 21 dias (crítico 06/12, decidido pelo Igor em 09/11): porta de entrada pra quem ainda não é aluna.
// Conta própria pelo app, sem pagar. 21 dias, meta de 12 treinos (4 por semana), em casa ou na academia.
// Só exercícios que já têm vídeo ou animação no app. No banco vira o programa "desafio21" (escondido da lista de programas).
export const DESAFIO = { slug: 'desafio21', dias: 21, meta: 12 };
const ex = (nome, series, reps, descanso_s, dica) => ({ nome, series, reps, descanso_s, ...(dica ? { dica } : {}) });
export const DESAFIO_TREINOS = [
  { nome: 'Em casa · Pernas e glúteo', local: 'casa', duracao_min: 30, exercicios: [
    ex('Ativação de glúteos deitado com pernas flexionadas', 2, '20', 30, 'Aperta o glúteo em cima 1s'),
    ex('Agachamento livre (peso do corpo)', 4, '15', 40, 'Desce como se fosse sentar numa cadeira'),
    ex('Elevação de quadril no chão', 4, '15', 40, 'Segura 2s em cima'),
    ex('Passada', 3, '10 cada perna', 40, 'Sem peso: passo grande, joelho de trás quase no chão'),
    ex('Caminhada Lateral com Mini Band', 3, '15 passos cada lado', 30, 'Sem mini band? Faz sem, devagar'),
    ex('Prancha', 3, '30s', 30) ] },
  { nome: 'Em casa · Superior e abdômen', local: 'casa', duracao_min: 25, exercicios: [
    ex('Dead Bug', 3, '10 cada lado', 20, 'Lombar colada no chão'),
    ex('Abdominal Infra Solo', 3, '15', 20),
    ex('Flexão de Braços', 4, '8-12', 45, 'Pode apoiar os joelhos no chão'),
    ex('Polichinelo', 3, '40s', 20),
    ex('Prancha com Toque no Ombro', 3, '10 cada lado', 30) ] },
  { nome: 'Em casa · Corpo todo', local: 'casa', duracao_min: 30, exercicios: [
    ex('Agachamento livre (peso do corpo)', 3, '20', 30),
    ex('Flexão de Braços', 3, '10', 40),
    ex('Elevação de quadril no chão', 3, '20', 30),
    ex('Mountain climber', 3, '30s', 30),
    ex('Skipping', 3, '30s', 30, '30s forte, respira e vai de novo') ] },
  { nome: 'Academia · Pernas', local: 'academia', duracao_min: 45, exercicios: [
    ex('Caminhada Lateral com Mini Band', 2, '15 passos cada lado', 30, 'Ativação: tensão no elástico o tempo todo'),
    ex('Agachamento goblet', 4, '12', 60, 'Desce controlando'),
    ex('Leg Press 45', 4, '12/10/10/8', 90, 'Sobe um pouco a carga a cada série'),
    ex('Elevação de Quadril', 4, '12', 60, 'Segura 2s em cima'),
    ex('Cadeira extensora', 3, '12', 45),
    ex('Mesa flexora', 3, '12', 45) ] },
  { nome: 'Academia · Superior', local: 'academia', duracao_min: 40, exercicios: [
    ex('Dead Bug', 3, '10 cada lado', 20),
    ex('Abdominal Infra Solo', 3, '15', 20),
    ex('Puxada Pronada', 4, '12', 60, 'Puxa com o cotovelo, peito pra cima'),
    ex('Supino inclinado maquina', 3, '12', 60),
    ex('Remada curvada com halter', 3, '12', 60),
    ex('Elevação lateral', 3, '12', 45),
    ex('Tríceps polia barra reta', 3, '12', 45) ] },
  { nome: 'Academia · Corpo todo', local: 'academia', duracao_min: 45, exercicios: [
    ex('Agachamento goblet', 3, '12', 60),
    ex('Puxada Pronada', 3, '12', 60),
    ex('Levantamento terra Sumo', 3, '10', 75, '2s na descida, coluna neutra'),
    ex('Supino inclinado maquina', 3, '12', 60),
    ex('Elevação de Quadril', 3, '12', 60),
    ex('HIIT (opcional)', 1, 'até 10 min', 0, 'Bike, esteira ou escada: 20s forte / 40s leve') ] }
];
// Igor, 31/12: no desafio grátis gravidez/pós-parto, dor no peito (ou desmaio) e pressão alta sem controle travam o treino até ele liberar. Lesão só mostra o aviso.
export const saudeTrava = p => (p?.saude || []).some(x => /dor no peito|desmai|press[aã]o alta sem controle/i.test(x || '')) || !!(p?.gestacao && p.gestacao !== 'nao');
export const saudeCuidado = p => saudeTrava(p) || (p?.saude || []).some(x => x && x !== 'Nenhuma');
