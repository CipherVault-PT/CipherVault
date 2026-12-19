import { test, expect, openApp, createVault } from './fixtures.mjs';
import { test as rawTest, expect as rawExpect } from '@playwright/test';

// Auditoria de segurança (v12.7): o que um ataque real tentou e não pode voltar a passar.

// Todos os campos de todos os tipos com HTML malicioso; percorre ecrãs, janelas e a Aurora e diz onde foi interpretado.
async function injectionScan(page) {
  return page.evaluate(async () => {
    const P = tag => `"'><i class="pwn" data-w="${tag}">x</i>`;
    const now = Date.now(), day = 864e5, iso = d => new Date(now + d * day).toISOString().slice(0, 10);
    vaultName = P('vaultName');
    customCats.push({ key: 'evil', name: P('cat.name'), icon: P('cat.icon'), color: '#f00' + P('cat.color') });
    vaultFolders.push({ id: 'vf1', name: P('vfolder.name') }); docFolders.push({ id: 'df1', name: P('dfolder.name') });
    vault.push({ id: 'v1', name: P('v.name'), user: P('v.user'), pw: P('v.pw'), url: 'https://ex.invalid/' + P('v.url'), notes: P('v.notes'), tags: [P('v.tag')], icon: P('v.icon'), cat: 'evil',
      fields: [{ id: 'f', label: P('v.f.label'), value: P('v.f.value') }], pwHistory: [{ pw: P('v.hist'), date: now - day }], folderId: 'vf1', fav: true, createdAt: now - 400 * day, pwUpdated: now - 400 * day },
    { id: 'v2', name: P('v2.name'), user: P('v2.user'), pw: P('v.pw'), cat: 'outro', archived: true });
    notes.push({ id: 'n1', title: P('note.title'), body: P('note.body'), createdAt: now });
    bankCards.push({ id: 'b1', name: P('bank.name'), bank: P('bank.bank'), holder: P('bank.holder'), number: '4111111111111111', exp: '12/27', expiry: '12/27', cvv: '123', pin: '1234', color: '#123456' + P('bank.color') });
    storeCards.push({ id: 's1', name: P('store.name'), number: P('store.number'), color: '#c9a84c' + P('store.color') });
    documents.push({ id: 'd1', title: P('doc.title'), cat: 'pessoal', expiry: iso(10), notes: P('doc.notes'), text: P('doc.text'), folderId: 'df1', facts: { kind: 'fatura', entity: P('doc.entity'), total: 10, issueDate: iso(-2), dueDate: iso(3) } });
    totp.push({ id: 't1', name: P('totp.name'), issuer: P('totp.issuer'), account: P('totp.account'), secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1', recovery: P('totp.recovery') });
    wifiNets.push({ id: 'w1', name: P('wifi.name'), ssid: P('wifi.ssid'), pw: P('wifi.pw'), sec: 'WPA' });
    assets.push({ id: 'a1', kind: 'warranty', name: P('asset.w.name'), store: P('asset.w.store'), buyDate: iso(-300), years: 2, price: '10', notes: P('asset.w.notes') },
      { id: 'a2', kind: 'license', name: P('asset.l.name'), key: P('asset.l.key') }, { id: 'a3', kind: 'vehicle', name: P('asset.v.name'), plate: P('asset.v.plate'), inspection: iso(20), fuel: [{ id: 'q', date: iso(-3), liters: 10, euros: 20, km: 1000 }] },
      { id: 'a4', kind: 'dates', name: P('asset.d.name'), date: iso(5), yearly: true });
    subscriptions.push({ id: 'u1', name: P('sub.name'), color: '#fff' + P('sub.color'), amount: 9.99, cycle: 'monthly', renewDay: '9', notes: P('sub.notes') });
    personalInfo.push({ id: 'p1', name: P('person.name'), fields: [{ id: 'pf', label: P('person.f.label'), value: P('person.f.value') }] });
    activityLog.unshift({ type: 'add', name: P('log.name'), icon: P('log.icon'), date: now });
    trash.unshift({ type: 'vault', data: { id: 'tv', name: P('trash.name'), user: 'u', pw: 'p', cat: 'outro' }, deletedAt: now });
    renderAll();
    const where = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    const scan = label => document.querySelectorAll('.pwn').forEach(e => { (where[e.dataset.w] = where[e.dataset.w] || []).push(label); e.remove(); });
    for (const t of ['dashboard', 'vault', 'totp', 'cards', 'store', 'docs', 'notes', 'info', 'archive', 'trash', 'warranty', 'license', 'vehicle', 'dates']) { try { switchTab(t); } catch (e) {} await wait(80); scan('tab:' + t); }
    AV_CC.authAt = Date.now(); // v13.9: editar um cartão pede confirmação de identidade (aqui já dada)
    const steps = { readEntry: () => openReadMode('v1'), editEntry: () => editEntry('v1'), docEdit: () => openDocModal('d1'), card: () => openCardModal('b1'), totp: () => openTotpModal('t1'),
      asset: () => openAssetModal('warranty', 'a1'), calendar: () => openCalendar(), wifi: () => openWifiManager(), share: () => openShareModal('v1'), move: () => openMoveModal('v1', 'vault'),
      settings: () => openSettings(), sheet: () => typeof avnOpen === 'function' && avnOpen('v1'),
      aurora: async () => { auroraOpen(); for (const q of ['mostra tudo sobre x', 'que contas tenho', 'que notas tenho', 'que documentos tenho', 'o que expira', 'resumo', 'que redes wi-fi tenho', 'que subscricoes tenho', 'que cartoes tenho']) { try { aurQuick(q); } catch (e) {} await wait(30); } } };
    for (const [k, f] of Object.entries(steps)) { try { await f(); } catch (e) {} await wait(150); scan(k); document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open')); }
    return where;
  });
}

test.describe('Segurança — auditoria', () => {
  test('nenhum campo dos dados entra no ecrã como HTML (ícones, cores, nomes…)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    expect(await injectionScan(page)).toEqual({});
  });

  test('um ícone com <meta refresh> não leva a app para outro site', async ({ page }) => {
    const nav = [];
    page.on('request', r => { if (!/localhost/.test(r.url())) nav.push(r.url()); });
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { vault.push({ id: 'm', name: 'M', user: 'u', pw: 'p', cat: 'outro', icon: '<meta http-equiv="refresh" content="0;url=https://example.invalid/phish">' }); renderAll(); switchTab('vault'); openReadMode('m'); });
    await page.waitForTimeout(1200);
    expect(nav).toEqual([]);
    expect(page.url()).toMatch(/localhost/);
  });

  test('palavra-passe mestra nova: mínimo 12 caracteres (cofre novo e mudança)', async ({ page }) => {
    await openApp(page);
    const err = await page.evaluate(async () => {
      startNewVault();
      document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'curta12';
      await submitNewVault();
      return { open: !!masterKey, msg: document.getElementById('lock-error').textContent };
    });
    expect(err).toEqual({ open: false, msg: expect.stringMatching(/12 caracteres/) });
    await createVault(page, 'boa-pass-1234');
    const r = await page.evaluate(async () => {
      openChangePwModal();
      document.getElementById('cp-current').value = 'boa-pass-1234';
      document.getElementById('cp-new').value = document.getElementById('cp-confirm').value = 'curta12';
      await changeMasterPw();
      return { msg: document.getElementById('cp-error').textContent, same: masterPwRaw === 'boa-pass-1234' };
    });
    expect(r).toEqual({ msg: expect.stringMatching(/12 caracteres/), same: true });
  });

  test('partilha por QR: código gerado, 600 000 iterações, e os QR antigos continuam a abrir', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      vault.push({ id: 'q', name: 'Netflix', user: 'ana', pw: 'Segredo!1', cat: 'outro', icon: '<b>x</b>'.repeat(5) });
      openShareModal('q');
      const code = document.getElementById('share-pw').value;
      // curto demais: recusa
      document.getElementById('share-pw').value = 'abc123';
      await generateShareQR();
      const shortStep = document.getElementById('share-step-qr').style.display;
      // QR novo (CVSHARE2) feito à mão com o mesmo formato, para importar
      const mk = async (prefix, iter, pw) => {
        const lite = { name: 'Netflix', user: 'ana', pw: 'Segredo!1', icon: '<b>x</b>'.repeat(5) };
        const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveShareKey(pw, salt, iter);
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(lite))));
        const packed = new Uint8Array(28 + ct.length); packed.set(salt, 0); packed.set(iv, 16); packed.set(ct, 28);
        return prefix + await u8ToB64(packed);
      };
      const imp = async (payload, pw) => { openShareImport(payload); document.getElementById('shimport-pw').value = pw; await confirmShareImport(); return vault.filter(v => v.name === 'Netflix').length; };
      const n1 = await imp(await mk('CVSHARE2:', 600000, code), code);
      const n2 = await imp(await mk('CVSHARE1:', 100000, 'antiga99'), 'antiga99');
      const wrongIter = await imp(await mk('CVSHARE2:', 100000, code), code);
      const imported = vault.filter(v => v.name === 'Netflix').slice(1);
      return { code, shortStep, n1, n2, wrongIter, iconLen: Math.max(...imported.map(v => v.icon.length)) };
    });
    expect(r.code).toMatch(/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    expect(r.shortStep).not.toBe('block');
    expect(r.n1).toBe(2);
    expect(r.n2).toBe(3);
    expect(r.wrongIter).toBe(3); // um QR «novo» feito com poucas iterações não abre
    expect(r.iconLen).toBeLessThanOrEqual(16);
  });

  test('o bloqueio por inatividade conta pelo relógio (PC a dormir, separador parado)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      setTimeout2(1); startAutoLock();
      _alLast = Date.now() - 61000;          // como se o PC tivesse dormido 61 s sem nenhum «tique»
      window.dispatchEvent(new Event('focus'));
      return { locked: !masterKey };
    });
    expect(r.locked).toBe(true);
  });

  test('nomes de documentos e subscrições não ficam à vista no armazenamento do browser', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      const iso = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
      documents.push({ id: 'd', title: 'Passaporte Secreto', cat: 'pessoal', expiry: iso(2) });
      renderAll();
      const al = (typeof aurAlerts === 'function' ? aurAlerts() : []).find(a => /Passaporte/.test(a.html || ''));
      if (al) aurAlertDismiss(al.k);
      const dismissed = al ? !aurAlerts().some(a => a.k === al.k) : null;
      const all = Object.keys(localStorage).map(k => k + '=' + localStorage.getItem(k)).join('\n');
      return { dismissed, leak: /Passaporte/.test(all) };
    });
    expect(r.dismissed).toBe(true);
    expect(r.leak).toBe(false);
  });

  test('documento «x.pdf» com HTML lá dentro não abre dentro da app', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      documents.push({ id: 'h', title: 'Falso', cat: 'pessoal', file: { name: 'x.pdf', type: 'application/pdf', data: 'data:text/html;base64,' + btoa('<h1>falso</h1>') } });
      renderAll(); switchTab('docs');
      try { previewDoc('h'); } catch (e) {}
      return document.querySelectorAll('#docview-body iframe').length;
    });
    expect(r).toBe(0);
  });

  test('exportação CSV: fórmulas neutralizadas em todos os campos, password incluída (com aviso)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      vault.push({ id: 'c', name: '=HYPERLINK("https://ex.invalid?"&D2,"clica")', user: '+351', pw: '=pw-que-comeca-com-igual', cat: 'outro', notes: '@nota' },
        { id: 'd', name: 'Normal', user: 'eu', pw: 'Segura#1', cat: 'outro' });
      let blob = null; const o = downloadBlob; downloadBlob = b => { blob = b; };
      const said = []; const a = window.avAlert; window.avAlert = m => (said.push(m), Promise.resolve(true));
      window.avPlainExportOk = async () => true;
      await exportCSV(); downloadBlob = o;
      await new Promise(r => setTimeout(r, 500)); window.avAlert = a;
      return { csv: blob ? await blob.text() : null, said: said.join(' ') };
    });
    expect(r.csv).toContain(`"'=HYPERLINK(`);
    expect(r.csv).toContain(`"'+351"`);
    // v13.9: uma entrada partilhada podia trazer uma fórmula na password — também leva o ' (e a app avisa)
    expect(r.csv).toContain(`"'=pw-que-comeca-com-igual"`);
    expect(r.csv).toContain(`"Segura#1"`);
    expect(r.csv).toContain(`"'@nota"`);
    expect(r.said).toContain('1 palavra-passe');
  });
});

