# Mapa do código

Quase tudo é global; procurar pelo nome da função com `rg`. Testes: `npx playwright test <parte do nome>`.

## `src/` (juntos por esta ordem em `app.js`)
| Ficheiro | O que tem |
|---|---|
| `00-icones` | ícones de linha em vez de emojis: `avIco`, `data-ic` no HTML |
| `01-estado-idiomas` | estado global (`vault`, `notes`, `masterKey`, `payloadExtras`…), `APP_VERSION`, traduções, ganchos (`avHook`, `avHooked`), ponte `avNative` |
| `02-desbloqueio-pin-biometria` | IndexedDB, ficheiros `.vault` no PC (`FSA_OK`), PIN e biometria, `applyUnlockMode` |
| `03-cofre-2fa` | chave própria do 2FA e código de recuperação |
| `04-entrada-sessao` | abrir/criar cofre, `doUnlock`, `lockApp`, bloqueio automático, `avExportLocal` |
| `05-aspeto-definicoes` | temas e cores, textos das Definições, exportar CSV |
| `06-abas-idioma` | separadores (`switchTab`), `renderAll`, idioma |
| `07-painel-cofre-calendario` | Início, lista do Cofre e vistas, `markUnsaved`, `esc`, calendário, avisos |
| `08-entradas-notas-cartoes` | janela da entrada, anexos, gerador, notas, cartões, perguntar antes de descartar (`formHold`), mudar a palavra-passe mestra |
| `09-gravar-bens-drive` | **gravar** (`saveFile`, `localVaultSave`), bens, **Google Drive** (envio, junção em 3 vias, histórico) |
| `10-documentos-carteira-subscricoes` | importar CSV, PDF, documentos, cartões de loja, subscrições, dados pessoais |
| `11-totp-fundos-marcas` | códigos 2FA, fundos animados, ícones de marcas, cópias locais, fugas (`checkBreaches`), modo privado |
| `12-partilha-lixo-pastas-heranca` | partilha por QR, reciclagem, pastas, herança, Wi-Fi, `toast`, `avAsk` |
| `13-boas-vindas-ecra-entrada-pwa` | boas-vindas, ecrã de entrada (`lock*`), instalar a PWA |
| `14-aurora-ai` | Aurora: motor de regras PT/EN e janela |
| `15j-esperas` | `waitBtn` (rodinha), `waitBar` (barra com progresso verdadeiro), `waitSkel` (linhas de uma lista a chegar) |
| `15k-ver-pdf` | ver PDFs dentro da app no telemóvel (pdf.js, zoom); no PC é o leitor do browser |
| `15h-testar-copia` | «Testar a minha cópia»: abre um `.vault` só para confirmar e contar |
| `15i-fugas-mensais` | consulta das fugas (`leakScan`), verificação mensal; o resultado vive no cofre (`leakChk`) |
| `15a`–`15g` | adicionar e gravação automática · partilhar, códigos de barras, OCR · lista em lotes · visita guiada · cofre na app e cópias · Wi-Fi, aspeto, alcunhas · cartões bancários |
| `16a`–`16g` | segundo plano, `lockSafe`, «voltar» · esconder e deslizar separadores · fila do Drive · nova versão · ligar o Drive · leitor de QR · carteira e avisos |
| `17`–`22`, `29` | Aurora: documentos, conversa, avisos, frases, memória, gastos/desfazer, registar com campos |
| `23-aspeto-acoes` | ações dos cartões, categorias |
| `24-seguranca-extra` | tentativas falhadas, limpar a página ao bloquear, campos fora do corretor |
| `25-pen` | cópia para uma pen USB |
| `26-estilos`, `27-fluidez`, `28-interior` | estilos, desenhar só o separador à vista, Cofre em lista, folha da conta e folha do documento |
| `30-app-android` | tudo o que só existe no APK (`avIsApp()`): preenchimento, caixa de entrada, avisos, atualizações |
| `31-aurora-ia-telemovel` | Gemini Nano: só escolhe uma ação de uma lista, nunca vê segredos |
| `32`–`34` | acessibilidade das janelas · Início (quadrados e favoritas) · selecionar várias contas |
| `37-manter-premido` | botões `data-hold`: só agem depois de premidos (apagar uma conta) |
| `38-efeitos` | resposta ao toque: marca das abas (`fxPill`), botão magnético, número do gerador, botão que vira barra (`fxBar`), pesquisa que sai da lupa (`fxFind`); interruptores (`.sw`, `.av-tg`), menus e estrela são CSS no fim do `styles.css` |
| `36-cofre-barra` | barra do Cofre no telemóvel e as folhas dela (`cvOpen`, `cvDo`), também dos documentos |
| `39-definicoes` | lista das Definições e as páginas (`SET_PG`: secções `data-sec` do `index.html`), textos fixos (`SET_TX`) |
| `40-linhas` | linhas (`lnRow`) e folhas (`lnSheet`) de garantias, arquivo, reciclagem, 2FA, subscrições, Wi-Fi e dados; listas de escolha com o dedo (`pkOpen`); datas por extenso; ✕ nas janelas |
| `35-movimento` | efeitos com ida e volta: `avOk` («✓» no botão), `avShift` (linhas que deslizam ao apagar/juntar), `avEmpty`; janelas no fim do `styles.css` |

