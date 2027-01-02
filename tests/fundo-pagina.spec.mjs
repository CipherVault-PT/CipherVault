import { test, expect, openApp, createVault } from './fixtures.mjs';
test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });

// «Encriptado…», «Feito por…» e a versão vivem no ecrã de entrada e em Definições → Sobre; dentro da app não se repetem
test('dentro da app não há rodapé; está no ecrã de entrada', async ({ page }) => {
  await openApp(page); await expect(page.locator('.lock-footer')).toContainText('Feito por'); await expect(page.locator('#lnav-offline')).toBeVisible();
  await createVault(page);
  for (const aba of ['dashboard', 'vault', 'docs', 'notes']) { await page.evaluate(t => switchTab(t), aba); expect(await page.evaluate(() => document.getElementById('app').innerText), aba).not.toMatch(/Feito por|Encriptado ·|© 2026/); }
});

// Telemóvel: no fim da página a última linha fica acima da barra de baixo, sem um vazio grande, e o «＋» não a tapa
for (const estilo of ['onix', 'nordico']) for (const quantas of [14, 8, 7, 6]) test(`fim da página sem vazio e sem nada tapado: ${estilo}, ${quantas} contas`, async ({ page }) => {
  await page.addInitScript(e => { localStorage.setItem('av_skin', e); localStorage.setItem('av_layout', 'nova'); }, estilo);
  await openApp(page); await createVault(page);
  await page.evaluate(n => { for (let i = 0; i < n; i++) vault.push({ id: 'p' + i, name: 'Conta ' + i, cat: 'outro', user: 'ana', pw: 'Abc-9xQ!' + i, url: '', notes: '', tags: [], createdAt: 1, order: i }); renderAll(); avNudgeClose(); switchTab('vault'); }, quantas); await page.waitForTimeout(600);
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 120) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); } scrollTo(0, 99999); }); await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const u = [...document.querySelectorAll('#cards-grid .entry-card')].at(-1).getBoundingClientRect(), b = document.getElementById('sk-bnav').getBoundingClientRect().top, f = document.getElementById('av-fab-add'), v = getComputedStyle(f).visibility !== 'hidden' ? f.getBoundingClientRect() : null;
    return { tapado: u.bottom > b, tapa: !!v && u.bottom > v.top && u.top < v.bottom, vazio: !document.body.classList.contains('av-short') ? b - u.bottom : 0 };
  });
  expect(r).toMatchObject({ tapado: false, tapa: false }); expect(r.vazio).toBeLessThan(60);
});

test('uma aba que cabe no ecrã não desliza nem um bocadinho', async ({ page }) => {
  await openApp(page); await createVault(page);
  for (const aba of ['vault', 'notes', 'info', 'cards', 'store', 'archive', 'docs', 'trash']) {
    await page.evaluate(t => switchTab(t), aba); await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), aba).toBeLessThanOrEqual(0);
  }
});
