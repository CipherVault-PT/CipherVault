// Gravar com o Drive lento, a falhar ou com a app fechada a meio do envio: nada se perde nem se repete (v13.23)
import { test, expect, openApp, createVault } from './fixtures.mjs';

// Drive de mentira dentro da página: __D.body é o ficheiro lá guardado; __D.hold faz o envio esperar por __D.go()
async function start(page) {
  await openApp(page);
  await createVault(page);
  await page.evaluate(async () => {
    const D = window.__D = { v: 5, body: null, ups: [], hold: false };
    driveMeta = async () => ({ id: 'abc', version: String(D.v), modifiedTime: new Date().toISOString() });
    driveDownload = async () => { if (D.slow) await new Promise(r => (D.goDown = r)); return D.body; };
    driveUpload = async json => {
      D.v++; D.body = json; D.ups.push(json);
      if (D.hold) await new Promise(r => (D.go = r));
      dCfg('ver', String(D.v)); await syncBaseSave(json); driveVaultSalt(vaultSaltOf(json));
      return { id: 'abc', version: String(D.v) };
    };
    driveSnapshot = async () => {}; driveCheckOnFocus = async () => {};
    vaultFileHandle = { name: 'c.vault', queryPermission: async () => 'granted', createWritable: async () => ({ write: async () => {}, close: async () => {} }) };
    localStorage.setItem('av_autosave', '0'); localStorage.setItem('cv_lastbk', new Date().toISOString().slice(0, 10));
    window.__open = async json => { const c = JSON.parse(json); return (await decrypt(masterKey, c.payload)).vault.map(v => v.name).sort(); };
    window.__local = async () => { const l = await localVaultGet(); return { nomes: await window.__open(l.json), porEnviar: l.pending }; };
    window.__add = n => { vault.push({ id: n, name: n, user: 'u', pw: 'p-' + n, url: '', tags: [], fields: [] }); markUnsaved(); };
    dCfg('cid', 't.apps.googleusercontent.com'); dCfg('fid', 'abc'); dCfg('on', '1'); driveVaultSalt(curVaultSalt());
    __add('A'); await saveFile({ auto: true }); await _avDQ;
  });
}

test('a gravação não espera pelo Drive, e fica «por enviar» até ele confirmar', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    const out = {}; avLastDriveUp = 0; __D.hold = true;
    __add('B'); await saveFile({ auto: true });
    out.semEsperar = { porGravar: hasUnsaved, local: await __local() };
    __D.go(); await _avDQ; out.depois = await __local(); out.drive = await __open(__D.body);
    return out;
  });
  expect(r.semEsperar).toEqual({ porGravar: false, local: { nomes: ['A', 'B'], porEnviar: true } });
  expect(r.depois).toEqual({ nomes: ['A', 'B'], porEnviar: false });
  expect(r.drive).toEqual(['A', 'B']);
});

test('um envio lento que acaba depois de outra gravação não repõe a versão antiga', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    __D.hold = true; __add('B'); await saveFile();
    for (let i = 0; i < 50 && !__D.go; i++) await new Promise(r => setTimeout(r, 20));
    __add('C'); await saveFile({ auto: true });      // mais recente, com o envio anterior ainda a meio
    __D.hold = false; __D.go(); await _avDQ; await new Promise(r => setTimeout(r, 50));
    const meio = await __local(); await driveFlushPending(true);
    return { meio, fim: await __local(), drive: await __open(__D.body) };
  });
  expect(r.meio).toEqual({ nomes: ['A', 'B', 'C'], porEnviar: true });
  expect(r.fim).toEqual({ nomes: ['A', 'B', 'C'], porEnviar: false });
  expect(r.drive).toEqual(['A', 'B', 'C']);
});

test('o que se guarda enquanto se descarrega ou junta a versão do Drive não se perde', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    const out = {};
    // outro dispositivo gravou «PC» no Drive
    const outro = async nomes => {
      const ks = keySnap(), d = vaultPayload(); d.vault = d.vault.concat(nomes.map(n => ({ id: n, name: n, user: '', pw: 'x', url: '', tags: [], fields: [] })));
      __D.body = JSON.stringify(mkContainer(ks, await encrypt(ks.key, d))); __D.v++;
    };
    await outro(['PC']); __D.slow = true;
    const p = driveApplyRemote(await driveMeta(), true);
    for (let i = 0; i < 50 && !__D.goDown; i++) await new Promise(r => setTimeout(r, 20));
    __add('Nova'); __D.slow = false; __D.goDown();
    out.aplicou = await p; out.aqui = vault.map(v => v.name).sort();
    await saveFile({ auto: true }); avLastDriveUp = 0; await driveFlushPending(true); await _avDQ;
    out.junto = vault.map(v => v.name).sort(); out.drive = await __open(__D.body);
    // a juntar: muda a meio (enquanto se guarda a cópia de segurança)
    await outro(['PC2']); const ps = pushSnapshot; let once = true;
    pushSnapshot = async (...a) => { if (once) { once = false; await new Promise(r => setTimeout(r, 30)); __add('Durante'); } return ps(...a); };
    await driveMergeRemote(await driveMeta(), true); pushSnapshot = ps;
    out.durante = vault.map(v => v.name).sort();
    return out;
  });
  expect(r.aplicou).toBe(false);
  expect(r.aqui).toEqual(['A', 'Nova']);
  expect(r.junto).toEqual(['A', 'Nova', 'PC']);
  expect(r.drive).toEqual(['A', 'Nova', 'PC']);
  expect(r.durante).toEqual(['A', 'Durante', 'Nova', 'PC', 'PC2']);
});

