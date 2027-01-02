import { test, expect, openApp, createVault } from './fixtures.mjs';

// Vistoria da 13.35: cada teste corresponde a um erro encontrado a percorrer a app toda
const LONGO = 'ana-exemplo-com-um-endereco-muito-comprido@exemplo-de-dominio.pt';
const phone = page => page.setViewportSize({ width: 384, height: 780 });
const start = async (page, w) => { if (w !== false) await phone(page); await openApp(page); await createVault(page); };

test.describe('Datas e valores', () => {
  test('calendário: o que se repete aparece nos meses seguintes, e não só na próxima vez', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-20T10:00:00') });
    await openApp(page); await createVault(page);
    const r = await page.evaluate(() => {
      subscriptions.push({ id: 'u1', name: 'Filmes', amount: '12.99', cycle: 'monthly', renewDay: '31' }, { id: 'u2', name: 'Seguro', amount: '100', cycle: 'yearly', renewDate: '2026-03-10' });
      assets.push({ id: 'a1', kind: 'dates', name: 'Aniversário', date: '1960-02-29', yearly: true }, { id: 'a2', kind: 'vehicle', name: 'Carro', inspection: '2027-03-15' });
      openCalendar();
      const mes = () => [...document.querySelectorAll('#cal-grid .has-events')].map(b => { b.click(); return b.querySelector('.cal-day-num').textContent + ':' + [...document.querySelectorAll('#cal-day-detail .cal-detail-label')].map(x => x.textContent).join('+'); }).filter(x => /Filmes|Seguro|Anivers|Carro/.test(x));
      const out = { jan: mes() }; calShiftMonth(1); out.fev = mes(); calShiftMonth(1); out.mar = mes(); for (let i = 0; i < 12; i++) calShiftMonth(1); out.mar28 = mes(); for (let i = 0; i < 15; i++) calShiftMonth(-1); out.dez26 = mes(); return out;
    });
    expect(r.jan).toEqual(['31:Filmes']);
    expect(r.fev).toEqual(['28:Filmes+Aniversário']);   // 2027 não tem 29 nem 31 de fevereiro
    expect(r.mar).toEqual(['10:Seguro', '15:Carro (inspeção)', '31:Filmes']);
    expect(r.mar28).toEqual(['10:Seguro', '31:Filmes']);
    expect(r.dez26).toEqual([]);   // para trás não se inventa o que já lá vai
  });

  test('carro: um seguro já expirado aparece, mesmo com a inspeção ainda por vir', async ({ page }) => {
    await start(page);
    const t = await page.evaluate(() => {
      const D = n => { const d = new Date(); d.setDate(d.getDate() + n); return avIsoDay(d); };
      assets.push({ id: 'a1', kind: 'vehicle', name: 'Carro', insurance: D(-3), inspection: D(12) }); switchTab('vehicle'); renderAssets('vehicle');
      return [...document.querySelectorAll('#vehicle-content .asset-when')].map(e => e.textContent);
    });
    expect(t).toEqual(['seguro · há 3 dias', 'inspeção · em 12 dias']);
    expect(await page.evaluate(() => [calWhenLabel(-24433), calWhenLabel(-400)])).toEqual(['há 66 anos', 'há 400 dias']);
  });

  test('«145.300» são quilómetros e «1.299» são euros: nenhum perde os milhares; em litros, a vírgula é vírgula', async ({ page }) => {
    await start(page);
    const r = await page.evaluate(() => {
      assets.push({ id: 'a1', kind: 'vehicle', name: 'Carro', fuel: [{ id: 'g', date: '2026-12-01', liters: '40', euros: '68', km: 145000 }] }); openFuelModal('a1');
      const v = (i, x) => { document.getElementById(i).value = x; }; v('fuel-liters', '45,235'); v('fuel-euros', '72,50'); v('fuel-km', '145.300'); addFuel();
      const f = assets[0].fuel[1]; return { km: f.km, l: f.liters, txt: document.getElementById('fuel-modal-title').closest('.modal').innerText, n: [avNum('1.299', true), avNum('1.299,50', true), avNum('9,99', true), avNum('0.123', true)] };
    });
    expect(r.km).toBe(145300); expect(r.l).toBe('45.235');
    expect(r.n).toEqual([1299, 1299.5, 9.99, .123]);
    expect(r.txt).toContain('45,2 L'); expect(r.txt).toContain('15,1'); expect(r.txt).not.toMatch(/45\.2|15\.1/);
  });

  test('a validade de um documento lê-se dia/mês/ano, não «2027-07-10»', async ({ page }) => {
    await start(page);
    const t = await page.evaluate(() => { documents.push({ id: 'd1', title: 'Apólice', cat: 'outro', expiry: '2027-07-10', date: '2026-01-02' }); openDocPreview('d1'); return document.getElementById('read-content').innerText; });
    expect(t).toContain('10/07/2027'); expect(t).toContain('02/01/2026'); expect(t).not.toContain('2027-07-10');
  });
});

