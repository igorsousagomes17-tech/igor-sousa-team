# Planilhas de dezembro/2026 (plano R$ 29,90). Gera planilhas-dez.json no formato do modelos_treino.
import json

HIIT_ACAD = "Depois da musculação faz 20 min de HIIT na escada, esteira ou bike. Escolhe um: 20s forte e 20s leve, 40s forte e 20s leve ou 20s forte e 10s leve."
HIIT_CASA = "Fecha com 20 min de HIIT aí em casa mesmo: polichinelo, corrida parada, agachamento com salto ou burpee. Escolhe um: 20s forte e 20s leve, 40s forte e 20s leve ou 20s forte e 10s leve."

def e(nome, series, reps, desc, dica=None, bi=False):
    return dict(nome=nome, series=series, reps=reps, descanso_s=desc, dica=dica, bi=bi)

def treino(nome, exs, casa=False, dur=55):
    exs = exs + [e("HIIT (opcional)", 1, "20 min", 0, HIIT_CASA if casa else HIIT_ACAD)]
    out = []
    for j, x in enumerate(exs):
        bc = j + 2 if x["bi"] else (j if j > 0 and exs[j - 1]["bi"] else None)
        out.append({k: v for k, v in dict(nome=x["nome"], series=x["series"], reps=x["reps"], descanso_s=x["desc"] if "desc" in x else x["descanso_s"],
                                         video_url=None, dica=x["dica"], alternativa=None, biset_com=bc).items()})
    return dict(nome=nome, duracao_min=dur, exercicios=out)

