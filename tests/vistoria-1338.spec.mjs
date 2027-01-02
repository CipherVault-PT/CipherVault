import { execFileSync } from 'node:child_process';
import { test, expect, openApp, createVault, modalSettled } from './fixtures.mjs';

// v13.38 — vistoria à app inteira: o que estava partido e as listas que passaram a linhas com folha
const start = async (page, o = {}) => { await page.setViewportSize({ width: o.w || 384, height: 780 }); await openApp(page); await createVault(page); await page.evaluate(() => { localStorage.setItem('av_onb_hide', '1'); avNudge = () => {}; }); };
const folha = page => page.locator('#avn-sheet.open, .avn-sheet-ov.open').first();
const encher = page => page.evaluate(() => {
  assets.push({ id: 'g', kind: 'warranty', name: 'Torradeira', store: 'Loja Um', buyDate: '2026-12-01', years: '3', price: '49.9' }, { id: 'l', kind: 'license', name: 'Editor', key: 'AAAA-BBBB' },
    { id: 'v', kind: 'vehicle', name: 'Carro', plate: 'AA-00-BB', fuel: [] }, { id: 'd', kind: 'dates', name: 'Aniversário', date: '1990-02-10', yearly: true });
  subscriptions.push({ id: 's', name: 'Filmes', amount: '9.99', cycle: 'monthly', renewDay: '15' });
  wifiNets.push({ id: 'w', name: 'Casa', ssid: 'rede-casa', pw: 'segredo-wifi', sec: 'WPA' });
  personalInfo.push({ id: 'p', name: 'Ana', fields: [{ id: 'f', label: 'Número', value: '12345', sensitive: true }] });
  totp.push({ id: 't', name: 'Correio', account: 'ana', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, recovery: 'um-dois' });
  notes.push({ id: 'n', title: 'Compras', body: 'pão' }, { id: 'n2', title: 'Obras', body: 'tinta' });
  vault.push({ id: 'a', name: 'Antiga', user: 'ana', pw: 'segredo-1', cat: 'outro', archived: true });
  trash.push({ type: 'vault', data: { id: 'z', name: 'Apagada' }, deletedAt: Date.now() }); renderAll();
});

