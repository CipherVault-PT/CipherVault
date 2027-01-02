import { test, expect, openApp, createVault } from './fixtures.mjs';

// v12.8 — app Android (APK). Aqui simula-se a ponte nativa (window.Capacitor) no browser: o «chip» do telemóvel é uma
// chave HMAC/AES do WebCrypto. Testa-se tudo o que a app web faz de diferente dentro do APK; o código Java é testado
// à parte no emulador do GitHub (workflow android.yml).
const fakeNative = () => {
  const b64e = u8 => btoa(String.fromCharCode(...new Uint8Array(u8)));
  const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const N = window.__nat = { calls: [], bio: new Map(), fail: {}, secure: true, seal: null };
  const err = (code, msg) => Object.assign(new Error(msg || code), { code });
  const sealKey = async () => N.seal || (N.seal = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
  const impl = {
    info: async () => ({ versionName: '12.8', sdk: 35, secure: N.secure }),
    setSecure: async o => { N.secure = o.on; return {}; },
    bioAvailable: async () => ({ available: true, status: 0 }),
    bioCreate: async () => {
      const id = crypto.getRandomValues(new Uint8Array(16));
      N.bio.set(b64e(id), await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
      return { id: b64e(id) };
    },
    bioPrf: async o => {
      if (N.fail.bio) throw err(N.fail.bio);
      const k = N.bio.get(o.id); if (!k) throw err('gone');
      return { out: b64e(await crypto.subtle.sign('HMAC', k, b64d(o.salt))) };
    },
    bioDelete: async o => { N.bio.delete(o.id); return {}; },
    ksSeal: async o => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(), new TextEncoder().encode(o.data)));
      const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return { sealed: b64e(out) };
    },
    ksOpen: async o => {
      if (N.fail.ks) throw err('gone');
      const b = b64d(o.sealed);
      return { data: new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await sealKey(), b.slice(12))) };
    },
    copy: async o => ({}), saveDownload: async o => ({ folder: 'Download/Aurora Vault', name: o.name }),
    openFile: async () => ({}), openUrl: async () => ({}), printHtml: async () => ({}), clearTemp: async () => ({}),
    notifyState: async () => ({ permission: N.notif || 'default' }),
    notifyPermission: async () => ({ permission: (N.notif = 'granted') }), notification: async () => ({}),
    driveToken: async o => { if (N.fail.drive) throw err(N.fail.drive); return { token: 'tok-' + N.calls.filter(c => c.m === 'driveToken').length, expiresIn: 3300 }; },
    checkUpdate: async () => ({ available: true, version: '99.0', current: '12.8', url: 'https://github.com/CipherVault-PT/CipherVault/releases/download/v99.0/AuroraVault-99.0.apk' }),
    installUpdate: async () => {
      if (!N.upd) return { started: true };
      N.upd.active = true; await new Promise(r => { N.upd.go = r; }); N.upd.active = false;
      if (N.upd.err) throw err(N.upd.err);
      return { started: true };
    },
    updState: async () => ({ active: !!(N.upd && N.upd.active), done: N.upd?.done || 0, total: N.upd?.total || 0 }),
    updCancel: async () => { N.upd.err = 'cancelled'; N.upd.go(); return {}; },
    // v13.0 — preenchimento automático, avisos com a app fechada, atalhos, partilhas, definições rápidas
    afStatus: async () => ({ supported: true, selected: !!N.afSel, key: !!N.afKey, ready: !!(N.afKey && N.afIdx), bio: N.afBio !== false, save: N.afSave !== false, names: N.afNames !== false, diag: N.diag }),
    afEnable: async () => { if (N.afBio === false) throw err('nobio'); N.afKey = true; return {}; },
    afUpdate: async o => { if (!N.afKey) throw err('nokey'); N.afIdx = JSON.parse(o.data); return {}; },
    afDisable: async () => { N.afKey = false; N.afIdx = null; N.afSel = false; return {}; },
    afSettings: async () => { N.afSel = true; return { selected: true }; },
    afSetSave: async o => { N.afSave = o.on; return {}; },
    afSetNames: async o => { N.afNames = o.on; return {}; },
    afTakeSave: async () => { const v = N.save; N.save = null; return v || {}; },
    afLink: async o => { (N.links = N.links || {})[o.key] = o.id; return {}; },
    afLinked: async o => { const id = (N.links || {})[o.key]; return id ? { id } : {}; },
    takeLaunch: async () => { const r = { go: N.go || '', save: !!N.save, share: !!N.share, inbox: (N.inbox || []).length }; N.go = ''; return r; },
    takeShare: async () => {
      const v = N.share; N.share = null; N.sharing = v;
      return v ? { title: v.title, text: v.text, skipped: v.skipped || 0, files: (v.files || []).map(f => ({ name: f.name, type: f.type, size: f.data.length })) } : {};
    },
    shareFile: async o => ({ data: btoa(N.sharing.files[o.i].data) }),
    shareDone: async () => { N.sharing = null; return {}; },
    appState: async o => { N.unlocked = o.unlocked; return {}; },
    tileAdd: async () => ({ result: 2, added: true }),
    remindSet: async o => { N.rem = o.items; return { count: o.items.length }; },
    notifySettings: async () => ({}),
    afInbox: async o => { N.inboxPub = o.pub; return {}; },
    afInboxTake: async () => ({ items: (N.inbox || []).slice() }),
    afInboxDone: async o => { N.inbox = (N.inbox || []).filter(i => !o.names.includes(i.name)); N.inboxDone = (N.inboxDone || []).concat(o.names); return {}; },
    // v13.5 — teste da IA do telemóvel (Gemini Nano)
    aiProbe: async () => Object.assign({}, N.ai || { status: 'unavailable' }),
    aiDownload: async () => { if (N.aiHold) await new Promise(r => (N.aiRelease = r)); N.ai = { status: 'available', model: 'nano-v2', ms: 1840, answer: 'ver_password', right: true }; return { ok: true, total: N.dlTotal || 0 }; },
    aiDlState: async () => N.dlState || { active: false, total: 0, done: 0 },
    // v13.6 — Aurora com IA do telemóvel: N.nano é a resposta do modelo (ou uma função da frase)
    aiTranslate: async o => (typeof N.nano === 'function' ? N.nano(o.text) : (N.nano || { answer: 'NENHUMA|' })),
    aiChat: async o => (typeof N.chat === 'function' ? N.chat(o.text) : (N.chat || { answer: 'Olá! Tudo ótimo por aqui.' })),
  };
  // a pergunta «Queres avisos no telemóvel?» tem teste próprio; nos outros não aparece. O anúncio único do aspeto novo
  // também não (aparecia 1,8 s depois de abrir o cofre por cima das mensagens que os testes confirmam)
  try { if (!localStorage.getItem('av_notif_ask')) localStorage.setItem('av_notif_ask', JSON.stringify({ n: 3, at: Date.now() })); localStorage.setItem('av_skin_intro', '2'); } catch (e) {}
  window.Capacitor = {
    isNativePlatform: () => true,
    nativePromise: async (plugin, m, o) => {
      N.calls.push({ plugin, m, o: JSON.parse(JSON.stringify(o || {})) });
      if (plugin === 'SystemBars') return {};
      if (plugin !== 'AuroraNative' || !impl[m]) throw err('UNIMPLEMENTED');
      return impl[m](o || {});
    },
  };
};
// Conta cifrada pelo código Java (InboxCrypto.seal) com uma chave de teste: o cofre (WebCrypto) tem de a abrir
const INBOX_VEC = {
  priv: 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDNL7MAxHtOvpkbbdrE5l36sOoGLCeXMNeAm9+SEDcGC69yfTwkDW5BScKFHfnHD72LsxcEG/id9jRm/Yr7P56C7hx5Ft7cK5CISMt/DUhnyX/Z0gxrbjCAbyUxYKEzsxtAbcH2/hz1O+3Pq3VjyfiUt9KpkTk1EmQHn8egCEMty2fZ7lwjztwNv+88FlJ6eb74jF7/yk4qLjQCqoq1YZbArMjh5Fq2iIApCtDX97irZhYsqMDZXu+LDpqLXc9z29wqzh/pRuOT42qh1C2esrMkvS+0EkLmzW3D2egrvF4h5SNyaikx0odLu/DUoTsTCw1GaNIgq6qb3o+eGxV2/b43AgMBAAECggEATsx5OZu7YS/YW8zR/dkckWh8z3cIk0sqD9WMxCre/r7hF55ZyNyxkXgysG2lHZoBaJOUDLtzPLKvSDgptjil9tFb9PLgDnzaikQuhnIC8vzS0UOWCnHsRX6psW9TKSgpGJKuMV1AoLttplnKANMxWGfKCt3fMu8HpFfr0Z0qs3xgrmERRApnJ51UHLNKTW7J2bOMqEvExA8MFKp0tqmnrwZZnfiX4TipUlfZt3pR5mruNINcJ7aju6x2LOO3uH66BTxnPwozJDHUVSs78e4WIrUM7o39OnXeCz4nhbjrBHArjW7D0AsLI8oGvFTB/FCjyTNQrP1jIF7dvKzNLVngiQKBgQDiT3YVcs31ApXp3HrGjx1DDL468nexV+wfgUQAgzNTimqUC+pT79r5XXUz4gMPs35p94w1aOfoqsea5FjMUaKL4ZIyltgfIacNqxewOtCXTY0gVmSAZeNw2Hq04pKWKSWMvWhNyj4g8kwdD/g9XYXyi2mfbiPruQ9gIZiUMDSybwKBgQDoGsuF2ZNhJtC9JAJPArBEudLjImYQmXunddhs9krm3RM2fuBe2j4AVXOWyyTK5I+D+ZKBnOqPTCIjjIjDB/TnyPfGAT6o4Kre2mnI3Z6ufAEBaN4+gl4YT1w49Scb05cXWCI3CoXJYqU3hWDoa2OhEPw4FH7yN/hFnnd9phn0uQKBgD4/MPGRVEjx3x4mALcgoiHRHXnFO1rSHiZEPdoOPE3cIph59ogDzy0LobMVlVX6PukSp8QBCNicMK7P5AS+54CmGLpFd0iIzxQZXTih1MHpGMouORJ/8+EUChw6vasDwkpFxqyu1gvl2T2dKOBoGvGtmu25M7QggLQmSXtpDvWNAoGAa5GHg1gL0rmvggj/POjtElzgnL2jecv4H+sgy5b1rbsFnXr9t1gD5hm0QU2SlqmIzcxLluBHYPQS2lDWTTURzp44Hr8S8Cd3aWLmJd54HTuBJ8sXPPckbrXQ8uDDKEVOv9XrvYCV8nhSQ8H/4JdsjAgYLFFraAyCdplznXruipkCgYEAimUyO/sz7V2SjK4AxDWkPlyz5oAG8VCx5ARDmpeRrdTN0pFCwKwHPcU0a5/RPAaWNh1ZwULvbgfCWo6QieKh5r/T7TsgXEDtR8CIYkNXAh93NwsmEYLXCRkvKdmt4ldQTc2Y0Y/QfSYOhdrKZSJknU9c52zQyHpaS9jVkPbpUNA=',
  item: '{"v":1,"k":"KyG9Zj4n6a2IE3S1je81v22urpna73M2irzbaT+7kZJPMFTSbfqrZoxuApxROnQCCWselp/IsYSz168DlmqUE+bYLJb6HCDkB7xspBibJ2C+xfBmaIyKBt2bMEpu92vyNHEbIlghByc6UwT+iyY8mTSajDVNR8epBkQDMaS1pyjkywO94NTlYzyCsxFJLZDvnk5XDXh27dc51UJGKw/qeuplTj7ZcgCYqcEcrwrA8AQghlGwf2qDcVPsAuZhJeK8t5js9FcfbxXBBuMohM5hXW77nSJQRRvbHkUNKnHAfU8tfThatuU/fV7yWCGACYMrCOW6GRbW6DAUnltYWJi7OQ==","iv":"BsAbQlqiRUuzB9YY","d":"Vou0tT9FTaC6SFPeWMi+qhWNtqKCpn3dLnZPzDeMfHqEbs6RsOsDubNqaDyv/MhdnIueFZYXK98Buebdn1+esssDj7RixpQnGegKApC81p0QEpNY1HzOngYEbtGl07ODG2cGfD7Ws0WsDiYegUnkdvz4i7KAQXJZH1sBua8d6dwpOGtbFmqI6+LR16nNEoaACbFlracKLV8J/Zpqg6M="}',
};
// O mesmo formato que o Android escreve (RSA-OAEP SHA-256 + AES-256-GCM), para os testes simularem contas novas
const sealInbox = (pubB64, obj) => page => page.evaluate(async ([pubB64, obj]) => {
  const b64e = u8 => btoa(String.fromCharCode(...new Uint8Array(u8))), b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const pub = await crypto.subtle.importKey('spki', b64d(pubB64), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const k = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const aes = await crypto.subtle.importKey('raw', k, { name: 'AES-GCM' }, false, ['encrypt']);
  const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('AuroraVault/inbox/v1') }, aes, new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 1, k: b64e(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, k)), iv: b64e(iv), d: b64e(d) });
}, [pubB64, obj]);
const calls = (page, m) => page.evaluate(m => window.__nat.calls.filter(c => c.m === m).map(c => c.o), m);

