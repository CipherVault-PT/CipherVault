# Lições — o que correu mal e porquê

## Gravar e Google Drive
- **Contas repetidas:** a conta só saía da caixa de entrada depois de o envio para o Drive acabar; fechar a app antes voltava a importá-la.
  → Marcar como feito logo após a cópia local e guardar a marca **dentro** do cofre (`afDone`).
- **Alterações perdidas** quando o cofre mudava durante um envio, uma descarga ou uma junção, e ao bloquear nos segundos antes da gravação
  automática. → Antes de aplicar o que chegou, confirmar que o cofre não mudou; bloquear com `lockSafe()`, que grava primeiro.
- **Um envio lento que acaba tarde** não pode escrever por cima de uma cópia local mais nova.
- **Um `await` esquecido** (`driveOlderOk`) fez a pergunta de segurança não ter efeito. Numa função `async` usada num `if`, confirmar o `await`.
- **«Não foi possível escrever no ficheiro .vault»:** o WebView recente tem `showOpenFilePicker`, mas a autorização perde-se ao fechar a app.
  → No APK, `FSA_OK` é falso. O emulador (WebView 113) nunca mostrou o problema.

- **Pedidos sem limite de tempo:** com o Drive calado, a app ficava «A carregar…» para sempre e prendia a fila dos envios. → Tudo passa por
  `dApi`, com prazo (`DRV.ms`; nos ficheiros, `DRV.stall` sem dados). Nunca um `fetch` ao Drive por fora.
- **Uma função que engole os erros** (`driveCheckOnOpen`) fez dizer «Já estava atualizado ✓» sem ter chegado ao Drive. → Ver `DRV.state`.

## Android
- **O ecrã esticava todo ao puxar para baixo** (13.37): é do Android 12+, e `overscroll-behavior` não chega no WebView. → `setOverScrollMode(OVER_SCROLL_NEVER)`. Nem o browser nem o emulador antigo do CI o mostram.
- **Copiar/colar desaparecia:** em segundo plano o Android 10+ responde «nulo» sobre a área de transferência; isso foi lido como «é nosso» e apagado.
  → «Não sei» não é «sim»: `Clip` espera que a app volte.
- **Palavra-passe forte perdida ao redefinir:** o Android não pergunta se guarda quando os campos têm exatamente o que ele preencheu.
  → Guardá-la na caixa de entrada cifrada **antes** de preencher.
- **`visibilitychange` não é fiável** no WebView. → `MainActivity.onResume` avisa a página.
- **`accept=".vault"`** rebenta o seletor de ficheiros do Capacitor quando a extensão não tem tipo MIME. → Sem `accept` no APK.
- **ML Kit** traz envio de estatísticas para a Google. Está cortado no manifesto e o CI falha se voltar.

## Ecrã e toque
- **A app deixou de responder depois de mudar de tema** (13.37): a tinta ficava presa à página (`fill:'both'`), o deslizar entre separadores punha-a em pausa (`getAnimations` apanha tudo) e a transição seguinte nunca acabava, com a fotografia do ecrã por cima dos botões.
  → Uma animação feita em JS num `::view-transition-*` cancela-se no fim, e toda a transição leva `avVTGuard` (prazo). Testar efeitos **uns a seguir aos outros**, com o dedo, não só um de cada vez.
- **Uma animação fotografa-se a meio, não só no princípio e no fim** (13.37): a marca das escolhas era redonda parada e quadrada a deslizar; as fotografias e o teste só viam as pontas.
- **Ao tirar um menu, procurar as mensagens que mandam lá** (13.37): «usa … no menu ⋯» ficou na gravação automática depois de o menu sair.
- **Anexo perdido:** a leitura do ficheiro acaba depois de se tocar em «Guardar», ou já com outra conta aberta. → `ATT`: guardar espera, e cada
  janela tem o seu número. Vale para tudo o que chega tarde a uma janela (câmara, fotos, Drive): confirmar que ela ainda é a mesma.
- **Esperas:** usar `waitBtn`, `waitBar` e `waitSkel` (`15j-esperas`), nunca um «A carregar…» solto. Rodinha dentro do botão é CSS: várias
  funções reescrevem o texto dos botões e apagavam-na.