test('no repositório só há imagens da app: as fotografias de trabalho ficam de fora', () => {
  const l = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(f => /\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(f) && !/^(img|android|docs)\//.test(f));
  expect(l).toEqual([]);
});

test('garantias, licenças, veículos e datas: uma linha por item, e a folha com o resto', async ({ page }) => {
  await start(page); await encher(page);
  for (const [tab, nome, tem] of [['warranty', 'Torradeira', '49,90'], ['license', 'Editor', '••••'], ['vehicle', 'Carro', 'Abastecimentos'], ['dates', 'Aniversário', 'Todos os anos']]) {
    await page.evaluate(t => switchTab(t), tab);
    const r = page.locator('#' + tab + '-content .doc-card'); await expect(r).toHaveCount(1);
    await r.click(); await expect(folha(page)).toContainText(nome); await expect(folha(page)).toContainText(tem);
    await expect(folha(page)).toContainText('Editar'); await page.evaluate(() => avnClose());
  }
});

test('a chave de uma licença e a palavra-passe do Wi-Fi não estão na página até se pedir', async ({ page }) => {
  await start(page); await encher(page);
  await page.evaluate(() => assetOpen('l')); expect(await folha(page).innerHTML()).not.toContain('AAAA-BBBB');
  await folha(page).getByRole('button', { name: 'Mostrar ou esconder' }).click(); await expect(folha(page)).toContainText('AAAA-BBBB');
  await page.evaluate(() => { avnClose(); openWifiManager(); }); await page.locator('#wifimgr-list .doc-card').click();
  expect(await folha(page).innerHTML()).not.toContain('segredo-wifi');
  await folha(page).getByRole('button', { name: 'Mostrar ou esconder' }).click(); await expect(folha(page)).toContainText('segredo-wifi');
  await page.evaluate(() => { avnClose(); closeWifiManager(); switchTab('info'); });
  expect(await page.locator('#info-grid').innerHTML()).not.toContain('12345');
});

test('arquivo e reciclagem: tocar na linha, e restaurar na folha', async ({ page }) => {
  await start(page); await encher(page);
  await page.evaluate(() => switchTab('archive')); await page.locator('#archive-grid .doc-card').click();
  await folha(page).getByRole('button', { name: 'Restaurar' }).click(); await expect.poll(() => page.evaluate(() => vault.some(x => x.id === 'a' && !x.archived))).toBe(true);
  await page.evaluate(() => switchTab('trash')); await page.locator('#trash-grid .doc-card').click();
  await folha(page).getByRole('button', { name: 'Restaurar' }).click(); await expect.poll(() => page.evaluate(() => vault.some(x => x.id === 'z') && !trash.length)).toBe(true);
});

test('a folha da reciclagem atua no item que se abriu, mesmo que a lista mude por trás', async ({ page }) => {
  await start(page); await encher(page);
  await page.evaluate(() => { trashOpen('0'); trash.unshift({ type: 'vault', data: { id: 'outra', name: 'Outra' }, deletedAt: Date.now() }); });
  await folha(page).getByRole('button', { name: 'Restaurar' }).click(); await expect.poll(() => page.evaluate(() => vault.some(x => x.id === 'z'))).toBe(true);
  expect(await page.evaluate(() => trash.map(x => x.data.id))).toEqual(['outra']);
});

test('apagar na folha pede para manter premido: um toque não apaga', async ({ page }) => {
  await start(page); await encher(page);
  await page.evaluate(() => assetOpen('g')); await modalSettled(page); await folha(page).getByRole('button', { name: 'Apagar' }).click({ delay: 30 }); await page.waitForTimeout(200);
  expect(await page.evaluate(() => assets.some(a => a.id === 'g'))).toBe(true);
  await folha(page).getByRole('button', { name: 'Apagar' }).click({ delay: 1600 }); await expect.poll(() => page.evaluate(() => assets.some(a => a.id === 'g'))).toBe(false);
});

test('códigos 2FA: tocar copia, «⋯» abre as opções, e a proteção fica por baixo dos códigos', async ({ page }) => {
  await start(page); await encher(page); await page.evaluate(() => switchTab('totp'));
  await page.getByRole('button', { name: 'Opções de Correio' }).click(); await expect(folha(page)).toContainText('um-dois'); await page.evaluate(() => avnClose());
  const y = s => page.locator(s).evaluate(e => e.getBoundingClientRect().top);
  await expect(page.locator('#totp-setup')).toBeVisible(); expect(await y('#totp-grid')).toBeLessThan(await y('#totp-setup'));
});

test('subscrições e pessoas: a folha edita e muda o nome sem janelas do navegador', async ({ page }) => {
  await start(page); await encher(page); await page.evaluate(() => { window.__avAskManual = true; window.prompt = () => { throw new Error('prompt'); }; openSubsScreen(); });
  await page.locator('#subs-content .doc-card').click(); await expect(folha(page)).toContainText('9,99 € por mês'); await folha(page).getByRole('button', { name: 'Editar' }).click();
  await expect(page.locator('#sub-overlay')).toHaveClass(/open/); await page.evaluate(() => { closeSubModal(true); closeSubsScreen(); switchTab('info'); });
  await page.getByRole('button', { name: 'Opções de Ana' }).click(); await folha(page).getByRole('button', { name: 'Mudar o nome' }).click();
  await expect(page.locator('.av-ask-in')).toHaveValue('Ana'); await page.locator('.av-ask-in').fill('Rita'); await page.keyboard.press('Enter');
  await expect(page.locator('.info-person-name')).toHaveText('Rita');
});

test('notas no telemóvel: ou a lista ou a nota, com «‹ Notas» e o «voltar» do Android', async ({ page }) => {
  await start(page); await encher(page); await page.evaluate(() => switchTab('notes'));
  await expect(page.locator('.note-item')).toHaveCount(2); await expect(page.locator('#ne-body')).toBeHidden();
  await page.locator('.note-item').first().click(); await expect(page.locator('#ne-body')).toBeVisible(); await expect(page.locator('.note-item').first()).toBeHidden();
  await page.locator('#ne-body').fill('pão e leite'); await page.locator('#ne-back').click();
  await expect(page.locator('.note-item').first()).toContainText('pão e leite');
  await page.locator('.note-item').nth(1).click(); expect(await page.evaluate(() => avBackHandle())).toBe(true);
  await expect(page.locator('.note-item').first()).toBeVisible(); expect(await page.evaluate(() => avCurTab)).toBe('notes');
});

test('o cofre vazio não leva nota má, nem «nenhuma conta encontrada»', async ({ page }) => {
  await start(page); await page.evaluate(() => switchTab('vault')); await expect(page.locator('#cards-grid')).toContainText('Ainda não tens contas');
  await page.evaluate(() => switchTab('totp')); await expect(page.locator('#totp-setup')).toBeHidden();
  await page.evaluate(() => openHealthCheck()); await expect(page.locator('#hc-score-num')).toBeHidden();
  await page.evaluate(() => { closeHealthCheck(); vault.push({ id: 'a', name: 'Loja', pw: 'Segredo-Forte-2031!', cat: 'outro' }); renderAll(); openHealthCheck(); }); await expect(page.locator('#hc-score-num')).toBeVisible();
});

test('escolher o ícone de uma conta: os ícones vêm em grelha, não numa coluna', async ({ page }) => {
  await start(page); await page.evaluate(() => { openModal(); document.querySelectorAll('#modal-overlay details').forEach(d => d.open = true); toggleEmojiPicker(); });
  const n = await page.evaluate(() => { const o = [...document.querySelectorAll('#emoji-picker .emoji-opt')], t = o[0].getBoundingClientRect().top; return o.filter(e => Math.abs(e.getBoundingClientRect().top - t) < 2).length; });
  expect(n).toBeGreaterThanOrEqual(5);
});

const contraste = (page, sel) => page.evaluate(sel => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; }, lum = p => { const [r, g, b] = p.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const e = document.querySelector(sel); let b = e, f; while (b && (f = rgb(getComputedStyle(b).backgroundColor))[3] < 250) b = b.parentElement;
  const x = lum(rgb(getComputedStyle(e).color)), y = lum(f); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}, sel);
