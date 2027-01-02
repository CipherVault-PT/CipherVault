import { test, expect, openApp, createVault } from './fixtures.mjs';

// Esperas do Google Drive: nada roda para sempre, o progresso é verdadeiro, dá para cancelar e para tentar outra vez
const LISTA = { files: [{ id: 'h1', name: 'a.vault', createdTime: '2026-12-01T10:00:00Z', modifiedTime: '2026-12-01T10:00:00Z', size: '4096' }, { id: 'h2', name: 'b.vault', createdTime: '2026-12-02T10:00:00Z', modifiedTime: '2026-12-02T10:00:00Z', size: '4096' }] };
const json = (r, o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
async function ligado(page, { on = true, fid = 'abc' } = {}) {
  const D = { modo: 'bom', pedidos: [], lento: 0 };
  await page.route('https://www.googleapis.com/**', async r => {
    const u = r.request().url(), m = r.request().method(); D.pedidos.push(m + ' ' + u.replace('https://www.googleapis.com/', '').split('?')[0]);
    if (D.modo === 'calado') return;
    if (D.modo === 'sem-rede') return r.abort().catch(() => {});
    if (D.lento) await new Promise(x => setTimeout(x, D.lento));
    const ok = D.responde && D.responde(u, m); if (ok) return json(r, ok).catch(() => {});
    if (/upload\//.test(u)) return json(r, { id: 'novo', version: '2', modifiedTime: new Date().toISOString() }).catch(() => {});
    if (/alt=media/.test(u)) return r.fulfill({ status: 200, body: D.corpo || '{}' }).catch(() => {});
    if (/files\?/.test(u)) return json(r, LISTA).catch(() => {});
    return json(r, { id: fid, name: 'ciphervault.vault', version: '1', modifiedTime: '2026-12-01T10:00:00Z', size: '4096' }).catch(() => {});
  });
  await openApp(page); await createVault(page);
  await page.evaluate(async ([on, fid]) => {
    await saveFile({ auto: true }); await localVaultSave((await localVaultGet()).json, false);
    dCfg('cid', 'x.apps.googleusercontent.com'); if (fid) dCfg('fid', fid); if (on) dCfg('on', '1'); dCfg('ver', '1'); dCfg('hist', 'pasta'); dCfg('hint', 'ana@exemplo.pt');
    driveVaultSalt(curVaultSalt()); driveToken = 't'; driveTokenExp = Date.now() + 36e5; DRV.ms = 700; DRV.stall = 700;
  }, [on, fid]);
  return D;
}
const faixa = page => page.locator('.av-wait.float');

test('histórico: linhas de espera, e com o Drive calado diz o que se passa e deixa repetir', async ({ page }) => {
  const D = await ligado(page); D.modo = 'calado';
  await page.evaluate(() => { openSyncHistory(); });
  await expect(page.locator('#sync-list .av-skel-r')).toHaveCount(4);
  await expect(page.locator('#sync-list')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#sync-list')).toContainText('não está a responder');
  await expect(page.locator('.av-skel')).toHaveCount(0);
  D.modo = 'bom';
  await page.locator('#sync-list .av-wait-btn.go').click();
  await expect(page.locator('#sync-modal [data-act="syncRestoreFrom"]')).toHaveCount(2);
  // segunda vez: mostra logo o que já tinha, mesmo sem rede
  await page.evaluate(() => closeSyncModal()); D.modo = 'sem-rede';
  await page.evaluate(() => { openSyncHistory(); });
  await expect(page.locator('#sync-modal [data-act="syncRestoreFrom"]')).toHaveCount(2, { timeout: 150 });
});

test('histórico vazio não é o mesmo que «a carregar», e fechar a meio não o volta a abrir', async ({ page }) => {
  const D = await ligado(page); D.responde = u => /files\?/.test(u) && { files: [] };
  await page.evaluate(() => { openSyncHistory(); });
  await expect(page.locator('#sync-modal')).toContainText('Ainda não há cópias');
  D.responde = null; D.lento = 400;
  await page.evaluate(() => { DRV.hist = null; openSyncHistory(); closeSyncModal(); });
  await page.waitForTimeout(900);
  await expect(page.locator('#sync-modal')).not.toHaveClass(/open/);
});

test('sincronizar agora: se o Drive não responde não diz «já estava atualizado»', async ({ page }) => {
  const D = await ligado(page);
  await page.evaluate(() => driveSyncNow());
  await expect(page.locator('#toast')).toContainText('Já estava atualizado');
  await expect(faixa(page)).toHaveCount(0);
  for (const [modo, txt] of [['calado', 'não está a responder'], ['sem-rede', 'Não foi possível chegar']]) {
    D.modo = modo;
    await page.evaluate(() => { document.getElementById('toast').textContent = ''; driveSyncNow(); });
    await expect(faixa(page)).toHaveCount(1); await expect(faixa(page)).toContainText(txt);
    await expect(page.locator('#toast')).not.toContainText('atualizado');
  }
  D.modo = 'bom';
  await faixa(page).locator('.go').click();
  await expect(page.locator('#toast')).toContainText('Já estava atualizado');
  await expect(faixa(page)).toHaveCount(0);
});

test('um envio preso não prende os seguintes, e as alterações continuam guardadas', async ({ page }) => {
  const D = await ligado(page); D.modo = 'calado';
  const r = await page.evaluate(async () => {
    vault.push({ id: 'a', name: 'Conta', pw: 'x' }); markUnsaved(); await saveFile({ auto: true });
    return { r: await driveAfterSave((await localVaultGet()).json), pend: (await localVaultGet()).pending };
  });
  expect(r).toEqual({ r: 'pend', pend: true });
  D.modo = 'bom';
  expect(await page.evaluate(async () => { const j = (await localVaultGet()).json; const x = await driveAfterSave(j); return [x, (await localVaultGet()).pending]; })).toEqual(['ok', false]);
});

test('primeiro envio: barra, um só ficheiro com dois toques, e repetir depois de uma falha não cria outro', async ({ page }) => {
  const D = await ligado(page, { on: false, fid: '' }); D.lento = 300;
  await page.evaluate(() => { openSettings(); switchSettingsTab('dados'); driveFirstUpload(); driveFirstUpload(); });
  await expect(page.locator('#drive-wait .av-wait')).toContainText('A enviar o cofre');
  await expect.poll(() => page.evaluate(() => driveOn())).toBe(true);
  expect(D.pedidos.filter(p => p.startsWith('POST upload')).length).toBe(1);
  await expect(page.locator('#drive-wait .av-wait')).toHaveCount(0);
  // o ficheiro chegou ao Drive mas a resposta perdeu-se
  await page.evaluate(() => { ['fid', 'on'].forEach(k => dCfg(k, null)); });
  let tam = 0; D.lento = 0;
  await page.route('https://www.googleapis.com/upload/**', r => { if (r.request().method() === 'POST') { tam = 1; return; } return json(r, { id: 'ja-la', version: '3', modifiedTime: new Date().toISOString() }); });
  await page.evaluate(() => { driveFirstUpload(); });
  await expect(page.locator('#drive-wait .av-wait.bad')).toContainText('não está a responder');
  expect(tam).toBe(1);
  const size = await page.evaluate(() => String([..._drvFirst.sizes][0]));
  D.responde = u => /files\?/.test(u) && { files: [{ id: 'ja-la', name: 'ciphervault.vault', size, modifiedTime: new Date().toISOString() }] };
  D.pedidos.length = 0;
  await page.locator('#drive-wait .av-wait-btn.go').click();
  await expect.poll(() => page.evaluate(() => dCfg('fid'))).toBe('ja-la');
  await expect.poll(() => page.evaluate(() => driveOn())).toBe(true);
});

test('carregar um ficheiro do Drive: cancelar ou falhar deixa tudo ligado ao de antes', async ({ page }) => {
  const D = await ligado(page); D.modo = 'calado';
  await page.evaluate(() => { vault.push({ id: 'meu', name: 'Minha', pw: 'x' }); openSettings(); switchSettingsTab('dados'); DRV.stall = 20000; driveLinkExisting('h2'); });
  await page.locator('#drive-wait .av-wait-btn').click();   // Cancelar
  await expect(page.locator('#drive-wait .av-wait')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => [dCfg('fid'), vault.length, driveBusy].join())).toBe('abc,1,false');
  await page.evaluate(() => { DRV.stall = 700; driveLinkExisting('h2'); });
  await expect(page.locator('#drive-wait .av-wait.bad')).toContainText('não está a responder');
  expect(await page.evaluate(() => [dCfg('fid'), vault.length].join())).toBe('abc,1');
});

test('restaurar uma versão: cancelar não muda nada, e bloquear a meio não repõe o cofre', async ({ page }) => {
  const D = await ligado(page);
  D.corpo = await page.evaluate(async () => { const k = vault; vault = [{ id: 'velha', name: 'Velha', pw: 'v' }]; const p = await encrypt(masterKey, vaultPayload()); vault = k; return JSON.stringify(mkContainer(keySnap(), p)); });
  await page.evaluate(() => { openSyncHistory(); }); await expect(page.locator('#sync-modal [data-act="syncRestoreFrom"]').first()).toBeVisible();
  D.lento = 500;
  await page.evaluate(() => { syncRestoreFrom('h1', 'ontem'); });
  await page.locator('#sync-wait .av-wait-btn').click();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => vault.length)).toBe(0);
  await page.evaluate(() => { syncRestoreFrom('h1', 'ontem'); });
  await expect.poll(() => page.evaluate(() => vault.map(v => v.name).join())).toBe('Velha');
  await page.evaluate(async () => { const p = syncRestoreFrom('h1', 'ontem'); await new Promise(r => setTimeout(r, 200)); lockApp(); await p; });
  expect(await page.evaluate(() => [!!masterKey, vault.length].join())).toBe('false,0');
});

