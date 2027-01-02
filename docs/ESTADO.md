# Ponto de situação

**Última versão publicada: 13.38** (2 de janeiro de 2027).

## Confirmado pelo dono no telemóvel (13.23)
Todas as correções que pediu estão bem: gravar no ponto verde sem o erro do ficheiro `.vault`, contas sem repetições, entrada com
impressão digital mais simples, barra do Cofre com nomes, botão «+», mensagens sem emojis e copiar/colar.

## Novo na 13.38 (falta o dono confirmar no telemóvel)
- Corrigido: a app podia deixar de responder aos toques (mudar de tema, deslizar entre separadores, voltar a mudar de tema). Nenhuma transição de ecrã dura mais do que o prazo (`avVTGuard`).
- No Android, puxar uma página que já chegou ao fim não estica o ecrã; deslizar a seguir já não fica desnivelado (`MainActivity`).
- Drive: «Em dia · confirmado às …», em vez da hora da última alteração.
- **Segunda vistoria à app toda**, agora também aos sítios pouco usados (53 janelas esquecidas, cofre vazio, entrada bloqueada, boas-vindas, visita guiada). Cada erro tem teste em `tests/vistoria-1338.spec.mjs`.
- **Listas iguais em toda a app** (`40-linhas`): garantias, licenças, veículos, datas, arquivo, reciclagem, subscrições, Wi-Fi e dados pessoais são linhas; tocar abre a folha do Cofre com o resto e as ações. Os códigos 2FA têm «⋯»; tocar no código copia. No telemóvel, as Notas mostram a lista ou a nota aberta («‹ Notas» volta).
- Com o dedo, as listas de escolha abrem numa folha da app (`pkOpen`), e por baixo de cada data aparece o dia por extenso. Dar nome a uma pessoa já não abre a janela do navegador (`avAskText`).
- Aspeto atual na visita guiada, sugestões, Google Authenticator, boas-vindas, ícones da conta e histórico do Drive. Todas as janelas têm ✕; títulos só com maiúscula no início; «Início» em vez de «Dashboard»; «9,99 €» em vez de «€9,99».
- Corrigido: cofre vazio com nota «0 · A melhorar»; convite a deslizar com a entrada em pausa; ícones da conta numa só coluna; «Nova Veículo».

## Novo na 13.37 (falta o dono confirmar no telemóvel)
- A marca que desliza nas escolhas (tempos, modo, idioma) fica redonda do princípio ao fim. A validade do PIN escolhe-se na mesma barra, sem a lista cinzenta do Android.
- Drive: um envio que falha volta a tentar sozinho (`driveRetry`: 1, 3 e 10 minutos), e a linha «Sincronizar» diz quando ficou por enviar e o que fazer.
- Textos que ainda mandavam para o menu antigo ou para «Segurança» e «Dados»; um teste compara-os com os nomes da lista das Definições.

## Novo na 13.36 (falta o dono confirmar no telemóvel)
Arrumar e simplificar, a pedido do dono:
- **Início «A tua joia»** (`33-inicio`), escolhido entre quatro desenhos: a joia com luz a passar, uma frase que diz como está o cofre, favoritas, «Para tratar» e «A seguir». Saíram os quatro quadrados, a pesquisa e as subscrições (estão no «Mais»). Tocar na joia abre a «Segurança do cofre»: primeiro o que falta tratar, as fugas no mesmo sítio, e os números em «Ver os números».
- **Definições** (`39-definicoes`): a roda dentada abre uma lista; cada linha abre só o seu assunto. Dentro, tudo em linhas: interruptores à direita (PIN, impressão digital, Drive), escolhas com a marca que desliza, e as explicações compridas em «Como funciona». «O cofre em números», «Atividade recente» e «Diagnóstico» abrem-se no sítio.
- **Documentos**: uma linha por documento e a folha do Cofre com todas as ações (`openDocPreview` em `28-interior`); um só filtro, que procura em todas as pastas; mudar o nome e apagar uma pasta ficam dentro dela. O menu «⋯» dos cartões deixou de existir.
- No telemóvel o separador já diz o nome da página: o título não se repete. Os números que rolam (`fxNum`) passaram para os totais das subscrições.
- Corrigido: desligar o PIN não tinha botão; escolher o tempo «com a app parada» apagava a marca do outro tempo.

