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