test('app fechada a meio do envio: ao reabrir reconhece o que lá ficou como seu', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    // o envio chegou ao Drive, mas a resposta não chegou a ser registada
    const ver = dCfg('ver'), base = await idbGet('av_base');
    __add('SeguroTeste'); await saveFile({ auto: true }); avLastDriveUp = 0; await driveFlushPending(true);
    dCfg('ver', ver); await idbSet('av_base', base);
    vault.find(v => v.name === 'SeguroTeste').user = '123456789'; markUnsaved(); await saveFile({ auto: true });
    document.getElementById('toast').textContent = '';
    await driveFlushPending(true);
    return { n: vault.filter(v => v.name === 'SeguroTeste').map(v => v.user), toast: document.getElementById('toast').textContent, conflito: !!document.querySelector('#sync-modal.open'), local: (await __local()).porEnviar };
  });
  expect(r).toEqual({ n: ['123456789'], toast: '', conflito: false, local: false });
});

test('cópia antiga reposta no Drive: espera pela resposta, e «Cancelar» mantém a deste dispositivo', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    const velha = __D.body;
    const ks = keySnap(), d = vaultPayload(); d.savedAt = Date.now() - 5 * 864e5; d.vault = [];
    __D.body = JSON.stringify(mkContainer(ks, await encrypt(ks.key, d))); __D.v++;
    let perguntou = 0; avConfirm = async () => { perguntou++; await new Promise(r => setTimeout(r, 30)); return false; };
    const aplicou = await driveApplyRemote(await driveMeta(), true);
    let erro = ''; try { await driveMergeRemote(await driveMeta(), true); } catch (e) { erro = e.message; }
    return { perguntou, aplicou, erro, vault: vault.map(v => v.name), igual: velha === __D.body };
  });
  expect(r).toEqual({ perguntou: 2, aplicou: false, erro: 'rollback-keep', vault: ['A'], igual: false });
});

test('bloquear com um envio por fazer ou a meio: segue na mesma, sem perguntar «elimina muitos itens»', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async () => {
    for (let i = 0; i < 12; i++) __add('x' + i);
    await saveFile({ auto: true }); avLastDriveUp = 0; await driveFlushPending(true);
    let perguntou = 0; avConfirm = async () => { perguntou++; return false; };
    const meta = driveMeta; driveMeta = async () => { const m = await meta(); lockApp(); return m; };
    __add('Última'); avLastDriveUp = 0; const ups = __D.ups.length; await saveFile({ auto: true }); await _avDQ.catch(() => {}); await new Promise(r => setTimeout(r, 50));
    const meio = { perguntou, enviou: __D.ups.length - ups, porEnviar: (await localVaultGet()).pending, cnt: dCfg('cnt') };
    // gravado há pouco (o envio estava marcado para daqui a 30 s): ao bloquear vai logo
    driveMeta = meta; pendingVaultFile = null; pendingVaultText = (await localVaultGet()).json;
    driveCheckOnOpen = async () => false; document.getElementById('master-pw').value = 'test-pass-1234'; await submitOpenVault();
    avLastDriveUp = Date.now(); __add('Antes de bloquear'); await saveFile({ auto: true }); const antes = __D.ups.length;
    lockApp(); await new Promise(r => setTimeout(r, 100)); await _avDQ.catch(() => {});
    const fim = { enviou: __D.ups.length - antes, porEnviar: (await localVaultGet()).pending };
    // outro dispositivo gravou entretanto: bloqueado não dá para juntar, fica por enviar
    __D.v++; await localVaultSave((await localVaultGet()).json, true); await driveFlushPending(true);
    return { meio, fim, juntar: (await localVaultGet()).pending, perguntou };
  });
  expect(r).toEqual({ meio: { perguntou: 0, enviou: 1, porEnviar: false, cnt: '14' }, fim: { enviou: 1, porEnviar: false }, juntar: true, perguntou: 0 });
});

