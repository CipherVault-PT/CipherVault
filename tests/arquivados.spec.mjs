import { test, expect, openApp, createVault } from './fixtures.mjs';

// O que se arquiva sai das contagens, das renovações, dos avisos e do calendário (e volta ao restaurar)
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mmaa = n => { const d = new Date(); d.setMonth(d.getMonth() + n); return String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getFullYear() % 100).padStart(2, '0'); };
const preparar = async page => {
  await openApp(page); await createVault(page);
  await page.evaluate(([velho, novo, cc]) => {
    docFolders.push({ id: 'pf', name: 'Seguros', icon: '📁', parentId: null });
    documents.push({ id: 'sv', title: 'Seguro antigo', cat: 'outro', expiry: velho, folderId: 'pf', createdAt: 1 }, { id: 'sn', title: 'Seguro novo', cat: 'outro', expiry: novo, folderId: 'pf', createdAt: 2 });
    bankCards.push({ id: 'cv', bank: 'Banco Velho', holder: 'Ana', number: '4111111111111111', expiry: cc, type: 'debito' });
    renderAll();
  }, [dia(-3), dia(20), mmaa(1)]);
};
const ver = page => page.evaluate(() => {
  switchTab('docs'); const pasta = document.querySelector('.folder-card .folder-count').textContent;
  switchTab('dashboard'); renderDashboard(); aurAlertsRender(); openCalendar(); renderUpcoming();
  const tem = (s, x) => s.includes(x), ren = document.getElementById('cal-upcoming').textContent, al = (document.getElementById('aur-alerts') || { textContent: '' }).textContent + document.getElementById('dash-home').textContent, mod = avAlertsModel().map(a => a.t).join('|'), cal = calCollectEvents().map(e => e.label).join('|'), rem = avAppRemindItems().map(e => e.b).join('|'), aur = aurInsights(true).map(x => x.text).join('|');
  const em = x => ({ alertas: tem(al, x), avisos: tem(mod, x), calendario: tem(cal, x), aurora: tem(aur, x) });
  closeCalendar(); return { pasta, velho: em('Seguro antigo'), novo: em('Seguro novo'), telemovel: tem(rem, 'Seguro novo'), cartaoCal: tem(cal, 'Banco Velho'), cartaoRen: tem(ren, 'Banco Velho') };
});
const todos = v => ({ alertas: v, avisos: v, calendario: v, aurora: v });

test('arquivar o seguro caducado: sai da conta da pasta, das renovações, dos avisos e do calendário; o novo fica', async ({ page }) => {
  await preparar(page);
  let r = await ver(page);
  expect(r.pasta).toBe('2 docs'); expect(r.velho).toEqual(todos(true)); expect(r.cartaoCal).toBe(true); expect(r.cartaoRen).toBe(true);
  await page.evaluate(() => { archiveDoc('sv'); archiveCard('cv'); });
  r = await ver(page);
  expect(r.pasta).toBe('1 doc'); expect(r.velho).toEqual(todos(false)); expect(r.novo).toEqual(todos(true)); expect(r.telemovel).toBe(true);
  expect(r.cartaoCal).toBe(false); expect(r.cartaoRen).toBe(false);
  await page.evaluate(() => { restoreDoc('sv'); restoreCard('cv'); });
  r = await ver(page);
  expect(r.pasta).toBe('2 docs'); expect(r.velho).toEqual(todos(true)); expect(r.cartaoRen).toBe(true);
});

test('uma fatura arquivada já não aparece por pagar nem por ler', async ({ page }) => {
  await openApp(page); await createVault(page);
  const r = await page.evaluate(d => {
    documents.push({ id: 'f', title: 'Luz', cat: 'outro', file: { name: 'a.pdf', type: 'application/pdf', data: 'data:,' }, facts: { kind: 'fatura', entity: 'Luz Exemplo', total: 30, dueDate: d } });
    const n = () => aurInsights(true).filter(x => /^(due|unread)/.test(x.id)).length, a = n(); documents[0].archived = true; return [a, n()];
  }, dia(2));
  expect(r).toEqual([2, 0]);
});

