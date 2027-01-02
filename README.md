# Aurora Vault (CipherVault)

Gestor de palavras-passe, documentos, cartões e códigos 2FA que funciona **no dispositivo**: sem servidores nem contas, também sem internet. A sincronização com o Google Drive é opcional e só envia a cópia encriptada.
App web instalável (PWA), publicada com GitHub Pages: <https://ciphervault-pt.github.io/CipherVault/>

## Segurança

- Tudo fica num único ficheiro `.vault`, encriptado com **AES-256-GCM**.
- A chave vem da palavra-passe mestra com **PBKDF2-SHA256, 600 000 iterações** (recomendação atual da OWASP).
  Cofres antigos (200 000 iterações) continuam a abrir e passam para 600 000 sozinhos na gravação seguinte.
- **PIN de 6 dígitos** e **biometria** (WebAuthn PRF) para reabrir no mesmo dispositivo; ficam só nesse browser, encriptados,
  com limite de tentativas. PINs antigos de 4 dígitos continuam a funcionar até se escolher um novo.
- O separador 2FA pode ter uma chave própria (PIN + código de recuperação), independente da palavra-passe mestra.
- **Sem código de terceiros:** leitor de QR, OCR (tesseract.js + dicionários PT/EN), leitor de PDF (pdf.js) e fontes estão
  alojados em `vendor/`, na versão testada. A app não faz pedidos a CDNs nem à Google Fonts.
- **Política de segurança (CSP)** no `index.html`: só corre código deste site e só pode falar com o Google Drive
  (sincronização) e com o Have I Been Pwned (verificação de fugas). Um código estranho não teria para onde enviar dados.

## Estrutura

| Ficheiro | O que é |
| --- | --- |
| `index.html` | Estrutura da página |
| `styles.css` | Aparência (base e estilo Clássico) |
| `skin.css` | Estilos Safira & Platina, Ónix & Ouro e Nórdico: ecrã de entrada (Joia, Lanterna, Constelação, Voz da Aurora), menu lateral no PC, barra de baixo no telemóvel |
| `js/skin-boot.js` | Aplica o estilo, o ecrã de entrada e o movimento escolhidos antes de a página se desenhar |
| `js/crypto.js` | Encriptação do cofre (AES-256-GCM, PBKDF2, formato do ficheiro) — testada à parte |
| `js/actions.js` | Botões e campos sem código dentro do HTML (`data-act`, `data-input`…) |
| `src/*.js` | A lógica da app, dividida por área (estado e idiomas, desbloqueio, 2FA, cofre, documentos, Drive, Aurora AI…). Para fazer algo ao **bloquear**, **desbloquear** ou **trocar de separador**, regista um gancho — `avHook('lock'\|'unlock'\|'tab', 'before'\|'after', fn)` — em vez de reembrulhar `lockApp`/`doUnlock`/`switchTab`; cada gancho corre protegido |
| `app.js` | **Gerado** a partir de `src/` com `npm run build` — é o que o browser carrega. Não editar à mão |
| `privacidade.html` | Política de privacidade (PT e EN), sem código; não vai no APK, que abre a do site |
| `LICENSE` | Aviso de direitos: o código é público para consulta, sem licença de reutilização |
| `sw.js` | Service worker: abre sem internet e guarda cada versão uma só vez |
| `img/` | Fotografias do ecrã de entrada (só o estilo Clássico as usa) |
| `vendor/jsqr.js` | Leitor de QR (só é descarregado quando se usa a câmara num browser sem leitor próprio) |
| `vendor/tesseract-5.1.1/` | OCR (ler validades e documentos em fotos), com os dicionários PT e EN — só descarregado quando se usa |
| `vendor/pdfjs-3.11.174/` | Leitura de PDFs anexados — só descarregado quando se usa |
| `vendor/fonts/` | Fontes Playfair Display, JetBrains Mono, Marcellus, Jost, Bodoni Moda, Inter, Fraunces e Manrope (licença OFL) — cada estilo só descarrega as suas |
| `tests/` | Testes automáticos (Playwright); `tests/android/smoke.mjs` e `autofill.mjs` correm no emulador Android do GitHub (o segundo com a app de teste `android/logintest`, que nunca é publicada) |
| `android/` | App Android (Capacitor): `MainActivity` (sem capturas, botão «voltar») e `AuroraNativePlugin` (impressão digital e PIN com chaves no chip do telemóvel, ficheiros, notificações, Google Drive, atualizações) |
| `src/30-app-android.js` | Liga a app web ao Android — só corre dentro do APK (`avIsApp()`) |
| `capacitor.config.json`, `scripts/build-android-web.mjs`, `scripts/android-icons.mjs` | Configuração do Capacitor, cópia da app web para o APK e ícones gerados a partir do SVG |

