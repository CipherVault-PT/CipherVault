// Barra do Cofre no telemóvel: cada botão diz o que faz, e «Lista»/«Quadrados» muda mesmo a vista (v13.23)
import { test, expect, openApp, createVault } from './fixtures.mjs';

const start = async (page, width = 384) => {
  await page.setViewportSize({ width, height: 780 });
  await page.addInitScript(() => { try { localStorage.setItem('av_layout', 'nova'); } catch (e) {} });
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { ['Google', 'SeguroTeste', 'Netflix', 'EDP'].forEach((n, i) => vault.push({ id: 'v' + i, name: n, user: 'ana@exemplo.pt', pw: 'x' + i, url: '', tags: [], fields: [] })); setMotion('desligado'); renderAll(); switchTab('vault'); });
  await expect(page.locator('#card-v0')).toBeVisible();
};

for (const width of [320, 384]) {
  test(`os botões têm nome e cabem no ecrã (${width} px)`, async ({ page }) => {
    await start(page, width);
    const bar = page.locator('#tab-vault .header-controls');
    for (const [id, t] of [['vault-newfolder-btn', 'Nova pasta'], ['tb-qrimport-btn', 'Ler QR'], ['vault-select-btn', 'Selecionar'], ['view-compact', 'Lista'], ['view-normal', 'Quadrados']]) {
      const b = bar.locator('#' + id);
      await expect(b).toBeVisible();
      await expect(b.locator('span')).toHaveText(t);
      const r = await b.evaluate(e => { const s = e.querySelector('span'), a = s.getBoundingClientRect(), x = e.getBoundingClientRect(); return { cabe: a.left >= x.left - 1 && a.right <= x.right + 1 && x.right <= innerWidth, alt: x.height }; });
      expect(r.cabe, id).toBe(true);
      expect(r.alt, id).toBeGreaterThanOrEqual(42);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.locator('#sort-select')).toContainText('Favoritas primeiro');
  });
}

test('Lista e Quadrados mudam a vista, e a escolha fica lembrada', async ({ page }) => {
  await start(page);
  const cols = () => page.evaluate(() => new Set(['v0', 'v1', 'v2', 'v3'].map(i => Math.round(document.getElementById('card-' + i).getBoundingClientRect().left))).size);
  await expect(page.locator('#view-compact')).toHaveAttribute('aria-pressed', 'true');
  expect(await cols()).toBe(1);
  await page.locator('#view-normal').click();
  await expect(page.locator('#view-normal')).toHaveAttribute('aria-pressed', 'true');
  expect(await cols()).toBe(2);
  await page.evaluate(() => renderAll());
  expect(await cols()).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem('av_vault_view'))).toBe('normal');
  // tocar num quadrado abre os detalhes, como na lista
  await page.locator('#card-v1 .card-name').click();
  await expect(page.locator('#avn-sheet')).toContainText('SeguroTeste');
  await page.evaluate(() => avnClose());
  await page.locator('#view-compact').click();
  expect(await cols()).toBe(1);
});

test('Selecionar: diz o que se pode fazer, mostra os quadradinhos e «Cancelar» sai', async ({ page }) => {
  await start(page);
  const btn = page.locator('#vault-select-btn');
  await btn.click();
  await expect(btn).toHaveText('Cancelar');
  await expect(page.locator('#av-selbar .selbar-n')).toHaveText('Toca nas contas que queres mover, arquivar ou apagar');
  const box = await page.evaluate(() => { const c = getComputedStyle(document.getElementById('card-v1'), '::after'); return [c.display, c.opacity, c.width]; });
  expect(box.slice(0, 2)).toEqual(['block', '1']);
  await page.locator('#card-v1').click();
  await expect(page.locator('#av-selbar .selbar-n')).toHaveText('1 selecionada');
  const bar = await page.locator('#av-selbar').evaluate(e => ({ w: e.getBoundingClientRect().width, tops: new Set([...e.querySelectorAll('[data-need]')].map(b => Math.round(b.getBoundingClientRect().top))).size }));
  expect(bar.w).toBeGreaterThan(340);
  expect(bar.tops).toBe(1);      // as três ações na mesma linha
  await btn.click();
  await expect(btn).toHaveText('Selecionar');
  await expect(page.locator('#av-selbar')).not.toHaveClass(/show/);
});
