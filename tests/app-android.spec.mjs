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
    installUpdate: async () => ({ started: true }),
  };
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
const calls = (page, m) => page.evaluate(m => window.__nat.calls.filter(c => c.m === m).map(c => c.o), m);

test.describe('App Android (ponte nativa simulada)', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNative); });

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
    await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); });
    await expect(page.locator('#s-secure-on')).toBeVisible();
    await expect(page.locator('#s-secure-on')).toHaveClass(/\bon\b/);
    await page.locator('#s-secure-off').click();
    expect((await calls(page, 'setSecure')).at(-1)).toEqual({ on: false });
    await expect(page.locator('#s-secure-off')).toHaveClass(/\bon\b/);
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
    const sent = await calls(page, 'notification');
    expect(sent.length).toBeGreaterThan(0);
    expect(sent[0].body).toContain('Passaporte');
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
    await expect(page.locator('#drive-quick .dq-guide')).toBeHidden();  // sem guia de credencial própria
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

  test('barra de estado acompanha o tema (claro/escuro)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await expect.poll(async () => (await page.evaluate(() => window.__nat.calls.filter(c => c.plugin === 'SystemBars').map(c => c.o.style))).at(-1)).toBe('DARK');
    await page.evaluate(() => applyThemePreset('papel'));
    await expect.poll(async () => (await page.evaluate(() => window.__nat.calls.filter(c => c.plugin === 'SystemBars').map(c => c.o.style))).at(-1)).toBe('LIGHT');
  });
});

test('no browser nada disto aparece (opção de capturas escondida, sem ponte)', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); });
  await expect(page.locator('#s-secure-on')).toBeHidden();
  expect(await page.evaluate(() => ({ app: avIsApp(), cls: document.documentElement.classList.contains('av-app') }))).toEqual({ app: false, cls: false });
});