test.describe('App Android (ponte nativa simulada)', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNative); });

  test('Definições: na app instalada os textos da gravação e das cópias não falam em browser nem em autorização', async ({ page }) => {
    await openApp(page); await createVault(page);
    for (const lang of ['pt', 'en']) {
      await page.evaluate(l => { setLang(l); openSettings(); switchSettingsTab('copias'); }, lang);
      const save = page.locator('#s-autosave-desc'), copy = page.locator('#s-bk-desc');
      await expect(save).toContainText(lang === 'pt' ? 'dentro da app' : 'inside the app');
      await expect(save).toContainText('Google Drive');
      await expect(copy).toContainText(lang === 'pt' ? 'Transferências/Aurora Vault' : 'Downloads/Aurora Vault');
      for (const t of [save, copy]) await expect(t).not.toContainText(/browser|autorização|permission|ficheiro|file/i);
      await expect(page.locator('#s-bk-row .s-seg')).toBeVisible();
      await expect(page.locator('#s-notif-desc')).toContainText(lang === 'pt' ? 'no próprio dia' : 'on the day itself');
      // com o Drive ligado (em «Dados») a cópia não é feita: ficam a explicação e nenhum botão; ao desligar, voltam
      await page.evaluate(() => { dCfg('cid', 'teste'); dCfg('on', '1'); switchSettingsTab('copias'); });
      await expect(copy).toContainText(lang === 'pt' ? 'não é feita' : 'is not made');
      await expect(page.locator('#s-bk-row .s-seg')).toBeHidden();
      await page.evaluate(() => { dCfg('on', null); switchSettingsTab('copias'); });
      await expect(page.locator('#s-bk-row .s-seg')).toBeVisible();
      await page.evaluate(() => switchSettingsTab('sobre'));
      await expect(page.locator('#av-diag')).toContainText('Google Drive');
      await expect(page.locator('#av-diag')).not.toContainText(/este browser|this browser/i);
    }
  });

  test('modo app: sem service worker, sem «instalar», opção de capturas, versão', async ({ page }) => {
    await openApp(page);
    await page.waitForTimeout(3000);   // o botão «Instalar» aparecia aos 2,5 s
    const r = await page.evaluate(async () => ({
      cls: document.documentElement.classList.contains('av-app'),
      sw: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
      install: (document.getElementById('pwa-install-btn') || {}).style?.display || '',
    }));
    expect(r.cls).toBe(true);
    expect(r.sw).toBe(0);
    expect(r.install).not.toBe('inline-flex');
    await createVault(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('entrar'); });
    await expect(page.locator('#s-secure-on')).toBeVisible();
    await expect(page.locator('#s-secure-on')).toHaveClass(/\bon\b/);
    // desligar pede que confirmes quem és: cancelar deixa tudo como estava
    await page.locator('#s-secure-off').click();
    await expect(page.locator('#av-auth.open')).toBeVisible();
    await page.locator('#av-auth .av-auth-x').click();
    await expect(page.locator('#s-secure-on')).toHaveClass(/\bon\b/);
    expect((await calls(page, 'setSecure')).length).toBe(0);
    // palavra-passe errada não passa; a certa desliga
    await page.locator('#s-secure-off').click();
    await page.locator('#av-auth-in').fill('errada-123');
    await page.locator('#av-auth-go').click();
    await expect(page.locator('#av-auth-err')).toContainText('errada');
    expect((await calls(page, 'setSecure')).length).toBe(0);
    await page.locator('#av-auth-in').fill('test-pass-1234');
    await page.locator('#av-auth-go').click();
    await expect.poll(async () => (await calls(page, 'setSecure')).at(-1)).toEqual({ on: false });
    await expect(page.locator('#s-secure-off')).toHaveClass(/\bon\b/);
    // quem decide é o dono: bloquear o cofre não volta a ligar o bloqueio de capturas
    const n = (await calls(page, 'setSecure')).length;
    await page.evaluate(() => lockApp()); await page.waitForTimeout(400);
    expect((await calls(page, 'setSecure')).length).toBe(n); expect(await page.evaluate(() => AV_APP.secure)).toBe(false);
    // ligar outra vez não pede nada
    await page.evaluate(() => avSetSecure(true));
    await expect.poll(async () => (await calls(page, 'setSecure')).at(-1)).toEqual({ on: true });
    await expect(page.locator('#s-secure-on')).toHaveClass(/\bon\b/);
  });

  test('impressão digital: ativar, desbloquear, cancelar e impressões digitais mudadas', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'bio-pass-123');
    const r = await page.evaluate(async () => {
      const out = {};
      await doBioSetup();
      const rec = await idbGet('qu_bio');
      out.credLen = rec && rec.credId.length;
      out.ok = (await tryBio()).pw;
      window.__nat.fail.bio = 'cancelled';
      out.cancel = (await tryBio()).err;
      window.__nat.fail.bio = 'invalidated';
      out.gone = !!(await tryBio()).gone;
      out.recAfter = !!(await idbGet('qu_bio'));
      out.keys = window.__nat.bio.size;
      return out;
    });
    expect(r).toEqual({ credLen: 16, ok: 'bio-pass-123', cancel: 'cancelled', gone: true, recAfter: false, keys: 0 });
    // o pedido mostra o texto certo
    expect((await calls(page, 'bioPrf'))[0]).toMatchObject({ title: 'Aurora Vault', cancel: 'Cancelar' });
  });

  test('confirmar quem és com impressão digital: só aparece o pedido do Android; a nossa janela só se falhar', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'bio-pass-123');
    await page.evaluate(async () => { await doBioSetup(); AV_CC.authAt = 0; window.__nat.calls.length = 0; window.__viu = 0; new MutationObserver(() => { if (document.querySelector('#av-auth.open')) window.__viu++; }).observe(document.body, { subtree: true, childList: true, attributes: true }); });
    // dois toques seguidos: um só pedido, com o motivo escrito, e a nossa janela nunca aparece
    expect(await page.evaluate(async () => Promise.all([avAuth('Para mostrar a palavra-passe'), avAuth('Para mostrar a palavra-passe')]))).toEqual([true, true]);
    expect(await calls(page, 'bioPrf')).toHaveLength(1); expect((await calls(page, 'bioPrf'))[0].subtitle).toBe('Para mostrar a palavra-passe');
    expect(await page.evaluate(() => window.__viu)).toBe(0);
    // cancelar: aí sim, com as outras formas, e sem voltar a pedir sozinha
    await page.evaluate(() => { AV_CC.authAt = 0; window.__nat.fail.bio = 'cancelled'; window.__r = null; avAuth('Outra').then(v => { window.__r = v; }); });
    await expect(page.locator('#av-auth.open')).toContainText('Cancelado'); await page.waitForTimeout(300);
    expect(await calls(page, 'bioPrf')).toHaveLength(2);
    await page.evaluate(() => { window.__nat.fail.bio = null; }); await page.locator('#av-auth-fp').click();
    await expect.poll(() => page.evaluate(() => window.__r)).toBe(true); await expect(page.locator('#av-auth')).toBeHidden();
  });

  test('PIN selado no chip: errado conta tentativas, certo abre, chave perdida não conta como PIN errado', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'pin-pass-123');
    const r = await page.evaluate(async () => {
      const out = {};
      out.saved = await savePinUnlock('482913');
      const rec = await idbGet('qu_pin');
      out.sealed = !!rec.ks && !('wrapped' in rec) && !('iv' in rec);
      out.wrong = (await tryPin('111111')).left;
      out.right = (await tryPin('482913')).pw;
      await refreshQuickSecrets();               // regravar (mudança de chave) mantém-no selado
      const rec2 = await idbGet('qu_pin');
      out.resealed = !!rec2.ks && rec2.ks !== rec.ks && rec2.tries === 0;
      out.again = (await tryPin('482913')).pw;
      window.__nat.fail.ks = true;
      out.lost = !!(await tryPin('482913')).gone;
      out.recAfter = !!(await idbGet('qu_pin'));
      return out;
    });
    expect(r).toEqual({ saved: true, sealed: true, wrong: 4, right: 'pin-pass-123', resealed: true, again: 'pin-pass-123', lost: true, recAfter: false });
  });

  test('cofre 2FA: PIN selado e biometria pelo chip', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      const out = {};
      await setup2faVault('246810');
      const rec = await idbGet('t2_pin');
      out.sealed = !!rec.ks && !rec.wrapped;
      lock2faVault();
      out.pin = (await open2faWithPinRun('246810')).ok;
      out.bio = (await set2faBio()).ok;
      lock2faVault();
      out.bioOpen = (await open2faWithBio()).ok;
      await clear2faDevice();
      out.keys = window.__nat.bio.size;
      return out;
    });
    expect(r).toEqual({ sealed: true, pin: true, bio: true, bioOpen: true, keys: 0 });
  });

  test('ficheiros: cópias e exportações vão para Transferências; anexos e links saem da app', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { downloadBlob(new Blob(['olá'], { type: 'text/plain' }), 'nota.txt'); });
    await expect.poll(async () => (await calls(page, 'saveDownload')).length).toBe(1);
    const s = (await calls(page, 'saveDownload'))[0];
    expect(s).toMatchObject({ name: 'nota.txt', mime: 'text/plain' });
    expect(Buffer.from(s.data, 'base64').toString()).toBe('olá');
    await expect(page.locator('#toast')).toContainText('Transferências');
    // anexo visível (PDF) → outra app; link → browser
    await page.evaluate(() => { window.open(URL.createObjectURL(new Blob(['%PDF-1.4'], { type: 'application/pdf' })), '_blank'); window.open('https://example.invalid/x', '_blank', 'noopener'); });
    await expect.poll(async () => (await calls(page, 'openFile')).length).toBe(1);
    expect((await calls(page, 'openFile'))[0]).toMatchObject({ name: 'anexo.pdf', mime: 'application/pdf' });
    expect((await calls(page, 'openUrl'))[0]).toEqual({ url: 'https://example.invalid/x' });
  });

  test('exportar em PDF abre logo a impressão do Android (sem ficheiro nas Transferências)', async ({ page }) => {
    await page.addInitScript(() => { window.prompt = () => 'Ana'; });
    await openApp(page);
    await createVault(page);
    await page.evaluate(async () => { vault.push({ id: 'a1', name: 'Gmail', cat: 'email', user: 'ana@gmail.com', pw: 'Xk9!fA2#pQ' }); window.avPlainExportOk = async () => true; await exportPDF(); });
    await expect.poll(async () => (await calls(page, 'printHtml')).length).toBe(1);
    expect((await calls(page, 'printHtml'))[0].html).toContain('Gmail');
    expect((await calls(page, 'saveDownload')).length).toBe(0);
  });

  test('folha de recuperação/herança: abre na app, imprime pelo Android, «voltar» fecha', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      const w = window.open('', '_blank');
      w.document.write('<html><body><h1>Código</h1><button class="pbtn">Imprimir</button></body></html>'); w.document.close();
      w.document.querySelector('.pbtn').addEventListener('click', () => w.print());
      w.document.querySelector('.pbtn').click();
    });
    await expect(page.locator('#av-sheet-ov')).toBeVisible();
    await expect.poll(async () => (await calls(page, 'printHtml')).length).toBe(1);
    expect((await calls(page, 'printHtml'))[0].html).toContain('<h1>Código</h1>');
    expect(await page.evaluate(() => avNativeBack())).toBe(true);
    await expect(page.locator('#av-sheet-ov')).toHaveCount(0);
  });

  test('área de transferência sensível e apagada; notificações nativas', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(async () => { copyText('S3gredo!', 'Copiado'); await new Promise(r => setTimeout(r, 50)); await clipClearNow(); });
    expect((await calls(page, 'copy')).map(c => c.text)).toEqual(['S3gredo!', '']);
    const n = await page.evaluate(async () => {
      await toggleNotifs();
      documents.push({ id: 'd1', title: 'Passaporte', cat: 'pessoal', expiry: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) });
      try { localStorage.removeItem('av_notif_seen'); } catch (e) {}
      checkNotifs();
      await new Promise(r => setTimeout(r, 50));
      return { on: notifsOn, perm: Notification.permission };
    });
    expect(n).toEqual({ on: true, perm: 'granted' });
    // v13.0: na app os avisos ficam marcados no telemóvel (aparecem também com a app fechada)
    await expect.poll(async () => ((await calls(page, 'remindSet')).at(-1)?.items || []).map(i => i.b).join('|')).toContain('Passaporte · em 7 dias');
    expect((await calls(page, 'notification')).length).toBe(0);
  });

  test('preenchimento automático: ligar, índice só com contas, escolher no Android, atualizar e desligar', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push(
        { id: 'g1', name: 'Gmail', user: 'ana@gmail.com', pw: 'Pw1!', url: 'https://accounts.google.com/x' },
        { id: 'w1', name: 'Casa', user: '', pw: 'wifi123', isWifi: true },
        { id: 'a1', name: 'Velha', user: 'x', pw: 'y', archived: true },
        { id: 'v1', name: 'Sem nada', user: '', pw: '' },
        { id: 'b1', name: 'Banco', user: '123', pw: '456', url: 'cgd.pt', fields: [{ k: 'Site 2', v: 'https://www.caixadirecta.cgd.pt' }, { k: 'PIN', v: '1234' }] },
      );
      openSettings(); switchSettingsTab('preencher');
    });
    await expect(page.locator('#s-af-row')).toBeVisible();
    await expect(page.locator('#s-af-off')).toHaveClass(/\bon\b/);
    await expect(page.locator('#s-af-more')).toBeHidden();
    await page.locator('#s-af-on').click();
    await expect.poll(async () => (await calls(page, 'afSettings')).length).toBe(1);   // escolher o Aurora Vault no Android
    const idx = await page.evaluate(() => window.__nat.afIdx);
    expect(idx.v).toBe(1);
    expect(idx.e.map(x => x.i).sort()).toEqual(['b1', 'g1']);   // sem Wi-Fi, arquivadas nem vazias
    expect(idx.e.find(x => x.i === 'g1')).toEqual({ i: 'g1', n: 'Gmail', u: 'ana@gmail.com', p: 'Pw1!', h: ['accounts.google.com'] });
    expect(idx.e.find(x => x.i === 'b1').h).toEqual(['cgd.pt', 'www.caixadirecta.cgd.pt']);
    await expect(page.locator('#s-af-state')).toHaveText('✓ Ativo');
    await expect(page.locator('#s-af-more')).toBeVisible();
    await expect(page.locator('#s-af-pick')).toBeHidden();
    await expect(page.locator('#s-af-diag')).toContainText('ainda nenhum');
    // diagnóstico do último pedido (que app e quantos campos reconheceu)
    await page.evaluate(() => { window.__nat.diag = { app: 'Samsung Internet', at: Date.now() - 3 * 60e3, compat: true, seen: 3, user: 1, pass: 1, neu: 0 }; return avAfRender(); });
    await expect(page.locator('#s-af-diag')).toHaveText('Último pedido: Samsung Internet · há 3 min · encontrei 1 utilizador, 1 palavra-passe · modo de compatibilidade');
    await page.evaluate(() => { window.__nat.diag = { app: 'Chrome', at: Date.now(), compat: false, seen: 2, user: 0, pass: 0, neu: 0 }; return avAfRender(); });
    await expect(page.locator('#s-af-diag')).toHaveText('Último pedido: Chrome · agora mesmo · nenhum campo de entrada reconhecido (2 campos de texto)');
    // o cofre muda → o índice acompanha
    await page.evaluate(() => { vault.push({ id: 'n1', name: 'Netflix', user: 'eu', pw: 'z', url: 'netflix.com' }); markUnsaved(); });
    await expect.poll(() => page.evaluate(() => window.__nat.afIdx.e.length)).toBe(3);
    await page.locator('#s-afsave-off').click();
    await expect.poll(async () => (await calls(page, 'afSetSave')).at(-1)).toEqual({ on: false });
    await expect(page.locator('#s-afsave-off')).toHaveClass(/\bon\b/);
    // v13.22 — nome das contas nas sugestões: ligado de início; ao voltar a ligar, o índice (com os nomes) segue logo
    await expect(page.locator('#s-afnames-on')).toHaveClass(/\bon\b/);
    await page.locator('#s-afnames-off').click();
    await expect.poll(async () => (await calls(page, 'afSetNames')).at(-1)).toEqual({ on: false });
    await expect(page.locator('#s-afnames-off')).toHaveClass(/\bon\b/);
    const upd = (await calls(page, 'afUpdate')).length;
    await page.locator('#s-afnames-on').click();
    await expect(page.locator('#s-afnames-on')).toHaveClass(/\bon\b/);
    expect((await calls(page, 'afUpdate')).length).toBe(upd + 1);
    // impressões digitais novas no telemóvel apagam a chave: o preenchimento desliga-se e pede para ser ligado outra vez
    // (v13.9: nunca se cria outra chave sozinha — aceitaria a impressão digital que alguém tenha acabado de registar)
    const enableBefore = (await calls(page, 'afEnable')).length;
    await page.evaluate(() => { window.__nat.afKey = false; });
    const said = await page.evaluate(async () => {
      const out = [], real = window.avNudge; window.avNudge = (m, ...a) => { out.push(m); return real(m, ...a); };
      try { await avAfPush(true); } finally { window.avNudge = real; }
      return out.join(' | ');
    });
    expect(said).toContain('impressões digitais do telemóvel mudaram');
    expect(await page.evaluate(() => ({ key: !!window.__nat.afKey, on: avAfOn() }))).toEqual({ key: false, on: false });
    expect((await calls(page, 'afEnable')).length).toBe(enableBefore);
    expect((await calls(page, 'afDisable')).length).toBe(0); // a caixa de entrada (contas à espera) não se apaga
    // ligar outra vez (pede a impressão digital no telemóvel): a chave e o índice voltam
    await page.evaluate(() => avAfSet(true));
    await expect.poll(() => page.evaluate(() => !!window.__nat.afKey && window.__nat.afIdx.e.length)).toBe(3);
    await page.evaluate(() => { document.getElementById('av-nudge')?.remove(); openSettings(); switchSettingsTab('preencher'); return avAfRender(); });
    await page.locator('#s-af-off').click();
    await expect.poll(async () => (await calls(page, 'afDisable')).length).toBe(1);
    await expect(page.locator('#s-af-more')).toBeHidden();
    // desligado: nada vai para o telemóvel
    const n = (await calls(page, 'afUpdate')).length;
    await page.evaluate(() => { vault.push({ id: 'z1', name: 'Z', user: 'z', pw: 'z' }); markUnsaved(); });
    await page.waitForTimeout(1800);
    expect((await calls(page, 'afUpdate')).length).toBe(n);
  });

  test('preenchimento automático sem impressão digital no telemóvel: explica e não liga', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.afBio = false; openSettings(); switchSettingsTab('preencher'); });
    await page.locator('#s-af-on').click();
    await expect(page.locator('#toast')).toContainText('impressão digital');
    expect((await calls(page, 'afEnable')).length).toBe(0);
    await expect(page.locator('#s-af-off')).toHaveClass(/\bon\b/);
  });

  test('conta nova vinda do preenchimento automático: formulário preenchido, password nova e app lembrada', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { vault.push({ id: 'p1', name: 'PayPal', user: 'ana@x.pt', pw: 'velha', url: 'https://www.paypal.com' }); renderAll(); });
    // site novo, num browser
    await page.evaluate(() => { window.__nat.save = { user: 'eu@x.pt', password: 'N0va!Pw', domain: 'www.loja.pt', pkg: 'com.android.chrome', label: 'www.loja.pt', browser: true }; avNativeGo(); });
    await expect(page.locator('#f-pw')).toHaveValue('N0va!Pw');
    await expect(page.locator('#f-name')).toHaveValue('loja.pt');
    await expect(page.locator('#f-user')).toHaveValue('eu@x.pt');
    await expect(page.locator('#f-url')).toHaveValue('https://loja.pt');
    await expect(page.locator('#toast')).toContainText('Conta nova de loja.pt');
    await page.evaluate(() => closeModal(true));
    // password mudada numa conta que já existe (mesmo site, mesmo utilizador)
    await page.evaluate(() => { window.__nat.save = { user: 'ana@x.pt', password: 'Outra#2', domain: 'login.paypal.com', pkg: 'com.android.chrome', label: 'login.paypal.com', browser: true }; avNativeGo(); });
    await expect(page.locator('#f-pw')).toHaveValue('Outra#2');
    await expect(page.locator('#f-name')).toHaveValue('PayPal');
    await page.evaluate(() => closeModal(true));
    // numa app: ao guardar, fica lembrado «esta app → esta conta»
    await page.evaluate(() => { window.__nat.save = { user: '123', password: '456', domain: '', pkg: 'pt.cgd.caixadirecta', label: 'Caixadirecta', browser: false }; avNativeGo(); });
    await expect(page.locator('#f-name')).toHaveValue('Caixadirecta');
    await page.evaluate(() => saveEntry());
    await expect.poll(async () => (await calls(page, 'afLink')).length).toBe(1);
    const link = (await calls(page, 'afLink'))[0];
    expect(link.key).toBe('app:pt.cgd.caixadirecta');
    expect(await page.evaluate(id => vault.find(v => v.id === id)?.user, link.id)).toBe('123');
    // a mesma conta outra vez: já está no cofre
    await page.evaluate(() => { window.__nat.save = { user: '123', password: '456', domain: '', pkg: 'pt.cgd.caixadirecta', label: 'Caixadirecta', browser: false }; avNativeGo(); });
    await expect(page.locator('#toast')).toContainText('já está no cofre');
    // formulário de outra app fechado sem guardar: a próxima conta que gravares não fica associada a essa app
    await page.evaluate(() => { window.__nat.save = { user: 'x', password: 'y', domain: '', pkg: 'com.outra.app', label: 'Outra', browser: false }; avNativeGo(); });
    await expect(page.locator('#f-name')).toHaveValue('Outra');
    await page.evaluate(() => { closeModal(true); openModal(); });
    await page.fill('#f-name', 'Conta à parte'); await page.fill('#f-pw', 'qualquer');
    await page.evaluate(() => saveEntry());
    await page.waitForTimeout(200);
    expect((await calls(page, 'afLink')).map(c => c.key)).not.toContain('app:com.outra.app');
    // com o cofre fechado fica à espera
    await page.evaluate(() => { lockApp(); window.__nat.save = { user: 'a', password: 'b', domain: 'x.pt', pkg: 'com.android.chrome', label: 'x.pt', browser: true }; avNativeGo(); });
    await expect(page.locator('#toast')).toContainText('Desbloqueia o cofre');
  });

  test('atalhos do ícone e partilhas de outras apps', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    expect((await calls(page, 'appState')).at(-1)).toEqual({ unlocked: true });
    // «Gerar password»: o gerador sozinho copia a password
    await page.evaluate(() => { window.__nat.go = 'gen'; avNativeGo(); });
    await expect(page.locator('#pwgen-overlay')).toHaveClass(/open/);
    await expect(page.locator('#pwgen-use-btn')).toContainText('Copiar');
    await page.locator('#pwgen-use-btn').click();
    await expect.poll(async () => (await calls(page, 'copy')).length).toBeGreaterThan(0);
    expect((await calls(page, 'copy'))[0].text.length).toBeGreaterThanOrEqual(8);
    await expect(page.locator('#pwgen-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#pwgen-use-btn')).toContainText('Usar');
    // «Códigos 2FA»
    await page.evaluate(() => { window.__nat.go = 'totp'; avNativeGo(); });
    await expect.poll(() => page.evaluate(() => avCurTab)).toBe('totp');
    // partilhar: qualquer app Android consegue — nada entra sem a pessoa ver e confirmar
    await page.evaluate(() => { window.__cf = []; window.__conf = window.avConfirm; window.avConfirm = m => { __cf.push(m); return Promise.resolve(false); }; });
    await page.evaluate(() => { window.__nat.share = { title: '', text: '', files: [{ name: 'falso.pdf', type: 'application/pdf', data: '%PDF-1.4 x' }], skipped: 1 }; avNativeGo(); });
    await expect.poll(async () => (await calls(page, 'shareDone')).length).toBe(1);
    await expect(page.locator('#toast')).toContainText('nada foi guardado');
    expect(await page.evaluate(() => { window.avConfirm = window.__conf; return __cf.join(''); })).toContain('falso.pdf');
    expect(await page.evaluate(() => documents.length)).toBe(0);
    // partilhar um PDF → Documentos (um ficheiro de cada vez pela ponte)
    await page.evaluate(() => { window.__nat.share = { title: '', text: '', files: [{ name: 'fatura.pdf', type: 'application/pdf', data: '%PDF-1.4 teste' }], skipped: 1 }; avNativeGo(); });
    await expect.poll(() => page.evaluate(() => documents.length)).toBe(1);
    expect(await page.evaluate(() => ({ t: documents[0].title, type: documents[0].file.type, size: documents[0].file.size }))).toEqual({ t: 'fatura', type: 'application/pdf', size: 14 });
    await expect.poll(async () => (await calls(page, 'shareDone')).length).toBe(2);
    await expect(page.locator('#toast')).toContainText('ficaram de fora', { timeout: 9000 });
    // partilhar texto → nota
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); window.__nat.share = { title: 'Receita', text: 'Bolo de laranja', files: [] }; avNativeGo(); });
    await expect.poll(() => page.evaluate(() => notes.some(n => n.title === 'Receita' && n.body === 'Bolo de laranja'))).toBe(true);
    // botão das definições rápidas
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); openSettings(); switchSettingsTab('entrar'); });
    await page.locator('#s-tile-add').click();
    await expect(page.locator('#toast')).toContainText('definições rápidas');
    // bloquear avisa o Android (o botão rápido passa a «Bloqueado»); um atalho com o cofre fechado fica à espera
    await page.evaluate(() => lockApp());
    expect((await calls(page, 'appState')).at(-1)).toEqual({ unlocked: false });
    await page.evaluate(() => { window.__nat.go = 'cal'; return avNativeGo(); });
    expect(await page.evaluate(() => pendingGo)).toBe('cal');
  });

  test('caixa de entrada: um toque em «Guardar» e a conta entra sozinha no cofre', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { vault.push({ id: 'p1', name: 'PayPal', user: 'ana@x.pt', pw: 'velha', url: 'https://www.paypal.com' }); openSettings(); switchSettingsTab('preencher'); });
    await page.locator('#s-af-on').click();
    // a chave privada fica dentro do cofre; a pública só vai para o telemóvel depois de o cofre estar gravado
    await expect.poll(() => page.evaluate(() => !!(payloadExtras.afInbox && payloadExtras.afInbox.pub && payloadExtras.afInbox.priv))).toBe(true);
    expect(await page.evaluate(() => vaultPayload().afInbox.priv.length > 1000)).toBe(true);
    await page.evaluate(() => { hasUnsaved = false; markSaved(); });
    await expect.poll(async () => (await calls(page, 'afInbox')).length).toBe(1);
    const pub = (await calls(page, 'afInbox'))[0].pub;
    expect(pub).toBe(await page.evaluate(() => payloadExtras.afInbox.pub));
    // gravar outra vez ou a abertura atrasada do cofre não voltam a entregar a mesma chave
    await page.evaluate(async () => { await avAfInboxEnsure(); hasUnsaved = false; markSaved(); });
    await page.waitForTimeout(100);
    expect((await calls(page, 'afInbox')).length).toBe(1);
    // duas contas guardadas noutras apps/sites: uma nova, e a do PayPal com password nova
    const nova = await sealInbox(pub, { user: 'eu@loja.pt', password: 'N0va!Pw', domain: 'www.loja.pt', pkg: 'com.android.chrome', label: 'www.loja.pt', browser: true, at: 1 })(page);
    const pp = await sealInbox(pub, { user: 'ana@x.pt', password: 'Outra#2', domain: 'login.paypal.com', site: 'paypal.com', pkg: 'com.android.chrome', label: 'login.paypal.com', browser: true, at: 2 })(page);
    const app = await sealInbox(pub, { user: '123', password: '456', domain: '', pkg: 'pt.cgd.caixadirecta', label: 'Caixadirecta', browser: false, at: 3 })(page);
    // v13.9: uma app que se chama «PayPal» não substitui a password da conta PayPal (não está associada a ela)…
    const fake = await sealInbox(pub, { user: 'ana@x.pt', password: 'Roubada!1', domain: '', pkg: 'com.falso.paypal', label: 'PayPal', browser: false, at: 4 })(page);
    // …e um site parecido (outro domínio registável) também não
    const phish = await sealInbox(pub, { user: 'ana@x.pt', password: 'Roubada!2', domain: 'paypal.com.conta-segura.net', site: 'conta-segura.net', pkg: 'com.android.chrome', label: 'paypal.com.conta-segura.net', browser: true, at: 5 })(page);
    await page.evaluate(([a, b, c, d, e]) => {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
      window.__nat.inbox = [{ name: '1765000000001-0000000a.json', data: a }, { name: '1765000000002-0000000b.json', data: b }, { name: '1765000000003-0000000c.json', data: c }, { name: '1765000000004-0000000d.json', data: '{"v":1,"k":"AA==","iv":"AA==","d":"AA=="}' },
        { name: '1765000000006-0000000f.json', data: d }, { name: '1765000000007-00000010.json', data: e }];
      avNativeGo();
    }, [nova, pp, app, fake, phish]);
    await expect.poll(() => page.evaluate(() => vault.length)).toBe(5);
    const r = await page.evaluate(() => ({
      loja: vault.find(v => v.name === 'loja.pt'), pp: vault.find(v => v.id === 'p1'), cgd: vault.find(v => v.name === 'Caixadirecta'),
      fake: vault.find(v => v.pw === 'Roubada!1'), phish: vault.find(v => v.pw === 'Roubada!2'),
    }));
    expect(r.loja).toMatchObject({ user: 'eu@loja.pt', pw: 'N0va!Pw', url: 'https://loja.pt', cat: 'outro', archived: false });
    expect(r.pp).toMatchObject({ pw: 'Outra#2', pwHistory: ['velha'] });
    expect(r.cgd).toMatchObject({ user: '123', pw: '456', url: '' });
    expect(r.fake).toMatchObject({ name: 'PayPal', user: 'ana@x.pt' });
    expect(r.fake.id).not.toBe('p1');
    expect(r.phish).toMatchObject({ url: 'https://paypal.com.conta-segura.net' });
    expect((await calls(page, 'afLink')).map(c => c.key)).toEqual(['app:pt.cgd.caixadirecta', 'app:com.falso.paypal']);
    await expect(page.locator('#av-nudge')).toContainText('Guardei 5 contas');
    // só saem do telemóvel depois de o cofre estar gravado; a que não abre (de outro cofre) fica à espera
    expect(await page.evaluate(() => (window.__nat.inboxDone || []).length)).toBe(0);
    await page.evaluate(() => { hasUnsaved = false; markSaved(); });
    await expect.poll(() => page.evaluate(() => (window.__nat.inbox || []).map(i => i.name))).toEqual(['1765000000004-0000000d.json']);
    // password mudada na app do banco (já associada à conta): essa sim é atualizada
    const cgd2 = await sealInbox(pub, { user: '123', password: '789', domain: '', pkg: 'pt.cgd.caixadirecta', label: 'Caixadirecta', browser: false, at: 8 })(page);
    await page.evaluate(d => { window.__nat.inbox = [{ name: '1765000000008-00000011.json', data: d }]; avNativeGo(); }, cgd2);
    await expect.poll(() => page.evaluate(() => vault.find(v => v.name === 'Caixadirecta').pw)).toBe('789');
    expect(await page.evaluate(() => ({ n: vault.length, h: vault.find(v => v.name === 'Caixadirecta').pwHistory }))).toEqual({ n: 5, h: ['456'] });
    await page.evaluate(() => { hasUnsaved = false; markSaved(); });
    await expect.poll(() => page.evaluate(() => (window.__nat.inbox || []).length)).toBe(0);
    // outra vez a mesma conta: não duplica
    const again = await sealInbox(pub, { user: 'eu@loja.pt', password: 'N0va!Pw', domain: 'loja.pt', pkg: 'com.android.chrome', label: 'loja.pt', browser: true, at: 5 })(page);
    await page.evaluate(d => { window.__nat.inbox = [{ name: '1765000000005-0000000e.json', data: d }]; avNativeGo(); }, again);
    await expect.poll(() => page.evaluate(() => (window.__nat.inbox || []).length)).toBe(0);
    expect(await page.evaluate(() => vault.length)).toBe(5);
  });

  test('palavra-passe redefinida num site sem campo de utilizador: atualiza a conta que já lá está (v13.22)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      const mk = (id, user, url, pw = 'velha-' + id) => vault.push({ id, name: id, user, pw, url });
      mk('loja', 'ana@x.pt', 'https://www.loja.pt'); mk('g1', 'ana@gmail.com', 'https://google.com'); mk('g2', 'trab@gmail.com', 'https://google.com');
      mk('app1', '123', '');
      window.__nat.links = { 'app:pt.banco': 'app1' };
      const web = (domain, password, site) => avAfApplySaved({ user: '', password, domain, site: site || domain, pkg: 'com.android.chrome', label: domain, browser: true });
      const out = {};
      out.um = (await web('loja.pt', 'Nova!1')).kind;
      out.outraVez = (await web('loja.pt', 'Nova!1')).kind;
      const dois = await web('accounts.google.com', 'Nova!2', 'google.com');
      out.dois = [dois.kind, dois.e.notes];
      const falso = await web('loja.pt.evil.net', 'Roubada!', 'evil.net');
      out.falso = falso.kind;
      out.app = (await avAfApplySaved({ user: '', password: 'Nova!3', pkg: 'pt.banco', label: 'Banco', browser: false })).kind;
      const semLiga = await avAfApplySaved({ user: '', password: 'Nova!4', pkg: 'com.outra', label: 'app1', browser: false });
      out.semLiga = [semLiga.kind, semLiga.e.id !== 'app1'];
      const g = id => vault.find(v => v.id === id);
      out.estado = [g('loja').pw, g('loja').user, g('loja').pwHistory, g('g1').pw, g('g2').pw, g('app1').pw];
      return out;
    });
    expect(r.um).toBe('updated');
    expect(r.outraVez).toBe('same');
    expect(r.dois[0]).toBe('added');   // duas contas do mesmo site: não adivinha qual é
    expect(r.dois[1]).toContain('onde tens 2 contas');
    expect(r.falso).toBe('added');
    expect(r.app).toBe('updated');
    expect(r.semLiga).toEqual(['added', true]);
    expect(r.estado).toEqual(['Nova!1', 'ana@x.pt', ['velha-loja'], 'velha-g1', 'velha-g2', 'Nova!3']);
  });

  test('palavra-passe forte escolhida noutra app: pergunta em que conta a guardar, e nada se perde (v13.22)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      window.__avAskManual = true;
      const mk = (id, name, user, url, x) => vault.push(Object.assign({ id, name, user, pw: 'velha-' + id, url }, x));
      mk('mc', 'SeguroTeste', 'ana@x.pt', ''); mk('g1', 'Google', 'ana@gmail.com', 'https://google.com'); mk('g2', 'Google trabalho', 'trab@gmail.com', 'https://google.com');
      mk('arq', 'SeguroTeste antiga', 'x', '', { archived: true });
      openSettings(); switchSettingsTab('preencher');
    });
    await page.locator('#s-af-on').click();
    await expect.poll(() => page.evaluate(() => !!(payloadExtras.afInbox && payloadExtras.afInbox.pub))).toBe(true);
    const pub = await page.evaluate(() => { hasUnsaved = false; markSaved(); closeSettings(); document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); return payloadExtras.afInbox.pub; });
    const app = (pkg, label, password) => sealInbox(pub, { user: '', password, domain: '', site: '', pkg, label, browser: false, gen: true, at: Date.now() })(page);
    const web = (domain, site, password) => sealInbox(pub, { user: '', password, domain, site, pkg: 'com.android.chrome', label: domain, browser: true, gen: true, at: Date.now() })(page);
    let n = 0;
    const arrive = async (...data) => {
      await page.evaluate(([d, n]) => { window.__nat.inbox = (window.__nat.inbox || []).concat(d.map((data, i) => ({ name: `17650000001${String(n + i).padStart(2, '0')}-0000000a.json`, data }))); AV_AF.genLater = new Set(); avNativeGo(); }, [data, n]);
      n += data.length;
    };
    const waiting = () => page.evaluate(() => (window.__nat.inbox || []).length);
    const ask = page.locator('#av-ask.open'), pick = page.locator('#av-gen-acc');
    const saved = () => page.evaluate(() => { hasUnsaved = false; markSaved(); });
    const pwOf = id => page.evaluate(id => { const v = vault.find(x => x.id === id); return [v.pw, v.pwHistory || null]; }, id);

    // app: a conta com o nome dela já vem escolhida; nada muda antes de dizeres que sim
    await arrive(await app('pt.seguroteste', 'SEGUROTESTE', 'Forte-1'));
    await expect(ask).toContainText('SEGUROTESTE');
    expect(await pick.evaluate(s => s.selectedOptions[0].textContent)).toBe('SeguroTeste · ana@x.pt');
    expect(await pick.evaluate(s => [...s.options].map(o => o.textContent))).toEqual(['SeguroTeste · ana@x.pt', 'Conta nova', 'Google · ana@gmail.com', 'Google trabalho · trab@gmail.com']);
    expect(await pwOf('mc')).toEqual(['velha-mc', null]);
    // tema claro: a janela era escura com texto escuro por cima (todas as perguntas da app usam esta)
    const contrast = await page.evaluate(() => {
      const was = document.documentElement.getAttribute('data-theme'); setTheme('light');
      const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const css = q => getComputedStyle(document.querySelector(q)), bg = lum(css('.av-ask-box').backgroundColor);
      const out = ['#av-ask-t', '#av-ask-p', '#av-ask-no', '#av-ask-extra'].map(q => { const l = lum(css(q).color); return (Math.max(l, bg) + .05) / (Math.min(l, bg) + .05); });
      setTheme(was || 'dark'); return Math.min(...out);
    });
    expect(contrast).toBeGreaterThan(4.5);
    // «Mais tarde»: fica à espera, e volta a perguntar
    await page.locator('#av-ask-no').click();
    await expect(ask).toHaveCount(0);
    expect(await waiting()).toBe(1);
    await arrive();
    await page.locator('#av-ask-ok').click();
    await expect.poll(() => pwOf('mc')).toEqual(['Forte-1', ['velha-mc']]);
    expect(await waiting()).toBe(1);   // só sai do telemóvel depois de o cofre estar gravado
    await saved();
    await expect.poll(waiting).toBe(0);

    // site com duas contas: não adivinha — só deixa guardar depois de escolheres
    await arrive(await web('accounts.google.com', 'google.com', 'Forte-2'));
    await expect(ask).toContainText('accounts.google.com');
    await expect(page.locator('#av-ask-ok')).toBeDisabled();
    await pick.selectOption('g2');
    await page.locator('#av-ask-ok').click();
    await expect.poll(() => pwOf('g2')).toEqual(['Forte-2', ['velha-g2']]);
    expect((await pwOf('g1'))[0]).toBe('velha-g1');
    await saved();

    // um site parecido não traz a conta verdadeira escolhida; «Conta nova» abre o formulário já preenchido
    await arrive(await web('google.com.evil.net', 'evil.net', 'Forte-3'));
    await expect(ask).toContainText('google.com.evil.net');
    expect(await pick.inputValue()).toBe('+');
    await page.locator('#av-ask-ok').click();
    await expect(page.locator('#f-pw')).toHaveValue('Forte-3');
    await expect(page.locator('#f-url')).toHaveValue('https://google.com.evil.net');
    // fechar sem guardar não a perde
    await page.evaluate(() => { window.__avAskManual = false; closeModal(); });
    await expect(page.locator('#modal-overlay.open')).toHaveCount(0);
    expect(await waiting()).toBe(1);
  });

  test('palavra-passe forte: apagar tem «Desfazer», já guardada não pergunta, bloquear fecha a pergunta (v13.22)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__avAskManual = true; vault.push({ id: 'a', name: 'Loja', user: 'u', pw: 'Ja-Guardada', url: 'https://loja.pt' }); openSettings(); switchSettingsTab('preencher'); });
    await page.locator('#s-af-on').click();
    await expect.poll(() => page.evaluate(() => !!(payloadExtras.afInbox && payloadExtras.afInbox.pub))).toBe(true);
    const pub = await page.evaluate(() => { hasUnsaved = false; markSaved(); closeSettings(); document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); return payloadExtras.afInbox.pub; });
    const mk = (password, x) => sealInbox(pub, Object.assign({ user: '', password, domain: 'loja.pt', site: 'loja.pt', pkg: 'com.android.chrome', label: 'loja.pt', browser: true, gen: true, at: Date.now() }, x))(page);
    const put = data => page.evaluate(d => { window.__nat.inbox = d.map((data, i) => ({ name: `176500000020${i}-0000000a.json`, data })); AV_AF.genLater = new Set(); avNativeGo(); }, data);
    const left = () => page.evaluate(() => window.__nat.inbox.length);
    // registo com e-mail: o Android também a guardou, já com o utilizador — entra uma vez só, sem perguntar
    await put([await mk('Forte-9'), await mk('Forte-9', { user: 'novo@x.pt', gen: undefined }), await mk('Ja-Guardada')]);
    await expect.poll(() => page.evaluate(() => vault.filter(v => v.pw === 'Forte-9').map(v => v.user))).toEqual(['novo@x.pt']);
    await page.waitForTimeout(1500);
    await expect(page.locator('#av-ask.open')).toHaveCount(0);
    await page.evaluate(() => { hasUnsaved = false; markSaved(); });
    await expect.poll(left).toBe(0);
    // apagar: durante uns segundos dá para desfazer, e só depois sai do telemóvel
    await put([await mk('Forte-10')]);
    await page.locator('#av-ask-extra').click();
    await expect(page.locator('#av-snack')).toContainText('Palavra-passe apagada');
    expect(await left()).toBe(1);
    await page.locator('#av-snack .av-snack-b').click();
    await expect(page.locator('#av-ask.open')).toContainText('loja.pt');
    await page.locator('#av-ask-extra').click();
    await expect.poll(left, { timeout: 10_000 }).toBe(0);
    // bloquear com a pergunta aberta: fecha-se (mostra nomes de contas) e não apaga nada
    await put([await mk('Forte-11')]);
    await expect(page.locator('#av-ask.open')).toBeVisible();
    await page.evaluate(() => lockApp());
    await expect(page.locator('#av-ask.open')).toHaveCount(0);
    expect(await left()).toBe(1);
  });

  test('gravar à mão na app: nunca num ficheiro .vault, mesmo que o motor de browser o permita (v13.23)', async ({ page }) => {
    // telemóvel recente: o motor de browser tem o acesso a ficheiros, e há um ficheiro escolhido numa versão anterior
    await page.addInitScript(() => {
      window.showOpenFilePicker = window.showOpenFilePicker || (async () => []); window.__picker = 0;
      window.showSaveFilePicker = async () => { window.__picker++; throw new Error('não'); };
    });
    await openApp(page);
    await page.evaluate(async () => { const g = idbGet; idbGet = k => k === 'vaultHandle' ? Promise.resolve({ name: 'antigo.vault', queryPermission: async () => 'prompt', requestPermission: async () => 'denied' }) : g(k); });
    await createVault(page);
    const r = await page.evaluate(async () => {
      window.__avAskManual = true;
      vault.push({ id: 'a', name: 'Loja', user: 'u', pw: 'p' }); markUnsaved();
      await saveFile(); await new Promise(r => setTimeout(r, 300));
      const local = JSON.parse((await localVaultGet()).json);
      return { FSA_OK, picker: window.__picker, handle: vaultFileHandle, ask: avAskOpen(), porGravar: hasUnsaved, downloads: window.__nat.calls.filter(c => c.m === 'saveDownload' && /ciphervault\.vault/.test(c.o.name || '')).length,
        toast: document.getElementById('toast').textContent, nomes: (await decrypt(masterKey, local.payload)).vault.map(v => v.name), aceita: document.getElementById('file-input').getAttribute('accept') };
    });
    expect(r).toEqual({ FSA_OK: false, picker: 0, handle: null, ask: false, porGravar: false, downloads: 0, toast: 'Guardado neste dispositivo ✓', nomes: ['Loja'], aceita: null });
    // ao voltar a abrir, usa o cofre que está na app (não pede o ficheiro antigo)
    await page.evaluate(async () => { lockApp(); pendingVaultFile = null; pendingVaultText = null; await lockDirectInit(); });
    await expect(page.locator('#l-file-name')).toContainText('Cofre guardado neste dispositivo');
    await page.evaluate(async () => { document.getElementById('master-pw').value = 'test-pass-1234'; await submitOpenVault(); });
    await page.waitForFunction(() => !!masterKey && vault.length === 1);
  });

  test('caixa de entrada: app fechada antes de o telemóvel apagar a cópia — a conta não entra outra vez (v13.23)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('preencher'); });
    await page.locator('#s-af-on').click();
    await expect.poll(() => page.evaluate(() => !!(payloadExtras.afInbox && payloadExtras.afInbox.pub))).toBe(true);
    const pub = await page.evaluate(() => { hasUnsaved = false; markSaved(); closeSettings(); return payloadExtras.afInbox.pub; });
    const item = await sealInbox(pub, { user: '', password: 'Nova-1', domain: '', pkg: 'pt.seguroteste.my', label: 'MY SeguroTeste', browser: false, at: 1 })(page);
    const web = await sealInbox(pub, { user: 'eu', password: 'Nova-2', domain: 'loja.pt', site: 'loja.pt', pkg: 'com.android.chrome', label: 'loja.pt', browser: true, at: 2 })(page);
    const arrive = () => page.evaluate(([a, b]) => { window.__nat.inbox = [{ name: '1765000000301-0000000a.json', data: a }, { name: '1765000000302-0000000b.json', data: b }]; return avAfInboxImport(); }, [item, web]);
    await arrive();
    expect(await page.evaluate(() => vault.length)).toBe(2);
    // completa-se o utilizador, grava-se e a app fecha antes de o telemóvel apagar as cópias
    const again = await page.evaluate(async () => {
      vault.find(v => v.name === 'MY SeguroTeste').user = '123456789'; vault.find(v => v.name === 'loja.pt').user = 'eu@loja.pt'; markUnsaved();
      const p = JSON.parse(JSON.stringify(vaultPayload())); AV_AF.inboxDone = []; window.__nat.links = {}; hasUnsaved = false;
      syncApplyData(p); return p.afDone;
    });
    expect(again).toEqual(['1765000000301-0000000a.json', '1765000000302-0000000b.json']);
    await arrive();
    expect(await page.evaluate(() => vault.map(v => v.user).sort())).toEqual(['123456789', 'eu@loja.pt']);
    await expect.poll(() => page.evaluate(() => window.__nat.inbox.length)).toBe(0);
  });

  test('caixa de entrada: o cofre abre o que o código Java cifrou (mesmo formato dos dois lados)', async ({ page }) => {
    await openApp(page);
    const out = await page.evaluate(async v => {
      const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(v.priv), c => c.charCodeAt(0)), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      return avAfInboxOpen(key, v.item);
    }, INBOX_VEC);
    expect(out).toEqual({ user: 'ana@loja.pt', password: 'N0va!Pw çã', domain: 'www.loja.pt', pkg: 'com.android.chrome', label: 'www.loja.pt', browser: true, at: 1 });
  });

  test('botão «voltar» do Android: fecha janelas, volta ao início, 2.º toque sai', async ({ page }) => {
    await openApp(page);
    expect(await page.evaluate(() => avNativeBack())).toBe(false);   // ecrã de entrada: o Android fecha a app
    await createVault(page);
    const r = await page.evaluate(async () => {
      const out = [];
      switchTab('vault'); openModal();
      out.push(avNativeBack(), !!document.querySelector('.modal-overlay.open'));
      out.push(avNativeBack(), avCurTab);
      out.push(avNativeBack(), avNativeBack());
      return out;
    });
    expect(r).toEqual([true, false, true, 'dashboard', true, false]);
  });

  test('Google Drive: autorização pelo Android, token renovado e erro de configuração explicado', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      dCfg('cid', AV_BUILTIN_CID);
      const out = {};
      out.builtin = avBuiltinOk();
      out.t1 = await driveAuth(true);
      out.cached = await driveAuth(false);
      out.t2 = await driveAuth(true, out.t1);
      window.__nat.fail.drive = 'config'; driveToken = null;
      try { await driveAuth(true); } catch (e) { out.err = e.message; }
      return out;
    });
    expect(r).toEqual({ builtin: true, t1: 'tok-1', cached: 'tok-1', t2: 'tok-2', err: 'config' });
    expect((await calls(page, 'driveToken'))[1]).toMatchObject({ invalidate: 'tok-1', interactive: true });
    await expect(page.locator('#toast')).toContainText('credencial «Android»');
  });

  test('Google Drive na app: sem colar credencial — «usar ficheiro existente» vai logo à Drive', async ({ page }) => {
    await page.route('https://www.googleapis.com/drive/v3/files**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: [] }) }));
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('dados'); });
    expect(await page.evaluate(() => dCfg('cid'))).toBe(await page.evaluate(() => AV_BUILTIN_CID));
    await expect(page.locator('#dq-go')).toBeVisible();                 // «Ligar a minha Google Drive»
    await expect(page.locator('#drive-adv .dq-guide')).toBeHidden();  // sem guia de credencial própria
    await expect(page.locator('#drive-cid')).toBeHidden();
    await expect(page.locator('#drive-forget-btn')).toBeHidden();
    await page.evaluate(() => driveOpenLinkPicker());
    await expect(page.locator('#drive-link-list')).toContainText(/Não foi encontrado|ciphervault/);
    expect((await calls(page, 'driveToken')).length).toBeGreaterThan(0);
    await expect(page.locator('#toast')).not.toContainText('Cola a credencial');
  });

  test('versão nova: aviso e instalação pelo Android', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => avAppUpdCheck(true));
    await expect(page.locator('#av-nudge')).toContainText('99.0');
    await page.locator('#av-nudge button', { hasText: 'Atualizar' }).click();
    await expect.poll(async () => (await calls(page, 'installUpdate')).length).toBe(1);
    expect((await calls(page, 'installUpdate'))[0].url).toMatch(/^https:\/\/github\.com\/CipherVault-PT\/CipherVault\/releases\/download\//);
  });

  test('atualizar: MB verdadeiros, cancelar, e falha com «Tentar outra vez»', async ({ page }) => {
    await openApp(page); await createVault(page);
    await page.evaluate(async () => { await avAppUpdCheck(true); avNudgeClose(); window.__nat.upd = { done: 11 * 1048576, total: 22 * 1048576 }; avAppUpdInstall(); avAppUpdInstall(); });
    const f = page.locator('.av-wait.float');
    await expect(f).toContainText('50 % · 11,0 MB de 22,0 MB');
    await expect(f.locator('[role="progressbar"]')).toHaveAttribute('aria-valuenow', '50');
    expect((await calls(page, 'installUpdate')).length).toBe(1);   // um segundo toque não começa outra
    await page.evaluate(() => lockApp()); await expect(f).toBeVisible();   // bloquear o cofre não para a descarga
    await f.locator('button', { hasText: 'Cancelar' }).click();
    await expect(f).toHaveCount(0);
    expect((await calls(page, 'updCancel')).length).toBe(1);
    await page.evaluate(() => { window.__nat.upd = { done: 0, total: 0, err: 'network' }; avAppUpdInstall(); });
    await expect.poll(() => page.evaluate(() => !!window.__nat.upd.go)).toBe(true);
    await page.evaluate(() => window.__nat.upd.go());
    await expect(f).toContainText('Não foi possível descarregar');
    await page.evaluate(() => { window.__nat.upd = null; });
    await f.locator('button', { hasText: 'Tentar outra vez' }).click();
    await expect.poll(async () => (await calls(page, 'installUpdate')).length).toBe(3);
    await expect(f).toContainText('Confirma a instalação no ecrã do Android');   // diz o passo que falta
  });

  test('barra de estado acompanha o tema (claro/escuro)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await expect.poll(async () => (await page.evaluate(() => window.__nat.calls.filter(c => c.plugin === 'SystemBars').map(c => c.o.style))).at(-1)).toBe('DARK');
    await page.evaluate(() => setSkinMode('light'));
    await expect.poll(async () => (await page.evaluate(() => window.__nat.calls.filter(c => c.plugin === 'SystemBars').map(c => c.o.style))).at(-1)).toBe('LIGHT');
  });
});