## Novo na 13.35 (falta o dono confirmar no telemóvel)
- **Vistoria à app toda:** 67 ecrãs em 8 configurações, entrada e telemóvel deitado; cada erro corrigido tem teste em `tests/vistoria-1335.spec.mjs`. O que se repete aparece no calendário em todos os meses; datas já passadas dos veículos à vista; «145.300» km e «1.299» € bem lidos; o CSV da Aurora volta a entrar sem mexer na palavra-passe; cortes, larguras das janelas, cantos, botões pequenos e contraste; topo numa linha com o telemóvel deitado; cadeado em vez de impressão digital no computador.
- **Sem emojis:** ícones de linha em `00-icones` (`avIco`). No cofre continua guardado o emoji escolhido (pastas, categorias, contas); só muda o desenho. Um teste percorre a app em PT e EN e falha se aparecer algum.
- **Sempre «conta»**, nunca «entrada». O calendário começa à segunda-feira. A pasta escolhe o ícone numa grelha, como as categorias.

## Novo na 13.34 (falta o dono confirmar no telemóvel)
- Pesquisa do topo em balão, no telemóvel: igual ao «Search expand» do vídeo do dono: a lupa vira bola, a cápsula estende-se com ela parada, e só depois ela desliza para a esquerda e o texto aparece. Os resultados ficam lá dentro e a página não se mexe (`findOpen`/`findClose`/`findEnd` em `38-efeitos`). No computador ficou igual.
- Animações dos dois vídeos revistas imagem a imagem (`38-efeitos`): tinta com salpicos no claro/escuro (`fxInk`), números tipo conta-quilómetros (`fxNum`), palavra-passe que se decifra (`fxDecode`), linha que se dobra (`fxGone`), visto com círculo e anel (`fxCheck`), menus que nascem do botão, «premir para apagar» que acende no fim, texto do botão que segue o dedo, uma só luz nas linhas de espera.
- Entrada no telemóvel: **deslizar para cima** em qualquer sítio livre, seja impressão digital, PIN ou palavra-passe (`lockIsSwipe`, `--up`, `lk-go`). Saiu o círculo com a impressão digital: parecia um leitor e o dedo ficava lá, com o leitor verdadeiro noutro sítio. Um toque continua a servir (acessibilidade). No PC ficou igual.
- **Abrir a app pede logo** a impressão digital, o PIN ou a palavra-passe (`lockAuto`); o deslizar fica para quem cancela ou bloqueia à mão. Voltar à app depois de bloqueada por estar fora também pede logo.
- Trocar entre Ónix e Nórdico alastra como o claro/escuro (`skSkinTap`).
- Sem rodapé dentro da app: «Encriptado…», «Feito por…» e a versão só no ecrã de entrada (e em Definições → Sobre).

## Novo na 13.33 (falta o dono confirmar no telemóvel)
- **Um só modo:** saiu «Modo da app». «Bens e datas» (garantias, licenças, veículos, datas) aparece sozinho quando tem alguma coisa (`avBensHas`), e cria-se sempre pelo «+». Não esconder uma área com coisas lá dentro.
- Exportar para PDF: cancelar é cancelar (usava o `prompt()` do browser).
- Importar: 2FA, notas e contas sem palavra-passe; «;», tabulações e ANSI; diz o que não vem antes de mandar apagar o ficheiro.
- Valores com vírgula em qualquer idioma (`avNum`, campos `inputmode=decimal`); 29 de fevereiro (`avNextYearly`).
- Início: «Ver as N» quando há mais de 8 favoritas. Categoria sem contas: di-lo e mostra «Ver todas».
- Entrada com impressão digital: cabe com letra grande e com o telemóvel deitado (joia de um lado, entrar do outro).
- «Mais» sem palavras partidas; perguntas da app na cor do estilo.
- Etiquetas: não se conseguia pôr nenhuma (faltava o evento no campo). Enter, vírgula e o que ficou escrito ao guardar.
- Contas repetidas: aconselha a mais recente e avisa se as palavras-passe são diferentes. «Pesquisar em tudo» pesquisa mesmo tudo (`gsGo`).
- Subscrições, cartões de loja, bens, Wi-Fi e dados pessoais também vão para a reciclagem, com «Desfazer» (`trashPut`).
- Notas vazias não ficam (`notePrune`); «Apagar já» apaga o item que se viu; cartões com 19 números.
- Cinco efeitos de um segundo vídeo (`38-efeitos`): modo que alastra (`fxTheme`), números que rolam (`fxNum`), palavra-passe que se forma (`fxDecode`), «✓» desenhado, linha que se fecha (`fxGone`). Ficaram de fora: deslizar a linha (já muda de separador), arrastar para ordenar, avisos empilhados, carrossel e caras em leque.
- Definições com a mesma altura em todas as abas, abas sempre à vista ao descer e «Segurança» por inteiro. Sem o quadrado azul do Android ao tocar nos botões.
- Apagar é igual em tudo (cartões, documentos, 2FA, notas, subscrições, bens, Wi-Fi, dados pessoais…): manter premido, o cartão enche-se de vermelho, fecha-se e dá para desfazer (`data-hold`, `37-manter-premido`).
- «Outras formas de entrar»: a joia e o botão deslizam uma só vez ao abrir e ao fechar (`lockMore`, `lockGhost`). `:hover` só dentro de `@media(hover:hover)`.