for (const modo of ['light', 'dark']) test(`visita guiada, sugestões e Google Authenticator leem-se bem (${modo})`, async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 780 }); await openApp(page); await createVault(page); await page.evaluate(m => setSkinMode(m), modo);
  await page.evaluate(() => avGaOpen()); await page.waitForTimeout(250); expect(await contraste(page, '.av-ga-box h4')).toBeGreaterThan(4.5); expect(await contraste(page, '.av-ga-sub')).toBeGreaterThan(4.5);
  await page.evaluate(() => { avGaClose(); avNudge('<b>Guarda o código</b> desta conta.', []); });
  await page.waitForTimeout(400); expect(await contraste(page, '#av-nudge .av-nudge-tx')).toBeGreaterThan(4.5); expect(await contraste(page, '#av-nudge b')).toBeGreaterThan(4.5);
  await page.evaluate(() => avTourStart()); await expect(page.locator('#avt-bub')).toBeVisible();
  for (const s of ['.avt-t', '.avt-d', '.avt-h']) expect(await contraste(page, s), s).toBeGreaterThan(4.5);
});

test('com a entrada em pausa, o ecrã não convida a deslizar para entrar', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 384, height: 780 }, hasTouch: true }); const page = await c.newPage(); await page.addInitScript(() => localStorage.setItem('cv_welcomed', '1'));
  await openApp(page); await createVault(page); await page.evaluate(async () => { await saveFile({ auto: true }); lockApp(); });
  await page.evaluate(() => { lockSwipeNeed = true; lockSwipeApply(); }); await expect(page.locator('#lk-swipe')).toBeVisible();
  await page.evaluate(() => { for (let i = 0; i < 6; i++) handleFailedAttempt(); });
  await expect(page.locator('#attempts-warn')).toContainText('Tenta outra vez daqui a'); await expect(page.locator('#lk-swipe')).toBeHidden(); await expect(page.locator('#master-entry')).toBeHidden(); await c.close();
});

