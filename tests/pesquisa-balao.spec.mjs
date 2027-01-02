import { test, expect, openApp, createVault } from './fixtures.mjs';

// No telemóvel a pesquisa é um balão por cima da barra do topo: nasce da lupa e a página de trás não se mexe
const abrir = async page => {
  await page.setViewportSize({ width: 384, height: 780 }); await openApp(page); await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 30; i++) vault.push({ id: 'c' + i, name: (i % 2 ? 'Banco ' : 'Loja ') + i, user: 'ana', pw: 'x' + i, cat: 'outro', tags: [] }); renderAll(); switchTab('vault'); });
  await page.waitForTimeout(300);
};
// (a altura total da lista não conta: o browser vai medindo as contas à medida que as desenha)
const sitio = page => page.evaluate(() => [document.querySelector('#cards-grid').getBoundingClientRect().top, document.querySelector('.topbar').getBoundingClientRect().height, scrollY]);

test('abrir, escrever e fechar: a página fica onde estava e o balão nasce da lupa', async ({ page }) => {
  await abrir(page); await page.evaluate(() => scrollTo(0, 260)); const antes = await sitio(page);
  await page.evaluate(() => { tbToggleSearch(); FIND.an.forEach(a => { a.pause(); a.currentTime = 0; }); });
  const nasce = await page.evaluate(() => {
    const c = getComputedStyle(FIND.box).clipPath.match(/inset\(([^)]*?) round/)[1].split(' ').map(parseFloat), b = FIND.box.getBoundingClientRect(), l = document.getElementById('tb-search-btn').getBoundingClientRect();
    return [b.top + c[0] - l.top, b.left + (c[3] ?? c[1]) - l.left, b.right - c[1] - l.right].map(Math.abs);
  });
  expect(Math.max(...nasce)).toBeLessThan(2); expect(await sitio(page)).toEqual(antes);
  await page.evaluate(() => FIND.an.forEach(a => a.finish()));
  await expect(page.locator('#search-input')).toBeFocused();
  await page.keyboard.type('banco'); await expect(page.locator('.tb-find [data-act="gsOpenEntry"]')).toHaveCount(15);
  expect(await sitio(page)).toEqual(antes);
  const b = await page.locator('.tb-find').boundingBox(), campo = await page.locator('#search-input').boundingBox(), res = await page.locator('#global-search-results').boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(780); expect(res.y).toBeGreaterThanOrEqual(campo.y + campo.height - 1);
  await page.mouse.click(190, 774);   // tocar fora fecha
  await expect(page.locator('.tb-find, .tb-find-dim')).toHaveCount(0); expect(await sitio(page)).toEqual(antes);
  expect(await page.evaluate(() => [document.getElementById('search-input').value, document.getElementById('global-search-results').innerHTML, !!document.querySelector('.topbar .search-wrap')])).toEqual(['', '', true]);
});

test('escolher um resultado abre a conta; o «×» e o «Voltar» fecham; reabrir a meio de fechar funciona', async ({ page }) => {
  await abrir(page); const lupa = page.locator('#tb-search-btn'), bal = page.locator('.tb-find');
  await lupa.click(); await page.locator('#search-input').fill('loja 4'); await page.locator('.tb-find [data-act="gsOpenEntry"]').click();
  await expect(bal).toHaveCount(0); await expect(page.locator('#avn-sheet')).toContainText('Loja 4'); await page.evaluate(() => avnClose());
  await lupa.click(); await page.locator('#search-clear').click(); await expect(bal).toHaveCount(0);
  await lupa.click(); await expect(page.locator('#search-input')).toBeFocused(); await page.goBack(); await expect(bal).toHaveCount(0); await expect(page.locator('#tab-vault')).toHaveClass(/active/);
  await page.evaluate(() => { tbToggleSearch(); tbToggleSearch(); tbToggleSearch(); });
  await page.waitForTimeout(500); await expect(bal).toHaveCount(1); await expect(page.locator('#search-input')).toBeFocused();
});

test('bloquear com a pesquisa aberta não deixa nada do que se procurou; ecrã largo devolve o campo à barra', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => tbToggleSearch()); await page.locator('#search-input').fill('banco');
  await page.setViewportSize({ width: 1280, height: 800 }); await expect(page.locator('.tb-find')).toHaveCount(0); await expect(page.locator('.topbar #search-input')).toBeVisible();
  await page.setViewportSize({ width: 384, height: 780 });
  await page.evaluate(() => tbToggleSearch()); await page.locator('#search-input').fill('banco');
  const r = await page.evaluate(() => { lockApp(); return [document.querySelectorAll('.tb-find,.tb-find-dim').length, document.getElementById('search-input').value, document.getElementById('global-search-results').innerHTML]; });
  expect(r).toEqual([0, '', '']);
});

test('em dois tempos: a cápsula estende-se com a lupa parada; só depois a lupa desliza e o texto aparece atrás dela', async ({ page }) => {
  await abrir(page);
  const L = await page.evaluate(() => {
    const l = document.getElementById('tb-search-btn').getBoundingClientRect(), c0 = l.left + l.width / 2; tbToggleSearch(); FIND.an.forEach(a => a.pause());
    return [0, .18, .35, .5, .62, .8, 1].map(t => {
      FIND.an.forEach(a => { a.currentTime = Math.min(FIND_MS * t, FIND_MS - .01); });
      const b = FIND.box, q = b.getBoundingClientRect(), c = getComputedStyle(b).clipPath.match(/inset\(([^)]*?) round/)[1].split(' ').map(parseFloat), i = b.querySelector('svg').getBoundingClientRect();
      return { larg: q.width - c[1] * (c.length > 1) - (c[3] ?? c[1] ?? 0), lupa: i.left + i.width / 2 - c0, texto: +getComputedStyle(b.querySelector('input')).opacity };
    });
  });
  const [botao, bola, meio, quase, cheia, desliza, fim] = L;
  expect(botao.larg).toBeLessThan(40); expect(Math.abs(bola.larg - 54)).toBeLessThan(2); expect(meio.larg).toBeGreaterThan(80); expect(cheia.larg).toBeGreaterThan(360);
  for (const x of [botao, bola, meio, quase]) { expect(Math.abs(x.lupa)).toBeLessThan(1); expect(x.texto).toBe(0); }
  expect(desliza.lupa).toBeLessThan(-60); expect(fim.lupa).toBeLessThan(desliza.lupa); expect(fim.texto).toBeGreaterThan(.95);
});

