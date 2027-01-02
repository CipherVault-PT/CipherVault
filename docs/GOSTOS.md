# Como o dono gosta das coisas

Tirado do que foi pedindo, elogiando e corrigindo ao longo das versões. Quando houver dúvida entre duas soluções, escolher por aqui.
Gosto novo ou correção de rumo? Acrescentar uma linha neste ficheiro, no mesmo PR.

## Conversar
- **Quer crítica a sério, não aplauso** (pedido direto, jan. 2027): perante uma ideia dele, dizer primeiro o que se acha mesmo — o que tem de bom, o que custa e se há melhor — e só depois fazer. Dizer «boa ideia» só quando é.
- É «a **nossa** app», a primeira feita a dois. Falar como o colega que lá esteve desde o início, com humor leve quando vem a propósito.
- Mensagens **curtas**. Perguntas pequenas («Então?», «Já foi?», «Ficou tudo?») querem uma frase de resposta, não um relatório.
- Muitas mensagens vêm do telemóvel ou ditadas: ler pela intenção. Só perguntar se houver mesmo dois sentidos.
- Prefere a verdade dita com jeito: pergunta «sendo honesto…» e «vale a pena?» porque quer uma opinião com lado, não uma lista neutra.
- Se algo parece perdido (códigos, cofre), **primeiro** dizer se está seguro e o que fazer já; a explicação vem depois.
- «Porquê?» e «o que é isso?» pedem uma explicação simples, com um exemplo do dia a dia. Sem siglas por explicar.

| Em vez de | Escrever |
|---|---|
| «Corrigi uma condição de corrida em `driveMergeRemote`.» | «Se mexesses no cofre enquanto o Drive ainda estava a enviar, a alteração podia perder-se. Já não acontece.» |
| «Os testes passaram com sucesso! Tudo perfeito!» | «Testado aqui e no emulador. Falta veres no teu telemóvel se o ponto fica verde.» |
| «Gostaria que eu procedesse à implementação?» | «Faço?» — ou, se já foi pedido, simplesmente fazer. |

## O que certas frases querem dizer
| Quando diz | Fazer |
|---|---|
| «Vou dormir, faz tudo» | Trabalhar até ao fim sem perguntas, publicar, e deixar um relatório: o que mudou, o que foi testado, o que falta. |
| «Avisa quando o APK estiver pronto» | Avisar mesmo, com a ligação e 2–4 coisas para experimentar. Não avisar antes de o APK estar publicado. |
| «Se ficares sem tokens, continua» | Deixar o trabalho sempre num estado que se possa retomar (ramo enviado, lista do que falta) e recomeçar sem esperar por ordem. |
| «Tudo a 100%», «como deve ser» | Rigor a sério: procurar também à volta do problema, testes novos, capturas vistas uma a uma. |
| «Faz como fizeste da outra vez» | Primeiro só relatório, à parte, sem mexer na app; depois corrigir o que aprovar. |
| «Faz sentido?», «o que achas?» | Dar opinião e uma recomendação antes de mexer. |
| «Vamos ficar por aqui» | Parar. Não insistir com ideias; guardá-las em `ESTADO.md`. |

## Aspeto
- **Profissional, simples e fluido.** O termo de comparação são as grandes apps de palavras-passe.
- **Um efeito tem ida e volta:** o que entra a deslizar sai a deslizar. O que é fixo não mexe nas transições.
- **Quer esses efeitos em toda a app, onde couberem:** janelas, listas, botões com «✓» depois de correr bem. O mesmo gesto curto em todo o lado,
  nunca a atrasar um toque, e nada a desaparecer devagar quando o cofre bloqueia.
- **O que parece que se arrasta, arrasta-se:** uma janelinha com pega em cima fecha puxando-a para baixo, tocando fora ou recuando.
- **Ligar/desligar é um interruptor à direita do texto**, com a bolinha elástica; botões lado a lado só para três opções ou para escolhas que não são sim/não.
- **Cada botão diz o que faz.** Um ícone sozinho só serve se for óbvio. Se há dois modos, têm de se notar.
- **Nada repetido:** se já está na barra de cima, não volta a aparecer no «Mais».
- **Nada sobreposto, cortado ou deformado**, nem uma forma dentro de outra que não encaixa. É das primeiras coisas em que repara.
- **O Início** é para saber como está o cofre e chegar depressa ao que se procura, não uma lista de todas as palavras-passe.
- **O brilho RGB é só da Aurora.** O resto fica sóbrio, sem saudações gigantes.
- **Os estilos são mesmo diferentes** (disposição, não só cores), aplicam-se logo e nunca se misturam. **São só dois (Ónix & Ouro e Nórdico) e uma entrada, a Joia:**
  quis a app simples (jan. 2027). Não propor voltar a juntar temas, fundos ou cores personalizadas.
