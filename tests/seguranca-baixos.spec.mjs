import { test, expect, openApp, createVault } from './fixtures.mjs';
import { readFileSync } from 'node:fs';

// Auditoria (v13.10): achados de gravidade baixa. Cada teste falha no código anterior.
test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

test('calendário (.ics): um CR sozinho num nome não cria propriedades novas no evento', async ({ page }) => {
  await page.evaluate(() => {
    documents.push({ id: 'd', title: 'Seguro\rATTENDEE:mailto:x@exemplo.invalid', cat: 'outro', expiry: new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10) });
  });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportCalendarIcs())]);
  const ics = readFileSync(await dl.path(), 'utf8');
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics).toContain('Seguro\\nATTENDEE');
  expect(ics).not.toMatch(/\r(?!\n)/);                     // nenhum CR fora do fim de linha
  expect(ics.split(/\r?\n/).some(l => l.startsWith('ATTENDEE'))).toBe(false);
});

test('entrada partilhada por QR: tipos errados não partem a lista do cofre', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const lite = { name: { x: 1 }, user: 42, pw: ['a'], tags: 'nao-e-lista', fields: [{ k: 1, v: { y: 2 } }, null, 'x'], cat: 'constructor', icon: 7 };
    const pw = 'codigo-de-teste-1', salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveShareKey(pw, salt, SHARE_ITER['CVSHARE2:']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(lite))));
    const packed = new Uint8Array(28 + ct.length); packed.set(salt, 0); packed.set(iv, 16); packed.set(ct, 28);
    pendingSharePayload = 'CVSHARE2:' + await u8ToB64(packed);
    document.getElementById('shimport-pw').value = pw;
    await confirmShareImport();
    const e = vault[vault.length - 1];
    let ok = true; try { renderAll(); switchTab('vault'); } catch (x) { ok = false; }
    return { ok, name: e.name, user: e.user, tags: e.tags, fields: e.fields, cat: e.cat };
  });
  expect(r).toEqual({ ok: true, name: '...', user: '42', tags: [], fields: [{ k: '1', v: '' }], cat: 'outro' });
});

test('número de apólice: milhares de espaços seguidos não encravam a leitura do documento', async ({ page }) => {
  const ms = await page.evaluate(() => {
    const t0 = performance.now();
    try { avDocFacts('apólice' + ' '.repeat(20000) + 'n' + ' '.repeat(20000) + '.' + ' '.repeat(20000) + '!'); } catch (e) {}
    return performance.now() - t0;
  });
  expect(ms).toBeLessThan(1500);
});

test('editar um cartão pede confirmação de identidade antes de mostrar número, CVV e PIN', async ({ page }) => {
  await page.evaluate(() => { bankCards.push({ id: 'b1', bank: 'CGD', name: 'C', number: '4111111111119999', expiry: '12/29', cvv: '987', pin: '4321' }); AV_CC.authAt = 0; renderAll(); switchTab('cards'); openCardModal('b1'); });
  await expect(page.locator('#av-auth')).toHaveClass(/open/);
  expect(await page.evaluate(() => [...document.querySelectorAll('input')].some(i => i.value === '987' || i.value === '4321'))).toBe(false);
  await page.fill('#av-auth-in', 'test-pass-1234'); await page.locator('#av-auth-go').click();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('input')].some(i => i.value === '987'))).toBe(true);
});

test('bloquear durante a demonstração (aberta com o cofre aberto) bloqueia mesmo o cofre', async ({ page }) => {
  const r = await page.evaluate(() => {
    vault.push({ id: 'v1', name: 'Real', user: 'eu', pw: 'segredo', cat: 'outro' });
    enterPresentationMode();
    const demo = presentationMode && !vault.some(v => v.id === 'v1');
    lockApp();
    return { demo, locked: !masterKey, pres: presentationMode, left: vault.length };
  });
  expect(r).toEqual({ demo: true, locked: true, pres: false, left: 0 });
});

