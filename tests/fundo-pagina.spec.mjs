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

test('interruptores: com o dedo em cima não aparece o botão escondido nem o texto «Ligado»/«Desligado»', async ({ page }) => {
  await openApp(page); await createVault(page); await page.evaluate(() => { openSettings(); switchSettingsTab('aurora'); }); await page.waitForTimeout(500);
  const sw = page.locator('.sw:has(#s-nudge-on)'); await sw.scrollIntoViewIfNeeded(); const b = await sw.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  expect(await page.evaluate(() => document.querySelectorAll('.sw button:active').length)).toBe(1);
  expect(await page.evaluate(() => [...document.querySelectorAll('.sw>button')].every(x => getComputedStyle(x).opacity === '0'))).toBe(true);
  // nenhuma resposta ao toque pode mexer na transparência: é o que esconde estes botões
  const mas = await page.evaluate(() => { const L = []; const ver = r => { for (const x of r) { if (/:active/.test(x.selectorText || '') && x.style.opacity && !/::|privacy/.test(x.selectorText)) L.push(x.selectorText); if (x.cssRules) ver(x.cssRules); } }; for (const f of document.styleSheets) ver(f.cssRules); return L; });
  expect(mas).toEqual([]); await page.mouse.up();
});

test('trocar de estilo (Ónix ↔ Nórdico) alastra como o claro/escuro', async ({ page }) => {
  await openApp(page); await createVault(page); await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); });
  for (const s of ['nordico', 'onix']) {
    await page.locator(`.sk-opt[data-arg="${s}"]`).click();
    if (await page.evaluate(() => !!document.startViewTransition)) await expect.poll(() => page.evaluate(() => document.getAnimations().some(a => a.effect.pseudoElement === '::view-transition-new(root)' && /path/.test(a.effect.getKeyframes()[3]?.clipPath || '')))).toBe(true);
    await expect.poll(() => page.evaluate(() => [avSkin(), document.documentElement.classList.contains('fx-wipe')])).toEqual([s, false]);
    await expect(page.locator(`.sk-opt[data-arg="${s}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
});

test('a barra de deslizar não mexe a janela: no telemóvel não ocupa espaço, no computador tem o lugar guardado', async ({ page, browser }) => {
  await openApp(page); await createVault(page); await page.evaluate(() => openSettings());
  expect(await page.evaluate(() => [...new Set([document.documentElement, ...document.querySelectorAll('.modal')].map(e => getComputedStyle(e).scrollbarWidth))])).toEqual(['none']);
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false }), pc = await c.newPage();
  await openApp(pc); await createVault(pc); await pc.evaluate(() => openSettings()); await pc.waitForTimeout(600);
  const larguras = new Set(); for (const a of ['', 'aspeto', 'entrar', 'sobre']) larguras.add(await pc.evaluate(a => { switchSettingsTab(a); return document.getElementById('settings-x').getBoundingClientRect().left; }, a));
  expect(larguras.size).toBe(1); expect(await pc.evaluate(() => [...new Set([document.documentElement, ...document.querySelectorAll('.modal')].map(e => getComputedStyle(e).scrollbarGutter))])).toEqual(['stable']);
  await c.close();
});