// Gravar → fechar → abrir: cada tipo de dado volta exatamente igual (perder dados é o pior bug de um cofre)
test('todos os tipos de dados sobrevivem a gravar, bloquear e voltar a abrir', async ({ page }) => {
  await openApp(page);
  await createVault(page, 'ida-e-volta-1');
  const r = await page.evaluate(async () => {
    const now = 1760000000000, iso = d => new Date(now + d * 864e5).toISOString().slice(0, 10);
    vaultName = 'Ana Ñandú «teste»';
    customCats.push({ key: 'cx', name: 'Casa 🏠', icon: '🏠', color: '#123456' });
    vaultFolders.push({ id: 'vf', name: 'Trabalho' }); docFolders.push({ id: 'df', name: 'Papéis' });
    vault.push({ id: 'v1', name: 'Gmail', user: 'ana@gmail.com', pw: 'pä$$wörd "1" \\ <x>', url: 'gmail.com', notes: 'linha 1\nlinha 2', tags: ['a', 'b'], icon: '📧', cat: 'cx', fields: [{ id: 'f', label: 'PIN', value: '0042' }], folderId: 'vf', fav: true, createdAt: now, pwUpdated: now, pwHistory: [{ pw: 'antiga', date: now - 1 }] });
    notes.push({ id: 'n1', title: 'Nota', body: 'texto com emoji 🎉', createdAt: now });
    bankCards.push({ id: 'b1', name: 'Visa', bank: 'CGD', holder: 'ANA', number: '4111111111111111', expiry: '12/27', cvv: '123', pin: '1234', color: '#1a237e' });
    storeCards.push({ id: 's1', name: 'Lidl', number: '2600000012345', color: '#c9a84c' });
    documents.push({ id: 'd1', title: 'CC', cat: 'pessoal', expiry: iso(10), folderId: 'df', file: { name: 'a.txt', type: 'text/plain', data: 'data:text/plain;base64,' + btoa('ola') } });
    totp.push({ id: 't1', name: 'GitHub', account: 'ana', secret: 'JBSWY3DPEHPK3PXP', type: 'totp', digits: 6, period: 30, algorithm: 'SHA1' });
    wifiNets.push({ id: 'w1', name: 'Casa', ssid: 'Casa', pw: 'x', sec: 'WPA' });
    assets.push({ id: 'a1', kind: 'vehicle', name: 'Golf', plate: '12-AB-34', inspection: iso(20), fuel: [{ id: 'q', date: iso(-3), liters: 10, euros: 20, km: 1000 }] });
    subscriptions.push({ id: 'u1', name: 'Netflix', amount: 9.99, cycle: 'monthly', renewDay: '9' });
    personalInfo.push({ id: 'p1', name: 'Ana', fields: [{ id: 'pf', label: 'NIF', value: '123456789' }] });
    // (a reciclagem apaga sozinha o que tem mais de 30 dias: este é de agora)
    trash.unshift({ type: 'vault', data: { id: 'tv', name: 'Velha', user: 'u', pw: 'p', cat: 'outro' }, deletedAt: Date.now() });
    const pick = () => JSON.stringify({ vaultName, customCats, vaultFolders, docFolders, vault, notes, bankCards, storeCards, documents, totp, wifiNets, assets, subscriptions, personalInfo, trash });
    const before = pick();
    const text = JSON.stringify(mkContainer(keySnap(), await encrypt(masterKey, vaultPayload())));
    lockApp(); resetVaultState();
    const emptied = vault.length === 0 && notes.length === 0;
    pendingVaultText = text; document.getElementById('master-pw').value = 'ida-e-volta-1';
    await submitOpenVault();
    return { emptied, open: !!masterKey, same: pick() === before, diff: pick() === before ? '' : pick().slice(0, 300) };
  });
  expect(r).toEqual({ emptied: true, open: true, same: true, diff: '' });
});

