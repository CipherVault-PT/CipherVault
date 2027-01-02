import { test, expect, openApp, createVault } from './fixtures.mjs';

const start = async page => { await openApp(page); await createVault(page); };
const csv = async (page, text, enc) => {
  await page.evaluate(() => closeImport());
  await page.setInputFiles('#csv-input-app', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from(text, enc || 'utf8') });
  await expect(page.locator('#import-overlay')).toHaveClass(/open/);
};

test('exportar para PDF: cancelar não cria ficheiro nenhum; criar usa o nome escrito', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { window.__avAskManual = true; vault.push({ id: 'a', name: 'Loja', user: 'ana', pw: 'segredo-1', cat: 'outro' }); avPlainExportOk = async () => true; window.__f = []; downloadBlob = (b, n) => { b.text().then(t => __f.push([n, t])); }; exportPDF(); });
  await expect(page.locator('#av-ask')).toHaveClass(/open/);
  await page.locator('#av-ask-no').click(); await page.waitForTimeout(300);
  expect(await page.evaluate(() => __f.length)).toBe(0);
  await page.evaluate(() => { exportPDF(); });
  await page.locator('#pdf-name').fill('Ana'); await page.locator('#av-ask-ok').click();
  await expect.poll(() => page.evaluate(() => __f.length)).toBe(1);
  const [n, t] = await page.evaluate(() => __f[0]);
  expect(n).toMatch(/^ciphervault_Ana_/); expect(t).toContain('segredo-1'); expect(t).toContain('<th>Palavra-passe</th>'); expect(t).not.toContain('<th>Password</th>');
});

test('importar: 2FA, notas e contas sem palavra-passe vêm; o que não vem é dito antes de se apagar o ficheiro', async ({ page }) => {
  await start(page);
  await csv(page, 'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n'
    + 'T,1,login,Loja,,,0,https://l.pt,ana,abc123,JBSWY3DPEHPK3PXP\n,,note,Nota minha,"linha 1\nlinha 2",,0,,,,\n,,login,Sem chave,,,0,https://s.pt,rui,,\n,,card,Cartão,,,0,,,,\n,,login,Má,,,0,https://m.pt,eva,x,!!!\n');
  const p = page.locator('#import-preview');
  await expect(p).toContainText('3 contas'); await expect(p).toContainText('1 nota'); await expect(p).toContainText('1 código 2FA'); await expect(p).toContainText('1 sem palavra-passe');
  await expect(p).toContainText('Não vem'); await expect(p).toContainText('1 código 2FA que a app não sabe ler'); await expect(p).toContainText('1 linha que não é conta nem nota');
  await expect(p).not.toContainText('Apaga o ficheiro');
  await page.locator('#import-confirm-btn').click();
  expect(await page.evaluate(() => [vault.map(v => [v.name, v.user, v.pw]), notes.map(n => [n.title, n.body]), totp.map(t => [t.name, t.account, t.secret, t.digits, t.period])])).toEqual([
    [['Loja', 'ana', 'abc123'], ['Sem chave', 'rui', ''], ['Má', 'eva', 'x']], [['Nota minha', 'linha 1\nlinha 2']], [['Loja', 'ana', 'JBSWY3DPEHPK3PXP', 6, 30]]]);
  await csv(page, 'name,url,username,password\nA,https://a.pt,ana,x\n');
  await expect(p).toContainText('1 conta.'); await expect(p).toContainText('Apaga o ficheiro');
});

test('importar com o 2FA trancado: diz que os códigos ficam para depois', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { totpRecWrap = { x: 1 }; totpUnlocked = false; });
  await csv(page, 'name,url,username,password,totp\nA,https://a.pt,ana,x,JBSWY3DPEHPK3PXP\n');
  await expect(page.locator('#import-preview')).toContainText('abre o 2FA e importa outra vez');
  await page.locator('#import-confirm-btn').click();
  expect(await page.evaluate(() => totp.length)).toBe(0);
});

