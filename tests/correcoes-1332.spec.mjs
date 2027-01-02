import { test, expect, openApp, createVault } from './fixtures.mjs';

const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const abrir = async page => { await openApp(page); await createVault(page); };

test.describe('notas', () => {
  test('o que se escreve fica na nota sem tocar em «Guardar»: ao abrir outra, ao mudar de separador e depois de bloquear', async ({ page }) => {
    await abrir(page);
    await page.evaluate(() => { notes.push({ id: 'n1', title: 'Primeira', body: 'antiga' }, { id: 'n2', title: 'Segunda', body: 'b' }); switchTab('notes'); selectNote('n1'); });
    await page.locator('#ne-body').press('End'); await page.keyboard.type(' e nova');
    await expect(page.locator('.note-item.active .note-item-preview')).toHaveText('antiga e nova');
    await page.evaluate(() => { selectNote('n2'); switchTab('dashboard'); switchTab('notes'); selectNote('n1'); });
    await expect(page.locator('#ne-body')).toHaveValue('antiga e nova');
    await page.locator('#ne-title').fill('Título novo');
    await page.evaluate(() => lockSafe());
    await page.waitForFunction(() => !masterKey && lockOnPwStep());
    await page.evaluate(async () => { setUnlockMode('master'); document.getElementById('master-pw').value = 'test-pass-1234'; await lockEnter(); });
    await page.waitForFunction(() => !!masterKey && notes.length === 2);
    expect(await page.evaluate(() => notes.find(n => n.id === 'n1'))).toMatchObject({ title: 'Título novo', body: 'antiga e nova' });
  });
  test('abrir uma nota e não escrever nada não marca o cofre como alterado', async ({ page }) => {
    await abrir(page);
    await page.evaluate(async () => { notes.push({ id: 'n1', title: 'Primeira', body: 'x' }); await saveFile({ auto: true }); markSaved(); switchTab('notes'); selectNote('n1'); });
    await page.locator('#ne-body').press('End');
    expect(await page.evaluate(() => hasUnsaved)).toBe(false);
  });
});

test('restaurar da reciclagem com a pasta já apagada: volta à raiz e fica à vista; um item que já tinha ficado sem pasta também', async ({ page }) => {
  await abrir(page);
  await page.evaluate(async () => {
    docFolders.push({ id: 'f', name: 'Casa', icon: '📁', parentId: null }); vaultFolders.push({ id: 'v', name: 'Trabalho', icon: '📁', parentId: null });
    documents.push({ id: 'd', title: 'Contrato', cat: 'outro', folderId: 'f' }, { id: 'o', title: 'Sem pasta', cat: 'outro', folderId: 'apagada' });
    vault.push({ id: 'c', name: 'Conta', pw: 'p', cat: 'outro', tags: [], folderId: 'v' }, { id: 'w', name: 'Conta solta', pw: 'p', cat: 'outro', tags: [], folderId: 'apagada' });
    deleteDoc('d'); deleteEntry('c'); await deleteFolder('f'); await deleteFolder('v', 'vault');
    while (trash.length) restoreTrashItem(0);
    switchTab('docs'); goToFolder(null);
  });
  await expect(page.locator('#docs-grid')).toContainText('Contrato'); await expect(page.locator('#docs-grid')).toContainText('Sem pasta');
  await page.evaluate(() => switchTab('vault'));
  await expect(page.locator('#card-c')).toBeVisible(); await expect(page.locator('#card-w')).toBeVisible();
  expect(await page.evaluate(() => [documents.find(d => d.id === 'd').folderId, vault.find(e => e.id === 'c').folderId])).toEqual([null, null]);
});

test('restaurar com a pasta ainda lá: volta à pasta', async ({ page }) => {
  await abrir(page);
  expect(await page.evaluate(() => {
    docFolders.push({ id: 'f', name: 'Casa', icon: '📁', parentId: null }); documents.push({ id: 'd', title: 'Contrato', cat: 'outro', folderId: 'f' });
    deleteDoc('d'); restoreTrashItem(0); return documents[0].folderId;
  })).toBe('f');
});

const JANELAS = [['cartão', 'openCardModal()', 'card-bank', 'card-overlay'], ['documento', 'openDocModal()', 'doc-title-input', 'doc-overlay'], ['subscrição', 'openSubModal()', 'sub-name', 'sub-overlay'],
  ['veículo', "openAssetModal('vehicle')", 'as-name', 'asset-overlay'], ['2FA', 'openTotpModal()', 'tf-name', 'totp-overlay'], ['cartão de loja', 'openStoreModal()', 'sc-name', 'store-overlay'],
  ['dado pessoal', "openInfoModal('p')", 'im-label', 'info-overlay']];