## Novo na 13.32 (falta o dono confirmar no telemóvel)
Caça aos erros pedida pelo dono (relatório primeiro; aprovou os dez):
- Notas: o que se escreve fica guardado sozinho (perdia-se ao abrir outra nota ou ao bloquear). «Guardar nota» continua lá.
- Reciclagem: restaurar com a pasta já apagada põe o item na raiz (ficava no cofre, mas fora das listas).
- Cartões, documentos, subscrições, bens, 2FA, cartões de loja e dados pessoais: fechar com algo escrito pergunta antes (`formOpen`/`formHold`).
- Datas: «hoje» no próprio dia no verão, sem dia a mais na mudança da hora, certas nos Açores (`avDay`, `avIsoDay`).
- Calendário sem eventos repetidos; cartões com o nome do banco nas Renovações; tocar numa renovação ou aviso abre o documento na pasta dele.
- «Ver» um PDF no telemóvel abria em branco: agora é a app que o desenha (`15k-ver-pdf`), com páginas e zoom. O nome comprido já não passa por baixo de «Transferir».
- Cofre no telemóvel: uma linha (categoria, ordem, «⋯»; a segurança está no «⋯» e no Início) em vez de quatro faixas; cada botão abre uma folha (`36-cofre-barra`). No PC ficou igual.
- Auditoria e fugas: linhas discretas, sem brilho. Transições entre separadores: só o «Deslize suave», sem opção. «Tema automático» saiu.
- Definições: título inteiro ao descer; o fim das janelas fica acima dos botões do Android.
- «Disposição» saiu (fica a lista); os cartões antigos e os botões escondidos deles também. O «Ver» passou a ter anexos, palavras-passe anteriores, copiar campos e «Marcar como revista».
- «Apagar» na folha da conta: manter premido até a barra encher (`37-manter-premido`, atributo `data-hold`).
- Dez efeitos de um vídeo que o dono mandou (`38-efeitos`): interruptores elásticos, marca que desliza, botão magnético, botão que vira barra, menu e pesquisa que nascem do botão, número que balança, estrela que enche. Um par novo Ligado/Desligado leva a classe `sw`.
- A barra da folha da Aurora arrasta-se: para baixo fecha; recolhida, para cima abre (`AVM_SHEETS`, só pelo cabeçalho).
- Entrada com impressão digital no telemóvel: círculo em baixo, ao centro; «Outras formas de entrar» por cima; sem a frase da joia (fica só o aviso contra páginas falsas onde se escreve PIN ou palavra-passe). No PC ficou igual.
- «Movimento» deixou de ser opção: sempre completo (`data-motion`, posto pelo `skin-boot`); só para se o aparelho pedir menos animações.
- Aspeto: dois botões baixos com uma bolinha de cor, e Escuro/Claro. Sem imagens.
- Ponto do topo: amarelo enquanto grava, espera ou envia, e enquanto o Drive não confirmar (`DRV.wait`); verde só com tudo feito.
- A luz da joia só segue o dedo que começa em cima dela.
- Menu «⋯» dos documentos: fechava-se só ao tocar fora; agora fecha ao escolher.
- Início novo (`33-inicio`): quatro quadrados (segurança, a seguir, subscrições, cópia) e as favoritas, que copiam num toque. Avisos só para o que já
  expirou, cópias e fugas. Subscrições em «Mais», datas no calendário (tocar num evento abre-o), atividade em Definições → Dados.