test('CSV: exportar e voltar a importar na Aurora traz a mesma palavra-passe, notas, categoria e etiquetas', async ({ page }) => {
  await start(page, false);
  const r = await page.evaluate(async () => {
    const c = { name: 'Conta', user: '@ana', pw: '=1+"2",x', url: 'https://x.pt', notes: 'linha 1\nlinha 2', cat: 'banco', tags: ['casa', 'luz'] };
    vault.push({ id: 'c1', ...c }, { id: 'c2', name: 'Velha', pw: 'x', cat: 'outro', tags: [], archived: true });
    let blob; downloadBlob = b => { blob = b; }; avPlainExportOk = async () => true; avAlert = () => {}; await exportCSV();
    const aviso = document.body.innerText.includes('As contas arquivadas não vão (1)');
    vault.length = 0; importCSVCore({ target: { files: [new File([blob], 'x.csv')] } });
    await new Promise(r => { const i = setInterval(() => { if (pendingImportData.length) { clearInterval(i); r(); } }, 20); }); confirmImport();
    const v = vault[0]; return { aviso, n: vault.length, igual: Object.keys(c).filter(k => JSON.stringify(c[k]) !== JSON.stringify(v[k])).map(k => [k, v[k]]) };
  });
  expect(r).toEqual({ aviso: true, n: 1, igual: [] });
});

