import { test, expect, openApp, createVault } from './fixtures.mjs';

// Definições simplificadas: 5 separadores, categorias no Cofre, sem personalização do ícone da app
test.describe('Definições organizadas', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

  test('cinco separadores, a abrir em «Geral»; a Herança está em Segurança', async ({ page }) => {
    await page.evaluate(() => openSettings());
    await expect(page.locator('.settings-nav-btn')).toHaveText([/Geral/, /Aspeto/, /Segurança/, /Dados/, /Sobre/]);
    await expect(page.locator('.settings-pane.active')).toHaveAttribute('data-spane', 'geral');
    await page.evaluate(() => switchSettingsTab('heranca'));
    await expect(page.locator('.settings-pane.active')).toHaveAttribute('data-spane', 'seguranca');
    await expect(page.locator('.settings-pane.active #s-heranca-title')).toBeVisible();
  });

  test('no telemóvel os cinco separadores cabem no ecrã', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.evaluate(() => openSettings());
    const r = await page.evaluate(() => { const nav = document.getElementById('settings-nav').getBoundingClientRect();
      return [...document.querySelectorAll('.settings-nav-btn')].every(b => { const x = b.getBoundingClientRect(); return x.left >= nav.left - 1 && x.right <= nav.right + 1; }); });
    expect(r).toBe(true);
  });

  test('cada secção está no separador certo', async ({ page }) => {
    const where = await page.evaluate(() => Object.fromEntries(['s-name-title', 's-use-title', 's-notif-title',
      's-changepw-title', 's-quick-title', 's-timeout-title', 's-leak-title', 's-heranca-title', 's-drive-title', 's-snap-title', 's-csv-title', 's-export-title', 's-diag-title']
      .map(id => [id, document.getElementById(id).closest('.settings-pane').dataset.spane])));
    expect(where).toEqual({ 's-name-title': 'geral', 's-use-title': 'geral', 's-notif-title': 'geral',
      's-changepw-title': 'seguranca', 's-quick-title': 'seguranca', 's-timeout-title': 'seguranca', 's-leak-title': 'seguranca', 's-heranca-title': 'seguranca',
      's-drive-title': 'dados', 's-snap-title': 'dados', 's-csv-title': 'dados', 's-export-title': 'dados', 's-diag-title': 'sobre' });
  });

  test('ícone da app: sempre o oficial (a personalização antiga é ignorada)', async ({ page }) => {
    await expect(page.locator('#pwa-emoji')).toHaveCount(0);
    const r = await page.evaluate(() => { localStorage.setItem('cv_pwa', JSON.stringify({ name: 'X', emoji: '🔒' })); const p = getPwaPrefs(); return { p, left: localStorage.getItem('cv_pwa') }; });
    expect(r).toEqual({ p: { name: 'Aurora Vault', emoji: '' }, left: null });
  });

  test('gravação automática: interruptor Ligada/Desligada', async ({ page }) => {
    await page.evaluate(() => openSettings());
    const on = () => page.evaluate(() => autoSaveOn());
    const start = await on();
    await page.locator(start ? '#s-autosave-off' : '#s-autosave-on').click();
    expect(await on()).toBe(!start);
    await expect(page.locator(start ? '#s-autosave-off' : '#s-autosave-on')).toHaveClass(/on/);
  });

  test('Google Drive: só os botões que fazem sentido', async ({ page }) => {
    const vis = () => page.evaluate(() => { renderDriveSettings(); return ['drive-upload-btn', 'drive-link-btn', 'drive-toggle-btn', 'drive-hist-btn', 'drive-forget-btn']
      .filter(id => document.getElementById(id).style.display !== 'none'); });
    await page.evaluate(() => openSettings());
    expect(await vis()).toEqual(['drive-link-btn']);
    await page.evaluate(() => dCfg('cid', 'meu.apps.googleusercontent.com'));
    expect(await vis()).toEqual(['drive-upload-btn', 'drive-link-btn', 'drive-forget-btn']);
    await page.evaluate(() => dCfg('fid', 'abc'));
    expect(await vis()).toEqual(['drive-toggle-btn', 'drive-hist-btn', 'drive-forget-btn']);
  });
});