- Wi-Fi: saiu do Início; está em Definições → «Partilhar Wi-Fi» (pedido do dono).
- Nota aberta no telemóvel: «Guardar nota» numa linha só dela (os botões estavam cortados).
- Mudar de separador fecha a pesquisa. Validade 13/30, cobrança no dia 45 e anual sem data já não se guardam.

## Novo na 13.31 (falta o dono confirmar no telemóvel)
- Saíram a Safira & Platina, o Clássico, as entradas Lanterna, Constelação, Voz da Aurora e Surpreende-me, os fundos animados, os temas de cores e as cores
  personalizadas. Quem tinha um deles passa para o Ónix & Ouro com um aviso. Menos ~375 KB de fotografias e fontes.

## Novo na 13.30 (falta o dono confirmar no telemóvel)
- Ecrã de entrada: «Como usar», «Segurança» e «Sobre» saem como entraram; «Outras formas de entrar» abre e fecha suavemente.
- Fechar uma janela ainda a meio de abrir volta para trás (antes saltava).
- Capturas de ecrã: **fica como o dono deixar**; bloquear ou reabrir a app já não volta a ligar o bloqueio.
- Confirmar com impressão digital: só aparece o pedido do Android; a janela da app só se cancelar ou falhar.
- Fim da página no telemóvel sem o vazio de ~180 px.
- Arrastar para baixo fecha as folhas com pega: «+», separadores, detalhes da conta e «Mais» (não as janelas com campos).
- Documentos e cartões **arquivados** deixam de contar na pasta e de avisar (Renovações, Início, calendário, notificações, Aurora); a pesquisa marca-os.
- Apagar um documento, cartão ou 2FA a partir do Início ou do Arquivo tira-o logo da vista (só o separador dele era redesenhado).
- No Clássico, a entrada diz «Palavras-passe» (dizia «Passwords»).

## Novo na 13.29 (falta o dono confirmar no telemóvel)
- O menu «⋯» das contas, o painel do «+» e o dos separadores saem como entraram (`avGhost` e fim do `styles.css`). As listas do próprio
  sistema (`<select>`, p. ex. «Favoritas primeiro») são desenhadas pelo Android: a app não lhes muda o efeito.

## Novo na 13.28 (falta o dono confirmar no telemóvel)
- Mais esperas à vista: ler a validade de fotos, ficheiros na Aurora, fugas à mão (com «Cancelar»), anexos «A preparar…», rodinha nos botões curtos.
- Guardar uma conta ou documento espera pelo ficheiro que ainda está a ser lido (antes perdia-se sem aviso).
- Câmara fechada enquanto abria já não fica ligada.
- Efeitos com ida e volta: janelas, perguntas e menu de cima saem como entraram; «✓» no botão depois de copiar ou sincronizar; as linhas deslizam ao
  apagar, arquivar ou desfazer. Nada disto com «Movimento: Desligado» nem ao bloquear (aí some tudo na hora).
- Descargas com percentagem e MB; no fim a app avisa que falta confirmar a instalação no ecrã do Android (esse passo é do sistema, sem percentagem).

## Novo na 13.27 (falta o dono confirmar no telemóvel)
- Esperas com progresso verdadeiro: atualizar a app (MB e «Cancelar»), enviar/descarregar/restaurar no Google Drive, histórico com linhas de espera.
- O Drive tem limite de tempo e «Tentar outra vez»; «Sincronizar agora» já não diz «atualizado» quando não chegou ao Drive.

## Novo na 13.26
- Página de privacidade (Definições → Sobre, e «Sobre» na entrada) e aviso de direitos.

## Novo na 13.25 (confirmado pelo dono: a cópia abre e as fugas mensais funcionam com o serviço verdadeiro)
- «Testar a minha cópia» (Definições → Dados): escolhe-se um `.vault`, escreve-se a palavra-passe mestra e a app diz se abre, de quando é e
  o que tem, ao lado do cofre de agora. Só lê.
