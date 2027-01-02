import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.13 — tipografia legível, contraste, joia como saúde do cofre, ícones desenhados e pormenores
test.describe('v13.13 — design', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

  test('saúde do cofre é a joia: 8 facetas, acesas conforme a nota, com texto para leitores de ecrã', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'a', name: 'Banco', pw: 'benfica', cat: 'banco' }, { id: 'b', name: 'Mail', pw: 'Xk9!fA2#pQ2-mz', cat: 'email', pwUpdated: Date.now() }); renderAll(); switchTab('vault'); });
    const gem = page.locator('#vault-securebar .vsb-gem');
    await expect(gem.locator('.vsb-facet')).toHaveCount(8);
    const [score, lit] = await page.evaluate(() => [calcSecurityScore(), document.querySelectorAll('#vault-securebar .vsb-facet.on').length]);
    expect(lit).toBe(Math.round(score / 100 * 8));
    await expect(gem).toHaveAttribute('aria-label', new RegExp('Saúde do cofre: ' + score + ' em 100'));
    await expect(page.locator('#vault-securebar')).not.toContainText('AES-256');
  });

  test('nenhum texto visível com menos de 11 px nos ecrãs principais', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'a', name: 'Banco', pw: 'benfica', cat: 'banco', fav: true }); renderAll(); });
    for (const go of ["switchTab('dashboard')", "switchTab('vault')", "switchTab('docs')", "switchTab('totp')", "openSettings();switchSettingsTab('entrar')"]) {
      await page.evaluate(go);
      const small = await page.evaluate(() => [...document.querySelectorAll('#app *, .modal-overlay.open *')].filter(el => {
        if (!el.offsetParent || !el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
        if (el.closest('.topbar-logo,[aria-hidden="true"],svg')) return false;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        return fs > 0 && fs < 11;                                                   // 0 = texto escondido de propósito (só o ícone)
      }).map(el => (el.id || el.className || el.tagName) + ': ' + el.textContent.trim().slice(0, 20)));
      expect(small, go).toEqual([]);
      await page.evaluate(() => document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')));
    }
  });

  test('documentos: um só filtro com tudo, que conta o que está dentro das pastas', async ({ page }) => {
    await page.evaluate(() => { docFolders.push({ id: 'p', name: 'Casa', icon: '📁', parentId: null }); documents.push({ id: 'd1', title: 'Cartão', cat: 'pessoal', expiry: '2030-01-01', folderId: 'p' }, { id: 'd2', title: 'Passe', cat: 'outro', expiry: '2020-01-01', folderId: 'p' }); switchTab('docs'); renderDocs(); });
    await expect(page.locator('#dc-bar button')).toHaveCount(3); await expect(page.locator('#dc-bar')).toContainText('Todos'); await expect(page.locator('#dc-bar')).toContainText('2');
    await expect(page.locator('.folder-card')).toContainText('2 docs'); await expect(page.locator('.folder-card button')).toHaveCount(0);   // mudar o nome e apagar: dentro da pasta
    await page.locator('#dc-bar button').first().click(); await page.locator('.cv-r', { hasText: 'Expirados' }).click();
    await expect(page.locator('.doc-card')).toHaveCount(1); await expect(page.locator('.doc-card')).toContainText('Passe'); await expect(page.locator('.doc-card')).toContainText('Casa');
    await page.evaluate(() => { docPick('all'); openFolder('p'); }); await expect(page.locator('#docs-breadcrumb [data-act="openFolderModal"]')).toBeVisible();
  });

  test('«Nunca» bloquear em segundo plano pede confirmação; cancelar mantém o que estava', async ({ page }) => {
    await page.evaluate(() => { window.__avAskManual = true; localStorage.setItem('av_bg_lock', '15'); openSettings(); switchSettingsTab('entrar'); avSetBgLock(-1); });
    await expect(page.locator('#av-ask.open')).toContainText('Nunca bloquear em segundo plano?');
    await page.locator('#av-ask-no').click();
    expect(await page.evaluate(() => localStorage.getItem('av_bg_lock'))).toBe('15');
  });

  test('ícones desenhados (não emojis) na lista das Definições e na barra do Cofre; sem «🏠 Cofre» na raiz', async ({ page }) => {
    await page.evaluate(() => { switchTab('vault'); openSettings(); });
    expect(await page.evaluate(() => [...document.querySelectorAll('#s-list .hm-r')].every(r => r.querySelector('svg.av-ic')))).toBe(true);
    await page.evaluate(() => document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')));
    await expect(page.locator('#vault-newfolder-btn svg')).toHaveCount(1);
    await expect(page.locator('#vault-breadcrumb')).toBeHidden();
  });

  test('2FA: segundos e anel aparecem logo, sem «--»', async ({ page }) => {
    await page.evaluate(() => { totp.push({ id: 't1', name: 'Conta', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30 }); switchTab('totp'); renderTotp(); });
    await expect(page.locator('#totp-secs-t1')).toHaveText(/^\d+s$/);
  });

  test('pormenores finais: privacidade diz o que faz, ✕ nas Definições, ajuda sempre à mão', async ({ page }) => {
    await page.evaluate(() => applyPrivacy());
    await expect(page.locator('#privacy-btn')).toHaveAttribute('aria-label', 'Ocultar valores (modo de privacidade)');
    await page.evaluate(() => togglePrivacy());
    await expect(page.locator('#privacy-btn')).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => { togglePrivacy(); openSettings(); switchSettingsTab('sobre'); });
    await expect(page.locator('#settings-x')).toBeVisible();
    await expect(page.locator('#s-help-tour')).toBeVisible();
    await page.locator('#settings-x').click();
    await expect(page.locator('#settings-overlay')).not.toHaveClass(/open/);
  });
});

test('entrada (1.ª vez): diz por onde começar, e ao criar a ajuda explica a palavra-passe', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#l-first-use')).toContainText('Primeiro uso? Toca em Criar cofre');
  await page.locator('#l-btn-new').click();
  await expect(page.locator('#new-pw-hint')).toContainText('Pelo menos 12 caracteres');
});