test('procurar ficheiros no Drive: falha com botão para repetir', async ({ page }) => {
  const D = await ligado(page); D.modo = 'sem-rede';
  await page.evaluate(() => { driveOpenLinkPicker(); });
  await expect(page.locator('#drive-link-list')).toContainText('Não foi possível chegar');
  D.modo = 'bom'; await page.locator('#drive-link-list .go').click();
  await expect(page.locator('#drive-link-list [data-act="driveLinkExisting"]')).toHaveCount(2);
});

test('cópias antigas: mostra quantas já foram e dá para parar', async ({ page }) => {
  const D = await ligado(page); await page.evaluate(() => { DRV.ms = DRV.stall = 60000; });
  // o Drive a fingir demora à terceira cópia: «2 de 8» fica à vista o tempo de se ler, seja o computador rápido ou lento
  D.responde = (u, m) => { D.lento = m === 'PATCH' && D.pedidos.filter(p => p.startsWith('PATCH')).length >= 2 ? 5000 : 0; return /files\?/.test(u) && { files: Array.from({ length: 8 }, (_, i) => ({ id: 'c' + i, createdTime: '2026-12-01T10:00:00Z', size: '10' })) }; };
  await page.evaluate(() => { driveHistOfferPurge(); });
  await expect(faixa(page).locator('[role="progressbar"]')).toHaveAttribute('aria-valuetext', '2 de 8');
  await faixa(page).locator('.av-wait-btn').click();
  await page.waitForTimeout(700);
  expect(D.pedidos.filter(p => p.startsWith('PATCH')).length).toBeLessThan(5);
});

