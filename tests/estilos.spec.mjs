import { test, expect, openApp, createVault } from './fixtures.mjs';

// Estilos: Ónix & Ouro (por omissão) e Nórdico, com a Joia — ecrã de entrada, selo, barra de baixo, movimento
const skin = (page, s, extra = {}) => page.addInitScript(([s, extra]) => {
  localStorage.setItem('av_skin', s);
  for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
}, [s, extra]);
const isMobile = testInfo => testInfo.project.name !== 'desktop';

test.describe('Estilos', () => {
  test('por omissão: Ónix & Ouro com a Joia, com as fontes dele', async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(async () => {
      await document.fonts.ready;
      return { skin: document.documentElement.dataset.skin, joia: !!document.querySelector('#sk-art .sk-gem'), bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
        fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')))], moved: localStorage.getItem('av_skin_moved') };
    });
    expect(r).toMatchObject({ skin: 'onix', joia: true, bg: '#0b0b0c', moved: null });   // instalação nova: sem aviso de mudança
    expect(r.fonts).toEqual(expect.arrayContaining(['Inter', 'Bodoni Moda']));
    expect(await page.locator('#lock-screen').innerText()).not.toMatch(/passwords/i);
  });

  test('Definições → Aspeto: só Ónix & Ouro e Nórdico; muda, fica guardado e não há resto dos antigos', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); });
    expect(await page.locator('#sk-settings [data-act="skSkinTap"]').evaluateAll(b => b.map(x => x.dataset.arg))).toEqual(['onix', 'nordico']);
    await expect(page.locator('#sk-settings [data-act="skSkinTap"][data-arg="onix"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-sec="aspeto"]')).not.toContainText(/Safira|Clássico|Lanterna|Constelação|Voz da Aurora|Surpreende|Fundo Animado|Cores personalizadas|Ecrã de entrada/i);
    await page.locator('#sk-settings [data-act="skSkinTap"][data-arg="nordico"]').click();
    // só estilo e modo, sem imagens nem descrições; o movimento deixou de ser uma opção
    await expect(page.locator('#sk-settings button')).toHaveText(['Ónix & Ouro', 'Nórdico', 'Escuro', 'Claro']);
    await expect.poll(() => page.evaluate(() => [avSkin(), document.documentElement.classList.contains('fx-wipe')])).toEqual(['nordico', false]);   // o estilo novo alastra a partir do botão
    expect((await page.locator('#sk-settings .sk-opt').first().boundingBox()).height).toBeLessThan(52);
    const r = await page.evaluate(() => ({ skin: localStorage.getItem('av_skin'), motion: document.documentElement.dataset.motion, attr: document.documentElement.dataset.skin, bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() }));
    expect(r).toEqual({ skin: 'nordico', motion: 'completo', attr: 'nordico', bg: '#0e1a17' });
  });

  for (const [antes, extra] of [['classico', {}], ['safira', {}], [null, { av_skin_intro: '2' }]]) test('quem tinha ' + (antes || 'o estilo de origem') + ' passa para o Ónix & Ouro com a Joia, com um aviso só uma vez', async ({ page }) => {
    await page.addInitScript(([s, extra]) => { if (localStorage.getItem('t_ini')) return; const p = { t_ini: '1', av_entry: 'constelacao', cv_bg: 'matrix', cv_theme_colors: '{"dark":{"bg":"#ff0000","accent":"#00ff00","text":"#0000ff"},"light":{}}', cv_theme_mode: 'light', ...extra }; if (s) p.av_skin = s; for (const k in p) localStorage.setItem(k, p[k]); }, [antes, extra]);
    await openApp(page);
    const r = await page.evaluate(() => ({ s: document.documentElement.dataset.skin, t: document.documentElement.dataset.theme, g: localStorage.getItem('av_skin'), joia: !!document.querySelector('#sk-art .sk-gem'), bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(), resto: ['av_entry', 'cv_bg', 'cv_theme_colors'].map(k => localStorage.getItem(k)) }));
    expect(r).toEqual({ s: 'onix', t: 'light', g: 'onix', joia: true, bg: '#f5f1e9', resto: [null, null, null] });   // o modo claro escolhido mantém-se
    await createVault(page);
    await expect(page.locator('#toast.show')).toContainText('Ónix & Ouro e Nórdico', { timeout: 6000 });
    expect(await page.evaluate(() => localStorage.getItem('av_skin_moved'))).toBe('0');
    await page.reload(); await page.waitForFunction(() => typeof skIntro === 'function');
    expect(await page.evaluate(() => [localStorage.getItem('av_skin_moved'), document.documentElement.dataset.skin])).toEqual(['0', 'onix']);
  });

  test('quem já tinha o Nórdico fica com ele, sem aviso', async ({ page }) => {
    await skin(page, 'nordico', { av_skin_intro: '2', av_entry: 'aurora' });
    await openApp(page);
    expect(await page.evaluate(() => [document.documentElement.dataset.skin, !!document.querySelector('#sk-art .sk-gem'), localStorage.getItem('av_skin_moved')])).toEqual(['nordico', true, null]);
  });

  test('a Aurora muda o estilo e o modo, e já não oferece os temas antigos', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(async () => {
      auroraOpen(); const d = document.documentElement.dataset, o = [], z = () => new Promise(r => setTimeout(r, 400));
      aurCore('aplica o tema nórdico'); await z(); o.push(d.skin); aurCore('modo claro'); await z(); o.push(d.theme); aurCore('modo escuro'); await z(); o.push(d.theme); aurCore('temas'); await z();
      return [o, document.getElementById('aurora-msgs').textContent];
    });
    expect(r[0]).toEqual(['nordico', 'light', 'dark']);
    expect(r[1]).not.toMatch(/Oceano|Floresta|Rubi|OLED|Personalizar cores/);
  });

  test('abertura curta: o cofre aparece em menos de 1 s (e logo, com movimento desligado)', async ({ page }) => {
    await openApp(page);
    const unlockMs = () => page.evaluate(async () => {
      const du = doUnlock; let t0 = 0, opening = null;
      doUnlock = function () { t0 = performance.now(); const r = du.apply(this, arguments); opening = document.getElementById('lock-screen').classList.contains('sk-opening'); return r; };
      try {
        if (masterKey) lockApp();
        startNewVault(); document.getElementById('new-pw1').value = 'test-pass-1234'; document.getElementById('new-pw2').value = 'test-pass-1234';
        await submitNewVault();
        await new Promise(r => { const iv = setInterval(() => { if (getComputedStyle(document.getElementById('app')).display !== 'none') { clearInterval(iv); r(); } }, 5); });
        return { ms: performance.now() - t0, opening };
      } finally { doUnlock = du; }
    });
    const soft = await unlockMs();
    expect(soft.opening).toBe(true);
    expect(soft.ms).toBeLessThan(900);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const off = await unlockMs();
    expect(off.opening).toBe(false);
    expect(off.ms).toBeLessThan(400);
  });

  test('movimento desligado: nada a animar no ecrã de entrada', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skin(page, 'onix');
    await openApp(page);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
  });

  test('navegação: menu lateral no computador, barra de baixo com a Aurora no telemóvel', async ({ page }, testInfo) => {
    await openApp(page);
    await createVault(page);
    if (!isMobile(testInfo)) {
      const box = await page.locator('#app > .tabs').boundingBox();
      expect(box.x).toBe(0);
      expect(box.height).toBeGreaterThan(500);
      await expect(page.locator('#sk-bnav')).toBeHidden();
      await page.locator('#grp-btn-cofre').click();
      await expect(page.locator('#tab-vault')).toHaveClass(/active/);
      await page.locator('.topbar-logo').click();
      await expect(page.locator('#tab-dashboard')).toHaveClass(/active/);
      return;
    }
    await expect(page.locator('#app > .tabs')).toBeHidden();
    await expect(page.locator('#sk-bnav')).toBeVisible();
    await expect(page.locator('#aurora-fab')).toBeHidden();
    await page.locator('#sk-bnav [data-k="cofre"]').click();
    await expect(page.locator('#tab-vault')).toHaveClass(/active/);
    await expect(page.locator('#sk-bnav [data-k="cofre"]')).toHaveAttribute('aria-current', 'page');
    await page.locator('#sk-bnav [data-k="totp"]').click();
    await expect(page.locator('#tab-totp')).toHaveClass(/active/);
    await page.locator('#sk-bnav [data-k="more"]').click();
    await expect(page.locator('#sk-more-overlay')).toHaveClass(/open/);
    await page.locator('#sk-more-overlay [data-arg2="cards"]').click();
    await expect(page.locator('#sk-more-overlay')).not.toHaveClass(/open/);
    await expect(page.locator('#tab-cards')).toHaveClass(/active/);
    await expect(page.locator('#sk-bnav [data-k="more"]')).toHaveAttribute('aria-current', 'page');
    await page.locator('#sk-bnav .sk-bn-aur').click();
    await expect(page.locator('#aurora-panel')).toHaveClass(/open/);
  });

  test('o kit da pen leva o estilo novo e as fontes dentro do ficheiro', async ({ page }) => {
    await openApp(page);
    const html = await page.evaluate(() => avPenHtml());
    expect(html).not.toMatch(/<link rel="stylesheet" href="skin\.css/);
    expect(html).toContain('html.sk-new');
    expect(html).not.toContain('url(vendor/fonts/');
    expect(html).toContain("font-family:'Bodoni Moda'");
    expect(html).toContain("font-family:'Fraunces'");
    expect(html).not.toMatch(/Marcellus|Playfair|aurora-[lp]\.webp/);
  });
});