test.describe('App Android: ecrã de entrada com a impressão digital, no telemóvel', () => {
  test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNative); });

  for (const onde of ['botão', 'joia']) {
    test(`tocar ${onde === 'joia' ? 'na joia' : 'no botão'}: só o pedido da impressão digital, sem caixas nem links por trás (v13.23)`, async ({ page }) => {
      await openApp(page);
      await createVault(page, 'bio-pass-123');
      await page.evaluate(async () => {
        await doBioSetup(); hasUnsaved = true; await saveFile({ auto: true });
        // o pedido do Android fica à espera do dedo até window.__dedo()
        const c = window.Capacitor, np = c.nativePromise;
        c.nativePromise = async (a, m, o) => { if (m === 'bioPrf') { window.__pedidos = (window.__pedidos || 0) + 1; await new Promise(r => (window.__dedo = r)); } return np(a, m, o); };
        lockApp(); pendingVaultFile = null; pendingVaultText = null; await lockDirectInit();
      });
      const btn = page.locator('#lk-swipe');
      await expect(btn).toBeVisible();
      await expect(btn).toHaveAttribute('aria-label', /impressão digital/); await expect(page.locator('#lk-swipe-hint')).toBeVisible();
      await page.waitForTimeout(700);
      const box = await btn.boundingBox();
      if (onde === 'joia') await page.locator('#sk-seal').tap(); else await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(() => page.evaluate(() => window.__pedidos || 0)).toBe(1);
      await page.waitForTimeout(500);
      const tras = await page.evaluate(() => ({
        modo: unlockMode, passo: lockOnPwStep(),
        aVista: ['login-state-initial', 'login-state-new', 'open-step-file', 'master-entry', 'pin-entry', 'l-enter-btn', 'unlock-links', 'start-pw', 'master-pw', 'pin-input'].filter(id => { const e = document.getElementById(id); return e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }),
      }));
      expect(tras).toEqual({ modo: 'bio', passo: true, aVista: [] });
      expect(await page.evaluate(() => window.__pedidos)).toBe(1);
      await page.evaluate(() => window.__dedo());
      await page.waitForFunction(() => !!masterKey);
    });
  }

  test('desistir da impressão digital fica no mesmo ecrã; «Outras formas de entrar» e «Outro cofre» têm sempre volta (v13.23)', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'bio-pass-123');
    await page.evaluate(async () => { await doBioSetup(); await savePinUnlock('482913'); hasUnsaved = true; await saveFile({ auto: true }); window.__nat.fail.bio = 'cancelled'; lockApp(); pendingVaultFile = null; pendingVaultText = null; await lockDirectInit(); });
    await page.waitForTimeout(500);
    const antes = await page.locator('#lk-swipe').boundingBox();
    await page.locator('#lk-swipe').tap();
    await expect(page.locator('#lk-swipe-txt')).toHaveText('Tentar outra vez');
    expect(await page.evaluate(() => unlockMode)).toBe('bio');
    await expect.poll(async () => Math.abs((await page.locator('#lk-swipe').boundingBox()).y - antes.y)).toBeLessThan(3);
    await expect(page.locator('#login-state-initial')).toBeHidden();
    // uma só ligação, que abre a lista
    const more = page.locator('#lk-more'), opts = page.locator('#lk-opts');
    await expect(opts).toBeHidden();
    await more.tap();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(await opts.locator('b').allTextContents()).toEqual(['PIN', 'Palavra-passe mestra', 'Outro cofre']);
    // Outro cofre: o primeiro botão volta ao meu, sem caixas de texto nem dados de exemplo
    await opts.getByText('Outro cofre').tap();
    await expect(page.locator('#login-state-initial .lock-choice:visible .lock-choice-title')).toHaveText(['Voltar ao meu cofre', 'Abrir outro cofre', 'Criar cofre']);
    await expect(page.locator('#login-state-initial input:visible')).toHaveCount(0);
    await expect(page.locator('#l-demo-btn')).toBeHidden();
    await page.locator('#l-back-mine').tap();
    await expect(page.locator('#lk-swipe')).toBeVisible();
    // «voltar» do Android recua um passo de cada vez; no meu cofre fecha a app
    await page.evaluate(() => { lockOtherVault(); return lockMineLinks(); });
    await page.locator('#l-btn-new').tap();
    expect(await page.evaluate(() => avNativeBack())).toBe(true);
    await expect(page.locator('#l-back-mine')).toBeVisible();
    expect(await page.evaluate(() => avNativeBack())).toBe(true);
    await expect(page.locator('#lk-swipe')).toBeVisible();
    await more.tap();
    expect(await page.evaluate(() => avNativeBack())).toBe(true);
    await expect(opts).toBeHidden();
    expect(await page.evaluate(() => avNativeBack())).toBe(false);
    expect(await page.evaluate(() => unlockMode)).toBe('bio');
    // palavra-passe mestra, e de volta à impressão digital
    await more.tap(); await opts.getByText('Palavra-passe mestra').tap();
    await expect(page.locator('#master-pw')).toBeVisible();
    await expect(opts).toBeHidden();
    await more.tap();
    expect(await opts.locator('b').allTextContents()).toEqual(['Impressão digital', 'PIN', 'Outro cofre']);
    await page.locator('#master-pw').fill('bio-pass-123');
    await page.locator('#l-enter-btn').tap();
    await page.waitForFunction(() => !!masterKey);
  });

  test('abrir outro cofre: avisa e guarda antes uma cópia do que cá está (v13.23)', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'meu-cofre-1234');
    const outro = await page.evaluate(async () => {
      window.__avAskManual = true;
      vault.push({ id: 'meu', name: 'Meu', user: '', pw: 'x' }); markUnsaved(); await saveFile({ auto: true });
      const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey('outro-cofre-1', salt, KDF_ITER);
      const f = JSON.stringify(mkContainer({ salt, iter: KDF_ITER }, await encrypt(key, { fmt: 2, vault: [{ id: 'o', name: 'Do outro', pw: 'x', cat: 'outro' }], totp: [] })));
      lockApp(); pendingVaultFile = null; pendingVaultText = null; await lockDirectInit(); lockOtherVault(); startOpenVault();
      return f;
    });
    const abrir = async () => {
      await page.locator('#file-input').setInputFiles({ name: 'outro.vault', mimeType: 'application/octet-stream', buffer: Buffer.from(outro) });
      await page.locator('#master-pw').fill('outro-cofre-1');
      await page.locator('#master-pw').press('Enter');
      await expect(page.locator('#av-ask.open')).toContainText('Abrir outro cofre?');
    };
    const copias = async () => (await calls(page, 'saveDownload')).filter(o => /^ciphervault_anterior_/.test(o.name)).length;
    await abrir();
    await page.locator('#av-ask-no').click();
    expect(await page.evaluate(() => masterKey)).toBeNull();
    expect(await copias()).toBe(0);
    await page.evaluate(() => backToFileStep());
    await abrir();
    await page.locator('#av-ask-ok').click();
    await page.waitForFunction(() => !!masterKey && vault.length === 1 && vault[0].name === 'Do outro');
    await expect.poll(copias).toBe(1);
  });
});