for (const [nome, abre, campo, janela] of JANELAS) test(`${nome}: fechar com algo escrito pergunta; sem nada escrito fecha logo`, async ({ page }) => {
  await page.addInitScript(() => { window.__avAskManual = true; });
  await abrir(page);
  const ov = page.locator('#' + janela), abrirJanela = () => page.evaluate(a => { if (!personalInfo.length) personalInfo.push({ id: 'p', name: 'Ana', fields: [] }); (0, eval)(a); }, abre);
  const fora = () => page.evaluate(id => document.getElementById(id).dispatchEvent(new MouseEvent('click', { bubbles: true })), janela);
  await abrirJanela(); await fora();
  await expect(ov).not.toHaveClass(/open/); expect(await page.evaluate(() => avAskOpen())).toBe(false);
  await abrirJanela(); await page.locator('#' + campo).fill('escrito'); await fora();
  await expect(page.locator('#av-ask.open')).toContainText('Descartar alterações?'); await expect(ov).toHaveClass(/open/);
  await page.evaluate(() => avAskClose(false)); await expect(page.locator('#' + campo)).toHaveValue('escrito');
  await page.keyboard.press('Escape'); await expect(page.locator('#av-ask.open')).toBeVisible(); await expect(ov).toHaveClass(/open/);
  await page.locator('#av-ask-ok').click(); await expect(ov).not.toHaveClass(/open/);
  // ao bloquear não fica nenhuma cópia do que estava escrito nem pergunta por cima do ecrã de entrada
  await abrirJanela(); await page.locator('#' + campo).fill('escrito'); await page.evaluate(() => lockApp());
  expect(await page.evaluate(() => [FORMS.size, avAskOpen()])).toEqual([0, false]);
});

test('guardar não pergunta nada', async ({ page }) => {
  await page.addInitScript(() => { window.__avAskManual = true; });
  await abrir(page);
  expect(await page.evaluate(() => {
    openStoreModal(); document.getElementById('sc-name').value = 'Loja'; document.getElementById('sc-number').value = '123'; saveStoreCard();
    return [storeCards.length, avAskOpen(), document.getElementById('store-overlay').classList.contains('open')];
  })).toEqual([1, false, false]);
});

test.describe('datas', () => {
  const fuso = (nome, timezoneId, quando, fn) => test.describe(() => { test.use({ timezoneId }); test(nome, async ({ page }) => { await page.clock.setFixedTime(new Date(quando)); await abrir(page); await fn(page); }); });
  const proxima = page => page.evaluate(() => { homeRender(); return avAlertsModel().map(a => a.t.replace(/<[^>]+>/g, '')).join('|') + '|' + subscriptions.map(s => avRelDays(avDayN(subNextCharge(s)), false)).join('|'); });
  fuso('no verão, uma anual que renova hoje diz «hoje»', 'Europe/Lisbon', '2027-07-10T10:00:00+01:00', async page => {
    await page.evaluate(() => subscriptions.push({ id: 'a', name: 'Anual', amount: 10, cycle: 'yearly', renewDate: '2027-07-10' })); expect(await proxima(page)).toContain('hoje');
  });
  fuso('a mudança da hora não acrescenta um dia', 'Europe/Lisbon', '2027-10-20T10:00:00+01:00', async page => {
    await page.evaluate(() => subscriptions.push({ id: 'm', name: 'Mensal', amount: 5, cycle: 'monthly', renewDay: '5' })); expect(await proxima(page)).toContain('16 dias');
  });
  fuso('nos Açores, as datas são as que se escreveram', 'Atlantic/Azores', '2027-02-10T10:00:00-01:00', async page => {
    expect(await page.evaluate(() => {
      documents.push({ id: 'd', title: 'D', cat: 'outro', expiry: '2027-02-12' }); subscriptions.push({ id: 's', name: 'S', amount: 1, cycle: 'yearly', renewDate: '2027-02-12' });
      assets.push({ id: 'v', kind: 'vehicle', name: 'V', insurance: '2027-02-12' }, { id: 'a', kind: 'dates', name: 'A', date: '1990-02-12', yearly: true });
      return calCollectEvents().map(e => calDaysUntil(e.date));
    })).toEqual([2, 2, 2, 2]);
  });
  fuso('à meia-noite e meia, o abastecimento fica com a data de hoje', 'Europe/Lisbon', '2027-07-10T00:30:00+01:00', async page => {
    expect(await page.evaluate(() => { assets.push({ id: 'v', kind: 'vehicle', name: 'V' }); openFuelModal('v'); return document.getElementById('fuel-date').value; })).toBe('2027-07-10');
  });
  test('um mês depois de 31 de janeiro é o fim de fevereiro', async ({ page }) => {
    await openApp(page); expect(await page.evaluate(() => avIsoDay(aurAddMonths(new Date(2027, 0, 31), 1)))).toBe('2027-02-28');
  });
});

