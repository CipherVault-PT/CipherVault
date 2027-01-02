import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.14 — selecionar várias contas no Cofre: mover, arquivar e apagar de uma vez (com «Desfazer»)
test.describe('v13.14 — seleção de várias contas', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vaultFolders.push({ id: 'p1', name: 'Trabalho', icon: '💼' });
      ['a', 'b', 'c'].forEach((x, i) => vault.push({ id: x, name: 'Conta ' + x.toUpperCase(), cat: 'outro', pw: 'Xk9!fA2#pQ' + i, order: i }));
      renderAll(); switchTab('vault'); avFlushChunks && avFlushChunks();
    });
  });

  test('tocar marca em vez de abrir; apagar várias vai para a reciclagem e «Desfazer» repõe todas', async ({ page }) => {
    await page.locator('#vault-select-btn').click();
    await expect(page.locator('#av-selbar.show')).toBeVisible();
    await page.locator('#card-a').click();
    await page.locator('#card-c').click();
    await expect(page.locator('#av-selbar .selbar-n')).toHaveText('2 selecionadas');
    await expect(page.locator('#modal-overlay')).not.toHaveClass(/open/);          // não abriu a conta
    await page.locator('#av-selbar .selbar-del').click();   // um toque curto não apaga
    expect(await page.evaluate(() => vault.length)).toBe(3);
    await page.locator('#av-selbar .selbar-del').click({ delay: 1000 });
    expect(await page.evaluate(() => vault.map(v => v.id))).toEqual(['b']);
    await expect(page.locator('#av-selbar')).not.toHaveClass(/show/);
    await page.locator('#av-snack .av-snack-b').click();
    expect(await page.evaluate(() => vault.map(v => v.id).sort())).toEqual(['a', 'b', 'c']);
  });

  test('mover várias para uma pasta e arquivar várias', async ({ page }) => {
    await page.locator('#vault-select-btn').click();
    await page.locator('#card-a').click(); await page.locator('#card-b').click();
    await page.locator('#av-selbar [data-act="selMove"]').click();
    await page.locator('#move-list .move-opt', { hasText: 'Trabalho' }).click();
    expect(await page.evaluate(() => vault.filter(v => v.folderId === 'p1').map(v => v.id).sort())).toEqual(['a', 'b']);
    await page.evaluate(() => { openVaultFolder('p1'); });
    await page.locator('#vault-select-btn').click();
    await page.locator('#card-a').click();
    await page.locator('#av-selbar [data-act="selArchive"]').click();
    expect(await page.evaluate(() => vault.find(v => v.id === 'a').archived)).toBe(true);
  });

  test('Esc termina a seleção sem fazer nada', async ({ page }) => {
    await page.locator('#vault-select-btn').click();
    await page.locator('#card-b').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/av-sel/);
    expect(await page.evaluate(() => vault.length)).toBe(3);
  });
});