test('bloquear logo a seguir a guardar não perde a alteração', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { __add('Mesmo agora'); });
  await page.evaluate(() => document.querySelector('.tb-lock-btn').click());
  await page.waitForFunction(() => !masterKey);
  const r = await page.evaluate(async () => {
    driveCheckOnOpen = async () => false; pendingVaultFile = null; pendingVaultText = (await localVaultGet()).json;
    document.getElementById('master-pw').value = 'test-pass-1234'; await submitOpenVault();
    return vault.map(v => v.name).sort();
  });
  expect(r).toEqual(['A', 'Mesmo agora']);
});

test('mensagens rápidas sem emojis; o ✓ fica', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  const r = await page.evaluate(() => {
    const tx = () => document.getElementById('toast').textContent, out = [];
    togglePrivacy(); out.push(tx()); togglePrivacy(); out.push(tx());
    for (const m of ['💾 Guardado em c.vault ✓', 'App instalada! 📲', '⚠️ Atenção', '👁️‍🗨️ Olá 🇵🇹', 'Editar ✏️ aqui', '12 contas', '😀']) { toast(m); out.push(tx()); }
    return out;
  });
  expect(r[0]).toMatch(/^Valores ocultos — /);
  expect(r[1]).toBe('Valores visíveis');
  expect(r.slice(2)).toEqual(['Guardado em c.vault ✓', 'App instalada!', 'Atenção', 'Olá 🇵🇹', 'Editar ✏️ aqui', '12 contas', '😀']);
});

test('telemóvel: o botão ＋ desce ao esconder-se, como sobe ao voltar', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 780 });
  await openApp(page);
  await createVault(page);
  await page.waitForFunction(() => document.body.classList.contains('av-app-on'));
  const run = off => page.evaluate(async off => {
    const el = document.getElementById('av-fab-add'), y = () => Math.round(el.getBoundingClientRect().top), seen = [];
    document.body.classList.toggle('av-fab-off', off);
    const t0 = performance.now();
    while (performance.now() - t0 < 420) { const c = getComputedStyle(el); seen.push({ y: y(), v: c.visibility === 'visible' && c.opacity === '1' }); await new Promise(requestAnimationFrame); }
    return { meio: new Set(seen.filter(s => s.v).map(s => s.y)).size, fim: seen.at(-1), h: innerHeight };
  }, off);
  const desce = await run(true), sobe = await run(false);
  expect(desce.meio).toBeGreaterThan(3);      // vê-se a descer
  expect(desce.fim.v).toBe(false);
  expect(desce.fim.y).toBeGreaterThanOrEqual(desce.h);
  expect(sobe.meio).toBeGreaterThan(3);
  expect(sobe.fim.v).toBe(true);
});

test('ponto do topo: amarelo até o Drive confirmar (a gravar, à espera, a enviar, falhou), verde só no fim', async ({ page }) => {
  await start(page);
  const ponto = async () => { await page.waitForTimeout(350); return page.evaluate(() => { const b = document.getElementById('tb-save-state'); return [b.className, b.textContent.trim(), getComputedStyle(b.querySelector('.tb-saved-dot')).color]; }); };
  const [cls, , verde] = await ponto(); expect(cls).toBe('tb-saved');
  await page.evaluate(() => __add('B')); const porGravar = await ponto();
  expect(porGravar[0]).toContain('dirty'); expect(porGravar[2]).not.toBe(verde);
  // gravado no aparelho há pouco: o envio espera pela vez, e o ponto não dá isso por acabado
  await page.evaluate(async () => { avLastDriveUp = Date.now(); await saveFile({ auto: true }); });
  const espera = await ponto(); expect(espera[0]).toContain('wait'); expect(espera[1]).toBe('Falta o Drive'); expect(espera[2]).toBe(porGravar[2]);
  // a enviar
  await page.evaluate(async () => { __D.hold = true; driveFlushPending(true); for (let i = 0; i < 50 && !__D.go; i++) await new Promise(r => setTimeout(r, 20)); });
  const envia = await ponto(); expect(envia[0]).toContain('saving'); expect(envia[1]).toBe('A enviar…'); expect(envia[2]).toBe(porGravar[2]);
  await page.evaluate(async () => { __D.hold = false; __D.go(); await _avDQ; await new Promise(r => setTimeout(r, 50)); });
  expect((await ponto()).slice(0, 2)).toEqual(['tb-saved', 'Guardado']);
  // o Drive falha: fica amarelo, e um toque volta a enviar
  await page.evaluate(async () => { const up = driveUpload; driveUpload = async () => { throw new Error('rede'); }; avLastDriveUp = 0; __add('C'); await saveFile({ auto: true }); await _avDQ; await new Promise(r => setTimeout(r, 50)); driveUpload = up; });
  expect((await ponto())[0]).toContain('wait');
  await page.locator('#tb-save-state').click(); await expect.poll(async () => (await ponto())[0]).toBe('tb-saved');
  expect(await page.evaluate(() => __open(__D.body))).toEqual(['A', 'B', 'C']);
});