test('tamanhos, dinheiro e títulos escritos como deve ser, nas duas línguas', async ({ page }) => {
  await start(page);
  expect(await page.evaluate(() => [3, 4000, 2500000].map(formatFileSize))).toEqual(['3 B', '3,9 KB', '2,4 MB']);
  expect(await page.evaluate(() => fmtMoney(1234.5).replace(/\s/g, ' '))).toBe('1234,50 €');
  const t = k => page.evaluate(k => { openAssetModal(k); const x = document.getElementById('asset-modal-title').textContent; closeAssetModal(true); return x; }, k);
  expect(await t('vehicle')).toBe('Novo veículo'); expect(await t('warranty')).toBe('Nova garantia');
  await page.evaluate(() => setLang('en')); expect(await t('vehicle')).toBe('New vehicle'); expect(await page.evaluate(() => fmtMoney(9.9))).toBe('€9.90'); expect(await page.evaluate(() => formatFileSize(4000))).toBe('3.9 KB');
});

test('os títulos das janelas só têm maiúscula no início', async ({ page }) => {
  await start(page);
  for (const l of ['pt', 'en']) {
    await page.evaluate(l => setLang(l), l);
    const mau = await page.evaluate(() => [...document.querySelectorAll('.modal-title,.content-title,.login-modal-title')].map(e => e.textContent.trim()).filter(x => /\s[A-ZÀ-Ú][a-zà-ú]/.test(x.replace(/Aurora Vault|Google Authenticator|Google Drive|Google|Drive|Wi-Fi|Chrome|Android|Aurora/g, ''))));
    expect(mau, l).toEqual([]);
  }
});

test('uma data escolhida aparece também por extenso', async ({ page }) => {
  await start(page); await encher(page); await page.evaluate(() => openAssetModal('warranty', 'g'));
  await expect(page.locator('#as-buyDate + .dt-say')).toHaveText('1 de dezembro de 2026');
  await page.locator('#as-buyDate').fill('2027-01-07'); await expect(page.locator('#as-buyDate + .dt-say')).toHaveText('7 de janeiro de 2027');
});

test('todas as janelas com título têm um ✕ que as fecha', async ({ page }) => {
  await start(page); expect(await page.evaluate(() => [...document.querySelectorAll('.modal-overlay[data-act]>.modal')].filter(m => m.querySelector('.modal-title') && !m.querySelector('.f-x,.av-x,.docview-close')).map(m => m.parentElement.id))).toEqual([]);
  await page.evaluate(() => openWifiManager()); await page.locator('#wifimgr-overlay .f-x').click(); await expect(page.locator('#wifimgr-overlay')).not.toHaveClass(/open/);
});

test('listas de escolha: com o dedo abre a folha da app, e escolher muda o campo', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });
  const page = await c.newPage(); await page.addInitScript(() => localStorage.setItem('cv_welcomed', '1')); await openApp(page); await createVault(page);
  await page.evaluate(() => { openSubModal(); }); await page.waitForTimeout(400); await page.locator('#sub-cycle').tap();
  await expect(folha(page)).toContainText('Anual'); await folha(page).getByRole('button', { name: 'Anual' }).tap();
  await expect(page.locator('#sub-cycle')).toHaveValue('yearly'); await expect(page.locator('#sub-renew-date')).toBeVisible(); await c.close();
});