test('importar ficheiros do Excel: «;», tabulações e acentos em ANSI', async ({ page }) => {
  await start(page);
  for (const [t, enc] of [['nome;url;utilizador;palavra-passe\nGinásio;https://g.pt;ana;"a;b,c"\n', 'latin1'], ['nome\turl\tutilizador\tpalavra-passe\nGinásio\thttps://g.pt\tana\ta;b,c\n'], ['"nome","url","utilizador","palavra-passe"\n"Ginásio","https://g.pt","ana","a;b,c"\n']]) {
    await csv(page, t, enc);
    expect(await page.evaluate(() => pendingImportData.map(e => [e.name, e.user, e.pw]))).toEqual([['Ginásio', 'ana', 'a;b,c']]);
  }
});

test('valores com vírgula, seja qual for o idioma do telemóvel', async ({ page }) => {
  await start(page);
  expect(await page.evaluate(() => ['12,99', '12.99', '1.299,50', '1,299.50', '€ 7', '0,5', 'abc', '', '1,2,3'].map(avNum))).toEqual([12.99, 12.99, 1299.5, 1299.5, 7, 0.5, NaN, NaN, NaN]);
  await page.evaluate(() => { openSubsScreen(); openSubModal(); });
  await page.locator('#sub-name').fill('Ginásio'); await page.locator('#sub-amount').focus(); await page.keyboard.type('12,99');
  await page.evaluate(() => saveSub());
  expect(await page.evaluate(() => subscriptions[0].amount)).toBe(12.99);
  await page.evaluate(() => editSub(subscriptions[0].id)); await expect(page.locator('#sub-amount')).toHaveValue('12,99');
  await page.locator('#sub-amount').fill('abc'); await page.evaluate(() => saveSub());
  await expect(page.locator('#sub-amount-err')).toContainText('9,99'); expect(await page.evaluate(() => subscriptions[0].amount)).toBe(12.99);
  await page.evaluate(() => { closeSubModal(true); closeSubsScreen(); openAssetModal('warranty'); });
  await page.locator('#as-name').fill('TV'); await page.locator('#as-years').fill('3'); await page.locator('#as-buyDate').fill('2026-01-02'); await page.locator('#as-price').fill('249,90');
  await page.evaluate(() => saveAsset()); expect(await page.evaluate(() => assets[0].price)).toBe('249.9');
  await page.evaluate(() => { assets.push({ id: 'v', kind: 'vehicle', name: 'V' }); openFuelModal('v'); });
  await page.locator('#fuel-liters').fill('45,2'); await page.locator('#fuel-euros').fill('72,5'); await page.evaluate(() => addFuel());
  expect(await page.evaluate(() => { const f = assets[1].fuel[0]; return [f.liters, f.euros]; })).toEqual(['45.2', '72.5']);
});

test('29 de fevereiro: dia 28 nos anos que não o têm, dia 29 nos que têm', async ({ page }) => {
  for (const [hoje, espera] of [['2027-02-10', '2027-02-28'], ['2027-06-10', '2028-02-29'], ['2028-02-29', '2028-02-29'], ['2028-03-01', '2029-02-28']]) {
    await page.clock.setFixedTime(new Date(hoje + 'T10:00:00'));
    if (hoje === '2027-02-10') await openApp(page);
    expect(await page.evaluate(() => [avIsoDay(subNextCharge({ cycle: 'yearly', renewDate: '2024-02-29' })), avIsoDay(assetDates({ kind: 'dates', date: '2000-02-29', yearly: true })[0].date)]), hoje).toEqual([espera, espera]);
  }
});

test('Início: com mais de 8 favoritas há um botão para as ver todas', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { for (let i = 0; i < 12; i++) vault.push({ id: 'f' + i, name: 'Conta ' + i, pw: 'x', cat: 'outro', fav: true, order: i }); renderAll(); });
  await expect(page.locator('.hm-fav')).toHaveCount(8);
  await page.locator('.hm-all').click(); await expect(page.locator('.hm-fav')).toHaveCount(12); await expect(page.locator('.hm-all')).toHaveText('Ver menos');
  await page.locator('.hm-all').click(); await expect(page.locator('.hm-fav')).toHaveCount(8);
  await page.evaluate(() => { vault.splice(8); renderAll(); }); await expect(page.locator('.hm-all')).toHaveCount(0);
});