PIR = "Sobe a carga a cada série e diminui as reps"
# ---------- dias de academia (base nov/dez do Igor, mês de força)
QUAD = treino("Quadríceps", [
    e("Agachamento lateral alternado", 2, "8 cada lado", 30, "Bem devagar, é pra soltar o quadril"),
    e("Agachamento Smith", 3, "12/10/8", 90, "Sobe a carga a cada série e emenda direto no goblet", bi=True),
    e("Agachamento goblet", 3, "15", 90, "Se tiver, apoia o calcanhar numa anilha. Desce bem fundo"),
    e("Leg Press 45", 3, "10-12", 60, "Desce em 2s e sobe forte"),
    e("Afundo com Halteres entre Steps", 3, "10 cada perna", 60, "Tronco um pouco à frente e desce fundo"),
    e("Cadeira extensora", 3, "12/10/8", 60, "Na última série, quando falhar, faz mais 4, descansa 10s e mais 4"),
    e("Panturrilha em pé", 3, "15", 30, "Quando falhar, faz meias repetições lá embaixo até não sair mais"),
])
GLUT = treino("Glúteos", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de colocar carga"),
    e("Caminhada Lateral com Mini Band", 2, "15 passos cada lado", 30, "Joelho sempre pra fora"),
    e("Elevação de Quadril", 4, "15/12/10/8", 90, "Sobe a carga a cada série e segura 2s lá em cima"),
    e("Extensão de Quadril banco romano", 3, "12-15", 60, "Sobe só até alinhar o corpo e aperta o glúteo", bi=True),
    e("Stiff com halteres", 3, "8-10", 60, "Halter perto da perna e desce sentindo atrás da coxa"),
    e("Agachamento búlgaro com halter", 3, "8-10 cada perna", 90, "Esse é pesado. Tronco um pouco à frente"),
    e("Glúteo coice polia", 3, "12-15", 45, "Sem jogar a lombar, quem trabalha é o glúteo"),
    e("Abdução de quadril máquina", 3, "12+4+4", 45, "Faz 12, descansa 10s, mais 4, 10s e mais 4. Conta como uma série"),
])
POST = treino("Posterior", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de colocar carga"),
    e("Cadeira flexora", 3, "12/10/8", 90, PIR),
    e("Levantamento terra Sumo", 4, "10/10/8/8", 90, "Desce em 2s, barra sempre colada na perna"),
    e("Romanian deadlift com barra", 3, "10", 60, "Joelho levemente dobrado, empurra o quadril pra trás"),
    e("Mesa Flexora Unilateral com Parciais", 3, "10 cada perna", 60, "Quando falhar, faz meias repetições na parte de baixo"),
    e("Adução de quadril máquina", 3, "15", 30, "Segura 1s fechado"),
])
SUP_ANT = treino("Peito, ombro e tríceps", [
    e("Dead Bug", 3, "10 cada lado", 0, "Lombar colada no chão o tempo todo", bi=True),
    e("Abs infra no banco declinado", 3, "15", 30, "Sobe o quadril, sem embalo"),
    e("Supino inclinado maquina", 3, "12/10/8", 90, PIR + ". Se não tiver a máquina faz com halter ok?"),
    e("Crucifixo na maquina", 3, "12", 60, "Abre bem e sente alongar o peito"),
    e("Elevação Lateral em Y", 3, "12", 60, "Sobe até a linha do ombro, sem balançar"),
    e("Desenvolvimento Arnold", 3, "10", 60, "Na última série faz (4+4+4) com 10s de pausa"),
    e("Tríceps Acima da Cabeça na Polia", 3, "12", 45, "Cotovelo apontando pra frente, estica tudo"),
    e("Tríceps na polia com barra reta", 3, "12", 45, "Na última série faz drop: tira um pouco de carga e vai até falhar"),
])
SUP_POST = treino("Costas e bíceps", [
    e("Pallof Press", 3, "12 cada lado", 0, "Não deixa o tronco girar", bi=True),
    e("Abdominal infra solo", 3, "15", 30, "Desce as pernas devagar"),
    e("Puxada pronada", 3, "12/10/8", 90, PIR + ". Puxa até o queixo, peito aberto"),
    e("Remada curvada barra reta pegada pronada", 3, "12/10/8", 90, PIR + ". Coluna reta, puxa pro umbigo"),
    e("Puxada unilateral", 3, "10-12 cada lado", 60, "Puxa com o cotovelo, bem concentrado"),
    e("Pulldown com corda", 3, "12", 45, "Braço quase esticado, desce até a coxa"),
    e("Rosca inclinada com halteres", 3, "10", 60, "Braço pra trás do corpo, sem mexer o ombro"),
    e("Rosca direta na polia com corda", 3, "12", 45, "Segura 1s lá em cima"),
])
SUP_COMP = treino("Superior completo", [
    e("Abdominal na polia ajoelhado", 3, "15", 0, "Enrola o tronco, sem puxar com o braço", bi=True),
    e("Prancha com toque no ombro", 3, "20 toques", 30, "Quadril parado"),
    e("Supino com Halteres Inclinado Baixo", 3, "10", 60, "Desce controlando até alongar o peito"),
    e("Remada Invertida no Smith", 3, "10-12", 60, "Corpo duro igual prancha, peito na barra"),
    e("Desenvolvimento articulado", 3, "10", 60, "Não trava o cotovelo lá em cima"),
    e("Face Pull", 3, "15", 45, "Puxa na altura do rosto abrindo os cotovelos"),
    e("Tríceps Francês Sentado com Halter", 3, "12", 45, "Cotovelo fechado, desce bem atrás da cabeça"),
    e("Rosca Spider", 3, "12", 30, "Peito apoiado no banco, sem embalo"),
])
POST_GLUT = treino("Posterior e glúteo", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de colocar carga"),
    e("Caminhada Lateral com Mini Band", 2, "15 passos cada lado", 30, "Joelho sempre pra fora"),
    e("Elevação de Quadril", 4, "15/12/10/8", 90, "Sobe a carga a cada série e segura 2s lá em cima"),
    e("Cadeira flexora", 3, "12/10/8", 90, PIR),
    e("Levantamento terra Sumo", 3, "10", 90, "Desce em 2s, barra sempre colada na perna"),
    e("Agachamento búlgaro com halter", 3, "8-10 cada perna", 90, "Esse é pesado. Tronco um pouco à frente"),
    e("Mesa Flexora Unilateral com Parciais", 3, "10 cada perna", 60, "Quando falhar, faz meias repetições na parte de baixo"),
    e("Abdução de quadril máquina", 3, "12+4+4", 45, "Faz 12, descansa 10s, mais 4, 10s e mais 4. Conta como uma série"),
])
# 3x normal: inferior / superior / inferior
INF_A = treino("Inferior: quadríceps e glúteo", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de colocar carga"),
    e("Agachamento Smith", 3, "12/10/8", 90, "Sobe a carga a cada série e emenda direto no goblet", bi=True),
    e("Agachamento goblet", 3, "15", 90, "Se tiver, apoia o calcanhar numa anilha. Desce bem fundo"),
    e("Elevação de Quadril", 4, "15/12/10/8", 90, "Sobe a carga a cada série e segura 2s lá em cima"),
    e("Leg Press 45", 3, "10-12", 60, "Desce em 2s e sobe forte"),
    e("Agachamento búlgaro com halter", 3, "8-10 cada perna", 90, "Esse é pesado. Tronco um pouco à frente"),
    e("Cadeira extensora", 3, "12/10/8", 60, "Na última série, quando falhar, faz mais 4, descansa 10s e mais 4"),
    e("Abdução de quadril máquina", 3, "12+4+4", 45, "Faz 12, descansa 10s, mais 4, 10s e mais 4. Conta como uma série"),
])
SUP_3X = treino("Superior completo", [
    e("Abdominal na polia ajoelhado", 3, "15", 0, "Enrola o tronco, sem puxar com o braço", bi=True),
    e("Prancha com toque no ombro", 3, "20 toques", 30, "Quadril parado"),
    e("Puxada pronada", 3, "12/10/8", 90, PIR + ". Puxa até o queixo, peito aberto"),
    e("Supino inclinado maquina", 3, "12/10/8", 90, PIR + ". Se não tiver a máquina faz com halter ok?"),
    e("Remada curvada barra reta pegada pronada", 3, "10", 60, "Coluna reta, puxa pro umbigo"),
    e("Desenvolvimento Arnold", 3, "10", 60, "Na última série faz (4+4+4) com 10s de pausa"),
    e("Elevação Lateral em Y", 3, "12", 45, "Sobe até a linha do ombro, sem balançar"),
    e("Tríceps Acima da Cabeça na Polia", 3, "12", 45, "Cotovelo apontando pra frente, estica tudo"),
    e("Rosca inclinada com halteres", 3, "10", 45, "Braço pra trás do corpo, sem mexer o ombro"),
])
INF_B = treino("Inferior: posterior e glúteo", [
    e("Agachamento lateral alternado", 2, "8 cada lado", 30, "Bem devagar, é pra soltar o quadril"),
    e("Cadeira flexora", 3, "12/10/8", 90, PIR),
    e("Levantamento terra Sumo", 4, "10/10/8/8", 90, "Desce em 2s, barra sempre colada na perna"),
    e("Extensão de Quadril banco romano", 3, "12-15", 60, "Sobe só até alinhar o corpo e aperta o glúteo", bi=True),
    e("Stiff com halteres", 3, "8-10", 60, "Halter perto da perna e desce sentindo atrás da coxa"),
    e("Mesa Flexora Unilateral com Parciais", 3, "10 cada perna", 60, "Quando falhar, faz meias repetições na parte de baixo"),
    e("Glúteo coice polia", 3, "12-15", 45, "Sem jogar a lombar, quem trabalha é o glúteo"),
    e("Adução de quadril máquina", 3, "15", 30, "Segura 1s fechado"),
])
# Full Body 3x (nenhum bi-set com duas máquinas; o B do bi-set é com halter)
FB_A = treino("Full body A", [
    e("Agachamento Cossaco (mobilidade)", 2, "8 cada lado", 0, "Devagar, desce até onde o quadril deixar", bi=True),
    e("Dead Bug", 2, "10 cada lado", 30, "Lombar colada no chão"),
    e("Agachamento pêndulo", 3, "12/10/8", 90, PIR + ". Se não tiver, faz no hack ou no Smith"),
    e("Supino inclinado maquina", 3, "10-12", 60, "Emenda direto na remada com halter", bi=True),
    e("Remada curvada com halteres", 3, "10-12", 60, "Coluna reta, puxa o halter pro quadril"),
    e("Elevação de Quadril", 3, "12/10/8", 90, "Sobe a carga a cada série e segura 2s lá em cima"),
    e("Tríceps Acima da Cabeça na Polia", 3, "12", 45, "Emenda na elevação lateral", bi=True),
    e("Elevação lateral com halteres", 3, "12", 45, "Sobe até a linha do ombro, sem balançar"),
    e("Rosca inclinada com halteres", 3, "10", 45, "Braço pra trás do corpo, sem mexer o ombro"),
])
FB_B = treino("Full body B", [
    e("Caminhada Lateral com Mini Band", 2, "15 passos cada lado", 0, "Joelho sempre pra fora", bi=True),
    e("Abs infra no banco declinado", 2, "15", 30, "Sobe o quadril, sem embalo"),
    e("Levantamento terra Sumo", 3, "10", 90, "Desce em 2s, barra sempre colada na perna"),
    e("Puxada pronada", 3, "12/10/8", 90, PIR + ". Emenda no desenvolvimento com halter", bi=True),
    e("Desenvolvimento com halteres", 3, "10-12", 60, "Não trava o cotovelo lá em cima"),
    e("Cadeira extensora", 3, "12/10/8", 60, PIR),
    e("Cadeira flexora", 3, "12", 60, "Segura 1s com o joelho dobrado"),
    e("Tríceps na polia com barra reta", 3, "12", 45, "Emenda na rosca martelo", bi=True),
    e("Rosca martelo com halter", 3, "12", 45, "Cotovelo parado do lado do corpo"),
])
FB_C = treino("Full body C", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de colocar carga"),
    e("Abdominal na polia ajoelhado", 3, "15", 30, "Enrola o tronco, sem puxar com o braço"),
    e("Búlgaro no Smith", 3, "10 cada perna", 90, "Tronco um pouco à frente e desce fundo"),
    e("Remada Invertida no Smith", 3, "10-12", 60, "Emenda direto no supino com halter", bi=True),
    e("Supino com Halteres Inclinado Baixo", 3, "10-12", 60, "Desce controlando até alongar o peito"),
    e("Stiff com halteres", 3, "10", 60, "Halter perto da perna e desce sentindo atrás da coxa"),
    e("Face Pull", 3, "15", 45, "Emenda na elevação lateral", bi=True),
    e("Elevação lateral com halteres", 3, "12", 45, "Sobe até a linha do ombro, sem balançar"),
    e("Rosca Spider", 3, "12", 30, "Peito apoiado no banco, sem embalo"),
    e("Prancha", 3, "40s", 30, "Aperta o abdômen e o glúteo"),
])
# Em casa (halteres, elástico e peso do corpo)
CASA_A = treino("Pernas: quadríceps e glúteo", [
    e("Mobilidade de quadril", 1, "1 min cada lado", 0, "Solta bem o quadril antes de começar"),
    e("Agachamento goblet", 4, "15/12/12/10", 60, "Sobe a carga se der, se não desce mais devagar"),
    e("Agachamento búlgaro com halter", 3, "10 cada perna", 60, "Pé de trás no sofá ou numa cadeira"),
    e("Passada com halteres", 3, "10 cada perna", 60, "Passo longo e desce o joelho de trás quase no chão"),
    e("Elevação de quadril unilateral solo", 3, "12 cada perna", 45, "Segura 2s lá em cima"),
    e("Caminhada Lateral com Mini Band", 3, "15 passos cada lado", 30, "Joelho sempre pra fora"),
    e("Ativação de glúteo em pé com elástico", 3, "15 cada perna", 30, "Leva a perna pra trás sem jogar a lombar"),
    e("Panturrilha unilateral no step", 3, "15 cada perna", 30, "Usa um degrau da escada, desce bem"),
], casa=True, dur=50)
CASA_B = treino("Superior: peito, ombro e tríceps", [
    e("Dead Bug", 3, "10 cada lado", 0, "Lombar colada no chão o tempo todo", bi=True),
    e("Abdominal infra solo", 3, "15", 30, "Desce as pernas devagar"),
    e("Flexão de braço", 3, "8-12", 60, "Se ficar pesado, faz com o joelho no chão"),
    e("Desenvolvimento com halteres", 3, "12", 60, "Não trava o cotovelo lá em cima"),
    e("Elevação lateral com halteres", 3, "12", 45, "Sobe até a linha do ombro, sem balançar"),
    e("Crucifixo com halteres", 3, "12", 45, "Deitada no chão ou num banco, abre bem"),
    e("Tríceps francês com halter", 3, "12", 45, "Cotovelo fechado, desce bem atrás da cabeça"),
    e("Tríceps banco com pernas esticadas", 3, "12", 45, "Numa cadeira firme, desce até 90 graus. Se ficar pesado, dobra o joelho"),
], casa=True, dur=50)
CASA_C = treino("Pernas: posterior e glúteo", [
    e("Agachamento lateral alternado", 2, "8 cada lado", 30, "Bem devagar, é pra soltar o quadril"),
    e("Stiff com halteres", 4, "12/12/10/10", 60, "Halter perto da perna e desce sentindo atrás da coxa"),
    e("Elevação de quadril no chão com halter", 4, "15", 60, "Halter em cima do quadril, segura 2s lá em cima"),
    e("Agachamento sumô no step com halter", 3, "12", 60, "Pés nos degraus ou em dois livros grossos, desce fundo"),
    e("Afundo com step atrás com halter", 3, "10 cada perna", 60, "Pé de trás num degrau, desce devagar"),
    e("Superman", 3, "12", 30, "Segura 2s lá em cima"),
    e("Ponte isométrica", 3, "30s", 30, "Quadril lá em cima e aperta o glúteo"),
], casa=True, dur=50)
CASA_D = treino("Superior: costas e bíceps", [
    e("Prancha", 3, "40s", 0, "Aperta o abdômen e o glúteo", bi=True),
    e("Abdominal canivete", 3, "12", 30, "Sobe junto braço e perna"),
    e("Remada unilateral com halter", 3, "12 cada lado", 60, "Apoia a mão na cadeira e puxa pro quadril"),
    e("Remada curvada com halteres", 3, "12", 60, "Coluna reta, puxa os halteres pro quadril"),
    e("Crucifixo inverso com halteres", 3, "15", 45, "Tronco inclinado, abre os braços até a linha do ombro"),
    e("Rosca direta com halter", 3, "12", 45, "Cotovelo parado do lado do corpo"),
    e("Rosca martelo com halter", 3, "12", 45, "Segura 1s lá em cima"),
    e("Superman", 3, "12", 30, "Segura 2s lá em cima"),
], casa=True, dur=50)

