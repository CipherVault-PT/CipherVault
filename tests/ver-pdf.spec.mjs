import { test, expect, openApp, createVault } from './fixtures.mjs';

// PDF mínimo com n páginas; cada uma tem um quadrado preto no canto de cima
const pdf = n => {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${3 + 2 * i} 0 R`).join(' ')}] /Count ${n} >>`], s = '0 0 0 rg 0 742 100 100 re f';
  for (let i = 0; i < n; i++) objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${4 + 2 * i} 0 R /Resources << >> >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return 'data:application/pdf;base64,' + Buffer.from(out).toString('base64');
};
const NOME = 'Documento_Exemplo_1234567890_20261216_comprido.pdf';
const abrir = async (page, data, width = 384) => {
  await page.setViewportSize({ width, height: 780 }); await openApp(page); await createVault(page);
  await page.evaluate(([data, name]) => { documents.push({ id: 'd', title: 'Exemplo', cat: 'outro', file: { name, type: 'application/pdf', size: 1000, data } }); switchTab('docs'); previewDoc('d'); }, [data, NOME]);
};

test('no telemóvel o PDF é desenhado pela app (o Android deixava a janela em branco)', async ({ page }) => {
  await abrir(page, pdf(6));
  const cv = page.locator('.dv-pg[data-p="1"] canvas'); await expect(cv).toBeVisible();
  expect(await page.locator('#docview-body iframe').count()).toBe(0);
  const cor = await cv.evaluate(c => { const g = c.getContext('2d'), p = (x, y) => [...g.getImageData(c.width * x, c.height * y, 1, 1).data].slice(0, 3).join(); return [p(.05, .04), p(.5, .5)]; });
  expect(cor).toEqual(['0,0,0', '255,255,255']);
  await expect(page.locator('#docview-page')).toHaveText('1 / 6');
  // só as páginas perto do ecrã ocupam memória
  expect(await page.locator('.dv-pg canvas').count()).toBeLessThan(5);
  await page.locator('#docview-body').evaluate(b => { b.scrollTop = b.scrollHeight; });
  await expect(page.locator('#docview-page')).toHaveText('6 / 6'); await expect(page.locator('.dv-pg[data-p="6"] canvas')).toBeVisible(); await expect(page.locator('.dv-pg[data-p="1"] canvas')).toHaveCount(0);
});

test('ampliar e reduzir: a página fica maior, nítida e com limites', async ({ page }) => {
  await abrir(page, pdf(2)); const cv = page.locator('.dv-pg[data-p="1"] canvas'); await expect(cv).toBeVisible();
  const antes = await cv.evaluate(c => c.width), mais = page.locator('#docview-bar button').last(), menos = page.locator('#docview-bar button').first();
  await expect(menos).toBeDisabled(); await mais.click(); await expect(page.locator('#docview-zoom')).toHaveText('150 %');
  await expect.poll(() => cv.evaluate(c => c.width)).toBeGreaterThan(antes * 1.4);
  for (let i = 0; i < 4 && await mais.isEnabled(); i++) await mais.click();
  await expect(page.locator('#docview-zoom')).toHaveText('400 %'); await expect(mais).toBeDisabled();
  // dois dedos a juntar
  await page.locator('#docview-body').evaluate(b => {
    const ev = (t, d) => { const o = b.getBoundingClientRect(), f = (id, x) => new Touch({ identifier: id, target: b, clientX: o.left + x, clientY: o.top + 100 }); b.dispatchEvent(new TouchEvent(t, { touches: d ? [f(1, 100), f(2, 100 + d)] : [], cancelable: true, bubbles: true })); };
    ev('touchstart', 200); ev('touchmove', 100); ev('touchend', 0);
  });
  await expect(page.locator('#docview-zoom')).toHaveText('200 %');
});

test('fechar e bloquear limpam o PDF; o segundo não fica com o primeiro', async ({ page }) => {
  await abrir(page, pdf(3)); await expect(page.locator('.dv-pg canvas').first()).toBeVisible();
  await page.evaluate(() => closeDocPreview()); await expect.poll(() => page.evaluate(() => [PDFV.doc, document.getElementById('docview-body').innerHTML])).toEqual([null, '']);
  await page.evaluate(d => { documents.push({ id: 'e', title: 'Outro', cat: 'outro', file: { name: 'b.pdf', type: 'application/pdf', data: d } }); previewDoc('d'); previewDoc('e'); }, pdf(1));
  await expect(page.locator('#docview-page')).toHaveText('1 / 1');
  await page.evaluate(() => lockApp());
  expect(await page.evaluate(() => [PDFV.doc, document.getElementById('docview-body').innerHTML, document.getElementById('docview-title').textContent, document.getElementById('docview-sub').textContent])).toEqual([null, '', '', '']);
});

test('um PDF estragado diz o que se passa e deixa transferir', async ({ page }) => {
  await abrir(page, 'data:application/pdf;base64,' + Buffer.from('isto não é um PDF').toString('base64'));
  await expect(page.locator('#docview-body')).toContainText('Não foi possível mostrar este PDF'); await expect(page.locator('#docview-body button')).toBeVisible(); await expect(page.locator('#docview-bar')).toBeHidden();
});

for (const width of [320, 384]) test(`${width}px: o nome do ficheiro não passa por baixo de «Transferir»`, async ({ page }) => {
  await abrir(page, pdf(1), width); await expect(page.locator('.dv-pg canvas')).toBeVisible();
  const r = await page.evaluate(() => { const s = document.getElementById('docview-sub'), a = document.createRange(); a.selectNodeContents(s); return { texto: Math.max(...[...a.getClientRects()].map(x => x.right)), botao: document.getElementById('docview-dl').getBoundingClientRect().left, fora: document.documentElement.scrollWidth - innerWidth }; });
  expect(r.texto).toBeLessThanOrEqual(r.botao); expect(r.fora).toBeLessThanOrEqual(0);
});

test('no PC continua o leitor do browser', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'pdfViewerEnabled', { get: () => true }));
  await abrir(page, pdf(1), 1200); await expect(page.locator('#docview-body iframe')).toHaveCount(1); await expect(page.locator('#docview-bar')).toBeHidden();
});