// Ganchos (v12.7): uma limpeza que falhe ao bloquear já não deixa o cofre aberto (antes, uma camada com erro parava tudo)
test('bloquear funciona mesmo que uma das limpezas dê erro', async ({ page }) => {
  page.on('console', () => {});
  await openApp(page);
  await createVault(page);
  const r = await page.evaluate(() => {
    avHook('lock', 'before', () => { throw new Error('limpeza avariada'); });
    avHook('tab', 'before', () => { throw new Error('outra avariada'); });
    switchTab('vault');
    const tabOk = avActiveTab() === 'vault';
    lockApp();
    return { tabOk, locked: !masterKey, emptied: vault.length === 0 };
  });
  expect(r).toEqual({ tabOk: true, locked: true, emptied: true });
});

// Depois de bloquear, nada do cofre fica no HTML da página (campos, ficha aberta, editor de notas, renovações…);
// e a palavra-passe mestra não fica nos campos do ecrã de entrada enquanto o cofre está aberto
test('bloquear não deixa dados do cofre escondidos na página', async ({ page }) => {
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await openApp(page);
  await createVault(page, 'SEGREDOmestre-123');
  const r = await page.evaluate(async () => {
    const M = k => 'ZQX' + k + 'ZQX', now = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms));
    const pwFieldsWhileOpen = ['new-pw1', 'new-pw2', 'master-pw'].map(id => document.getElementById(id).value).join('');
    vault.push({ id: 'v1', name: M('nome'), user: M('user'), pw: M('pw'), notes: M('notas'), cat: 'outro', fav: true });
    notes.push({ id: 'n1', title: M('notaT'), body: M('notaB'), createdAt: now });
    bankCards.push({ id: 'b1', name: M('cartao'), bank: 'CGD', holder: M('titular'), number: '4111111111119999', expiry: '12/27', cvv: '987', pin: '4321' });
    documents.push({ id: 'd1', title: M('doc'), cat: 'pessoal', expiry: new Date(now + 5 * 864e5).toISOString().slice(0, 10) });
    renderAll();
    for (const t of ['dashboard', 'vault', 'cards', 'notes']) { switchTab(t); await wait(80); }
    AV_CC.authAt = Date.now(); // identidade já confirmada: o formulário do cartão abre preenchido
    openReadMode('v1'); await wait(80); editEntry('v1'); await wait(80); await openCardModal('b1'); await wait(80);
    try { selectNote('n1'); } catch (e) {}
    lockApp(); await wait(300);
    const all = document.documentElement.outerHTML + ' ' + [...document.querySelectorAll('input,textarea')].map(e => e.value).join(' ');
    return { pwFieldsWhileOpen, locked: !masterKey, leaks: [...new Set(all.match(/ZQX\w+?ZQX|SEGREDOmestre-123|4111111111119999/g) || [])] };
  });
  expect(r).toEqual({ pwFieldsWhileOpen: '', locked: true, leaks: [] });
});

