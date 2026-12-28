import { test, expect, openApp, createVault } from './fixtures.mjs';

// Verificação mensal de fugas: opcional, desligada de início, resultado só dentro do cofre cifrado
// SHA-1 de «password» = 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8
const DIA = 864e5;
async function preparar(page, { falha = false } = {}) {
  const rede = { pedidos: [], falha };
  await page.route('https://api.pwnedpasswords.com/range/**', r => {
    rede.pedidos.push(r.request().url().split('/').pop());
    return rede.falha ? r.abort() : r.fulfill({ status: 200, contentType: 'text/plain', body: '1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\nFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:1' });
  });
  await openApp(page); await createVault(page);
  await page.evaluate(() => {
    vault.push({ id: 'w', name: 'Conta fraca', cat: 'email', pw: 'password' }, { id: 'w2', name: 'Outra igual', cat: 'email', pw: 'password' }, { id: 'b', name: 'Conta boa', cat: 'email', pw: 'kd83-Zq!s0Lw-2291' }, { id: 'x', name: 'Arquivada', cat: 'email', pw: 'arquivada-1', archived: true });
    renderAll();
  });
  return rede;
}
const correr = page => page.evaluate(() => leakAutoRun());

test('desligada de início: abrir o cofre não envia nada', async ({ page }) => {
  const rede = await preparar(page);
  expect(await page.evaluate(() => leakAutoOn())).toBe(false);
  expect(await correr(page)).toBe(false);
  expect(rede.pedidos).toEqual([]);
  await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); });
  await expect(page.locator('#s-leak-off')).toHaveClass(/\bon\b/);
  await expect(page.locator('#s-leak-desc')).toContainText('5 caracteres');
});

test('ligar verifica logo, avisa no Início e só envia 5 caracteres de cada palavra-passe', async ({ page }) => {
  const rede = await preparar(page);
  await page.evaluate(() => { openSettings(); switchSettingsTab('seguranca'); });
  await page.locator('#s-leak-on').click();
  await expect(page.locator('#s-leak-state')).toContainText('2 por mudar');
  expect(rede.pedidos.length).toBe(2);   // as repetidas contam uma vez; as arquivadas não vão
  for (const p of rede.pedidos) expect(p).toMatch(/^[0-9A-F]{5}$/);
  await expect(page.locator('#av-nudge')).toContainText('2 palavras-passe apareceram em fugas');
  await page.evaluate(() => closeSettings());
  await page.locator('#av-nudge .av-nudge-b').click();
  await expect(page.locator('.hc-issue.leak')).toBeInViewport();   // «Ver» leva às contas, não só ao topo da auditoria
  await expect(page.locator('.hc-issue').first()).toContainText('2 palavras-passe em fugas conhecidas');
  await page.evaluate(() => { closeHealthCheck(); switchTab('dashboard'); aurAlertsRender(); });
  await expect(page.locator('#aur-alerts .avw-row').first()).toContainText('em fugas conhecidas');
});

test('o resultado fica no cofre cifrado, nunca à vista no armazenamento do browser', async ({ page }) => {
  await preparar(page);
  await page.evaluate(async () => { localStorage.setItem('av_leak_auto', '1'); await leakAutoRun(); await saveFile({ auto: true }); });
  const r = await page.evaluate(async () => ({ ls: JSON.stringify({ ...localStorage }), json: (await localVaultGet()).json, chk: vaultPayload().leakChk, dentro: (await decrypt(masterKey, JSON.parse((await localVaultGet()).json).payload)).leakChk }));
  expect(Object.keys(r.chk.hits).sort()).toEqual(['w', 'w2']);
  expect(r.dentro).toEqual(r.chk);
  expect(r.ls + r.json).not.toMatch(/leakChk|Conta fraca/);
  expect(JSON.stringify(r.chk)).not.toMatch(/password|5BAA6/i);
});