O `app.js` e o `app.min.js` gerados (`npm run build`) fazem parte do repositório; o GitHub Pages publica os ficheiros tal como estão.
Notas de trabalho: [ponto de situação](docs/ESTADO.md), [gostos](docs/GOSTOS.md), [mapa do código](docs/MAPA.md) e [lições](docs/LICOES.md).

## Correr no computador

```bash
npm install          # só é preciso para os testes
npm run serve        # http://localhost:4173/
```

## Testes

```bash
npx playwright install chromium   # 1.ª vez
npm test
npm run java                      # código Java da app Android, sem o Android SDK (tipos e testes)
```

Correm também no GitHub em cada *pull request* e em cada alteração ao `main` (separador **Actions**).
Cobrem a encriptação e a migração dos cofres antigos, PIN e biometria, os bugs já corrigidos, o funcionamento sem internet,
o aspeto em telemóvel/computador e tema claro/escuro, e o consumo do fundo animado.

## Publicar uma versão

`npm run versao 13.24` muda o número em todos os sítios e gera o `app.js`. Se algum ficasse esquecido, os telemóveis continuavam
com a versão antiga guardada:

1. `index.html` — `<meta name="app-version">`, o comentário de compatibilidade logo abaixo, todos os `?v=` e o `· v…` dos dois rodapés;
2. `src/01-estado-idiomas.js` — `const APP_VERSION`;
3. este `README.md` — o título da tabela do APK.

O teste `tests/version.spec.mjs` falha se algum ficar esquecido.

## App Android (APK)

