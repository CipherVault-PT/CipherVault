import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.17 — aviso de cópias de segurança (o cofre não vive num servidor: sem cópia noutro sítio, perder o telemóvel é perder tudo)
const D = 864e5;
test.beforeEach(async ({ page }) => {
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { vault.push({ id: 'a', name: 'Gmail', user: 'u', pw: 'Xk9!mQ2#vL', cat: 'email', created: Date.now(), updated: Date.now() }); renderAll(); });
});
const alertOf = page => page.evaluate(() => { const a = avAlertsModel().find(x => x.k.startsWith('bk:')); return a ? { k: a.k.split(':').slice(0, 2).join(':'), sev: a.sev, t: a.t.replace(/<[^>]+>/g, ''), s: a.s, first: avAlertsModel()[0].k === a.k } : null; });

test('sem Drive: nada antes de 14 dias; depois avisa, e exportar uma cópia faz desaparecer', async ({ page }) => {
  await page.evaluate(D => localStorage.setItem('av_bk_since', String(Date.now() - 10 * D)), D);
  expect(await alertOf(page)).toBeNull();
  await page.evaluate(D => localStorage.setItem('av_bk_since', String(Date.now() - 20 * D)), D);
  expect(await alertOf(page)).toEqual({ k: 'bk:exp', sev: 2, t: 'Há 20 dias de alterações sem cópia de segurança', s: expect.stringMatching(/^Toca para exportar uma cópia — ainda não há nenhuma fora deste dispositivo/), first: true });
  await page.evaluate(D => localStorage.setItem('av_bk_since', String(Date.now() - 50 * D)), D);
  expect((await alertOf(page)).sev).toBe(3);
  await page.evaluate(async () => { downloadVault = () => {}; await saveFile({ auto: true }).catch(() => {}); await avExportVault(); });
  expect(await alertOf(page)).toBeNull();
  expect(await page.evaluate(() => !!localStorage.getItem('av_off_copy'))).toBe(true);
});

test('alterar o cofre começa a contar, mas não reinicia a contagem', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('av_bk_since'); markUnsaved(); });
  const t1 = await page.evaluate(() => +localStorage.getItem('av_bk_since'));
  expect(Date.now() - t1).toBeLessThan(60_000);
  await page.evaluate(D => { localStorage.setItem('av_bk_since', String(Date.now() - 30 * D)); markUnsaved(); }, D);
  expect((await alertOf(page)).t).toContain('30 dias');
});

test('com o Drive ligado: alterações por enviar há 2+ dias são urgentes e o botão volta a sincronizar', async ({ page }) => {
  const r = await page.evaluate(async D => {
    dCfg('cid', 'x.apps.googleusercontent.com'); dCfg('on', '1');
    localStorage.setItem('av_bk_since', String(Date.now() - 90 * D));   // sem efeito com o Drive: conta o envio
    await localVaultSave('{}', true);
    const set = !!localStorage.getItem('av_bk_pend');
    localStorage.setItem('av_bk_pend', String(Date.now() - 1 * D));
    const oneDay = avAlertsModel().some(a => a.k.startsWith('bk:'));
    localStorage.setItem('av_bk_pend', String(Date.now() - 3 * D));
    const a = avAlertsModel().find(x => x.k.startsWith('bk:'));
    let synced = false; driveSyncNow = () => { synced = true; }; a.go();
    const aur = aurAlerts().some(x => String(x.k).startsWith('bk:drive'));
    await localVaultSave('{}', false);
    return { set, oneDay, k: a.k.split(':').slice(0, 2).join(':'), sev: a.sev, t: a.t.replace(/<[^>]+>/g, ''), synced, aur, cleared: !localStorage.getItem('av_bk_pend') };
  }, D);
  expect(r).toEqual({ set: true, oneDay: false, k: 'bk:drive', sev: 3, t: 'O Google Drive não recebe as tuas alterações há 3 dias', synced: true, aur: true, cleared: true });
});

test('cofre vazio ou demonstração: sem aviso', async ({ page }) => {
  await page.evaluate(D => { localStorage.setItem('av_bk_since', String(Date.now() - 60 * D)); vault.length = 0; }, D);
  expect(await alertOf(page)).toBeNull();
});