test('componentes: percentagem só quando há total, botão do mesmo tamanho e sem rodar com menos movimento', async ({ page }) => {
  await openApp(page); await createVault(page);
  const r = await page.evaluate(async () => {
    openSettings(); switchSettingsTab('dados');
    const w = waitBar('drive-wait', { text: 'Teste', cancel: true }), tr = w.el.querySelector('.av-wait-tr'), o = {};
    w.set(1048576, 0); o.semTotal = [tr.hidden, w.el.querySelector('.av-wait-n').textContent];
    w.set(1048576, 4 * 1048576); o.comTotal = [tr.hidden, tr.getAttribute('aria-valuenow'), w.el.querySelector('.av-wait-n').textContent];
    w.end();
    await document.fonts.ready; await new Promise(r => setTimeout(r, 500));
    const b = document.getElementById('drive-upload-btn'); b.style.display = ''; const a = b.offsetWidth + 'x' + b.offsetHeight; let n = 0, go;
    const p = waitBtn(b, () => { n++; return new Promise(r => { go = r; }); }, { delay: 0 }); waitBtn(b, () => { n++; });
    await new Promise(r => setTimeout(r, 60));
    { const t = document.getElementById('drive-upload-t'); t.textContent = t.textContent; }   // mudar o texto a meio não apaga a rodinha
    const roda = () => { const s = getComputedStyle(b, '::after'); return [s.animationName, s.content]; };
    o.botao = [n, a, b.offsetWidth + 'x' + b.offsetHeight, b.getAttribute('aria-busy')]; o.anim = roda();
    document.documentElement.dataset.motion = 'desligado'; o.parado = roda();
    go(); await p; o.fim = [b.getAttribute('aria-busy'), b.className.includes('av-busy')];
    return o;
  });
  expect(r.botao[1]).toBe(r.botao[2]);
  expect(r).toEqual({ semTotal: [true, '1,0 MB'], comTotal: [false, '25', '25 % · 1,0 MB de 4,0 MB'], botao: [1, r.botao[1], r.botao[1], 'true'], anim: ['spinCW', '""'], parado: ['none', '"…"'], fim: [null, false] });
});

test('um envio que falhou volta a tentar sozinho, sem janelas; e as Definições dizem que ficou por enviar', async ({ page }) => {
  const D = await ligado(page); D.modo = 'sem-rede';
  await page.evaluate(async () => { DRV_RT.ms = [900, 900, 900]; vault.push({ id: 'n', name: 'Nova', pw: 'x', cat: 'outro', tags: [] }); await saveFile({ auto: true }); openSettings(); switchSettingsTab('copias'); });
  await expect(page.locator('#drive-state')).toContainText('não chegou ao Drive'); D.modo = 'bom';
  await expect.poll(() => page.evaluate(() => DRV.wait)).toBe(false); await expect(page.locator('#drive-state')).toContainText(/Em dia · confirmado às \d\d:\d\d/);
  // sem sessão na Google não insiste: só a pessoa pode entrar
  const n = await page.evaluate(async () => { const o = driveFlushPending; let n = 0; driveFlushPending = () => { n++; }; DRV.wait = true; driveRetry(new Error('sem-token')); await new Promise(r => setTimeout(r, 1300)); driveFlushPending = o; return n; });
  expect(n).toBe(0);
});