A mesma app, dentro de um APK feito com o [Capacitor](https://capacitorjs.com). O GitHub compila-a, testa-a num emulador
(Android 14) e, quando a versão muda no `main`, publica `AuroraVault-<versão>.apk` nos **Releases**. A app instalada vê lá
as versões novas e atualiza com um toque (o Android confirma que a assinatura é a mesma).

- **Assinatura:** o segredo `ANDROID_KEYSTORE_PASSWORD` (Settings → Secrets and variables → Actions), com 20+ caracteres
  aleatórios guardados no próprio cofre. No primeiro build do `main` o GitHub cria `android/keystore/release.p12`
  (cifrada com esse segredo) e as impressões digitais em `android/keystore/FINGERPRINTS.txt`. Sem o segredo, o APK é
  compilado e testado mas não é publicado. **Não perder a palavra-passe:** sem ela não há atualizações.
- **Google Drive no Android:** precisa de uma credencial OAuth do tipo **Android** no mesmo projeto da Google Cloud da
  credencial web, com o pacote `pt.ciphervault.auroravault` e o SHA-1 de `FINGERPRINTS.txt`.
- **Compilar no computador:** `node scripts/build-android-web.mjs && npx cap sync android && cd android && ./gradlew assembleDebug`
  (precisa do Android SDK e do Java 21).

O que o APK faz a mais do que a versão web (v13.0–13.29):

| | Como funciona | Código |
|---|---|---|
| **Preenchimento automático** | Por baixo dos campos de entrada das outras apps e dos browsers (e na barra do teclado) aparecem logo as contas desse site/app, até três («Gmail · eu@…»): um toque → impressão digital → preenchido. «Aurora Vault» abre a lista toda, para procurar outra. Para isso ficam no telemóvel os nomes, utilizadores e sites (nunca as palavras-passe), selados com a chave do chip; desliga-se em Definições → Segurança. As contas completas vão para um índice cifrado (AES-256-GCM, com a chave cifrada por uma chave RSA do chip que só trabalha depois da impressão digital e é invalidada se registares outra). Num browser só sugere contas do domínio verdadeiro da página; outra conta pede confirmação. Em registos novos e ao redefinir sugere uma palavra-passe forte, igual nos dois campos (`FieldRules.pick` percebe «password» + «confirmar» mesmo quando o site não diz qual é a nova), e guarda-a na caixa de entrada cifrada antes de a preencher (ao redefinir, o Android não pergunta se se guarda, porque não escreveste nada à mão): quando o cofre abre, pergunta em que conta a pôr. Escrita à mão sem utilizador no ecrã, atualiza a conta que já existe desse site. Browsers sem ligação direta ao serviço são declarados no modo de compatibilidade do Android (o Samsung Internet, porém, só entrega pedidos a gestores aprovados pela Samsung, e o Aurora Vault ainda não está na lista); se o browser perder o preenchimento, a conta escolhida fica pronta 2 minutos nesse site; manter premido copia a palavra-passe (bancos com teclado próprio). O que sai do cofre para a área de transferência só se apaga se ainda for do Aurora Vault: em segundo plano o Android não deixa saber, por isso espera que a app volte (`Clip`). Contas novas: «Guardar» no Android põe-nas numa caixa de entrada cifrada com a chave pública do cofre (a privada está dentro do cofre) e entram sozinhas quando o cofre abre. | `AuroraAutofillService`, `AutofillPickerActivity`, `AutofillGenActivity`, `AutofillVault`, `Envelope`, `Domains`, `FieldRules`, `Accounts`, `AutofillGen`, `Clip`, `Inbox`, `InboxCrypto` |
| **Onde vive o cofre** | Dentro da app, encriptado, e no Google Drive se o ligares — nunca num ficheiro `.vault` à parte (o motor de browser recente permite-o, mas a autorização perde-se quando a app fecha: `FSA_OK` é falso no APK). Cada gravação fica «por enviar» até o Drive confirmar, mesmo que a app feche a meio. | `localVaultSave`, `localVaultSent`, `driveUploadNow` |
| **Avisos com a app fechada** | Ao abrir o cofre, a app calcula os avisos (30, 7, 2 e 0 dias antes, às 9h) e entrega-os ao Android, selados com a chave do chip; um alarme acorda a app à hora certa, também depois de reiniciar. | `Reminders`, `ReminderReceiver` |
| **Atalhos no ícone** | Tocar e manter: gerar password, códigos 2FA, adicionar, procurar. | `res/xml/shortcuts.xml`, `Launch` |
| **Partilhar → Aurora Vault** | Fotos e PDF vão para Documentos; texto vira uma nota (depois de desbloquear). | `ShareIn`, `avShareApply` |
| **Botão «Bloquear»** | Nas definições rápidas (barra de cima): bloqueia o cofre num toque. | `LockTileService` |
| **Aurora com IA do telemóvel** | Definições → Sobre (desligada de início). Teste: pergunta ao Android se o Gemini Nano (a IA que corre dentro do telemóvel, sem internet) está disponível e faz-lhe uma pergunta fixa; o download do modelo (feito pelo Android/AICore) mostra o progresso em MB e avisa no fim. Ligada: o modelo lê primeiro cada pedido e escolhe uma de 18 ações (ver, abrir, procurar, conversa — nenhuma apaga, muda ou exporta); a Aurora confere-a com o que percebeu da frase e executa-a com os dados do cofre (na conversa simples, «olá, tudo bem?», responde a IA em texto simples). Frases com segredos (password, email, número longo), pedidos que mudam dados e respostas a perguntas da Aurora nunca vão para o modelo. Para o modelo só vai a frase escrita; a resposta só é aceite se a ação for da lista e o nome estiver escrito na frase. As estatísticas de uso que a biblioteca da Google enviaria estão desligadas no APK (o build falha se voltarem). | `NanoProbe` (Kotlin, ML Kit GenAI), `src/31-aurora-ia-telemovel.js` |

Os testes do código Java correm na JVM (`android/app/src/test`, `./gradlew testDebugUnitTest`); o resto é testado no emulador
(`tests/android/smoke.mjs`) e com a ponte simulada (`tests/app-android.spec.mjs`).

## Código novo: sem `onclick` no HTML

A política de segurança **não aceita código dentro do HTML** (`script-src` sem `'unsafe-inline'`): um `onclick="…"` ou `<script>` metido no HTML é bloqueado pelo browser — é isto que trava ataques por injeção. Botões e campos usam atributos:

```html
<button data-act="lockEnter">Entrar</button>              <!-- clique → lockEnter() -->
<button data-act="setLang" data-arg="en">EN</button>      <!-- clique → setLang('en') -->
<input data-input="onPinInput" data-enter="lockEnter">     <!-- ao escrever / tecla Enter -->
```

A função tem de estar na lista `AV_ACTS` em `js/actions.js`. Os valores vão sempre escapados com `esc()` nos atributos — nunca dentro de código.
Já está assim **a app inteira** (`index.html` e todo o HTML gerado pelo `app.js`), com testes que o garantem. Números vão em `data-args='[1]'` (o `data-arg` é sempre texto).
Comandos com mais de uma instrução passam a ser uma função com nome (ex.: `readEdit(id)` em vez de `closeReadMode();editEntry(id)`).
