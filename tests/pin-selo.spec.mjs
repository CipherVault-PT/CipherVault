import { test, expect, openApp, createVault } from './fixtures.mjs';

// Auditoria (v13.9): o registo do PIN guarda a palavra-passe mestra cifrada com um PIN de 6 dígitos.
test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

test('browser: o registo do PIN vai selado com uma chave do browser que não se exporta', async ({ page }) => {
  const r = await page.evaluate(async () => {
    await savePinUnlock('482915');
    const rec = await idbGet('qu_pin'), dk = await idbGet('qu_dk');
    let exported = true; try { await crypto.subtle.exportKey('raw', dk); } catch (e) { exported = false; }
    const ok = (await tryPin('482915')).pw === masterPwRaw;
    await idbDel('qu_dk'); // sem a chave do browser (registo levado para outro sítio): o registo não serve
    const gone = await tryPin('482915');
    return { sealed: !!rec.bs && !rec.iv && !rec.wrapped, exported, ok, gone: !!gone.gone, left: !!(await idbGet('qu_pin')) };
  });
  expect(r).toEqual({ sealed: true, exported: false, ok: true, gone: true, left: false });
});

test('registos antigos (sem selo) continuam a abrir e ficam selados no primeiro PIN certo', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await pinKeyFrom('482915', salt), w = await wrapSecret(key, quickSecret());
    await idbSet('qu_pin', { salt: bytesToArr(salt), iv: w.iv, wrapped: w.wrapped, tries: 0, len: 6, expiresAt: Date.now() + 864e5 });
    const ok = (await tryPin('482915')).pw === masterPwRaw, rec = await idbGet('qu_pin');
    // e o PIN do cofre 2FA igual
    await setup2faVault('730461');
    const t2 = await idbGet('t2_pin'), inner = await pinOpen(t2); pinPut(t2, inner); await idbSet('t2_pin', t2);
    lock2faVault();
    const ok2 = (await open2faWithPin('730461')).ok, t2b = await idbGet('t2_pin');
    return { ok, sealed: !!rec.bs && !rec.iv, ok2, sealed2: !!t2b.bs && !t2b.iv };
  });
  expect(r).toEqual({ ok: true, sealed: true, ok2: true, sealed2: true });
});

test('ativar o PIN pede a palavra-passe mestra (e não aceita o PIN como prova)', async ({ page }) => {
  await page.evaluate(async () => { await savePinUnlock('482915'); avMasterAt = 0; AV_CC.authAt = 0; openSettings(); switchSettingsTab('seguranca'); openPinSetup(); });
  await page.fill('#ps-pin1', '730461'); await page.fill('#ps-pin2', '730461');
  await page.locator('#ps-ok-btn').click();
  await expect(page.locator('#av-auth')).toHaveClass(/open/);
  await expect(page.locator('#av-auth .av-auth-alt button')).toHaveCount(0); // nada de «Usar PIN» nem impressão digital
  await page.fill('#av-auth-in', 'errada'); await page.locator('#av-auth-go').click();
  await expect(page.locator('#av-auth-err')).toContainText('errada');
  await page.fill('#av-auth-in', 'test-pass-1234'); await page.locator('#av-auth-go').click();
  await expect(page.locator('#pinsetup-overlay')).not.toHaveClass(/open/);
  expect(await page.evaluate(async () => (await tryPin('730461')).pw === masterPwRaw)).toBe(true);
});

test('cancelar a confirmação não muda o PIN; alargar a validade também pede a palavra-passe', async ({ page }) => {
  await page.evaluate(async () => { await savePinUnlock('482915'); avMasterAt = 0; openPinSetup(); });
  await page.fill('#ps-pin1', '730461'); await page.fill('#ps-pin2', '730461');
  await page.locator('#ps-ok-btn').click();
  await page.locator('#av-auth .av-auth-x').click();
  expect(await page.evaluate(async () => (await tryPin('482915')).pw === masterPwRaw)).toBe(true);
  await page.evaluate(() => { closePinSetup(); localStorage.setItem('cv_pin_days', '7'); setPinDuration('never'); });
  await expect(page.locator('#av-auth')).toHaveClass(/open/);
  await page.locator('#av-auth .av-auth-x').click();
  expect(await page.evaluate(() => localStorage.getItem('cv_pin_days'))).toBe('7');
  await page.evaluate(() => setPinDuration('1')); // encurtar não pede nada
  expect(await page.evaluate(() => localStorage.getItem('cv_pin_days'))).toBe('1');
});

test('logo a seguir a escrever a palavra-passe mestra não volta a pedi-la', async ({ page }) => {
  await page.evaluate(() => openPinSetup());
  await page.fill('#ps-pin1', '730461'); await page.fill('#ps-pin2', '730461');
  await page.locator('#ps-ok-btn').click();
  await expect(page.locator('#pinsetup-overlay')).not.toHaveClass(/open/);
  await expect(page.locator('#av-auth.open')).toHaveCount(0);
  expect(await page.evaluate(async () => (await tryPin('730461')).pw === masterPwRaw)).toBe(true);
});

test('«Esquecer» apaga também o PIN e a biometria deste dispositivo', async ({ page }) => {
  const r = await page.evaluate(async () => {
    await savePinUnlock('482915');
    await idbSet('qu_bio', { credId: [1], salt: [2], iv: 'a', wrapped: 'b' });
    await setup2faVault('730461');
    await forgetLastVault();
    lock2faVault();
    // o PIN do cofre 2FA (chave 2FA, não a palavra-passe mestra) continua a funcionar
    return { pin: !!(await idbGet('qu_pin')), bio: !!(await idbGet('qu_bio')), t2: (await open2faWithPin('730461')).ok === true };
  });
  expect(r).toEqual({ pin: false, bio: false, t2: true });
});