for (const estilo of ['onix', 'nordico']) test.describe('Aspeto no telemóvel (' + estilo + ')', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(s => localStorage.setItem('av_skin', s), estilo); await start(page); });

  test('conta fraca com email comprido: «fraca» continua à vista', async ({ page }) => {
    await page.evaluate(u => { vault.push({ id: 'e1', name: 'Música', user: u, pw: '123456', cat: 'outro', tags: [] }); renderAll(); switchTab('vault'); }, LONGO);
    const r = await page.evaluate(() => { const w = document.querySelector('#cards-grid .avn-weak').getBoundingClientRect(), c = document.querySelector('#cards-grid .avn-copy').getBoundingClientRect(); return { w: w.width, folga: c.left - w.right }; });
    expect(r.w).toBeGreaterThan(20); expect(r.folga).toBeGreaterThanOrEqual(0);
  });

  test('partilhar contas: o nome lê-se sempre, com o utilizador por baixo, e nada sai da janela', async ({ page }) => {
    await page.evaluate(u => { for (let i = 0; i < 6; i++) vault.push({ id: 'e' + i, name: 'Banco de exemplo', user: u, pw: 'x', cat: 'outro', tags: [] }); openSelectiveExport(); }, LONGO);
    const r = await page.evaluate(() => { const l = document.getElementById('export-list').getBoundingClientRect(); return [...document.querySelectorAll('#export-list .export-row')].map(x => { const [n, u] = x.querySelectorAll('.export-who>*'), a = n.getBoundingClientRect(), b = u.getBoundingClientRect(); return n.scrollWidth <= n.clientWidth && a.width > 80 && b.top >= a.bottom - 1 && b.right <= l.right; }); });
    expect(r).toEqual(Array(6).fill(true));
  });

  test('editar conta: não se vê o formulário por baixo de «Guardar»', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'e1', name: 'Banco', user: 'ana', pw: 'x', cat: 'outro', tags: ['casa'] }); openModal('e1'); document.getElementById('f-more').open = true; });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const m = document.querySelector('.modal.f-entry').getBoundingClientRect(), f = document.querySelector('.f-entry .f-foot').getBoundingClientRect(), t = document.querySelector('.tag-pill button').getBoundingClientRect(); return { sobra: m.bottom - f.bottom, resumo: getComputedStyle(document.getElementById('f-more-sum-s')).display, tag: Math.min(t.width, t.height) }; });
    expect(r.sobra).toBeLessThan(2); expect(r.resumo).toBe('none');
    await expect(page.locator('#f-attach-btn')).toHaveText('Escolher ficheiros');
  });

  test('ler uma conta: as palavras não se partem a meio', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'e1', name: 'Banco', user: 'ana', pw: 'x', cat: 'outro', tags: ['casa'], notes: 'Nota de exemplo com alguma informação em duas linhas' }); openReadMode('e1'); });
    expect(await page.evaluate(() => { const e = [...document.querySelectorAll('#read-content .read-field-value')].pop(); return [getComputedStyle(e).wordBreak, getComputedStyle(e).overflowWrap]; })).toEqual(['normal', 'anywhere']);
    await expect(page.locator('#read-content')).toContainText('Etiquetas');
  });

  test('Início: os números dos quadrados não ficam cortados', async ({ page }) => {
    await page.evaluate(() => { vault.push({ id: 'e1', name: 'Banco', pw: 'x', cat: 'outro', tags: [] }); renderAll(); switchTab('dashboard'); });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.hm-t>b')].filter(b => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth).map(b => b.textContent))).toEqual([]);   // poll: os números rodam ao chegar
  });

  test('janelas todas à mesma largura; «Datas» cabe na barra; «+» não tapa «Apagar nota»', async ({ page }) => {
    const w = await page.evaluate(() => { const o = []; for (const [f, id] of [[openCalendar, 'calendar-overlay'], [openSettings, 'settings-overlay'], [openPinSetup, 'pinsetup-overlay']]) { try { f(); } catch (e) { } const m = document.querySelector('#' + id + ' .modal'); if (m) { document.getElementById(id).classList.add('open'); o.push(Math.round(m.getBoundingClientRect().width)); document.getElementById(id).classList.remove('open'); } } return o; });
    expect(w.length).toBeGreaterThan(1); expect(new Set(w)).toEqual(new Set([384]));
    const s = await page.evaluate(() => { switchTab('dates'); const e = document.getElementById('subtabs'); return e.scrollWidth - e.clientWidth; });
    expect(s).toBeLessThanOrEqual(0);
    await page.evaluate(() => { document.body.classList.add('av-app-on'); notes.push({ id: 'n1', title: 'Nota', body: 'x', updatedAt: 1 }); switchTab('notes'); });
    await expect(page.locator('#av-fab-add')).toBeVisible();
    await page.evaluate(() => selectNote('n1')); await expect(page.locator('#av-fab-add')).toBeHidden();
  });
});

