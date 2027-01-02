import { test, expect, openApp, createVault } from './fixtures.mjs';

// «Apagar» na folha da conta: só apaga depois de manter premido até a barra encher
const abrir = async page => {
  await page.addInitScript(() => { window.__avAskManual = true; });
  await page.setViewportSize({ width: 384, height: 780 }); await openApp(page); await createVault(page);
  await page.evaluate(() => { vault.push({ id: 'a', name: 'Conta', user: 'u', pw: 'x', cat: 'outro', tags: [] }); renderAll(); switchTab('vault'); avnOpen('a'); });
  const b = page.locator('.avn-del'); await expect(b).toBeVisible(); await page.waitForTimeout(400);
  const r = await b.boundingBox(); return { b, x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const ha = page => page.evaluate(() => vault.some(v => v.id === 'a'));

test('manter premido: a barra enche, apaga, e dá para desfazer', async ({ page }) => {
  const { b, x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.waitForTimeout(450); expect(await ha(page)).toBe(true);
  const meio = await b.evaluate(e => new DOMMatrix(getComputedStyle(e, '::before').transform).a); expect(meio).toBeGreaterThan(.2); expect(meio).toBeLessThan(.95);
  await expect.poll(() => ha(page)).toBe(false); await page.mouse.up();
  await expect(page.locator('#av-snack')).toContainText('reciclagem'); await page.locator('#av-snack .av-snack-b').click(); expect(await ha(page)).toBe(true);
});

test('largar antes do fim não apaga: a barra volta atrás e o botão explica-se', async ({ page }) => {
  const { b, x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up();
  await expect(b).toHaveText('Mantém premido para apagar'); await expect.poll(() => b.evaluate(e => new DOMMatrix(getComputedStyle(e, '::before').transform).a)).toBe(0);
  await page.waitForTimeout(900); expect(await ha(page)).toBe(true); expect(await page.evaluate(() => avAskOpen())).toBe(false); await expect(b).toHaveText('Apagar');
});

test('arrastar o dedo a meio também não apaga', async ({ page }) => {
  const { x, y } = await abrir(page);
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(200); await page.mouse.move(x + 40, y); await page.waitForTimeout(1000); await page.mouse.up();
  expect(await ha(page)).toBe(true);
});

test('com o teclado (sem poder manter premido) pergunta antes', async ({ page }) => {
  const { b } = await abrir(page);
  await b.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#av-ask.open')).toContainText('Apagar? Vai para a reciclagem.'); expect(await ha(page)).toBe(true);
  await page.locator('#av-ask-ok').click(); await expect.poll(() => ha(page)).toBe(false);
});

// tudo o que se apaga funciona da mesma maneira: um toque curto nunca apaga nada
const TUDO = [
  ['cartão bancário', 'deleteCard', "bankCards.push({id:'x',bank:'Banco',number:'4111111111111111'});switchTab('cards');renderBankCards()", 'bankCards'],
  ['documento', 'deleteDoc', "documents.push({id:'x',title:'Papel',type:'outro'});switchTab('docs');openDocPreview('x')", 'documents'],
  ['código 2FA', 'deleteTotp', "totp.push({id:'x',name:'Dois',secret:'JBSWY3DPEHPK3PXP'});switchTab('totp');totpOpen('x')", 'totp'],
  ['subscrição', 'deleteSub', "subscriptions.push({id:'x',name:'Filmes',amount:'5',cycle:'monthly',day:'3'});openSubsScreen();subOpen('x')", 'subscriptions'],
  ['bem', 'deleteAsset', "assets.push({id:'x',kind:'warranty',name:'Forno'});switchTab('warranty');assetOpen('x')", 'assets'],
  ['rede Wi-Fi', 'deleteWifiNet', "wifiNets.push({id:'x',name:'Casa',ssid:'Casa',pw:'p'});openWifiManager();wifiOpen('x')", 'wifiNets'],
  ['pessoa', 'deletePerson', "personalInfo.push({id:'x',name:'Ana',fields:[]});switchTab('info');personOpen('x')", 'personalInfo'],
  ['cartão de loja', 'avWalDelete', "storeCards.push({id:'x',name:'Loja',number:'123456'});AV_WAL.open='x';switchTab('store');renderStoreCards()", 'storeCards'],
];
for (const [nome, act, montar, lista] of TUDO) test(`apagar ${nome}: o toque curto não apaga; premido, enche, apaga e dá para desfazer`, async ({ page }) => {
  await page.addInitScript(() => { window.__avAskManual = true; });
  await page.setViewportSize({ width: 384, height: 780 }); await openApp(page); await createVault(page);
  await page.evaluate(m => (0, eval)(m), montar); await page.waitForTimeout(400);
  const n = () => page.evaluate(l => (0, eval)(l).length, lista);
  const folha = !['deleteCard', 'avWalDelete'].includes(act), b = page.locator(folha ? '#avn-sheet .avn-del' : `[data-act="${act}"]:visible`);
  await b.click(); await page.waitForTimeout(150); expect(await n()).toBe(1);
  await b.hover(); await page.mouse.down(); await page.waitForTimeout(400);
  if (folha) await expect(b).toHaveClass(/holding/); else await expect(page.locator('.hold-veil:not(.out)')).toHaveCount(1);   // na folha enche-se o próprio botão
  expect(await n()).toBe(1);
  await expect.poll(n).toBe(0); await page.mouse.up();
  await expect(page.locator('.hold-veil, .fx-gone')).toHaveCount(0);
  await page.locator('#av-snack .av-snack-b').click(); await expect.poll(n).toBe(1);
});

test('nenhum botão que mande algo para a reciclagem apaga com um só toque', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const fontes = [...readdirSync('src').map(f => 'src/' + f), 'index.html'].map(f => readFileSync(f, 'utf8')).join('\n');
  const soltos = [...fontes.matchAll(/<button[^>]*?data-act="((?:delete(?:Doc|Card|StoreCard|Sub|Asset|Fuel|Totp|NoteById|CurrentNote|WifiNet|Person|InfoField|Entry)|avWalDelete|removeDuplicate|selDelete))"/g)].filter(m => !m[0].includes('data-hold')).map(m => m[1]);
  expect(soltos).toEqual([]);
  const folhas = readFileSync('src/40-linhas.js', 'utf8'), apagar = [...folhas.matchAll(/del:\[.*?\)(,1)?\]/g)];
  expect(apagar.length).toBeGreaterThan(6); expect(apagar.filter(m => !m[1] && !m[0].includes('deleteTrashForever')).map(m => m[0])).toEqual([]);   // «Apagar já» pergunta sempre
});
