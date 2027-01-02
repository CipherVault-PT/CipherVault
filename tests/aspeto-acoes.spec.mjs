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

  test('cartão de documento: uma linha com a ação principal, ícones e o menu «⋯»', async ({ page }) => {
    await page.evaluate(() => switchTab('docs'));
    const card = page.locator('.doc-card', { hasText: 'Recibo' }).first();
    const row = card.locator('.card-actions.cbx');
    await expect(row).toBeVisible();
    await expect(row.locator('.cbx-main')).toHaveText('Ver');
    await expect(row.locator(':scope > .card-btn')).toHaveCount(4);
    const box = await row.boundingBox(), first = await row.locator('.cbx-main').boundingBox(), more = await row.locator('.cbx-more').boundingBox();
    expect(Math.abs(first.y - more.y)).toBeLessThan(2);
    expect(more.x + more.width).toBeLessThanOrEqual(box.x + box.width + 1);
    const menu = page.locator('body > .cbx-menu:not([hidden])');
    await expect(async () => {
      if (!(await menu.count())) await row.locator('.cbx-more').click();
      await expect(menu).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
    await expect(menu.locator('.card-btn')).toContainText(['Mover', 'Arquivar', 'Apagar']);
    await expect(row.locator('.cbx-more')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    const archived = () => page.evaluate(() => !!documents.find(v => v.id === 'd1').archived);
    await expect(async () => {
      if (!(await archived())) {
        await row.locator('.cbx-more').click();
        await page.locator('body > .cbx-menu .card-btn', { hasText: 'Arquivar' }).click({ timeout: 2000 });
      }
      expect(await archived()).toBe(true);
    }).toPass({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => documents.find(v => v.id === 'd1').archived)).toBe(true);
    await expect(page.locator('body > .cbx-menu')).toHaveCount(0);
  });

  test('Netflix não fica com o logótipo do X', async ({ page }) => {
    expect(await page.evaluate(() => getBrandIcon({ name: 'Netflix', url: 'netflix.com' }) === getBrandIcon({ name: 'Twitter', url: 'x.com' }))).toBe(false);
    expect(await page.evaluate(() => !!getBrandIcon({ name: 'Conta', url: 'https://x.com/eu' }))).toBe(true);
  });

  test('documento sem tamanho guardado não mostra «NaN»', async ({ page }) => {
    await page.evaluate(() => switchTab('docs'));
    await expect(page.locator('#tab-docs')).toContainText('r.pdf');
    await expect(page.locator('#tab-docs')).not.toContainText('NaN');
  });

  test('veículos, garantias…: o botão Editar de cada cartão aparece', async ({ page }) => {
    await page.evaluate(() => switchTab('vehicle'));
    await expect(page.locator('#vehicle-content [data-act="openAssetModal"][data-arg2="v1"]')).toBeVisible();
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
    await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; switchTab('vault'); cvOpen('sec'); });
    const cta = page.locator('.vsb-breach .breach-cta').last();
    await expect(cta).toBeVisible();
    expect(await cta.evaluate(b => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(1);
  });
});
