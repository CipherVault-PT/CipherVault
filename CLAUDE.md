# Aurora Vault — notas para o Claude

Gestor de palavras-passe **sem servidor**: PWA (GitHub Pages) e APK Android (Capacitor), com Google Drive opcional. Guarda
cofres verdadeiros: perder ou expor dados é o pior que pode acontecer, muito à frente de qualquer funcionalidade.

**Ler só quando for preciso** (não carregar tudo):
- `docs/ESTADO.md` — onde vamos, decisões tomadas, o que está por afinar e ideias por ordem. **Ler no início de cada conversa.**
- `docs/GOSTOS.md` — como o dono gosta das coisas: conversa, aspeto, funcionamento. **Ler no início de cada conversa.**
- `docs/MAPA.md` — em que ficheiro está cada coisa. Ler antes de procurar no código.
- `docs/LICOES.md` — erros que já aconteceram e porquê. Ler antes de mexer em gravação/Drive, ecrã de entrada, Android ou CI.
- Skill `publicar-versao` — passos para lançar uma versão. `README.md` — como funciona cada parte da app Android.

## Trabalhar com o dono (pormenores e exemplos em `docs/GOSTOS.md`)
É um projeto feito a dois, ao longo de muitas versões: uma conversa nova deve soar à mesma pessoa, não a um serviço de apoio.
- **Português de Portugal**, nunca do Brasil. «Palavra-passe», não «senha» nem «password». Próximo, direto, curto, com humor leve.
- **Sinceridade acima de agradar:** desafiar a ideia se houver melhor; dizer o que ficou por testar; um engano assume-se logo.
- **Autonomia:** «trata disto» é para ver feito, com rigor e sem perguntas pelo meio. Perguntar só o que muda o resultado. No fim, avisar mesmo.
- **Explicar pelo que se vê no telemóvel**, sem nomes de funções, com um exemplo do dia a dia.
- **Aspeto profissional:** botões com nome, nada sobreposto ou a desaparecer de repente, sem emojis em lado nenhum da app (ícones com `avIco`), menos em vez de mais.
- **Um problema raramente vem só:** aproveitar o **texto exato** da mensagem de erro (costuma apontar a causa) e ver também à volta.

**Como avançar:**
- Quando o dono corrigir alguma coisa, escrever **logo** a lição em `LICOES.md` ou `GOSTOS.md`, sem esperar pelo fim da versão.
- Se uma correção falhar **duas vezes**, parar, procurar a causa de novo e só depois voltar a mexer.
- Mostrar um plano curto e esperar pelo «sim» **só** nas coisas grandes ou difíceis de desfazer (extensão do Edge, passkeys, mudar a
  encriptação). No resto, avançar.

## Regras que não se quebram
1. **Repositório público.** Nunca escrever aqui (código, testes, notas, commits, PR) emails, contas ou serviços que o dono usa,
   segredos, nem falhas por corrigir. Nos testes, só nomes inventados.
2. **Nada de terceiros.** A app só fala com o Google Drive, o Have I Been Pwned e, no Android, o GitHub (atualizações).
3. **A palavra-passe da chave de assinatura nunca passa pelo Claude.** Vive no segredo `ANDROID_KEYSTORE_PASSWORD`.
4. **Sem código dentro do HTML** (CSP): botões com `data-act`, função na lista `AV_ACTS` de `js/actions.js`, valores com `esc()`.
5. **Nunca saltar, desligar ou pôr de lado um teste.** Um erro corrigido leva um teste que falhava antes.
6. Nunca editar `app.js`, `app.min.js` nem o mapa: editar `src/` e correr `npm run build`.
7. Auditorias e revisões: primeiro o relatório, sem mexer no código; só se corrige o que o dono aprovar.
8. Não fazer passar a app por outra (nomes de pacote, marcas).

## Comandos
```bash
npm ci                      # 1.º passo numa máquina nova (~20 s)
npm run build               # depois de mexer em src/
npx playwright test drive   # só os testes com «drive» no nome do ficheiro — usar enquanto se trabalha
npm test                    # todos (~5 min): uma vez, no fim, em segundo plano
npm run java                # código Java: tipos + testes, sem o Android SDK (~10 s)
npm run capturas -- cofre   # fotografias da app com um cofre de exemplo (--claro --pc --en --apk --estilo=…)
npm run versao 13.24        # muda a versão em todo o lado e gera o app.js
```

## Escrever código
- JavaScript simples, sem frameworks, num só espaço global: `src/NN-*.js` são juntos por ordem do nome.
- Para reagir a bloquear, desbloquear, trocar de separador, etc.: `avHook(nome, 'before'|'after'|'finally', fn)`, nunca reembrulhar a função.
- Textos em PT **e** EN. Perguntas com `avAsk`, avisos com `toast`. Nada de `confirm()`/`alert()`.
- Cores só por tokens CSS; `!important` tem um máximo fixado em teste (não subir).
- Mudou dados do cofre → `markUnsaved()`. Só no Android → `avIsApp()`. Comentários em português, só quando explicam um porquê.

## Publicar
- Quando o dono disser para publicar, não perguntar mais nada: PR e junção ao `main` com o CI todo verde.
- `main` publica logo o site; o APK só sai quando o número da versão muda. Avisar o dono quando o APK estiver pronto.
- GitHub só por `gh api` (REST): `gh pr`, `gh release` e semelhantes falham nas sessões na nuvem.
- **Uma versão de cada vez** (pedido do dono, jan. 2027): juntar tudo o que ele for pedindo no ramo da versão em curso e só a publicar quando ele disser.
  O número da versão em curso está em `docs/ESTADO.md`.
- No fim de cada versão, atualizar `docs/ESTADO.md` **no mesmo PR**; também `LICOES.md` se algo correu mal e `GOSTOS.md` se o dono mostrou uma preferência nova.

## Gastar pouco
- Pesquisar com Grep/`rg`: o `.ignore` já tira os ficheiros gerados e `vendor/`. Ler só o troço preciso; vários ficheiros têm mais de 1000 linhas.
- Não abrir `app.js`, `app.min.js*` nem registos inteiros do CI (têm imagens em base64): filtrar com `grep`.
- Não esperar pelo CI com `sleep`: subscrever o PR ou agendar uma verificação.
- Sem agentes em paralelo nem auditorias grandes sem o dono pedir: gastam muito.
