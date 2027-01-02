// Teste no emulador Android (workflow android.yml): instala o APK de depuração e confirma, dentro do WebView verdadeiro,
// que a ponte nativa, as chaves do Keystore, as Transferências, o «voltar» e as margens do ecrã funcionam — e (v13.0)
// o serviço de preenchimento automático, os avisos com a app fechada, os atalhos, as partilhas e o botão rápido.
// Tira capturas de alguns ecrãs para o relatório. Uso: node tests/android/smoke.mjs (com o emulador ligado e o APK instalado)
import { _android as android } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { freemem, totalmem, loadavg } from 'node:os';

const PKG = 'pt.ciphervault.auroravault';
const OUT = 'android-shots';
const VERSION = readFileSync(new URL('../../src/01-estado-idiomas.js', import.meta.url), 'utf8').match(/const APP_VERSION='([\d.]+)'/)[1];
mkdirSync(OUT, { recursive: true });

const fails = [];
const check = (name, ok, detail) => { console.log((ok ? '✔ ' : '✘ ') + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')); if (!ok) fails.push(name); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let page;
const shot = async name => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const jpg = await page.screenshot({ type: 'jpeg', quality: 55, scale: 'css' });
  console.log(`AVSHOT ${name} ${jpg.toString('base64')}`);
};

const [device] = await android.devices();
if (!device) throw new Error('Sem emulador');
// se algo falhar, o registo do Android diz porquê (fica nas capturas do workflow)
// registo do Android em contínuo: se o próprio emulador for abaixo, fica o que aconteceu até ao fim
let live = '', sock = null;
try {
  sock = await device.open('shell:logcat -v time');
  sock.on('data', d => { live += d.toString(); if (live.length > 4_000_000) live = live.slice(-2_000_000); });
} catch (e) { console.log('sem logcat contínuo:', e.message); }
const hostMem = () => `memória livre do computador: ${Math.round(freemem() / 1048576)} / ${Math.round(totalmem() / 1048576)} MB · carga ${loadavg().map(x => x.toFixed(1)).join(' ')}`;
const dumpLog = async why => {
  const log = String(await device.shell('logcat -d -t 1500').catch(() => '')) || live;
  writeFileSync(`${OUT}/logcat.txt`, log || live);
  const lines = (log || live).split('\n');
  console.error('\n── ' + why + ' — ' + hostMem() + ' ──');
  console.error('── excerto do logcat (app, WebView, erros) ──\n' + lines.filter(l => /AndroidRuntime|FATAL|Capacitor|chromium|AuroraNative|pt\.ciphervault|WebView|System\.err|lowmemorykiller|lmkd|ActivityManager: (Kill|Process)|ANR/i.test(l)).slice(-120).join('\n'));
  console.error('── últimas linhas do logcat ──\n' + lines.slice(-60).join('\n'));
  // diagnóstico das páginas que fecham a meio («Target page… closed»): o que aconteceu aos processos da app e ao
  // renderizador do WebView, a partir do logcat contínuo (o excerto acima é filtrado e curto)
  const ev = live.split('\n').filter(l => /sandboxed_process|Render process|RenderProcess|renderer|has died|binderDied|Killing \d+|lowmemorykiller|lmkd|ANR in|Force finishing|am_kill|Start proc .*auroravault|Displayed pt\.ciphervault|Relaunch|onDestroy|WebViewChromium|AwBrowserTerminator|Crashpad|SIGSEGV|SIGABRT|Fatal signal/i.test(l) && !/AppsFilter/.test(l));
  console.error('── processos e renderizador (logcat contínuo) ──\n' + ev.slice(-80).join('\n'));
  try { console.error('── processos da app agora ──\n' + String(await device.shell('ps -A -o PID,RSS,NAME')).split('\n').filter(l => /auroravault|webview|sandboxed/i.test(l)).join('\n')); } catch (e) {}
  try { console.error('── memória do emulador ──\n' + String(await device.shell('cat /proc/meminfo')).split('\n').slice(0, 4).join('\n')); } catch (e) {}
};
process.on('uncaughtException', async e => { console.error(e); await dumpLog('erro'); process.exit(1); });
process.on('unhandledRejection', async e => { console.error(e); await dumpLog('erro'); process.exit(1); });
// Sem rede no emulador durante o teste: a app não precisa dela (a verificação de atualizações aceita «rede»), e assim o
// Android não descarrega a meio atualizações do WebView e dos serviços da Google. Trocar esses pacotes fecha as páginas
// WebView abertas («Target page… has been closed»), o que derrubava o teste em pontos ao acaso.
// (sem modo de avião: desligar o rádio muda a operadora (mcc/mnc), o que antes recriava a atividade a meio do teste)
for (const c of ['svc wifi disable', 'svc data disable']) await device.shell(c).catch(() => {});
// Logo depois de arrancar, o Android do emulador ainda está a atualizar os serviços da Google; abrir a app (WebView a
// desenhar por software) nesse pico chegava a congelar o emulador até ele ir abaixo. Espera-se que acalme.
{
  const t = Date.now();
  await Promise.race([device.shell('am wait-for-broadcast-idle').catch(() => {}), sleep(90_000)]);
  await sleep(10_000);
  console.log(`sistema calmo ao fim de ${((Date.now() - t) / 1000).toFixed(0)} s · ${hostMem()}`);
}
await device.shell(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`).catch(() => {});
await device.shell('logcat -c').catch(() => {});
await device.shell(`am force-stop ${PKG}`);
console.log(String(await device.shell(`am start -W -n ${PKG}/.MainActivity`)).trim());
await sleep(4000);
console.log('processo:', String(await device.shell(`pidof ${PKG}`)).trim() || '(não está a correr)');
console.log(hostMem());
const memT = setInterval(() => console.log('  ' + hostMem()), 5000);
console.log('sockets de depuração:', String(await device.shell('cat /proc/net/unix')).split('\n').filter(l => /devtools_remote/.test(l)).map(l => l.trim().split(/\s+/).pop()).join(' ') || '(nenhum)');
const webview = await device.webView({ pkg: PKG }, { timeout: 90_000 });
page = await webview.page();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const t0 = Date.now();
await page.waitForFunction(() => typeof submitOpenVault === 'function', null, { timeout: 60_000 });
clearInterval(memT);
console.log(`página pronta em ${((Date.now() - t0) / 1000).toFixed(1)} s · ${hostMem()}`);
// sem recarregar a página: o emulador do GitHub desenha por software e ia abaixo quando o céu animado (WebGL) recomeçava.
// Fecham-se as boas-vindas e desligam-se as animações pela própria app (num telemóvel real nada disto é preciso).
await page.evaluate(() => {
  try { localStorage.setItem('av_tour_offered', '1'); localStorage.setItem('av_onb_hide', '1'); localStorage.setItem('av_notif_ask', JSON.stringify({ n: 3, at: Date.now() })); } catch (e) {}
  try { skipWelcome(); } catch (e) {}
  try { document.documentElement.dataset.motion = 'desligado'; } catch (e) {}
});
await sleep(1500);

const base = await page.evaluate(async () => ({
  native: !!(window.Capacitor && Capacitor.isNativePlatform()), app: avIsApp(), cls: document.documentElement.classList.contains('av-app'),
  sw: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
  info: await avNative('info'), version: APP_VERSION,
  screenH: screen.height, innerH: innerHeight,
  top: (() => { const d = document.createElement('div'); d.style.height = 'var(--sa-top)'; document.body.appendChild(d); const h = d.getBoundingClientRect().height; d.remove(); return h; })(),
}));
check('ponte nativa ativa (CSP não bloqueou o Capacitor)', base.native && base.app && base.cls, base);
check('versão do APK = versão da app', base.info.versionName === VERSION && base.version === VERSION, base.info);
check('sem service worker no APK', base.sw === 0);
// a barra de estado não pode tapar a app: ou a página tem margem (--sa-top), ou o WebView fica fora das barras do
// sistema (então a área da página é mais baixa do que o ecrã)
check('barra de estado não tapa a app', base.top > 0 || base.screenH - base.innerH >= 20, { margemCss: base.top, ecra: base.screenH, pagina: base.innerH });
await shot('01-entrada');

const r = await page.evaluate(async () => {
  const out = {};
  startNewVault(); document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'emulador-pass-1';
  await submitNewVault();
  out.open = !!masterKey;
  const s = await avNative('ksSeal', { data: 'olá chip' });
  out.seal = (await avNative('ksOpen', { sealed: s.sealed })).data;
  out.pinSaved = await savePinUnlock('482913');
  const rec = await idbGet('qu_pin');
  out.pinSealed = !!rec.ks && !rec.wrapped;
  out.pinWrong = (await tryPin('000000')).left;
  out.pinRight = (await tryPin('482913')).pw;
  out.bio = await avNative('bioAvailable');
  const dl = await avNative('saveDownload', { name: 'teste-aurora.txt', mime: 'text/plain', data: btoa('ok') });
  out.download = dl.folder;
  await avNative('copy', { text: 'S3gredo' }); await avNative('copy', { text: '' }); out.copy = true;
  out.notif = (await avNative('notifyState')).permission;
  try { const u = await avNative('checkUpdate'); out.update = typeof u.available; } catch (e) { out.update = 'rede: ' + e.code; }
  return out;
});
check('cofre criado e aberto', r.open);
check('Keystore: selar e abrir', r.seal === 'olá chip');
check('PIN selado no chip, errado conta, certo abre', r.pinSaved && r.pinSealed && r.pinWrong === 4 && r.pinRight === 'emulador-pass-1', r);
check('biometria responde (o emulador não tem impressão digital registada)', typeof r.bio.available === 'boolean', r.bio);
check('Transferências/Aurora Vault', /Aurora Vault$/.test(r.download || ''), r.download);
check('área de transferência', r.copy);
check('notificações', r.notif === 'granted', r.notif);
check('verificação de atualizações responde', r.update === 'boolean' || /^rede/.test(r.update), r.update);
await sleep(800);
await shot('02-inicio');

// botão «voltar» do Android: fecha a janela aberta em vez de sair da app
await page.evaluate(() => { switchTab('vault'); openModal(); });
await sleep(600);
await shot('03-nova-entrada');
await device.shell('input keyevent 4');
await sleep(800);
const back = await page.evaluate(() => ({ modal: !!document.querySelector('.modal-overlay.open'), tab: avCurTab }));
check('«voltar» fecha a janela', !back.modal, back);
await device.shell('input keyevent 4');
await sleep(800);
check('«voltar» volta ao início', (await page.evaluate(() => avCurTab)) === 'dashboard');

await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); });
await sleep(600);
const sec = await page.evaluate(() => { const b = document.getElementById('s-secure-on'); return !!b && b.offsetParent !== null && b.classList.contains('on'); });
check('opção «Bloquear capturas» visível e ligada', sec);
await shot('04-seguranca');
await page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); setSkinMode('light'); });
await sleep(600);
await shot('05-tema-claro');

// ── v13.0 ──
const closeAll = () => page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); });
await closeAll();
await page.evaluate(() => { try { setSkinMode('dark'); } catch (e) {} });
// alarmes marcados desta app: entradas «RTC_WAKEUP #0: Alarm{… pt.ciphervault.auroravault}» (o resto do «dumpsys alarm»
// guarda o histórico, também o dos alarmes já cancelados, noutro formato)
const pendingAlarms = async () => String(await device.shell('dumpsys alarm')).split('\n').filter(l => /#\d+: Alarm\{[^}]*\bpt\.ciphervault\.auroravault\}/.test(l)).map(l => l.trim());
const pkgDump = String(await device.shell(`dumpsys package ${PKG}`));
check('serviço de preenchimento automático registado', /AuroraAutofillService/.test(pkgDump) && /BIND_AUTOFILL_SERVICE/.test(pkgDump));
check('botão das definições rápidas e avisos registados', /LockTileService/.test(pkgDump) && /ReminderReceiver/.test(pkgDump));
// o Android aceita o Aurora Vault como serviço de preenchimento (o XML do serviço é válido)
await device.shell(`settings put secure autofill_service ${PKG}/.AuroraAutofillService`);
await sleep(800);
const af = await page.evaluate(async () => {
  const st = await avNative('afStatus');
  let en; try { await avNative('afEnable'); en = 'ok'; } catch (e) { en = e.code; }
  return { st, en };
});
check('preenchimento automático escolhido no Android', af.st.supported === true && af.st.selected === true, af.st);
check('sem impressão digital no telemóvel o preenchimento não liga', af.st.bio === false && af.en === 'nobio', af);
await device.shell('settings delete secure autofill_service').catch(() => {});

// avisos: um já devido aparece como notificação; o seguinte fica com alarme marcado
await page.evaluate(() => avNative('remindSet', { items: [
  { k: 'teste-emulador', at: Date.now() - 60_000, t: 'Aurora Vault — Validade de documento', b: 'Passaporte · hoje' },
  { k: 'teste-futuro', at: Date.now() + 3 * 3600_000, t: 'Aurora Vault — Renovação', b: 'Netflix · amanhã' },
] }));
await sleep(1500);
const nd = String(await device.shell('dumpsys notification --noredact'));
check('aviso aparece como notificação do Android', /pt\.ciphervault\.auroravault\|2\|teste-emulador/.test(nd));
const marked = await pendingAlarms();
check('próximo aviso com alarme marcado', marked.length > 0,
  marked.length ? marked : String(await device.shell('dumpsys alarm')).split('\n').filter(l => /ciphervault/.test(l)).map(l => l.trim()).slice(0, 12));
await device.shell('cmd statusbar expand-notifications').catch(() => {});
await sleep(1200);
await device.screenshot({ path: `${OUT}/06-aviso.png` }).catch(() => {});
await device.shell('cmd statusbar collapse').catch(() => {});
await page.evaluate(() => avNative('remindSet', { items: [] }));
await sleep(600);
const left = await pendingAlarms();
check('desligar os avisos tira o alarme', left.length === 0, left);

// atalho do ícone «Gerar password» com a app aberta
await device.shell(`am start -n ${PKG}/.MainActivity -a pt.ciphervault.auroravault.GO --es go gen`);
await sleep(2500);
const gen = await page.evaluate(() => ({ open: document.getElementById('pwgen-overlay').classList.contains('open'), btn: document.getElementById('pwgen-use-btn').textContent }));
check('atalho «Gerar password» abre o gerador', gen.open && /Copiar/.test(gen.btn), gen);
await shot('07-atalho-gerar');
await page.evaluate(() => closePwGen());

// «Partilhar → Aurora Vault» com texto vindo de outra app: a app mostra o que chegou e só guarda depois de «OK» (v13.9)
await page.evaluate(() => { window.__ask = ''; window.__conf0 = window.avConfirm; window.avConfirm = m => { window.__ask = m; return Promise.resolve(true); }; });
await device.shell(`am start -n ${PKG}/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT Partilhado-do-emulador`);
await sleep(3500);
const shared = await page.evaluate(() => { window.avConfirm = window.__conf0; return { note: notes.some(n => n.body === 'Partilhado-do-emulador'), asked: /Partilhado-do-emulador/.test(window.__ask) }; });
check('texto partilhado vira nota (depois de confirmar)', shared.note && shared.asked, shared);
await closeAll();

// «Carregar cofre»: abre a janela de ficheiros do Android sem fechar a app (com accept=".vault" o Capacitor rebentava, v13.23)
const pidOf = async () => String(await device.shell(`pidof ${PKG}`)).trim();
const pid0 = await pidOf();
await device.shell('input tap 60 50');   // o browser só abre a janela a seguir a um toque (no logótipo: vai para o Início)
await page.evaluate(() => document.getElementById('file-input').click());
await sleep(3000);
const top = String(await device.shell('dumpsys activity activities')).split('\n').filter(l => /ResumedActivity/.test(l)).join(' ');
const pid1 = await pidOf();
await device.screenshot({ path: `${OUT}/08-carregar-cofre.png` }).catch(() => {});
await device.shell('input keyevent 4'); await sleep(1500);
check('«Carregar cofre» abre a janela de ficheiros e a app continua aberta', !!pid0 && pid0 === pid1 && /documentsui|intentresolver|ResolverActivity|ChooserActivity/i.test(top), { pid0, pid1, top: top.slice(0, 200) });
check('na app o cofre não vive num ficheiro .vault', await page.evaluate(() => FSA_OK === false && vaultFileHandle === null));
await closeAll();

// definições: preenchimento automático e botão rápido
await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); document.getElementById('s-af-row')?.scrollIntoView({ block: 'center' }); });
await sleep(800);
check('opção do preenchimento automático visível', await page.evaluate(() => { const r = document.getElementById('s-af-row'); return !!r && r.offsetParent !== null; }));
await shot('08-preenchimento');
await closeAll();

// IA do telemóvel: o emulador não tem Gemini Nano — o teste tem de responder com um estado, sem rebentar a app
await page.evaluate(() => { openSettings(); switchSettingsTab('sobre'); document.getElementById('s-ai-sec')?.scrollIntoView({ block: 'center' }); avAiTest(); });
let aiOut = '';
for (let i = 0; i < 40; i++) {
  await sleep(1000);
  aiOut = await page.evaluate(() => (AV_AI.testing ? '' : document.getElementById('s-ai-out')?.textContent || ''));
  if (aiOut) break;
}
const aiLast = await page.evaluate(() => AV_AI.last);
console.log('IA do telemóvel no emulador: ' + JSON.stringify(aiLast));
check('teste da IA do telemóvel responde', !!aiOut && !!aiLast && typeof aiLast.status === 'string', aiLast);
// Aurora com IA: sem modelo, a tradução devolve um erro (e a Aurora responde como sempre); o progresso responde sempre
const tr = await page.evaluate(async () => ({ t: await avNative('aiTranslate', { text: 'qual é a net cá de casa' }), c: await avNative('aiChat', { text: 'olá, tudo bem?' }), d: await avNative('aiDlState') }));
console.log('Tradução no emulador: ' + JSON.stringify(tr));
check('tradução e conversa da IA respondem sem rebentar a app', !!tr.t && (typeof tr.t.err === 'string' || typeof tr.t.answer === 'string') && !!tr.c && (typeof tr.c.err === 'string' || typeof tr.c.answer === 'string') && tr.d && tr.d.active === false, tr);
await shot('09-ia-telemovel');
await closeAll();

// botão «Aurora Vault» nas definições rápidas: bloqueia o cofre aberto
await device.shell(`cmd statusbar add-tile ${PKG}/.LockTileService`).catch(() => {});
await sleep(1000);
await device.shell(`cmd statusbar click-tile ${PKG}/.LockTileService`).catch(() => {});
await sleep(2500);
await device.shell('cmd statusbar collapse').catch(() => {});
check('botão rápido bloqueia o cofre', await page.evaluate(() => !masterKey));

check('sem erros de JavaScript', errors.length === 0, errors);
// o registo em contínuo fica aberto até se fechar: sem isto o teste nunca terminava
const stopLive = async () => { try { if (sock) await sock.close(); } catch (e) {} };
if (fails.length) { console.error('\nFalharam: ' + fails.join(' · ')); await dumpLog('falhas'); await stopLive(); await device.close(); process.exit(1); }
await stopLive();
await device.close();
console.log('\nTudo certo no emulador.');
process.exit(0);