test.describe('Categorias no Cofre', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); await page.evaluate(() => switchTab('vault')); });

  test('criar uma categoria a partir do Cofre, com ícone escolhido num toque', async ({ page }) => {
    await page.locator('.cat-item.cat-manage').first().click();
    await expect(page.locator('#cats-overlay')).toHaveClass(/open/);
    await page.locator('#catmgr-icons .catmgr-ic[data-arg="🎮"]').click();
    await expect(page.locator('#catmgr-icons .catmgr-ic[data-arg="🎮"]')).toHaveAttribute('aria-checked', 'true');
    await page.fill('#catmgr-name', 'Jogos');
    await page.locator('#catmgr-add-btn').click();
    expect(await page.evaluate(() => customCats.map(c => c.icon + c.name))).toEqual(['🎮Jogos']);
    await expect(page.locator('.cat-item', { hasText: 'Jogos' }).first().locator('svg.av-ic')).toHaveCount(1);
    await expect(page.locator('#catmgr-icons .catmgr-ic[data-arg="📁"]')).toHaveAttribute('aria-checked', 'true');
  });

  test('as categorias já não estão nas definições', async ({ page }) => {
    expect(await page.evaluate(() => !!document.getElementById('catmgr-list').closest('#settings-overlay'))).toBe(false);
  });
});

for (const [nome, width, height] of [['telemóvel', 384, 780], ['computador', 1280, 900]])
  test(`Definições (${nome}): a janela tem a mesma altura em todas as abas, e as abas ficam à vista ao descer`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await openApp(page); await createVault(page);
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
    await page.evaluate(() => openSettings());
    const vistas = new Set();
    for (const aba of ['geral', 'aspeto', 'seguranca', 'dados', 'sobre']) {
      await page.locator(`.settings-nav-btn[data-stab="${aba}"]`).click();
      vistas.add(await page.evaluate(() => {
        const q = s => document.querySelector(s).getBoundingClientRect(), m = document.querySelector('#settings-overlay .modal');
        const a = q('#settings-overlay .modal'), antes = q('#settings-nav').top; m.scrollTop = 9999;
        const cortadas = [...document.querySelectorAll('.settings-nav-btn span')].filter(e => e.scrollWidth > e.clientWidth).length;
        return JSON.stringify({ topo: Math.round(a.top), altura: Math.round(a.height), anda: Math.round(q('#settings-nav').top - antes), cortadas });
      }));
    }
    expect([...vistas]).toHaveLength(1); expect(JSON.parse([...vistas][0])).toMatchObject({ anda: 0, cortadas: 0 });
  });

test('tocar num botão não pinta um quadrado azul por cima', async ({ page }) => {
  await openApp(page); await createVault(page);
  const cores = await page.evaluate(() => [...new Set([...document.querySelectorAll('button,a,[data-act],label,input,select,summary')].map(e => getComputedStyle(e).webkitTapHighlightColor).filter(Boolean))]);
  expect(cores).toEqual(['rgba(0, 0, 0, 0)']);
  // nem fica texto selecionado nos botões e linhas em que se toca; nas janelas e nos campos continua a dar para selecionar
  const sel = await page.evaluate(() => { const u = q => [...new Set([...document.querySelectorAll(q)].map(e => getComputedStyle(e).userSelect))]; return [u('button,[data-act]:not([data-self],input,textarea)'), u('.modal'), u('input,textarea')]; });
  expect(sel[0]).toEqual(['none']); expect(sel[1]).not.toContain('none'); expect(sel[2]).not.toContain('none');
});

test('no telemóvel nenhum botão fica com o destaque de «rato por cima» depois de tocado', async ({ page }) => {
  await openApp(page);
  const soltas = await page.evaluate(() => {
    const L = []; const ver = (rs, ok) => { for (const r of rs) { const k = ok || (r.conditionText || '').includes('hover: hover') || (r.conditionText || '').includes('hover:hover'); if (r.selectorText && r.selectorText.includes(':hover') && !r.selectorText.includes('scrollbar') && !k) L.push(r.selectorText.slice(0, 80)); if (r.cssRules) ver(r.cssRules, k); } };
    for (const f of document.styleSheets) ver(f.cssRules, false); return L;
  });
  expect(soltas).toEqual([]);
});
