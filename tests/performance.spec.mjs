import { test, expect, openApp, createVault } from './fixtures.mjs';
import { readFileSync } from 'node:fs';

test('animações do painel da Aurora ficam paradas enquanto está fechado', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  const running = await page.evaluate(() => document.getAnimations()
    .filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#aurora-panel')).length);
  expect(running).toBe(0);
});

test('pesquisa num cofre grande: espera pelo fim da escrita e mostra no máximo 60 por secção', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 400; i++) vault.push({ id: 'g' + i, name: 'Conta ' + i, cat: 'email', pw: 'x' }); renderAll(); });
  const runs = await page.evaluate(async () => {
    let n = 0; const o = gsRun; gsRun = () => { n++; o(); };
    const si = document.getElementById('search-input');
    for (const q of ['c', 'co', 'con', 'cont', 'conta']) { si.value = q; onSearchInput(); }
    await new Promise(r => setTimeout(r, 400));
    return n;
  });
  expect(runs).toBe(1);
  await expect(page.locator('#global-search-results [data-act="gsOpenEntry"]')).toHaveCount(60);
  await expect(page.locator('#global-search-results')).toContainText('+340');
});

test('animações escondidas não correm por trás da app e tudo para sem atividade', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.querySelectorAll('animate,animateTransform,body>canvas,#lock-screen canvas').length)).toBe(0);   // nada desenhado por trás
  await page.evaluate(() => { AV_IDLE.last = performance.now() - 70000; });
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('av-still')), { timeout: 8000 }).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').animationPlayState)).toBe('paused');
  await page.mouse.move(40, 300);
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('av-still'))).toBe(false);
});

test('aba 2FA: cartões fora do ecrã não são desenhados', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 40; i++) totp.push({ id: 'p' + i, name: 'S' + i, secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' }); renderAll(); switchTab('totp'); });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#totp-grid .totp-card')).contentVisibility)).toBe('auto');
  await expect(page.locator('#totp-code-p0')).not.toHaveText(/—|-{3}/);
});

test('nada pesado a cada frame do scroll nem seletores caros em intervalos', () => {
  const src = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  expect(src).not.toContain('svg:has(');                                   // ~120 ms por chamada com um cofre grande
  const fab = src.slice(src.indexOf('function aurFab(){'), src.indexOf('function aurFab(){') + 600);
  expect(fab).not.toContain('getBoundingClientRect');                     // obrigava a recalcular o layout a cada frame
});
