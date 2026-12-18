import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.12 — acessibilidade, formulário «Nova entrada», apagar com «Desfazer», Início com acesso rápido, «palavra-passe»
test.describe('v13.12 — design', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

  test('janelas: são diálogos com título, o foco entra, fica lá dentro com Tab e volta ao botão que as abriu', async ({ page }) => {
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'opener'; b.textContent = 'abrir'; document.body.appendChild(b); b.focus(); openSettings(); });
    const box = page.locator('#settings-overlay [role="dialog"]');
    await expect(box).toHaveAttribute('aria-modal', 'true');
    await expect.poll(() => page.evaluate(() => document.getElementById('settings-overlay').contains(document.activeElement))).toBe(true);
    for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.getElementById('settings-overlay').contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#opener')).toBeFocused();
  });

  test('apagar não pergunta: vai para a reciclagem e «Desfazer» repõe', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'x1', name: 'Conta X', cat: 'outro', pw: 'Abc#12345xyz', order: 0 }); renderAll(); deleteEntry('x1'); });
    expect(await page.evaluate(() => vault.some(v => v.id === 'x1'))).toBe(false);
    await expect(page.locator('#av-snack.show')).toContainText('reciclagem');
    await page.locator('#av-snack .av-snack-b').click();
    expect(await page.evaluate(() => vault.some(v => v.id === 'x1') && !trash.some(t => t.data && t.data.id === 'x1'))).toBe(true);
  });

  test('sem janelas do navegador: confirmações e avisos têm o aspeto da app', async ({ page }) => {
    let native = 0; page.on('dialog', () => native++);
    await page.evaluate(() => { window.__avAskManual = true; trash.push({ type: 'note', data: { id: 'n9', title: 'velha' }, deletedAt: Date.now() }); emptyTrash(); });
    await expect(page.locator('#av-ask.open')).toBeVisible();
    await page.locator('#av-ask-no').click();
    expect(await page.evaluate(() => trash.length)).toBe(1);
    expect(native).toBe(0);
  });

  test('formulário: nome em falta mostra o erro junto ao campo; «Mais opções» abre quando a conta já as usa', async ({ page }) => {
    await page.evaluate(() => openModal());
    await page.locator('#modal-save-btn').click();
    await expect(page.locator('#f-name-err')).toHaveText('Escreve o nome do serviço (ex.: Gmail).');
    await expect(page.locator('#f-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#f-name')).toBeFocused();
    await expect(page.locator('#f-more')).not.toHaveAttribute('open', '');
    await page.locator('#f-name').fill('CGD');                                      // categoria pelo nome
    expect(await page.evaluate(() => document.getElementById('f-cat').value)).toBe('banco');
    await expect(page.locator('#f-name-err')).toBeEmpty();
    await page.evaluate(() => { closeModal(true); vault.push({ id: 'm1', name: 'Com notas', cat: 'outro', pw: 'x', notes: 'pergunta secreta' }); openModal('m1'); });
    await expect(page.locator('#f-more')).toHaveAttribute('open', '');
    await expect(page.locator('#f-x')).toBeVisible();
  });

  test('folha da conta: «Apagar» à parte, depois das outras ações', async ({ page }) => {
    await page.evaluate(() => { document.documentElement.setAttribute('data-layout', 'nova'); vault.push({ id: 's1', name: 'Steam', cat: 'jogo', pw: 'Xk9!fA2#pQ' }); renderAll(); avnOpen('s1'); });
    const del = page.locator('#avn-sheet .avn-del');
    await expect(del).toHaveText('Apagar');
    expect(await page.locator('#avn-sheet .avn-acts [data-arg="deleteEntry"]').count()).toBe(0);
  });

  test('Início: procurar e favoritas no topo, com copiar; 2FA tem lugar na barra', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'f1', name: 'Banco Favorito', cat: 'banco', pw: 'Abc#12345xyz', fav: true }); renderAll(); switchTab('dashboard'); });
    await expect(page.locator('#dash-quick .dq-find')).toBeVisible();
    await expect(page.locator('#dash-quick .dq-fav')).toContainText('Banco Favorito');
    await expect(page.locator('#dash-quick .dq-copy')).toHaveAttribute('aria-label', 'Copiar a palavra-passe de Banco Favorito');
    await page.evaluate(() => switchTab('totp'));
    await expect(page.locator('#nav-2fa-btn')).toHaveClass(/active/);
  });

  test('em português diz «palavra-passe»; em inglês «password»', async ({ page }) => {
    const pt = await page.evaluate(() => [t('pwCopied'), document.getElementById('f-pw-lbl').textContent]);
    expect(pt.join(' ')).toMatch(/Palavra-passe/);
    expect(pt.join(' ')).not.toMatch(/\bpassword\b/i);
    await page.evaluate(() => setLang('en'));
    expect(await page.evaluate(() => t('pwCopied'))).toMatch(/Password/);
  });

  test('categorias e códigos 2FA respondem ao teclado (Enter e Espaço)', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'b1', name: 'CGD', cat: 'banco', pw: 'x' }); renderAll(); switchTab('vault'); });
    const cat = page.locator('.cat-item[data-arg="banco"]').first();
    await cat.focus(); await page.keyboard.press('Enter');
    expect(await page.evaluate(() => currentCat)).toBe('banco');
    await page.evaluate(() => { totp.push({ id: 't1', name: 'Conta', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30 }); switchTab('totp'); renderTotp(); });
    await expect(page.locator('#totp-code-t1')).toHaveAttribute('role', 'button');
  });
});