test('categoria que ficou sem contas: di-lo e mostra o caminho de volta', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { vault.push({ id: 'a', name: 'A', pw: 'x', cat: 'email', tags: [] }, { id: 'b', name: 'B', pw: 'x', cat: 'outro', tags: [] }); renderAll(); switchTab('vault'); selectCat('email'); deleteEntry('a'); });
  const e = page.locator('#cards-grid .empty-state');
  await expect(e).toContainText('Não há contas em «Email»'); await page.waitForTimeout(200); await expect(e).not.toContainText('para começar');
  await e.locator('button').click(); await expect(page.locator('#cards-grid .entry-card')).toHaveCount(1);
});

for (const [nome, w, h, fs] of [['deitado', 740, 360, ''], ['deitado largo', 915, 412, ''], ['letra a 130 %', 360, 780, '130%'], ['letra a 150 %', 384, 832, '150%']]) test('ecrã de entrada com impressão digital cabe todo: ' + nome, async ({ page }) => {
  await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
  await page.setViewportSize({ width: w, height: h });
  await start(page);
  await page.evaluate(async fs => {
    document.documentElement.style.fontSize = fs; await saveFile({ auto: true }); bioSupported = async () => true; doBioUnlock = async () => 'cancelled';
    await idbSet('qu_bio', { credId: new Uint8Array(8), salt: new Uint8Array(16), iv: new Uint8Array(12), wrapped: new Uint8Array(32) });
    lockApp(); pendingVaultFile = null; pendingVaultText = null; await lockDirectInit(); await refreshQuickUnlock(true); document.getElementById('pwa-install-btn').style.display = 'none';
  }, fs);
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => ['.lnav-right', '.lnav-links', '.sk-joia', '.sk-brand', '#lk-more', '#lk-swipe', '.lock-footer>div:last-child'].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return [s, b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight]; }));
  expect(r.filter(x => !x[1])).toEqual([]);
});

for (const w of [320, 360, 412]) test('«Mais»: nenhuma palavra partida ao meio (' + w + ' px)', async ({ page }) => {
  await page.setViewportSize({ width: w, height: 780 });
  await start(page);
  await page.evaluate(() => { ['warranty', 'license', 'vehicle', 'dates'].forEach(k => assets.push({ id: k, kind: k, name: k })); markUnsaved(); skMoreOpen(); });
  // cada palavra cabe numa linha: o retângulo dela não pode ter duas
  expect(await page.evaluate(() => [...document.querySelectorAll('.sk-more-it')].flatMap(b => { const t = b.lastChild, out = []; for (const m of t.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); if (r.getClientRects().length > 1) out.push(m[0]); } return out; }))).toEqual([]);
});

test('etiquetas: Enter, vírgula (também nos teclados do Android) e o que ficou escrito ao guardar', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { openModal(); document.querySelectorAll('#modal-overlay details').forEach(d => { d.open = true; }); });
  await page.locator('#f-name').fill('Loja');
  await page.locator('#tag-input').click(); await page.keyboard.type('casa'); await page.keyboard.press('Enter'); await page.keyboard.type('obra,');
  await page.evaluate(() => { const i = document.getElementById('tag-input'); i.value = 'férias,'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', keyCode: 229, bubbles: true })); i.dispatchEvent(new InputEvent('input', { bubbles: true })); });
  await expect(page.locator('#tag-pills .tag-pill')).toHaveText([/casa/, /obra/, /férias/]);
  await page.locator('#tag-input').fill('casa'); await page.evaluate(() => saveEntry());
  expect(await page.evaluate(() => vault[0].tags)).toEqual(['casa', 'obra', 'férias']);
  await page.evaluate(() => { editEntry(vault[0].id); document.getElementById('tag-input').value = 'nova'; saveEntry(); });
  expect(await page.evaluate(() => vault[0].tags)).toEqual(['casa', 'obra', 'férias', 'nova']);
});