test('cores do cartão com nome para quem ouve o ecrã; sem cópias não se oferece «Apagar todas»; «Guardar» vem sempre primeiro', async ({ page }) => {
  await start(page, false);
  await page.evaluate(() => openCardModal());
  expect(await page.evaluate(() => [...document.querySelectorAll('.card-color-swatch')].map(b => b.tagName + ':' + b.getAttribute('aria-label')))).toEqual(['Azul', 'Verde', 'Bordô', 'Roxo', 'Laranja', 'Cinzento', 'Castanho', 'Preto'].map(x => 'BUTTON:' + x));
  await page.locator('.card-color-swatch').nth(1).click(); await expect(page.locator('.card-color-swatch').nth(1)).toHaveAttribute('aria-pressed', 'true');
  const btn = await page.evaluate(async () => { getSnapshots = async () => []; await renderSnapshotList(); return document.getElementById('snap-clear-btn').style.display; }); expect(btn).toBe('none');
  expect(await page.evaluate(() => [...document.querySelectorAll('.modal-actions')].filter(a => a.querySelector('.btn-gold') && /^Cancelar/.test(a.firstElementChild.textContent.trim())).map(a => a.firstElementChild.id))).toEqual([]);
});

test('telemóvel deitado: o topo fica numa linha só', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 }); await openApp(page); await createVault(page);
  for (const t of ['dashboard', 'vault', 'docs']) { await page.evaluate(t => switchTab(t), t); expect(await page.evaluate(() => document.querySelector('.topbar').getBoundingClientRect().height), t).toBeLessThan(70); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('computador: entrar com a palavra-passe mostra um cadeado, não uma impressão digital; criar cofre cabe num portátil', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
  await openApp(page); await createVault(page);
  await page.evaluate(async () => { await saveFile({ auto: true }); lockApp(); });
  await expect(page.locator('#lk-swipe')).toBeVisible();
  expect(await page.evaluate(() => { const e = document.getElementById('lk-swipe'), m = getComputedStyle(e, '::before').maskImage; return [e.dataset.modo, m.includes('rect')]; })).toEqual(['master', true]);
  await page.evaluate(() => { backToInitial(); startNewVault(); });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('bens num ecrã de 320 px e letra a 130%: o cartão não encosta ao lado direito', async ({ page }) => {
  await start(page); await page.setViewportSize({ width: 320, height: 568 });
  for (const fs of ['', '130%']) {
    const r = await page.evaluate(fs => { document.documentElement.style.fontSize = fs; assets.length = 0; assets.push({ id: 'a', kind: 'dates', name: 'Aniversário da mãe', date: '2027-03-01' }); switchTab('dates'); renderAssets('dates'); const c = document.querySelector('#dates-content .asset-card').getBoundingClientRect(); return [c.left, innerWidth - c.right]; }, fs);
    expect(r[1], 'letra ' + (fs || 'normal')).toBeGreaterThanOrEqual(r[0] - 1);
  }
});

test('«Instalar como app» aparece logo com o ecrã de entrada e não empurra a joia mais tarde', async ({ page }) => {
  await phone(page); await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
  await openApp(page); await createVault(page); await page.evaluate(() => saveFile({ auto: true })); await page.reload();
  await page.waitForFunction(() => typeof lockOnPwStep === 'function' && lockOnPwStep()); await page.waitForTimeout(700);
  const y = () => page.evaluate(() => [document.querySelector('.sk-brand').getBoundingClientRect().top, document.getElementById('pwa-install-btn').style.display]);
  const a = await y(); await page.waitForTimeout(2600); const b = await y(); expect(b[1]).toBe(a[1]); expect(Math.abs(b[0] - a[0])).toBeLessThan(1);
});

test('Documentos: sem documentos não há filtros; com um, aparecem', async ({ page }) => {
  await start(page); await page.evaluate(() => switchTab('docs')); await expect(page.locator('#docs-filter-row')).toBeHidden(); await expect(page.locator('#docs-validity-row')).toBeHidden();
  await page.evaluate(() => { documents.push({ id: 'd1', title: 'Apólice', cat: 'outro', expiry: '2027-07-10' }); renderAll(); switchTab('docs'); }); await expect(page.locator('#docs-validity-row')).toBeVisible();
});

// Sem emojis: o que se vê é desenhado com os ícones de linha da app (00-icones). O que a pessoa escreveu fica como está.
for (const en of [false, true]) test('nenhum ecrã mostra emojis, e diz-se sempre «conta» (' + (en ? 'EN' : 'PT') + ')', async ({ page }) => {
  await start(page);
  const r = await page.evaluate(async en => {
    setLang(en ? 'en' : 'pt'); const now = Date.now(), W = t => new Promise(r => setTimeout(r, t)), D = n => { const d = new Date(); d.setDate(d.getDate() + n); return avIsoDay(d); };
    vaultFolders.push({ id: 'vf', name: 'Casa', icon: '💼' }); docFolders.push({ id: 'df', name: 'Seguros', icon: '🏠' }); customCats.push({ key: 'cx', name: 'Loja', icon: '🛒', color: '#4c8caf' });
    vault.push({ id: 'e1', name: 'Exemplo', user: 'ana', pw: '123456', url: 'https://exemplo.pt', cat: 'cx', icon: '🏦', tags: ['luz'], fav: true, notes: 'x', createdAt: now, pwUpdated: now - 5e10 }, { id: 'e2', name: 'Outra', user: 'ana', pw: '123456', cat: 'banco', tags: [] }, { id: 'e3', name: 'Velha', pw: 'x', cat: 'outro', tags: [], archived: true });
    documents.push({ id: 'd1', title: 'Passaporte', cat: 'pessoal', expiry: D(5), date: D(-9), desc: 'x' }); notes.push({ id: 'n1', title: 'Nota', body: 'x', updatedAt: now });
    bankCards.push({ id: 'c1', bank: 'Banco', number: '4111111111111111', holder: 'ANA', expiry: '12/30', type: 'debito', color: '#1a237e' }); storeCards.push({ id: 's1', name: 'Loja', number: '123', color: '#2e7d32' });
    subscriptions.push({ id: 'u1', name: 'Filmes', amount: '9.99', cycle: 'monthly', renewDay: '15' }); personalInfo.push({ id: 'p1', name: 'Ana', fields: [{ id: 'f', label: 'NIF', value: '1', sensitive: true }] });
    assets.push({ id: 'a1', kind: 'warranty', name: 'TV', buyDate: D(-9), years: '2' }, { id: 'a2', kind: 'license', name: 'App', key: 'K' }, { id: 'a3', kind: 'vehicle', name: 'Carro', inspection: D(9) }, { id: 'a4', kind: 'dates', name: 'Festa', date: D(3) });
    wifiNets.push({ id: 'w1', name: 'Casa', ssid: 'R', pw: 'x', sec: 'WPA' }); totp.push({ id: 't1', name: 'Exemplo', secret: 'JBSWY3DPEHPK3PXP' }); trash.push({ type: 'vault', data: { id: 'z', name: 'Z' }, deletedAt: now }); logActivity('edit', 'Exemplo', '✏️'); renderAll();
    const E = /(?![©®™✓✔✕✗✎✦])\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]{2}/u, out = [], palavra = en ? /\b(entry|entries)\b/i : /\bentradas?\b/i;
    const ver = n => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { const e = t.parentElement; if (!e || e.closest('script,style') || (!e.getClientRects().length && e.tagName !== 'OPTION')) continue; if (E.test(t.data)) out.push(n + ': ' + t.data.trim().slice(0, 50)); if (palavra.test(t.data) && !/campo de entrada|inbox/i.test(t.data)) out.push(n + ' palavra: ' + t.data.trim().slice(0, 60)); } };
    for (const t of ['dashboard', 'vault', 'totp', 'docs', 'notes', 'cards', 'store', 'info', 'warranty', 'license', 'vehicle', 'dates', 'archive', 'trash']) { switchTab(t); await W(30); ver(t); }
    const J = { nova: () => openModal(), editar: () => openModal('e1'), ver: () => openReadMode('e1'), folha: () => { switchTab('vault'); avnOpen('e1'); }, doc: () => openDocModal(), verdoc: () => openDocPreview('d1'), cartao: () => openCardModal(), codigo: () => openTotpModal(), garantia: () => openAssetModal('warranty'), abast: () => openFuelModal('a3'), subs: () => openSubsScreen(), cal: () => openCalendar(), cats: () => openCatManager(), pasta: () => openFolderModal(), mover: () => openMoveModal('d1'), gerador: () => openPwGen(), auditoria: () => openHealthCheck(), exportar: () => openSelectiveExport(), wifi: () => openWifiManager(), mais: () => skMoreOpen(), aurora: () => auroraOpen(), ...Object.fromEntries(['geral', 'aspeto', 'seguranca', 'dados', 'sobre'].map(t => ['def-' + t, () => { openSettings(); switchSettingsTab(t); }])) };
    for (const [n, f] of Object.entries(J)) { document.querySelectorAll('.modal-overlay.open,[id$="-overlay"].open').forEach(x => x.classList.remove('open')); try { f(); } catch (e) { out.push(n + ' ERRO ' + e.message); } await W(90); ver(n); }
    return [...new Set(out)];
  }, en);
  expect(r).toEqual([]);
});

