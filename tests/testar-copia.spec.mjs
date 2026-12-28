import { test, expect, openApp, createVault } from './fixtures.mjs';

// «Testar a minha cópia»: abre um .vault só para confirmar que abre e contar o que tem; o cofre aberto fica igual
const PW = 'test-pass-1234';
const copia = (page, pw, dados, extra = {}) => page.evaluate(async ([pw, dados, extra]) => {
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(pw, salt, 1000);
  return JSON.stringify({ salt: [...salt], iter: 1000, payload: await encrypt(key, dados), ...extra });
}, [pw, dados, extra]);
const abrir = async page => { await page.evaluate(() => { openSettings(); switchSettingsTab('dados'); }); await page.locator('#copytest-open-btn').click(); await expect(page.locator('#copytest-overlay')).toHaveClass(/open/); };
const escolher = (page, text, name = 'copia.vault') => page.locator('#copytest-file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
const testar = async (page, pw) => { await page.locator('#copytest-pw').fill(pw); await page.locator('#copytest-go').click(); };
const linha = (page, nome) => page.locator('.ct-table tbody tr', { hasText: nome }).locator('td');
const estado = page => page.evaluate(async () => JSON.stringify([{ ...vaultPayload(), savedAt: 0 }, masterPwRaw, [...window._salt], window._iter, hasUnsaved, pendingVaultText, payloadExtras, (await localVaultGet())?.json, (await getSnapshots()).length, { ...localStorage }]));

const DADOS = { fmt: 2, vault: [{ id: 'a', name: 'Um', pw: 'x' }, { id: 'b', name: 'Dois', pw: 'y' }], notes: [{ id: 'n', title: 'Nota' }], totp: [{ id: 't', name: 'Um', secret: 'AAAA' }], activityLog: [{ ts: Date.UTC(2026, 2, 5, 12) }], campoNovo: { x: 1 } };

test('abre com a palavra-passe certa, conta o que tem e não toca no cofre aberto', async ({ page }) => {
  await openApp(page); await createVault(page);
  await page.evaluate(async () => { vault.push({ id: 'meu', name: 'Conta minha', user: 'eu', pw: 'segredo' }); renderAll(); markUnsaved(); await saveFile({ auto: true }); });
  const txt = await copia(page, PW, DADOS);
  await abrir(page);
  const antes = await estado(page);
  await escolher(page, txt); await testar(page, PW);
  await expect(page.locator('.ct-ok')).toHaveText('A cópia abre.');
  await expect(linha(page, 'Palavras-passe')).toHaveText(['2', '1']);
  await expect(linha(page, 'Notas')).toHaveText(['1', '0']);
  await expect(linha(page, 'Códigos 2FA')).toHaveText(['1', '0']);
  await expect(page.locator('#copytest-out')).toContainText('Cópia de 5 de março de 2026');
  await expect(page.locator('#copytest-out')).toContainText('faz uma nova');
  await expect(page.locator('#copytest-pw')).toHaveValue('');
  expect(await estado(page)).toBe(antes);
  // fechar limpa tudo; bloquear também
  await page.locator('#copytest-close').click();
  await expect(page.locator('#copytest-overlay')).not.toHaveClass(/open/);
  expect(await page.locator('#copytest-out').innerHTML()).toBe('');
});

test('uma cópia verdadeira da app abre e tem os mesmos números', async ({ page }) => {
  await openApp(page); await createVault(page);
  const txt = await page.evaluate(async () => { vault.push({ id: 'meu', name: 'Conta', user: 'eu', pw: 'segredo' }); markUnsaved(); await saveFile({ auto: true }); return (await localVaultGet()).json; });
  await abrir(page); await escolher(page, txt);
  await page.locator('#copytest-pw').fill(PW); await page.locator('#copytest-pw').press('Enter');
  await expect(linha(page, 'Palavras-passe')).toHaveText(['1', '1']);
  await expect(page.locator('#copytest-out')).not.toContainText('são diferentes');
});

test('palavra-passe errada, antiga, ficheiro estragado e ficheiro que não é um cofre', async ({ page }) => {
  await openApp(page); await createVault(page);
  const antiga = await copia(page, 'a-minha-antiga-99', DADOS), msg = page.locator('#copytest-msg');
  await abrir(page); await escolher(page, antiga);
  await page.locator('#copytest-go').click(); await expect(msg).toContainText('Escreve a palavra-passe');
  await testar(page, 'errada'); await expect(msg).toContainText('experimenta a antiga');
  await testar(page, PW); await expect(msg).toContainText('não abre esta cópia');
  await testar(page, 'a-minha-antiga-99');
  await expect(page.locator('.ct-ok')).toHaveText('A cópia abre.');
  await expect(page.locator('#copytest-out')).toContainText('diferente da atual');
  for (const mau of ['isto não é um cofre', '{}', 'null', antiga.slice(0, antiga.length - 40), antiga.replace('"iter":1000', '"iter":1e15')]) {
    await escolher(page, mau); await expect(page.locator('.ct-ok')).toHaveCount(0);
    await testar(page, PW); await expect(msg).toContainText('não é uma cópia do Aurora Vault');
  }
  expect(await page.evaluate(() => !!masterKey)).toBe(true);   // enganos aqui não bloqueiam nem fecham o cofre
});

test('2FA com fecho próprio, cópia vazia e formato mais recente dizem o que são', async ({ page }) => {
  await openApp(page); await createVault(page);
  await abrir(page);
  await escolher(page, await copia(page, PW, { vault: [{ id: 'a' }], totpRecWrap: { x: 1 }, totpEnc: { iv: 'AA==', data: 'AA==' }, fmt: 99 })); await testar(page, PW);
  await expect(linha(page, 'Códigos 2FA').first()).toHaveText('protegidos');
  await expect(page.locator('#copytest-out')).toContainText('código de recuperação');
  await expect(page.locator('#copytest-out')).toContainText('versão mais recente da app');
  await escolher(page, await copia(page, PW, { vault: [] })); await testar(page, PW);
  await expect(page.locator('.ct-ok')).toHaveText('A cópia abre, mas está vazia.');
});

test('fechar a meio ou bloquear não deixa resultado nem ficheiro; nomes esquisitos não viram HTML', async ({ page }) => {
  await openApp(page); await createVault(page);
  const txt = await copia(page, PW, DADOS);
  await abrir(page); await escolher(page, txt, '<img src=x onerror=alert(1)>.vault');
  await expect(page.locator('#copytest-name img')).toHaveCount(0);
  await page.locator('#copytest-pw').fill(PW);
  await page.evaluate(async () => { const p = copyTestRun(); closeCopyTest(); await p; });
  expect(await page.evaluate(() => [document.getElementById('copytest-out').innerHTML, AV_CT.file])).toEqual(['', null]);
  await page.evaluate(() => openCopyTest()); await escolher(page, txt); await page.locator('#copytest-pw').fill(PW);
  await page.evaluate(() => lockApp());
  await expect(page.locator('#copytest-overlay')).not.toHaveClass(/open/);
  expect(await page.evaluate(() => [document.getElementById('copytest-pw').value, AV_CT.file])).toEqual(['', null]);
});

test('em inglês e no telemóvel cabe tudo', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await openApp(page); await createVault(page);
  await page.evaluate(() => setLang('en'));
  const txt = await copia(page, PW, DADOS);
  await abrir(page); await escolher(page, txt); await testar(page, PW);
  await expect(page.locator('.ct-ok')).toHaveText('The backup opens.');
  expect(await page.locator('#copytest-overlay').innerText()).not.toMatch(/cópia|palavra|Fechar/i);
  expect(await page.evaluate(() => { const m = document.querySelector('#copytest-overlay .modal'); return m.scrollWidth <= m.clientWidth + 1; })).toBe(true);
});