test('calendário: cada evento aparece uma vez em «Próximos eventos», e os feriados do ano que vem também', async ({ page }) => {
  await abrir(page);
  await page.evaluate(d => { documents.push({ id: 'd', title: 'Passe', cat: 'outro', expiry: d }); openCalendar(); }, dia(5));
  await expect(page.locator('#cal-upcoming .cal-detail-label', { hasText: 'Passe' })).toHaveCount(1);
  expect(await page.evaluate(() => { const y = new Date().getFullYear(); return calComing(y).filter(e => e.type === 'holiday').map(e => e.date.getFullYear() - y).join(''); })).toBe('0'.repeat(14) + '1'.repeat(14));
});

test('próximos eventos: o cartão tem o nome do banco e tocar leva ao documento, na pasta dele', async ({ page }) => {
  await abrir(page);
  await page.evaluate(([d, m]) => {
    docFolders.push({ id: 'f', name: 'Seguros', icon: '📁', parentId: null }); documents.push({ id: 'd', title: 'Apólice', cat: 'outro', expiry: d, folderId: 'f' });
    bankCards.push({ id: 'c', bank: 'Banco Azul', expiry: m }); setDocValidityFilter('expired'); switchTab('dashboard'); openCalendar();
  }, [dia(3), dia(20).slice(5, 7) + '/' + dia(20).slice(2, 4)]);
  await page.locator('.cal-up-item', { hasText: 'Apólice' }).click(); await expect(page.locator('#calendar-overlay')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [avActiveTab(), currentFolderId, currentDocValidityFilter])).toEqual(['docs', 'f', 'all']);
  await expect(page.locator('#avn-sheet')).toContainText('Apólice');
  await page.evaluate(() => { avnClose(); openCalendar(); }); await page.locator('.cal-up-item', { hasText: 'Banco Azul' }).click();
  await expect(page.locator('#cc-c')).toHaveClass(/av-flash/);
  expect(await page.evaluate(() => { archiveCard('c'); return activityLog[0].name; })).toBe('Banco Azul');
});

test('mudar de separador fecha a pesquisa', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { notes.push({ id: 'n', title: 'Nota', body: 'x' }); vault.push({ id: 'a', name: 'Conta', pw: 'p', cat: 'outro', tags: [] }); document.getElementById('search-input').value = 'conta'; gsRun(); });
  await expect(page.locator('#global-search-results')).toBeVisible();
  await page.evaluate(() => switchTab('notes'));
  await expect(page.locator('#global-search-results')).toBeHidden(); await expect(page.locator('#search-input')).toHaveValue('');
});

test('valores impossíveis não se guardam e dizem porquê', async ({ page }) => {
  await abrir(page);
  await page.evaluate(async () => { await openCardModal(); document.getElementById('card-bank').value = 'Banco'; document.getElementById('card-expiry').value = '13/30'; saveCard(); });
  await expect(page.locator('#card-expiry-err')).toContainText('mês/ano'); expect(await page.evaluate(() => bankCards.length)).toBe(0);
  await page.evaluate(() => { document.getElementById('card-expiry').value = '12/30'; saveCard(); }); expect(await page.evaluate(() => bankCards.length)).toBe(1);
  const sub = (dia, ciclo, data) => page.evaluate(([dia, ciclo, data]) => {
    openSubModal(); const v = (i, x) => { document.getElementById(i).value = x; }; v('sub-name', 'S'); v('sub-amount', '5'); v('sub-renew-day', dia); v('sub-cycle', ciclo); updateSubCycleUI(); v('sub-renew-date', data); saveSub(); return subscriptions.length;
  }, [dia, ciclo, data]);
  expect(await sub('45', 'monthly', '')).toBe(0); await expect(page.locator('#sub-renew-day-err')).toContainText('1 a 31');
  expect(await sub('1', 'yearly', '')).toBe(0); await expect(page.locator('#sub-renew-date-err')).toContainText('data de renovação');
  expect(await sub('31', 'monthly', '')).toBe(1); expect(await sub('1', 'yearly', '2027-05-01')).toBe(2);
});