test('uma vez por mês: não repete antes de 30 dias, também contando a verificação à mão', async ({ page }) => {
  const rede = await preparar(page);
  await page.evaluate(() => { localStorage.setItem('av_leak_auto', '1'); switchTab('vault'); });
  await page.evaluate(() => checkBreaches());
  const n = rede.pedidos.length;
  expect(await correr(page)).toBe(false);
  await page.evaluate(d => { payloadExtras.leakChk.at = Date.now() - 29 * d; }, DIA);
  expect(await correr(page)).toBe(false);
  expect(rede.pedidos.length).toBe(n);
  await page.evaluate(d => { payloadExtras.leakChk.at = Date.now() - 31 * d; }, DIA);
  expect(await correr(page)).toBe(true);
  expect(rede.pedidos.length).toBe(n * 2);
  await expect(page.locator('#av-nudge.show', { hasText: 'fugas' })).toHaveCount(0);   // as mesmas de sempre: não volta a interromper
});

test('mudar a palavra-passe tira logo o aviso', async ({ page }) => {
  await preparar(page);
  await page.evaluate(async () => { localStorage.setItem('av_leak_auto', '1'); await leakAutoRun(); });
  expect(await page.evaluate(() => { vault.find(e => e.id === 'w').pw = 'nova-Forte-9931!x'; return leakedEntries().map(e => e.id); })).toEqual(['w2']);
  expect(await page.evaluate(() => { vault.find(e => e.id === 'w2').archived = true; return avAlertsModel().some(a => a.k.startsWith('leak:')); })).toBe(false);
});

test('sem serviço: não apaga o que sabia, não conta como feita e só tenta outra vez no dia seguinte', async ({ page }) => {
  const rede = await preparar(page);
  await page.evaluate(async d => { localStorage.setItem('av_leak_auto', '1'); await leakAutoRun(); payloadExtras.leakChk.at = Date.now() - 40 * d; for (let i = 0; i < 6; i++) vault.push({ id: 'm' + i, name: 'M' + i, pw: 'mais-uma-' + i }); }, DIA);
  rede.falha = true; const n = rede.pedidos.length;
  const antes = await page.evaluate(() => payloadExtras.leakChk);
  await correr(page);
  expect(rede.pedidos.length - n).toBe(3);   // desiste ao fim de três falhas seguidas
  expect(await page.evaluate(() => payloadExtras.leakChk)).toEqual(antes);
  expect(await correr(page)).toBe(false);
  rede.falha = false;
  await page.evaluate(d => localStorage.setItem('av_leak_try', String(Date.now() - 2 * d)), DIA);
  expect(await correr(page)).toBe(true);
  expect(await page.evaluate(() => Date.now() - payloadExtras.leakChk.at < 60000)).toBe(true);
});

test('bloquear a meio não escreve nada; em demonstração e só de leitura não corre', async ({ page }) => {
  await preparar(page);
  const r = await page.evaluate(async () => {
    localStorage.setItem('av_leak_auto', '1');
    vaultReadOnly = true; const ro = leakDue(); vaultReadOnly = false;
    presentationMode = true; const demo = leakDue(); presentationMode = false;
    const p = leakAutoRun(); lockApp(); return { ro, demo, res: await p, extra: payloadExtras.leakChk ?? null };
  });
  expect(r).toEqual({ ro: false, demo: false, res: false, extra: null });
});

test('dois dispositivos: vale a verificação mais recente, sem conflito', async ({ page }) => {
  await openApp(page);
  const r = await page.evaluate(() => {
    const m = syncMerge({ vault: [] }, { vault: [], leakChk: { at: 5, hits: { a: '1' } } }, { vault: [], leakChk: { at: 9, hits: {} } });
    const u = syncMerge(null, { vault: [] }, { vault: [], leakChk: { at: 9, hits: {} } });
    return [m.data.leakChk, m.rep.conflicts.length, u.data.leakChk];
  });
  expect(r).toEqual([{ at: 9, hits: {} }, 0, { at: 9, hits: {} }]);
});

test('a verificação à mão oferece a mensal, e a oferta desaparece depois de aceite', async ({ page }) => {
  await preparar(page);
  await page.evaluate(async () => { switchTab('vault'); await checkBreaches(); });
  await page.locator('.leak-offer').click();
  expect(await page.evaluate(() => leakAutoOn())).toBe(true);
  await expect(page.locator('.leak-offer')).toHaveCount(0);
});
