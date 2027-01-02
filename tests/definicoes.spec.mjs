import { test, expect, openApp, createVault } from './fixtures.mjs';

// Definições: a roda dentada abre uma lista; cada linha abre só o seu assunto
test.describe('Definições organizadas', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); });

  const secs = page => page.evaluate(() => [...document.querySelectorAll('#settings-overlay [data-sec]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.sec));
  const PAGS = { entrar: ['entrar', 'bloqueio'], fugas: ['fugas'], copias: ['drive', 'copias', 'gravar'], avisos: ['avisos'], ficheiros: ['csv'], heranca: ['heranca'], aspeto: ['aspeto', 'idioma'], nome: ['nome'], aurora: ['sugestoes', 'ia'], sobre: ['ajuda', 'legal'] };

  test('a roda dentada abre logo a lista, sem menu pelo meio; não há assuntos à vista nem outra roda', async ({ page }) => {
    await page.locator('[data-act="openSettings"]:visible').first().click();
    await expect(page.locator('#settings-overlay')).toHaveClass(/open/); await expect(page.locator('#s-list .hm-r').first()).toBeVisible();
    await expect(page.locator('#tb-more-menu')).toHaveCount(0); await expect(page.locator('#s-back')).toBeHidden(); expect(await secs(page)).toEqual([]);
  });

  test('cada linha abre só o seu assunto, pela ordem certa, e a seta volta à lista', async ({ page }) => {
    await page.evaluate(() => openSettings());
    for (const [k, v] of Object.entries(PAGS)) {
      const linha = page.locator(`#s-list [data-arg="${k}"]`), nome = (await linha.locator('b').textContent()).trim(); await linha.click();
      await expect(page.locator('#settings-title')).toHaveText(nome); await expect(page.locator('#s-list')).toBeHidden();
      const vistas = await secs(page); expect(vistas.every(x => v.includes(x)), k + ': ' + vistas).toBe(true); expect(vistas).toContain(v[0]);
      const topo = await page.evaluate(() => [...document.querySelectorAll('#settings-overlay [data-sec].on')].filter(e => e.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0].dataset.sec); expect(topo).toBe(v[0]);
      await page.locator('#s-back').click(); await expect(page.locator('#s-list')).toBeVisible();
    }
  });

  test('todas as secções têm uma linha que as abre: nada ficou perdido', async ({ page }) => {
    const r = await page.evaluate(() => { const L = Object.values(SET_PG).flatMap(p => p.s || []), S = [...document.querySelectorAll('#settings-overlay [data-sec]')].map(e => e.dataset.sec); return { semLinha: S.filter(x => !L.includes(x)), semSecao: L.filter(x => !S.includes(x)), lista: Object.keys(SET_PG).filter(k => !SET_GRP.some(g => g[1].includes(k))) }; });
    expect(r).toEqual({ semLinha: [], semSecao: [], lista: [] });
  });

  test('o «voltar» do telemóvel: primeiro a lista, depois fecha; aberta por um aviso, fecha logo', async ({ page }) => {
    const ov = page.locator('#settings-overlay');
    await page.evaluate(() => { openSettings(); setOpen('aspeto'); }); await page.evaluate(() => avBackHandle()); await expect(page.locator('#s-list')).toBeVisible(); await expect(ov).toHaveClass(/open/);
    await page.evaluate(() => avBackHandle()); await expect(ov).not.toHaveClass(/open/);
    await page.evaluate(() => { openSettings(); switchSettingsTab('copias'); }); await page.evaluate(() => avBackHandle()); await expect(ov).not.toHaveClass(/open/);
  });

  test('a lista diz como está cada coisa e muda logo com ela', async ({ page }) => {
    await page.evaluate(() => { localStorage.setItem('av_bg_lock', '60'); openSettings(); });
    await expect(page.locator('#s-d-entrar')).toHaveText('Só a palavra-passe · bloqueia ao fim de 1 min');
    await page.evaluate(() => { setOpen('aspeto'); setLang('en'); }); await expect(page.locator('#settings-title')).toHaveText('Appearance and language');
    await page.locator('#s-back').click(); await expect(page.locator('#s-d-entrar')).toHaveText('Password only · locks after 1 min');
  });

  test('PIN: ligar define um, desligar pergunta e apaga-o; as linhas dele só aparecem ligado', async ({ page }) => {
    await page.evaluate(() => { window.__avAskManual = true; openSettings(); switchSettingsTab('entrar'); }); const sw = page.locator('#pin-cfg-btn');
    await expect(sw).toHaveAttribute('aria-checked', 'false'); await expect(page.locator('#pin-new-btn')).toBeHidden(); await expect(page.locator('#pin-dur-row')).toBeHidden();
    await sw.click(); await expect(page.locator('#pinsetup-overlay')).toHaveClass(/open/); await page.evaluate(async () => { closePinSetup(); await savePinUnlock('482915'); await renderQuickSettings(); });
    await expect(sw).toHaveAttribute('aria-checked', 'true'); await expect(page.locator('#s-pin-st')).toContainText('Expira daqui a'); await expect(page.locator('#pin-new-btn')).toBeVisible();
    await sw.click(); await page.locator('#av-ask-no').click(); expect(await page.evaluate(async () => !!await getPinRec())).toBe(true);
    await sw.click(); await page.locator('#av-ask-ok').click(); await expect(sw).toHaveAttribute('aria-checked', 'false'); expect(await page.evaluate(async () => !!await getPinRec())).toBe(false);
  });

  test('validade do PIN: escolhe-se na própria página, sem a lista do Android; valer mais tempo pede para confirmares quem és', async ({ page }) => {
    await page.evaluate(async () => { await savePinUnlock('482915'); openSettings(); switchSettingsTab('entrar'); await renderQuickSettings(); });
    await expect(page.locator('#settings-overlay select')).toHaveCount(0); await expect(page.locator('#pd-30')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#pd-7').click(); await expect(page.locator('#pd-7')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#s-pin-st')).toContainText(/6 dias|7 dias/);
    const r = await page.evaluate(async () => { avAuthMaster = async () => false; await setPinDuration('never'); return localStorage.getItem('cv_pin_days'); });
    expect(r).toBe('7'); await expect(page.locator('#pd-7')).toHaveAttribute('aria-pressed', 'true');
  });

  test('os textos que mandam às Definições dizem nomes que lá estão, e nenhum fala do menu antigo', async ({ page }) => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const nomes = await page.evaluate(() => Object.values(SET_PG).flatMap(p => p.t)), R = 'android/app/src/main/';
    const fontes = [...readdirSync('src').map(f => 'src/' + f), R + 'res/values/strings.xml', R + 'res/values-en/strings.xml'], maus = [];
    for (const f of fontes) readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      if (/menu (⋯|···)|⋯ menu/.test(l)) maus.push(f + ':' + (i + 1) + ' menu antigo');
      for (const m of l.matchAll(/(.{0,12})(?:Definições|Settings) → ([^<«»"'`]{0,60})/g)) if (!/Chrome: $/.test(m[1]) && !nomes.some(n => m[2].toLowerCase().startsWith(n.toLowerCase()))) maus.push(f + ':' + (i + 1) + ' ' + m[2]);
    });
    expect(maus).toEqual([]);
  });

  test('os interruptores ficam à direita e alinhados; as explicações compridas estão em «Como funciona»', async ({ page }) => {
    await page.setViewportSize({ width: 384, height: 780 }); await page.evaluate(() => openSettings());
    for (const k of ['entrar', 'copias', 'fugas', 'avisos', 'aurora']) {
      const r = await page.evaluate(k => { switchSettingsTab(k); return [...document.querySelectorAll('#settings-overlay :is(.s-sw,.av-seg.sw)')].filter(e => e.getClientRects().length).map(e => Math.round(e.closest('.hm-l').getBoundingClientRect().right - e.getBoundingClientRect().right)); }, k);
      if (k !== 'copias') expect(r.length, k).toBeGreaterThan(0); expect(new Set(r).size, k).toBeLessThanOrEqual(1); for (const x of r) expect(x, k).toBeLessThan(24);
    }
    await page.evaluate(() => switchSettingsTab('entrar')); await expect(page.locator('#quick-note')).toBeHidden(); await page.locator('#s-quick-more').click(); await expect(page.locator('#quick-note')).toContainText('encriptado');
  });

  test('ícone da app: sempre o oficial (a personalização antiga é ignorada)', async ({ page }) => {
    await expect(page.locator('#pwa-emoji')).toHaveCount(0);
    const r = await page.evaluate(() => { localStorage.setItem('cv_pwa', JSON.stringify({ name: 'X', emoji: '🔒' })); const p = getPwaPrefs(); return { p, left: localStorage.getItem('cv_pwa') }; });
    expect(r).toEqual({ p: { name: 'Aurora Vault', emoji: '' }, left: null });
  });

  test('gravação automática: interruptor Ligada/Desligada', async ({ page }) => {
    await page.evaluate(() => { openSettings(); switchSettingsTab('copias'); });
    const on = () => page.evaluate(() => autoSaveOn());
    const start = await on();
    await page.locator(start ? '#s-autosave-off' : '#s-autosave-on').click();
    expect(await on()).toBe(!start);
    await expect(page.locator(start ? '#s-autosave-off' : '#s-autosave-on')).toHaveClass(/on/);
  });

  test('Google Drive: só os botões que fazem sentido', async ({ page }) => {
    const vis = () => page.evaluate(() => { renderDriveSettings(); return ['drive-upload-btn', 'drive-link-btn', 'drive-toggle-btn', 'drive-hist-btn', 'drive-forget-btn']
      .filter(id => document.getElementById(id).style.display !== 'none'); });
    await page.evaluate(() => openSettings());
    expect(await vis()).toEqual(['drive-link-btn']);
    await page.evaluate(() => dCfg('cid', 'meu.apps.googleusercontent.com'));
    expect(await vis()).toEqual(['drive-upload-btn', 'drive-link-btn', 'drive-forget-btn']);
    await page.evaluate(() => dCfg('fid', 'abc'));
    expect(await vis()).toEqual(['drive-toggle-btn', 'drive-hist-btn', 'drive-forget-btn']);
  });
});

test.describe('Categorias no Cofre', () => {
  test.beforeEach(async ({ page }) => { await openApp(page); await createVault(page); await page.evaluate(() => switchTab('vault')); });

  test('criar uma categoria a partir do Cofre, com ícone escolhido num toque', async ({ page }) => {
    await page.locator('.cat-item.cat-manage').first().click();
    await expect(page.locator('#cats-overlay')).toHaveClass(/open/);
    await page.locator('#catmgr-icons .catmgr-ic[data-arg="🎮"]').click();
    await expect(page.locator('#catmgr-icons .catmgr-ic[data-arg="🎮"]')).toHaveAttribute('aria-checked', 'true');
    await page.fill('#catmgr-name', 'Jogos');
    await page.locator('#catmgr-add-btn').click();
    expect(await page.evaluate(() => customCats.map(c => c.icon + c.name))).toEqual(['🎮Jogos']);
    await expect(page.locator('.cat-item', { hasText: 'Jogos' }).first().locator('svg.av-ic')).toHaveCount(1);
    await expect(page.locator('#catmgr-icons .catmgr-ic[data-arg="📁"]')).toHaveAttribute('aria-checked', 'true');
  });

  test('as categorias já não estão nas definições', async ({ page }) => {
    expect(await page.evaluate(() => !!document.getElementById('catmgr-list').closest('#settings-overlay'))).toBe(false);
  });
});

for (const [nome, width, height] of [['telemóvel', 384, 780], ['computador', 1280, 900]])
  test(`Definições (${nome}): a janela tem a mesma altura na lista e em todos os assuntos, e o título fica à vista ao descer`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await openApp(page); await createVault(page);
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
    await page.evaluate(() => openSettings());
    const vistas = new Set();
    for (const k of ['', 'entrar', 'copias', 'aspeto', 'nome', 'sobre']) vistas.add(await page.evaluate(k => {
      switchSettingsTab(k); const m = document.querySelector('#settings-overlay .modal'), a = m.getBoundingClientRect(); m.scrollTop = 9999;
      const t = document.getElementById('settings-title').getBoundingClientRect();
      return JSON.stringify({ topo: Math.round(a.top), altura: Math.round(a.height), titulo: t.top >= a.top && t.bottom < a.top + 110 });
    }, k));
    expect([...vistas]).toHaveLength(1); expect(JSON.parse([...vistas][0]).titulo).toBe(true);
  });

test('tocar num botão não pinta um quadrado azul por cima', async ({ page }) => {
  await openApp(page); await createVault(page);
  const cores = await page.evaluate(() => [...new Set([...document.querySelectorAll('button,a,[data-act],label,input,select,summary')].map(e => getComputedStyle(e).webkitTapHighlightColor).filter(Boolean))]);
  expect(cores).toEqual(['rgba(0, 0, 0, 0)']);
  // nem fica texto selecionado nos botões e linhas em que se toca; nas janelas e nos campos continua a dar para selecionar
  const sel = await page.evaluate(() => { const u = q => [...new Set([...document.querySelectorAll(q)].map(e => getComputedStyle(e).userSelect))]; return [u('button,[data-act]:not([data-self],input,textarea)'), u('.modal'), u('input,textarea')]; });
  expect(sel[0]).toEqual(['none']); expect(sel[1]).not.toContain('none'); expect(sel[2]).not.toContain('none');
});

test('no telemóvel nenhum botão fica com o destaque de «rato por cima» depois de tocado', async ({ page }) => {
  await openApp(page);
  const soltas = await page.evaluate(() => {
    const L = []; const ver = (rs, ok) => { for (const r of rs) { const k = ok || (r.conditionText || '').includes('hover: hover') || (r.conditionText || '').includes('hover:hover'); if (r.selectorText && r.selectorText.includes(':hover') && !r.selectorText.includes('scrollbar') && !k) L.push(r.selectorText.slice(0, 80)); if (r.cssRules) ver(r.cssRules, k); } };
    for (const f of document.styleSheets) ver(f.cssRules, false); return L;
  });
  expect(soltas).toEqual([]);
});