// v12 — a Joia: uma pedra lapidada só deste cofre, que apanha a luz
test.describe('Joia', () => {
  const SIG = '2b91c4e07a5d3f1866aa09bc4de1f273';
  const fills = page => page.evaluate(() => [...document.querySelectorAll('#sk-art .sk-gem-l polygon[data-a]')].map(p => p.getAttribute('fill')).join('|'));
  const cut = page => page.evaluate(() => [...document.querySelectorAll('#sk-art .sk-gem-l polygon[data-a]')].map(p => p.getAttribute('points')).join('|'));

  test('Joia: as faces têm cor, acendem-se ao escrever e a luz segue o rato', async ({ page }) => {
    await openApp(page);
    const a = await fills(page);
    expect(a.split('|')).toHaveLength(64);
    expect(a).toMatch(/^rgb\(\d+,\d+,\d+\)(\|rgb\(\d+,\d+,\d+\))+$/);
    expect(new Set(a.split('|')).size).toBeGreaterThan(20);
    await page.locator('[data-act="lockStartNew"]').click();
    await page.locator('#new-pw1').fill('abcd');
    const b = await fills(page);
    expect(b).not.toBe(a);
    await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { clientX: innerWidth - 10, clientY: innerHeight - 10, bubbles: true })));
    await expect.poll(() => fills(page)).not.toBe(b);
    // arrastar o dedo na joia move a luz (o browser não usa esse arrastar para deslizar o ecrã)
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#sk-seal')).touchAction)).toBe('none');
    const c = await fills(page);
    await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { clientX: 12, clientY: 12, bubbles: true })));
    await expect.poll(() => fills(page)).not.toBe(c);
    // só o número de caracteres conta — o conteúdo nunca chega à joia
    await page.locator('#new-pw1').fill('wxyz');
    await page.evaluate(() => { SKG.lx = -.35; SKG.ly = -.45; skGemPaint(); });
    const w = await fills(page);
    await page.locator('#new-pw1').fill('abcd');
    await page.evaluate(() => { SKG.lx = -.35; SKG.ly = -.45; skGemPaint(); });
    expect(await fills(page)).toBe(w);
  });

  test('Joia: o corte vem da assinatura do cofre — cofres diferentes, joias diferentes', async ({ page }) => {
    await skin(page, 'onix', { av_sig: SIG });
    await openApp(page);
    await expect(page.locator('#sk-art .sk-serial')).toHaveCount(0);
    await expect(page.locator('#sk-hint')).toContainText(/não reconheceres a joia|recognise the jewel/);
    const a = await cut(page);
    await page.evaluate(() => { localStorage.setItem('av_sig', 'f0e1d2c3b4a5968778695a4b3c2d1e0f'); skArtBuild(); });
    const b = await cut(page);
    expect(b).not.toBe(a);
    await page.evaluate(sig => { localStorage.setItem('av_sig', sig); skArtBuild(); }, SIG);
    expect(await cut(page)).toBe(a);
  });

  test('Joia: com o cofre aberto fica tudo desligado (sem sensor, sem redesenhar)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await expect.poll(() => page.evaluate(() => SKG.tilt || SKG.open || !!SKG.amb)).toBe(false);
    const n = await page.evaluate(async () => {
      let c = 0; const o = skGemPaint; skGemPaint = function () { c++; return o.apply(this, arguments); };
      for (let i = 0; i < 5; i++) { document.dispatchEvent(new PointerEvent('pointermove', { clientX: 20 * i, clientY: 30, bubbles: true })); await new Promise(r => requestAnimationFrame(r)); }
      skGemPaint = o; return c;
    });
    expect(n).toBe(0);
    await page.evaluate(() => lockApp());
    // ao trancar a joia volta, já com a lapidação deste cofre (6 a 12 lados → 48 a 96 faces)
    expect(await page.evaluate(() => { const g = document.querySelector('#sk-art .sk-gem'); return [48, 64, 80, 96].includes(g.querySelectorAll('.sk-gem-l polygon[data-a]').length) && +g.dataset.n === g.querySelectorAll('.sk-gem-l polygon[data-a]').length; })).toBe(true);
  });

  test('Joia com «Movimento: desligado»: fica parada e sem animações', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skin(page, 'onix');
    await openApp(page);
    const a = await fills(page);
    await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5, bubbles: true })));
    await page.waitForTimeout(200);
    expect(await fills(page)).toBe(a);
    expect(await page.evaluate(() => ({ run: document.getAnimations().filter(x => x.playState === 'running').length, tilt: SKG.tilt, amb: SKG.amb }))).toEqual({ run: 0, tilt: false, amb: 0 });
  });

  for (const estilo of ['onix', 'nordico']) test('telemóvel baixo (' + estilo + '): o ecrã de entrada do cofre memorizado cabe todo, sem deslizar', async ({ page }) => {
    await skin(page, estilo);
    await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
    await page.setViewportSize({ width: 390, height: 664 });
    await openApp(page);
    await createVault(page);
    await page.evaluate(async () => { await saveFile({ auto: true }); });
    await page.reload();
    await page.waitForFunction(() => typeof lockOnPwStep === 'function' && lockOnPwStep());
    // no Chromium aparece «Instalar como app» ao fim de uns segundos: também tem de caber
    await page.locator('#pwa-install-btn').waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
    // só muda o tamanho do ecrã (sem voltar a carregar a página: o WebKit dos testes rebentava a navegar depois disso)
    for (const [w, h] of [[390, 664], [360, 640], [320, 568]]) {
      await page.setViewportSize({ width: w, height: h });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), { message: `${w}×${h}` }).toBeLessThanOrEqual(0);
    }
    // com a letra de reserva do sistema (mais larga, o que aconteceu no CI) tem de haver folga para uma linha a mais
    await page.addStyleTag({ content: '#lock-screen *{font-family:"DejaVu Serif",serif!important}' });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), { message: 'letra de reserva' }).toBeLessThanOrEqual(0);
  });

  test('modo claro e escuro, e o estilo fica em todos os ecrãs sem transbordar', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    for (const mode of ['light', 'dark']) {
      await page.evaluate(m => setSkinMode(m), mode);
      const r = await page.evaluate(() => ({
        bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
        font: getComputedStyle(document.body).fontFamily, over: document.documentElement.scrollWidth - innerWidth,
      }));
      expect(r.bg).toBe(mode === 'light' ? '#f5f1e9' : '#0b0b0c');
      expect(r.font).toContain('Inter');
      expect(r.over).toBeLessThanOrEqual(0);
    }
  });
});

