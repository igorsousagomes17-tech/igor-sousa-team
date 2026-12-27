# Histórico das alunas críticas

## 2026-10-22 (rodada manual, 2 críticas: Júlia e Carla)
Corrigido e no ar:
- [x] Treino em andamento salvo no celular a cada toque; recarregar/fechar retoma de onde parou; "Pausar" em vez de "Sair sem salvar".
- [x] Voltar do celular navega entre telas (histórico com #hash); voltar fecha pop-up primeiro.
- [x] App real abre sem internet (biblioteca do Supabase empacotada em js/vendor e no cache); última carga guardada no celular.
- [x] "Exercício anterior" não duplica séries nem a contagem.
- [x] Bi-set conduzido na mesma tela (A1/A2, "✓ emenda", descanso só depois do A2).
- [x] Carga da última vez como sugestão (placeholder), kg digitado copia pras séries seguintes, só séries marcadas são salvas; reps da pirâmide por série; "reps/lado".
- [x] Exercício de tempo (min/s) com cronômetro próprio, sem campos de kg/reps.
- [x] Trocar exercício vale só na sessão, busca a carga da alternativa e dá pra voltar pro original.
- [x] Encerrar pede confirmação; sem exercício feito descarta e não dá ponto (gatilho do banco também exige exercicios_feitos > 0).
- [x] Feedback sem nota pré-marcada, botões maiores, "Voltar pro treino".
- [x] Cronômetro calculado pelo horário de término, +15s corrigido, "✎ anotar" minimiza pra barra no rodapé; tela fica acesa durante o treino (Wake Lock); toque numa série feita desfaz.
- [x] Sequência em semanas (não total de dias); aba Treino abre o treino do dia; card do story 9:16 e "+50" só quando conta.
- [x] Resposta do Igor aparece na Início; recado sem mídia não mostra play falso; pop-up de vídeo sem vídeo mostra "como fazer".
- [x] Datas sem voltar um dia no fuso, peso com vírgula, foto de evolução aceita galeria.
- [x] Troca de senha obrigatória no 1º acesso (coluna senha_trocada) e aluna não consegue alterar role/plano/ativa/pontos do próprio perfil.
Pendente:
- [ ] Link real da Kiwify e WhatsApp do Igor em js/config.js (Igor precisa passar).
- [ ] Fotos dos prêmios do trimestre; vídeos dos exercícios (Igor gravando).
- [x] Aviso no fim do descanso com app em segundo plano/tela apagada (service worker, Android; permissão pedida no 1º descanso). iPhone: só com Web Push do servidor (fase 2) — por ora a tela fica acesa no treino.

## 2026-10-22 (ideias do protótipo FITCONSULT do Gemini, pedidas pelo Igor)
- [x] Aba "Vídeos": biblioteca com busca de todos os exercícios (treino do mês + programas extras), marca "em gravação" quando ainda não tem vídeo.
- [x] Lista do treino mostra "Última: X kg × reps" de cada exercício (cache no celular + atualização do banco).

## 2026-10-23 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~38 únicos)
Pontos por aluna (resumo):
- Júlia (iniciante, iPhone): chave "concluído" contava treino sem série; altura em cm → 124 mil kcal; "treino tá chegando" com treino pausado; "1 min cada lado" virava 1:00; anamnese pulava/enviava sozinha; 4G lento sem retorno; voltar após login caía na entrada; jargão (12/10/8, emenda, parciais); busca de vídeos fraca; pausar não pausava o relógio.
- Carla (Android lento): treino >12h apagado sem salvar; trocar exercício gravava séries com o nome novo; sugestão da pirâmide virava registro falso; dois descansos ao mesmo tempo; sem descanso após a última série; voltar/recarregar matava o descanso; voltar no feedback apagava o texto; "Iniciar" duplicava sessões no 4G; "treino tá chegando" com treino pausado; histórico de carga escondido.
- Márcia (zoom 130%): voltar na anamnese perdia tudo; peso "72,5 kg" salvo vazio; múltipla escolha aparecia desmarcada; altura em cm; opções cortadas; letras 11-13px; toques < 44px; dica/borda dos campos sem contraste; senha (sem mostrar, sem confirmar, erro em inglês, WhatsApp com máscara aceito); avisos sumindo rápido e cobrindo o título.
- Renata (mãe, Personalizado): descanso fantasma fechava o próximo; pausar não pausava; treino pausado apagado em 12h; "voltar pro treino" no feedback não voltava; feedback podia sumir do painel do Igor; barra do descanso cobria as abas e apitava pausada; "treino tá chegando"; aba Treino abria o B e não o pausado; "+80 pts" mentia e fotos lado/costas não apareciam; Personalizado invisível.
- Bia (rede ruim): fila offline enviava 2x; sem sinal zerava sequência/metas; treino offline com a data do envio; app parado sem aviso no 4G; programa extra bagunçava o "Treino de hoje"; PDF não funcionava sem sinal; @ cortado no story; story offline com mensagem falsa; programas prometiam mais treinos; "cada lado"/kg em exercício sem carga.
Corrigido e no ar:
- [x] Pausar para o relógio (pausa não conta no tempo nem no card); sair da tela do treino encerra o descanso (não cobre abas nem apita).
- [x] Treino esquecido >12h não é apagado: pergunta "Registrar o que fiz / Descartar".
- [x] Feedback do fim virou tela com rota: voltar (botão e do celular) volta pro último exercício; esforço/nota/texto ficam salvos.
- [x] Um descanso só por vez, em camada própria (pop-up não mata); voltar do celular minimiza; recarregar restaura; descanso também depois da última série do exercício.
- [x] Chave "concluído" sem série marcada pergunta (marcar séries / pular sem contar); exercício só conta com série feita; HIIT opcional não conta como faltando; encerrar com séries feitas registra.
- [x] Séries gravadas com o nome do exercício realmente feito (troca no meio); pirâmide não copia kg nem salva a sugestão como carga.
- [x] Início: sem "treino tá chegando" com treino pausado; card mostra séries feitas e "pausado há X"; aba Treino abre o pausado; card "falta sua anamnese".
- [x] Anamnese: boas-vindas, rascunho salvo a cada resposta, voltar do celular = pergunta anterior, sem pular sozinha, tela "confere e envia", múltipla escolha marcada, opções em lista legível, altura em cm vira metro, faixas de peso/altura; gasto calórico só com dados válidos.
- [x] Evolução: "72,5 kg" aceito, erro escrito no pop-up, valores com vírgula e sinal; fotos por ângulo (frente/lado/costas) antes x agora; "+80" só quando conta; "Minhas cargas" com histórico por exercício (também tocando no exercício na lista do treino).
- [x] Resposta do Igor aparece na Início até ela ver (conta pela data da resposta); painel lista só feedbacks com comentário, sem resposta primeiro e sem limite de 15; selo "Personalizado" discreto no Perfil, no treino e no painel.
- [x] Offline: fila sem duplicar (trava + item sai ao subir + reaproveita a sessão criada), treino guarda a hora em que terminou, sequência/metas/evolução usam o que está no celular e somam os pendentes; pontos do story ficam na fila.
- [x] 4G ruim: treino abre na hora (banco em segundo plano, botão "Abrindo…", sem duplicar); Início/abas usam o cache se o banco demorar 5s; aba acende no toque.
- [x] "Treino de hoje" ignora programas extras; programas mostram o nº real de treinos ou "em breve".
- [x] PDF: gerador vem junto do app (sem CDN) e fica no cache após o 1º uso; fontes também guardadas no cache.
- [x] Story: título cortado com "…" e @ em linha própria; avisa onde a imagem ficou quando não dá pra compartilhar.
- [x] Tempo "cada lado" conta 2× com apito na metade ("Troca de lado"); coluna de kg some em exercício sem carga.
- [x] Jargão explicado embaixo das reps (pirâmide, drop, parciais, faixa); "✓ → A2"; um contador só; só a próxima série laranja; "DICA DO IGOR".
- [x] Voltar do celular logada não cai na tela de entrada; sem entradas repetidas no histórico; pop-up fecha sem bagunçar o endereço.
- [x] Vídeos: busca por treino/grupo (glúteo, costas) e inclui as alternativas.
- [x] Leitura: textos mínimos 13-14px, toques ≥ 44px (voltar, editar, trocar, histórico, chave, play), contraste de dica/borda dos campos, títulos quebram sem estourar; avisos embaixo, maiores, 4,5s e fecham com toque; chave/bolinhas laranja (fora do verde).
- [x] Senha: mostrar/ocultar, repetir, Enter envia, mesmas regras no 1º acesso/Perfil/esqueci, WhatsApp com máscara barrado, erros em português.
- [x] Demo: "Bora, Igor?" depois de trocar de login.
- [x] Pirâmide: sugestão de carga de cada série vem da mesma série do último treino.
Pendente:
- [ ] Rodar supabase/migracao-004-plano-no-painel.sql (selo Personalizado na lista de alunas do painel). Sem ela o resto funciona, só a lista não mostra o selo.
- [ ] Meta do desafio do mês fixa em 16 pra quem treina 3x/semana: regra do desafio é decisão do Igor.
- [ ] Nomes quase repetidos na biblioteca ("Abdominal infra" x "Abdominal Infra Solo") e programas extras com poucos treinos: dados do Igor.
- [ ] iPhone com iOS < 18.4 instalado na tela inicial pode apagar a tela no descanso (limite do iPhone; aviso com tela apagada só com Web Push, fase 2).
- [ ] Link da Kiwify, WhatsApp do Igor, fotos dos prêmios, vídeos (seguem pendentes, dependem do Igor).

## 2026-10-23 (pedido do Igor: IA tira-dúvidas)
- [x] Tira-dúvidas 24h: card na Início, botão "? Dúvida" em cada exercício do treino (já abre com o nome do exercício), conversa salva, limite diário, painel do Igor com "Dúvidas na IA".
- [x] Função do servidor `assistente` (supabase/functions/assistente): prompt do Igor (docs/assistente-prompt.md) + dados só da aluna logada (perfil, treino do mês, últimos treinos, cargas, evolução). Tabela assistente_msgs (migração 005, já rodada).
- [x] Segurança: v_alunas_status agora com security_invoker (aluna não vê lista das outras; anônimo bloqueado). Migração 004 rodada.
- [ ] Igor precisa criar a chave da API da Anthropic e colar em Supabase › Edge Functions › Secrets como ANTHROPIC_API_KEY (sem ela a IA responde "ainda tá sendo ligado").

## 2026-10-23 (idiomas)
Feito:
- [x] App da aluna em 6 idiomas: português (padrão), inglês, espanhol, chinês simplificado, hindi e francês (js/i18n.js). Idioma: o que ela escolheu no app (localStorage 'idioma') → idioma do celular → português. `<html lang>` acompanha.
- [x] `t('texto em português', {vars})` com a chave = o próprio português (código continua legível), plural por idioma (`tp`), datas/números com Intl no locale (en-AU/en-IE/es-MX respeitam a região do celular), decimal com vírgula ou ponto conforme a língua.
- [x] Traduzido: entrada, login, 1º acesso/senha, Início, Treino, sessão (bi-set → superset/biserie, descanso, cronômetro, avisos de fim do descanso), confirmação de encerrar, feedback, card do app e do story (imagem), Pontos, Evolução (registro do mês), Perfil, Vídeos, Tira-dúvidas (sugestões, saudação, erros), anamnese inteira (perguntas e opções; o valor salvo no banco continua em português), toasts e erros, PDF.
- [x] Seletor com bandeira + nome nativo no Perfil (card "Idioma") e botão pequeno no canto da entrada/login; trocar re-desenha a tela atual na hora.
- [x] Fontes: pilha com Noto Sans / PingFang SC / Microsoft YaHei / Noto Sans Devanagari / system-ui (nada baixado); entrelinha maior em hindi e chinês; abas com reticências se precisar; botões quebram linha em vez de estourar.
- [x] IA: o app manda `idioma` pra função `assistente`; fora do português ela acrescenta no system "responda sempre em <língua>". Erros da função (IA desligada, limite, pausada) traduzidos no app pelo código do erro.
- [x] Teste novo tests/idiomas.mjs: percorre as telas nos 6 idiomas em 360px, falha com erro de página/console, texto sem tradução, frase da interface em português sobrando ou algo estourando a largura. Testes antigos rodam com locale pt-BR fixo.
Ficou de fora / pendente:
- [ ] Publicar a função `assistente` (supabase/functions/assistente/index.ts) pra IA responder no idioma da aluna. Sem publicar, o app funciona; a IA só continua respondendo em português.
- [ ] Conteúdo do Igor continua em português: nomes de exercício, dicas, reps escritas ("1 min cada lado"), recados, nomes dos treinos/programas, desafio do mês e respostas do Igor. A busca de vídeos procura pelos nomes em português.
- [ ] PDF em chinês e hindi sai em inglês (a fonte do PDF só tem alfabeto latino; embutir fonte custaria vários MB).
- [ ] Peso em kg e medidas em cm em todos os idiomas (alunas dos EUA podem querer lb/in).
- [ ] Painel do Igor (admin.js) e notificação push do servidor continuam só em português.
- [ ] Revisão das traduções por falante nativo (principalmente hindi e chinês) quando tiver aluna nessas línguas.

## 2026-10-24 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~47 únicos)
Pontos por aluna (resumo):
- Júlia (iniciante, iPhone 390): treino esquecido registrado virava 840 min e mudava de dia; começar programa com treino pausado apagava o treino (botão laranja = descartar); Início dizia "Treino de hoje: B" depois de treinar; nada dizia qual peso usar na 1ª vez; "Iniciar treino" escondido embaixo das abas; tocar no nome abria carga vazia em vez de "como fazer"; busca não entendia perna/bumbum/barriga/braço; pop-up "Treino em andamento" sem tradução; Pontos se contradizia sobre o print e não dizia quanto falta; "24 De Out." e gráfico de treinos parecendo data.
- Carla (Android lento, CPU 4x): começar outro treino com um pausado jogava fora as séries; pirâmide mostrava 22/25/28 mas salvava vazio; 1122 kg aceito e virava "Última" sem jeito de apagar; sem sinal o histórico dizia "sem registro"; toque duplo desfazia a série; bi-set obrigava a rolar a cada série; exercício trocado perdia sugestões e sumia de Minhas cargas; Minhas cargas sem progressão; drop set/faixa de reps registrados errado; corrigir pelo "Anterior" não atualizava a "Última" e Enter não pulava de campo.
- Márcia (zoom 130%): editar anamnese obrigava a passar pelas 16 perguntas; botões quebrando no meio ("DEPOI/S", "AGACHA-MENTO"); fonte grande do celular não mudava nada e textos de 11-13px; chave e campos < 44px; "Sair" sem perguntar colado no "Chamar o Igor"; pergunta de saúde sem avisar que é múltipla e "Nenhuma" escondida; "Esqueceu a senha?" minúsculo colado no "Assinar"; selo "🔥 10 SEMANAS" vazando e aba "Evol…"; "1exerc.", "10sem.", "basal"; aviso cobrindo o descanso e passando de tela.
- Renata (mãe, Personalizado): mesmo bug do treino esquecido (790 min, dia errado, sem "Continuar"); tempo contava com o app fechado/escondido; desafio/sequência/registro do mês em horário de Londres (treino às 22h caía no mês seguinte e gastava os +80 do mês seguinte); "Batido! +200 pts" sem os pontos entrarem; duas abas apagavam séries uma da outra; Igor conseguia "responder" em branco; no demo o feedback não chegava ao painel; 1ª foto aparecia como "Antes" e sumia ao recarregar no demo; descanso que acabou com a tela apagada não deixava sinal.
- Bia (rede ruim): 4G lento no fim gravava as séries 2x e dizia "sem internet"; salvamento atrasado da Evolução puxava ela do treino e quebrava a página; tira-dúvidas travava em "Carregando conversa…" e perdia a conversa sem sinal; app baixava ~470 KB a cada abertura (painel do Igor e demo junto); 1ª abertura no 3G com 55 s de logo parado; vídeo sem sinal abria tela cinza e tocava em loop gastando dados; prancha mostrava "descanso 20s" mas não descansava e gravava reps inventadas; PDF sem progresso e programas sem PDF; registro do mês sem sinal perdia as 3 fotos; programa extra de 1 min contava como treino inteiro.
Corrigido e no ar:
- [x] Treino esquecido: "Registrar o que fiz" guarda o dia em que ela parou; voltar pro treino não soma a noite nem o tempo parado no feedback; nova opção "Continuar o treino".
- [x] Começar outro treino com um pausado: "Registrar o X e começar este" (registra de verdade) / "Voltar pro X" / "Descartar" discreto; textos traduzidos; botão "Iniciar o Treino B" (ou "Recomeçar do zero" se for o mesmo).
- [x] App escondido ou fechado mais de 5 min não conta no tempo do treino (avisa "você ficou X min fora"); fechar o app no meio vira pausa a partir do último toque.
- [x] Fuso do celular em tudo que é dia/mês: desafio, sequência, gráfico, registro do mês (+80 no mês certo), ref do story, data máxima da anamnese, plano/desafio do mês no banco, "treinaram hoje" do painel.
- [x] Desafio batido mostra "Batido! 🎉" e só fala "+200 pts" quando os pontos entraram (migração 006 dá os pontos).
- [x] Duas abas no mesmo treino: a mais recente vale nas duas (nenhuma apaga série da outra); terminar/descartar numa fecha na outra.
- [x] Séries do treino substituem as que já estão no banco: reenvio da fila nunca duplica; 4G lento diz "internet lenta", não "sem internet".
- [x] ✓ sem digitar grava no campo o número sugerido (kg da pirâmide por série ou última carga, e as reps da meta): o que aparece é o que fica salvo; série de tempo não inventa reps.
- [x] Carga absurda (>400 kg ou 2,5× a última) pergunta "Confere a carga"; tocar no campo seleciona o número (12 não vira 1122); histórico com ✕ pra apagar um registro errado.
- [x] Toque duplo não desmarca; desmarcar avisa "Série N desmarcada"; rola sozinho até a próxima série (bi-set) e depois do descanso; Enter do teclado pula pro próximo campo; corrigir série já feita atualiza a "Última".
- [x] Exercício trocado busca as cargas por série da última vez; Minhas cargas inclui as trocas e exercícios fora do plano, agrupa por Treino A/B/C/D, mostra a última carga e ↑/↓; os sem registro ficam num "ver N exercícios"; histórico com mini-gráfico e as séries do dia (22 · 25 · 28 kg); sem sinal mostra a carga guardada no celular.
- [x] 1ª vez no exercício: "Escolhe um peso que dá pra fazer todas as reps com folga… Halter: anota o peso de um."
- [x] Prancha/tempo com descanso: descanso abre depois da série.
- [x] Início: "Treino de hoje feito ✓ · próximo é o B" depois de treinar; selo Personalizado também na Início; data "Sábado, 24 de out.".
- [x] Aba Treino: "Iniciar treino" fixo acima das abas; tocar no exercício abre a ficha (séries, explicação, dica, "Ver como fazer", cargas).
- [x] Vídeos: busca entende perna, coxa, bumbum, bunda, barriga, braço, ombro, peito, alongar; sem sinal avisa na lista e o vídeo mostra "precisa de sinal" + dica (sem tela cinza); economia de dados/3G: vídeo sem autoplay/loop.
- [x] Pontos: "Não precisa mandar comprovante dos treinos", quanto falta pro próximo prêmio e em cada um, até quando vale o trimestre, Strap explicado.
- [x] Card do fim: "3 exercícios", "10 semanas seguidas"; Perfil: "Você gasta uns X kcal por dia (parada, sem treinar: Y)"; texto da senha muda depois que ela já trocou.
- [x] Evolução: número de treinos em cima da barra e só o mês embaixo; com uma foto só ela aparece como "Sua 1ª foto" e o outro quadro "Daqui a 1 mês"; salvar com tempo limite e sem puxar ela de outra tela; sem sinal guarda fotos e medidas no celular (IndexedDB) e a fila envia (e dá os +80) quando voltar; página não quebra se saiu da conta.
- [x] Anamnese: editar pelo Perfil abre direto no "Tá tudo certo?" (toca só no que quer mudar, "falta responder" destacado, voltar do celular fecha); saúde avisa múltipla escolha, "Nenhuma" em primeiro e caixinhas ☐/☑; botões fixos no rodapé do pop-up.
- [x] Leitura/toque: tamanhos em rem (seguem a fonte grande do Android com meta text-scale e do iPhone com -apple-system-body), mínimos 13-14px (abas, pills, rótulos, cabeçalho das séries, fotos), chave 72×44, campos 44px, pills 44px, link do WhatsApp no chat 44px; palavras não quebram no meio; topo quebra linha em vez de vazar o selo; abas com fonte condensada e largura pelo texto ("Evolução" inteiro até 320px); notas 0-10 em 4 colunas em tela muito estreita.
- [x] Sair pergunta antes e fica separado do "Chamar o Igor"; login com "Esqueci minha senha" grande e "Assinar" em outra linha; e-mail vazio/incompleto avisa embaixo do campo (não manda link pra e-mail errado).
- [x] Avisos: somem ao trocar de tela e ao abrir o descanso; descanso que acabou com a tela apagada mostra na volta "Descanso acabou há N min" fixo até ela tocar; voltar do celular no treino diz "Toca em Continuar pra voltar".
- [x] Tira-dúvidas: conversa guardada no celular aparece na hora (sem sinal também), enviar funciona antes do banco responder, tempo limite de 25 s.
- [x] Dados: service worker cache-first de verdade (não baixa de novo a cada abertura; versão nova só quando o sw muda); painel do Igor, demo, fotos-guia e ícone grande fora da 1ª carga (painel carrega só pro Igor); "?demo" abre sem sinal.
- [x] 1ª abertura lenta: depois de 4 s o splash diz "Carregando… internet lenta. Só demora assim na 1ª vez."
- [x] PDF: "Gerando PDF… (na 1ª vez demora um pouco)"; programas extras com botão de PDF próprio; linha "Carga (kg): ___ ___ ___" pra anotar no impresso.
- [x] Painel: resposta vazia é barrada. Demo: feedback dela chega no painel e a resposta do Igor volta pra ela; foto do demo não some ao recarregar.
- [x] Traduções das ~75 frases novas nos 5 idiomas (teste de idiomas passa), cache v12, teste novo tests/rodada-2410.mjs.
Pendente:
- [ ] Rodar supabase/migracao-006-desafio-do-mes.sql (gatilho dá os +200 do desafio, mês no fuso de SP). Sem ela o app só mostra "Batido! 🎉".
- [ ] Programa extra de 1 min conta como treino inteiro (desafio, meta, +50): regra de pontos é decisão do Igor.
- [ ] Drop set ("10 + 4+4+4") com kg de cada queda: precisa de coluna nova no banco (ex.: series.quedas jsonb) — decisão/migração com o Igor.
- [ ] Capa do PDF preta (gasta tinta se imprimir): visual da marca é decisão do Igor (dá pra fazer uma versão "pra imprimir" clara).
- [ ] i18n.js inteiro (6 idiomas, ~35 KB com gzip) ainda vem junto: agora só baixa uma vez (cache-first); separar por idioma fica pra quando tiver aluna fora do português.
- [ ] SUSPEITA (não reproduzida): data de nascimento no calendário nativo abre no ano atual no iPhone/Android antigo.
- [ ] Bi-set: esconder dica/botões atrás de "mais" pra encurtar a tela (por ora a tela rola sozinha até a próxima série).
- [ ] Seguem pendentes de antes: migração 004 (se ainda não rodou), chave da IA, publicar função assistente, Kiwify, WhatsApp, fotos dos prêmios, vídeos.

## 2026-10-25 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos + menores, ~50 únicos)
Pontos por aluna (resumo):
- Júlia (iniciante, iPhone 390): último exercício (HIIT opcional) sem botão de terminar e a chave prometendo "o próximo"; "Boa, registrado! 7 de 8" fazendo tudo menos o opcional; "🔥 0 SEMANAS" pra aluna nova; Evolução ignorava o peso da anamnese; quadros de foto vazios pareciam botão e não faziam nada; "FORTALECI/MENTO" quebrado; "Ver como fazer" sem vídeo = beco sem saída; programa sem mostrar os exercícios antes; textos de carga confusos e instrução da aba Treino no rodapé; pontos com "pode trocar!" em dois prêmios + "faltam 560"; selo "1" das respostas não sumia; ✕ do cronômetro descartava sem avisar.
- Carla (Android 360, CPU 4x): toque duplo na chave pulava o exercício seguinte e marcava como feito; voltar do Android no pop-up "pela metade" travava todos os "Iniciar"; bi-set sumia quando o Igor republicava o treino; série de pirâmide abandonada virava a "Última" (parecia que a carga caiu); Minhas cargas só lia o celular (celular novo = vazio); ↑/↓ diferente entre Minhas cargas e histórico; "? Dúvida" no descanso matava o cronômetro; sugestão do tira-dúvidas estourando a tela; tri-set não existia; série 1 do A2 marcada sem kg ficava vazia; histórico sem as reps.
- Márcia (zoom 130%, 288 px): tira-dúvidas estourando e encolhendo a página; nascimento 2024 aceito e kcal calculadas; Minhas cargas "sem registro" com registro; media de 340 px encolhia o cabeçalho das séries; sono/estresse ambíguo; gravidez já vinha "Não"; painel do Igor estourando com zoom, "atenção/aviso" só por cor, "1 alunas"; barra do treino andava ao pular, "Pular" com dois sentidos, sugestão parecia digitada; gráfico de cargas sem números e "↑2" sem kg; título quebrado, placeholder da senha cortado, Strap/Elástico confusos.
- Renata (mãe, Personalizado): fotos do mês sumiam ao tocar "voltar" enquanto salvava (erro de página); cardio de 20 min apagado por um "voltar"; cardio com a tela apagada descontado do tempo; "? Dúvida" no descanso matava o descanso; avisos ("Treino pausado", "Respondido ✓", "guardado no celular") sumiam antes de aparecer; descanso acabado com a tela apagada aparecia como "agora" e apagava o "ficou X min fora"; nota 2 / esforço 10 sem texto não chegava ao Igor; dor no meio do treino sem caminho até o Igor; bônus da semana em horário de Londres; registro do mês tudo-ou-nada (fotos escolhidas sumiam).
- Bia (rede ruim, 360): cardio interrompido não registrava nada e o "30s forte / 30s leve" não tinha aviso; 1ª abertura baixava tudo 2× (~917 KB); story PNG de ~560 KB; PDF com "Carga (kg)" em exercício sem peso e "Como usar" falando de pirâmide na Mobilidade; página do PDF órfã sem título; story com "1 sem."; pop-up com nome do programa 4×; tira-dúvidas sem sinal perdia a pergunta; treino em casa pedindo peso; busca não entendia casa/sem aparelho/cardio.
Corrigido e no ar:
- [x] Cardio/exercício de tempo: voltar e ▾ só minimizam (barra no rodapé, toca pra abrir); "Já fiz" no meio registra os minutos feitos ("Registrei 12 min de 20 min"); HIIT "30s forte / 30s leve" alterna FORTE/LEVE com apito; tempo de cardio com a tela apagada conta no relógio do treino.
- [x] Chave "concluído" travada contra toque duplo (não pula nem marca o próximo).
- [x] Voltar do celular em qualquer pergunta (pela metade, nenhuma série, apagar, sair) cancela de verdade: nada trava, nada é descartado; botão "Iniciar o Treino D" volta com o texto certo.
- [x] Pop-up "pela metade" com nome curto ("Base 1") e botões curtos ("Registrar e começar este" / "Voltar pra ele" / "Descartar e começar este").
- [x] "? Dúvida" no meio do treino abre o tira-dúvidas sem pausar e sem matar o descanso (fica minimizado); na volta continua de onde estava. Da ficha (aba Treino) vai com o contexto certo e fecha a ficha.
- [x] Fotos do mês: arquivos lidos antes de salvar (voltar durante o "Salvando…" não perde nada, sem erro); fotos escolhidas ficam guardadas no celular até salvar (cancelou/fechou, estão lá); quadros vazios da Evolução abrem o registro; "+ 📷" nos manequins.
- [x] Avisos não somem mais ao trocar de tela (0,7 s de tolerância + ordem certa): "Treino pausado", "Respondido ✓", "guardado no celular", "Enviado!".
- [x] Descanso que acabou com a tela apagada: aviso fixo "acabou há N min" sem apito, junto do "você ficou X min fora".
- [x] Último exercício: botão "✓ Finalizar treino" e chave "É o último: marca que eu fecho o treino"; "Pular exercício" / "Pular descanso"; barra segue os exercícios feitos; feedback conta só os obrigatórios ("7 de 7 + opcional", "Mandou bem!").
- [x] Bi-set no editor do painel: coluna "bi N" (e "bi-set com o N" na dica) lida e escrita, não some ao republicar.
- [x] Tri-set: cadeia A1/A2/A3 num passo só, descanso só depois do último.
- [x] Cargas: "Última" = dia completo mais recente (dia que parou no meio aparece como "parcial (1 de 3)" e não vira referência); mesmo critério (série mais pesada) no treino, histórico e Minhas cargas; Minhas cargas vem do banco (celular novo não perde nada) com "+2 kg/−2 kg"; histórico com número em cima de cada barra, data embaixo, "kg×reps" de cada série; série marcada sem kg no bi-set recebe o kg digitado depois.
- [x] Nota ≤ 4 ou esforço ≥ 9 sem comentário chega no painel com selo "nota baixa"/"esforço no limite"; comentário com dor ganha selo "dor"; botão "⚠ Senti dor" no exercício já escreve "Senti dor no X." no recado do fim.
- [x] Anamnese: nascimento só entre 14 e 90 anos ("Confere o ano"), calendário já abre na faixa certa; kcal não calculadas com idade impossível; gravidez começa sem resposta; sono/estresse com texto em cada opção.
- [x] Leitura/zoom: tira-dúvidas sem estourar (sugestões quebram linha); cabeçalho das séries não encolhe mais em tela estreita; títulos de programa sem quebrar palavra (letra se ajusta); "Treino A · Bi-set" no topo; sugestão em itálico; placeholder "6 ou mais"; painel do Igor com botões de 44 px embaixo do nome, selos "7+ dias / 4-6 dias", plural certo.
- [x] Início sem "🔥 0 semanas"; Evolução usa o peso da anamnese como ponto de partida; Perfil com selo só de resposta nova e como responder ao Igor; aba Treino com a instrução no topo; textos de carga reescritos.
- [x] Ficha sem vídeo: "O vídeo desse ainda tá sendo gravado" + "Tirar dúvida da execução com a IA"; programa extra lista os exercícios (com ficha) antes de iniciar.
- [x] Pontos: "Você já pode escolher um prêmio", "Faltam N pts pra Luva", "dá pra trocar" em cada um, sem prometer regra de troca.
- [x] Treino em casa/programas: botão "Sem peso (peso do corpo)" por exercício (fica lembrado), sem a dica do halter; busca de vídeos entende casa, sem aparelho, peso do corpo, cardio, hiit.
- [x] Tira-dúvidas: pergunta vira rascunho guardado; sem sinal fica no campo e, se pediu cardio, mostra o HIIT do treino dela; erro devolve a pergunta pro campo.
- [x] Dados: 1ª instalação reaproveita o que a página baixou (não baixa 2×), capas dos programas fora do pacote inicial; story em JPEG (~90 KB em vez de ~560 KB) com "exercícios"/"semanas seguidas" por extenso e nome curto do programa.
- [x] PDF: mesma regra de "sem peso" do app (sem "Carga (kg)" em Dead bug, Mini band, Gato-camelo…); "Como usar" só com o que existe no treino; página nova repete "Treino D (continuação)".
- [x] Pendentes antigos resolvidos: bi-set com "Dica e opções ▾" (tela mais curta); calendário do nascimento abre na faixa de idade certa.
- [x] Traduções das ~60 frases novas nos 5 idiomas; cache v15; teste novo tests/rodada-2510.mjs; rodada-2410 ajustado aos textos novos.
Pendente:
- [ ] Rodar supabase/migracao-007-semana-no-fuso.sql (+100 da semana no fuso de SP; também acrescentada no fim do schema.sql). Sem ela, treino de domingo à noite pode não dar o bônus.
- [ ] Pontos zeram no fim do trimestre? Trocar um prêmio gasta os pontos? Regra do Igor (o app só diz "o Igor te explica").
- [ ] Registro do mês com só 1 ou 2 fotos (e os +80 só com as 3): regra de pontos do Igor; por ora as fotos escolhidas ficam guardadas até completar.
- [ ] Pergunta do tira-dúvidas feita sem sinal não sai sozinha quando o sinal volta (fica no campo pra ela tocar ➤): envio automático precisaria de fila no servidor.
- [ ] Dica do Igor repete a explicação da pirâmide em alguns exercícios ("Sobe a carga a cada série"): texto do treino é do Igor.
- [ ] Seguem pendentes de antes: migrações 004 e 006 (se ainda não rodaram), chave da IA, publicar função assistente, Kiwify, WhatsApp, fotos dos prêmios, vídeos, drop set por queda (coluna nova), capa do PDF clara, i18n por idioma, Treino em casa sem treinos (dado do Igor).

## 2026-10-25 (rodada extra pedida pelo Igor: IA tira-dúvidas ligada, cardio de 20 min, 6 idiomas · 5 críticas, 50 pontos, ~40 únicos)
Pontos por aluna (resumo):
- Júlia (iPhone 390, pt): respostas do demo: "dor no peito e falta de ar" recebia "segue com carga menor"; "dormi"/"adorei" viravam dor; medo/iniciante e "perder peso" recebiam "sobe pra 30 kg"; botão de cardio só preenchia o campo e vinha "Boa pergunta!"; chips genéricos apagavam a pergunta do "? Dúvida"; sem como voltar pro treino e aba Início pausava; limite de perguntas apagava o texto e gravava a recusa como resposta; 4 dos 7 chips sem resposta; prompt do servidor (nome, masculino, tom, emergência sem 192, app desatualizado, promete encaminhar, última carga diferente do app); recarregar tirava do chat e logout deixava a conversa no celular.
- Carla (Android 360, CPU 4x, espanhol): recarregar no meio do HIIT apagava o cardio; 1 série contava como "exercício feito"; botão laranja do pop-up registrava treino quase vazio; Minhas cargas usava o dia parcial; sequência sumia toda segunda; apito igual pro forte e pro leve, sem segundos do intervalo; "Já fiz" no HIIT final fechava o treino e o aviso cobria o Enviar; cardio do fim sem cronômetro; IA demo não entendia "dolió/duele"; "DESAFIO DO MÊS" em português, "atención: atenção", datas/sinais misturados, histórico quebrando "× / 10".
- Márcia (zoom 130%, pt e fr): escolha do treino da semana estourava a tela e não confirmava; tocar de novo no ▶ zerava o cardio; "Finalizar" com cardio rodando jogava fora os minutos; "FORTE/LEVE" pequeno e cinza, sumia minimizado, "+15s" em destaque; não ficava claro que o chat é uma IA; botão de cardio não entregava; francês com "?" e "min" sozinhos na linha; fonte grande + francês cortando abas e prêmios; chat: Enter sem aviso durante a espera, campo curto, ➤ sem texto; "Senti dor no/na", desmarcar sem aviso, dor escondida no fim.
- Renata (mãe, inglês): respostas perigosas do demo; dor anotada se perdia ao descartar treino sem série; dor em inglês sem selo no painel; sair antes da resposta sumia com a pergunta; IA lenta > 25 s duplicava a conversa; aba Treino a partir do chat pausava sem avisar; botão de cardio sem cronômetro; "Senti dor" escondido no bi-set; riscos no prompt (HIIT com dor/pós-parto, contexto da tela nas instruções, inventar regra de pontos, plano básico); sem limpar conversa; dor contada à IA sem selo pro Igor.
- Bia (rede ruim, zh/hi): erro do servidor virava "resposta" e apagava a pergunta; sair durante a espera estragava o rascunho; atalhos apagavam o rascunho; cardio sem sinal não aparecia em zh/hi; cardio sem sinal empilhava bolhas e não tinha como começar; 24 s olhando os pontinhos com o sinal caído; falhas sujando a conversa; sessão vencida dita como "internet"; chat baixando a conversa inteira a cada abertura; PDF em inglês sem aviso; "ABDÔMEN 1做了一半", "10 周连续".
Corrigido e no ar:
- [x] Tira-dúvidas refeito: a pergunta fica guardada no celular na hora do envio (saiu e voltou, está lá com os "…"); a resposta que chega depois aparece na tela atual; erro do servidor não vira resposta nem fica na conversa (aviso + "↻ Tentar de novo"); sinal que cai interrompe na hora; depois de 8 s "Internet lenta…"; sem duplicar por demora; sessão vencida diz "entra de novo"; limite do dia trava a barra com aviso e não apaga o texto; Enter durante a espera avisa "espera a resposta"; rascunho só sai se foi ele que foi enviado (sugestão/atalho não apaga); campo cresce até 40% da tela; botão "Enviar ➤" com texto; conversa nova abre do topo; saudação "sou a IA do time (um robô, não sou o Igor)" e selo "🤖 IA" em cada resposta; conversa baixada do banco no máximo a cada 5 min; recarregar volta pro chat; sair da conta apaga conversa/rascunho/cargas do celular.
- [x] "? Dúvida" do treino: sem as abas (não pausa sem querer), "‹ Voltar pro treino" fixo no topo, sem chips genéricos por cima da pergunta, sem oferecer outro cardio no meio do treino.
- [x] Cardio de 20 min: o botão do fim do treino já envia; a resposta traz "▶ Começar cardio de 20 min" que abre o cronômetro do app (30s forte / 30s leve, minimizar, tela apagada, "Já fiz" registra os minutos); sem sinal oferece o mesmo botão (pt, en, es, fr, zh, hi); o botão some se ela já fez o HIIT ou o cardio.
- [x] Cronômetro de cardio: recarregar/fechar no meio continua de onde estava (minimizado); tocar de novo no ⏱ só abre; "Finalizar", "Pausar" ou sair com ele rodando registram os minutos feitos; "Já fiz" nos 10 primeiros segundos conta inteiro, no meio registra mm:ss; no último exercício fica na tela (não fecha o treino sozinho); fase "FORTE! · 12s / LEVE · 29s" grande, anel muda de tom, barra minimizada mostra a fase; apito diferente (forte: 3 agudos; leve: 1 grave longo); "✓ Já fiz" em destaque e "+15s" discreto; um só AudioContext.
- [x] Respostas do demo: emergência primeiro ("Para o treino agora… 192"), dor por palavra inteira em 6 idiomas (dolió/duele/pain/douleur/疼/दर्द), medo/iniciante, alimentação → nutricionista, cardio, búlgaro, musculação ou cardio primeiro, resultado; carga só com "subir/aumentar"; genérica sem jargão.
- [x] Prompt do servidor (SOBRE_O_APP + regras do app): fala com ela no feminino, é a IA do time e não o Igor, tom do Igor em português, emergência = "Para o treino agora" + 192, sem HIIT com dor/lesão/gestação/pós-parto, não inventa regra de pontos, não promete pesquisar/encaminhar, botões atuais do app (ficha, ✓/⏱, Senti dor, Chamar o Igor, Já fiz, Sem peso), plano "Mensal" (o básico não parece inferior), contexto da tela vai junto da pergunta (não nas instruções), última carga = a série mais pesada do último treino (igual ao app), resposta gravada 1 ms depois da pergunta, mesma pergunta em até 2 min não gasta outra.
- [x] Senti dor: "Anotei: dor em X" + orientação; "Dor desmarcada"; no bi-set "Dúvida" e "Senti dor" ficam fora do "Dica e opções"; encerrar sem série oferece "Avisar o Igor da dor e encerrar"; feedback mostra "⚠ Você anotou dor em X" no topo e o recado vai com "⚠ dor: X" em português; painel marca "dor" em 6 idiomas e também nas perguntas da IA.
- [x] Progresso honesto: "N de M exercícios feitos", barra, card e botão Continuar contam só exercícios completos; pop-up "pela metade" com menos de 30% feito deixa "Voltar pra ele" em destaque e mostra "Registrar (1 de 20 séries)".
- [x] Dia parcial não passa por cima da última carga no celular; sequência de semanas conta a partir da semana passada enquanto a atual não tem treino.
- [x] Semana flexível: cabe em 288 px, confirma "Semana começa pelo Treino C ✓" e tem "trocar".
- [x] Idiomas: francês com espaço que não quebra antes de ? ! : ; e número grudado na unidade (40 min, 30 s, 25 kg) em todos; "Desafio do mês" traduzido; "atención: atenção" sem repetir; zh "ABDÔMEN 1 做了一半" e "10 周连续训练"; PDF em zh/hi avisa "(English)".
- [x] Leitura: abas com ícone grande e só o nome da aba atual abaixo de 300 px; prêmios sem cortar com fonte grande; sinal "−" igual em todo lugar; datas "6 de out."; histórico sem quebrar "28 kg × 10"; aviso do feedback no topo (não cobre o Enviar); "Treino pausado. Tá tudo salvo: é só tocar em Continuar."
- [x] Traduções das frases novas nos 5 idiomas; teste novo tests/rodada-2510b.mjs; cache v16 (datas no chat também).
Pendente:
- [ ] Publicar a função `assistente` de novo (supabase/functions/assistente/index.ts mudou: regras do app, emergência/192, última carga, anti-duplicação). Sem publicar, o app funciona, só a IA continua com o prompt antigo.
- [ ] Identidade escrita pelo Igor no prompt ("Assistente Virtual da Consultoria iSousa", texto no masculino "aluno"): é texto do Igor; as regras do app já pedem feminino e "IA do time", mas o nome da consultoria é decisão dele.
- [ ] Apito forte/leve com a tela apagada no Android: o celular congela o app; só o aviso do fim do cardio chega (precisaria de Web Push, fase 2).
- [ ] Botão "limpar conversa": apagar do banco também tira as perguntas do painel "Dúvidas na IA" do Igor — decisão dele (as datas nas mensagens já entraram).
- [ ] Cardio de 20 min avulso conta como treino (+50, desafio, semana), igual aos programas extras: regra de pontos do Igor.
- [ ] Seguem: migração 007 (e 004/006 se ainda não rodaram), Kiwify, WhatsApp, vídeos, fotos dos prêmios, drop set, regra de troca dos pontos.

## 2026-10-26 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~46 únicos)
**Júlia (23, iniciante, iPhone):** pular tudo e "Já fiz" no HIIT fechava o treino e gravava 20 min não feitos; card "1 exercício" com 1 série de aquecimento; "Faltam 6" com "0 de 8" atrás; vídeo em gravação sem botão de saída; +15s laranja no descanso; "Ver execução" escondido no bi-set; cronômetro de lado sem "lado 1/2" nem pausa; jargão na lista; "Halter" em máquina; Início mandando treinar com a semana fechada.
**Carla (34, Android lento):** chave com 1 série marcada jogava fora as outras; "40kg"/"12+4+4" sumiam (NaN no histórico); aparelho ocupado sem ir direto e "concluir" caindo no já feito; toque duplo atravessando o descanso; celular no bolso no descanso descontava tempo; séries atrasadas abrindo descanso; 2× voltar perdia o descanso; sem diário nem +/− série; "1ª vez" depois de marcar, sem recorde, voltar repetindo tela.
**Márcia (52, fonte grande):** três contagens diferentes; anamnese de saúde que ninguém via; aviso cobrindo o "Fechar"; 1º acesso sem saída; senha com máscara; +15s laranja; contraste de bordas/sugestões; título de programa que não crescia; ▶ prometendo vídeo; "2×1:00", "kg×reps", datas misturadas, erro de data vago, sugestões apagadas, fresta da barra do chat.
**Renata (29, mãe, Personalizado):** cronômetro acabando escondido contava o tempo fora e fechava o treino; "Boa, registrado!" antes de enviar; foto HEIC travava em "Salvando…"; treino parado no 1º exercício virava "feito" e pulava o B; Igor respondia sem ver o comentário, sem ver que foi parcial e sem poder editar; pontos sem limite no banco; treino de domingo terminado na segunda; demo apagando fotos e dando +80 duas vezes; "pausado há pouco" parado.
**Bia (19, celular velho, sinal ruim):** boot pendurado com 4G travado; fonte do Google travando a abertura; fila offline subindo na conta de outra pessoa; "Sair" sem sinal virando "Conta sem perfil"; fila parada mesmo online; item ruim travando a fila; PDF quebrado depois de 1 toque sem sinal (erro em inglês); story que não fazia nada quando o compartilhar falhava; Pontos/Perfil 10 s; página do PDF só com o HIIT.

### Corrigido
- [x] Fila com dono (aluna_id do celular): não sobe na conta de outra; Sair avisa o que não subiu; treino pausado guardado pra dona (`sessao@id`).
- [x] Sair sem sinal limpa a sessão do celular (signOut local); sem perfil e sem rede: "Sem internet pra carregar sua conta" + tentar de novo.
- [x] Abertura com 4G travado: com perfil guardado abre em até 4 s; splash não diz mais "só na 1ª vez" pra quem já usa; fonte do Google não bloqueia mais a página.
- [x] Fila tenta na hora (com sinal), a cada 45 s e ao voltar pro app; erro do banco (id antigo do treino) reenvia sem os ids e segue pros próximos.
- [x] Último exercício nunca fecha sozinho: se faltou algo, pop-up "Faltam N"; com o app escondido fica na tela. "Já fiz" nos primeiros 10 s pergunta "Já tinha feito?".
- [x] Mesma conta em todo lugar: "X de 7 exercícios feitos + opcional", "Faltam N (M pela metade)", card com exercícios completos ("Treino registrado · N séries" se nenhum completo).
- [x] Chave com séries pela metade pergunta "Fiz todas, marcar / Só as que marquei"; chave já ligada avança (não desliga); concluir vai pro próximo que falta (pulado: avisa).
- [x] Lista 1 2 3… no topo do treino pra ir direto (aparelho ocupado); "+ série / − série".
- [x] kg com letra vira número na hora; reps "12+4+4" salvas como 20.
- [x] Cronômetro de exercício que acaba com o app escondido: tempo fora descontado e aviso "acabou há N min"; celular no bolso no descanso conta até o fim do descanso + 3 min.
- [x] Pausar/voltar 2× não perde o descanso (volta minimizado no Continuar).
- [x] Feedback: "Boa! Falta só enviar"; Início mostra "Falta enviar · Enviar agora"; depois de 2 h registra sozinho com o que ela marcou.
- [x] Foto que não abre (HEIC): avisa na hora, não guarda no rascunho, nunca trava em "Salvando…".
- [x] Treino parado com menos da metade: não vira "Treino de hoje feito"; Início oferece repetir ou "seguir pro próximo".
- [x] Treino pausado de um dia e terminado no outro conta no dia da maioria das séries (card com a data certa).
- [x] Descanso: "Pular descanso" em destaque, +15s discreto; toque duplo ignorado ao abrir/fechar; marcar séries atrasadas logo após pular não abre outro descanso.
- [x] Cronômetro de lado: "Lado 1 de 2 / Lado 2 de 2", botão "▶ 1 min cada lado"; pausar no cronômetro de exercício.
- [x] Sessão: Ver execução, Dúvida e Dor sempre à vista; dica e trocas em "Dica e opções" (séries sobem na tela); "1ª vez" some depois de marcar; halter x máquina; dica do ⏱ só no começo.
- [x] Lista do treino explica pirâmide/drop/bi-set; sem vídeo = botão "i" que abre a ficha (com IA); vídeo em gravação tem "Tirar dúvida com a IA" e "Chamar o Igor no WhatsApp"; links de WhatsApp na busca e nos prêmios.
- [x] Recorde comemorado no card; cardio de 20 min não é oferecido quando nada foi completado; Início com semana fechada diz "só se quiser treinar a mais".
- [x] Aviso (toast) sobe pro topo com pop-up aberto; "exercício ✓" some em 2,5 s.
- [x] 1º acesso: "Não é você? Sair", WhatsApp do Igor, "a mesma de cima"; login com senha "(62) 99999-0000" tenta só os números; dica da senha inicial embaixo do campo.
- [x] Contraste: bordas dos campos/opções e sugestão em itálico acima de 3:1/4,5:1; sugestões do tira-dúvidas com contorno; títulos de programa em rem; barra do chat colada nas abas medidas.
- [x] Histórico "22 kg, 12 vezes"; datas iguais no gráfico e na lista; erro da data de nascimento diz o que fazer.
- [x] Anamnese com pressão/coração/diabetes/cirurgia/gravidez: orientação na hora (liberação médica antes de HIIT); painel com selo "⚠ saúde" e botão "ficha" com as respostas; IA do demo responde isso antes da regra do cardio.
- [x] Painel: Responder mostra aluna, treino, nota e comentário; "X de Y exercícios · N min" e selo "parou no meio"; editar resposta.
- [x] Evolução › Meus treinos (diário com as séries de cada dia).
- [x] PDF: import que falhou sem sinal tenta de novo, sem erro em inglês; HIIT opcional não ganha página sozinho.
- [x] Story: compartilhar que falha (não cancelado) baixa a imagem; "Gerando imagem…".
- [x] Pontos e Perfil carregam em paralelo e abrem com o que tem no celular em até 3 s.
- [x] Demo: corrigir a cintura no mesmo dia não apaga fotos; +80 da foto 1x por mês; "pausado há pouco" se atualiza.
- [x] Voltar do Android na aba Treino não repete a mesma tela. Cache do app v17. Teste novo: `tests/rodada-2610.mjs`.

### Pendente
- [ ] Rodar supabase/migracao-008-pontos-protegidos.sql (aluna não consegue se dar pontos pelo console; story 30/dia, foto 80/mês). Também está no fim do schema.sql.
- [ ] Treino com só 1 série marcada ainda vale +50 e conta no desafio/semana no banco (exercicios_feitos = exercícios com 1+ série): regra de pontos do Igor. O app já não chama de "treino feito".
- [ ] Resposta editada pelo Igor não volta a aparecer como "nova" pra aluna (precisaria de coluna "editada_em" no banco): decisão do Igor se vale a migração.
- [ ] Editor de treino do Igor apaga e recria os exercícios (ids novos): a fila agora se recupera, mas o ideal é atualizar no lugar (mexe no fluxo de publicar treino).
- [ ] Seguem: migrações 004/006/007 (se ainda não rodaram), publicar função assistente, Kiwify, WhatsApp, vídeos, fotos dos prêmios, drop set por queda, capa do PDF clara, i18n por idioma, regra de troca dos pontos.


### 25/10 (manual, com o Igor no Mac)
- [x] Migrações 006/007/008 + 009 (O time) + 010 (cadastro só pelo admin) rodadas em produção e conferidas.
## 2026-10-26 (decisão do Igor: só treino completo pontua)
- [x] +50, meta da semana e desafio do mês só contam treino completo (todos os exercícios obrigatórios; o HIIT opcional não precisa). Treinos de antes de 26/10 seguem a regra antiga.
- [x] App: Início conta só completos no desafio/meta; feedback avisa antes de enviar que incompleto não pontua; card mostra "incompleto: sem pontos"; Pontos diz "Vale o treino completo". O banco recebe exercicios_feitos = exercícios completos e exercicios_total = obrigatórios.
- [ ] Rodar supabase/migracao-011-so-treino-completo-pontua.sql (também no fim do schema.sql). Sem ela o banco ainda dá +50 pra treino incompleto (o app já mostra a regra nova).

## 2026-10-26 (2ª rodada automática do dia, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~44 únicos)
**Júlia (23, iniciante, iPhone):** Início "7 de 8" com treino completo; "indique uma amiga" prometia pontos sem caminho; aviso "Semana começa pelo A" cobrindo o Iniciar (1º toque perdido); "Lado 1 de 2" começando em 2:00; "anota a placa" no Leg Press/Smith e "halter" no Goblet com anilha; passeio da segunda apontando o treino do dia em cima da escolha da semana; aba Treino ignorando a escolha da semana; números da lista ≠ quadradinhos da sessão; HIIT sem explicação; story com metade vazia e "Treino A".
**Carla (34, Android lento):** card/story "TREINO FEITO" em treino incompleto (+ oferta de cardio); 🔥 subindo com 1 série; descanso apontando a série errada quando marca fora de ordem; recorde e "Última" com 29 kg × 3; "Fácil? Sobe a carga" sem bater as reps; "0 de 8" no Início/Continuar; "Recomeçar do zero" oferecendo registrar; aviso cobrindo a próxima série; sugestão da pirâmide vinda de dia parcial (suspeita); voltar do Android passando por A, B…
**Márcia (52, fonte grande):** anamnese apagando dor/peso/altura no Voltar; Evolução estourando a tela com letra grande; "+ opcional" sem ter feito o HIIT; senha de 6 espaços aceita; feedback sem dizer qual escala falta; aviso vermelho com contraste 3,3:1; fim incompleto comemorando com aviso de pontos miúdo; opções da semana sem cara de botão; abas só com ícone em 300 px; ▶ apagado nos vídeos em gravação e textos cortados.
**Renata (29, mãe, Personalizado):** ⏸ no cronômetro + Pausar marcava a série inteira; Pausar com cronômetro rodando registrava em vez de pausar; saídas de 4,5 min contavam inteiras; celular largado com a tela acesa pra sempre; tempo na "? Dúvida" não descontado; cronômetro retomado ainda "PAUSADO" e "min fora" errado; 🔥 subindo com incompleto; "‹ Pausar" sumindo ao rolar; contagens diferentes no Início; refazer 1 foto do mês exigia as 3.
**Bia (19, celular velho, sinal ruim):** atualização do app apagava PDF/capas guardados; "Gerando PDF…" travado pra sempre no 4G parado; página do PDF só com o HIIT; fonte do Google nunca guardada; Início baixando tudo a cada toque; splash eterno sem sinal ("só na 1ª vez"); story do resumo da semana sem +30; "internet lenta" quando é Wi-Fi sem internet; story demorando 8 s pra avisar; treino de academia pra quem treina em casa sem aviso.

### Corrigido
- [x] Pausar o treino com o cronômetro de exercício rodando ou parado no ⏸: congela onde estava (não marca a série); no Continuar ele volta parado com "Seu cronômetro ficou parado em 0:20". Cronômetro parado não perde tempo.
- [x] "1 min cada lado": mostra o tempo do lado (1:00 → 0:00, duas vezes); retomar volta a dizer "Lado 1 de 2"; botão Pausar não quebra linha.
- [x] Tempo fora: desconta tudo que passar de 2 min (ou do fim do descanso/cronômetro + 3 min), não só acima de 5 min; vale também na "? Dúvida" no meio do treino. Aviso: "tirei N min de tempo parado".
- [x] 10 min sem toque e nada rodando: pausa sozinho, solta a tela e não conta o tempo parado.
- [x] Card e story de treino incompleto: "Treino registrado" com "2/7 exercícios", sem oferta de cardio. Sequência 🔥 só conta semana com treino completo (igual meta e desafio).
- [x] Recorde e "Última" só com série que bateu o mínimo de reps da meta; dica "Fez as 12: tenta subir" / "Mantém o peso e busca as 15" no lugar de "Fácil? Sobe a carga". Sugestão da pirâmide vem do último dia com todas as séries.
- [x] Série marcada fora de ordem: o descanso aponta a 1ª que falta.
- [x] Contagem igual em todo lugar ("0 de 7" no Início, "Continuar (0/7)", topo "· 1 opcional" e "+ opcional ✓" só quando fez o HIIT). Lista do treino e quadradinhos com o mesmo número (bi-set "2-3", opcional "+").
- [x] "Recomeçar do zero" o mesmo treino só pergunta se apaga as séries (não grava treino pela metade).
- [x] Fim incompleto: título "Treino incompleto (1 de 7)" e aviso de pontos num card; confirmação diz "sem pontos". Feedback diz qual escala falta, rola até ela e contorna.
- [x] Anamnese guarda o que ela digitou também no Voltar, no Depois e no voltar do celular.
- [x] Senha com espaço no começo/fim (ou só espaços) recusada; campo sem maiúscula/corretor automático.
- [x] Indique uma amiga: texto honesto (ela fala o código pro Igor no WhatsApp e os +300 entram pra quem indicou).
- [x] Avisos deixam o toque passar pro botão de baixo; na sessão ficam em cima. Aviso de erro com contraste 5,6:1. "Esqueci a senha" fica na tela e lembra do spam.
- [x] Dica da 1ª vez: "Anilhas: soma das anilhas" no Leg Press/Smith/Hack e com anilha; halter só pra halter.
- [x] Segunda-feira: passeio explica a escolha da semana; iniciar um treino pela aba Treino vira o começo da semana (com aviso); repetir treino pela metade vale também na semana escolhida.
- [x] HIIT explicado na lista e na sessão. Voltar do Android na aba Treino sai da aba.
- [x] Evolução/abas com letra grande em 300 px sem estourar; abas sempre com nome; opções da semana com borda e "›"; ▶ visível; cabeçalho das séries quebra em vez de cortar; títulos de programa quebram; "‹ Pausar" fixo no topo da sessão.
- [x] Refazer 1 foto do mês quando já mandou as 3; cintura mostra a data da medida.
- [x] SW v20: PDF, capas e fontes ficam guardados entre versões; o que a 1ª abertura baixou (demo, capas) também; fonte do Google agora entra no cache. Splash sem sinal avisa e tem "Tentar de novo".
- [x] PDF: desiste em 25 s com aviso ("internet muito lenta"), nova tentativa funciona; HIIT opcional não ganha folha sozinho (6 → 5 páginas).
- [x] Início e "Última" da aba Treino não baixam tudo a cada toque (no máximo a cada 3 min).
- [x] Story do resumo da semana dá +30 (mesmo limite do dia); aviso da imagem sai na hora e os pontos depois. "Sem conexão com o servidor" no lugar de "internet lenta".
- [x] Story: nome do grupo ("Treino A · Quadríceps"), recorde ou "Nº treino da semana" em cima, @ acima da barra do Instagram, espera a fonte da marca.
- [x] Quem treina em casa com treino de academia: card "Chamar o Igor" pra adaptar (some no Ok).
- [x] Menores: descanso recarregado volta em tela cheia se estava em tela cheia; dica do ⏱ não volta depois de usar; "Senha criada" curto; botões do pop-up de senha quebram linha; demo sem "· 0:32" e responder o feedback fictício funciona.
- [x] Teste novo: `tests/rodada-2610b.mjs`.

### Pendente
- [ ] Descanso diferente por exercício ajustado pela aluna (como no Mfit): regra de treino do Igor (hoje ele define no editor; ela só tem +15s).
- [ ] Pontos da indicação continuam manuais (o Igor dá os +300). Automático precisaria de campo "código de quem indicou" no cadastro do painel + gatilho no banco: decisão do Igor.
- [ ] "Sou nova, quero começar" segue com o link provisório da Kiwify; treino adaptado pra casa (dado do Igor).
- [ ] Seguem: migração 011 (só treino completo pontua, se ainda não rodou), publicar função assistente, WhatsApp, vídeos, fotos dos prêmios, drop set por queda, capa do PDF clara, i18n por idioma.

## 2026-10-27 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~44 únicos)
**Júlia (23, iniciante, iPhone):** IA do demo mandava ligar 192 pra "o crucifixo trabalha o peito?"; "qual peso no primeiro dia?" respondia "musculação primeiro"; "não consigo ver o vídeo" caía no "medo"; Express virava "8/8" (só as séries pesadas); fim do Express oferecia cardio de 20 min; Express ficava ligado pra sempre e o Início dizia 40 min; Perfil prometia alarme do descanso no iPhone; "como ganho pontos/o que é Express" sem resposta no demo; "Ver o passeio de novo" não fazia nada no demo; título "FORTALECI-MENTO", "ENVIAR ➤" em 2 linhas, "0:15" no feedback, escalas sem explicação.
**Carla (34, Android lento):** desmarcar série depois de concluir mantinha o exercício como completo e a carga desmarcada; séries digitadas sem ✓ eram jogadas fora no fim; Express aparecia "parcial" e a "Última" ignorava a carga nova; trocar por exercício que já está no treino misturava as cargas; corrigir a última série exigia voltar de tela; apagar registro no histórico não atualizava a "Última" do treino aberto; kg apagado gravava a carga antiga escondida; "+ série" no A1 do bi-set sem A2; desmarcar não parava o descanso; avisos em cima do "✎ anotar" e do "Continuar".
**Márcia (52, fonte grande):** IA mandava HIIT pra "minha pressão é alta"; abas "Pon···/Evoluç···" com letra grande e 10,5 px em 300 px; "Quadrí/ceps" na escolha da semana; título e cabeçalho das séries partidos em 300 px; erro antigo da senha na tela durante o salvar; aviso vermelho da anamnese não sumia depois de preencher; aviso de saúde preso sem botão de fechar; "620 kg" com mensagem de "digita só o número"; login vazio só com balão do navegador; título repetido no pop-up de senha e "Altura (m)" sem dizer que aceita 158.
**Renata (29, mãe, Personalizado):** voltar depois de 40 min fora deixava o relógio negativo e zerava o tempo; Express sugeria a carga da série errada (22/25 em vez de 22/28); pop-up "Terminou? ganhar os pontos" em treino pausado e incompleto; Express "parcial" e "−3 kg"; Igor não sabia que foi Express; Início prometia 40 min e abria Express; "? Dúvida" largada mantinha a tela acesa e o relógio contando; volta com feedback aberto mostrava "Treino de hoje" de novo; não dá pra responder o Igor no app; avisos fixos cobrindo "‹ Pausar" e o relógio.
**Bia (19, celular velho, sinal ruim):** 1 min de spinning valia treino completo (+50, desafio, meta); voltar do Android matava a aula; recarregar perdia a aula; fila travava pra sempre depois de Wi-Fi sem internet; "Aula feita! Conta como treino" sem registrar nada; toque duplo no Começar pulava o aquecimento; spinning sem sinal sem aviso e fora da meta, e "feito sem sinal" com sinal; boneco a 60 quadros/s até pausado; spinning sem card/story; Spinning sem sinal e sem app instalado não abria nem avisava; título do bloco encostando na dica.

### Corrigido
- [x] Volta depois de muito tempo fora: o tempo fora é descontado uma vez só, a volta conta como toque (não expulsa pra Início), relógio nunca negativo; a hora que ela saiu não é sobrescrita se a tela apagar duas vezes.
- [x] "? Dúvida" largada 10 min: pausa o treino e solta a tela, igual na sessão.
- [x] Pop-up "Terminou o treino?" não aparece em treino pausado; com incompleto diz "não pontua" e, faltando mais da metade, "Ainda tô treinando" vem em destaque.
- [x] Desmarcar série: o exercício volta a faltar (chave desligada, sem ✓), a "Última" volta pras séries que continuam marcadas e o descanso daquela série para.
- [x] Séries com kg/reps digitados sem ✓: o fim pergunta "Marco como feitas?"; com 1 exercício faltando, o pop-up diz qual.
- [x] Express: pirâmide fica 1ª e última série (12/8) com a carga certa de cada uma (e salva como série 1 e 3); lembrado só no dia; Início mostra "⚡ Express ~25 min"; sessão diz "· ⚡ Express"; sem oferta de cardio no fim; o Igor vê "⚡ Express" no recado; histórico não chama o dia de "parcial" e a "Última" usa a carga do Express.
- [x] Trocar por exercício que já está no treino: pergunta antes ("as cargas dos dois ficam juntas").
- [x] "‹ Corrigir {exercício}" no topo por 3 min depois de fechar um exercício (corrige a última série sem caçar o Anterior).
- [x] Apagar registro no histórico com o treino aberto: a "Última" e a sugestão do exercício atualizam na hora.
- [x] O ✓ (e o "Fiz, marcar") sempre preenche o kg/reps que vão ser salvos; kg apagado depois = sem carga (não grava escondido).
- [x] "+ série" no bi-set acrescenta no A1 e no A2.
- [x] Spinning: só aula com 90% feita conta como treino completo (+50, desafio, semana); incompleta diz "não pontua"; menos de 1 min = "Aula pulada"; voltar do celular e "Sair" pausam e perguntam (Continuar / Registrar e sair / Sair sem registrar); aula fica guardada no celular e, ao reabrir, o app oferece continuar/registrar/descartar; toque duplo no Começar não pula o aquecimento ("Pular bloco" discreto, "Pausar" em destaque); boneco a ~25 quadros/s e parado quando a roda para; tela solta depois de 10 min pausada; "Postar no story" com card "AULA FEITA" (+30); sem sinal avisa que tá guardado e já conta na meta; sem sinal e sem app instalado avisa em vez de não fazer nada; título do bloco não encosta na dica.
- [x] Fila de envio: cada chamada desiste em 15 s (Wi-Fi sem internet não trava a fila pra sempre); com sinal o aviso é "Registrado ✓" (não "feito sem sinal").
- [x] Volta com o feedback aberto há 2 h: registra e redesenha o Início com o treino já contado.
- [x] IA do demo: "peito" sozinho não é emergência (dor/aperto no peito continua); respostas novas pra peso do 1º dia, vídeo, Express, pontos e pirâmide/drop; "não consigo ver"/"extremamente" não caem no "medo"; "primeiro" só com musculação/cardio; "pressão é alta" e quem marcou cuidado de saúde na anamnese recebem a orientação de liberação médica em vez de HIIT.
- [x] Perfil no iPhone: texto honesto ("com a tela apagada o iPhone não apita"). "Ver o passeio de novo" abre o passeio (também no demo).
- [x] Letra grande: abas com nome curto inteiro ("Pts", "Evol.") quando não cabe e tamanho mínimo em rem; escolha da semana vira 1 coluna sem partir palavra; título do exercício encolhe em 300 px; cabeçalho "Nº / ⏱" no lugar de "SÉRI-E / DESCANS-O"; título dos programas no Início não parte palavra.
- [x] Avisos: o que fica na tela tem "✕"; na sessão aparecem abaixo do "‹ Pausar" e do relógio; "Pausei seu treino" some no Continuar; na aba Treino ficam acima do Continuar/Iniciar.
- [x] Senha: erro antigo some e o botão diz "Salvando…"; pop-up do Perfil com título "Trocar senha" e exemplo no "repete". Anamnese: aviso vermelho some ao digitar; "Pode ser 1,58 ou 158" na altura. Peso fora da faixa: "620 kg? Confere se não sobrou um número". Login vazio: aviso do app embaixo do campo.
- [x] Feedback: duração "15 min" (não "0:15") e linha "Esforço = quanto cansou. Nota = quanto você curtiu."; "Enviar ➤" numa linha.
- [x] SW v24. Teste novo: `tests/rodada-2710.mjs`; `express.mjs`, `idiomas.mjs` e `rodada-2610b.mjs` ajustados (Express só no dia; aba com nome curto).

### Pendente
- [ ] Responder o Igor dentro do app (conversa na mesma resposta): precisa de coluna nova no banco (ex.: sessoes.resposta_aluna) e mudar o painel — decisão do Igor.
- [ ] Express vale +50 e conta no desafio igual ao Completo: regra de pontos do Igor (o app agora avisa ele que foi Express).
- [ ] Spinning incompleto só deixa de dar +50 no banco depois da migração 011 (só treino completo pontua); sem ela o banco ainda dá pontos pra aula curta (o app já diz "não pontua").
- [ ] Comemoração do desafio batido quando o treino é registrado sozinho na volta (hoje só aparece "Batido! 🎉" no card do desafio).
- [ ] SUSPEITA (só no demo): sugestão da pirâmide do Smith fixa em 22/25/28 depois de um treino com 40/42/44 — no demo as séries anteriores são fixas; não dá pra confirmar no app real sem banco.
- [ ] Seguem: migração 011 (se ainda não rodou), publicar função assistente, WhatsApp, vídeos, fotos dos prêmios, drop set por queda, capa do PDF clara, i18n por idioma, link definitivo da Kiwify.


## 2026-10-28 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~46 únicos)
**Júlia (23, iniciante, iPhone):** "como faço elevação de quadril?" caía na resposta genérica e as respostas mandavam "ler como fazer" num texto que não existe; nenhuma tela ensina a execução (vídeos em gravação, só a dica curta); IA do demo sem resposta pra 12/10/8, descanso, parciais, vergonha, menstruação, RPE, tênis; abas "Pts/Evol." em iPhone com fonte normal; passeio não mostrava as abas nem como marcar série; botão "⏱ 30s" não dizia que marca a série; bi-set com 3 nomes (emenda com o 3 / 2-3 / A1-A2); IA não dizia o saldo de pontos e o histórico não fechava com o saldo; card "1 min" pra treino de 7 s e "1/7 exercício"; ficha "peso mais pesado (de qualquer mês)", busca "elástico" vazia, aviso do fim do passeio cobrindo a logo, ranking com empate sem prata.
**Carla (34, Android lento):** treino descartado deixava "Última: 80 kg" fantasma (lista, Minhas cargas e sugestão); pirâmide na 1ª vez gravava séries 2-4 sem kg; 30 kg e depois 300 no mesmo treino passava sem perguntar e copiava; não dava pra corrigir série de treino passado (recorde falso virava card); "Confere a carga" com "Tá certo" em destaque; treino feito sem sinal não mostrava as séries em Meus treinos; gráfico do histórico começando do zero (24→28 kg parecia igual); "Pular exercício" depois do "‹ Corrigir"; troca no meio do exercício sem dizer que a série 1 foi no outro; "1/8 exercício".
**Márcia (52, zoom 130%):** voltar do celular pulava a troca de senha do 1º acesso; aviso da anamnese aparecia fora da tela/atrás do rodapé; "dor no peito no esforço" recebia "até lá, cardio leve"; aviso fixo ("olha no spam", aviso de saúde) atravessava telas e cobria o título dos pop-ups; senha criada pelo link do e-mail pedia senha de novo e o pop-up não tinha "Salvando…"/cancelar; "22 perguntas" no Início e "21" na abertura; "Sair do app?" com SAIR em destaque; tira-dúvidas com campo espremido em 288 px; aluna de Android lendo "no iPhone chega em breve"; jargão ("kcal parada", "taxa metabólica"), "9 de 21" quebrando, "Senha criada" cobrindo a anamnese; trocar senha sem pedir a atual.
**Renata (29, mãe, Personalizado):** não dava pra pausar o treino no meio do descanso; celular fechou o app e ela voltou em menos de 5 min: tempo fora contava inteiro; aviso da volta ("tirei 3 min") apagado na hora pelo "✓ exercício" e "Troca de lado" apitando com o tempo já zerado; aviso "Terminou o treino? garantir seus pontos" com treino pausado de propósito; +80 das fotos perdido (e "já contados") se o 4G caísse só nos pontos; resposta do Igor sem aviso no celular; demo dizendo "fotos já contadas" pra quem nunca mandou; fundo do descanso deixava ver a tela de trás; durações diferentes (10 s / 1 min / 0 min no painel); "Treinos por mês" sumia com o mês atual zerado.
**Bia (19, celular velho, sinal ruim):** versão nova recarregava a página no meio da aula de spinning/do card; 4G lento: a fila refazia as séries e nunca fechava o treino; cada versão baixava ~300 KB, até o que não mudou; fotos da Evolução baixadas de novo a cada visita e sumindo sem sinal; story dá +30 em treino incompleto; vídeo no iPhone repetindo sem controles; Início baixava 84 KB de capas abaixo da dobra; HIIT só "na bike, esteira ou escada" pra quem treina em casa; card "1/3 exercício"/"1 min" e PDF prometendo vídeo de cada exercício; SUSPEITA: compartilhar o story no iPhone virando download que vai pra Arquivos.

### Corrigido
- [x] Treino descartado (Início, "Descartar treino", "Descartar e começar este", "Apagar e recomeçar", treino esquecido): a carga que ele gravou no celular volta pra de antes (sem "Última" fantasma).
- [x] Pirâmide sem histórico: a série sem kg digitado herda o peso da série anterior (no ✓ e no "Fiz, marcar").
- [x] "Confere a carga" também compara com as séries de hoje (30 → 300 pergunta) e o botão em destaque é "Corrigir".
- [x] Meus treinos › dia: toca na série e corrige kg/vezes (muda só ela; a "Última" acompanha). Treino que ainda não subiu mostra as séries guardadas no celular.
- [x] Gráfico de cargas do histórico em escala do menor ao maior; "Treinos por mês" sempre com o mês atual.
- [x] Depois do "‹ Corrigir", o botão diz "Seguir pro próximo ›"; troca no meio mostra "Série 1 feita no {outro}" e fica no título.
- [x] 1º acesso: voltar do celular/mudar o endereço não pula a troca de senha. Senha criada pelo link do e-mail vale (não pede de novo), com "Salvando…", trava contra toque duplo e "Agora não". Trocar senha no Perfil pede a senha de agora.
- [x] Anamnese: aviso logo abaixo da pergunta (e rola até ele); dor no peito/desmaio/acompanhamento médico → "antes de qualquer treino, passa no médico"; "Umas 20 perguntas" no Início; contador numa linha; sem "taxa metabólica".
- [x] Avisos fixos: somem na troca de tela depois de 4 s; com pop-up aberto ficam atrás dele e voltam quando fecha; "Senha criada" não cobre a anamnese.
- [x] "Sair do app?" com "Ficar" em destaque.
- [x] Tira-dúvidas estreito/letra grande: botão só com ➤, campo largo.
- [x] Lembretes: texto do iPhone só no iPhone; nos outros, "abre pelo Chrome e instala". Perfil: "Seu corpo gasta umas N calorias por dia".
- [x] Descanso: "⏸ Pausar o treino" no descanso e no cronômetro de exercício; fundo preto inteiro; "Troca de lado" não apita com o tempo já zerado.
- [x] App fechado pelo celular e reaberto em menos de 5 min: desconta o tempo fora e avisa; aviso da volta não é apagado pelo "✓ exercício" (junta os dois).
- [x] Treino pausado: o servidor não manda mais o "Terminou o treino?" (usa a marca do próprio aviso, sem coluna nova); texto do aviso sem prometer pontos (precisa publicar a função push).
- [x] Fotos do mês: 4G caiu só nos pontos → os +80 vão pra fila ("entram quando o sinal voltar"). Seed do demo sem "fotos já contadas".
- [x] Fotos da Evolução guardadas no celular depois da 1ª vez (não baixa de novo, abre sem sinal; apagadas ao sair da conta).
- [x] Versão nova do app não recarrega no meio da aula, do card, da anamnese ou de pop-up: espera ela ir pra uma aba.
- [x] Fila no 4G lento: cada volta espera mais (15 → 30 → 60 s) até subir.
- [x] Atualização do app confere cada arquivo com o servidor e só baixa o que mudou (no-cache/304).
- [x] Capas dos programas só baixam quando aparecem na tela.
- [x] Vídeo: com controles; sem saber a rede (iPhone), não fica repetindo.
- [x] HIIT em casa: "corrida parada, polichinelo ou degrau". PDF: "a dica de cada exercício" (sem prometer vídeo).
- [x] Card/story: "<1 min" pra treino de segundos, "1/7 exercícios" no plural; Meus treinos e painel do Igor com "<1 min" (não "0 min"). Fontes do story carregam ao abrir o card (compartilhar sai na hora); no iPhone, o aviso do download diz Arquivos.
- [x] IA do demo: execução passo a passo ("como faço…"), 12/10/8, descanso, parciais, vergonha/1º dia, menstruação, esforço, tênis; diz o saldo de pontos; respostas não mandam mais "ler como fazer".
- [x] Abas: nome inteiro quando cabe, curto só quando não cabe de verdade (mede na hora, inclusive se a letra mudar depois); letra um pouco menor entre 341 e 400 px.
- [x] Passeio: último passo mostra a barra de abas inteira; aviso do fim embaixo. Treino: "Toca no botão laranja: marca a série como feita e já começa o descanso"; cabeçalho "FEITO" em todas as séries; bi-set na lista "com o 3 (no treino: A1 + A2)".
- [x] Pontos: "Aqui aparecem só os mais recentes" quando o histórico não fecha com o saldo. Ranking com empate 🥇🥇🥈. Ficha: "A maior carga de cada dia". Busca: elástico/band/faixa acham a Mini Band.
- [x] SW v31. Teste novo: `tests/rodada-2810.mjs`; `rodada-2410/2510b/2610` ajustados (Ficar/Corrigir em destaque).

### Pendente
- [ ] Passo a passo de execução por exercício (texto/foto até o vídeo chegar): conteúdo do Igor (precisaria de um campo "como fazer" no editor).
- [ ] Descrição dos prêmios (Elástico + Adesivo, Luva, Bag): texto do Igor.
- [ ] Story dá +30 em treino incompleto: regra de pontos do Igor (o card diz "incompleto: sem pontos" sobre o treino).
- [ ] Aviso no celular quando o Igor responde: precisa de gatilho no banco + função push (fase 2 do push).
- [ ] Publicar de novo a função `push` (texto novo do "Terminou o treino?"). Sem publicar, o aviso não vai pra treino pausado, mas o texto antigo continua.
- [ ] SUSPEITA (sem iPhone aqui): compartilhar o story no iPhone recusado por demora; as fontes agora carregam antes, falta testar num iPhone de verdade.
- [ ] Seguem: migração 011 (se ainda não rodou), publicar função assistente, WhatsApp, vídeos, fotos dos prêmios, drop set por queda, capa do PDF clara, i18n por idioma, link definitivo da Kiwify, responder o Igor dentro do app.

### 30/10 noite — lançamento (SW v48)
- [x] Juntadas no main as correções da crítica (proxima) e o programa Hyrox (hyrox); conflito no app.js resolvido mantendo os dois (card Hyrox nas abas + rótulo "Circuito" com o texto novo de "Pausar treino"). Testes hyrox, sessao-critica, fluxo-treino e regressao ok.
- [x] Servidor conferido 30/10 20:35: migração 011 (só treino completo pontua) rodada pelo Igor; funções push, assistente e strava já iguais ao repositório.

## 2026-10-31 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~44 únicos)
**Júlia (23, iniciante, iPhone):** depois da anamnese abriam juntos "Enviado", fotos do início e passeio (botão "Depois" não respondia); 1º dia caía em "Por qual treino começar a semana?" em vez do Treino A; bi-set escondia Execução/Dúvida/Senti dor (voltou a esconder em 30/10); "+ drop" sem explicar o que é nem as reps; card do 1º treino "🔥 0 semanas" e frase do story sem botão; IA do demo sem smith, goblet, A1/A2, 10-12, regular máquina, pular, parar, estalo, mobilidade; Perfil no iPhone dizia que apita e que não apita; busca "como usar leg press" vazia; Spinning ("em pé 7%", 🔥) e Hyrox sem explicação; aviso "seu treino vai até…" pra quem acabou de chegar.
**Carla (34, Android lento):** drop contava as reps em dobro ("12+4+4" + quedas = 28) e mandava subir carga; Meus treinos escondia as quedas e "corrigir" estragava a Última; "10 + (4+4+4)" sem "+ drop"; queda de 300 kg sem conferir; rascunho da resposta pro Igor sumia; drop com ~10 toques por série; Enter no bi-set pulava o A2 e travava nos campos do drop; Senti dor escondido no bi-set; marcar logo depois de pular o descanso não dizia nada.
**Márcia (52, zoom 130%):** "Pular descanso"/"+15s" saindo da tela; esforço e nota com botões de 23 px; Hyrox no Simulado pra iniciante com pressão alta, sem aviso; "Senti dor" sem perguntar onde nem orientar (peito); ✕ do drop na coluna do FEITO apagando sem aviso; resposta pro Igor em campo de 1 linha e "toca pra ver" abrindo o topo do Perfil; peso por extenso com erro genérico; atalhos estourando com letra grande; "4O" virava 4 kg; jargão ("anamnese", "drop", estações).
**Renata (29, mãe, Personalizado):** conversa com o Igor parava em uma resposta de cada lado (painel só "editar"); resposta enviada no Enter, sem editar; rascunho sumia; encerrar pela metade sem "terminar depois"; aviso fixo da volta cobrindo os botões; pausa não congelava o descanso; cronômetro pausado com números diferentes e sem o lado; registro do mês gravava o peso antigo com data de hoje; foto escolhida igual à guia; avisos de tempo fora diferentes.
**Bia (19, celular velho, sinal ruim):** Hyrox abria no Simulado pra quem nunca fez (fase pelo calendário); "500 m" virava 500 repetições; rodapé mandava tocar no exercício pra trocar (não troca); Spinning e Hyrox primeiro pra quem treina em casa; Hyrox sem PDF; busca não achava exercícios do Hyrox; circuito falando "série" em vez de "volta"; capas do Spinning/Hyrox baixando no Início sem aparecer; PDF "110 KB" (eram ~150) e 2º story do dia indo pra fila; "Continuar Hyrox • Força leve (semana de prova)" em 3 linhas.

### Corrigido
- [x] Drop: com quedas anotadas, as reps da série valem só a 1ª parte ("12+4+4" = 12 + quedas); "Última" e sugestão certas.
- [x] Drop: "10 + (4+4+4)" / "12 + 4 + 4" viram quedas mesmo sem a palavra "drop" (rest-pause/cluster não); as quedas prescritas já aparecem com as reps do Igor de exemplo e a carga da última vez; o ✓ completa o que ficou em branco; explicação "tira um pouco de peso e já faz mais 4 + 4" na tela; botão "+ queda (drop)".
- [x] Drop: queda mais pesada que a série (ou 30 → 300) pergunta "Confere a carga"; ✕ da queda foi pra esquerda e queda preenchida pergunta antes de tirar ("Manter" em destaque); Enter segue kg → reps → próxima queda.
- [x] Meus treinos mostra "40×12 → 30×4 → 20×4" e corrigir mexe só na 1ª parte, sem estragar a soma.
- [x] Bi-set: Execução, Dúvida e Senti dor à vista logo abaixo das séries de cada exercício (as séries continuam na 1ª tela). Enter segue A1 s1 → A2 s1 → A1 s2.
- [x] "Senti dor" pergunta onde: músculo/articulação (anota) ou peito/falta de ar/tontura ("para agora… liga 192"); desmarcar pede confirmação.
- [x] "4O" (letra O) vira 40; 40 → 4 também pergunta "Confere a carga" (texto: "bem diferente do normal").
- [x] Encerrar pela metade tem "⏸ Pausar e terminar depois" (fica tudo salvo e pontua quando terminar).
- [x] Pausar treino no meio do descanso congela o descanso: no Continuar volta com o que faltava. Cronômetro de tempo pausado diz quanto falta e de que lado; rótulo "Pausado · Lado 1 de 2".
- [x] Aviso da volta ("Descanso acabou há 2 min") some sozinho e não rouba o toque dos botões; ao continuar depois de 1+ min fora, um aviso só ("ficou X min fora: não contei").
- [x] Marcar logo depois de pular o descanso avisa "Série marcada sem descanso".
- [x] Responder o Igor: caixa de 3 linhas em largura cheia, Enter pula linha, "Enviar pro Igor" embaixo, aviso se vazio, rascunho guardado no celular (volta depois de recarregar/sem sinal; apagado ao sair da conta), "✎ editar" por 15 min; "toca pra ver" abre já nas respostas.
- [x] Conversa com o Igor sem coluna nova: painel tem "responder ela" mostrando o que ela escreveu; a resposta nova vai embaixo da anterior (com a fala dela no meio), volta a aparecer como nova no Início e ela pode responder de novo.
- [x] 1º acesso: fotos do início primeiro, passeio só depois (sem os dois ao mesmo tempo); quem nunca treinou vai direto pro Treino A (escolha da semana a partir da 2ª semana); sem "seu treino vai até…" na 1ª semana.
- [x] Card: sem "🔥 0 semanas"; frase do story só quando tem o botão de story.
- [x] Hyrox: fase conta do mês em que ela começou (1º mês sempre Base; trocar nível não volta a fase); quem marcou cuidado de saúde confirma "Já tenho liberação" antes de iniciar; explicação do que é Hyrox/estação; distância ("500 m", "1 km") sem campo de reps e sem gravar reps; "voltas" no circuito e "Volta 2 de 3 · começa no…" no descanso; PDF; rodapé diz onde trocar o aparelho; "Continuar Hyrox (0/4)".
- [x] Treino em casa: Spinning e Hyrox vão pro fim, com "Precisa de bike/academia". Capas do Spinning/Hyrox só baixam quando aparecem.
- [x] Busca de vídeos: pergunta em frase ("como usar leg press") e exercícios do Hyrox ("wall ball", "remo", "hyrox").
- [x] IA do demo: smith, goblet, A1/A2, "10-12", regular máquina, pular, parar no meio, estalo, mobilidade, Hyrox, Spinning.
- [x] Spinning: legenda de "em pé %" e 🔥. Perfil: "Minha ficha (anamnese)"; no iPhone um aviso só sobre o apito.
- [x] Anamnese: peso/altura por extenso dizem "escreve só o número" no campo certo; rótulos de peso e altura alinhados.
- [x] Registro do mês: peso e cintura em branco ("última: 64,2" de exemplo); foto escolhida com borda laranja e "✓ trocar".
- [x] Letra grande/tela estreita: botões do descanso quebram linha sem sair da tela; esforço/nota em 2 linhas abaixo de 360 px; atalhos quebram em 2 linhas; borda dos botões vazados com mais contraste.
- [x] Story: 2º story do dia sem sinal não entra de novo na fila. PDF: "uns 150 KB".
- [x] SW v50. Teste novo: `tests/rodada-3110.mjs`; `drop-resposta` (quedas já aparecem), `rodada-2510b` (pergunta onde dói) e `rodada-2610b` (resumo numa segunda) ajustados. Traduções das frases novas nos 6 idiomas.

### Pendente
- [ ] Confirmar que a migração 020 (drop set e resposta da aluna) rodou no Supabase. Sem ela o app funciona, mas as quedas não sobem e "Responder o Igor" volta pro WhatsApp.
- [ ] Hyrox: anotar o TEMPO de cada estação/corrida (o que importa na prova) e trocas pra quem treina em casa (corrida parada, mochila no farmer): regra de treino do Igor.
- [ ] Conversa longa de verdade (várias mensagens, cada uma com data) precisaria de tabela nova; por ora a conversa vai junta no texto da resposta do Igor.
- [ ] Arte do story sem fundo (PNG ~330 KB): WebP diminui, mas o Instagram no iPhone pode recusar; fica até testar num celular de verdade.
- [ ] Nomes abreviados no conteúdo ("Abs infra") e passo a passo por exercício: conteúdo do Igor.
- [ ] SUSPEITA: aba "Trei···" com letra 130% — só apareceu com a fonte do Google bloqueada no teste.
- [ ] SUSPEITA: meta "0/4" antes da anamnese (dias por semana vazio) — o Início pede a anamnese antes; não reproduzido como problema real.
- [ ] Seguem: publicar função assistente, WhatsApp, vídeos, fotos dos prêmios, capa do PDF clara, i18n por idioma, link definitivo da Kiwify, aviso no celular quando o Igor responde (fase 2 do push).

## 31/10 · Animações dos exercícios + foto/vídeo na Biblioteca de exercícios
- [x] Boneco 3D animado (vista lateral + 3/4 lado a lado) pra 9 exercícios sem vídeo do Igor: cadeira extensora, agachamento hack, agachamento livre com barra, leg press 45, leg press horizontal, agachamento no smith, afundo no smith, afundo alternado no smith, rosca direta com halter. Arquivos em anim/*.mp4 (30–100 KB cada). Mapa nome → animação em js/animacoes.js (unilateral, panturrilha hack e afundo com halter ficam de fora de propósito).
- [x] O vídeo do Igor sempre ganha: a animação só preenche quando video_url está vazio (no app, não no banco). Ao renomear um exercício pra um nome que não bate no mapa, a animação some dele.
- [x] Biblioteca de exercícios (painel): os 9 entram sozinhos na 1ª abertura; editar mostra a prévia do vídeo atual; botão "Adicionar foto/vídeo" envia arquivo (até 50 MB) pro bucket público exercicios-midia (migração 021) e preenche o link; link do YouTube continua.
- [x] Pop-up de vídeo abre foto (jpg/png/webp/gif) e a animação em loop com aviso "o vídeo do Igor tá chegando".
- [x] SW não guarda resposta parcial de vídeo (206) no cache. CACHE v51.
- [ ] Rodar supabase/migracao-021-midia-exercicios.sql no SQL Editor antes do envio de arquivo funcionar (sem ela o botão avisa que o armazenamento não foi ativado).
- [x] +7 animações: agachamento pêndulo, búlgaro no smith / com halter / com barra livre / goblet (halter no peito), agachamento goblet, agachamento frontal (barra livre; o frontal no smith fica de fora). Total 16. +2: afundo com step atrás no smith / com halter (ponta do pé de trás no step). Total 18. +6: agachamento sumô no step com halter, levantamento sumô com barra, levantamento terra com barra, stiff com halter, romanian deadlift com halter e com barra. Total 24. +6 elevações de quadril: unilateral no solo / no banco / com halter no banco, com barra, na máquina e unilateral na máquina. Total 30. +3 step ups: com halter; com caneleira (sobe no caixote segurando num apoio À FRENTE; a perna de trás só acompanha, parada); na polia (de frente pra polia, uma mão no apoio à frente e a outra no cabo da polia baixa). Máquina de elevação de quadril mais visível. Total 33. +4 glúteo na polia: extensão de quadril (coice com a perna estendida, tronco horizontal), coice em pé (tronco horizontal), abdução (vista de frente no lugar da lateral) e coice em quatro apoios no banco. Total 37. +4 supinos inclinados: com halter, com barra, no smith (barra guiada reta) e articulado (eixo no alto atrás da cabeça, braço rígido). Total 41. +7: cadeira flexora, mesa flexora, flexão de joelho em pé na máquina, desenvolvimento sentado com halter / com barra / no smith / máquina articulada. Total 48. +9: elevação lateral com halter / na máquina / unilateral na polia baixa (vista de frente), flexão de braço, abdominal reto, canivete alternado, prancha, ponte isométrica e unilateral. Total 57. +3: flexão de joelho na bola suíça, abdominal na rodinha, abdominal na paralela. Total 60. Lista do simulador em ordem alfabética.
- Teste: tests/animacoes.mjs (W=360 e 375).
- [x] Supino inclinado com halter / barra / articulado: agora sobem RETO PRA CIMA (por cima dos ombros), não pra frente.
- [x] +13 costas: puxada pronada, fechada supinada, triângulo, articulada, barra fixa, remada curvada com barra pronada / supinada, remada curvada com halter, remada unilateral com halter (serrote), remada com halter "normal" (deitada de peito no banco inclinado), remada cavalinho, pull down com corda e com barra. Total 73.
- [x] +9: leg press 45 e horizontal unilaterais (perna do lado da câmera), passadas com halter e sem peso (câmera acompanha), passada dupla (mesma perna: à frente e depois atrás), remada baixa triângulo / pronada / supinada, face pull com corda. Total 82.
- [x] +10 braços: tríceps na polia com barra reta / corda / unilateral, tríceps francês na polia, tríceps testa na polia com barra e com halter, rosca direta na polia com barra e com corda, rosca invertida na polia, rosca martelo com halter. Total 92. Exercícios em pé na polia com 3/4 por trás (a torre tapava o boneco).
- [x] +7 peito: supino reto com halter, máquina e máquina articulada, crucifixo com halter, máquina (voador), inverso na máquina, na polia (crossover). Total 99. CACHE v52.
- [x] Abdominal na paralela refeito: cotovelos e antebraços apoiados nos encostos e costas apoiadas no encosto (cadeira do capitão). Barra fixa: corpo levemente inclinado pra trás, sobe até o peito chegar na altura da barra (a cabeça não atravessa mais a barra).
- [x] Crucifixo com halter: cotovelo na mesma linha do punho e do ombro (não cai mais pra baixo/pros pés).
- [x] Crucifixo inverso: de frente pra máquina, vista de costas, braços saem da frente e abrem até a lateral. Desenvolvimentos (halter, barra, smith, articulado) com pegada mais aberta. Crucifixo máquina, inverso e na polia: cotovelo na mesma linha de punho e ombro.
- [x] +7: abdominal na paralela com perna estendida, crucifixo na polia baixa (sai de baixo e as mãos se encontram acima da cabeça), abdução de quadril na máquina (sentada, 45 graus = tronco inclinado à frente ~45°, corpo inclinado = peito quase nas coxas), abdução na máquina em pé (vista de costas), adução na máquina. Total 106.
- [x] Passadas com tronco mais inclinado à frente. Passada dupla refeita: anda pra frente, desce duas vezes na mesma passada e só então passa pra outra perna. Removida a abdução na máquina com corpo inclinado (a pedido do Igor; "tronco à frente" volta a ficar sem animação). Total 105.
- [x] Abdução na máquina em pé refeita como o abdutor em pé da foto (Pórtico FW2026): pés fixos nas plataformas, semi-agachado com tronco à frente, mãos na alça da frente, joelhos empurram as almofadas pra fora.
- [x] Abdutor em pé: a plataforma do pé e a almofada do joelho giram junto com a perna (mesmo movimento do joelho), eixo atrás na altura do quadril.
- [x] Abdutor em pé: eixo é VERTICAL (sob o quadril). Plataforma e almofada giram na horizontal: o pé e o joelho abrem pra fora e um pouco pra trás, sem subir.
- [x] Tríceps na polia (barra, corda, unilateral): amplitude maior (começa com as mãos na altura do peito e estende tudo). Corda de verdade: duas pontas grossas com nó, que se abrem pra fora no fim do movimento (também no francês e na rosca com corda). Tríceps corda com 3/4 pela frente pra corda aparecer.
- [x] 01/11 (23h de 31/10): merge do ramo animacoes-exercicios na main, testes animacoes/bibliotecas/regressao/fluxo-treino/idiomas OK em 360 e 375, no ar (SW v52, 105 animações). Migração 021 deixada pronta no SQL Editor; falta o Igor clicar em Run.
- [x] Elevação lateral na máquina refeita: máquina NA FRENTE (peito apoiado no encosto), eixo na altura do ombro, braço da máquina por fora do braço com a almofada na lateral do cotovelo; vista de costas. (pronto no ramo; vai pro ar à noite)
- [x] Remada unilateral com halter: lado trocado (braço que rema do lado da câmera, apoio no banco do outro lado). (no ramo; vai pro ar à noite)
- [x] Corda de verdade (trançada clara, ponteiras pretas, presilha de metal) no tríceps corda, francês, rosca com corda, pull down com corda e face pull. Puxada supinada mostra os dedos envolvendo a barra e o polegar pra fora (pegada virada). Triângulo refeito (duas placas triangulares + pegadas): puxada triângulo, remada baixa triângulo (deitado, ponta pra polia) e cavalinho. +3: remada na máquina, unilateral e articulada (peito apoiado, pegada neutra). Total 108. (no ramo; vai pro ar à noite)
- [x] Puxada articulada refeita: máquina de anilha com eixo atrás do banco na altura dos ombros, alavancas rígidas passando por cima dos ombros até as pegadas acima da cabeça, apoio de coxa. (no ramo; vai pro ar à noite)
- [x] Puxada supinada: palma (clara) virada pra trás, pro rosto; vista 3/4 por trás pra ver a palma. Exercícios com corda: pegada neutra (palmas uma de frente pra outra), corda passa por dentro da mão com a ponteira embaixo. (no ramo; vai pro ar à noite)
- [x] Remadas na máquina: pegada neutra clara (pegadores verticais ao lado da alavanca, palma pra dentro). Tríceps francês na polia refeito: de costas pra polia, cotovelos ao lado da cabeça, mãos atrás da cabeça e estende pra frente-cima. (no ramo; vai pro ar à noite)
- [x] Puxada articulada: cotovelo desce pra baixo/lado (não vai mais pra trás).
- [x] Rosca martelo com halter: halter na pegada neutra (apontando pra frente, não atravessado). Mesmo ajuste no tríceps testa com halter.
- [x] Puxada articulada: braço estica todo lá em cima (amplitude completa).
- [x] Remada com halter no banco inclinado: banco mais deitado e apoio só na altura do peito (semi-agachado, pés no chão). +1: remada cavalinho com apoio no peito (mesmo apoio). Total 109.
- [x] Nomes da lista de filmagem: crucifixo na polia de baixo pra cima → polia baixa; remada curvada com barra reta → pronada; remada com peito apoiado → banco inclinado; tríceps acima da cabeça na polia → francês na polia; B-stance fica sem animação (não confundir com a versão comum).
- [x] +32 animações da lista de filmagem (01/11): extensora unilateral, leg press pés baixos e juntos, cyclist squat, afundo reverso com déficit, afundo entre steps, búlgaro com déficit e tronco à frente, hip thrust B-stance, stiff B-stance, hiperextensão 45° foco glúteo e foco posterior, pull-through, good morning, caminhada lateral com mini band, panturrilha em pé, puxada unilateral, pulldown unilateral ajoelhada, remada invertida no smith, pullover, desenvolvimento Arnold, elevação em Y no banco inclinado, flexão com déficit, tríceps francês com halteres, rosca inclinada, rosca bayesiana, rosca spider, dead bug, pallof press, prancha Copenhagen, prancha lateral com apoio no banco, prancha com toque no ombro, abdominal na polia ajoelhado, abdominal infra no banco declinado. Pranchas laterais usam o corpo girado de lado (roll). Total 141. (no ramo; vai pro ar à noite)
- [x] Desenvolvimento Arnold: o halter gira 180° na subida (palma pro rosto embaixo → palma pra frente em cima), com uma marca laranja numa ponta do halter e a palma clara pra dar pra ver a rotação.
- [x] 01/11 23h: lançamento das correções e +32 animações (141 no total), testes OK em 360/375, SW v53, no ar. Migração 021 ainda pendente (bucket exercicios-midia não existe) — o Igor precisa clicar em Run no SQL Editor.
- [x] Revisão biomecânica dos 48 sem OK (02/11): palma visível pra diferenciar pegada supinada x pronada (rosca direta e invertida na polia, remada baixa supinada, remada curvada supinada); hiperextensão 45° sem hiperestender a lombar no topo (para na linha do corpo; glúteo com costas levemente arredondadas) e descida até ~90° de quadril; abdominal infra com retroversão (quadril sobe do banco no fim). Os outros 41 conferidos sem ajuste.
- [x] Abdominal infra no banco declinado: banco virado do lado certo (acompanha o corpo, cabeça na parte alta).
- [x] Removido o leg press pés baixos e juntos (a pedido do Igor). Cyclist squat com calcanhares em anilhas. Mini band perto do tornozelo. +1: abdominal na polia ajoelhado de costas pra polia. Total 141.
- [x] Hiperextensão 45°: juntou numa só (foco glúteo), sem a versão posterior. Total 140.
- [x] Abdominal na polia ajoelhado (de frente e de costas): boneco bem perto da polia, cabo descendo quase vertical (regra: sempre perto da polia).
- [x] Removido o pull-through na polia (a pedido do Igor). Total 139.
- [x] Removido o pulldown unilateral ajoelhada na polia (a pedido do Igor). Total 138.
- [x] Remada cavalinho com apoio no peito refeita como máquina: alavanca rígida com eixo na frente, anilhas perto do eixo, pegadas neutras, peito no apoio.
- [x] Abdominal na polia ajoelhado de costas: quadril vai um pouco pra trás (em direção aos calcanhares) e o tronco enrola pra baixo, em vez de só ir pra frente.
- [x] Agachamento com calcanhar elevado: quadril desce um pouco mais pra trás (tronco levemente inclinado), sem ser só joelho pra frente.
- [x] Good morning: com a barra vazia nas costas (sem anilha), mãos segurando a barra.
- [x] Agachamento com calcanhar elevado: só o calcanhar em cima de 2 anilhas empilhadas (mais alto), ponta do pé no chão.
- [x] Panturrilha em pé na máquina (apoio nos ombros, plataforma, coluna de placas). Prancha Copenhagen: a perna de baixo faz flexão e extensão (joelho vem em direção ao peito), vista de cima.
- [x] Remada cavalinho com apoio no peito: alavanca sai de baixo, na altura dos pés (eixo baixo atrás), não de cima/da frente; duas alavancas por fora das pernas, anilhas no meio.
- [x] Remada cavalinho com apoio no peito refeita como o aparelho real (tipo Titan/Exigo): um único eixo fixo no chão atrás dos pés, uma barra só passando entre as pernas, pegadas embaixo do peito e anilhas na ponta da frente; apoio de peito inclinado e plataforma pros pés.
- [x] Rosca bayesiana na polia renomeada pra "Rosca unilateral na polia" (o nome antigo continua puxando a mesma animação).
- [x] Rosca unilateral na polia: boneco mais perto da polia.
- [x] Tríceps francês na polia refeito com polia baixa: de costas pra polia, cabo sobe por trás das costas até a corda atrás da cabeça, cotovelos apontando pra cima perto da cabeça, estende pra cima (força puxando pra baixo e pra trás).
- [x] 02/11 ~10h30: lançamento DURANTE O DIA a pedido explícito do Igor ("pode lançar agora"): revisão biomecânica + ajustes da manhã, 138 animações, todas com OK do Igor. Testes OK em 360/375. SW v54.
- [x] 02/11 13h: primeiro vídeo gravado no app — Step up com halter (videos/step-up-com-halter.mp4, 540p sem áudio, 1,5 MB). Vídeos gravados ficam em ./videos e entram na frente da animação; link do YouTube colocado pelo Igor na biblioteca continua com prioridade. Lançado na hora a pedido do Igor. SW v55.
- [x] 02/11 18h: Android — arte sem fundo do story saía com fundo preto (o compartilhar mandava a PNG direto pro Instagram, que vira o FUNDO do story; ou o WhatsApp convertia pra JPG). No Android agora o botão é "Salvar na galeria" (baixa a PNG transparente, sem abrir o compartilhar), sem o "Copiar" (Instagram do Android não cola imagem pelo Aa) e o passo a passo manda pôr a arte pela figurinha por cima da foto. iPhone continua igual. Teste novo no regressao (8). SW v56. Preparado de dia, lançado só à noite.
- [x] 02/11 18h40: Igor no Android: na tela da arte, "Salvar" não salvava na galeria e mandar direto pro Instagram não funcionava. Causas prováveis: o compartilhar só era chamado depois de desenhar a imagem (o Android recusa quando o toque 'esfria') e o link de download era clicado solto da página. Correção: as duas imagens já são geradas quando a tela abre (toque = compartilhar na hora), download com link preso na página, botão "Abrir o story do Instagram" (abre a câmera de story) depois de salvar e dica de segurar o dedo na arte → Baixar imagem se o celular não salvar. Não foi possível testar num Android de verdade: conferir no celular do Igor após o lançamento. SW v56.
- [x] 03/11 ~5h: vídeo gravado da Abdução de quadril 45° máquina (videos/abducao-quadril-45-maquina.mp4, 540p sem áudio). Pega "Abdução de quadril 45° máquina" e "...na máquina 45 graus"; abdução sentada e em pé continuam com a animação. SW v58.
- [x] 03/11 ~5h: vídeo gravado da Ativação de glúteo em pé com elástico (videos/ativacao-gluteo-em-pe-elastico.mp4, 540p sem áudio). Não pega Glúteo coice polia nem caminhada lateral.
- [x] 03/11 ~5h45: vídeo gravado da Rosca direta halter com rotação (videos/rosca-direta-halter-rotacao.mp4, 540p sem áudio). Só pega nomes com "rotação"; rosca direta com halter simples segue com a animação. Preparado de manhã, lançado à noite. SW v59.
- [x] 03/11 ~5h50: vídeo gravado do Desenvolvimento sentado com halter (videos/desenvolvimento-sentado-halter.mp4, 540p sem áudio). Não pega Arnold, em pé, unilateral, smith, barra nem máquina. Lançado à noite junto com a rosca.

## 2026-11-07 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~41 únicos)
Antes de começar: o bi-set "vai e volta" de 04/11 tinha quebrado 6 testes antigos (fluxo-treino, 2410, 2610b, 2810, 3110, pontos-parciais) e o assistente-demo — só os testes, o app estava ok. Ajustados (helper `tests/_vaievolta.mjs` abre a aba A1/A2 antes de clicar).
**Júlia (23, iniciante, iPhone):** trocar exercício mantinha o vídeo do original (agachamento livre mostrando o Smith); "Treinou presencial com o Igor?" pra todas, com selfie valendo +50; "Encerrar" prometia pontos que não vinham; Vídeos dizia "vídeo chegando" pra exercício com animação e contava o boneco como "gravado com o Igor"; depois do descanso no bi-set a tela rolava e escondia nome/abas; Início dizia "feito ✓" com treino pela metade; lista com "descanso 90s" no A1 do bi-set; avisos "✓" acumulando 6 linhas; IA do demo sem anamnese/trocar ordem/esqueci de marcar/não apitou.
**Carla (34, Android lento):** toque duplo no "✓ → A2" marcava o A2 e abria descanso; tocar de novo no campo emendava (10 → 1120) sem conferir; drop: série 2 só no ✓ gravava as quedas vazias; Enter no bi-set jogava o peso do A2 no A1 série 2; começando pelo A2 o descanso caía no meio do par e sumia no fim; "− série" tirava só de um exercício; "‹ Corrigir" abria sempre o A1; abas cortadas em 360 px.
**Márcia (52, zoom 130%):** Pontos chamava treino incompleto e presencial de "Treino completo" e as regras estavam velhas; erro do servidor no login aparecia como "senha errada"; errar 5x não levava a lugar nenhum; abas A1/A2 "AGACHAME···" e bolinha de 9 px pra vez; esforço/nota com botões de 27 px em 360; presencial com botão apagado sem explicação; "AGACHA-MENTO" em 300 px; prêmios com o nome por cima do emoji; sem opção de letra grande, "Pts/Evol." menores e chave desligada invisível.
**Renata (29, mãe, Personalizado):** histórico "Treino completo +20"; IA dizia que pela metade não pontua; depois do presencial o Início cobrava treino; app congelado 13 h voltava com relógio em 780 min (suspeita); Express pausado à noite virava Completo de manhã; registro do mês com 1 foto jogava fora o peso; painel não marcava "senti a lombar" como dor; 5 min fora no descanso contavam quase tudo; selos do painel encavalados; "1 séries marcadas".
**Bia (19, celular velho, sinal ruim):** "Salvar na galeria" (Android) trocava o aviso da figurinha por "escolhe a imagem" (fundo preto); marcar Casa não mudava nada e "Treino em casa" vazio dizia "liberados"; programas extras sem a animação que existe; 4G lento travava 22 s em "Enviando…"; vídeo gravado de 1,5 MB baixando sozinho; trocar pra Casa não perguntava o que tem em casa; "Os dois" tratado como academia; pergunta à IA e resposta pro Igor não saíam sozinhas quando o sinal voltava; presencial sem sinal perdia a foto (suspeita); PDF depois de falha sem sinal (suspeita).

### Corrigido
- [x] Bi-set: toque duplo — o 2º toque (até 0,45 s, em outro exercício) não marca o A2 que deslizou pra baixo do dedo.
- [x] Bi-set: Enter nas reps do A1 vai pro kg do A2 na mesma série; do A2 volta pro A1 na seguinte (troca de aba sozinho).
- [x] Bi-set: começando pelo A2 não tem descanso no meio do par; o descanso vem quando a rodada do par fecha; o botão diz pra qual exercício vai ("✓ → A1").
- [x] Bi-set: "− série" tira do A1 e do A2 juntos; "‹ Corrigir" abre no exercício da última série marcada (e o botão diz o nome dele).
- [x] Bi-set: depois do descanso a tela rola até as abas A1/A2 (sabe de qual exercício é a série); abas com o nome inteiro em até 3 linhas, sem partir palavra; "SUA VEZ" escrito na aba; "Voltar pro A1, que é a vez" logo abaixo das abas.
- [x] Tocar de novo num campo já em foco substitui o número (antes emendava 10 → 1120); reps absurdas (> 100 ou > 4× a meta) perguntam "Confere as repetições" com "Corrigir" em destaque. Apagar o kg digitado não conta mais como "série preenchida sem marcar".
- [x] Drop: série marcada só no ✓ herda as quedas (kg) da série anterior de hoje e as reps do Igor.
- [x] Encerrar e "Terminou o treino?" dizem o que ela ganha de verdade: "+N pontos pelo que fez", ou "menos de 10 min não pontua"/"sem nenhum exercício completo não pontua" + "Pausando, você termina depois". Tela de feedback explica o motivo do zero.
- [x] Pontos: histórico com "Treino (4 de 7)" / "Treino pela metade" / "Treino com o Igor"; "Como ganhar" com proporcional e presencial; texto da regra atualizado. IA do demo e prompt da IA real (supabase/functions/assistente) com a regra nova.
- [x] Início: treino pela metade aparece "Treino A registrado (4 de 7) · faltaram 3…", não "feito ✓"; treino presencial com o Igor conta como o treino do dia.
- [x] Presencial: diz "Primeiro tira a foto" quando o botão está apagado; texto "pra quem treina presencial com o Igor (plano misto)"; sem sinal a foto fica guardada no celular e sobe sozinha (card com "pontos quando a internet voltar").
- [x] Trocar exercício / aparelho ocupado: vídeo (ou animação) e dica passam a ser do exercício novo; voltar pro original devolve os dele.
- [x] Vídeos: exercícios com animação deixam de aparecer em "vídeo chegando" (inclui programas extras e Hyrox); topo conta "{a} com vídeo do Igor e {b} com animação".
- [x] Lista do treino: A1 do bi-set sem "descanso 90s"; A2 com "descanso 90s depois do par".
- [x] Aviso "Exercício ✓" substitui o anterior em vez de juntar (só junta com o aviso fixo da volta).
- [x] IA do demo: anamnese, trocar a ordem dos treinos, esqueci de marcar, cronômetro não apitou.
- [x] Login: só culpa a senha quando o servidor diz que é a senha; "muitas tentativas" e erro do servidor com aviso próprio; da 2ª senha errada em diante "Esqueci minha senha" em destaque + "Chamar o Igor no WhatsApp", senha selecionada pra redigitar.
- [x] Letra: Perfil › "Tamanho da letra" (Normal / Grande / Maior, guardado no celular); esforço/nota em 2 linhas até 400 px (botões de 48 px); título do exercício não parte palavra; prêmios com o emoji acima do nome; "Pts/Evol." no mesmo tamanho; chave desligada com borda visível.
- [x] Registro do mês com 1 ou 2 fotos: peso e cintura são salvos ("Fotos: falta lado, costas"), fotos escolhidas continuam guardadas esperando as 3.
- [x] Express pausado: aba Treino segue a versão do treino pausado; card de pausado mostra "⚡ Express".
- [x] Treino largado: último uso conta só toque de verdade (salvamento automático do fim do descanso não vale), então app congelado 13 h cai no "Treino pela metade" com a hora certa. "1 série marcada" no singular.
- [x] Celular no bolso no descanso: tolerância = fim do descanso + 2 min (antes + 3, que contava quase tudo de 5 min fora).
- [x] Painel: "senti a lombar/joelho/ombro…", "incômodo" e a resposta dela também ganham selo "dor"; selos não se encavalam.
- [x] Story Android: "Salvar na galeria" mostra um aviso só (figurinha por cima da foto), embaixo, sem cobrir a arte.
- [x] Casa: "Os dois" também manda Spinning/Hyrox pro fim; programas sem aparelho com treino vêm primeiro; card de casa não diz "liberados" se o Treino em casa ainda não tem treinos; trocar pra Casa na revisão da ficha já pergunta o que tem em casa (obrigatório).
- [x] 4G lento: no máximo 6 s em "Enviando…"; depois vai pra fila e abre o card (a chamada lenta que chegar depois não duplica).
- [x] Vídeo gravado do Igor (~1,5 MB): fora do Wi-Fi só baixa quando ela toca no ▶, com o aviso do tamanho.
- [x] Sem sinal: pergunta à IA sai sozinha quando ela volta no tira-dúvidas com sinal; resposta pro Igor sai sozinha quando o sinal volta.
- [x] PDF/Hyrox/Spinning: a 2ª tentativa ("?r=") acha o arquivo guardado sem sinal.
- [x] SW v64. Teste novo: `tests/rodada-0711.mjs`; ajustados fluxo-treino, 2410, 2610b (A2 primeiro não tem descanso no meio do par), 2810, 3110, pontos-parciais, assistente-demo. Traduções das frases novas nos 6 idiomas.

### Pendente
- [ ] Publicar de novo a função `assistente` (supabase/functions/assistente/index.ts: regra de pontos proporcionais e presencial). Sem publicar, a IA real continua dizendo só "treino concluído".
- [ ] Quem vê "Treinou presencial com o Igor?": hoje aparece pra todas (agora diz "plano misto"). Esconder de quem é só online precisa de um campo de plano misto no cadastro (decisão do Igor; mexe no banco).
- [ ] "Treino" e "Vídeos" quase grudados na barra de baixo com letra grande: o espaço extra fazia as abas cortarem o nome (teste das abas com letra grande quebrou); revertido, fica pra próxima.
- [ ] Foto do presencial aceita "no aparelho" (sem o Igor): regra do Igor.
- [ ] Treino em casa sem treinos e "Aparelho ocupado" sem opção de casa: conteúdo/regra de treino do Igor.
- [ ] SUSPEITA não confirmada: compartilhar story no iPhone; seguem os pendentes de antes (migrações 021/022/023 se ainda não rodaram, WhatsApp, vídeos, fotos dos prêmios, capa do PDF clara, link definitivo da Kiwify, aviso no celular quando o Igor responde).

## 2026-11-14 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~47 únicos)
Base antes de mexer: fluxo-treino ok; rodada-2810 caiu 1 vez só por rodar junto com outros (passou sozinho e no fim). idiomas já falhava em francês ("COMME LE TÉLÉPHONE" estourando no Perfil, desde o tema claro): corrigido.

**Júlia (23, iniciante, iPhone):** Perfil chamava a basal de "dia sem treino" (1.367 em vez de 1.880 kcal); dica do ⏱ sumia depois do bi-set e o ✓ do A2 parecia cronômetro; Goblet com anilha no calcanhar mandava "somar as anilhas"; depois do "Aparelho ocupado" o voltar ficava escondido; IA do demo errava ("tem perna" → Spinning, "quanto peso no goblet", botão de 90s, "Pular" no lugar errado); "⏸ Parar" x "⏸ Pausar treino"; revisão da ficha com "—" e um "Confere" que não é botão; "? Dúvida" sem atalho; aviso cobrindo o topo quando vira bi-set; "o Igor monta seu treino" com o treino já na tela.
**Carla (34, Android lento, veio do Mfit):** sem sinal a pirâmide perdia a carga de cada série; faixa 10-12 gravava sempre 10 no ✓; "Descartar" em destaque; kg aceitava "22,5,5"/"22,,5" e perdia o número; chip "+" parecia "adicionar" e a barra passava da tela; "Pausar treino" no canto do voltar do Android; aviso tapando as abas A1/A2; a carga da última vez sumia ao digitar; card do fim travava ~0,5 s; demo com datas diferentes entre Meus treinos e o histórico e pirâmide fixa 22/25/28.
**Márcia (52, letra grande):** no tema claro o erro ficava rosa-claro (2,4:1); aviso de saúde da anamnese sumia atrás das fotos em 2,6 s; 4 opções de saúde escondidas atrás do rodapé; "Tamanho da letra" só no fim do Perfil; aviso do "esqueci" tapando ENTRAR; água com letras de 10 px e sem "hoje"; "+2 kg" laranja-claro no tema claro; "Boa! 0 de 7"; erro de senha falando "caracteres"; botões do Perfil quebrando em 3 linhas e topo do treino espremido com letra Maior.
**Renata (29, mãe, Personalizado):** Igor respondia sem ver as cargas; a resposta dele não aparecia no treino em que vale; "Descartar" em destaque; dica técnica quase invisível no tema claro; descanso pausado 25 min voltava e apitava; cronômetro na tela de bloqueio escondido no Perfil; HIIT de 35 s contava como feito (e no story/kcal); 1ª foto da Evolução no lado errado com "+ tirar foto"; pausa de 10 min jogava pro Início; Igor pede vídeo e só tinha caixa de texto. Menores: aviso da volta cobrindo 1–7; "Você ficou 25 min fora" depois de pausa dela.
**Bia (19, celular velho, sinal ruim):** sem sinal nem a animação do app abria; 1ª abertura em cascata (db.js só aos 9 s); cada versão rebaixava ~150 KB de traduções; Evolução/Resumo baixavam 200 treinos + 1500 séries a cada toque; busca "casa" trazia máquina primeiro; story sem sinal prometia +30 já contados; HIIT de casa mandando pra esteira (PDF e cardio); PDF sem aviso de onde foi parar e título "Meu treino do mês" no programa; capas sem sinal viravam blocos pretos; Vídeos falando de academia pra quem treina em casa.

### Corrigido
- [x] Pirâmide sem sinal: a carga de cada série vem das séries do último treino guardadas no celular (antes ficava "kg" e o ✓ gravava série sem carga). O celular agora guarda as séries de cada exercício. Demo lê as séries salvas (não fica mais fixo 22/25/28).
- [x] Faixa "10-12": o ✓ sem digitar grava as reps da mesma série da última vez (se estiverem na faixa) e avisa uma vez "Gravei 10 reps. Fez mais? Toca no número e corrige."
- [x] kg aceita uma vírgula/ponto só e até 2 casas ("22,5,5" → "22,5").
- [x] "Descartar treino?": "Manter" em destaque, "Descartar" embaixo; o link fica mais longe do "Continuar".
- [x] Perfil: "Num dia sem treino, seu corpo gasta umas 1.880 calorias. No dia de treino, um pouco mais." (sem a basal com rótulo errado).
- [x] HIIT/cardio de 3 min ou mais dentro do treino só conta como feito com 80% do tempo (os minutos ficam registrados; aviso diz quanto falta). Sessão só de cardio continua registrando os minutos ao finalizar.
- [x] Story sem sinal não promete +30 se o do dia já foi contado.
- [x] Anamnese: aviso de saúde num pop-up com "Entendi" antes das fotos; "↓ mais opções" quando tem opção atrás do rodapé; revisão sem "Confere" (mostra "N pra responder") e opcional vazia diz "opcional · toca pra responder". Com treino já publicado: "Enquanto o Igor ajusta, já pode começar".
- [x] Fim do treino: "Boa! X de 7" só com exercício completo; com 0, "Treino registrado (0 de 7)".
- [x] Pausa de 3 min ou mais no meio do descanso volta sem descanso ("o descanso já deu, bora a próxima série"); pausa dela fala "Pausa de N min" (não "você ficou fora").
- [x] Pausa sozinha de 10 min fica na tela do treino com véu "Pausei seu treino · Continuar de onde parei / Ir pro Início".
- [x] "⏸ Pausar treino" foi pro canto direito (o relógio pro esquerdo): não fica no lugar do voltar do Android.
- [x] Dica do ⏱ some só depois que ela usa aquele tipo de botão num exercício sozinho (o bi-set não "ensina" o Leg Press); dica do bi-set diz que o botão laranja marca a série.
- [x] Goblet com anilha no calcanhar não pede "soma das anilhas" (halter). Trocou de exercício: "⇄ Trocado só hoje · ↺ Voltar pro…" à vista, fora do Dica e opções.
- [x] Timer de exercício: "⏸ Pausar tempo" / "▶ Continuar" e "Sair e pausar o treino" (antes "Parar" x "Pausar treino").
- [x] IA do demo: "tem perna" não cai mais no Spinning; "quanto peso no goblet" e "posso fazer com halter" têm resposta; botão de 90s explicado; "Pular exercício" no lugar certo.
- [x] "? Dúvida" no exercício: atalhos "como faço?", "quanto peso na 1ª vez?", "era pra sentir onde?" que completam a frase.
- [x] Avisos na tela do treino: mais curtos (2,8 s) e menores; o aviso fixo da volta vai pra baixo (não cobre 1–7 nem as abas A1/A2). No login o aviso fica em cima (não tapa ENTRAR/ESQUECI).
- [x] Chips dos exercícios: opcional com ♥ (HIIT) e contorno tracejado (antes "+"); dividem a largura e cabem numa linha em 360 px (até 8).
- [x] "última vez: 25 kg × 10" embaixo da série quando ela digita (a referência não some).
- [x] Card do fim: a arte do story é desenhada depois que a tela aparece (sem travar ~0,5 s no celular lento).
- [x] Demo: datas do histórico do Smith/Puxada iguais às de Meus treinos.
- [x] Painel: "Ver as cargas dela nesse treino" no Responder (kg × reps de cada exercício; ⚠️ no exercício citado no comentário).
- [x] Treino: "💬 Do Igor sobre o último Treino B: …" no topo do treino em que o recado vale (fecha no ✕).
- [x] Nos 3 primeiros descansos: "Vai bloquear a tela? Ligar o cronômetro na tela de bloqueio" ali mesmo.
- [x] Evolução: a 1ª foto fica no lado do "Antes" com a data; o outro quadro diz "Próxima foto: dezembro" (sem "+ tirar foto").
- [x] Respostas do Igor: quando ele pede vídeo/foto, botão "📎 Mandar vídeo/foto no WhatsApp" com a mensagem pronta.
- [x] Tema claro: erro em vermelho escuro (6:1), dica técnica e dica do próximo em laranja escuro, "+2 kg" com a cor de texto do tema.
- [x] "Aa" na entrada, no login e na troca de senha do 1º acesso (Normal → Grande → Maior).
- [x] Senha: "pelo menos 6 letras ou números (você digitou 5)" (app e painel).
- [x] Água: anel cresce com a letra, "de 2,3 L" maior, bolinhas e dias maiores, "hoje" escrito.
- [x] Letra Grande/Maior: Normal/Grande/Maior e Escuro/Claro/Igual ao celular em lista; topo do treino quebra em linhas inteiras; abas "Treino" e "Vídeos" não grudam mais (pendente de 07/11).
- [x] Animações do app abrem sem sinal depois da 1ª vez (guardadas no celular); aviso de sem sinal dos Vídeos explica isso.
- [x] 1ª abertura: banco, supabase e textos começam a baixar juntos (modulepreload); foto da entrada com prioridade baixa.
- [x] Traduções separadas por idioma (`js/i18n/<id>.js`, gerado de `js/i18n-fonte.js`): quem usa português deixa de baixar ~150 KB a cada versão; inglês baixa só o en.js (~40 KB).
- [x] Evolução/Resumo: treinos, cargas, pontos e medidas com 3 min de cache (limpa quando ela registra treino, foto ou pontos); Início continua sempre fresco.
- [x] Busca "casa" nos Vídeos sem máquina/banco/polia; Vídeos diz "antes de treinar" pra quem treina em casa.
- [x] HIIT de casa: PDF com corrida parada/polichinelo/degrau; cardio de 20 min começa pela opção de casa.
- [x] PDF: aviso "PDF salvo em Arquivos › Downloads" (iPhone) / "na pasta Downloads" (Android); título do compartilhar com o nome do programa.
- [x] Capas dos programas sem sinal: degradê laranja em vez de bloco preto.
- [x] Francês: "Igual ao celular" = "Système" (não estoura mais o botão).
- [x] SW v70. Teste novo `tests/rodada-1411.mjs`; ajustados rodada-2610b (véu da pausa), rodada-2810 (Manter/Descartar), rodada-3110 (pausa de 2 min volta com o descanso).

### Pendente
- [ ] Animação própria pro "Goblet com anilha no calcanhar": a do agachamento goblet não mostra o calcanhar na anilha e o teste de animações (decisão das animações do Igor) pede "sem animação" até ter uma certa.
- [ ] SUSPEITA (sem Android de verdade): "Baixar em PDF" pode abrir o compartilhar em vez de baixar quando o gerador já está guardado.
- [ ] SUSPEITA (sem celular de verdade): apito do descanso com a tela bloqueada; agora o app oferece o cronômetro na tela de bloqueio no próprio descanso.
- [ ] Seguem: publicar de novo a função `assistente`, campo de plano misto pro "Treinou presencial", foto do presencial "no aparelho", treinos em casa e "Aparelho ocupado" em casa (conteúdo do Igor), migrações 021/022/023 se ainda não rodaram, WhatsApp, vídeos, fotos dos prêmios, capa do PDF clara, link definitivo da Kiwify, aviso no celular quando o Igor responde. Nada de banco novo nesta rodada.

## 2026-11-21 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~46 únicos)
Base antes de mexer: fluxo-treino, regressao ok. Foco novo: cadastro por convite (19/11), série de reconhecimento, volume do treino, HIIT/casa da migração 025.

**Júlia (23, iniciante, iPhone):** ⏱ do drop abria o descanso antes das quedas; Pontos sem dizer quanto vale "Semana completa"/"Desafio"; convite falando de Mfit e espera sem prazo; 4 jeitos de terminar no último exercício; voltar do iPhone no convite saía do app; ⚡ servindo pra Express e pra dica técnica; "Volume do treino: 738 kg" sem referência; HIIT sem os tempos forte/leve à vista; drop na 1ª vez sem peso nas quedas; convite sem "repete a senha" e "Sair" sem perguntar.
**Carla (34, Android lento, veio do Mfit):** reconhecimento entrava no histórico da Puxada (carga nova sumia, dias viravam "parcial"); pular o reconhecimento deixava o treino incompleto; "+1460%" comparando com treino pela metade; pirâmide sem histórico mostrava "kg" e gravava o peso da série 1; "reconhecimento" em Minhas cargas; voltar do Android no descanso virava "ficou fora"; reps que caíram não apareciam; sem anotação de regulagem; 2º toque no bi-set engolido sem aviso; chip "R" quebrando a fila em 2 linhas.
**Márcia (52, letra grande):** "Aa" apagava tudo o que ela digitou; convite sem repetir senha e "Sair" sem confirmar; kg "22,5" cortado com zoom; tema claro com placeholder/bordas apagados (2,8:1 e 1,7:1); "↓ mais opções" por cima de "Diabetes"; "anamnese"/"HIIT"/"20 x 21 perguntas"; abas A1/A2 cortando palavra com zoom; "Próxima" saindo da caixa; espera sem Aa nem prazo; "Aa" em ciclo escondido e aviso cobrindo o título.
**Renata (29, mãe, Personalizado):** pausa sozinha deixava a tela acesa e o relógio correndo; cronômetro que acabou com o app fechado marcava a série; Igor manda trocar e o app não deixa; volta depois de 60 min direto no treino rodando; aviso da volta curto e no topo; painel sem pausas nem o que faltou; aba Treino "Continuar (0/7)"; peso do registro do mês sumia ao recarregar; voltar do Android tratado como "sumiço"; "Treinos por mês" contando treino pela metade.
**Bia (19, celular velho, sinal ruim):** HIIT/Tabata precisando de um toque a cada tiro; "o máximo que der" gravando série vazia; PDF do HIIT em casa apagando os tempos do Igor; oferta de cardio depois do HIIT em casa; nome curto "Bike"/"Em casa" no story; circuito feito como séries seguidas (suspeita); Início sem atalho pro Treino em casa; aviso do PDF no meio do descanso; animação baixando 2 vezes; PDF "1 exercícios" e 5 folhas pra 5 linhas, "sem peso" só em alguns.

### Corrigido
- [x] Reconhecimento (aquecimento) não entra mais no histórico, na "Última" nem em Minhas cargas do exercício de verdade; não conta como exercício do treino (pular não deixa incompleto, não perde os 50 pts); chip "R" estreito (a fila cabe numa linha).
- [x] Volume: só compara treino inteiro com treino inteiro (Express com Express); chama "Peso total levantado" e na 1ª vez explica "soma de tudo que você levantou… da próxima vez a gente compara".
- [x] Pirâmide sem histórico: a série 2+ mostra o peso que vai ser gravado (o da anterior) e avisa uma vez "Gravei 40 kg, igual à anterior. Subiu? corrige".
- [x] "o máximo que der" (sem número): o ✓ pergunta "Quantas saíram?" em vez de gravar vazio (2º toque marca assim mesmo).
- [x] Drop: o ⏱ antes das quedas não abre o descanso ("Agora as quedas, sem descansar…"); dica diz "toca no ⏱ só depois da última queda"; queda na 1ª vez sugere ~75% do peso; "↳ queda" não parece mais botão.
- [x] "Aa" não apaga o que ela digitou (convite, login, 1º acesso) e diz o que o próximo toque faz; aviso some ao salvar a senha.
- [x] Convite: "Repete a senha"; voltar do celular volta pra entrada; espera com "Aa", prazo ("normalmente em até 1 dia"), WhatsApp em destaque e "Sair" com "Ficar" em destaque; sem "anamnese/Mfit" ("sua ficha: umas perguntas rápidas…"); aviso de saúde sem "HIIT" ("treino intenso: tiros, pular, correr"); Início sem "20 perguntas".
- [x] Pausa sozinha (10 min): solta a tela e para o relógio. Volta depois de 10+ min fora: véu "Pausei seu treino · faz uma série leve antes"; menos que isso: aviso fixo embaixo numa frase só.
- [x] Cronômetro de exercício que acabou com o app fechado há mais de 1 min: pergunta "Fez tudo? / Fiz só X min" (antes marcava sozinho e inflava minutos/kcal).
- [x] Voltar do Android = pausa dela (guarda o descanso, "Pausa de N min").
- [x] Aba Treino: "Continuar Treino A · 2 séries feitas" (não "0/7").
- [x] Registro do mês: peso e cintura ficam no rascunho junto das fotos.
- [x] Aparelho ocupado: sempre com "Outro exercício (o Igor pediu…)" com sugestões; painel: "✎ Mudar o treino dela" direto no Responder.
- [x] Feedback com texto dela leva pro Igor "⏸ N pausas · faltou: …" (sem texto não vira feedback pra responder).
- [x] Evolução: "Treinos por mês" só com treino completo (igual ao desafio).
- [x] Pontos: "Meta da semana batida (4 treinos completos na semana)" e "Desafio do mês (16 treinos completos no mês)".
- [x] Último exercício: só "✓ Finalizar treino" (sem "Encerrar"); nos outros, "Parar o treino antes do fim".
- [x] Dica técnica com 💡 (⚡ fica só pro Express); HIIT mostra "30s forte / 30s leve · eu apito a cada troca. Dá pra parar antes".
- [x] HIIT/Tabata: acabou o descanso curto (≤30 s ou forte/leve), o próximo tiro começa sozinho.
- [x] Card: HIIT do programa (circuito em casa) conta como cardio (sem oferta de "cardio de 20 min"); nome "HIIT · Bike", "HIIT · Em casa · circuito" na sessão, card e story.
- [x] Início de quem treina em casa: atalho "🏠 Treino em casa".
- [x] PDF: não abre o compartilhar se ela já saiu pro treino; HIIT de programa mantém os tempos do Igor (+ opção de casa); "1 exercício" no singular; programa curto continua na mesma folha; "sem peso" em todo exercício de tempo.
- [x] Animação baixa uma vez só (antes 2 downloads em paralelo).
- [x] Minhas cargas com "× reps"; histórico mostra "−2 reps" quando o kg é o mesmo e as reps caíram.
- [x] "📝 anotar regulagem" por exercício (fica no celular e aparece sempre embaixo das séries).
- [x] Bi-set: 2º toque rápido avisa "Toca de novo pra marcar essa série".
- [x] Letra grande/zoom: coluna Nº e botão encolhem (kg não corta); abas A1/A2 uma embaixo da outra; rodapé da anamnese quebra em linhas com "Próxima" em cima; "↓ mais opções" dentro do rodapé (não cobre "Diabetes").
- [x] Tema claro: placeholder #6b6b73 (5:1), bordas de campo/botão vazado/opções #8a8a93 (3:1).
- [x] Demo: convite não herda nascimento/peso/altura da Ana.
- [x] SW v80. Teste novo `tests/rodada-2111.mjs`; ajustados animacoes, convite, ocupado, volume, rodada-2410, rodada-2510b, rodada-2610b, rodada-3110.

### Pendente
- [ ] Circuito de casa (HIIT "Em casa · circuito"): fazer 1 de cada e repetir as voltas, ou 4 séries de cada? Regra de treino do Igor (hoje: séries seguidas de cada).
- [ ] Liberar Vídeos/tira-dúvidas pra quem ainda espera liberação no convite: decisão do Igor (hoje não vê nada antes de liberar).
- [ ] Aviso no celular quando o Igor libera o cadastro: precisa do push (fase 2).
- [ ] Anotação de regulagem fica só no celular (trocou de celular, perde): subir pro banco precisa de tabela nova — decisão do Igor se vale.
- [ ] Interrupções/o que faltou só chegam pro Igor quando ela escreve algo no feedback (sem texto, não entra na lista pra responder, pra não lotar o painel).
- [ ] Seguem: publicar de novo a função `assistente`, campo de plano misto pro "Treinou presencial", foto do presencial "no aparelho", "Aparelho ocupado" em casa, migrações 021/022/023 se ainda não rodaram, WhatsApp, vídeos, fotos dos prêmios, capa do PDF clara, link definitivo da Kiwify, aviso no celular quando o Igor responde. Nada de banco novo nesta rodada.
## 04/11/2026 — Plano de corrida (estilo Runna) — ramo `corrida-plano`, não lançado
- [x] Programa extra "Corrida": plano por meta (5/10/21 km), dias e data da prova; ritmos por VDOT; treino guiado por blocos com apito; teste de 3 km e prova recalculam o ritmo; plano "do zero" corre/caminha; kcal pelo peso dela; registra como `Corrida · ...` (incompleto não pontua). Traduções nos 6 idiomas. Teste: `tests/corrida.mjs`. Regras: docs/metodologia/corrida.md.
- [x] Pular bloco conta o tempo corrido até o toque (não o último quadro do relógio).
- [ ] Fase 2: Igor ver/ajustar o plano da aluna no painel (precisa de tabela no Supabase) e puxar distância/pace do Strava.

## 2026-11-23 — Corrida trazida pra versão atual (ramo corrida-v3, não lançado)
- [x] Plano de corrida (ramo corrida-plano-v2 de 05/11) nunca tinha ido pro main; reaplicado sobre o main atual: rota corrida/corridaTreino, card nos Programas extras, fila offline aceita "Corrida ·", js/corrida.js no cache (SW v83), 158 textos da corrida em js/i18n-fonte.js + js/i18n/* regenerados.
- Testes: corrida, fluxo-treino, regressao (375 e 360), hyrox, express, bibliotecas, rodada-2111, idiomas (6 línguas) — todos passando.
- [ ] Fase 2 (relógios), caminho escolhido pelo Igor: direto com cada marca (grátis). Ordem: Garmin (Training + Activity API, cadastro dele) e Apple Watch (WorkoutKit/HealthKit no app iPhone, nova revisão da Apple); depois COROS, Suunto, Amazfit/Zepp (cadastros de parceiro) e Polar (AccessLink, só puxar).
- [ ] Painel do Igor ver/ajustar o plano de cada aluna: precisa guardar o plano no banco (hoje fica só no celular dela) — migração a mostrar antes.

## 2026-11-25 (noite) — Prêmios novos (ramo premios-plano-camiseta, lançado à noite com o ok do Igor)
- [x] Prêmios de pontos agora são só dois: camiseta do time (3.500 pts, modelos Essencial, Treino Feito e Constância, fotos das costas em icons/premios/) e plano trimestral da consultoria (12.000 pts). Valores escolhidos pelo Igor.
- [x] Sai o "vale até" do trimestre: os pontos não zeram. Troca continua pelo WhatsApp. Barra de progresso por prêmio. SW v84.
- [x] Traduções nos 5 idiomas; traducao-critica e idiomas ajustados. Testes de navegador não rodaram (sem Chromium nesta máquina).
- [ ] Publicar a função assistente (texto dos prêmios novos) no Supabase.

## 2026-11-25 (noite) — Bônus do ranking do mês (ramo ranking-bonus)
- [x] 1º lugar +700, 2º +400, 3º +200 (valores do Igor). Empate: na frente quem chegou primeiro ao número de dias. Só quem aparece no time (ativa e sem sair do ranking).
- [x] supabase/migracao-027-bonus-ranking.sql: fn_ranking_mes (ordem com desempate), fn_bonus_ranking (paga o mês que acabou, sem pagar duas vezes), fn_comunidade devolve pos e bonus, pg_cron dia 1º 00:05 de Brasília. Testada num Postgres 16 local (pg_cron simulado): 3 pagas, segunda rodada paga 0, aluna fora do time e sessão sem exercício não contam, virada do mês no fuso certo.
- [x] Tela: linha do bônus e do desempate no Ranking do mês, linha nova no "Como ganhar", histórico "1º lugar no ranking do mês". 5 idiomas. SW v85.
- [ ] Igor rodar a migração 027 no SQL Editor antes de 30/11 (sem ela os pontos não caem).
- [ ] Publicar a função assistente.
## 25/11/2026 — Crítica "sem dó" da experiência da aluna (Igor: "pode fazer tudo")
- [x] Tela do exercício: aparelho ocupado, + série / − série e regulagem dentro de "⋯ Mais opções" (fechado); ficam à vista kg, reps, ✓, Execução, Dúvida, Senti dor e histórico.
- [x] Sem o interruptor "Exercício concluído?": marcou a última série, passa sozinho (já fazia); fez só parte, o botão de baixo vira "Próximo exercício" e pergunta se esqueceu de marcar.
- [x] Aviso da sessão cobre a barra de cima inteira (não fica texto em cima do "1 de 7 exercícios feitos").
- [x] Explicação do bi-set/circuito só nos 2 primeiros que ela vê.
- [x] Início: um card do Igor por vez (resposta nova esconde o recado); Tira-dúvidas e O time lado a lado; "Sua semana passada" mais embaixo.
- [x] Card de treino que não pontuou (menos de 10 min / nada completo): sem "Postar no story", mostra "Voltar pro início".
- [x] Vídeos: some o "0 com vídeo do Igor" enquanto não tiver vídeo dele.
- [x] Feedback: 5 carinhas (quanto cansou) e 5 estrelas (curtiu?), gravando 2/4/6/8/10 (mesma escala do painel).
- [x] Abas: 5 (Pontos foi pra dentro de Evolução, com o atalho "⭐ pts ›" no topo e "‹ Evolução" na tela de pontos).
- [x] Perfil: configurações (cronômetro, Strava, letra, tema, idioma, lembretes, time, passeio, senha, sair, excluir) dentro de "⚙️ Configurações".
- [x] Prêmios: botão "Quero esse" em cada prêmio liberado (WhatsApp já com o nome do prêmio e os pontos).
- [x] Letra cinza mais clara (escuro #aca79f, claro #55555c).
- O aviso "Seu navegador não aceita lembrete" já não aparecia no app das lojas.
- SW v84.

## 26/11/2026 — Correções do Igor (prints do celular)
- [x] Story com a foto dela: no Android "Salvar na galeria" não salvava, e mandando pro WhatsApp/Instagram a arte sem fundo ficava preta. Agora ela escolhe a foto no app e o app junta foto + arte numa imagem 1080x1920 (JPEG) que vai pro compartilhar normal. No iPhone continua o "copiar só a arte" como opção.
- [x] Ranking do mês no Início (pódio, a posição dela, bônus do top 3), logo abaixo do desafio/meta; toca e abre O time.
- [x] "🎁 Loja do time" no Início (camiseta + quanto falta) e a tela de pontos com o título "Loja do time".
- [x] Carinhas do "Quanto cansou?" no tema claro: a escolhida não mudava de cor (regra do claro ganhava do .on). Agora fica laranja.
- Passeio guiado atualizado (ranking e loja no lugar do "O time"). SW v87. Teste: tests/fix-2611.mjs.

## 26/11/2026 — Crítica de fora + correções (ramo `critica-2611`, lançado na noite de 26/11 com o ok do Igor)
- [x] Água: letras dos dias da semana seguiam o idioma do celular, não o do app (agora usam o idioma escolhido).
- [x] Pular descanso: a trava de 8 s ("acabou de pular, tá só anotando") vazava pra outro exercício e a série seguinte ficava sem descanso. Agora só vale no mesmo exercício.
- [x] Botões do cronômetro de descanso não quebram mais o texto ("+15s") em tela estreita.
- [ ] Migração 028 (pronta, NÃO rodada, decisão do Igor): pontos de treino só 1 vez por dia; meta da semana e desafio do mês contam dias, não sessões. Hoje dá pra acumular +50 por sessão sem limite.
- [ ] Senha inicial = número do WhatsApp: adivinhável até a aluna trocar. Avaliar link de primeiro acesso.
- SW v89 (junto com as correções do dia).

## 26/11 (2ª rodada do crítico)
- Etiquetas curtas no lugar do texto longo de técnica (Bi-set, Pirâmide, Drop, Parciais, Opcional).
- Chips da sessão numerados, verdes quando feitos; HIIT/Extra nomeados.
- Pular pergunta sobre séries não marcadas; título do feedback curto ("Treino registrado (a de b)").
- Nota só com estrelas; "Como ganhar pontos" recolhido; foto vazia compacta; filtros por grupo nos vídeos.
- Aviso de vencimento em linha; meta de água visível também pro admin.
- Testes ajustados ao novo texto/estrutura (preload abre <details>).

## 2026-11-28 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~46 únicos)
Base antes de mexer: fluxo-treino e regressao ok. Foco novo: carga/pirâmide e histórico, letra grande depois do 25/11, conversa com o Igor, PDF das planilhas, dados no 4G.

**Júlia (23, iniciante, iPhone):** treino "completo" em 27 s ganha +50, desafio e ranking; série sem kg sem aviso (dica da 1ª vez embaixo das séries); recado do Igor grudado em todo exercício; duas 🥇 no ranking do demo; Vídeos "com o Igor" e só boneco; 8 ou 7 exercícios?; no bi-set Execução/Dúvida/Senti dor iam pra baixo; passeio "cada treino vale pontos" e "anamnese"; "✎ anotar" pra ver o exercício; tira-dúvidas do demo sem reps/lado, sem mini band, drop junto com pirâmide.
**Carla (34, Android lento, veio do Mfit):** "Fez as 12: tenta subir" com 12/10/7; pirâmide gravava a série 2 mais leve que a 1 de hoje; treino de 44 s com +50 e recorde; caixa de corrigir série quebrada em 360; corrigir exercício de tempo pedia kg; Meus treinos do demo "7 de 7" vazio; aviso do bi-set cobrindo o descanso; voltar do Android preso entre abas; Resumo da semana com "‹ Início" vindo da Evolução; pirâmide sem as reps da última vez.
**Márcia (52, letra grande):** feedback dizia "Treino registrado" antes de enviar; 1★ lasquinha e 5★ vazando; letra Maior estourando a sessão; Loja rolando de lado; descanso com botão em cima do título e +15s sozinho; erro do feedback com "esforço/nota" (não está na tela); "anamnese" em 4 lugares; e-mail sem ".com" virava "senha errada"; contraste do tema claro (chip verde 2:1, laranja 4:1); toques < 44 px (filtros, pts, "Como ganhar", chip R).
**Renata (29, mãe, Personalizado):** ranking conta dia com 1 série de 6 s; botão "Mandar vídeo" quando é o Igor que vai mandar; conversa com o Igor com a fala nova no fim; "faltou: …" aparecendo como se ela tivesse escrito; Express ignorado ao continuar treino pausado; exercício de tempo feito antes de 10+ min fora sumia sem perguntar; "Ficou N min fora" menor que o real; fotos com 3 dias de diferença viram Antes/Agora e +80 duas vezes; foto só de frente "sumia" do card; "faz uma série leve" seguido de "bora a próxima série".
**Bia (19, celular velho, sinal ruim):** "Postar no story" aparecia antes da foto e não fazia nada; PDF "Em casa" mandando seguir A, B, C, D e com o mesmo nome do da academia; vídeo do Leg Press com 3 MB avisando 1,5 MB; 1ª abertura lenta só com o logo; "Abdominal infra" e "90/90" sem animação; Vídeos sem "Em casa" à mão; Início de quem treina em casa mandando o treino da academia; PDF de programa curto em 2 folhas; capa preta sem sinal; camisetas da Loja em PNG pesado.

### Corrigido
- [x] Pirâmide: a sugestão da série nunca fica abaixo da série anterior de hoje (subiu na 1ª, a 2ª não grava mais leve); a "última vez" da série (kg × reps) aparece antes de digitar.
- [x] "Fez as 12: tenta subir" só quando TODAS as séries bateram o topo; senão "Fez 12/10/7: mantém o peso e busca as 12 em todas".
- [x] Feedback: título "Falta enviar · a de b feitos" até tocar em Enviar; erro com os nomes da tela ("Falta responder: Quanto cansou?…").
- [x] Nota do treino: uma estrela por botão, acende até a escolhida (cabe em 288 px).
- [x] `[hidden]` sempre esconde: "Postar no story" só aparece depois de escolher a foto.
- [x] PDF: planilha "Em casa" com o nome na capa e no arquivo ("Treino-Em-casa-novembro") e a ordem só com as letras que existem; programa curto (1 treino, até 8 exercícios) cabe na capa (1 folha).
- [x] Leg Press 45 recodificado em 540p (3 MB → 1,4 MB), igual aos outros vídeos.
- [x] Cronômetro de exercício que acaba com o app de lado espera ela voltar e pergunta "Fez tudo?" (não some atrás da tela "Pausei seu treino"); depois da tela de pausa não vem "bora a próxima série"; "Ficou N min fora: tirei M min parados" com o tempo real.
- [x] Treino pausado: tocar em Express avisa que ele já começou no Completo (antes trocava só na tela e continuava o longo).
- [x] Conversa com o Igor: o card do Início mostra só a fala nova dele; no Perfil o nome dela vira "Você:"; "⏸ pausas · faltou: …" não aparece mais como se ela tivesse escrito (continua indo pro Igor).
- [x] "📎 Mandar vídeo/foto" só quando o Igor pede o vídeo DELA (não com "te mando o vídeo").
- [x] Recado do Igor inteiro no 1º exercício e no exercício que ele cita; nos outros, uma linha "💬 Recado do Igor ›".
- [x] Lista do treino: "7 exercícios + 1 opcional".
- [x] Bi-set: Execução/Dúvida/Senti dor sempre logo embaixo do nome. Série marcada sem kg: aviso na hora "Marcou sem o peso: anota o kg…" (1 vez por treino; o "Anotar o peso?" embaixo das séries já existia). A dica "1ª vez" continua embaixo (em cima, as 3 séries do Leg Press não cabiam na 1ª tela).
- [x] "anamnese" → "ficha" (convite, Início, Evolução, Perfil "Minha ficha (saúde e objetivo)", passeio); passeio "Treino completo vale 50 pontos".
- [x] Descanso: "▾ ver exercício" (antes "✎ anotar"); com letra grande o botão sai de cima do título e Pular fica sozinho com −15s/+15s juntos embaixo; aviso do bi-set vai pra baixo com o descanso aberto.
- [x] Login: e-mail incompleto diz "Confere o e-mail" (não gasta tentativa); "Esqueci a senha" avisa embaixo do botão (não cobre o ‹ Voltar e o Aa).
- [x] Evolução: foto só de frente mostra "Frente ✓ · falta lado, costas"; corrigir série com campos e botões do app (360 px ok); exercício de tempo sem ✎.
- [x] Voltar do Android: Início → aba empilha, aba → aba troca no lugar, aba → Início volta; Resumo da semana "‹ Voltar" volta de onde veio.
- [x] Vídeos: texto "animação em todos, e os vídeos do Igor vão entrando aqui"; quem treina em casa tem "Em casa" logo depois de "Todos".
- [x] Quem treina em casa e tem a planilha "Em casa" já abre nela no Início (1ª vez, sem escolha guardada).
- [x] Animação pra "Abdominal infra", "Abs infra" e "90/90".
- [x] Capa dos programas/Hyrox/Corrida com o degradê laranja sem sinal (não fica preta).
- [x] Camisetas da Loja em WebP (93 KB → 36 KB).
- [x] Aviso de "internet lenta" na 1ª abertura começa a contar antes do CSS baixar.
- [x] Letra Maior: Loja sem rolar de lado, chips sem quebrar "1-2", cabeçalho REPS sem cobrir FEITO, chip R 30 px; toques de 44 px (filtros dos Vídeos, "⭐ pts", "Como ganhar"); tema claro: laranja de texto #a84300 (5:1) e chip feito verde escuro.
- [x] Demo: ranking desempatado como no banco (uma 🥇 só); Meus treinos de exemplo com as séries; tira-dúvidas responde drop (separado da pirâmide), reps/lado, sem mini band, nome de exercício do treino; resposta de "esqueci de marcar" sem a chave que saiu.
- [x] SW v91. Teste novo `tests/rodada-2811.mjs`.

### Pendente
- [ ] Treino "completo" em menos de 10 min ganha +50, conta no desafio e no ranking (Júlia/Carla): regra de pontos do Igor + banco (os pontos são dados pelo banco). Proposta: completo com menos de 10 min = "registrado", sem pontos. Junto da decisão da migração 028.
- [ ] Ranking do mês conta dia com 1 série de 6 s (Renata): `supabase/migracao-029-ranking-so-treino-que-conta.sql` PRONTA, NÃO RODADA — decisão do Igor (só conta o dia com treino que pontua). No schema.sql ficou comentada.
- [ ] Fotos do registro com 3 dias de diferença viram Antes/Agora e dão +80 de novo (vira o mês): regra de pontos do Igor (sugestão: próximo registro só 25-30 dias depois).
- [ ] 1ª abertura no 4G fraco: o app inteiro (corrida, spinning, Hyrox, story) baixa junto com o login. Dividir em pedaços é mudança grande; nesta rodada só o aviso de internet lenta ficou mais cedo.
- [ ] Seguem os de antes: migrações 027 (antes de 30/11!) e 028, publicar a função `assistente`, WhatsApp, vídeos, fotos dos prêmios, link da Kiwify, aviso no celular quando o Igor responde.

## 28/11 (noite) — Decisão do Igor: treino com menos de 10 min não conta ("sim")
- [x] App: treino de musculação (2+ exercícios) com menos de 10 min não pontua, não vira story e não conta na meta, no desafio, no "🔥" nem no ranking, mesmo com todas as séries marcadas; o feedback avisa. Cardio/spinning/corrida e presencial seguem as regras de antes.
- [x] `supabase/migracao-029-ranking-so-treino-que-conta.sql` refeita com a regra (pontos, meta, desafio e ranking). Serve com ou sem a 028 (mantém a que estiver valendo); a 028 também ganhou a regra. Testada num Postgres 16 local nos dois casos: 7/7 em 30 s = 0 pts e fora do ranking; 7/7 em 30 min = 50; 3/7 em 12 min = 20; 1 série de 6 s = fora; presencial = 50. Acrescentada no fim do schema.sql.
- [x] Demo: no modo demo os testes antigos (que terminam o treino em segundos) desligam a regra pela pré-carga `_abre-detalhes.mjs`; `?demo&regra10` liga. Teste no `tests/rodada-2811.mjs` (bloco 11). SW v92.
- [ ] Igor rodar a migração 029 no SQL Editor (depois da 027). Sem ela o app já mostra "não pontua", mas o banco ainda dá os +50.
- [ ] Publicar de novo a função `assistente` (a IA ainda diz "treino completo vale +50" sem falar dos 10 min).

## 01/12/2026 — Planilha de corrida montada pelo Igor (cfg.fixo)
- [x] Corrida: a planilha pode vir pronta do Igor (`cfg.fixo`: semana a semana, cada treino com trechos, ritmos `cfg.ritmos` e FC `cfg.fcs` dele). O app só calcula datas, tempo e o treino guiado; não muda nada do que ele escreveu. Primeira: a Meia das Pontes do próprio Igor (planos_corrida b447bd7a…, 14 semanas, 507 km).
- [x] Celular sem planilha guardada puxa a última planilha liberada pelo Igor (antes só atualizava quem já tinha uma).
- Teste: `CFG=… node tests/corrida-planilha-igor.mjs` (375 e 360). corrida, corrida-aprovacao e fluxo-treino passando. regressao.mjs quebra numa função do próprio teste (`terminarTudo` não existe), já antes desta mudança.

## 2026-12-05 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~42 únicos)
Base antes de mexer: fluxo-treino ok. Foco novo: o que entrou desde 28/11 (senha provisória, Aparelho ocupado por exercício, Seu mês, card Relógio, execução mais limpa, planilha Em casa).

**Júlia (23, iniciante, iPhone):** card "8/7 exercícios" e "faz inteiro" pra quem fez tudo em menos de 10 min; 1º acesso dizendo que a senha é o WhatsApp; "Rest-pause · Cadência 2s" cru; "Seu mês" com "sem culpa" pra novata; Aparelho ocupado escondido no ⋯ e troca às cegas; etiquetas da lista sem explicação; "animação em todos" com 7 sem; ranking pula do 5º pro 7º; "Marca o Igor no story" sem botão de story; card Relógio mandando baixar outro app.
**Carla (34, Android lento, veio do Mfit):** queda do drop sugerida (75%) não era salva; "Outro exercício" com nome parecido juntava o histórico sem avisar; troca oferecia a mesma máquina (flexora → flexora) ou outro movimento (elevação → abdução); troca no meio do exercício bagunça Meus treinos; pirâmide nunca dizia "sobe"; ✓→A2 lento sem resposta; fechar e abrir no descanso caía no Início; "22.5" com ponto; Minhas cargas com exercício no treino errado; tela do exercício com recado em todo exercício.
**Márcia (52, letra grande):** textos de senha com WhatsApp; botão "▶ 1 min cada lado" cortado; Seu mês 15 x desafio 3; "TREINO REGISTRADO" cortado e data 1,7:1 no tema claro; estrelas vazias 1,9:1; Aparelho ocupado longe; cabeçalho das séries menor no Maior, ✓→A2 cortado, abas 15 px; filtros dos Vídeos com 30 px (voltou); "animação em todos"; meta da água com ~10 px. Menores: Garmin volta pro Início, erro de senha sem dizer o campo, aviso do Aa cobrindo "Esqueci".
**Renata (29, mãe, Personalizado):** cardio que o iPhone fechou virava "✓ feito" de 20 min sem perguntar; Express sem texto virava feedback pra responder e "⚡ Express" aparecia como fala dela; aviso da volta sumia em 3 s em cima do relógio; pausa de 3 h sem lembrar de aquecer e "180 min"; Seu mês 16 x desafio 4 e "mês fechado" antes do fim; Express como "Treino completo" em Pontos e no card; "Próxima foto: janeiro" em janeiro; "pausado há 20h" sem ela pausar e "de sábado" no sábado; "Última série!" depois da 1ª de 2; SUSPEITA: chip da tela de bloqueio no iPhone promete o que não apita.
**Bia (19, celular velho, sinal ruim, treina em casa):** sem sinal, trocar pra planilha Em casa não fazia nada; Mobilidade/Abdômen de 8 min feitos inteiros com "faz inteiro"; card prometendo "pontos quando a internet voltar" pra treino que não pontua; 9,5 s no logo com Wi-Fi sem internet; card "chama o Igor pra adaptar pra casa" tendo a planilha Em casa; Treino em casa em 4º nos programas; app pré-baixa spinning/corrida/PDF pra quem não usa; vídeo "uns 1,5 MB" pra arquivo de 480 KB; PDF do HIIT com frase emendada e texto de casa na bike/esteira; "SENTI / DOR" quebrado em 360.

### Corrigido
- [x] Drop na 1ª vez: a queda vazia grava o número sugerido na tela (75% da série), igual ao kg da série ("o que aparece é o que fica salvo").
- [x] Cardio/prancha rodando quando o celular fechou o app: ao abrir pergunta "Fez tudo? / Fiz só mm:ss" (nunca marca o tempo inteiro sozinho).
- [x] Senha: login, 1º acesso e Perfil falam da "senha provisória que o Igor mandou" (nada de "é o seu WhatsApp"); trocar senha com tudo vazio diz qual campo falta.
- [x] Card do fim: conta só os obrigatórios (sem "8/7"); feito inteiro e curto diz "Feito inteiro ✓ … menos de 10 min não pontua (regra do time)"; sem sinal e sem pontos diz "envio quando a internet voltar"; Express aparece no card; título não corta com letra Maior; data legível no tema claro.
- [x] Programas com menos de 10 min avisam "sozinho não pontua (menos de 10 min)".
- [x] Aparelho ocupado: botão "🚧 Ocupado?" na linha de Execução/Dúvida/Dor (4 botões, ícone em cima; 2×2 com letra Maior); a troca nunca oferece a mesma máquina (flexora, máquina de glúteo, abdutora, smith, leg press…) e a elevação de quadril não oferece abdução; "Flexão de joelho em pé na máquina" com o nome da biblioteca.
- [x] Troca por nome parecido com outro exercício de hoje ("Leg press" x "Leg Press 45 pés mais fechados") avisa que as cargas ficam juntas.
- [x] Pirâmide: "Fez todas as reps: tenta subir um pouco em cada série" quando bateu tudo da última vez.
- [x] Série marcada só no ⏱ grava "22,5" com vírgula; o botão da série acende no toque (celular lento).
- [x] Abrir o app com treino em andamento (último toque há menos de 30 min) volta direto pro treino (aluna; o Igor continua no Início).
- [x] Minhas cargas: exercício que é de um treino não vai pro outro só porque aparece como alternativa.
- [x] Recado do Igor só no 1º exercício e no que ele cita (a linha "💬 Recado do Igor ›" saiu dos outros).
- [x] Express: "⚡ Express" sozinho não vira feedback pra responder no painel, não aparece como fala dela no Perfil, e em Pontos aparece "Treino Express".
- [x] Seu mês: conta desde que ela entrou (novata ganha "Seu começo com o Igor"), explica "conta o bloco do seu treino, não o mês do calendário", "Meta do bloco batida" antes do fim (não "mês fechado"), "Marca o Igor no story" só com o botão de story; card no Início só pra quem tem 2+ semanas.
- [x] Pausa/volta: pausa de 10 min ou mais lembra de aquecer e mostra horas ("Pausa de 3 h"), aviso fixo; aviso junto da volta ("Ficou N min fora · Descanso acabou") fica fixo embaixo até tocar; "Treino parado há…" quando não foi ela que pausou; "Seu Treino B de hoje/ontem".
- [x] Descanso: "Próxima: série 2 de 2 (a última)" no lugar de "Última série!".
- [x] Evolução: quando o mês da próxima foto chega, o quadro chama "Foto deste mês + 📷 tirar foto".
- [x] iPhone: ligar o cronômetro na tela de bloqueio avisa que no iPhone não apita com a tela apagada.
- [x] Planilha Em casa sem sinal: todas as planilhas ficam guardadas no celular e a troca funciona sem sinal (se nunca abriu, avisa); quem treina em casa e tem a planilha de casa vê "Usar a planilha de casa" no lugar de "chama o Igor".
- [x] Wi-Fi sem internet / 4G travado: depois que o login esperou a rede à toa, o Início usa o guardado na hora (antes 9,5 s no logo).
- [x] Programas extras de quem treina em casa: Treino em casa em 1º, depois Mobilidade/Abdômen, HIIT; Corrida, Spinning e Hyrox no fim.
- [x] Dados: spinning, corrida e PDF saíram da pré-baixa (entram no 1º uso e passam de versão pra versão); vídeo mostra o tamanho real.
- [x] PDF do HIIT em casa: ponto antes do "Em casa:" e nada de texto de casa na bike/esteira.
- [x] Técnicas do Igor com explicação curta embaixo (rest-pause, cluster, isometria, cadência, até a falha); ficha do exercício explica bi-set e opcional; etiquetas com "ⓘ".
- [x] Vídeos: "animação na maioria" quando falta animação em algum.
- [x] Ranking "O time": "⋯" quando pula do 5º pra posição dela.
- [x] Perfil: card Relógio abaixo de "Chamar o Igor" e recolhido ("⌚ Usa relógio?") pra quem nunca ligou, com "Sem relógio? Não precisa de nada"; depois de conectar a Garmin o app volta pro Perfil.
- [x] Letra Maior: botão de tempo "▶ 1:00" inteiro, cabeçalho das séries maior, "✓→A2" sem cortar, abas até 16,5 px; filtros dos Vídeos com 44 px; estrelas do feedback 3:1 no tema claro; meta da água maior.
- [x] Testes: `tests/rodada-0512.mjs` novo; ocupado/sessao-critica/ux-2511/garmin-perfil/relogio-treino/admin-treino-volta/assistente-demo/feedbacks-saude atualizados pro fluxo novo. SW v113.

### Pendente
- [ ] Troca no meio do exercício (série 1 na Cadeira, 2 e 3 na Mesa) aparece separada em Meus treinos e sem "parcial": ligar a troca ao exercício original precisa de coluna nova no banco (ex.: series.trocado_de) — decisão do Igor.
- [ ] Prévia (▶) de cada opção dentro do pop-up do Aparelho ocupado e "máquina primeiro pra iniciante": o pop-up hoje só tem texto; fica pra próxima rodada (a opção escolhida já abre com ▶ Execução).
- [ ] Explicação da pirâmide virar só etiqueta (Carla) x iniciante que precisa da frase (Júlia): mantida a frase, críticas opostas.
- [ ] Separar o app.js (408 KB) em pedaços que baixam só quando usa (painel, anamnese, loja): mudança grande, segue pendente de 28/11.
- [ ] Aviso "Letra: Maior" cobre o "Esqueci minha senha" por ~2 s: já é o aviso curto; deixado.
- [ ] SUSPEITA (sem iPhone de verdade): cronômetro na tela de bloqueio no iPhone; o texto agora não promete apito.
- [ ] Testes antigos que já falhavam antes desta rodada (mesmo erro no código de ontem): animacoes (vídeos trocados em 04/12), apito-repetido (falta APP no teste), anamnese-envio, corrida-planilha-igor (precisa CFG), e rodada-2510/2510b/2610/fix-2611/salvar-sem-fundo (o descanso cobre o "Pular" no teste). Não são problema da aluna; arrumar os testes numa próxima.
- [ ] Seguem os de antes: migrações 028/029 (decisão dos pontos), publicar de novo a função `assistente`, WhatsApp, vídeos, fotos dos prêmios, link da Kiwify, aviso no celular quando o Igor responde. Nada de banco novo nesta rodada.

## 2026-12-12 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~40 únicos)
Base antes de mexer: fluxo-treino ok. Foco novo: o que entrou desde 05/12 (Desafio de Natal, Nutri do Time, recado em vídeo, presencial com foto da galeria, puxar do relógio, indicação, voltar do Android).

**Júlia (23, iniciante, iPhone):** camiseta prometida pra quem entra atrasada (e "15 dias" no dia 12); HIIT do fim do treino não contava no cardio do Natal mas a tela dizia que contava; "7 PTS" do Natal x pontos da Loja e duas camisetas; Início lotado com 3 "desafios" e passeio sem Natal/Nutri/Água; vídeo do Igor escondido atrás de "O Igor te respondeu"; Nutri 1500 kcal sem dizer de onde veio e bolinha de marcar invisível; "Treinou presencial?" pra quem é só online; drop explicado 3x e "×" que parece "vezes"; "Sou nova" saía do app; Meus pontos voltava pra Evolução; "Água"/"Treinar" do Natal largavam no topo do Início.
**Carla (34, Android lento, veio do Mfit):** treino pausado escondia o card do Natal (única porta do desafio); cardio do Natal sem sinal se perdia; card do Natal entrava atrasado e empurrava o Início; vídeo de 13 MB; Meus treinos só com os 8 últimos; última série demorava ~1 s; Início sobrecarregado; bolinha da Nutri; "Treinar" do Natal ia pro Início; drop explicado 4x; galeria mudava o botão da câmera.
**Márcia (52, letra grande/zoom):** pop-up do presencial passava da tela e não rolava (Registrar sumia); Natal em 288 com botão pra fora do card; bolinha da Nutri 1,2:1; botões de 30 px (camiseta, cardio, trocar, ✕ do vídeo, 🔥); vídeo escondido; nome do bi-set cortado com "…"; calendário do Natal apagado (opacity) e 🎁 em cima do número; rodapé da anamnese comendo 30% da tela; Nutri com abreviação e sem PDF; "Fiz!" da tarefa surpresa sem confirmar.
**Renata (29, mãe, Personalizado):** camiseta impossível pra quem entrou no dia 3; HIIT do treino não conta; Natal some com treino pausado (até com 0 séries); 30 s de HIIT viravam "+ opcional ✓"; vídeo escondido; recado dela chegava ao Igor grudado na lista "faltou: …"; dois "pts" iguais e Histórico cheio de +1; meta "Treino do app" sem dizer que Express conta; "Puxar do relógio" no navegador mandava pro Perfil que mandava pra loja; "Treino pela metade" de manhã sem dizer que não pontua.
**Bia (19, celular velho, sinal ruim, casa):** vídeo de 13 MB baixando sozinho; cardio/tarefa do Natal sem sinal se perdiam; card do Natal sumia sem sinal; HIIT do treino não conta; água sem sinal perto da meia-noite (suspeita); 1ª abertura 14 s / 810 KB no 4G ruim (app.js cresceu pra 455 KB); "Puxar do relógio" sem sinal culpava o relógio; card "chama o Igor pra adaptar pra casa" com a planilha Em casa já escolhida; Nutri sem PDF; voltar reabria o card "Treino feito".

### Corrigido
- [x] Desafio de Natal sem sinal: cardio, tarefa surpresa e água vão pra fila com o DIA em que ela fez e um código (não soma 2x no reenvio); a tela e o card avisam "fica guardado e sobe quando a internet voltar"; ao voltar o sinal sobe 1 vez e avisa. Migração 044 (função que aceita o dia/código); sem ela o app usa a função antiga.
- [x] Card do Natal no Início aparece também com treino pausado e na hora, do guardado (sem esperar a rede; sem sinal também).
- [x] HIIT/cardio feito dentro do treino (≥ 1 min) entra como cardio do Natal ao enviar o treino; texto diz que conta.
- [x] Textos honestos do Natal: "Faltam N dias pro Natal" (13 no dia 12); quem entra depois do dia 10 lê que a camiseta é de quem fechou todos os dias desde 10/12 e que cada meta vale ponto pro prêmio de quem fizer mais; "não desanima" virou "cada meta ainda vale ponto…"; selo "🎄 7 no desafio" (não "7 PTS"); explica que o +1 entra no saldo da Loja e que a camiseta do desafio é presente; "Vale qualquer treino com 10 min ou mais, até o Express".
- [x] Tela do Natal: "Treinar" abre a aba Treino, "Água" leva até o card de água, atalho "🤝 Treinei com o Igor", botão "▶ O Igor explica o desafio"; "Fiz!" da surpresa pergunta antes; aviso de entrada curto.
- [x] Recado em vídeo: aparece mesmo com "O Igor te respondeu" e vem primeiro; vídeo recodificado 13,4 → 3,6 MB (540p); não pré-baixa (preload metadata), "Carregando…", sem sinal avisa e não baixa; "✕ Fechar" de 44 px.
- [x] Pop-ups que passam da tela rolam (presencial com letra Maior em 375x667/288); prévia da foto menor; botões Tirar/Galeria quebram linha; galeria não muda o botão da câmera.
- [x] 30 s de HIIT não vira "+ opcional ✓" (aparece "+ opcional pela metade").
- [x] Abriu o treino e saiu sem marcar nada em menos de 3 min: não vira "treino pausado".
- [x] Painel: o recado da aluna aparece sozinho entre aspas; "faltaram N exercícios · ⏸ pausas · ⚡ Express" numa linha cinza (lista, perfil e Responder).
- [x] "Treino pela metade" de outro dia diz "Foram N min: fica no histórico, mas não pontua" quando é curto.
- [x] Nutri: "✓ Comi"/"✓ Feito" de 44 px com contraste; sem "un"/"colh."; "Antes do treino (pré-treino)"; "calorias" no lugar de "kcal"; linha dizendo de onde veio a faixa (peso da ficha ou cardápio-base); "📄 Baixar pra imprimir" (PDF branco com as trocas); "↻ trocar" com 44 px.
- [x] Pontos: Histórico junta os +1 do Natal numa linha "🎄 Desafio de Natal"; "‹ Voltar" volta de onde veio (Início ou Evolução).
- [x] Meus treinos: "Ver mais treinos" (+10) e filtro por treino A/B/C/D.
- [x] Voltar do celular não reabre o card "Treino feito" (saindo do card ele sai do histórico).
- [x] "Puxar do relógio": sem sinal fala da internet; no navegador explica que o Apple Watch/Android é no app da loja e oferece "Colocar à mão".
- [x] Card "Você treina em casa? chama o Igor" não aparece na planilha Em casa nem por "banco"/"leg".
- [x] Entrada: "Sou nova, quero começar" → "Quero ser aluna (planos e preços) ↗".
- [x] Passeio com Desafio de Natal, Plano alimentar e Água; "Desafio do mês" vira "Meta do mês" enquanto o Natal está no ar.
- [x] Drop: a explicação embaixo da série só até ela fazer o drop uma vez; aviso de cima curto; "✕" da queda virou 🗑.
- [x] Última série do exercício responde em ~0,2 s (antes 0,45 s + redesenho).
- [x] Visual: Natal em 288/letra Maior com botão embaixo do texto e calendário em 5 colunas; dias futuros com borda (sem opacity) e 🎁 embaixo; camiseta/cardio/minutos com 44 px; "🔥 semanas" com 44 px; nome do bi-set em 2 linhas sem "…"; anamnese com Voltar/Próxima lado a lado (letra Maior).
- [x] Texto do aviso "Série marcada sem descanso" menos robótico; tira-dúvidas do demo aponta pro botão "🚧 Ocupado?".
- [x] Testes: `tests/rodada-1212.mjs` novo (360 e 375); demo do Natal falha sem sinal igual ao banco real e soma o cardio. SW v126.

### Pendente
- [ ] **Igor rodar `supabase/migracao-044-natal-sem-sinal.sql`** no SQL Editor: sem ela, o que ficou guardado sem sinal conta no dia em que chegou (não no dia em que ela fez) e um reenvio no 4G ruim pode somar os minutos 2x.
- [ ] Camiseta do Natal pra quem entrou depois do dia 10: hoje ninguém que entrou atrasada consegue (regra "todos os 15 dias"). Decisão do Igor: contar a partir do dia em que entrou? (o texto agora diz a regra de verdade).
- [ ] "Treinou presencial com o Igor?" pra quem é só online: precisa do campo de plano misto no cadastro (decisão do Igor; banco). Segue de 07/11.
- [ ] Início sobrecarregado no Natal (Carla/Júlia): feito só o "Meta do mês"; reorganizar a ordem dos cards (Natal no lugar do Desafio do mês) é decisão de produto do Igor.
- [ ] 1ª abertura no 4G ruim (14 s, app.js 455 KB): separar o app.js em pedaços segue pendente (mudança grande).
- [ ] SUSPEITA: água batida sem sinal que só sobe depois da meia-noite (o app confere só a água de hoje).
- [ ] Desfazer a tarefa surpresa depois de marcada precisa apagar no banco: no lugar, o "Fiz!" agora pergunta antes.
- [ ] Testes que já falhavam antes desta rodada (mesmo erro no código de ontem, bateria inteira em 360): anamnese-envio, animacoes, apito-repetido, corrida-planilha-igor, critico-0612-noite, planilha-automatica, strava, rodada-0711 (presencial "diz por que o Registrar está apagado"). Não são problema da aluna. puxar-relogio e rodada-2510 atualizados pro texto novo.
- [ ] Seguem os de antes: migrações 028/029 (pontos), publicar a função `assistente`, WhatsApp, vídeos, fotos dos prêmios, link da Kiwify, aviso no celular quando o Igor responde.

## 2026-12-17 (noite) — 28 vídeos novos de exercício gravados pelo Igor
- [x] 28 vídeos (alongamentos, mobilidade, mesa flexora, búlgaro, elevação de quadril unilateral, pontes, perdigueiro, abdominal rotação isométrica e 11 tríceps) cortados só na execução, sem som, 540p, em `videos/` e ligados pelo nome em `js/animacoes.js` (VIDEOS). Originais 4K ficam no Drive dele.
- [x] Nomes que já existiam nos treinos ganham o vídeo sem duplicar exercício no banco; parecidos (búlgaro smith/goblet, flexora unilateral, elevação com halter/banco, tríceps barra reta/pernas dobradas) ficam sem.
- [x] Teste: bloco "vídeo 17/12" em `tests/animacoes.mjs` (parte sem navegador: 370 ok; a falha "abdução 45°" já existia). Parte com navegador não rodou aqui (sem chromium). SW v129.
- [ ] Suposição: "Tríceps testa com barra" foi ligado a "Tríceps Testa com Barra W" (o vídeo é de lado e não mostra a barra).

## 2026-12-19 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 47 pontos, ~44 únicos)
Base antes de mexer: fluxo-treino ok. Foco novo: treino que atravessa a noite, Suas cargas, Nutri, vídeos novos de 17/12, Natal no fim, consumo de dados no 4G ruim, letra Maior em 300 px.

**Júlia (23, iniciante, iPhone):** treino parado dizia que só o completo "conta no desafio" (no Natal conta); pirâmide manda subir mas vem o mesmo peso escrito; camiseta pedida pra quem já não pode ganhar; vídeos novos do Igor não aparecem na aba Vídeos; "tríceps" trazia Dead Bug; vídeo do Igor sem nome, sem loop e sem capa; "Como ganhar pontos" sem o Natal; halter sem dizer se é 1 ou 2; três contas do mês diferentes (dupla x meta x ranking); Loja pelo Início acendia Evolução.
**Carla (34, Android lento, veio do Mfit):** "✕" em Suas cargas apagava o exercício inteiro do dia pra corrigir 1 número; "Última vez (série mais pesada)" diferente de Minhas cargas; desfazer a troca no descanso deixava "Próxima: hack 50 kg"; treino pausado de sábado ia inteiro pro domingo; nome do A2 cortado (regressão do clamp); 4 botões 3+1 em 360; "+15s" sozinho no descanso; Meus treinos "7 de 7" em treino que não pontuou; quedas do drop 17 kg (não existe) e explicação 4x; "‹ Corrigir" passava dos 3 min.
**Márcia (52, letra Maior/300 px):** Sáb/Dom fora da tela na corrida; "última: 64,2" virava "última: 6"; Salvar saindo da caixa nos pop-ups; "ESTEIRA/CAMINHADA" vazando; botões de 30 px (filtros de Meus treinos, Semana passada/Esta semana); "VOCÊ" cortado no ranking; jargão da corrida (longão, polimento, FC máxima); erro do login fora da tela; "↻ trocar" da Nutri trocava às cegas; Nutri só em português.
**Renata (29, mãe, Personalizado):** treino pausado à noite e terminado de manhã perdia o dia do Natal; 3 h fora com cronômetro de exercício não pausava nem lembrava de aquecer; trocar a foto ruim do mês criava registro novo (a ruim virava o "Antes"); véu dizia sempre "10 min"; Igor via "⏸ 1 pausa" num treino de 9 h; "180 min fora"; "bora a próxima série" em cima do "Faltam N"; resposta do Igor sobre dor abaixo da 1ª tela.
**Bia (19, celular velho, 4G ruim, casa):** água batida pelo card do Início não contava no Natal; PDF da Nutri empilhava "Sem internet" e não dizia que salvou; recado do Natal 3,6 MB tocando sozinho; vídeo baixava ~180 KB antes do ▶; volta do sinal não falava dos +30 do story; "Quero participar" sem sinal culpava o servidor; PDF dizia 8 exercícios (app 7 + 1 opcional); vídeo passava da tela em 640; capas de Corrida/Spinning/Hyrox baixando pra quem treina em casa; (1ª abertura 805 KB: já pendente).

### Corrigido
- [x] Treino que começa num dia e termina no outro: no fim pergunta "Em que dia ele conta?" (padrão: o dia em que começou) e grava lá (sequência, semana, Natal). Texto do Pausar não promete mais "amanhã… ele pontua" sem explicar.
- [x] Fora 10+ min com cronômetro de exercício rodando: depois do "Fez tudo?" vem "Ficou 3 h fora: o músculo esfriou, faz uma série leve". Véu da pausa automática com o tempo real (atualiza sozinho). "Ficou 3 h fora" em horas.
- [x] Painel do Igor: "⏸ 1 pausa (a maior de 9 h 30 min, começou sáb)" quando a pausa passou de 30 min.
- [x] Pop-up "Faltam N exercícios" fecha o aviso "bora a próxima série".
- [x] Registro do mês: trocar a foto que saiu ruim grava no registro do mês que já existe (a ruim não vira o "Antes"); peso digitado junto vai pro dia de hoje.
- [x] Suas cargas: ✎ abre o treino daquele dia pra corrigir só a série; 🗑 pergunta "Apagar o dia inteiro desse exercício?" com "Manter" em destaque.
- [x] "Última vez (a mais pesada que fechou as reps)" (o rótulo agora diz o critério).
- [x] Trocar/desfazer o aparelho com o descanso aberto: o "Próxima" passa pro exercício certo.
- [x] Natal: treino parado com 10+ min diz que já conta no Desafio de Natal; card do fim "🎄 Conta no Desafio de Natal ✓"; camiseta (tamanho) só pra quem ainda pode ganhar, as outras leem que cada meta ainda vale ponto; "Quero participar" sem sinal fala da internet; "Como ganhar pontos" com a linha do Natal.
- [x] Água pelo card do Início conta no Natal em qualquer toque (antes só o 1º era ouvido).
- [x] Volta do sinal: "+30 pts entraram" (story/registro que estavam esperando).
- [x] Nutri: "↻ trocar (2)" abre a lista de opções (a atual marcada, a do plano indicada); PDF com uma mensagem só, "PDF salvo ✓ Tá na pasta Downloads" e aviso de internet lenta; tela e card da Nutri nos 6 idiomas (os alimentos seguem em português, cardápio da Laura).
- [x] Vídeos: Biblioteca do Igor (os 53 vídeos gravados aparecem na busca e em Todos, mesmo fora do treino dela); busca procura primeiro pelo nome do exercício ("tríceps" não traz mais Dead Bug); vídeo com capa (1º quadro, ~15 KB), nome em negrito, em loop, sem baixar nada antes do ▶ no 4G (preload none) e cabendo em 360x640 com o aviso de MB em cima.
- [x] Recado em vídeo do Natal recodificado (3,6 → 1,9 MB); no 4G não toca sozinho e diz quantos MB.
- [x] Capas dos programas só carregam perto da tela (60 px; 0 em rede lenta/economia de dados).
- [x] PDF do treino: "7 exercícios + 1 opcional", igual no app.
- [x] Drop: quedas sugeridas arredondadas pro que existe (40 → 30 / 22,5 / 17,5); na 1ª vez a explicação embaixo da série não repete no aviso.
- [x] Pirâmide: "Fez todas as reps: tenta subir… Digita o peso novo (o número cinza é o da última vez)". Halter na 1ª vez: "anota o peso de um halter só".
- [x] "‹ Corrigir" some sozinho nos 3 min. Meus treinos marca "não pontuou" (treino < 10 min). Início: "💬 Resposta nova do Igor: lê antes de treinar ›" dentro do card do treino de hoje. Dupla do mês com "dias de treino neste mês". Pontos aberto pelo Início não acende Evolução.
- [x] Visual: corrida com as opções quebrando linha (Sáb/Dom à vista) e degradê nas listas que rolam de lado; "Última vez: 64,2 kg" embaixo do campo; Cancelar/Salvar dentro da caixa nos pop-ups; pílulas do cardio do Natal quebram linha; filtros de Meus treinos e Semana passada/Esta semana com 44 px; selo "você" fora do corte no ranking; nome do A2 em até 3 linhas; 4 atalhos numa linha em 360; "Pular descanso" sozinho e −15/+15 lado a lado até 380 px; erro do login rola pra vista.
- [x] Corrida sem jargão: "corrida mais comprida (longão)", "batimento máximo (do relógio · não sabe? deixa em branco)", "Semana leve antes da prova" no lugar de "Polimento".
- [x] Teste novo `tests/rodada-1912.mjs` (360 e 375). Traduções novas nos 6 idiomas. SW v130.

### Pendente
- [ ] Pirâmide sugerir automaticamente +1 passo de carga quando ela fez todas as reps (Júlia): é regra de progressão do Igor. Hoje só o texto pede pra digitar o peso novo.
- [ ] Três contas do mês (Meta do mês = treinos completos, Dupla = dias de treino, Ranking = treinos): só os rótulos foram ajustados; juntar numa conta só é decisão de produto do Igor.
- [ ] Minhas cargas (maior kg do dia) x "Última vez" (mais pesada que fechou as reps): critérios diferentes de propósito; só o rótulo foi corrigido. Unificar é regra de treino do Igor.
- [ ] Hyrox com nomes oficiais (wall ball, SkiErg): já tem explicação na entrada; renomear muda o histórico.
- [ ] 1ª abertura no 4G ruim (~805 KB sem gzip, app.js 470 KB): separar o app.js segue pendente (mudança grande).
- [ ] SUSPEITA (Carla): "−1 kg" em Minhas cargas com um dia só de histórico (apareceu com relógio falso misturado).
- [ ] SUSPEITA (Júlia, sem iPhone real): vídeo do Igor com caixa preta no iPhone antes do ▶ — agora tem capa, falta confirmar no aparelho.
- [ ] Seguem os de antes: migrações 028/029 (pontos) e 044 (Natal sem sinal), publicar a função `assistente`, WhatsApp, vídeos, fotos dos prêmios, link da Kiwify, aviso no celular quando o Igor responde, camiseta pra quem entrou depois do dia 10.
- [x] (extra) "⚠ SENTI DOR" numa linha em 360 (português); ranking do Início com letra grande quebra o nome em vez de "An…".
- [ ] Testes que já falhavam antes desta rodada (mesmo erro no código de ontem, bateria inteira em 360 e 375): anamnese-envio, animacoes, corrida-planilha-igor, critico-0612-noite, planilha-automatica, strava, rodada-0711. natal, rodada-1212, recado-video e indicacao precisam de `PW_PATH=/opt/pw-browsers/chromium` aqui (passam). nutri, rodada-2111 e rodada-3110 atualizados pro fluxo novo.

## 21/12 · Aba Presencial (pedido do Igor) — publicada em 21/12
- [x] Painel › Presencial: aulas do dia, cadastro com dias e horários, encaixe na vaga, treino anotado e fechamento (js/presencial.js, migração 046, tests/presencial-agenda.mjs).
- [x] Contagem: dada 1, desmarcou em cima 1, avisou antes 0,5, Igor desmarcou 0. SW v132.
- [x] Migração 046 rodada e conferida (aluna logada não lê nada).
- [ ] Publicar a função `agenda` (Verify JWT desligado) e colocar os segredos do Google. Sincronização com a agenda ainda não testada com o Google de verdade.
- [ ] tests/regressao.mjs para na linha 86 (`terminarTudo` não existe); já falhava antes desta mudança.

## 2026-12-26 (rodada automática, 5 críticas: Júlia, Carla, Márcia, Renata, Bia · 50 pontos, ~36 únicos)
Base antes de mexer: fluxo-treino ok. Foco novo: Mural do time, Leituras, recado 💌, pós-Natal, treino do mês vencendo (28/12 → janeiro), voltar do Android com pop-up, 4G ruim nas fotos do mural.

**Júlia (23, iniciante, iPhone):** histórico de pontos com "livro_anulado +-200"; "Terminei" no mesmo dia perdia os +200 sem avisar; "ATÉ 28/12" em janeiro; "Seu treino venceu" parecia boleto e sem ação; pós-Natal sem resultado e recado "Falta pouco pro Natal"; "Como ganhar pontos" sem Mural/Leituras; Leituras voltava pra Evolução e "Registrar" apagado sem dizer por quê; 2º post sem dizer que o +10 já entrou; "Aparecer no time" prometia "nada de foto"; botões do Mural pequenos e apagar sem perguntar.
**Carla (34, Android lento, veio do Mfit):** voltar do Android com pop-up aberto no app recém-aberto fechava o app (e o recado digitado); Início "Faltaram 0 exercícios" pra treino 7/7 de 9 min; drop com 2 toques e teclado mesmo com as quedas da última vez; corrigir série passada não atualizava Minhas cargas; recado de Natal em 26/12; chip "ATÉ 29/12" em janeiro e "Você contra você" do dia 1º soando cobrança; "Recomeçar do zero" colado no Continuar; gráfico de cargas exagerando 110 x 120; "·" solto entre as séries; card do fim sem mostrar queda de volume. Velocidade com CPU 4x: tudo abaixo de 270 ms.
**Márcia (52, letra Maior/zoom 1.3):** "Responder" recado ia pra dupla e apagava o recado antes de enviar; Denunciar/Apagar num toque (sumiu o post fixado do Igor); "Terminei" antes de 5 dias só avisava depois; foto estragada aceita calada e aviso vermelho em cima da foto boa, sem "tirar foto"; erros do Mural culpando a internet; Leituras voltando pra Evolução e sumindo sem sinal; "Registrar" apagado; botões do Mural de 30 px; Natal ainda no app sem resultado; zoom do celular: nome "A…" no ranking e aba Perfil fora da tela em 300 px.
**Renata (29, mãe, Personalizado):** Responder recado pra pessoa errada; "Desisti" (aluna) e "Anular" (Igor) das Leituras não funcionavam (mostravam código no botão); pontos com código cru; post do mural e livro novo perdiam texto/foto quando o app fechava; apagar post/comentário sem perguntar; pergunta "por qual treino começar a semana" no último dia do treino; aviso da volta da pausa cobrindo "Parar o treino"; recado de Natal; Leituras/Mural do Igor voltando pra tela errada; "Próxima foto: janeiro" logo depois da foto de 30/12.
**Bia (19, celular velho, 4G ruim):** post duplicado com 4G travado + Cancelar; mural baixando todas as fotos (1,7 MB) a cada abertura e comentário; conversor HEIC de 1,35 MB sem avisar e "foto não abriu" quando era falta de sinal; Leituras sem sinal sumia com o livro; Mural sem sinal virava tela vazia; 4G lento = "Foto sem internet agora" pra sempre; recado de Natal; Leituras voltando pra Evolução; dia 1º sem contar como fechou dezembro; sugestões do recado em CAIXA ALTA.

### Corrigido
- [x] Voltar do celular com pop-up aberto no app recém-aberto (sem nada embaixo no histórico) fecha o pop-up em vez de fechar o app; numa tela que não é o Início, vai pro Início.
- [x] Recado: "Responder" já escolhe quem mandou (pelo id, depois da migração 049; antes disso pelo nome) e o título diz "Responder a Júlia"; o recado só sai do Início depois de enviar (ou no Valeu); sem remetente na lista pede "Escolhe pra quem"; lista vazia com sinal não fala de internet; sugestões sem Natal depois do dia 24 e sem caixa alta.
- [x] Mural: apagar post, apagar comentário e denunciar perguntam antes ("Manter"/"Não denunciar" em destaque); post do Igor (e o Igor) sem Denunciar; reações, ⋯, 💬 e 🗑 com 44 px (o ✕ colado virou 🗑 no fim da linha); erros dizem o que foi ("Esse post saiu do mural", "Muita coisa em pouco tempo…", internet só quando é internet).
- [x] Mural no 4G ruim: post que está indo não deixa sair outro (sem duplicar); 15 s sem resposta avisa "o post continua indo, confere antes de postar de novo"; endereço das fotos guardado 50 min (abrir de novo/comentar não baixa tudo de novo); foto que demora entra quando chega ("Carregando a foto… (internet lenta)"); sem sinal mostra o último mural visto com a hora e volta sozinho quando o sinal volta.
- [x] Mural: 2º post do dia "Postado! 🔥 (o +10 de hoje você já ganhou)"; Início e Mural dizem "✓ +10 de hoje garantido". O Igor volta pro Painel.
- [x] Rascunho: post do mural (texto e foto), livro novo (nome, autor e foto) e recado ficam guardados no celular; botão "Continuar o post que você começou".
- [x] Leituras: "Desistir" (aluna) e "Anular" (Igor) funcionam; "Terminei" antes de 5 dias pergunta ("Ainda tô lendo" em destaque) e o card diz "vale ponto a partir de {data}"; "Registrar" sempre aceso e diz o que falta (foto/nome); "Lido no mesmo dia"; aberta pelo Início volta pro Início; sem sinal mostra os livros guardados com "Tentar de novo" e esconde Comecei/Terminei.
- [x] Foto: estragada (nem a prévia abre) é recusada com aviso; foto boa apaga o aviso vermelho anterior; "✕ Tirar a foto"; HEIC sem sinal diz que precisa de internet uma vez (ou mandar print) e avisa que a 1ª vez baixa o conversor (~340 KB).
- [x] Pontos: Histórico com "📣 Post no mural", "📚 Livro lido", "📚 Livro anulado pelo Igor −200" (negativo em vermelho, sem "+-"); "Como ganhar pontos" com Mural (+10, 1x/dia) e Livro (+200).
- [x] Treino vencido: aba Treino "VENCEU 28/12" (ano quando muda), "VENCE HOJE"; Início "Seu treino novo tá chegando (este ia até …). Enquanto isso, segue com ele: continua valendo pontos" e, 3 dias depois, "Avisar o Igor" no WhatsApp; "Seu mês" fica até 20 dias; sem pergunta da semana quando o treino vence hoje/amanhã.
- [x] Pós-Natal (até 31/12): card "O Desafio de Natal acabou! Você fechou N de 15 dias…" com camiseta pra quem fechou os 15 (ou que as metas viraram ponto); link antigo do Natal não inscreve depois do dia 24.
- [x] Início: treino 7/7 em menos de 10 min diz "Feito inteiro, em N min: não pontua (regra do time), mas ficou no histórico" (não mais "Faltaram 0"); "Você contra você" nos 3 primeiros dias do mês fala do mês passado inteiro.
- [x] Drop: com as quedas da última vez, 1 toque grava as quedas sugeridas e abre o descanso ("Quedas 37,5 / 27,5 ✓"); o cinza das quedas acompanha o peso novo da série.
- [x] Corrigir série de treino passado atualiza Minhas cargas ao fechar; aviso curto não cobre o título; séries sem "·" solto.
- [x] Gráfico de Suas cargas com base em 85% do menor.
- [x] "Recomeçar do zero" virou link mais abaixo do Continuar; aviso da volta da pausa não cobre "Parar o treino antes do fim".
- [x] Zoom/letra Maior: nome do ranking quebra linha sempre; 5 abas sempre cabem; Mural/Leituras um embaixo do outro com letra Maior em tela estreita. Perfil › Aparecer no time explica que no Mural só aparece o que ela postar.
- [x] Abrir o app em #mural/#leituras abre a tela. Demo: Mural, Leituras e recado falham sem sinal como o banco real.
- [x] Teste novo `tests/rodada-2612.mjs` (360 e 375). Traduções novas nos 6 idiomas. SW v142.

### Pendente
- [ ] **Igor rodar `supabase/migracao-049-recado-responder-e-denuncia.sql`** no SQL Editor: com ela o "Responder" acha quem mandou mesmo com nome repetido, e o banco não deixa denunciar post do Igor. Sem ela o app já procura pelo primeiro nome e esconde o Denunciar no post do Igor.
- [ ] Miniatura das fotos do mural (~480 px na lista, a grande só no toque): precisa da transformação de imagem do Supabase (plano pago) — decisão do Igor. Já não baixa de novo a cada abertura.
- [ ] Ranking do mês que fechou ("Dezembro: você ficou em 2º, +400") no dia 1º: o banco só devolve o mês atual; precisa de função nova (decisão do Igor sobre o card).
- [ ] Resultado do prêmio especial do Natal (quem fez mais pontos) e data da camiseta: depende do Igor anunciar.
- [ ] "Aparecer no time" desligado esconder o nome no Mural ("Aluna do time"): decisão do Igor; o texto já foi corrigido.
- [ ] Foto do mês em 30/12 e de novo em 01/01 (Renata): regra de pontos do Igor (segue o pendente de 28/11).
- [ ] Card do fim mostrar quando o volume caiu (Carla: "−2%, normal variar"): hoje só mostra quando sobe, de propósito (teste volume.mjs). Decisão do Igor: mostrar a queda neutra ou manter só a subida.
- [ ] Voltar do Android no meio do treino fechar só o teclado: o navegador não avisa quando o teclado está aberto; o "Recomeçar" foi afastado.
- [ ] Seguem os de antes: migrações 028/029 (pontos) e 044 (Natal sem sinal), publicar as funções `assistente` e `agenda`, WhatsApp, vídeos, fotos dos prêmios, link da Kiwify, aviso no celular quando o Igor responde, separar o app.js.

## 2026-12-23 — Fechamento do Desafio de Natal (ramo natal-fechamento, não lançado)
Crítico de 20/12: no dia 25 o card do Natal sumia do Início sem resultado nenhum.
- [x] (26/12: no Início fica o card "O Desafio de Natal acabou!" da rodada de 26/12, agora com o botão "Ver meu resultado e o ranking" que abre a tela abaixo; o card próprio deste ramo não aparece mais.) De 25 a 31/12, quem participou vê no Início "🎄 Desafio de Natal encerrado!" (campeã: "ganhou a camiseta"; as outras: "fechou N de 15 dias e fez X pontos"). Quem não entrou não vê nada, e ninguém consegue entrar depois do dia 24. Em 1º/01 some de vez.
- [x] Tela de resultado (rota natal depois do dia 24): dias com as 3 metas, pontos, posição (empate = mesma posição/medalha), calendário, ranking final, bloco da camiseta (campeã escolhe/confirma tamanho; as outras leem que os pontos já estão no saldo da Loja) e botão "Ir pro meu treino". Usa a mesma fn_natal_status (não precisa de banco novo).
- [x] O guardado do dia 24 não segura a tela velha no dia 25 (vale a data do celular ou a do servidor).
- [x] Painel do Igor: botão 🎄 Natal fica até 31/12 e mostra "Resultado final: 👕 camiseta pra … (tamanho) · 🥇 mais pontos: …".
- [x] Textos novos nos 6 idiomas. SW v143 (rebase no main de 26/12, v142; Pagamentos/mfit-leva1 vai precisar de v144 e de outro número de migração).
- [ ] Opcional, com o ok do Igor: rodar `supabase/migracao-050-natal-painel-final.sql` (painel confere o treino/cardio de todas antes de listar; em 23/12 havia 3 treinos feitos ainda sem meta porque a aluna não abriu o app).
- [x] 044 fica de fora (26/12): depois do dia 25 ela não aceita mais nada (só hoje ou ontem, dentro de 10–24/12), então não muda o resultado.
- [ ] Prêmio de quem fez mais pontos: o Igor ainda não definiu (09/12: "vou pensar no que eu vou dar"); a tela diz "O Igor fala com quem ficou no topo sobre o prêmio especial".
- [ ] Testes de navegador não rodaram aqui (sem Playwright no container); conferido com render em Node nas datas 23/12, 25/12, 31/12 e 01/01. tests/natal.mjs depende da data real: depois do dia 24 o card "Quero participar" não aparece mais (esperado).
- Camiseta pra quem entrou atrasada (pendência de 12/12): na prática não muda nada, as 5 que entraram depois do dia 10 têm 0 dias com as 3 metas; a regra segue "todos os dias desde 10/12".

## 2026-12-27 — Crítico semanal (Top 5 aprovado pelo Igor) · lançado em 27/12 à noite · SW v147
Relatório: https://claude.ai/artifact/NhffPs52fkKdsi4BRJumKj
- [x] 1. Mês fechado: de 1 a 5, card logo abaixo do treino com os treinos do mês que acabou, sequência, 🥇🥈🥉 do ranking, desafio e dupla (lidos do pontos_log, ref do mês anterior) e "esses +N já estão na Loja". Quem não treinou no mês vê "Mês novo, contagem nova" (sem culpa). "Bora!" tira e não volta no mês.
- [x] 1b. Meta do mês em degraus: com a migração 052, na metade (8 de 16) ela já ganha +100 ("meio caminho"); o cheio segue +200. Card do desafio com a marca do meio. Sem rodar a 052 o app não mostra o degrau (desafios.meio_bonus = 0).
- [x] 2. Semana de festas (28/12–03/01, semana ISO 2026-53) protegida pra todas no app, sem ela tocar: não treinou, a sequência não zera; quem treinou vê o 🔥. Card "Que bom te ver de volta" com o Express a partir de 7 dias parada (era 8).
- [x] 2b. Painel de 05 a 17/01: "alunas sumidas" vira "alunas em risco de largar janeiro" com botão Chamar e mensagem de janeiro sem cobrança ("faz o Express de 25 min hoje que já conta").
- [x] 3. Desafio grátis: senha 1 vez só (o "mostrar" confere), código de indicação escondido atrás de "Uma amiga te indicou?" (aberto quando veio pelo link). 3 perguntas de saúde sim/não antes do 1º treino (dor no peito/desmaio, grávida ou pós-parto, lesão/cirurgia/pressão alta), gravadas em saude/gestacao/limitacoes; marcou sim, aviso "fala com o Igor" com WhatsApp. A partir do dia 19, card "Quero continuar com o Igor".
- [x] 3b. Painel: "🔥 N lead(s) quente(s) no desafio grátis (6+ treinos ou dia 14+)" no Hoje você precisa; na lista, lead quente em cima e selo ⚠️ saúde.
- [x] 4. Início: a fala do Igor vem dentro do card do treino ("O Igor te respondeu ›" + a frase, 2 linhas) e o card repetido saiu. Mural, Leituras, Loja do time e Tira-dúvidas numa linha de atalhos (antes 2 linhas de cards). Início de 2.243 para ~2.070 px em 375.
- [x] 5. Card de semana fechada no app Android: "⭐ Curtindo o app? Avalia na Play Store" (1 vez por mês, some depois do toque).
- [x] Teste novo tests/critico-2712.mjs; ajustados ux-2511, rodada-3110 e foto-heic (card do Mural novo). 45 textos novos nos 6 idiomas.
- [ ] **Igor rodar `supabase/migracao-052-desafio-meio-caminho.sql`** junto com o lançamento (liga o +100 de janeiro). E segue a 049.
- Falhas que já existiam na main (não são deste ramo): anamnese-envio, animacoes, corrida-planilha-igor, critico-0612-noite, perfil-aluna, planilha-automatica, puxar-relogio, rodada-0711, rodada-1212, rodada-1912; natal e recado-dupla dependem do Natal aberto.