test('no browser nada disto aparece (opção de capturas escondida, sem ponte)', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { openSettings(); switchSettingsTab('preencher'); });
  await expect(page.locator('#s-secure-on')).toBeHidden();
  await expect(page.locator('#s-af-row')).toBeHidden();
  await expect(page.locator('#s-tile-add')).toBeHidden();
  await page.evaluate(() => switchSettingsTab('aurora'));
  await expect(page.locator('#s-ai-sec')).toBeHidden();
  expect(await page.evaluate(() => ({ app: avIsApp(), cls: document.documentElement.classList.contains('av-app') }))).toEqual({ app: false, cls: false });
});

test.describe('App Android: avisos com a app fechada', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(fakeNative);
    await page.addInitScript(() => { try { localStorage.removeItem('av_notif_ask'); } catch (e) {} });
  });

  test('a app pergunta se queres avisos; a lista fica marcada no telemóvel e sai ao desligar', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await expect(page.locator('#av-nudge')).toContainText('avisos no telemóvel', { timeout: 10000 });
    await page.locator('#av-nudge button', { hasText: 'Ativar' }).click();
    await expect.poll(() => page.evaluate(() => notifsOn)).toBe(true);
    await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 10); documents.push({ id: 'd1', title: 'Passaporte', cat: 'pessoal', expiry: d.toISOString().slice(0, 10) }); markUnsaved(); });
    await expect.poll(async () => ((await calls(page, 'remindSet')).at(-1)?.items || []).length, { timeout: 8000 }).toBe(3);
    const items = (await calls(page, 'remindSet')).at(-1).items;
    expect(items.map(i => i.b)).toEqual(['Passaporte · em 7 dias', 'Passaporte · em 2 dias', 'Passaporte · hoje']);
    expect(items[0].t).toBe('Aurora Vault — Validade de documento');
    expect(items.every(i => new Date(i.at).getHours() === 9 && i.k)).toBe(true);
    expect(new Set(items.map(i => i.k)).size).toBe(3);
    // só pergunta uma vez por agora
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('av_notif_ask')).n)).toBe(1);
    await page.evaluate(() => toggleNotifs());
    await expect.poll(async () => (await calls(page, 'remindSet')).at(-1).items.length).toBe(0);
  });
});


