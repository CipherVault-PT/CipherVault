import { test, expect, openApp } from './fixtures.mjs';

// toques verdadeiros (pelo protocolo do Chrome): o browser decide sozinho quando um arrastar passa a deslizar o ecrã
test('o dedo só mexe na luz da joia quando começa em cima dela, e aí a luz acompanha-o', async ({ page }, testInfo) => {
  await openApp(page);
  await page.evaluate(() => cancelAnimationFrame(SKG.amb));   // sem o passeio da luz: só conta o dedo
  const cdp = await page.context().newCDPSession(page);
  if (testInfo.project.name === 'desktop') await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const paint = async () => { await page.waitForTimeout(80); return page.evaluate(() => [...document.querySelectorAll('#sk-art .sk-gem-l polygon[data-a]')].map(p => p.getAttribute('fill')).join('|')); };
  const b = await page.locator('#sk-art .sk-gem').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;

  // fora da pedra, mesmo ali ao canto: nem ao tocar nem ao arrastar
  const before = await paint();
  for (const [x, y] of [[b.x + 6, b.y + 6], [8, b.y + b.height + 30]]) {
    await touch('touchStart', x, y); expect(await paint()).toBe(before);
    await touch('touchMove', x + 20, y + 25); expect(await paint()).toBe(before);
    await touch('touchMove', cx, cy); await touch('touchEnd'); expect(await paint()).toBe(before);
  }

  // em cima da pedra: muda ao tocar e continua a mudar a cada passo, mesmo que o dedo saia
  const seen = new Set([before]);
  await touch('touchStart', cx - b.width * .3, cy); seen.add(await paint());
  for (const k of [-.1, .1, .3, .55]) { await touch('touchMove', cx + b.width * k, cy + b.height * k * .4); seen.add(await paint()); }
  expect(seen.size).toBe(6);
  const last = await paint(); await touch('touchEnd');
  await touch('touchStart', 8, b.y + b.height + 30); await touch('touchEnd');
  expect(await paint()).toBe(last);
});