OBS = ("Esse mês é de força. A base continua e a gente sobe a carga. Faz os treinos na ordem, se perder um dia continua de onde parou. "
       "Semana 1 acha a carga certa, terminando a série com umas 2 ou 3 reps sobrando. Semana 2 já sobe a carga nas pirâmides. "
       "Semana 3 é a mais pesada, capricha. Semana 4 mantém a carga e tenta fazer 1 ou 2 reps a mais.")
OBS_CASA = ("Treino pra fazer em casa com um par de halteres e um mini band. Sem halter, usa garrafa de água ou mochila com peso. "
            "Faz na ordem e, quando ficar fácil, desce mais devagar e segura 2s embaixo.")
L = lambda ts: [dict(t, letra="ABCDEF"[i]) for i, t in enumerate(ts)]
PLANILHAS = [
    dict(nome="Planilha 6x · Dezembro", descricao=OBS, planilha_dias=6, planilha_local="academia", planilha_tipo="normal", treinos=L([QUAD, GLUT, POST, SUP_ANT, SUP_POST, SUP_COMP])),
    dict(nome="Planilha 5x · Dezembro", descricao=OBS, planilha_dias=5, planilha_local="academia", planilha_tipo="normal", treinos=L([QUAD, GLUT, POST, SUP_ANT, SUP_POST])),
    dict(nome="Planilha 4x · Dezembro", descricao=OBS, planilha_dias=4, planilha_local="academia", planilha_tipo="normal", treinos=L([QUAD, POST_GLUT, SUP_ANT, SUP_POST])),
    dict(nome="Planilha 3x · Dezembro", descricao=OBS, planilha_dias=3, planilha_local="academia", planilha_tipo="normal", treinos=L([INF_A, SUP_3X, INF_B])),
    dict(nome="Full Body 3x · Dezembro", descricao=OBS, planilha_dias=3, planilha_local="academia", planilha_tipo="fullbody", treinos=L([FB_A, FB_B, FB_C])),
    dict(nome="Em casa · Dezembro", descricao=OBS_CASA, planilha_dias=4, planilha_local="casa", planilha_tipo="normal", treinos=L([CASA_A, CASA_B, CASA_C, CASA_D])),
]
json.dump(PLANILHAS, open("/home/claude/work/planilhas/planilhas-dez.json", "w"), ensure_ascii=False, indent=1)
for p in PLANILHAS:
    print(p["nome"], [(t["letra"], t["nome"], len(t["exercicios"]) - 1, sum(x["series"] for x in t["exercicios"] if x["nome"] != "HIIT (opcional)")) for t in p["treinos"]])