// Selo: com a impressão digital configurada, tocar no selo (ou no botão) pede-a logo e entra
test('tocar no selo pede a impressão digital e entra', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'autenticador virtual só existe no Chromium');
  await page.addInitScript(() => { delete window.showOpenFilePicker; });
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true },
  });
  await openApp(page);
  await createVault(page, 'biopass1-cofre');
  await page.evaluate(async () => { await saveFile({ auto: true }); const r = await saveBioUnlock(); if (!r.ok) throw new Error('bio'); });
  await page.reload();
  await page.waitForFunction(() => typeof lockSwipeNeed !== 'undefined' && lockOnPwStep() && unlockMode === 'bio');
  await expect(page.locator('#sk-seal')).toHaveAttribute('aria-label', /impressão digital|fingerprint/);
  await expect(page.locator('#lk-swipe-txt')).toContainText(/^Entrar com a (impressão digital|biometria)$/);
  await page.locator('#sk-seal').click();
  await page.waitForFunction(() => !!masterKey);
  await expect(page.locator('#app')).toBeVisible();
});

// v11.1 — fluidez: estas garantias impedem que o gasto escondido volte
test.describe('Fluidez', () => {
  test('parado: o anel da Aurora flui; com menos animações pedidas ao aparelho, fica quieto', async ({ page }, testInfo) => {
    await openApp(page);
    await createVault(page);
    // no telemóvel o Início não tem o botão da Aurora: o anel que se vê é o da janela dela
    if (testInfo.project.name !== 'desktop') { await page.evaluate(() => auroraOpen()); await expect(page.locator('#aurora-panel .aur-ring')).toBeVisible(); }
    const ring = () => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.classList && a.effect.target.classList.contains('aur-ring')).length);
    await expect.poll(ring).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(ring).toBe(0);
  });

  test('mudanças de texto não fazem rever a página inteira (só quando entram cartões)', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const n = await page.evaluate(async () => {
      let c = 0; const o = avxScan; avxScan = function () { c++; return o.apply(this, arguments); };
      const el = document.getElementById('aur-launch-ph') || document.body;
      for (let i = 0; i < 20; i++) { el.textContent = 'x' + i; await new Promise(r => requestAnimationFrame(r)); }
      avxScan = o; return c;
    });
    expect(n).toBe(0);
  });

  // v12
  test('só a aba aberta é desenhada; as outras desenham-se ao entrar e esvaziam-se ao trancar', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      for (let i = 0; i < 6; i++) vault.push({ id: 'z' + i, name: 'Conta secreta ' + i, user: 'u' + i, pw: 'Pw!' + i + 'aB9', cat: 'email', created: Date.now() });
      notes.push({ id: 'n1', title: 'Nota secreta', body: 'x', updated: Date.now() });
      renderAll();
    });
    expect(await page.evaluate(() => [document.querySelectorAll('#tab-vault .entry-card').length, document.getElementById('tab-notes').textContent.includes('Nota secreta')])).toEqual([0, false]);
    await page.evaluate(() => switchTab('vault'));
    await expect(page.locator('#tab-vault .entry-card')).toHaveCount(6);
    await page.evaluate(() => switchTab('notes'));
    await expect(page.locator('#tab-notes')).toContainText('Nota secreta');
    await page.evaluate(() => lockApp());
    expect(await page.evaluate(() => /secreta/.test(document.getElementById('app').textContent))).toBe(false);
  });

  test('parado em qualquer aba: só a Aurora e a luz da joia do Início se mexem; nada mais corre sem fim', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => {
      vault.push({ id: 'q1', name: 'Fraca', user: 'u', pw: '123456', cat: 'email', created: Date.now() });
      totp.push({ id: 't1', name: 'Google', issuer: 'Google', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algo: 'SHA1' });
      renderAll();
    });
    for (const tab of ['dashboard', 'vault', 'totp', 'notes', 'cards', 'docs', 'archive']) {
      await page.evaluate(t => switchTab(t), tab);
      await page.waitForTimeout(250);
      const endless = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity && !a.effect.target.closest('#hm-j, .aur-launch, #aurora-fab, #aurora-panel, .sk-bn-aur, [data-k="aurora"]')).map(a => a.animationName || '?'));
      expect(endless, 'animações sem fim na aba ' + tab).toEqual([]);
    }
  });

  test('cofre grande: com o Cofre fechado só se desenha o 1.º lote; o resto quando é aberto', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { for (let i = 0; i < 150; i++) vault.push({ id: 'f' + i, name: 'Conta ' + i, user: 'u' + i, pw: 'Pw!' + i + 'aB9', cat: 'email', created: Date.now() }); renderAll(); switchTab('dashboard'); });
    await page.waitForTimeout(600);
    const before = await page.evaluate(() => document.querySelectorAll('#tab-vault .entry-card').length);
    expect(before).toBeLessThan(150);
    await page.evaluate(() => switchTab('vault'));
    await expect.poll(() => page.evaluate(() => document.querySelectorAll('#tab-vault .entry-card').length)).toBe(150);
  });
});
