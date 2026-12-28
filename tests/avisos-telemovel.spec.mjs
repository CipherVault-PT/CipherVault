import { test, expect, openApp, createVault } from './fixtures.mjs';

// O «×» do aviso caía para uma segunda linha e o aviso tapava o botão «+»
test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });

const caixas = page => page.evaluate(() => {
  const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  return { aviso: q('#av-nudge'), texto: q('.av-nudge-tx'), x: q('.av-nudge-x'), mais: q('#av-fab-add'), botoes: [...document.querySelectorAll('.av-nudge-b')].map(b => { const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }) };
});
const tocam = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

for (const estilo of ['safira', 'classico']) for (const largura of [360, 384]) {
  test(`aviso no telemóvel (${estilo}, ${largura} px): «×» no canto de cima e botão «+» livre`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 780 });
    await page.addInitScript(e => localStorage.setItem('av_skin', e), estilo);
    await openApp(page); await createVault(page);
    await page.evaluate(() => switchTab('vault'));
    await expect(page.locator('#av-fab-add')).toBeVisible();
    for (const [frase, botoes] of [
      ['O teu <b>resumo da semana</b> está pronto.', ['Ver']],
      ['Queres avisos no telemóvel quando um documento, cartão ou subscrição estiver a expirar? Funcionam mesmo com a app fechada.', ['Ativar avisos', 'Agora não']],
    ]) {
      await page.evaluate(([f, b]) => avNudge(f, b.map(label => ({ label, fn() {} })), 60000), [frase, botoes]);
      await expect(page.locator('#av-nudge')).toHaveCSS('opacity', '1');
      await expect.poll(async () => { const c = await caixas(page); return tocam(c.aviso, c.mais); }).toBe(false);
      const c = await caixas(page);
      expect(c.x.t - c.aviso.t).toBeLessThan(14);
      expect(c.aviso.r - c.x.r).toBeLessThan(14);
      for (const o of [c.texto, ...c.botoes]) expect(tocam(c.x, o)).toBe(false);
      if (botoes.length === 1) expect(c.botoes[0].t).toBeLessThan(c.texto.b);   // aviso curto: tudo numa só linha
    }
    // com a faixa «Copiado» aberta o «+» sobe: o aviso sobe com ele
    await page.evaluate(() => document.body.classList.add('av-clip-on'));
    await expect.poll(async () => { const c = await caixas(page); return tocam(c.aviso, c.mais); }).toBe(false);
    await page.locator('.av-nudge-x').click();
    await expect(page.locator('#av-nudge.show')).toHaveCount(0);
  });
}
