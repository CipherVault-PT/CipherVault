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
