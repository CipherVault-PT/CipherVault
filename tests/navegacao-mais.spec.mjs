import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.19: barra de baixo, «Mais» só com áreas, calendário na barra de cima e visita guiada que salta passos
const isMobile = testInfo => testInfo.project.name !== 'desktop';
const newLayout = page => page.addInitScript(() => { localStorage.setItem('av_layout', 'nova'); });

test.describe('Navegação (v13.19)', () => {
  test('barra de baixo: do 2FA, «Cofre» volta às palavras-passe', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'a barra de baixo é só do telemóvel');
    await openApp(page);
    await createVault(page);
    const nav = k => page.locator(`#sk-bnav [data-k="${k}"]`);
    await nav('cofre').click();
    await expect(page.locator('#tab-vault')).toHaveClass(/active/);
    await nav('totp').click();
    await expect(page.locator('#tab-totp')).toHaveClass(/active/);
    await nav('cofre').click();
    await expect(page.locator('#tab-vault')).toHaveClass(/active/);
    await expect(nav('cofre')).toHaveAttribute('aria-current', 'page');
    await expect(nav('totp')).not.toHaveAttribute('aria-current', 'page');
  });

  test('deslizar entre áreas: só a página anda — a barra de baixo fica parada (v13.20)', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'a barra de baixo é só do telemóvel');
    await openApp(page);
    await createVault(page);
    test.skip(!(await page.evaluate(() => avVTok())), 'este browser não tem transições de página');
    const r = await page.evaluate(async () => {
      avVTRun(() => switchGroup('cofre'), 1, 'swipe');
      await AV_G.vt.ready;
      const anims = document.getAnimations().filter(a => a.effect && a.effect.pseudoElement)
        .map(a => ({ el: a.effect.pseudoElement, tf: a.effect.getKeyframes().map(k => k.transform).filter(Boolean) }));
      await AV_G.vt.finished;
      return { anims, tab: avCurTab };
    });
    const grp = r.anims.find(a => a.el === '::view-transition-group(av-bnav)');
    expect(grp, 'a barra tem a sua própria fotografia, fora da página').toBeTruthy();
    expect(new Set(grp.tf).size, 'a barra não muda de sítio').toBe(1);
    expect(r.anims.some(a => a.el === '::view-transition-new(root)' && a.tf.some(t => /translate/.test(t))), 'a página desliza').toBe(true);
    expect(r.tab).toBe('vault');
  });

  test('«Mais» só tem áreas: sem privacidade, bloquear, definições, calendário nem visita guiada', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'o «Mais» de baixo é só do telemóvel');
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { ['warranty', 'license', 'vehicle', 'dates'].forEach(k => assets.push({ id: k, kind: k, name: 'Exemplo ' + k })); markUnsaved(); });
    await page.locator('#sk-bnav [data-k="more"]').click();
    const sheet = page.locator('#sk-more-overlay');
    await expect(sheet).toHaveClass(/open/);
    const items = await sheet.locator('.sk-more-it').evaluateAll(bs => bs.map(b => [b.dataset.arg, b.dataset.arg2]));
    expect(items.every(([fn]) => fn === 'switchTab' || fn === 'openSubsScreen')).toBe(true);
    expect(items.map(x => x[1] || x[0])).toEqual(['cards', 'store', 'docs', 'notes', 'info', 'openSubsScreen', 'warranty', 'license', 'vehicle', 'dates', 'archive', 'trash']);
    for (const fn of ['togglePrivacy', 'lockApp', 'openSettings', 'openCalendar', 'avTourStart']) await expect(sheet.locator(`[data-arg="${fn}"]`)).toHaveCount(0);
    await sheet.locator('[data-arg2="notes"]').click();
    await expect(sheet).not.toHaveClass(/open/);
    await expect(page.locator('#tab-notes')).toHaveClass(/active/);
    await expect(page.locator('#sk-bnav [data-k="more"]')).toHaveAttribute('aria-current', 'page');
    await page.locator('#sk-bnav [data-k="more"]').click();
    await expect(sheet.locator('[data-arg2="notes"]')).toHaveAttribute('aria-current', 'page');
    await sheet.locator('.sk-more-x').click();

    // cada área de «Bens e datas» só aparece com alguma coisa; as subscrições estão sempre; o que se escondeu não aparece
    await page.evaluate(() => { assets = assets.filter(x => x.kind === 'vehicle'); markUnsaved(); localStorage.setItem('av_hidden_tabs', JSON.stringify(['docs'])); });
    await page.locator('#sk-bnav [data-k="more"]').click();
    const sob = () => sheet.locator('.sk-more-it').evaluateAll(bs => bs.map(b => b.dataset.arg2 || b.dataset.arg));
    expect(await sob()).toEqual(['cards', 'store', 'openSubsScreen', 'vehicle', 'archive', 'trash']);
    await sheet.locator('.sk-more-x').click();
    await page.evaluate(() => { assets = []; markUnsaved(); });
    await page.locator('#sk-bnav [data-k="more"]').click();
    expect(await sob()).toEqual(['cards', 'store', 'openSubsScreen', 'archive', 'trash']);
  });

  test('um só modo: sem escolha nas Definições, e «Bens» aparece ao guardar o primeiro pelo «+», mesmo a quem estava no Simples', async ({ page }, testInfo) => {
    await page.addInitScript(() => localStorage.setItem('av_mode', 'simple'));
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => openSettings());
    await expect(page.locator('#settings-overlay')).not.toContainText(/Modo da app|Simples/);
    await page.evaluate(() => closeSettings());
    const bens = () => page.evaluate(() => getComputedStyle(document.getElementById('grp-btn-bens')).display !== 'none');
    expect(await bens()).toBe(false);
    await page.evaluate(() => avAddMenu());
    await page.locator('#av-add-pop [data-arg="vehicle"]').click();
    await page.locator('#as-name').fill('Carro de exemplo');
    await page.evaluate(() => saveAsset());
    await page.evaluate(() => switchTab('dashboard'));
    expect(await page.evaluate(() => [assets.length, document.body.classList.contains('av-nobens')])).toEqual([1, false]);
    if (!isMobile(testInfo)) expect(await bens()).toBe(true);
  });

  test('calendário com ícone na barra de cima; menu ⚙️ com a visita guiada e sem repetidos', async ({ page }, testInfo) => {
    await newLayout(page);
    await openApp(page);
    await createVault(page);
    const cal = page.locator('#cal-topbar-btn');
    await expect(cal).toBeVisible();
    await expect(cal).toHaveAttribute('aria-label', 'Calendário');
    const box = await cal.boundingBox();
    expect(box.width).toBeLessThanOrEqual(40);   // só o ícone, sem texto
    await cal.click();
    await expect(page.locator('#calendar-overlay')).toHaveClass(/open/);
    await page.evaluate(() => closeCalendar());

    await page.locator('#tb-more-btn').click();
    const menu = page.locator('#tb-more-menu');
    await expect(menu).toHaveClass(/open/);
    await expect(menu.locator('[data-args*="openCalendar"]')).toHaveCount(0);
    await expect(menu.locator('[data-args*="openSettings"]')).toHaveCount(1);
    await expect(menu.locator('[data-args*="auroraOpen"]')).toHaveCount(isMobile(testInfo) ? 0 : 1);
    await menu.locator('[data-args*="avHelpTour"]').click();
    await expect(page.locator('#avt-bub')).toBeVisible();
    expect(await page.evaluate(() => AVT.on)).toBe(true);
  });

  test('o nome «AURORA VAULT» cabe inteiro na barra de cima com os 5 ícones', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'a barra compacta é só do telemóvel');
    await openApp(page);
    await createVault(page);
    for (const width of [360, 375, 384, 390, 412]) {
      await page.setViewportSize({ width, height: 800 });
      const [sw, cw] = await page.evaluate(() => { const l = document.querySelector('.topbar-logo'); return [l.scrollWidth, l.clientWidth]; });
      expect(sw, `largura ${width}px`).toBeLessThanOrEqual(cw);
    }
  });

  test('visita guiada: «Saltar este passo» passa ao seguinte, ← volta, ✕ sai', async ({ page }, testInfo) => {
    await newLayout(page);
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => avTourStart());
    const bub = page.locator('#avt-bub');
    await expect(bub).toContainText(`passo 1 de ${await page.evaluate(() => AV_TOUR.length)}`);
    await expect(page.locator('#avt-d')).toContainText(`${await page.evaluate(() => AV_TOUR.length)} passos`);
    await expect(bub.locator('[data-act="avtPrev"]')).toHaveCount(0);
    await bub.locator('[data-act="avtNext"]').click();
    expect(await page.evaluate(() => AV_TOUR[AVT.i].k)).toBe('add');

    // o passo da primeira palavra-passe: «Saltar» já não fecha a visita
    await expect(bub.locator('[data-act="avtShowMe"]')).toBeVisible();
    await bub.getByRole('button', { name: 'Saltar este passo' }).click();
    expect(await page.evaluate(() => [AVT.on, AV_TOUR[AVT.i].k])).toEqual([true, 'tabs']);
    await expect(page.locator('#avt-root')).toBeAttached();

    await bub.locator('[data-act="avtPrev"]').click();
    expect(await page.evaluate(() => AV_TOUR[AVT.i].k)).toBe('add');

    // todos os passos com alvo apontam para algo à vista (exceto a privacidade no computador, que está no menu ⚙️)
    const missing = await page.evaluate(() => AV_TOUR.filter(s => s.el && !avtVisible(s.el())).map(s => s.k));
    expect(missing).toEqual(isMobile(testInfo) ? [] : ['privacy']);

    // teclado: Enter carrega no botão com foco («Mostra-me» abre a janela nova, não salta o passo)
    await expect(bub.locator('[data-act="avtShowMe"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#avt-root')).toHaveClass(/paused/);
    expect(await page.evaluate(() => AV_TOUR[AVT.i].k)).toBe('add');
    await expect(page.locator('.modal-overlay.open #f-name')).toBeFocused();
    await page.keyboard.press('Escape');   // fecha a janela da palavra-passe; a visita continua onde estava
    await expect(page.locator('#avt-root')).not.toHaveClass(/paused/, { timeout: 4000 });

    await page.locator('#avt-bub .avt-x').click();
    await expect(page.locator('#avt-root')).toHaveCount(0);
    expect(await page.evaluate(() => AVT.on)).toBe(false);
  });

  test('visita guiada até ao fim, só com «Seguinte» e «Saltar»', async ({ page }) => {
    await newLayout(page);
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => avTourStart());
    const n = await page.evaluate(() => AV_TOUR.length);
    for (let i = 0; i < n; i++) await page.locator('#avt-bub [data-act="avtNext"]').first().click();
    await expect(page.locator('#avt-bub')).toContainText('Estás pronto');
    await expect(page.locator('#avt-bub')).toContainText('menu da roda dentada → Visita guiada');
    expect(await page.evaluate(() => localStorage.getItem('av_tour_done'))).toBe('1');
    await page.locator('#avt-bub [data-act="avTourEnd"]').click();
    await expect(page.locator('#avt-root')).toHaveCount(0);
  });
});
