import { test, expect, openApp, createVault, confirmIdentity } from './fixtures.mjs';

// Cofre de passwords usado com cliques (cada botão dos cartões, barra lateral, pastas, arrastar)
const SEED = () => {
  vaultFolders.push({ id: 'f1', name: 'Trabalho', icon: '💼' });
  vault.push(
    { id: 'a1', name: 'Gmail', cat: 'email', user: "o'neil@mail.pt", pw: 'Segredo#1', url: 'gmail.com', tags: ["it's"], fields: [{ k: 'PIN', v: '4321' }], pwHistory: ['Antiga#0'], order: 0 },
    { id: 'b2', name: 'Banco', cat: 'banco', user: 'eu', pw: 'Banco#2', order: 1 },
    { id: 'c3', name: 'Intranet', cat: 'trabalho', user: 'eu', pw: 'Intra#3', folderId: 'f1', order: 2 },
  );
  renderAll(); switchTab('vault');
};

test.describe('Cofre de passwords', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(SEED);
    await page.evaluate(() => avFlushChunks && avFlushChunks());
  });

  test('não tem código dentro do HTML', async ({ page }) => {
    const found = async () => page.evaluate(() => [...document.querySelectorAll('#tab-vault *, .sidebar *')]
      .flatMap(el => [...el.attributes].filter(a => /^on/i.test(a.name)).map(a => (el.id || el.className) + ' ' + a.name)));
    expect(await found()).toEqual([]);
    await page.evaluate(() => { openVaultFolder('f1'); setView('compact'); });
    expect(await found()).toEqual([]);
  });

  test('cada conta: a folha e o «Ver» fazem tudo (copiar, mostrar, histórico, anexos, favorito, rever, editar, arquivar)', async ({ page }) => {
    const copied = [], folha = page.locator('#avn-sheet'), ver = page.locator('#read-modal'), abre = async id => { await page.locator('#card-' + id + ' .card-name').click(); await expect(folha).toHaveClass(/open/); };
    await page.exposeFunction('__copied', v => copied.push(v));
    await page.evaluate(() => { const o = copyText; copyText = (v, m) => { window.__copied(v); return o(v, m); }; vault[0].attachments = [{ id: 'x', name: 'recibo.txt', type: 'text/plain', size: 3, data: 'data:text/plain;base64,YWJj' }]; });
    await abre('a1');
    await folha.locator('[data-act="copyText"]').click();                         // utilizador (com apóstrofo)
    await folha.locator('[data-act="avnPw"]').click(); await confirmIdentity(page);   // pede confirmação (depois 60 s de folga)
    await expect(page.locator('#avn-pw')).toHaveText('Segredo#1');
    await folha.locator('[data-arg="toggleFav"]').click(); expect(await page.evaluate(() => vault.find(v => v.id === 'a1').fav)).toBe(true);
    await folha.locator('[data-arg="openReadMode"]').click(); await expect(ver).toHaveClass(/open/);
    await ver.locator('.read-field', { hasText: '4321' }).getByRole('button', { name: 'Copiar' }).click();   // campo extra
    await expect(page.locator('#hist-pw-a1-0')).toHaveText('••••••••'); await ver.locator('[data-act="toggleHistPw"]').click(); await expect(page.locator('#hist-pw-a1-0')).toHaveText('Antiga#0');
    await ver.locator('[data-act="avCopyHistPw"]').click(); await expect.poll(() => copied).toEqual(["o'neil@mail.pt", '4321', 'Antiga#0']);
    await expect(ver.locator('.att-chip')).toContainText('recibo.txt');
    await ver.locator('[data-act="readReviewed"]').click(); await expect(ver.locator('[data-act="readReviewed"]')).toContainText('Revista hoje');
    await ver.locator('[data-act="readEdit"]').click(); await expect(page.locator('#modal-overlay')).toHaveClass(/open/); await expect(page.locator('#f-name')).toHaveValue('Gmail');
    await page.evaluate(() => closeModal(true));
    await abre('b2'); await folha.locator('[data-arg="archiveEntry"]').click(); await expect.poll(() => page.evaluate(() => !!vault.find(v => v.id === 'b2').archived)).toBe(true);
  });

  test('categorias, etiquetas, pastas e vista', async ({ page }) => {
    // no PC há a barra ao lado; no telemóvel é a linha por cima da lista, que abre uma folha
    const phone = (page.viewportSize()?.width ?? 1280) <= 768;
    const pick = async (btn, fn, arg, desk) => { if (!phone) return desk.click(); await page.locator(btn).click(); await page.locator(`#cv-sheet [data-arg="${fn}"][data-arg2="${arg}"]`).click(); await expect(page.locator('#cv-sheet')).toBeHidden(); };
    const side = (act, arg) => page.locator(`.sidebar [data-act="${act}"][data-arg="${arg}"]`);
    await pick('#cv-cat', 'cat', 'banco', side('selectCat', 'banco'));
    expect(await page.evaluate(() => currentCat)).toBe('banco');
    await expect(page.locator('#card-b2')).toBeVisible();
    await expect(page.locator('#card-a1')).toHaveCount(0);
    await pick('#cv-cat', 'tag', "it's", side('selectTag', "it's"));
    expect(await page.evaluate(() => currentTag)).toBe("it's");
    if (!phone) await side('selectTag', '').click();
    await pick('#cv-cat', 'cat', 'all', side('selectCat', 'all'));
    expect(await page.evaluate(() => [currentCat, currentTag])).toEqual(['all', '']);

    await page.locator('.folder-card[data-act="openVaultFolder"]').click();
    expect(await page.evaluate(() => currentVaultFolderId)).toBe('f1');
    await expect(page.locator('#card-c3')).toBeVisible();
    await page.locator('#vault-breadcrumb [data-act="goToVaultFolder"][data-null]').click();
    expect(await page.evaluate(() => currentVaultFolderId)).toBeNull();

    await pick('#cv-more', 'view', 'compact', page.locator('#view-compact'));
    await expect(page.locator('#view-compact')).toHaveClass(/active/);
    await pick('#cv-more', 'view', 'normal', page.locator('#view-normal'));
    if (phone) await pick('#cv-sort', 'sort', 'name'); else await page.locator('#sort-select').selectOption('name');
    expect(await page.evaluate(() => [...document.querySelectorAll('#cards-grid .entry-card')].map(c => c.id))).toEqual(['card-b2', 'card-a1']);
  });

  test('arrastar um cartão muda a ordem', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 1280) <= 768, 'arrastar para reordenar é com rato (computador)');
    await page.locator('#card-b2').dragTo(page.locator('#card-a1'));
    const order = await page.evaluate(() => vault.filter(v => !v.folderId).sort((a, b) => a.order - b.order).map(v => v.id));
    expect(order).toEqual(['b2', 'a1']);
    expect(await page.evaluate(() => hasUnsaved)).toBe(true);
  });

  test('ids e textos com aspas não executam código', async ({ page }) => {
    await page.evaluate(() => {
      vault.push({ id: `x'");window.__xss=1;//`, name: '"><img src=x onerror=window.__xss=2>', cat: 'email', user: `'");window.__xss=3;//`, pw: 'p', fields: [{ k: 'k', v: `');window.__xss=4;//` }] });
      renderAll(); avFlushChunks(); AV_CC.authAt = Date.now();
    });
    const card = page.locator('.entry-card', { hasText: '"><img' });
    await card.locator('.card-name').click(); await page.locator('#avn-sheet [data-act="avnPw"]').click(); await page.locator('#avn-sheet [data-act="copyText"]').click();
    await page.locator('#avn-sheet [data-arg="openReadMode"]').click(); await page.locator('#read-modal .read-old [data-act="copyText"]').click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });
});