test('o ícone escolhido para uma pasta fica guardado e desenha-se em linha', async ({ page }) => {
  await start(page); await page.evaluate(() => { switchTab('vault'); openFolderModal(null, 'vault'); });
  await page.locator('#folder-name').fill('Casa'); await page.locator('#folder-icons [data-arg="🏠"]').click(); await expect(page.locator('#folder-icons [data-arg="🏠"]')).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => saveFolder()); expect(await page.evaluate(() => vaultFolders[0].icon)).toBe('🏠');
  await expect(page.locator('#cards-grid .folder-icon svg.av-ic')).toBeVisible();
  // uma pasta antiga com um emoji que não temos mostra-o na mesma, e nunca como HTML
  expect(await page.evaluate(() => [avIco('🦄'), avIco('<img src=x>')])).toEqual(['🦄', '&lt;img src=x&gt;']);
});

test('calendário: a semana começa à segunda-feira', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-20T10:00:00') }); await openApp(page); await createVault(page); await page.evaluate(() => openCalendar());
  expect(await page.evaluate(() => [...document.querySelectorAll('#cal-weekdays span')].map(s => s.textContent).join(''))).toBe('STQQSSD');
  // 1 de janeiro de 2027 é uma sexta: quinta casa da primeira fila
  expect(await page.evaluate(() => [...document.querySelectorAll('#cal-grid .cal-day')].findIndex(c => c.textContent.trim() === '1'))).toBe(4);
});

