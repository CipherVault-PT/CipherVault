import { test, expect, openApp, createVault } from './fixtures.mjs';

// Auditoria (v13.9): um ficheiro .vault feito por outra pessoa (p. ex. «partilhar entradas») controla todos os campos.
// Ícones, IDs e categorias desse ficheiro não podem trazer marcação para a página: um <meta http-equiv="refresh">
// levava a app para uma página falsa a pedir a palavra-passe mestra (o CSP não trava isso).
const P = '"><b data-pwn>x</b><meta http-equiv="refresh" content="0;url=https://exemplo.invalid">';

test('dados de um cofre manipulado nunca entram como HTML', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  const out = await page.evaluate(async P => {
    const soon = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    docFolders.push({ id: 'df1', name: 'Pasta', icon: P });
    vaultFolders.push({ id: 'vf1', name: 'Pasta V', icon: P });
    documents.push({ id: 'd1', title: 'Doc', cat: P, icon: P, expiry: soon, folderId: 'df1' },
      { id: 'd2', title: 'Arquivado', icon: P, archived: true });
    vault.push({ id: 'v' + P, name: 'Antiga', cat: 'outro', archived: true }, { id: 'v2', name: 'Na pasta', cat: 'outro', folderId: 'vf1' });
    personalInfo.push({ id: 'p1', name: 'Ana', fields: [{ id: 'f' + P, label: 'NIF', value: '123', sensitive: true }, { id: 'g' + P, label: 'Nota', value: 'x' }] });
    bankCards.push({ id: 'c' + P, bank: 'B', name: 'Cartão', number: '4111111111111111', expiry: '12/30', pin: '1234', cvv: '123' });
    totp.push({ id: 't' + P, name: 'T', secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' });
    customCats.push({ key: 'c' + P, name: 'Minha', icon: '⭐', color: '#123456' });
    assets.push({ id: 'a' + P, kind: 'license', name: 'Office', key: 'XXXXX' });
    renderAll();
    const seen = [];
    const check = where => { if (document.querySelector('[data-pwn], meta[http-equiv="refresh"]')) seen.push(where); };
    const steps = [
      ['dashboard', () => switchTab('dashboard')],
      ['documentos', () => switchTab('docs')],
      ['pasta de documentos', () => { currentFolderId = 'df1'; renderDocs(); }],
      ['pasta do cofre', () => { switchTab('vault'); currentVaultFolderId = 'vf1'; renderAll(); }],
      ['arquivo', () => renderArchive()],
      ['info', () => switchTab('info')],
      ['cartões', () => switchTab('cards')],
      ['2FA', () => switchTab('totp')],
      ['licenças', () => switchTab('license')],
      ['pré-visualização', () => openDocPreview('d1')],
      ['formulário (categorias)', () => openModal()],
      ['mover documento', () => openMoveModal('d1', 'doc')],
      ['mover entrada', () => openMoveModal('v2', 'vault')],
    ];
    for (const [where, fn] of steps) {
      try { fn(); } catch (e) { seen.push(where + ' (erro: ' + e.message + ')'); }
      await new Promise(r => setTimeout(r, 30));
      check(where);
    }
    return { seen, cat: getDocCatLabel(P), known: getDocCatLabel('banco') };
  }, P);
  expect(out.seen).toEqual([]);
  // categoria desconhecida mostra «Outro», nunca o texto que veio no ficheiro
  expect(out.cat).toBe('Outro');
  expect(out.known).toBe('Banco');
});

// v13.16 — auditoria de entradas: um ficheiro .vault manipulado com TODOS os campos de texto envenenados,
// aberto pelo caminho normal (palavra-passe), percorrendo ecrãs, janelas, pesquisa e Aurora
const PX = `"'><img data-pwn src=x><b data-pwn>Z</b>`;
test('cofre manipulado: nenhum campo de texto vira HTML em nenhum ecrã', async ({ page }) => {
  test.setTimeout(60_000);
  await openApp(page);
  const out = await page.evaluate(async P => {
    const d = Date.now(), day = 864e5, soon = new Date(d + 5 * day).toISOString().slice(0, 10), J = 'javascript:window.__pwn=1//';
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const DATA = { fmt: 2, vaultName: P, legacyNote: P, legacyOwner: P,
      vault: [{ id: 'e1', name: P, user: P, pw: P, url: J, notes: P, cat: 'email', tags: [P], icon: P, fav: true, created: d - 900 * day, updated: d - 900 * day, history: [{ pw: P, date: d - day }], customFields: [{ label: P, value: P }], folderId: 'vf1' },
        { id: 'e2', name: 'Gmail ' + P, user: 'a@b.pt', pw: '123456', url: 'https://' + P, cat: P, tags: [P], created: d, updated: d }, { id: 'e3', name: P, archived: true, created: d, updated: d }],
      notes: [{ id: 'n1', title: P, body: P + ' **' + P + '** [x](' + J + ')', tags: [P], created: d, updated: d, color: P }],
      bankCards: [{ id: 'c1', bank: P, name: P, holder: P, number: '4111111111111111', expiry: '12/30', cvv: '123', pin: '1234', notes: P, color: P }],
      documents: [{ id: 'd1', title: P, name: P, cat: P, number: P, notes: P, icon: P, expiry: soon, folderId: 'df1', attachments: [{ name: P, type: 'image/png', data: png }] }],
      totp: [{ id: 'o1', name: P, issuer: P, account: P, secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' }],
      customCats: [{ key: 'k1', name: P, icon: P, color: P }], docFolders: [{ id: 'df1', name: P, icon: P }], vaultFolders: [{ id: 'vf1', name: P, icon: P }],
      wifiNets: [{ id: 'w1', ssid: P, pw: P, notes: P }], personalInfo: [{ id: 'p1', name: P, fields: [{ id: 'f1', label: P, value: P, sensitive: true }] }],
      subscriptions: [{ id: 's1', name: P, price: 9.99, cycle: 'monthly', next: soon, cat: P, notes: P, url: J }],
      storeCards: [{ id: 'sc1', name: P, number: P, notes: P, color: P }],
      assets: [{ id: 'a1', kind: 'warranty', name: P, vendor: P, serial: P, notes: P, expiry: soon }, { id: 'a2', kind: 'license', name: P, key: P }],
      activityLog: [{ action: P, name: P, icon: P, at: d }], __proto__x: 1 };
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey('fuzz-cofre-123', salt, KDF_ITER);
    startOpenVault(); pendingVaultText = JSON.stringify(mkContainer({ salt, iter: KDF_ITER }, await encrypt(key, DATA)));
    document.getElementById('master-pw').value = 'fuzz-cofre-123'; await submitOpenVault();
    await new Promise(r => setTimeout(r, 600));
    if (!masterKey) return { opened: false };
    avSetMode('full');
    const seen = []; let shown = 0;
    const close = () => { document.querySelectorAll('.modal-overlay.open,[id$="-overlay"].open,#av-ask.open').forEach(o => o.classList.remove('open')); try { aurClose(true); } catch (e) {} };
    const steps = [() => switchTab('dashboard'), () => switchTab('vault'), () => { currentVaultFolderId = 'vf1'; renderAll(); }, () => switchTab('notes'), () => switchTab('info'), () => switchTab('cards'),
      () => switchTab('store'), () => switchTab('archive'), () => switchTab('docs'), () => { currentFolderId = 'df1'; renderDocs(); }, () => switchTab('totp'),
      () => openModal('e1'), () => openReadMode('e1'), () => openShareModal('e1'), () => openDocModal('d1'), () => openDocPreview('d1'), () => openTotpModal('o1'), () => openInfoModal('p1'),
      () => openAssetModal('warranty', 'a1'), () => openSubsScreen(), () => openWifiManager(), () => openHealthCheck(), () => openCalendar(), () => openCatManager(), () => openLegacyModal(), () => openSettings(),
      () => { const i = document.getElementById('search-input'); i.value = P; i.dispatchEvent(new Event('input', { bubbles: true })); },
      () => { auroraOpen(); aurCore('mostra as contas'); }, () => aurCore('password do gmail'), () => aurCore(P)];
    for (const [i, fn] of steps.entries()) {
      close(); try { fn(); } catch (e) { seen.push(i + ': erro ' + e.message); }
      await new Promise(r => setTimeout(r, 80));
      if (document.querySelector('[data-pwn], meta[http-equiv="refresh"], a[href^="javascript:" i]') || window.__pwn) seen.push('passo ' + i);
      shown += (document.body.innerText.match(/<img data-pwn/g) || []).length;
    }
    return { opened: true, seen, shown };
  }, PX);
  expect(out.opened).toBe(true);
  expect(out.seen).toEqual([]);
  expect(out.shown).toBeGreaterThan(50);   // o texto aparece — como texto
});