test.describe('App Android: IA do telemóvel', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNative); });

  test('o teste mostra o resultado, descarrega o modelo quando falta e não envia nada do cofre', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push({ id: 'x', name: 'Banco secreto', user: 'eu', pw: 'NaoSaiDaqui!9' }); renderAll();
      window.__nat.ai = { status: 'downloadable' };
      openSettings(); switchSettingsTab('aurora');
    });
    await expect(page.locator('#s-ai-sec')).toBeVisible();
    await expect(page.locator('#s-ai-out')).toBeHidden();
    await page.locator('#s-ai-test').click();
    await expect(page.locator('#s-ai-out')).toContainText('ainda não está no telemóvel');
    await expect(page.locator('#s-ai-dl')).toBeVisible();
    // descarregar pede confirmação; recusar não faz nada
    await page.evaluate(() => { window.__asked = 0; window.avConfirm = () => (window.__asked++, Promise.resolve(false)); });
    await page.locator('#s-ai-dl').click();
    expect(await page.evaluate(() => window.__asked)).toBe(1);
    expect((await calls(page, 'aiDownload')).length).toBe(0);
    await page.evaluate(() => { window.avConfirm = () => Promise.resolve(true); });
    await page.locator('#s-ai-dl').click();
    await expect(page.locator('#s-ai-out')).toContainText('Percebeu o pedido');
    await expect(page.locator('#s-ai-out')).toContainText('Modelo: nano-v2');
    await expect(page.locator('#s-ai-out')).toContainText('Resposta em 1,8 s: «ver_password»');
    await expect(page.locator('#s-ai-dl')).toBeHidden();
    // a pergunta é fixa (do lado nativo): para a IA só vai {ask:true}, nunca dados do cofre
    const sent = JSON.stringify([await calls(page, 'aiProbe'), await calls(page, 'aiDownload')]);
    const probes = await calls(page, 'aiProbe');
    expect(probes.filter(o => o.ask === true).length).toBe(2);
    // além do teste, só consultas de estado (ask:false); nada mais segue para o modelo
    expect(probes.every(o => Object.keys(o).length === 1 && typeof o.ask === 'boolean')).toBe(true);
    expect(sent).not.toContain('NaoSaiDaqui');
    // copiar o resultado para mo enviares
    await page.locator('#s-ai-copy').click();
    await expect.poll(async () => ((await calls(page, 'copy')).at(-1) || {}).text || '').toContain('Teste da IA do telemóvel');
    expect((await calls(page, 'copy')).at(-1).text).toContain('Percebeu o pedido');
    // telemóvel sem suporte: explica e mostra o detalhe técnico
    await page.evaluate(() => { window.__nat.ai = { status: 'unavailable', err: 'GenAiException: AICore indisponível' }; });
    await page.locator('#s-ai-test').click();
    await expect(page.locator('#s-ai-out')).toContainText('não deixa outras apps usarem a IA');
    await expect(page.locator('#s-ai-out')).toContainText('Detalhe: GenAiException');
    await expect(page.locator('#s-ai-dl')).toBeHidden();
    // em inglês
    await page.evaluate(() => setLang('en'));
    await expect(page.locator('#s-ai-title')).toHaveText('Phone AI');
    await expect(page.locator('#s-ai-out')).toContainText('does not let other apps use its AI');
  });

  test('durante o download (minutos) «Testar» continua a funcionar e o estado sobrevive ao bloqueio', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.avConfirm = () => Promise.resolve(true); Object.assign(window.__nat, { ai: { status: 'downloadable' }, aiHold: true }); openSettings(); switchSettingsTab('aurora'); });
    await page.locator('#s-ai-test').click();
    await page.locator('#s-ai-dl').click();
    await expect(page.locator('#s-ai-out')).toContainText('O Android está a descarregar o modelo');
    await expect(page.locator('#s-ai-dl')).toBeHidden();
    // um segundo pedido não arranca outro download
    await page.evaluate(() => avAiDownload());
    await expect(page.locator('#toast')).toContainText('Já está a descarregar');
    expect((await calls(page, 'aiDownload')).length).toBe(1);
    // «Testar» não fica preso à espera do download
    await page.evaluate(() => { window.__nat.ai = { status: 'downloading' }; });
    await page.locator('#s-ai-test').click();
    await expect.poll(async () => (await calls(page, 'aiProbe')).filter(o => o.ask).length).toBe(2);
    await expect(page.locator('#s-ai-out')).toContainText('O Android está a descarregar o modelo');
    // o cofre bloqueia e volta a abrir: continua a mostrar que está a descarregar
    await page.evaluate(() => { document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); openSettings(); switchSettingsTab('aurora'); });
    await expect(page.locator('#s-ai-out')).toContainText('O Android está a descarregar o modelo');
    // acaba: o teste corre sozinho
    await page.evaluate(() => window.__nat.aiRelease());
    await expect(page.locator('#s-ai-out')).toContainText('Percebeu o pedido');
    await expect(page.locator('#s-ai-copy')).toBeVisible();
  });
});

