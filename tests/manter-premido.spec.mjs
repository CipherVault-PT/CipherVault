import { test, expect, openApp, createVault } from './fixtures.mjs';

// «Apagar» na folha da conta: só apaga depois de manter premido até a barra encher
const abrir = async page => {
  await page.addInitScript(() => { window.__avAskManual = true; });
  await page.setViewportSize({ width: 384, height: 780 }); await openApp(page); await createVault(page);
  await page.evaluate(() => { vault.push({ id: 'a', name: 'Conta', user: 'u', pw: 'x', cat: 'outro', tags: [] }); renderAll(); switchTab('vault'); avnOpen('a'); });
  const b = page.locator('.avn-del'); await expect(b).toBeVisible(); await page.waitForTimeout(400);
  const r = await b.boundingBox(); return { b, x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const ha = page => page.evaluate(() => vault.some(v => v.id === 'a'));

test('manter premido: a barra enche, apaga, e dá para desfazer', async ({ page }) => {
  const { b, x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.waitForTimeout(450); expect(await ha(page)).toBe(true);
  const meio = await b.evaluate(e => new DOMMatrix(getComputedStyle(e, '::before').transform).a); expect(meio).toBeGreaterThan(.2); expect(meio).toBeLessThan(.95);
  await expect.poll(() => ha(page)).toBe(false); await page.mouse.up();
  await expect(page.locator('#av-snack')).toContainText('reciclagem'); await page.locator('#av-snack .av-snack-b').click(); expect(await ha(page)).toBe(true);
});

test('largar antes do fim não apaga: a barra volta atrás e o botão explica-se', async ({ page }) => {
  const { b, x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up();
  await expect(b).toHaveText('Mantém premido para apagar'); await expect.poll(() => b.evaluate(e => new DOMMatrix(getComputedStyle(e, '::before').transform).a)).toBe(0);
  await page.waitForTimeout(900); expect(await ha(page)).toBe(true); expect(await page.evaluate(() => avAskOpen())).toBe(false); await expect(b).toHaveText('Apagar');
});

test('arrastar o dedo a meio também não apaga', async ({ page }) => {
  const { x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(200); await page.mouse.move(x + 40, y); await page.waitForTimeout(1000); await page.mouse.up();
  expect(await ha(page)).toBe(true);
});

test('com o teclado (sem poder manter premido) pergunta antes', async ({ page }) => {
  const { b } = await abrir(page);
  await b.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#av-ask.open')).toContainText('Apagar esta conta?'); expect(await ha(page)).toBe(true);
  await page.locator('#av-ask-ok').click(); await expect.poll(() => ha(page)).toBe(false);
});
