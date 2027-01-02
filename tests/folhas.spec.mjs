import { test, expect, openApp, createVault } from './fixtures.mjs';
test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });

// Folhas que sobem de baixo no telemóvel: arrastar para baixo fecha (toques verdadeiros do browser)
const arrastar = async (page, x, y0, y1, ms = 200) => {
  const c = await page.context().newCDPSession(page), N = 8, p = y => [{ x, y }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(y0) });
  for (let i = 1; i <= N; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(y0 + (y1 - y0) * i / N) }); await page.waitForTimeout(ms / N); }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const preparar = async page => {
  await page.addInitScript(() => { localStorage.setItem('av_skin', 'onix'); localStorage.setItem('av_layout', 'nova'); });
  await openApp(page); await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) vault.push({ id: 'f' + i, name: 'Conta ' + i, cat: 'outro', user: 'ana', pw: 'Abc-9xQ!' + i, url: '', notes: '', tags: [], createdAt: 1, order: i }); renderAll(); avNudgeClose(); });
};
const topo = (page, s) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top, s);

test('painel do «+»: arrastar fecha, arrastar pouco volta ao sítio, tocar fora fecha', async ({ page }) => {
  await preparar(page); const p = page.locator('#av-add-pop'), fab = page.locator('#av-fab-add');
  await fab.tap(); await expect(p).toBeVisible(); await page.waitForTimeout(500);
  const t = await topo(page, '#av-add-pop');
  await arrastar(page, 190, t + 12, t + 50, 600); await page.waitForTimeout(400);
  await expect(p).toHaveClass(/open/); expect(Math.abs(await topo(page, '#av-add-pop') - t)).toBeLessThan(2);
  await arrastar(page, 190, t + 12, t + 250); await expect(p).toBeHidden(); await expect(page.locator('#av-add-dim')).toBeHidden();
  expect(await p.evaluate(e => e.style.transform)).toBe('');
  // abre outra vez no sítio certo, a partir de um botão da lista também se arrasta (sem o escolher)
  await fab.tap(); await page.waitForTimeout(500); expect(Math.abs(await topo(page, '#av-add-pop') - t)).toBeLessThan(2);
  await arrastar(page, 90, t + 110, t + 350); await expect(p).toBeHidden(); await expect(page.locator('.modal-overlay.open')).toHaveCount(0);
  await fab.tap(); await page.waitForTimeout(500); await page.touchscreen.tap(190, 120); await expect(p).toBeHidden();
  await fab.tap(); await page.waitForTimeout(500); await arrastar(page, 190, 100, 360); await expect(p).toBeHidden();   // no fundo escuro
});

test('com a lista descida, o dedo percorre-a em vez de fechar; de lado não faz nada', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 420 }); await preparar(page);
  await page.locator('#av-fab-add').tap(); const p = page.locator('#av-add-pop'); await page.waitForTimeout(500);
  await p.evaluate(e => { e.scrollTop = 60; }); expect(await p.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
  const t = await topo(page, '#av-add-pop'); await arrastar(page, 190, t + 40, t + 90); await expect(p).toHaveClass(/open/);
});

test('detalhes da conta e «Mais» também se arrastam; uma janela com campos não', async ({ page }) => {
  await preparar(page);
  await page.evaluate(() => { switchTab('vault'); avnOpen('f1'); }); await page.waitForTimeout(500);
  let t = await topo(page, '.avn-sheet'); await arrastar(page, 190, t + 10, t + 300); await expect(page.locator('#avn-sheet')).toBeHidden(); expect(await page.evaluate(() => AVN.sheet)).toBeNull();
  await page.evaluate(() => skMoreOpen()); await page.waitForTimeout(500);
  t = await topo(page, '#sk-more-overlay>.modal'); await arrastar(page, 190, t + 10, t + 300); await expect(page.locator('#sk-more-overlay')).toBeHidden();
  await page.evaluate(() => openModal()); await page.waitForTimeout(500); await page.locator('#f-name').fill('a meio');
  t = await topo(page, '#modal-overlay>.modal'); await arrastar(page, 190, t + 10, t + 300); await page.waitForTimeout(300); await expect(page.locator('#modal-overlay')).toHaveClass(/open/); await expect(page.locator('#f-name')).toHaveValue('a meio');
});