test.describe('Aurora com IA do telemóvel (Gemini Nano)', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNative); });
  const SEED = () => {
    vault.push({ id: 'g', name: 'Gmail', user: 'eu@gmail.com', pw: 'Gm#2024abcXY!q', url: 'gmail.com' },
      { id: 's', name: 'Santander', user: '123456', pw: '1234', url: 'santander.pt' });
    subscriptions.push({ id: 'u1', name: 'Spotify', amount: 7.99, cycle: 'monthly', renewDay: '9' });
    renderAll();
    window.openReadMode = () => {}; auroraOpen();
  };
  const ask = (page, q) => page.evaluate(async q => {
    const box = document.getElementById('aurora-msgs'), before = box.children.length;
    AUR.pending = null; aurQuick(q);
    for (let i = 0; i < 40 && AUR_NANO.busy; i++) await new Promise(r => setTimeout(r, 25));
    await new Promise(r => setTimeout(r, 40));
    return { txt: [...box.children].slice(before + 1).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ '), trace: AUR.trace };
  }, q);

  test('interruptor: desligado de início, só aparece com o modelo pronto', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.ai = { status: 'available' }; openSettings(); switchSettingsTab('aurora'); });
    await expect(page.locator('#s-ainano-row')).toBeVisible();
    await expect(page.locator('#s-ainano-off')).toHaveClass(/on/);
    await page.locator('#s-ainano-on').click();
    await expect(page.locator('#s-ainano-on')).toHaveClass(/on/);
    expect(await page.evaluate(() => localStorage.getItem('av_aur_nano'))).toBe('1');
    // telemóvel sem o modelo: não aparece
    await page.evaluate(() => { AV_AI.status = 'unavailable'; avAiRender(); });
    await expect(page.locator('#s-ainano-row')).toBeHidden();
  });

  test('a IA lê primeiro e a Aurora executa — e só recebe a frase', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('av_aur_nano', '1'); } catch (e) {} });
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      window.__nat.ai = { status: 'available' };
      window.__nat.nano = t => ({ answer: /caixa forte/.test(t) ? 'SEGURANCA|' : /gmail/.test(t) ? 'VER_PASSWORD|gmail' : /estado geral/.test(t) ? 'RESUMO|' : /gasolina/.test(t) ? 'GASTOS|' : 'NENHUMA|', ms: 700 });
    });
    await page.evaluate(SEED);
    const r = await ask(page, 'a minha caixa forte está segura');
    expect(r.txt).toContain('Percebi: «tenho palavras-passe fracas»');
    expect(r.txt).toMatch(/palavra-passe fraca[\s\S]*Santander/);
    expect(r.trace).toBe('nano:SEGURANCA>core:aurAudit');
    const g = await ask(page, 'preciso de entrar no gmail');
    expect(g.txt).toMatch(/Percebi: «palavra-passe de gmail»[\s\S]*Gmail[\s\S]*eu@gmail\.com/);
    // para a IA foi só a frase escrita — nem nomes, nem utilizadores, nem passwords do cofre
    expect(await calls(page, 'aiTranslate')).toEqual([{ text: 'a minha caixa forte está segura' }, { text: 'preciso de entrar no gmail' }]);
    // ponto de situação vai direto ao do cofre
    const s = await ask(page, 'blorp zzk estado geral');
    expect(s.trace).toBe('nano:RESUMO>core:direct');
    // a ação da IA não bate certo com a frase (gasolina não são subscrições): responde a Aurora de sempre
    const f = await ask(page, 'quanto gastei de gasolina');
    expect(f.txt).not.toContain('Percebi');
    expect(f.trace).not.toMatch(/^nano:/);
  });

  test('filtro: segredos, dados pessoais e pedidos que mudam dados nunca vão para a IA', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('av_aur_nano', '1'); } catch (e) {} });
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.ai = { status: 'available' }; window.__nat.nano = { answer: 'AJUDA|' }; });
    await page.evaluate(SEED);
    for (const q of ['Aurora, regista este ID e pass: joao.silva@gmail.com Xk9#mP2qLz', 'a minha password é Qw3!rty9Zx', 'o meu nif é 123456789', 'apaga o gmail', 'muda a password do gmail', 'exporta o cofre', 'regista a password do spotify Ab12!cd34xy'])
      await ask(page, q);
    // resposta a uma pergunta da Aurora («Para que serviço?») também fica com a Aurora
    await page.evaluate(() => { AUR.pending = null; });
    await ask(page, 'regista este ID e pass: ana@mail.pt Kp9#mQ2zLx');
    const svc = await page.evaluate(async () => { aurQuick('Netflix'); await new Promise(r => setTimeout(r, 40)); return document.getElementById('aurora-msgs').lastElementChild.innerText; });
    expect(svc).toMatch(/Netflix[\s\S]*ana@mail\.pt[\s\S]*10 caracteres/);
    expect((await calls(page, 'aiTranslate')).length).toBe(0);
    const p = await page.evaluate(() => ['olá, tudo bem?', 'como está o meu cofre', 'password do gmail', 'xk9#mp2qlz', 'ligar 912345678', 'eu@mail.pt', 'abre o Peugeot 208'].map(aurNanoPrivate));
    expect(p).toEqual([false, false, false, true, true, true, false]);
  });

  test('conversa simples com a IA (texto simples, sem marcas)', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('av_aur_nano', '1'); } catch (e) {} });
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.ai = { status: 'available' }; window.__nat.nano = { answer: 'CONVERSA|' }; window.__nat.chat = { answer: 'Olá! Tudo ótimo por aqui <b>😊</b> **Em que posso ajudar?** https://exemplo.pt' }; });
    await page.evaluate(SEED);
    const c = await ask(page, 'olá, tudo bem?');
    expect(c.trace).toBe('nano:CONVERSA');
    expect(c.txt).toContain('Olá! Tudo ótimo por aqui <b>😊</b> Em que posso ajudar?');
    expect(c.txt).not.toContain('https://');
    expect(await page.evaluate(() => document.querySelector('#aurora-msgs .aurora-msg:last-child b'))).toBeNull();
    expect(await calls(page, 'aiChat')).toEqual([{ text: 'olá, tudo bem?' }]);
    // a IA não conseguiu responder: a Aurora cumprimenta como sempre
    await page.evaluate(() => { window.__nat.chat = { err: 'GenAiException' }; });
    const d = await ask(page, 'olá aurora');
    expect(d.txt).toMatch(/Olá! Em que te posso ajudar/);
  });

  test('resposta inválida, nome inventado, ação perigosa ou erro: fica a resposta normal', async ({ page }) => {
    await page.addInitScript(() => { try { localStorage.setItem('av_aur_nano', '1'); } catch (e) {} });
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.ai = { status: 'available' }; });
    await page.evaluate(SEED);
    for (const answer of ['VER_PASSWORD|santander', 'APAGAR|tudo', 'Claro! Aqui está a resposta.', 'ABRIR|', 'NENHUMA|']) {
      await page.evaluate(a => { window.__nat.nano = { answer: a }; }, answer);
      const r = await ask(page, 'zzk blorp');
      expect(r.txt, answer).not.toContain('Percebi');
      expect(r.txt, answer).toMatch(/Não encontrei «zzk blorp»/);
    }
    await page.evaluate(() => { window.__nat.nano = { err: 'GenAiException: busy' }; });
    expect((await ask(page, 'zzk blorp')).txt).toMatch(/Não encontrei/);
    // um pedido novo enquanto a IA pensa: a resposta antiga já não aparece (ficaria fora de ordem)
    await page.evaluate(() => { window.__nat.nano = () => new Promise(r => setTimeout(() => r({ answer: 'SUBSCRICOES|' }), 300)); });
    const late = await page.evaluate(async () => {
      const box = document.getElementById('aurora-msgs'), before = box.children.length;
      aurQuick('zzk blorp'); aurQuick('password do gmail');
      await new Promise(r => setTimeout(r, 600));
      return [...box.children].slice(before).map(m => m.innerText.replace(/\s+/g, ' ')).join(' ‖ ');
    });
    expect(late).toContain('Gmail');
    expect(late).not.toContain('Subscrições');
    // regras do tradutor
    const t = await page.evaluate(() => ({
      ok: aurNanoParse('VER_PASSWORD|Netflix', 'preciso da pass do netflix'),
      quoted: aurNanoParse('```\nCODIGO_2FA | «Google»\n```', 'código do google'),
      invented: aurNanoParse('VER_PASSWORD|santander', 'a pass do banco vermelho'),
      optional: aurNanoParse('WIFI|vizinho', 'qual é a net'),
      long: aurNanoParse('PROCURAR|' + 'a'.repeat(80), 'a'.repeat(80)),
      lower: aurNanoParse('gastos|', 'mensalidades'),
      unsafe: [aurNanoUnsafe('abre apaga tudo'), aurNanoUnsafe('password de netflix'), aurNanoUnsafe('exporta o cofre')],
    }));
    expect(t.ok).toEqual({ id: 'VER_PASSWORD', item: 'Netflix' });
    expect(t.quoted).toEqual({ id: 'CODIGO_2FA', item: 'Google' });
    expect(t.invented).toBeNull();
    expect(t.optional).toEqual({ id: 'WIFI', item: '' });
    expect(t.long).toBeNull();
    expect(t.lower).toEqual({ id: 'GASTOS', item: '' });
    expect(t.unsafe).toEqual([true, false, true]);
  });

  test('opção desligada: a Aurora de sempre, com uma dica (uma vez) se o telemóvel tiver o modelo', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__nat.ai = { status: 'available' }; AV_AI.status = 'available'; });
    await page.evaluate(SEED);
    const a = await ask(page, 'zzk blorp');
    expect(a.txt).toMatch(/Não encontrei[\s\S]*IA do próprio aparelho/);
    const b = await ask(page, 'blorp zzk outra vez');
    expect(b.txt).not.toContain('IA do próprio aparelho');
    expect((await calls(page, 'aiTranslate')).length).toBe(0);
  });

  test('download: progresso em MB, tamanho do modelo e acompanha um download já começado', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      window.avConfirm = () => Promise.resolve(true);
      Object.assign(window.__nat, { ai: { status: 'downloading' }, aiHold: true, dlTotal: 1468006400, dlState: { active: true, total: 1468006400, done: 734003200 } });
      openSettings(); switchSettingsTab('aurora');
    });
    // o Android já estava a descarregar (app fechada e aberta): «Testar» passa a acompanhar, sem perguntar outra vez
    await page.locator('#s-ai-test').click();
    await expect.poll(async () => (await calls(page, 'aiDownload')).length).toBe(1);
    await expect(page.locator('#s-ai-out')).toContainText('700 de 1400 MB (50 %)'.replace('1400', (1400).toLocaleString('pt-PT')));
    await page.evaluate(() => window.__nat.aiRelease());
    await expect(page.locator('#s-ai-out')).toContainText('Percebeu o pedido');
    await expect(page.locator('#s-ai-out')).toContainText('Tamanho do modelo: ' + (1400).toLocaleString('pt-PT') + ' MB');
  });

  test('aviso «IA do telemóvel pronta» abre as definições na IA', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(async () => { window.__nat.go = 'ai'; await avNativeGo(); });
    await expect(page.locator('#s-ai-sec')).toBeVisible({ timeout: 5000 });
  });
});

// o esticar é feito pelo Android por cima da página: nem o browser nem o emulador do CI (Android antigo) o mostram
test('puxar uma página que já chegou ao fim não estica o ecrã: desligado no Android e na página', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  expect(readFileSync('android/app/src/main/java/pt/ciphervault/auroravault/MainActivity.java', 'utf8')).toContain('page.setOverScrollMode(View.OVER_SCROLL_NEVER)');
  await openApp(page); expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)).toBe('none');
});