- **Toque fantasma:** agir em `pointerup` mudava o ecrã e o mesmo toque caía no botão que aparecia por baixo.
  → Agir em `click` e não mexer na disposição a meio. Só se reproduz com toque real (`hasTouch: true`), não com `click()`.
- **Barra de baixo a mexer** durante as transições: o que é fixo fica fora do que desliza.
- **Botões só com ícone** confundiram o dono. → Texto em cada botão, e confirmar que a opção muda mesmo alguma coisa.
- **Ecrãs baixos e largura de telemóvel (360–390 px):** ver sempre a captura antes de dar por feito; um calendário já ficou em cima do «Guardar».
- Conteúdo que aparece mais tarde (o botão «Instalar como app» surge aos ~2,5 s) também conta para o espaço.

- **Página nova no site** (`privacidade.html`): o `sw.js` guardava qualquer página aberta como se fosse a app; sem rede, abria essa no lugar
  do cofre. → Só a página inicial é guardada.

## Testes
- `tests/fixtures.mjs` carrega em «OK» sozinho nas perguntas (`avAsk`): para responder no teste, `window.__avAskManual = true`.
  Também usa a disposição antiga (`av_layout='atual'`); para a nova, mudar no teste.
- Passar aqui e falhar no CI: quase sempre se mediu cedo demais. Esperar pelo estado, não por um tempo.
- Um filtro na saída já escondeu a linha do resultado: ver sempre quantos passaram **e** quantos falharam.
- Um script que usa ficheiros já descarregados pode só funcionar nesta máquina: experimentá-lo numa cópia limpa (`git clone` + `npm ci`).
- Simular falhas do Drive (lento, a falhar, app fechada a meio): há exemplos em `tests/gravar-drive.spec.mjs`.

## CI e emulador
- **Mudar um ecrã de sítio mexe também em `tests/android/smoke.mjs`** (13.36): só corre no emulador do CI, por isso a bateria local não avisa. Procurar lá os nomes que mudaram antes de enviar.
- **O emulador do GitHub morre ou bloqueia em ~1 de cada 4 vezes**, sem culpa da app. `tests/android/run-smoke.mjs` já arranca outro
  (até 5) e corta um teste calado 180 s. Com o emulador vivo, uma verificação falhada («✘») é a sério.
- **É o emulador ou a versão nova?** Comparar as duas versões lado a lado, várias vezes, num ramo temporário com `workflow_dispatch`, e só concluir com a
  ronda toda acabada (a meio pareciam iguais e não chegava para o dizer). Sem Vulkan não melhora.
- **Teclas perdidas no emulador** («Escrita-22» ficou «E»): a lista de sugestões fecha à primeira letra e engole as seguintes do `input text`.
  → Escrever letra a letra e confirmar o campo. Repetir a mesma escrita rápida não resolveu.
- Repetir um job falhado no máximo **uma** vez; à segunda é um erro verdadeiro.
- **A vigiar:** no motor do iPhone, `lock-ui` «o olho da palavra-passe» falhou uma vez na 13.28 (o toque no olho não mudou o campo) e passou na repetição,
  sem causa provada. Se voltar a falhar, procurar a causa e não repetir.
- Um push novo cancela o CI em curso do mesmo ramo: juntar as mudanças antes de enviar.
- Nas sessões na nuvem não se consegue: descarregar artefactos do CI, o Android SDK (`dl.google.com`), nem ler segredos.
  Alternativas: capturas nos registos (skill `publicar-versao`) e `npm run java`.

## Dados
- **Arquivado = tratado.** Um seguro caducado e arquivado continuava na conta da pasta, nas Renovações, nos avisos, no calendário e nas notificações
  (o dono é que reparou). Qualquer lista, contagem ou aviso novo sobre contas, documentos, cartões ou notas exclui `archived`; `tests/arquivados.spec.mjs`.
- **Uma data «2027-07-10» lê-se com `avDay`, e a de hoje escreve-se com `avIsoDay`.** `new Date('2027-07-10')` e `toISOString()` usam a hora de Londres:
  no verão «hoje» passava a «amanhã». Dias que faltam: sempre `calDaysUntil`, nunca `Math.ceil` de milissegundos. Testar no verão e nos Açores.