// Clickjacking: dentro de uma moldura de outro site a app esconde-se (ou salta para a janela inteira).
// O «site atacante» é a mesma máquina por outro nome (127.0.0.1), por isso usa o teste base (sem o filtro de servidores externos).
rawTest('a app não funciona escondida dentro de outro site (moldura)', async ({ page }, testInfo) => {
  const base = testInfo.project.use.baseURL, evil = base.replace('localhost', '127.0.0.1');
  await page.goto(evil + '/sw.js');
  await page.evaluate(src => { document.documentElement.innerHTML = '<body><iframe id="f" src="' + src + '" width="900" height="700"></iframe></body>'; }, base + '/index.html');
  await page.waitForTimeout(2000);
  if (/localhost.*index\.html/.test(page.url())) return;   // saltou para a janela inteira: também serve
  const fr = page.frames().find(f => /localhost.*index\.html/.test(f.url()));
  rawExpect(fr).toBeTruthy();
  rawExpect(await fr.evaluate(() => getComputedStyle(document.documentElement).display)).toBe('none');
});

// Campos do cofre: sem corretor (o do Chrome pode enviar o texto à Google), sem histórico do browser e, nos de
// passwords, sem correção nem maiúsculas automáticas (o teclado do telemóvel aprendia a password)
test('campos de passwords e dados fora do corretor e do preenchimento automático', async ({ page }) => {
  await openApp(page);
  await createVault(page);
  const r = await page.evaluate(() => {
    openModal();
    const pw = document.getElementById('f-pw'), name = document.getElementById('f-name'), num = document.getElementById('card-number');
    const extra = document.createElement('input'); extra.id = 'campo-novo-pw'; document.body.appendChild(extra); extra.focus();
    const a = el => ({ spell: el.spellcheck, auto: el.getAttribute('autocomplete'), corr: el.getAttribute('autocorrect'), cap: el.getAttribute('autocapitalize') });
    return { pw: a(pw), name: a(name), num: a(num), extra: a(extra) };
  });
  expect(r.pw).toEqual({ spell: false, auto: 'off', corr: 'off', cap: 'off' });
  expect(r.num).toEqual({ spell: false, auto: 'off', corr: 'off', cap: 'off' });
  expect(r.name.spell).toBe(false);
  expect(r.name.auto).toBe('off');
  expect(r.extra).toEqual({ spell: false, auto: 'off', corr: 'off', cap: 'off' });
});