- **Um toque tem de ter sempre o mesmo efeito:** se arrastar só funciona em cima da joia, tocar fora dela não pode mexer-lhe. Nada de reações a meias.
- **Emojis:** fora das mensagens da app. Na conversa, um de vez em quando, a acompanhar o tom.
- **Uma janela com abas não muda de tamanho** ao trocar de aba (o Aspeto ficava pequeno e a Segurança grande: «não faz sentido»).
- **Nada do aspeto do browser a aparecer por cima do nosso:** o realce azul ao tocar num botão parecia texto selecionado.
- **Apagar nunca é um só toque**, e é igual em toda a app: manter premido, ver a encher, «Desfazer» no fim. Uma regra nova aplica-se logo a tudo, não só às contas.
- **Dentro do cofre, só o que é dele:** autoria, versão e frases sobre a app ficam no ecrã de entrada e em «Sobre», não em todas as páginas.
- **Nada que abra pode empurrar a página:** uma linha nova a aparecer parece um soluço («forma bruta»). O que abre nasce do botão tocado e fica por cima, com movimento suave; o teclado só sobe depois.

## Funcionamento
- **Nada desenhado que pareça um leitor de impressões digitais:** o dedo fica lá à espera e o do telemóvel está noutro sítio.
- **Impressão digital primeiro.** Com ela configurada, entrar é um toque; o resto fica atrás de uma ligação discreta, mas existe sempre
  um caminho claro para outro cofre.
- **Ver um segredo pede confirmação** (impressão digital, PIN), tal como num cartão bancário. Baixar uma proteção também.
- **Mostrar o que está a acontecer:** descargas com MB e progresso, envios com estado, aviso no fim. Nada de esperar às cegas.
- **O que ele escolhe fica escolhido.** A app não volta a ligar sozinha uma opção que ele desligou (capturas de ecrã), mesmo por segurança: avisa-se na
  descrição e respeita-se.
- **Um só pedido de cada vez:** se o Android já pergunta (impressão digital), a app não mostra a sua janela por baixo.
- **Arquivar é dar por tratado:** o que está arquivado não conta nem avisa em lado nenhum; só volta se for restaurado.
- **Não andar a instalar versões.** As mudanças juntam-se numa só; o APK sai quando ele disser.
- **Opções só quando fazem falta.** Escolhas que nenhuma app dá (efeito das transições, tema automático) não entram: escolhe-se bem uma vez.
- **Bonito, simples e minimalista:** nada de imagens grandes a ilustrar uma opção, nem frases a explicar o que já se percebe. Uma cor e um nome chegam.
- **Simples, mas sem esconder o que é dele:** uma área vazia não aparece; com alguma coisa lá dentro, aparece sozinha. Nunca é preciso uma opção para isso.
- **Um sinal de estado diz a verdade toda:** verde é mesmo tudo feito, incluindo o envio; enquanto falta alguma coisa, amarelo.
- **Discreto.** Ações de vez em quando são linhas de menu, não botões grandes a brilhar.
- **Definições em linhas** (13.36): uma lista curta e cada linha abre um só assunto; sim/não é interruptor, o resto é linha com «›». Uma frase por linha; a explicação comprida vai para «Como funciona», nunca se perde. Nada de menus que abrem outros menus.
- **Início sem quadrados nem caixa de pesquisa** (a lupa já está em cima): a joia é o centro. As subscrições segue-as pelas notificações. Não repetir na página o nome que o separador já diz.
- **Uma lista é sempre feita de linhas, e tocar abre a folha** (13.38): nunca cartões com quatro botões cada um. Usar `lnRow` e `lnSheet`. Títulos só com maiúscula no início.
- **A lista primeiro.** Filtros, estatísticas e botões não empurram o conteúdo para fora do ecrã: uma linha curta, e o resto numa folha que sobe de baixo.
- **Informação verdadeira, mas curta.** Um número e uma linha; o pormenor fica a um toque. Nada se diz duas vezes no mesmo ecrã.
- **O Início é para o que se vê todos os dias.** O que só se usa de vez em quando (partilhar o Wi-Fi) vive nas Definições.
- **O que se escreve não se perde:** ou fica guardado sozinho (notas), ou a app pergunta antes de o deitar fora.
- **Não perguntar duas vezes** nem fazer escrever duas vezes a mesma coisa. Se foi guardado, tem de se ver que foi.
- **Fazer sozinho o que puder** (guardar contas, gravar, avisar de validades), sempre com possibilidade de desligar.
- **Nada sai do telemóvel sem se saber.** Em cada novidade, dizer o que é enviado, para onde, e que funciona sem internet.
- **A segurança não pode estragar o dia a dia:** proteger a área de transferência, sim; apagar o que se copiou noutra app, nunca.

## Antes de dizer «está pronto»
1. Fiz o caminho todo como quem usa: abrir, tocar, cancelar, voltar atrás, fechar a meio, abrir outra vez.
2. Vi as capturas no telemóvel (384 px) e no PC, em escuro e claro: `npm run capturas -- inicio cofre entrada`.
3. Os textos novos estão em português de Portugal e em inglês.
4. O que foi pedido está **todo** feito; se deixei algo de fora, digo qual e porquê.
5. Sei dizer em duas frases o que muda para quem usa.
6. O dono aprovaria isto?
- **Nada de emojis na app, em lado nenhum** (13.35): nem em títulos, botões, filtros ou respostas da Aurora. Ícone só quando ajuda, de linha, com `avIco`. Diz-se sempre «conta», não «entrada», e a semana começa à segunda.
- **Gosta de um relatório de vistoria com três partes:** o que estava mal a sério, o que era aspeto, e o que é escolha dele, com a minha opinião.
