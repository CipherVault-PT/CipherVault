// Cofre no telemóvel: uma linha (categoria, ordem, segurança, «⋯») em vez de quatro faixas; no PC continua tudo à vista
import { test, expect, openApp, createVault } from './fixtures.mjs';

const start = async (page, width = 384) => {
  await page.setViewportSize({ width, height: 780 });
  await page.addInitScript(() => { try { localStorage.setItem('av_layout', 'nova'); } catch (e) {} });
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { ['Google', 'SeguroTeste', 'Netflix', 'EDP'].forEach((n, i) => vault.push({ id: 'v' + i, name: n, user: 'ana@exemplo.pt', pw: 'x' + i, url: '', tags: [], fields: [] })); setMotion('desligado'); renderAll(); switchTab('vault'); });
  await expect(page.locator('#card-v0')).toBeVisible();
};

for (const width of [320, 384]) for (const lang of ['pt', 'en']) test(`a barra cabe no ecrã e a lista começa logo por baixo (${width} px, ${lang})`, async ({ page }) => {
  await start(page, width);
  await page.evaluate(l => { setLang(l); customCats.push({ key: 'x', label: 'Categoria com um nome mesmo muito comprido', icon: '⭐', color: '#5b8def' }); vault[0].cat = 'x'; renderAll(); selectCat('x'); }, lang);
  const r = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, b: [...document.querySelectorAll('#cv-bar button')].map(b => { const x = b.getBoundingClientRect(); return [x.left >= 0 && x.right <= innerWidth, x.height >= 44, b.getAttribute('aria-label') || b.textContent]; }), topo: document.querySelector('#cards-grid .entry-card').getBoundingClientRect().top }));
  expect(r.w).toBeLessThanOrEqual(width); expect(r.b).toHaveLength(4); r.b.forEach(([cabe, alto, nome]) => { expect(cabe, nome).toBe(true); expect(alto, nome).toBe(true); });
  expect(r.topo).toBeLessThan(300);
  for (const s of ['#subtabs', '#tab-vault .sidebar', '#tab-vault .content-header']) await expect(page.locator(s)).toBeHidden();
  await page.evaluate(() => switchTab('totp')); await expect(page.locator('#subtabs')).toBeHidden();
  await page.evaluate(() => switchTab('docs')); await expect(page.locator('#subtabs')).toBeVisible();   // noutras áreas continua
});

test('categoria: a folha mostra quantas há em cada uma, filtra, e a barra diz o que se está a ver', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { vault[1].cat = 'banco'; vault[2].tags = ['férias']; renderAll(); });
  await expect(page.locator('#cv-cat')).toHaveText('Todas4'); await page.locator('#cv-cat').click();
  await expect(page.locator('.cv-r', { hasText: 'Banco' })).toContainText('1'); await page.locator('.cv-r', { hasText: 'Banco' }).click();
  await expect(page.locator('#cv-sheet')).not.toHaveClass(/open/); await expect(page.locator('#cards-grid .entry-card')).toHaveCount(1);
  await expect(page.locator('#cv-cat')).toContainText('Banco'); await expect(page.locator('#cv-cat')).toHaveClass(/on/);
  await page.locator('#cv-cat').click(); await expect(page.locator('.cv-r.on')).toContainText('Banco'); await page.locator('.cv-r', { hasText: 'férias' }).click();
  await expect(page.locator('#card-v2')).toBeVisible(); await expect(page.locator('#cv-cat')).toContainText('férias');
  await page.locator('#cv-cat').click(); await page.locator('.cv-r', { hasText: 'Todas' }).click(); await expect(page.locator('#cards-grid .entry-card')).toHaveCount(4);
});

test('ordenar pela folha muda a ordem', async ({ page }) => {
  await start(page); await page.locator('#cv-sort').click(); await page.locator('.cv-r', { hasText: 'De A a Z' }).click();
  await expect(page.locator('#cv-sort')).toContainText('A→Z');
  expect(await page.locator('#cards-grid .card-name').allTextContents()).toEqual(['EDP', 'Google', 'Netflix', 'SeguroTeste']);
});

test('segurança: a nota abre o cartão; a auditoria abre-se por cima e a folha sai', async ({ page }) => {
  await start(page); await expect(page.locator('#vault-securebar')).toBeHidden();
  const nota = await page.evaluate(() => String(calcSecurityScore())); await expect(page.locator('#cv-score')).toHaveText(nota); await page.locator('#cv-score').click();
  await expect(page.locator('#cv-sec #vault-securebar')).toBeVisible(); await expect(page.locator('#cv-sec #breach-btn')).toBeVisible();
  // números sem se sobreporem e ações como linhas, sem brilho
  const st = await page.evaluate(() => ({ n: [...document.querySelectorAll('#cv-sec .vsb-stat')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }), a: [...document.querySelectorAll('#cv-sec .breach-cta')].map(e => [getComputedStyle(e).boxShadow, getComputedStyle(e).textTransform]) }));
  expect(st.n).toHaveLength(4); for (let i = 1; i < 4; i++) expect(st.n[i][0]).toBeGreaterThanOrEqual(st.n[i - 1][1]); expect(st.a).toEqual([['none', 'none'], ['none', 'none']]);
  await page.locator('#hc-btn').click(); await expect(page.locator('#cv-sec')).not.toHaveClass(/open/); await expect(page.locator('.modal-overlay.open')).toHaveCount(1);
});

