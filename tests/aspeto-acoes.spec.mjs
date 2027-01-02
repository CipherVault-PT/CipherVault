import { test, expect, openApp, createVault } from './fixtures.mjs';

// Ações dos cartões numa só linha, menu «⋯» e pequenos erros visuais apanhados na revisão ecrã a ecrã
test.describe('Aspeto: ações dos cartões', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push({ id: 'a1', name: 'Gmail', cat: 'email', user: 'u@gmail.com', pw: 'Gm#2024abcXY!', url: 'https://gmail.com' },
        { id: 'a2', name: 'Netflix', cat: 'social', user: 'u', pw: 'x', url: 'netflix.com' });
      documents.push({ id: 'd1', title: 'Recibo', cat: 'pessoal', file: { name: 'r.pdf', type: 'application/pdf', data: 'data:application/pdf;base64,JVBERi0xLjQK' } });
      assets.push({ id: 'v1', kind: 'vehicle', name: 'Golf', plate: 'AA-12-BB' });
      renderAll(); switchTab('vault');
    });
  });

  test('documento: uma linha como as do Cofre; tocar abre a folha com tudo o que se pode fazer', async ({ page }) => {
    await page.evaluate(() => switchTab('docs'));
    const linha = page.locator('.doc-card', { hasText: 'Recibo' }); await expect(linha).toBeVisible(); await expect(linha.locator('button')).toHaveCount(0);
    await linha.click(); const f = page.locator('#avn-sheet'); await expect(f).toHaveClass(/open/); await expect(f).toContainText('r.pdf');
    await expect(f.locator('.avn-main')).toHaveText('Abrir documento'); await expect(f.locator('.avn-a')).toHaveText(['Transferir', 'Editar', 'Mover', 'Arquivar', 'Apagar']);
    await f.locator('.avn-a', { hasText: 'Mover' }).click(); await expect(page.locator('#move-overlay')).toHaveClass(/open/); await expect(page.locator('#move-overlay')).toContainText('Recibo');
    await page.evaluate(() => closeMoveModal()); await linha.click(); await f.locator('.avn-a', { hasText: 'Arquivar' }).click();
    await expect.poll(() => page.evaluate(() => documents.find(v => v.id === 'd1').archived)).toBe(true); await expect(linha).toHaveCount(0); await expect(f).not.toHaveClass(/open/);
    await page.evaluate(() => openDocPreview('d1')); await f.locator('.avn-a', { hasText: 'Restaurar' }).click(); await expect(linha).toHaveCount(1);
  });

  test('Netflix não fica com o logótipo do X', async ({ page }) => {
    expect(await page.evaluate(() => getBrandIcon({ name: 'Netflix', url: 'netflix.com' }) === getBrandIcon({ name: 'Twitter', url: 'x.com' }))).toBe(false);
    expect(await page.evaluate(() => !!getBrandIcon({ name: 'Conta', url: 'https://x.com/eu' }))).toBe(true);
  });

  test('documento sem tamanho guardado não mostra «NaN»', async ({ page }) => {
    await page.evaluate(() => switchTab('docs'));
    await page.evaluate(() => openDocPreview('d1')); await expect(page.locator('#avn-sheet')).toContainText('r.pdf');
    await expect(page.locator('#avn-sheet')).not.toContainText('NaN');
  });

  test('veículos, garantias…: tocar na linha abre a folha, com «Editar»', async ({ page }) => {
    await page.evaluate(() => switchTab('vehicle'));
    await page.locator('#vehicle-content .doc-card[data-k="v1"]').click(); await page.locator('#avn-sheet').getByRole('button', { name: 'Editar' }).click();
    await expect(page.locator('#asset-overlay')).toHaveClass(/open/);
  });
});

test.describe('Aspeto: topo e privacidade', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

  test('tocar em «AURORA VAULT» volta ao painel', async ({ page }) => {
    await page.evaluate(() => switchTab('warranty'));
    await page.locator('.topbar-logo').click();
    await expect(page.locator('#tab-dashboard')).toHaveClass(/active/);
  });

  test('ao mudar de app, os botões flutuantes também desaparecem; puxar para baixo não recarrega', async ({ page }) => {
    await expect(page.locator('#aurora-fab')).toBeAttached();
    const r = await page.evaluate(() => {
      document.body.classList.add('bg-blur');
      const s = id => getComputedStyle(document.getElementById(id));
      return { ai: s('aurora-fab').opacity, add: s('av-fab-add').opacity, pull: getComputedStyle(document.documentElement).overscrollBehaviorY };
    });
    expect(r).toEqual({ ai: '0', add: '0', pull: 'none' });
  });

  test('«Verificar fugas de passwords» cabe no botão com letra maior (Android com texto aumentado)', async ({ page }) => {
    await page.setViewportSize({ width: 450, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; openHealthCheck(); });
    const cta = page.locator('#breach-btn');
    await expect(cta).toBeVisible();
    expect(await cta.evaluate(b => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(1);
  });
});