test('sincronização que acaba depois de bloquear não volta a abrir o cofre', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const ks = keySnap(), text = JSON.stringify(mkContainer(ks, await encrypt(ks.key, vaultPayload())));
    const p = applyContainerText(text).catch(e => e.message);
    lockApp();
    const out = await p;
    return { out, locked: !masterKey };
  });
  expect(r).toEqual({ out: 'locked', locked: true });
});

test('mudar a palavra-passe mestra: as cópias locais deixam de abrir com a antiga', async ({ page }) => {
  const r = await page.evaluate(async () => {
    vault.push({ id: 'v1', name: 'X', user: 'u', pw: 'p', cat: 'outro' });
    await saveFile({ auto: true });
    const ks = keySnap(); await pushSnapshot(mkContainer(ks, await encrypt(ks.key, vaultPayload())));
    document.getElementById('cp-current').value = 'test-pass-1234';
    document.getElementById('cp-new').value = document.getElementById('cp-confirm').value = 'outra-pass-2';
    window.avConfirm = () => Promise.resolve(false);
    await changeMasterPw();
    await snapSerial(async () => {});
    const opens = async (pw, s) => { try { await decrypt(await deriveKey(pw, new Uint8Array(s.container.salt), containerIter(s.container)), s.container.payload); return true; } catch (e) { return false; } };
    const snaps = await getSnapshots(), res = [];
    for (const s of snaps) res.push([await opens('test-pass-1234', s), await opens('outra-pass-2', s)]);
    return { n: snaps.length, old: res.some(x => x[0]), neu: res.every(x => x[1]) };
  });
  expect(r.n).toBeGreaterThan(0);
  expect(r).toMatchObject({ old: false, neu: true });
});

test('Drive: versão antiga reposta é recusada se o utilizador cancelar; outro cofre não sincroniza', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const out = {};
    window.avConfirm = () => Promise.resolve(false);
    out.older = await driveOlderOk(Date.now() - 864e5, Date.now());       // um dia mais antiga: pergunta (e recusou)
    out.skew = await driveOlderOk(Date.now() - 60e3, Date.now());         // 1 minuto (relógios): sem perguntar
    out.newer = await driveOlderOk(Date.now(), Date.now() - 864e5);
    dCfg('vsalt', '1,2,3');
    let err = ''; try { await driveSafeUpload('{}', false); } catch (e) { err = e.message; }
    out.other = err;
    dCfg('vsalt', curVaultSalt());
    out.same = driveOtherVault();
    dCfg('vsalt', null);
    return out;
  });
  expect(r).toEqual({ older: false, skew: true, newer: true, other: 'other-vault', same: false });
});

test('avisos «já vistos»: o resumo guardado no navegador leva uma chave tirada da chave do cofre', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const hex = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), x => x.toString(16).padStart(2, '0')).join('');
    const samples = ['', 'abc', 'Cartão de Cidadão|2026-12-15', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), '😀'.repeat(40)];
    const same = [];
    for (const s of samples) same.push(avSha256Hex(s) === await hex(s));
    const k1 = avHashKey('soon|Cartão de Cidadão'), unsaved = hasUnsaved;
    const inPayload = 'nk' in vaultPayload();
    const fnv = (() => { let h = 0x811c9dc5; const s = 'soon|Cartão de Cidadão'; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return 'h' + (h >>> 0).toString(36); })();
    return { same, k1: /^k[0-9a-f]{20}$/.test(k1), notFnv: k1 !== fnv, stable: avHashKey('soon|Cartão de Cidadão') === k1, unsaved, inPayload };
  });
  // a chave vem da chave do cofre: não muda o cofre (nada por gravar) nem vai para o ficheiro
  expect(r).toEqual({ same: [true, true, true, true, true, true, true], k1: true, notFnv: true, stable: true, unsaved: false, inPayload: false });
});