test('contas repetidas: aconselha a manter a mais recente, avisa se as palavras-passe são diferentes e deixa escolher', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { vault.push({ id: 'velha', name: 'Loja', user: 'ana', pw: 'ANTIGA', cat: 'outro', pwUpdated: 1e12 }, { id: 'nova', name: 'loja', user: 'Ana', pw: 'NOVA', cat: 'outro', pwUpdated: 1.7e12 }); openDedupeModal(); });
  const rows = page.locator('#dedupe-list .dedupe-entry');
  await expect(rows.first()).toContainText('a mais recente'); await expect(rows.first()).toContainText('2023'); await expect(page.locator('#dedupe-list')).toContainText('são diferentes');
  expect(await page.locator('#dedupe-list [data-act="removeDuplicate"]').evaluateAll(b => b.map(x => x.dataset.arg))).toEqual(['nova', 'velha']);
  await page.locator('#dedupe-list [data-arg="velha"]').click({ delay: 1000 });
  expect(await page.evaluate(() => [vault.map(v => v.pw), trash.map(t => t.data.pw)])).toEqual([['NOVA'], ['ANTIGA']]);
});

const ALL = () => {
  subscriptions.push({ id: '1', name: 'Zebra TV', amount: 1, cycle: 'monthly', renewDay: '1' }); storeCards.push({ id: '2', name: 'Zebra Loja', number: '1' });
  personalInfo.push({ id: '3', name: 'Ana', fields: [{ id: '4', label: 'Nº da zebra', value: 'segredo77', sensitive: true }] });
  assets.push({ id: '5', kind: 'vehicle', name: 'Zebra carro', fuel: [{ id: 'z', date: '2027-01-01', liters: '4', euros: '5' }] }); wifiNets.push({ id: '6', ssid: 'Zebra wifi', name: 'Zebra', pw: 'x' });
};
test('«Pesquisar em tudo» encontra tudo, e não mostra dados escondidos', async ({ page }) => {
  await start(page);
  await page.evaluate(ALL);
  const run = q => page.evaluate(q => { document.getElementById('search-input').value = q; gsRun(); return [...document.querySelectorAll('.gs-more')].map(x => x.textContent.trim()); }, q);
  const r = await run('zebra'); expect(r).toHaveLength(5); expect(r.join('|')).not.toContain('segredo77');
  expect(await run('segredo77')).toEqual(['Nº da zebra🆔 Ana']);
  await run('zebra carro'); await page.locator('.gs-more').click(); await expect(page.locator('#tab-vehicle')).toHaveClass(/active/);
  await expect(page.locator('#global-search-results')).toBeHidden();
  await run('zebra tv'); await page.locator('.gs-more').focus(); await page.keyboard.press('Enter'); await expect(page.locator('#subsscreen-overlay')).toHaveClass(/open/);
});

test('apagar subscrições, cartões de loja, bens, Wi-Fi e dados pessoais: vai para a reciclagem, com «Desfazer» e volta igual', async ({ page }) => {
  await start(page);
  await page.evaluate(ALL);
  const all = () => page.evaluate(() => JSON.stringify([subscriptions, storeCards, personalInfo, assets, wifiNets]));
  const before = await all(), del = ["deleteSub('1')", "deleteStoreCard('2')", "deleteInfoField('3','4')", "deleteAsset('5')", "deleteWifiNet('6')"];
  for (const d of del) { await page.evaluate(d => (0, eval)(d), d); await page.locator('#av-snack .av-snack-b').click(); expect(await all(), d).toBe(before); expect(await page.evaluate(() => trash.length)).toBe(0); }
  await page.evaluate(d => { d.forEach(x => (0, eval)(x)); deletePerson('3'); switchTab('trash'); }, del);
  await expect(page.locator('#trash-grid .trash-card')).toHaveCount(6);
  for (const n of ['Zebra TV', 'Zebra Loja', 'Nº da zebra', 'Zebra carro', 'Zebra', 'Ana']) await expect(page.locator('#trash-grid')).toContainText(n);
  // o dado volta mesmo com a pessoa apagada; ao restaurar tudo nada se perde
  await page.evaluate(() => { const i = trash.findIndex(x => x.type === 'field'); restoreTrashItem(i); });
  expect(await page.evaluate(() => personalInfo.map(p => [p.name, p.fields.length]))).toEqual([['Ana', 1]]);
  await page.evaluate(() => { while (trash.length) restoreTrashItem(0); });
  expect(await page.evaluate(() => [subscriptions.length, storeCards.length, assets[0].fuel.length, wifiNets.length])).toEqual([1, 1, 1, 1]);
  // um tipo que esta versão não conhece não se perde ao tentar restaurar
  expect(await page.evaluate(() => { trash.push({ type: 'futuro', data: { id: 'q' }, deletedAt: Date.now() }); return [restoreTrashItem(0), trash.length]; })).toEqual([false, 1]);
});

