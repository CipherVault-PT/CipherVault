import { test, expect, openApp, createVault } from './fixtures.mjs';
test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });

// Telemóvel: no fim da página o rodapé encosta à barra de baixo (havia um vazio de ~180 px) e o «＋» não tapa nada
for (const estilo of ['onix', 'nordico']) test('fim da página sem vazio e sem nada tapado: ' + estilo, async ({ page }) => {
  await page.addInitScript(e => { localStorage.setItem('av_skin', e); localStorage.setItem('av_layout', 'nova'); }, estilo);
  await openApp(page); await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 14; i++) vault.push({ id: 'p' + i, name: 'Conta ' + i, cat: 'outro', user: 'ana', pw: 'Abc-9xQ!' + i, url: '', notes: '', tags: [], createdAt: 1, order: i }); renderAll(); avNudgeClose(); });
  const ver = () => page.evaluate(() => {
    const f = document.querySelector('.app-footer'), r = f.getBoundingClientRect(), b = document.getElementById('sk-bnav').getBoundingClientRect().top, t = [...f.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim()).map(e => e.getBoundingClientRect());
    const fab = document.getElementById('av-fab-add'), v = fab && getComputedStyle(fab).visibility !== 'hidden' ? fab.getBoundingClientRect() : null, fim = Math.max(...t.map(x => x.bottom));
    return { junto: Math.abs(r.bottom - b), vazio: b - fim, tapa: !!v && v.height > 0 && t.some(x => x.right > v.left && x.left < v.right && x.bottom > v.top && x.top < v.bottom), tapado: fim > b };
  });
  // páginas compridas: descer até ao fim, como com o dedo
  for (const aba of ['dashboard', 'vault']) {
    await page.evaluate(t => switchTab(t), aba); await page.waitForTimeout(500);
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 120) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); } scrollTo(0, 99999); }); await page.waitForTimeout(400);
    const r = await ver(); expect(r.junto, aba).toBeLessThanOrEqual(2); expect(r.vazio, aba).toBeLessThan(40); expect(r, aba).toMatchObject({ tapa: false, tapado: false });
  }
  // página curta: o «＋» está à vista, inteiro por cima do rodapé, e o rodapé é uma tira fina encostada à barra
  await page.evaluate(() => { scrollTo(0, 0); switchTab('notes'); }); await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, 99999)); await page.waitForTimeout(300);
  expect(await ver()).toMatchObject({ tapa: false, tapado: false });
  const alt = await page.evaluate(() => { const r = document.querySelector('.app-footer').getBoundingClientRect(), v = document.getElementById('av-fab-add').getBoundingClientRect(); return { altura: r.height, folga: r.top - v.bottom }; });
  expect(alt.altura).toBeLessThan(70); expect(alt.folga).toBeGreaterThanOrEqual(0); expect((await ver()).junto).toBeLessThanOrEqual(2);
});