test('em inglês, o campo do cartão de loja também está em inglês', async ({ page }) => {
  await openApp(page); await page.evaluate(() => setLang('en'));
  await expect(page.locator('#sc-number')).toHaveAttribute('placeholder', 'The number under the barcode');
});

for (const lang of ['pt', 'en']) for (const width of [320, 384]) test(`nota aberta (${lang}, ${width}px): os botões cabem com o texto todo`, async ({ page }) => {
  await page.setViewportSize({ width, height: 780 }); await abrir(page);
  await page.evaluate(l => { setLang(l); notes.push({ id: 'n', title: 'Nota', body: 'x' }); switchTab('notes'); selectNote('n'); }, lang);
  await expect(page.locator('#ne-archive-btn')).toBeVisible();
  expect(await page.evaluate(() => [...document.querySelectorAll('#ne-actions .btn')].filter(b => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent))).toEqual([]);
});

for (const width of [320, 384, 1200]) test(`Wi-Fi (${width}px): sai do Início e partilha-se nas Definições`, async ({ page }) => {
  await page.setViewportSize({ width, height: 780 }); await abrir(page);
  await page.evaluate(() => { wifiNets.push({ id: 'w', name: 'Casa', ssid: 'Rede Exemplo Comprida 5G', pw: 'exemplo-123', sec: 'WPA' }); renderAll(); switchTab('dashboard'); });
  await expect(page.locator('#tab-dashboard')).not.toContainText('Casa');
  await page.evaluate(() => openSettings()); await expect(page.locator('#s-list [data-arg="wifi"]')).toContainText(/Partilhar Wi-Fi/); await page.locator('#s-list [data-arg="wifi"]').click();
  await expect(page.locator('#wifimgr-overlay')).toHaveClass(/open/);
  expect(await page.evaluate(() => { const m = document.querySelector('#wifimgr-overlay .modal'); return m.scrollWidth - m.clientWidth; })).toBeLessThanOrEqual(0);
  await page.locator('#wifimgr-list .doc-card').click(); await page.getByRole('button', { name: 'Mostrar o QR' }).click(); await expect(page.locator('#qr-overlay')).toContainText('Casa');
  await page.evaluate(() => { closeQrModal(); closeWifiManager(); closeSettings(); setLang('en'); openSettings(); }); await expect(page.locator('#s-list [data-arg="wifi"]')).toContainText(/Share Wi-Fi/);
});

test('Aspeto: sem transições para escolher nem tema automático; quem o tinha ligado fica no modo em que estava', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('av_theme_auto', '1'); localStorage.setItem('av_swipe_style', 'reveal'); } });
  await abrir(page);
  expect(await page.evaluate(() => [currentTheme, document.documentElement.dataset.theme, localStorage.getItem('av_theme_auto'), localStorage.getItem('av_swipe_style')])).toEqual(['light', 'light', null, null]);
  await page.emulateMedia({ colorScheme: 'dark' }); await page.reload(); expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');   // já não muda sozinho
  const aspeto = await page.evaluate(() => document.querySelector('[data-sec="aspeto"]').textContent); expect(aspeto).not.toMatch(/Transições|automático/i);
});

test('Definições: ao descer, o título fica inteiro no cimo e o fim da página fica acima dos botões do Android', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 780 }); await abrir(page);
  await page.evaluate(() => { document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'); openSettings(); });
  const r = await page.locator('#settings-overlay .modal').evaluate(async m => {
    m.scrollTop = m.scrollHeight; await new Promise(f => setTimeout(f, 400));
    const a = m.getBoundingClientRect(), t = document.getElementById('settings-title').getBoundingClientRect(), b = [...m.querySelectorAll('button')].filter(x => x.getClientRects().length).pop().getBoundingClientRect();
    return { cima: t.top - a.top, baixo: innerHeight - b.bottom };
  });
  expect(r.cima).toBeGreaterThanOrEqual(8); expect(r.baixo).toBeGreaterThanOrEqual(48);
});