- Verificação de fugas uma vez por mês (Definições → Segurança), **desligada de início**; aviso no Início e na Auditoria. O resultado fica
  dentro do cofre.

## Novo na 13.24 (falta o dono confirmar no telemóvel)
- Avisos no telemóvel: «×» no canto de cima, acima do botão «+» e legíveis no tema claro.
- Definições → Geral: textos certos na app Android; com o Drive ligado, a cópia para as Transferências mostra só a explicação;
  «Avisos: Ligados/Desligados», também no próprio dia.

## Por afinar
Nada em aberto.

## O que funciona
| Área | O que faz |
|---|---|
| Cofre | palavras-passe, notas, cartões, documentos, Wi-Fi, 2FA (com chave própria), bens, subscrições, pastas, reciclagem, herança |
| Entrar | palavra-passe mestra, PIN de 6 dígitos, impressão digital; no Android as chaves estão no chip |
| Guardar | dentro da app (IndexedDB) e no Google Drive, com junção das alterações de dois aparelhos; no Edge/Chrome do PC, também num ficheiro `.vault` |
| Android | preenchimento automático com nomes das contas, palavra-passe forte, guardar contas novas, avisos com a app fechada, atalhos, partilhar para a app, botão «Bloquear», atualizar com um toque |
| Aurora | assistente local por regras; IA do telemóvel (Gemini Nano) opcional e desligada de início |
| Aspeto | dois estilos (Ónix & Ouro, de origem, e Nórdico), claro e escuro; entrada com a Joia; disposição «Nova» |

## Limites conhecidos (não são erros)
- **Samsung Internet:** só aceita gestores aprovados pela Samsung; o preenchimento automático não aparece lá.
- **Browsers que perdem o preenchimento** enquanto o ecrã de escolha está aberto: a conta fica pronta 2 minutos; basta tocar outra vez no campo.
- **PC e iPhone:** só a versão web, sem preenchimento automático.
- **Instalar o APK** num Samsung com o «Bloqueador Automático» ligado exige desligá-lo por momentos. Instalar por cima: os dados ficam.
- **Sem auditoria externa:** as revisões de segurança foram feitas pelo Claude. Não substituem uma empresa independente.

## Decisões do dono (não reabrir sem ele pedir)
- As opções «Nunca» do bloqueio automático e do PIN ficam como estão.
- O repositório continua público, com aviso «Todos os direitos reservados» (`LICENSE`, dez. 2026).
- `privacidade.html` descreve o que sai do dispositivo: **mudou o que a app envia, guarda ou pede ao Android? Atualizar a página no mesmo PR.**
- «Palavra-passe» em toda a interface. Ver uma palavra-passe pede impressão digital, PIN ou palavra-passe mestra.
- Telemóvel: barra de baixo fixa com «Mais»; calendário na barra de cima.
- Sem emojis nas mensagens rápidas.

## Ideias por fazer (por ordem; nenhuma aprovada)
1. **Botão «Mudar no site»** nas palavras-passe fracas, repetidas ou expostas. A app não pode perguntar ao site qual é a página: precisa de uma lista incluída.
2. **Extensão para o Edge** — a maior falha no PC. Grande; fica em contacto com todas as páginas, por isso leva auditoria própria.
3. **Passkeys** no Android (14 ou mais recente). Só com cópias testadas («Testar a minha cópia», 13.25): perder o cofre passa a ser perder as passkeys.
4. **Argon2id** em vez de PBKDF2. Sem pressa se a palavra-passe mestra for forte. As versões antigas deixariam de abrir o cofre:
   atualizar primeiro todos os aparelhos.

## Revisões já feitas
| Quando | O quê | Versões |
|---|---|---|
| dez. 2026 | auditoria de segurança completa: 21 problemas médios e 32 baixos, todos corrigidos | 13.9, 13.10 |
| dez. 2026 | design e acessibilidade | 13.11–13.14 |
| dez. 2026 | segredos, login, dados vindos de fora | 13.16, 13.17 |
| dez. 2026 | revisão cruzada com listas de ataque públicas | 13.21 |

O histórico de cada versão está nas mensagens dos commits (`git log --oneline`).
