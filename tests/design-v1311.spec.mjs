import { test, expect, openApp, createVault, legacyVaultText, openVaultText, confirmIdentity } from './fixtures.mjs';

// v13.11 — correções da revisão de design (Impeccable): perder dados, nota honesta, entrada, datas, pesquisa, mostrar
test.describe('v13.11 — design', () => {
  test('formulário com alterações: Esc/Cancelar perguntam; «Continuar a editar» mantém, «Descartar» fecha; Guardar não pergunta', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { window.__avAskManual = true; openModal(); });
    await page.locator('#modal-cancel-btn').click();                          // sem alterações: fecha logo
    await expect(page.locator('#modal-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#av-ask')).toHaveCount(0);

    await page.evaluate(() => openModal());
    await page.locator('#f-name').fill('Conta importante');
    await page.keyboard.press('Escape');
    await expect(page.locator('#av-ask.open')).toBeVisible();
    await expect(page.locator('#av-ask-no')).toBeFocused();                   // a opção segura tem o foco
    await expect(page.locator('#modal-overlay')).toHaveClass(/open/);
    await page.keyboard.press('Escape');                                      // Esc na pergunta = continuar a editar
    await expect(page.locator('#av-ask.open')).toHaveCount(0);
    await expect(page.locator('#modal-overlay')).toHaveClass(/open/);
    await expect(page.locator('#f-name')).toHaveValue('Conta importante');

    await page.locator('#modal-cancel-btn').click();
    await page.locator('#av-ask-ok').click();                                 // descartar
    await expect(page.locator('#modal-overlay')).not.toHaveClass(/open/);

    await page.evaluate(() => openModal());
    await page.locator('#f-name').fill('Guardada');
    await page.locator('#modal-save-btn').click();
    await expect(page.locator('#modal-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#av-ask.open')).toHaveCount(0);
    expect(await page.evaluate(() => vault.some(v => v.name === 'Guardada'))).toBe(true);
  });

  test('palavra-passe do formulário escondida; mostrar a de uma entrada guardada pede confirmação', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { vault.push({ id: 'e1', name: 'Banco', cat: 'banco', user: 'eu', pw: 'Guardada#1', order: 0 }); AV_CC.authAt = 0; });
    await page.evaluate(() => openModal());
    await expect(page.locator('#f-pw')).toHaveAttribute('type', 'password');
    await page.locator('#f-pw').fill('nova-que-escrevi');
    await page.locator('#f-pw-eye').click();                                  // escrita agora: mostra sem perguntar
    await expect(page.locator('#f-pw')).toHaveAttribute('type', 'text');
    await page.evaluate(() => closeModal(true));
    await page.evaluate(() => openModal('e1'));
    await expect(page.locator('#f-pw')).toHaveAttribute('type', 'password');
    await page.locator('#f-pw-eye').click();
    await expect(page.locator('#av-auth.open')).toBeVisible();
    await confirmIdentity(page);
    await expect(page.locator('#f-pw')).toHaveAttribute('type', 'text');
  });

  test('uma palavra-passe «muito comum» não deixa a nota dizer «Excelente»', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(() => {
      vault.push(
        { id: 'a', name: 'Banco', pw: 'benfica', cat: 'banco' },
        { id: 'b', name: 'Email', pw: 'Xk9!fA2#pQ2-mz', cat: 'email', pwUpdated: Date.now() },
        { id: 'c', name: 'Loja', pw: 'Zt7$wq1!Lp0-kd', cat: 'outro', pwUpdated: Date.now() },
        { id: 'd', name: 'Rede', pw: 'Mn3^vb8&Qe5-rt', cat: 'outro', pwUpdated: Date.now() },
        { id: 'e', name: 'Jogo', pw: 'Hy6*ui4@Ws2-yo', cat: 'jogo', pwUpdated: Date.now() });
      return calcSecurityScore();
    });
    expect(r).toBeLessThanOrEqual(59);
  });

  test('entrada: ficheiro que não é cofre não conta como erro; 5 erros dão uma pausa que sobrevive a recarregar', async ({ page }) => {
    await openApp(page);
    const good = await legacyVaultText(page, 'certa-1234', { vault: [] });
    await openVaultText(page, '{"isto":"não é um cofre"}', 'qualquer');
    await expect(page.locator('#lock-error')).toContainText('não é um cofre');
    expect(await page.evaluate(() => failedAttempts)).toBe(0);

    for (let i = 0; i < 4; i++) await openVaultText(page, good, 'errada-' + i);
    await expect(page.locator('#lock-error')).toHaveText('Palavra-passe errada.');
    await expect(page.locator('#attempts-warn')).toContainText('Falta 1 tentativa');
    await openVaultText(page, good, 'errada-5');
    await expect(page.locator('#attempts-warn')).toContainText('Tenta outra vez daqui a 0:');
    expect(await page.evaluate(() => lockedOut)).toBe(true);
    await expect(page.locator('#attempts-warn')).not.toContainText('Recarrega');

    await page.reload();
    await page.waitForFunction(() => typeof submitOpenVault === 'function');
    expect(await page.evaluate(() => lockedOut)).toBe(true);                 // recarregar já não repõe as tentativas
    await expect(page.locator('#attempts-warn')).toContainText('Tenta outra vez daqui a');

    await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('av_lockwait')); o.until = Date.now() - 1; localStorage.setItem('av_lockwait', JSON.stringify(o)); avLwTick(); });
    expect(await page.evaluate(() => lockedOut)).toBe(false);
    await openVaultText(page, good, 'certa-1234');
    await page.waitForFunction(() => !!masterKey);
    expect(await page.evaluate(() => localStorage.getItem('av_lockwait'))).toBeNull();
  });

  test('criar cofre: o primeiro passo já exige 12 caracteres e mostra a regra', async ({ page }) => {
    await openApp(page);
    await page.locator('[data-act="lockStartNew"]').click();
    await page.locator('#new-pw1').fill('curta');
    await page.locator('#new-pw2').fill('curta');
    await page.locator('#new-pw2').press('Enter');
    await expect(page.locator('#lock-error')).toContainText('12 caracteres');
    expect(await page.evaluate(() => masterKey)).toBeNull();
    await page.locator('#new-pw1').fill('x');                                // escrever limpa o erro
    await expect(page.locator('#lock-error')).toBeEmpty();
  });

  test('validades: dias de calendário, «Expira hoje» no último dia, e o mesmo número em todo o lado', async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(() => {
      const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      return [getExpiryStatus(iso(0)).label, getExpiryStatus(iso(1)).label, getExpiryStatus(iso(20)).label, getExpiryStatus(iso(-1)).label, getExpiryStatus(iso(20)).days === calDaysUntil(new Date(iso(20) + 'T00:00:00'))];
    });
    expect(r).toEqual(['Expira hoje', 'Expira em 1 dia', 'Expira em 20 dias', 'Expirado', true]);
  });

  test('pesquisa sem acentos, caixa «Procurar no cofre» e códigos 2FA nos resultados', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push({ id: 'f1', name: 'Portal das Finanças', cat: 'outro', user: 'nif', pw: 'Abc#12345xyz', order: 0 },
                 { id: 'f2', name: 'Gmail', cat: 'email', user: 'eu', pw: 'Abc#12345xyw', order: 1 });
      totp.push({ id: 't1', name: 'Finanças', account: 'eu', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30 });
      renderAll(); switchTab('vault');
    });
    await page.locator('#vault-find').fill('financas');
    await expect(page.locator('#cards-grid')).toContainText('Portal das Finanças');
    await expect(page.locator('#cards-grid')).not.toContainText('Gmail');
    await page.locator('#vault-find').press('Escape');
    await expect(page.locator('#vault-find')).toHaveValue('');
    await page.evaluate(() => { const si = document.getElementById('search-input'); si.value = 'FINANCAS'; gsRun(); });
    const res = page.locator('#global-search-results');
    await expect(res).toContainText('Portal das Finanças');
    await expect(res).toContainText('2FA (1)');
    await expect(res.locator('[data-act="copyTotpCode"]')).toHaveCount(1);
  });

  test('ao abrir o cofre aparece no máximo uma mensagem; avisos de segurança passam à frente', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(() => { AV_BOOT.at = Date.now(); AV_BOOT.used = false; return [avBootSlot(), avBootSlot(), avBootSlot(true)]; });
    expect(r).toEqual([true, false, true]);
  });

  test('selo exato: «só neste dispositivo» sem Drive, «cópia no Drive» com ele ligado', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#lnav-offline')).toHaveText('Só neste dispositivo');
    await page.evaluate(() => { dCfg('cid', 'x.apps.googleusercontent.com'); dCfg('on', '1'); });
    await expect(page.locator('#lnav-offline')).toHaveText('Encriptado · cópia no Drive');
    await expect(page.locator('#lock-encrypt-txt')).toContainText('cópia encriptada');
    await page.evaluate(() => { dCfg('on', null); dCfg('cid', null); });
    await expect(page.locator('#lnav-offline')).toHaveText('Só neste dispositivo');
  });

  test('convite da proteção 2FA: «Agora não» passa-o para uma linha por baixo dos códigos', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { totp.push({ id: 't1', name: 'Conta', account: 'eu', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30 }); switchTab('totp'); renderTotp(); });
    await expect(page.locator('#totp-setup')).toBeVisible();
    await page.locator('#t2-later-btn').click();
    await expect(page.locator('#totp-setup')).toHaveClass(/t2-later/);
    expect(await page.evaluate(() => document.getElementById('totp-grid').nextElementSibling?.id)).toBe('totp-setup');
  });
});