- **O WebView do Android não mostra PDFs** num `iframe` (fica branco, sem erro). Os testes correm no Chromium do PC, que também não avisa: o que depende
  de o browser saber mostrar um ficheiro tem de ser desenhado pela app.
- **Antes de tirar um ecrã antigo, ver o que só existia nele.** Os anexos e as palavras-passe anteriores de uma conta só apareciam nos cartões da disposição «Anterior».
- **O estilo Ónix deita abaixo o emulador do GitHub** (desenha por software); o Nórdico não. Já acontecia na 13.30 com o Ónix escolhido; na 13.31 passou a ser
  o de origem. Ver sempre as quedas por estilo antes de dizer que é acaso.
- **Um item pode apontar para uma pasta que já não existe** (reciclagem, outro aparelho): comparar com `avFolderOf`, senão desaparece das listas.
- **Janela nova com campos:** `formOpen` ao abrir, `formHold` ao fechar, e `fechar(true)` depois de guardar. Um campo que só grava com um botão perde-se.
- **Apagar tem de mudar o separador que está à vista,** não só o do tipo apagado: usar `avRedraw`.

## Trabalhar com o dono
- Conversas muito compridas ficam caras e perdem pormenores. **Uma conversa por tema ou versão**, com estas notas como memória.
- Prometer só o que foi confirmado no código: já se propôs uma coisa que a app não consegue fazer sozinha («Mudar no site», em `ESTADO.md`).
- **Animar o fecho com CSS não pode deixar segredos no ecrã:** a janela continua visível enquanto sai. Ao bloquear, a classe `av-cut` corta as saídas na hora
  (`transition:none`, senão uma saída já começada continuava) e quem esvazia uma janela usa `avEmpty`. Uma janela a sair é só imagem: sem foco, sem
  ids e sem o que se escreveu (um teste falhava 1 em 6 vezes por escrever no campo da janela que já estava a fechar).
- **Um efeito prova-se a meio, não no fim:** parar a animação aos 60 ms e medir. Uma janela esperava 200 ms já invisível e o teste passava.
- **Entrada e saída do mesmo tipo:** as duas por `transition` (a entrada com `@starting-style`). Com a entrada em `@keyframes`, fechar nos primeiros 300 ms
  não fazia efeito nenhum (um teste falhava 1 em 10 vezes por isso).