test('a folha fecha com «×», «voltar», Escape, arrastando e ao bloquear; e não fica lá nada do cofre', async ({ page }) => {
  await start(page); const ov = page.locator('#cv-sheet'), abre = async () => { await page.locator('#cv-more').click(); await expect(ov).toHaveClass(/open/); };
  await abre(); await ov.locator('.avn-x').click(); await expect(ov).not.toHaveClass(/open/);
  await abre(); expect(await page.evaluate(() => avBackHandle())).toBe(true); await expect(ov).not.toHaveClass(/open/); expect(await page.evaluate(() => avActiveTab())).toBe('vault');
  await abre(); await page.keyboard.press('Escape'); await expect(ov).not.toHaveClass(/open/);
  await abre(); await page.evaluate(() => { const g = document.querySelector('#cv-sheet .avn-grab'), ev = (t, y) => g.dispatchEvent(new TouchEvent(t, { bubbles: true, touches: t === 'touchend' ? [] : [new Touch({ identifier: 1, target: g, clientX: 190, clientY: y })] })); ev('touchstart', 400); ev('touchmove', 450); ev('touchmove', 700); ev('touchend'); });
  await expect(ov).not.toHaveClass(/open/);
  await page.locator('#cv-cat').click(); await page.evaluate(() => lockApp());
  expect(await page.evaluate(() => [document.querySelectorAll('.modal-overlay.open').length, document.getElementById('cv-rows').innerHTML, document.getElementById('cv-bar').innerHTML])).toEqual([0, '', '']);
});

test('no PC ficam as categorias ao lado, os botões e o cartão de segurança; ao rodar ou redimensionar o cartão muda de sítio', async ({ page }) => {
  await start(page, 1200);
  await expect(page.locator('#cv-bar')).toBeHidden();
  for (const s of ['.sidebar', '#vault-securebar', '#sort-select', '#vault-select-btn']) await expect(page.locator('#tab-vault ' + s)).toBeVisible();
  await page.setViewportSize({ width: 384, height: 780 }); await expect(page.locator('#cv-bar')).toBeVisible(); await expect(page.locator('#cv-sec #vault-securebar')).toHaveCount(1);
  await page.setViewportSize({ width: 1200, height: 780 }); await expect(page.locator('#tab-vault .content>#vault-securebar')).toBeVisible();
});

test('Lista e Quadrados mudam a vista, e a escolha fica lembrada', async ({ page }) => {
  await start(page);
  const cols = () => page.evaluate(() => new Set(['v0', 'v1', 'v2', 'v3'].map(i => Math.round(document.getElementById('card-' + i).getBoundingClientRect().left))).size), vista = async t => { await page.locator('#cv-more').click(); await page.locator('.cv-view button', { hasText: t }).click(); };
  expect(await cols()).toBe(1); await vista('Quadrados'); expect(await cols()).toBe(2);
  await page.evaluate(() => renderAll()); expect(await cols()).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem('av_vault_view'))).toBe('normal');
  // tocar num quadrado abre os detalhes, como na lista
  await page.locator('#card-v1 .card-name').click(); await expect(page.locator('#avn-sheet')).toContainText('SeguroTeste'); await page.evaluate(() => avnClose());
  await vista('Lista'); expect(await cols()).toBe(1);
});

test('Selecionar: diz o que se pode fazer, mostra os quadradinhos e «Cancelar» sai', async ({ page }) => {
  await start(page);
  await page.locator('#cv-more').click(); await page.locator('.cv-r', { hasText: 'Selecionar várias' }).click();
  await expect(page.locator('#cv-cancel')).toContainText('Cancelar a seleção');
  await expect(page.locator('#av-selbar .selbar-n')).toHaveText('Toca nas contas que queres mover, arquivar ou apagar');
  const box = await page.evaluate(() => { const c = getComputedStyle(document.getElementById('card-v1'), '::after'); return [c.display, c.opacity, c.width]; });
  expect(box.slice(0, 2)).toEqual(['block', '1']);
  await page.locator('#card-v1').click(); await expect(page.locator('#av-selbar .selbar-n')).toHaveText('1 selecionada');
  const bar = await page.locator('#av-selbar').evaluate(e => ({ w: e.getBoundingClientRect().width, tops: new Set([...e.querySelectorAll('[data-need]')].map(b => Math.round(b.getBoundingClientRect().top))).size }));
  expect(bar.w).toBeGreaterThan(340); expect(bar.tops).toBe(1);      // as três ações na mesma linha
  await page.locator('#cv-cancel').click(); await expect(page.locator('#cv-more')).toBeVisible(); await expect(page.locator('#av-selbar')).not.toHaveClass(/show/);
});