`js/crypto.js` cifra do cofre · `js/actions.js` botões (`AV_ACTS`) · `js/skin-boot.js` estilo antes do 1.º desenho ·
`styles.css` base · `skin.css` estilos novos · `utilities.css` classes pequenas · `sw.js` offline.

## Gravar: o caminho de uma alteração
`markUnsaved()` → gravação automática (2,5 s) → `saveFile()` → cópia local cifrada (`localVaultSave`, fica «por enviar») →
`driveSafeUpload()` (fila, um de cada vez) → se o Drive mudou, `driveMergeRemote()` → confirmado: `localVaultSent()`.

## Android — `android/app/src/main/java/pt/ciphervault/auroravault/`
| Classes | O que fazem |
|---|---|
| `MainActivity`, `AuroraNativePlugin`, `Launch` | ecrã, ponte com o JavaScript (`avNative('método', {…})`), o que fazer ao abrir |
| `AuroraAutofillService`, `AutofillForm`, `FieldRules`, `Domains`, `BrowserCheck`, `Accounts`, `AutofillUi` | perceber os campos e o site, sugerir contas |
| `AutofillPickerActivity`, `AutofillVault`, `Envelope`, `AutofillRecent` | impressão digital, lista completa, índice cifrado |
| `AutofillGen`, `AutofillGenActivity`, `Passwords` | palavra-passe forte |
| `Inbox`, `InboxCrypto`, `Seal` | caixa de entrada cifrada, dados selados com a chave do chip |
| `Clip` · `Reminders`, `ReminderReceiver` · `ShareIn` · `LockTileService` · `NanoProbe.kt` | copiar · avisos · partilhas · botão «Bloquear» · IA |

`android/logintest` é a app de teste do preenchimento (nunca é publicada).

## Testes (`tests/`)
- **Android simulado no browser:** `app-android` (o maior; ponte falsa). **Emulador:** `android/smoke.mjs`, `android/autofill.mjs`.
- **Gravar/Drive:** `gravar-drive`, `drive-abrir`, `data-safety`, `copias-aviso`. **Entrar:** `lock-ui`, `pin*`, `biometric`, `autenticacao`, `cofre-2fa-chave`.
- **Segurança:** `security`, `seguranca-*`, `injecao-html`, `partilha-segura`, `crypto*`. **Aurora:** `aurora-*`, `docs-ai`.
- **Aspeto:** `estilos`, `interior`, `layout`, `design-*`, `contraste`, `a11y`, `cofre-barra`, `navegacao-mais`, `qualidade-2020` (limites de `!important`, tamanhos).

## Scripts
`build.mjs` · `versao.mjs` · `capturas.mjs` · `java-local.mjs` (com `java-local/stubs`: esqueletos das classes androidx) · `build-android-web.mjs` · `android-icons.mjs`
