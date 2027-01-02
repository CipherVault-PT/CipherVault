// Teste do preenchimento automático e da área de transferência no emulador, de ponta a ponta, com outra app de verdade
// (android/logintest, «Loja de Teste») e uma impressão digital simulada — o mesmo que se faz num telemóvel:
//   copiar e colar entre apps · tocar num campo → a conta aparece → impressão digital → preenchido ·
//   redefinir com a palavra-passe forte → a mesma nos dois campos → o cofre pergunta e a conta fica atualizada ·
//   redefinir escrevendo à mão → o Android pergunta «Guardar no Aurora Vault?» e entra sozinha no cofre.
// Uso: node tests/android/autofill.mjs (emulador ligado, AuroraVault-debug.apk e LojaDeTeste.apk instalados)
import { _android as android } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const PKG = 'pt.ciphervault.auroravault', SHOP = 'pt.ciphervault.logintest', OUT = 'android-shots';
mkdirSync(OUT, { recursive: true });
const fails = [];
const check = (name, ok, detail) => { console.log((ok ? '✔ ' : '✘ ') + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')); if (!ok) fails.push(name); return ok; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [device] = await android.devices();
if (!device) throw new Error('Sem emulador');
const sh = async c => String(await device.shell(c));
const finger = () => execFileSync('adb', ['-s', device.serial(), 'emu', 'finger', 'touch', '1'], { stdio: 'pipe' });
// ficheiro (artefacto) e também no registo, como no smoke.mjs
const shot = n => device.screenshot({ path: `${OUT}/${n}.png` }).then(b => console.log(`AVSHOT ${n} ${b.toString('base64')}`)).catch(() => {});

// ── o que está no ecrã (todas as janelas: a lista de sugestões é uma janela do Android por cima da app) ──
async function ui() {
  for (let i = 0; i < 4; i++) {
    const x = await sh('rm -f /sdcard/ui.xml; uiautomator dump --windows /sdcard/ui.xml >/dev/null 2>&1 || uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml 2>/dev/null');
    if (/<node /.test(x)) {
      const un = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
      return [...x.matchAll(/<node ([^>]*?)\/?>/g)].map(m => {
        const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(k => [k[1], un(k[2])]));
        const b = (a.bounds || '').match(/-?\d+/g)?.map(Number) || [0, 0, 0, 0];
        return { text: a.text || a['content-desc'] || '', id: (a['resource-id'] || '').split('/').pop(), pkg: a.package, cls: a.class || '', pw: a.password === 'true', x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1, h: b[3] - b[1] };
      });
    }
    await sleep(500);
  }
  return [];
}
const tap = async n => { await sh(`input tap ${n.x} ${n.y}`); };
async function waitUi(f, ms = 9000) {
  const t = Date.now(); let last = [];
  while (Date.now() - t < ms) { last = await ui(); const n = last.find(f); if (n) return n; await sleep(250); }
  console.log('  no ecrã: ' + last.map(n => n.text || n.id).filter(Boolean).slice(0, 40).join(' | '));
  return null;
}
const byId = id => n => n.pkg === SHOP && n.id === id;
const openShop = async (act = '.MainActivity', fresh = false) => { await sh(`am start ${fresh ? '-S ' : ''}-W -n ${SHOP}/${act}`); await sleep(500); };
const openVault = async () => { await sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(1200); };
const echo = async () => { const n = (await ui()).find(byId('echo')); return n ? n.text : ''; };
// a conta da loja no cofre, quando (e se) ficar com esta palavra-passe
const vaultHas = pw => page.waitForFunction(p => { const v = vault.find(x => x.id === 'loja'); return v && v.pw === p ? { n: vault.length, h: v.pwHistory, user: v.user, ask: !!document.querySelector('#av-ask.open') } : null; }, pw, { timeout: 15_000 })
  .then(h => h.jsonValue()).catch(async () => { console.log('  no cofre: ' + JSON.stringify(await page.evaluate(() => vault.map(v => [v.name, v.user, v.pw.length])))); return null; });
async function waitEcho(f, ms = 9000) { const t = Date.now(); let e = ''; while (Date.now() - t < ms) { e = await echo(); if (f(e)) break; await sleep(200); } return e; }

// ── cofre novo ──
await sh(`am force-stop ${PKG}`); await sh(`pm clear ${PKG}`);
await sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
await sh('svc power stayon true'); await sh('logcat -c');
await sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(4000);
console.log('app aberta, à procura da página');
const page = await (await device.webView({ pkg: PKG }, { timeout: 90_000 })).page();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.waitForFunction(() => typeof submitOpenVault === 'function', null, { timeout: 60_000 });
console.log('página pronta, a criar o cofre');
await page.evaluate(async () => {
  try { localStorage.setItem('av_tour_offered', '1'); localStorage.setItem('av_onb_hide', '1'); localStorage.setItem('av_notif_ask', JSON.stringify({ n: 3, at: Date.now() })); } catch (e) {}
  try { skipWelcome(); } catch (e) {} try { document.documentElement.dataset.motion = 'desligado'; } catch (e) {}
  window.avConfirm = async () => true;
  startNewVault(); document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'emulador-pass-1'; await submitNewVault();
  await avSetBgLock(-1);   // o cofre fica aberto enquanto o teste anda pelas outras apps
  vault.push({ id: 'loja', name: 'Loja de Teste', user: 'ana@loja.pt', pw: 'Velha-Pass-1', url: '', cat: 'outro', tags: [], fields: [], attachments: [], createdAt: Date.now() });
  markUnsaved();
});
await sleep(800);
console.log('cofre criado');

// ── copiar e colar ──
const copyFromVault = t => page.evaluate(t => avNative('copy', { text: t }), t);
const key = (...k) => sh(k.length > 1 ? `input keycombination ${k.join(' ')}` : `input keyevent ${k[0]}`);
const CTRL = 113, A = 29, C = 31, V = 50, DEL = 67;
async function paste() {   // o que cola na caixa «Notas» da outra app
  await tap(await waitUi(byId('notes'))); await sleep(300);
  await key(CTRL, A); await key(DEL); await sleep(150); await key(CTRL, V); await sleep(500);
  const t = (await ui()).find(byId('notes')).text; return t === 'Notas' ? '' : t;
}
await copyFromVault('DO-COFRE-1');
await openShop();
check('colar noutra app o que se copiou do cofre', (await paste()) === 'DO-COFRE-1');
await key(CTRL, A); await sh('input text COPIADO-FORA'); await key(CTRL, A); await key(CTRL, C); await sleep(300);
await copyFromVault('');   // passaram os 30 s, com o Aurora Vault em segundo plano
const outside = await paste();
check('apagar a cópia do cofre não estraga o que se copiou noutra app', outside === 'COPIADO-FORA', outside);
await openVault(); await openShop();
const outside2 = await paste();
check('…nem quando se volta ao Aurora Vault', outside2 === 'COPIADO-FORA', outside2);
await openVault(); await copyFromVault('DO-COFRE-2'); await openShop(); await copyFromVault('');
await openVault(); await openShop();
const gone = await paste();
check('a cópia do cofre apaga-se ao voltar ao Aurora Vault', gone === '', gone);

// ── impressão digital simulada ──
await sh('locksettings set-pin 1111');
await sh('am start -a android.settings.FINGERPRINT_ENROLL'); await sleep(1500);
const enrolled = async () => /"count":[1-9]/.test(await sh('dumpsys fingerprint'));
let steps = 0;
for (; steps < 45 && !(await enrolled()); steps++) {
  const s = await ui(), btn = r => s.find(n => r.test(n.text.trim()) && n.h > 0);
  const pin = s.find(n => n.pw || /password_entry/.test(n.id));
  const b = btn(/^(i agree|agree|more|next|start|continue|ok|concordo|mais|seguinte)$/i);
  if (pin) { await tap(pin); await sh('input text 1111'); await key(66); await sleep(1200); }
  else if (b) { await tap(b); await sleep(700); }
  else { try { finger(); } catch (e) {} await sleep(450); }
}
await shot('10-impressao-digital');
if (!check('impressão digital simulada registada', await enrolled(), steps)) {
  console.log('  no ecrã: ' + (await ui()).map(n => n.text || n.id).filter(Boolean).slice(0, 40).join(' | '));
}
await key(3); await openVault();

// ── ligar o preenchimento automático ──
await sh(`settings put secure autofill_service ${PKG}/.AuroraAutofillService`); await sleep(600);
const st = await page.evaluate(async () => {
  await avNative('afEnable'); localStorage.setItem('av_af', '1');
  await avAfPush(true); await avNative('afLink', { key: 'app:pt.ciphervault.logintest', id: 'loja' });
  await avAfInboxEnsure(); try { await saveFile({ auto: true }); } catch (e) {}
  for (let i = 0; i < 40 && !AV_AF.inboxSent; i++) await new Promise(r => setTimeout(r, 250));
  return Object.assign(await avNative('afStatus'), { inbox: !!AV_AF.inboxSent });
});
check('preenchimento automático ligado', st.bio && st.ready && st.selected && st.names && st.inbox, st);

// com teclado: as sugestões vão para a barra dele (só captura: o conteúdo do teclado não se consegue ler)
await openShop('.MainActivity', true); await tap(await waitUi(byId('username'))); await sleep(3500); await shot('11-sugestao-no-teclado');
// sem teclado: aparecem na lista por baixo do campo
for (const i of (await sh('ime list -s')).split('\n').map(x => x.trim()).filter(Boolean)) await sh(`ime disable ${i}`);

// ── entrar: a conta aparece logo, um toque, impressão digital, preenchido ──
await openShop('.MainActivity', true);
await tap(await waitUi(byId('username')));
let t0 = Date.now();
const sug = await waitUi(n => n.text === 'ana@loja.pt');
check('a sugestão traz logo a conta', !!sug, { ms: Date.now() - t0 });
const all = await ui();
check('…com o nome e a opção de procurar outra', all.some(n => n.text === 'Loja de Teste') && all.some(n => /^(Outra conta|Another account)/.test(n.text)), all.map(n => n.text).filter(Boolean));
await shot('12-sugestao-com-a-conta');
if (sug) {
  await tap(sug); await sleep(1800); finger(); t0 = Date.now();
  const e = await waitEcho(x => x !== '');
  check('impressão digital e fica preenchido, sem lista pelo meio', e === '[ana@loja.pt][Velha-Pass-1]', { e, ms: Date.now() - t0 });
  await shot('13-preenchido');
}

// ── redefinir: a mesma palavra-passe forte em «password» e em «confirmar», e a conta do cofre atualizada ──
await openShop('.ResetActivity', true);
await tap(await waitUi(byId('password')));
const strong = await waitUi(n => /^(Palavra-passe forte|Strong password)$/.test(n.text));
await shot('14-redefinir');
if (check('ao redefinir, sugere uma palavra-passe forte', !!strong)) {
  await tap(strong);
  const m = (await waitEcho(x => /^\[.+\]\[.+\]$/.test(x))).match(/^\[(.*)\]\[(.*)\]$/) || [];
  check('a mesma nos dois campos', !!m[1] && m[1] === m[2] && m[1].length >= 16, { a: (m[1] || '').length, b: (m[2] || '').length, iguais: m[1] === m[2] });
  await tap(await waitUi(byId('send'))); await sleep(800);
  // ao redefinir o Android não pergunta nada (os campos ficaram como o preenchimento os deixou): quem a guarda é a app
  await openVault();
  const asked = await page.waitForFunction(() => {
    const a = document.querySelector('#av-ask.open'), v = vault.find(x => x.id === 'loja');
    return a ? { texto: a.textContent.slice(0, 200), conta: document.getElementById('av-gen-acc').selectedOptions[0].textContent, antes: v.pw } : null;
  }, null, { timeout: 15_000 }).then(h => h.jsonValue()).catch(() => null);
  await sleep(500); await shot('15-guardar');
  if (!asked) console.log('  estado: ' + JSON.stringify(await page.evaluate(async () => ({
    aberto: !!masterKey, escondida: document.hidden, sugestao: AV_AF.inboxSent.length, caixa: ((await avNative('afInboxTake')).items || []).length,
    pergunta: AV_AF.genAsking, janelas: [...document.querySelectorAll('.modal-overlay.open,#av-auth.open')].map(x => x.id), visita: AVT.on, contas: vault.map(v => v.name),
  }))));
  if (check('a palavra-passe forte não se perde: o cofre pergunta onde a guardar', !!asked && asked.conta === 'Loja de Teste · ana@loja.pt' && asked.antes === 'Velha-Pass-1', asked)) {
    await page.evaluate(() => document.getElementById('av-ask-ok').click());
    const got = await vaultHas(m[1]);
    check('a conta do cofre fica com a nova e a antiga no histórico, sem duplicar', !!got && got.n === 1 && got.h[0] === 'Velha-Pass-1' && got.user === 'ana@loja.pt', got);
  }
}

// ── palavra-passe escrita à mão: aí é o Android que pergunta «Guardar no Aurora Vault?» ──
// (tocar no título fecha a lista de sugestões, que senão tapa o campo e o botão de baixo)
await openShop('.ResetActivity', true);
const title = n => n.pkg === SHOP && n.text === 'Loja de Teste', closeList = async () => { await tap(await waitUi(title)); await sleep(700); };
// (à primeira letra o Android fecha a lista de sugestões e, com o emulador lento, engole as que vêm logo a seguir:
//  escreve-se como uma pessoa, letra a letra, e confirma-se o campo antes de passar ao outro)
const typeSlow = async s => { for (const [i, c] of [...s].entries()) { await sh(`input text ${c}`); await sleep(i ? 150 : 1500); } };
for (const [i, f] of ['password', 'password_confirmation'].entries()) {
  for (let n = 1; n <= 3; n++) {
    await tap(await waitUi(byId(f))); await sleep(1500);
    if (n > 1) { await key(CTRL, A); await key(DEL); await sleep(300); }
    await typeSlow('Escrita-22'); await sleep(400); await closeList();
    const got = ((await echo()).match(/^\[(.*)\]\[(.*)\]$/) || [])[i + 1];
    if (got === 'Escrita-22') break;
    console.log(`  ${f}: ficou «${got}» à ${n}.ª vez`);
  }
}
const typed = await waitEcho(x => x === '[Escrita-22][Escrita-22]');
check('escrever à mão nos dois campos', typed === '[Escrita-22][Escrita-22]', typed);
await tap(await waitUi(byId('send')));
const save = await waitUi(n => /^(save|update|guardar|atualizar)$/i.test(n.text.trim()));
await shot('16-guardar-do-android');
if (check('o Android pergunta se se guarda', !!save)) {
  await tap(save); await sleep(1500); await openVault();
  const got = await vaultHas('Escrita-22');
  check('…e a conta fica atualizada sem mais perguntas', !!got && got.n === 1 && got.user === 'ana@loja.pt' && !got.ask, got);
}

// ── nomes desligados: volta a aparecer só «Aurora Vault» ──
await page.evaluate(() => avNative('afSetNames', { on: false }));
await openShop('.MainActivity', true);
await tap(await waitUi(byId('username')));
const only = await waitUi(n => n.text === 'Aurora Vault');
const off = await ui();
check('com os nomes desligados não mostra nenhuma conta', !!only && !off.some(n => /ana@loja\.pt|^Loja de Teste$/.test(n.text) && n.pkg !== SHOP && n.id !== 'action_bar_title'), off.map(n => n.text).filter(Boolean));

check('sem erros de JavaScript', errors.length === 0, errors);
if (fails.length) {
  console.error('\nFalharam: ' + fails.join(' · '));
  const log = await sh('logcat -d -t 1500'); writeFileSync(`${OUT}/logcat-autofill.txt`, log);
  console.error(log.split('\n').filter(l => /Autofill|autofill|Biometric|Fingerprint|AndroidRuntime|FATAL|pt\.ciphervault/i.test(l) && !/AppsFilter/.test(l)).slice(-90).join('\n'));
  await device.close(); process.exit(1);
}
await device.close();
console.log('\nPreenchimento automático e copiar/colar certos no emulador.');
process.exit(0);
