// Teste no emulador Android (workflow android.yml): instala o APK de depuração e confirma, dentro do WebView verdadeiro,
// que a ponte nativa, as chaves do Keystore, as Transferências, o «voltar» e as margens do ecrã funcionam.
// Tira capturas de alguns ecrãs para o relatório. Uso: node tests/android/smoke.mjs (com o emulador ligado e o APK instalado)
import { _android as android } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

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
const dumpLog = async why => {
  const log = String(await device.shell('logcat -d -t 1500').catch(e => 'sem logcat: ' + e.message));
  writeFileSync(`${OUT}/logcat.txt`, log);
  console.error('\n── ' + why + ' — excerto do logcat ──\n' + log.split('\n').filter(l => /AndroidRuntime|FATAL|Capacitor|chromium|AuroraNative|pt\.ciphervault|WebView|System\.err/i.test(l)).slice(-80).join('\n'));
};
process.on('uncaughtException', async e => { console.error(e); await dumpLog('erro'); process.exit(1); });
process.on('unhandledRejection', async e => { console.error(e); await dumpLog('erro'); process.exit(1); });
await device.shell(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`).catch(() => {});
await device.shell('logcat -c').catch(() => {});
await device.shell(`am force-stop ${PKG}`);
console.log(String(await device.shell(`am start -W -n ${PKG}/.MainActivity`)).trim());
await sleep(4000);
console.log('processo:', String(await device.shell(`pidof ${PKG}`)).trim() || '(não está a correr)');
console.log('sockets de depuração:', String(await device.shell('cat /proc/net/unix')).split('\n').filter(l => /devtools_remote/.test(l)).map(l => l.trim().split(/\s+/).pop()).join(' ') || '(nenhum)');
const webview = await device.webView({ pkg: PKG }, { timeout: 90_000 });
page = await webview.page();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.waitForFunction(() => typeof submitOpenVault === 'function', null, { timeout: 60_000 });
// sem recarregar a página: o emulador do GitHub desenha por software e ia abaixo quando o céu animado (WebGL) recomeçava.
// Fecham-se as boas-vindas e desligam-se as animações pela própria app (num telemóvel real nada disto é preciso).
await page.evaluate(() => {
  try { localStorage.setItem('av_tour_offered', '1'); localStorage.setItem('av_onb_hide', '1'); } catch (e) {}
  try { skipWelcome(); } catch (e) {}
  try { setMotion('desligado'); } catch (e) {}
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
await page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); applyThemePreset('papel'); });
await sleep(600);
await shot('05-tema-claro');

check('sem erros de JavaScript', errors.length === 0, errors);
if (fails.length) { console.error('\nFalharam: ' + fails.join(' · ')); await dumpLog('falhas'); await device.close(); process.exit(1); }
await device.close();
console.log('\nTudo certo no emulador.');
