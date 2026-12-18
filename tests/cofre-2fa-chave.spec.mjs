import { test, expect, openApp, createVault } from './fixtures.mjs';

// Auditoria (v13.9): o cofre 2FA tem uma chave própria, que a palavra-passe mestra não abre. Estes testes garantem
// que um código de recuperação substituído, uma cópia antiga ou a reciclagem não a contornam.
const CODE = { id: 't1', name: 'Banco', secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' };

test.beforeEach(async ({ page }) => {
  await openApp(page); await createVault(page);
  await page.evaluate(() => { window.__until = async f => { for (let i = 0; i < 100 && !f(); i++) await new Promise(r => setTimeout(r, 20)); }; });
});

test('código de recuperação novo = chave 2FA nova: o código antigo deixa de abrir os códigos atuais', async ({ page }) => {
  const old = await page.evaluate(async c => {
    totp.push(c);
    const code = await setup2faVault('482915');
    return { code, wrap: JSON.parse(JSON.stringify(totpRecWrap)), enc: totpEnc };
  }, CODE);
  await page.evaluate(() => { switchTab('totp'); regen2faRecovery(); }); // o fixture aceita a confirmação
  await expect(page.locator('#t2setup-overlay')).toHaveClass(/open/);
  await expect(page.locator('#t2setup-title')).toContainText('Novo código');
  await page.fill('#t2s-pin1', '730461'); await page.fill('#t2s-pin2', '730461');
  await page.locator('#t2s-ok-btn').click();
  await expect(page.locator('#t2rec-overlay')).toHaveClass(/open/);
  const r = await page.evaluate(async old => {
    const code = document.getElementById('t2rec-code').textContent;
    const names = async (c, w, enc) => {
      try { const raw = await unwrapSecret(await deriveRecKey(c, arrToBytes(w.salt)), w); return (await decryptTotpArray(await importTotpKey(raw), enc)).map(t => t.name).join(); }
      catch (e) { return 'X'; }
    };
    const pinRec = await idbGet('t2_pin');
    const res = {
      newCode: code !== old.code, dated: totpRecWrap.at > 1, saved: !hasUnsaved, pinAt: pinRec.at === totpRecWrap.at,
      oldCodeOldCopy: await names(old.code, old.wrap, old.enc), // uma cópia antiga abre-se com o código dessa altura (inevitável)
      oldCodeNow: await names(old.code, old.wrap, totpEnc),     // mas o código antigo já não abre os códigos atuais
      newCodeNow: await names(code, totpRecWrap, totpEnc),
    };
    lock2faVault();
    res.pin = (await open2faWithPin('730461')).ok === true && totp.length === 1;
    return res;
  }, old);
  expect(r).toEqual({ newCode: true, dated: true, saved: true, pinAt: true, oldCodeOldCopy: 'Banco', oldCodeNow: 'X', newCodeNow: 'Banco', pin: true });
});

test('cancelar o PIN não troca nada', async ({ page }) => {
  const before = await page.evaluate(async c => { totp.push(c); await setup2faVault('482915'); return JSON.stringify(totpRecWrap); }, CODE);
  await page.evaluate(() => regen2faRecovery());
  await expect(page.locator('#t2setup-overlay')).toHaveClass(/open/);
  await page.locator('#t2s-cancel-btn').click();
  expect(await page.evaluate(() => JSON.stringify(totpRecWrap))).toBe(before);
});

test('restaurar uma cópia antiga nunca faz a proteção 2FA andar para trás', async ({ page }) => {
  const r = await page.evaluate(async c => {
    const snapOf = async () => { const ks = keySnap(); return mkContainer(ks, await encrypt(ks.key, vaultPayload())); };
    // cópia de ANTES de ativar a proteção: código 2FA sem proteção, também na reciclagem
    totp.push(c); trash.unshift({ type: 'totp', data: { ...c, id: 't0', name: 'Apagado' }, deletedAt: Date.now() });
    const plain = await snapOf();
    await pushSnapshot(plain);
    // cópia de OUTRO cofre (outro sal) com a mesma palavra-passe: a limpeza não lhe toca
    const salt2 = crypto.getRandomValues(new Uint8Array(16)), k2 = await deriveKey(masterPwRaw, salt2, curIter());
    const other = mkContainer({ key: k2, salt: salt2, iter: curIter() }, await encrypt(k2, { vault: [], totp: [{ id: 'o', name: 'Outro', secret: 'OUTROSEGREDO' }] }));
    await pushSnapshot(other);
    const otherJson = JSON.stringify(other);
    await setup2faVault('482915');
    const bin = trash.find(it => it.type === 'totp');
    const out = { binSealed: !!bin.enc && !('secret' in bin.data) && !JSON.stringify(vaultPayload().trash).includes(c.secret) };
    // ativar a proteção limpa as cópias locais: nenhuma guarda o segredo sem proteção
    await t2ScrubSnapshots();
    const snaps = await getSnapshots(), mine = Array.from(window._salt).join(',');
    out.scrubbed = snaps.some(s => s.container.salt.join(',') === mine);
    for (const s of snaps.filter(s => s.container.salt.join(',') === mine)) {
      const d = await decrypt(await deriveKey(masterPwRaw, new Uint8Array(s.container.salt), containerIter(s.container)), s.container.payload);
      if (JSON.stringify(d).includes(c.secret) || !d.totpRecWrap) out.scrubbed = false;
    }
    out.otherKept = snaps.some(s => JSON.stringify(s.container) === otherJson);
    // mesmo uma cópia sem proteção que escape à limpeza (p. ex. vinda de uma versão anterior) não a desliga
    await snapSerial(async () => { const l = await getSnapshots(); l.unshift({ at: Date.now(), container: plain, meta: {} }); await idbSet('cv_snapshots', l); });
    lock2faVault();
    const said = [], real = window.toast; window.toast = m => { said.push(m); real(m); };
    await restoreSnapshot(0);
    window.toast = real;
    out.locked = { prot: !!totpRecWrap, open: totpUnlocked, shown: totp.length, plainBin: trash.some(it => it.type === 'totp' && !it.enc), said: said.join().includes('ficaram como estavam') };
    return out;
  }, CODE);
  expect(r).toEqual({ binSealed: true, scrubbed: true, otherKept: true, locked: { prot: true, open: false, shown: 0, plainBin: false, said: true } });
});

test('cópia de antes de um código novo: o código antigo não volta; cópia sem proteção com o 2FA aberto entra na proteção atual', async ({ page }) => {
  const r = await page.evaluate(async c => {
    totp.push(c);
    await setup2faVault('482915');
    const ks = keySnap(), before = mkContainer(ks, await encrypt(ks.key, vaultPayload()));
    totp.push({ ...c, id: 't2', name: 'Depois' });
    await rotate2faKey('730461');
    const cur = JSON.stringify(totpRecWrap);
    await snapSerial(async () => { const l = await getSnapshots(); l.unshift({ at: Date.now(), container: before, meta: {} }); await idbSet('cv_snapshots', l); });
    // 2FA fechado: fica tudo como está
    lock2faVault();
    await restoreSnapshot(0);
    const locked = { same: JSON.stringify(totpRecWrap) === cur, open: totpUnlocked };
    // 2FA aberto: a cópia da chave antiga também não volta (a chave atual não a abre)
    await open2faWithPin('730461');
    await snapSerial(async () => { const l = await getSnapshots(); l.unshift({ at: Date.now(), container: before, meta: {} }); await idbSet('cv_snapshots', l); });
    await restoreSnapshot(0);
    const open = { same: JSON.stringify(totpRecWrap) === cur, names: totp.map(t => t.name).join() };
    // cópia SEM proteção, com o 2FA aberto: os códigos dela entram, cifrados com a chave atual
    const wrap = totpRecWrap, enc = totpEnc;
    totpRecWrap = null; totpEnc = null; totp = [{ ...c, id: 't9', name: 'Sem proteção' }];
    const ks2 = keySnap(), plain = mkContainer(ks2, await encrypt(ks2.key, vaultPayload()));
    totpRecWrap = wrap; totpEnc = enc; await open2faWithPin('730461');
    await snapSerial(async () => { const l = await getSnapshots(); l.unshift({ at: Date.now(), container: plain, meta: {} }); await idbSet('cv_snapshots', l); });
    await restoreSnapshot(0);
    const intoProt = { same: JSON.stringify(totpRecWrap) === cur, names: totp.map(t => t.name).join(), sealed: (await decryptTotpArray(totpKey, totpEnc)).length === 1 };
    return { locked, open, intoProt };
  }, CODE);
  expect(r).toEqual({ locked: { same: true, open: false }, open: { same: true, names: 'Banco,Depois' }, intoProt: { same: true, names: 'Sem proteção', sealed: true } });
});

test('reciclagem: código 2FA apagado com a proteção ligada só volta com o cofre 2FA aberto', async ({ page }) => {
  const r = await page.evaluate(async c => {
    totp.push(c);
    await setup2faVault('482915');
    switchTab('totp');
    deleteTotp('t1');
    await __until(() => trash.some(x => x.type === 'totp'));
    const it = trash.find(x => x.type === 'totp');
    const sealed = !!it.enc && it.data.name === 'Banco' && !JSON.stringify(vaultPayload()).includes(c.secret);
    lock2faVault();
    const refused = restoreTrashItem(trash.indexOf(it)) === false && trash.includes(it);
    await open2faWithPin('482915');
    restoreTrashItem(trash.indexOf(it));
    await __until(() => totp.length > 0);
    return { sealed, refused, back: totp.some(t => t.secret === c.secret), gone: !trash.includes(it) };
  }, CODE);
  expect(r).toEqual({ sealed: true, refused: true, back: true, gone: true });
});

test('desativar a proteção devolve os códigos da reciclagem à chave mestra (não ficam perdidos)', async ({ page }) => {
  const r = await page.evaluate(async c => {
    totp.push(c);
    await setup2faVault('482915');
    deleteTotp('t1');
    await __until(() => trash.some(x => x.type === 'totp'));
    await disable2faProtection();
    const it = trash.find(x => x.type === 'totp');
    return { plain: !it.enc && it.data.secret === c.secret };
  }, CODE);
  expect(r).toEqual({ plain: true });
});

test('Drive: numa fusão, a proteção 2FA mais recente ganha (nunca volta ao código antigo nem a «sem proteção»)', async ({ page }) => {
  const r = await page.evaluate(() => {
    const B = { totpRecWrap: { salt: [1], iv: 'a', wrapped: 'b' }, totpEnc: { iv: '1', data: 'base' } };
    const oldWrapEdited = { totpRecWrap: B.totpRecWrap, totpEnc: { iv: '2', data: 'editado' } };
    const rotated = { totpRecWrap: { salt: [2], iv: 'c', wrapped: 'd', at: Date.now() }, totpEnc: { iv: '3', data: 'nova' } };
    const plain = { totp: [{ id: 'x', secret: 'S' }] };
    const m1 = syncMerge(B, oldWrapEdited, rotated), m2 = syncMerge(B, rotated, oldWrapEdited), m3 = syncMerge(B, plain, rotated);
    return {
      remoteNewer: m1.data.totpRecWrap.salt[0] === 2 && m1.rep.conflicts.some(c => c.key === '2fa'),
      localNewer: m2.data.totpRecWrap.salt[0] === 2,
      plainLoses: m3.data.totpRecWrap.salt[0] === 2 && !m3.data.totp,
    };
  });
  expect(r).toEqual({ remoteNewer: true, localNewer: true, plainLoses: true });
});

test('PIN de outro dispositivo depois de um código novo: explica, pede o código novo e oferece um PIN novo', async ({ page }) => {
  const r = await page.evaluate(async c => {
    totp.push(c);
    await setup2faVault('482915');
    const stalePin = await idbGet('t2_pin');
    await rotate2faKey('730461');
    await idbSet('t2_pin', stalePin); // este dispositivo ainda tem o PIN da chave antiga
    lock2faVault();
    const res = await open2faWithPin('482915');
    return { failed: !!res.decryptFailed, newer: res.newer, open: totpUnlocked, raw: session2faRaw };
  }, CODE);
  expect(r).toEqual({ failed: true, newer: true, open: false, raw: null });
  await page.evaluate(async () => { switchTab('totp'); await render2faUnlockPanel(true); document.getElementById('t2-pin-input').value = '482915'; await on2faPinInput(); });
  await expect(page.locator('#t2-err')).toContainText('código de recuperação NOVO');
  await expect(page.locator('#t2-rec-wrap')).toBeVisible();
});