test('apagar a pasta diz que também há um arquivado, e a pesquisa marca-o', async ({ page }) => {
  await preparar(page); await page.evaluate(() => { archiveDoc('sv'); window.__avAskManual = true; void deleteFolder('pf'); });
  await expect(page.locator('#av-ask')).toContainText('1 documento ('); await expect(page.locator('#av-ask')).toContainText('1 arquivado');
  await page.evaluate(() => avAskClose(false));
  await page.evaluate(() => { document.getElementById('search-input').value = 'seguro'; gsRun(); });
  const c = page.locator('#global-search-results .entry-card');
  await expect(c.filter({ hasText: 'Seguro antigo' })).toContainText('Arquivado'); await expect(c.filter({ hasText: 'Seguro novo' })).not.toContainText('Arquivado');
});

test('o que vai para a reciclagem (documentos e cartões) também deixa de contar e de avisar, sem reabrir a app', async ({ page }) => {
  await preparar(page);
  expect((await ver(page)).velho).toEqual(todos(true));
  await page.evaluate(() => { switchTab('docs'); openFolder('pf'); });
  const c = page.locator('#docs-grid .doc-card').filter({ hasText: 'Seguro antigo' });
  await c.click(); await page.locator('#avn-sheet [data-arg="deleteDoc"]').click({ delay: 1000 });
  await expect(c).toHaveCount(0); await expect(page.locator('#av-snack')).toContainText('reciclagem');
  await page.evaluate(() => { deleteCard('cv'); goToFolder(null); });
  let r = await ver(page);
  expect(r.pasta).toBe('1 doc'); expect(r.velho).toEqual(todos(false)); expect(r.novo).toEqual(todos(true)); expect(r.cartaoCal).toBe(false); expect(r.cartaoRen).toBe(false);
  await page.evaluate(() => { document.getElementById('search-input').value = 'seguro'; gsRun(); });
  await expect(page.locator('#global-search-results .entry-card')).toHaveCount(1); await page.evaluate(() => closeGlobalSearch());
  // recuperar volta a pô-lo na pasta
  await page.evaluate(() => restoreTrashItem(trash.findIndex(t => t.data && t.data.id === 'sv')));
  r = await ver(page); expect(r.pasta).toBe('2 docs'); expect(r.velho).toEqual(todos(true));
});

test('apagar e arquivar com o Início à vista: as Renovações e os avisos mudam logo', async ({ page }) => {
  await preparar(page);
  const tem = () => page.evaluate(() => [(document.getElementById('aur-alerts') || { textContent: '' }).textContent.includes('Seguro antigo')]);
  for (const f of ['archiveDoc', 'deleteDoc']) {
    await page.evaluate(() => { switchTab('dashboard'); renderAll(); aurAlertsRender(); }); expect(await tem()).toEqual([true]);
    await page.evaluate(f => window[f] ? window[f]('sv') : avFn(f)('sv'), f); expect(await tem(), f).toEqual([false]);
    if (f === 'archiveDoc') await page.evaluate(() => restoreDoc('sv'));
  }
});

test('apagar no Arquivo: o documento e o cartão saem logo da lista do Arquivo', async ({ page }) => {
  await preparar(page); await page.evaluate(() => { archiveDoc('sv'); archiveCard('cv'); switchTab('archive'); });
  const a = page.locator('#tab-archive'); await expect(a).toContainText('Seguro antigo'); await expect(a).toContainText('Banco Velho');
  await a.locator('.doc-card', { hasText: 'Seguro antigo' }).click(); await page.waitForTimeout(400); await page.locator('#avn-sheet .avn-del').click({ delay: 1000 }); await expect(a).not.toContainText('Seguro antigo');
  await a.locator('.doc-card', { hasText: 'Banco Velho' }).click(); await page.waitForTimeout(400); await page.locator('#avn-sheet .avn-del').click({ delay: 1000 }); await expect(a).not.toContainText('Banco Velho');
  await page.evaluate(() => switchTab('trash')); await expect(page.locator('#tab-trash')).toContainText('Seguro antigo');
});