test('documentos no tamanho do iPhone: ao descer, o «⋯» do último cartão fica livre do «+» e abre', async ({ page }) => {
  await openApp(page); await createVault(page); await page.setViewportSize({ width: 390, height: 664 });
  await page.evaluate(() => { document.body.classList.add('av-app-on'); documents.push({ id: 'd1', title: 'Contrato', cat: 'outro', file: { name: 'c.pdf', type: 'application/pdf', size: 10, data: 'data:application/pdf;base64,JVBERi0=' } }); documents.push(...[2, 3].map(i => ({ id: 'd' + i, title: 'Outro ' + i, cat: 'pessoal' }))); renderAll(); switchTab('docs'); });
  await page.waitForTimeout(500); await expect(page.locator('body')).not.toHaveClass(/av-short/);
  await page.evaluate(() => setDocFilter('outro'));   // filtrar encurta a página sem mudar de separador
  await expect(page.locator('.cbx-more')).toBeAttached(); await expect(page.locator('body')).toHaveClass(/av-short/);
  await page.evaluate(() => window.scrollTo(0, 9999)); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { document.body.classList.remove('av-fab-off'); const a = document.querySelector('.cbx-more').getBoundingClientRect(), b = document.getElementById('av-fab-add').getBoundingClientRect(); return b.top - a.bottom; });
  expect(r).toBeGreaterThanOrEqual(0);
});