test('notas: uma nota em que nada se escreveu não fica', async ({ page }) => {
  await start(page);
  const n = () => page.evaluate(() => notes.map(x => x.title));
  await page.evaluate(() => { switchTab('notes'); newNote(); newNote(); newNote(); }); expect(await n()).toEqual(['']);
  await page.evaluate(() => switchTab('vault')); expect(await n()).toEqual([]);
  await page.evaluate(() => { switchTab('notes'); newNote(); }); await page.locator('#ne-title').fill('Lista');
  await page.evaluate(() => newNote()); await page.evaluate(() => selectNote(notes[0].id)); expect(await n()).toEqual(['Lista']);
  await page.evaluate(() => { switchTab('vault'); switchTab('notes'); }); expect(await n()).toEqual(['Lista']);
});

test('«Apagar já» apaga o item que se viu, mesmo que a lista mude com a pergunta aberta', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    window.__avAskManual = true;
    const it = (id, n) => ({ type: 'note', data: { id, title: n }, deletedAt: Date.now() - n.length });
    trash = [it('a', 'A'), it('b', 'BB')];
    const p = deleteTrashForever(1); await new Promise(r => setTimeout(r, 50));
    trash = JSON.parse(JSON.stringify([it('c', 'CCC'), ...trash])); avAskClose(true); await p; const um = trash.map(x => x.data.id);
    const e = emptyTrash(); await new Promise(r => setTimeout(r, 50)); trash.push(it('d', 'DDDD')); avAskClose(true); await e;
    return [um, trash.map(x => x.data.id)];
  });
  expect(r).toEqual([['c', 'a'], ['d']]);
});

test('cartões com 19 números ficam inteiros e os American Express agrupam-se 4-6-5; pastas do Cofre falam em contas', async ({ page }) => {
  await start(page);
  await page.evaluate(() => openCardModal()); await page.locator('#card-number').click();
  await page.keyboard.type('6304000000000000123'); await expect(page.locator('#card-number')).toHaveValue('6304 0000 0000 0000 123');
  await page.locator('#card-number').fill(''); await page.keyboard.type('378282246310005'); await expect(page.locator('#card-number')).toHaveValue('3782 822463 10005');
  const m = await page.evaluate(async () => { let m = ''; avConfirm = async t => { m = t; return false; }; vaultFolders.push({ id: 'A', name: 'A', parentId: null }, { id: 'B', name: 'B', parentId: 'A' }); vault.push({ id: '1', name: 'x', folderId: 'A', cat: 'outro' }); await deleteFolder('A', 'vault'); return m; });
  expect(m).toBe('Apagar "A"? O que lá está passa para Cofre: 1 conta e 1 subpasta.');
});

test('todos os botões e campos da página chamam uma função que existe e está permitida', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const A = ['act', 'input', 'change', 'keydown', 'enter', 'esc', 'hover', 'drop'], bad = new Set();
    document.querySelectorAll(A.map(a => `[data-${a}]`).join(',')).forEach(e => A.forEach(a => { const n = e.dataset[a]; if (n && !avFn(n)) bad.add(`data-${a}="${n}"`); }));
    // quem lê a tecla precisa de receber o evento
    document.querySelectorAll('[data-keydown]:not([data-ev]):not([data-ev-last])').forEach(e => bad.add('sem evento: ' + e.dataset.keydown));
    return [...bad];
  });
  expect(r).toEqual([]);
});