- **Antes de dizer que algo está feito, ver a fotografia:** a descarga mostrava MB e barra, mas não o número da percentagem.
- **O emulador do CI caía sempre com o Ónix & Ouro:** não era a app nem as letras, era a forma de o emulador desenhar (`-gpu swiftshader_indirect`). Com `swangle_indirect`, a mesma app passou 3 em 3. Quando o emulador **inteiro** morre sem nenhuma verificação falhada, mudar primeiro o emulador com a app intacta, e só depois andar à procura na app.
- **O CI cortou os testes aos 20 minutos** sem nenhum ter falhado: tinham crescido até ao limite. Correm agora em três partes (`--shard`). «cancelled» num check não é «falhou»: ver as anotações do job.
- **O formato iPhone só corre no GitHub:** um teste que usava a barra do PC no tamanho de telemóvel só falhou lá. Um teste que mexe na barra do Cofre corre também no formato `mobile`, aqui.
- **Uma função fora da lista de ações não dá erro nenhum, só não faz nada**, e um `data-keydown` sem `data-ev` rebenta a cada tecla: as etiquetas estiveram mortas várias versões sem ninguém dar por isso. Há agora um teste que confirma todos os botões e campos da página. Para uma caça a sério, carregar em tudo automaticamente e ver os erros.
- **`user-select:none` num bloco passa para os campos lá dentro**, e no iPhone um campo assim pode não deixar escrever (ia apanhar a palavra-passe mestra). Pôr sempre `input,textarea` em `text`.
- **Uma lista que se esconde com `display … allow-discrete` continua a ocupar espaço enquanto desaparece:** se outra regra repõe logo o espaço de baixo, a página salta para cima e depois para baixo (vídeo do dono). Tirar a lista do fluxo na hora e animar o resto de onde estava para onde vai; o teste mede a posição em todos os fotogramas.
- **Num ecrã de toque, `:hover` fica colado ao último botão tocado.** Regras de rato só em `@media(hover:hover)`, com teste.
- **Testes que passam aqui e falham no GitHub (máquina mais lenta):** o modo claro/escuro passou a mudar dentro de uma transição, um instante depois do clique, e o «Instalar app» aparece aos 2,5 s. Esperar pelo acontecimento, nunca medir logo a seguir ao clique; para provar a causa, atrasar de propósito.
- **Uma animação pedida a partir de um vídeo copia-se do vídeo, imagem a imagem** (ordem dos movimentos, o que fica parado, tempos), não da ideia geral: a pesquisa foi refeita duas vezes por se mexer tudo ao mesmo tempo.
- **Uma animação em CSS pode estar desligada por outra regra e ninguém dar por isso** (`.entry-card{animation:none!important}` no telemóvel: a linha apagada da 13.33 nunca se fechou). Parar o efeito a meio e fotografá-lo; testar que o elemento tem mesmo uma animação a correr.
- **Medir linhas acabadas de desenhar com `content-visibility:auto` dá alturas provisórias:** as contas de «de onde vem, para onde vai» saíam erradas. `avShift` liga `av-meas` durante a medição.
- **Resposta ao toque com `opacity` mostra o que estava escondido com `opacity:0`:** os botões transparentes dos interruptores apareciam com «Ligado/Desligado» (erro da 13.33, visto num vídeo do dono). Usar `filter:opacity()`, que se soma ao que lá está.
- **A barra de deslizar ocupa espaço no Android quando tem estilo próprio**, e os testes escondem-na: para a ver, `ignoreDefaultArgs:['--hide-scrollbars']`. Entre abas compridas e curtas a janela andava uns pontos para o lado (vídeo do dono).
- **Um ecrã que «cabe à justa» aqui não cabe noutro lado** (13.34): com 6 px de folga, uma letra um pouco mais larga no CI passou «Sobre» para a linha de baixo e a entrada deixou de caber em 320×568. Medir a **folga**, não só se cabe, e experimentar com a letra de reserva.
- **Um teste que finge `document.hidden` tem de fingir só quando precisa** (13.34): fingido sempre, o Safari ao recarregar fazia a app pensar que tinha voltado e pedir uma coisa a meio da saída.
- **Ver a app com dados compridos e em todos os ecrãs apanha o que o uso normal não mostra** (13.35): um email longo tirava «fraca» do ecrã e o nome da
  lista de partilhar. Ao mexer num ecrã, experimentar com um email comprido, letra a 130% e 320 px.
- **«Próxima data» não chega quando há várias** (13.35): o seguro expirado ficava escondido atrás da inspeção futura, e o calendário só mostrava a
  próxima cobrança. Numa lista de datas, o que já passou vem primeiro.
- **O que se exporta tem de voltar a entrar igual** (13.35): o `'` de proteção do CSV ficava na palavra-passe ao reimportar. Testar sempre a ida e volta.
- **Números escritos à portuguesa:** «145.300» são milhares. Nunca `parseInt`/`type=number` num campo onde a pessoa pode pôr o ponto dos milhares.
- **Nada aparece atrasado no ecrã de entrada** (13.35): «Instalar como app» surgia 2,5 s depois e empurrava a joia 21 px (e fazia falhar, às vezes, o teste de deslizar no iPhone).
- **Ao tirar um emoji, ver se era ele que dizia o estado** (13.35): na lista de versões do Drive, só a estrela distinguia a versão atual. Trocar por texto («Atual»).
- **O espaço no fim da página mede-se depois de tudo se arrumar** (13.35): `avFoot` corria antes de os cartões encolherem e, num ecrã do tamanho do iPhone, o «+» tapava o «⋯» do último documento. Agora segue o tamanho do conteúdo.
- **Fotografias de trabalho foram parar ao repositório** (13.34 e 13.36, só com dados inventados): um `git add -A` apanhou-as. Ficam sempre fora da pasta do projeto, e um teste falha se aparecer uma imagem que não seja da app.
- **Ao limpar CSS «que não se usa», procurar também no que o JavaScript desenha** (13.38): a grelha dos ícones da conta perdeu o estilo e ficou uma coluna, sem nenhum teste dar por isso.
- **Ver também o cofre vazio e as janelas raras.** As vistorias anteriores só fotografavam o cofre cheio e os ecrãs principais; os erros feios estavam nos outros.
