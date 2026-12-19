import { test, expect, openApp, createVault } from './fixtures.mjs';

// Auditoria de login e autenticação (v13.16): regra da palavra-passe mestra e acesso do Drive revogado ao desligar
test.describe('palavra-passe mestra', () => {
  test('cofre novo: recusa curtas e óbvias (mesmo com números e símbolos), aceita uma frase', async ({ page }) => {
    await openApp(page);
    const tryNew = pw => page.evaluate(async pw => {
      startNewVault();
      document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = pw;
      await submitNewVault();
      return { open: !!masterKey, msg: document.getElementById('lock-error').textContent };
    }, pw);
    expect(await tryNew('curtinha-1')).toEqual({ open: false, msg: expect.stringMatching(/12 caracteres/) });
    for (const weak of ['Password123!', 'benfica1904!!', 'qwertyuiop12', '123456789012', 'aaaaaaaaaaaa', 'auroravault2026'])
      expect(await tryNew(weak), weak).toEqual({ open: false, msg: expect.stringMatching(/fácil de adivinhar/) });
    expect((await tryNew('gato-azul-come-pão')).open).toBe(true);
  });

  test('mudar a palavra-passe: a nova segue a mesma regra; a antiga fica até haver uma boa', async ({ page }) => {
    await openApp(page);
    await createVault(page, 'cofre-de-teste-77');
    const change = np => page.evaluate(async np => {
      openChangePwModal();
      document.getElementById('cp-current').value = 'cofre-de-teste-77';
      document.getElementById('cp-new').value = document.getElementById('cp-confirm').value = np;
      downloadVault = () => {};
      await changeMasterPw();
      return { msg: document.getElementById('cp-error').textContent, pw: masterPwRaw };
    }, np);
    expect(await change('iloveyou2024')).toEqual({ msg: expect.stringMatching(/fácil de adivinhar/), pw: 'cofre-de-teste-77' });
    expect((await change('O meu cão Tejo 2019')).pw).toBe('O meu cão Tejo 2019');
  });
});

test('desligar o Drive revoga o acesso na Google (não fica válido até expirar)', async ({ page }) => {
  let revoked = null;
  await page.route('https://oauth2.googleapis.com/revoke', r => { revoked = { method: r.request().method(), body: r.request().postData() }; r.fulfill({ status: 200, body: '' }); });
  await openApp(page);
  await createVault(page);
  await page.evaluate(async () => { dCfg('cid', 'x.apps.googleusercontent.com'); driveToken = 'tok-123'; driveTokenExp = Date.now() + 3600e3; await driveForget(); });
  await expect.poll(() => revoked).toEqual({ method: 'POST', body: 'token=tok-123' });
  expect(await page.evaluate(() => driveToken)).toBeNull();
});

test('endereços das contas: só abrem http(s), mailto, tel e sms — também pela Aurora', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => ['gmail.com', 'HTTPS://x.pt', 'mailto:a@b.pt', 'javascript:alert(1)', 'data:text/html,x', 'intent://scan/#Intent;package=com.x;end', 'content://com.x/f', 'file:///etc/passwd', 'localhost:8080'].map(siteHref));
  expect(r).toEqual(['https://gmail.com', 'HTTPS://x.pt', 'mailto:a@b.pt', '', '', '', '', '', 'https://localhost:8080']);
  await createVault(page);
  const opened = await page.evaluate(async () => {
    const urls = []; window.open = u => { urls.push(u); return null; };
    vault.push({ id: 'u1', name: 'Malandro', user: 'x', pw: 'y', url: 'intent://evil/#Intent;end', cat: 'outro', created: Date.now(), updated: Date.now() });
    vault.push({ id: 'u2', name: 'Bom', user: 'x', pw: 'y', url: 'exemplo.pt', cat: 'outro', created: Date.now(), updated: Date.now() });
    renderAll(); auroraOpen();
    for (const n of ['Malandro', 'Bom']) { aurCore('abre o site ' + n); await new Promise(r => setTimeout(r, 150)); const chip = [...document.querySelectorAll('#aurora-panel button, #aurora-panel .aur-chip')].find(b => /Abrir o site|Open the site/.test(b.textContent)); if (chip) chip.click(); await new Promise(r => setTimeout(r, 100)); }
    return urls;
  });
  expect(opened.some(u => /^intent:/i.test(u))).toBe(false);
  expect(opened).toContain('https://exemplo.pt');   // o atalho funciona para um endereço normal
});

test('ficheiro com chave «__proto__» não muda o protótipo dos dados da app', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(async () => {
    const data = JSON.parse('{"fmt":2,"vault":[],"__proto__":{"aurMem":{"words":{"banco":"X"}},"polluted":1},"extra":5}');
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey('cofre-proto-123', salt, KDF_ITER);
    startOpenVault(); pendingVaultText = JSON.stringify(mkContainer({ salt, iter: KDF_ITER }, await encrypt(key, data)));
    document.getElementById('master-pw').value = 'cofre-proto-123'; await submitOpenVault();
    return { open: !!masterKey, proto: Object.getPrototypeOf(payloadExtras) === Object.prototype, polluted: payloadExtras.polluted, extra: payloadExtras.extra, global: ({}).polluted };
  });
  expect(r).toEqual({ open: true, proto: true, polluted: undefined, extra: 5, global: undefined });
});
