import { test, expect, openApp } from './fixtures.mjs';

// Ecrã de entrada usado como uma pessoa usa: cliques e teclado (sem chamar funções por dentro)
test.describe('Ecrã de entrada', () => {
  test('não tem código dentro do HTML (onclick, oninput…)', async ({ page }) => {
    await openApp(page);
    await page.evaluate(() => refreshQuickUnlock());
    const inline = await page.evaluate(() => [...document.querySelectorAll('#lock-screen *')]
      .flatMap(el => [...el.attributes].filter(a => /^on/i.test(a.name)).map(a => (el.id || el.tagName) + ' ' + a.name)));
    expect(inline).toEqual([]);
  });

  test('primeira vez: só «Carregar» e «Criar»; a palavra-passe pede-se no passo seguinte', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#login-state-initial input:visible')).toHaveCount(0);
    await expect(page.locator('#l-back-mine')).toBeHidden();              // ainda não há cofre a que voltar
    await expect(page.locator('#l-demo-btn')).toBeVisible();
    await page.locator('[data-act="lockStartNew"]').click();
    await expect(page.locator('#new-pw1')).toBeFocused();
    await page.locator('#new-pw1').fill('Cofre-Novo-2031');
    await page.locator('#new-pw2').fill('Cofre-Novo-2031');
    await expect(page.locator('#new-pw-match')).toContainText('✓');
    await page.locator('#new-pw2').press('Enter');
    await page.waitForFunction(() => !!masterKey);
    await expect(page.locator('#app')).toBeVisible();
  });

  test('«Carregar cofre»: escolhe-se o ficheiro, pede a palavra-passe e rejeita a errada', async ({ page }) => {
    await openApp(page);
    const file = await page.evaluate(async () => {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey('certa-123', salt, KDF_ITER);
      return JSON.stringify(mkContainer({ salt, iter: KDF_ITER }, await encrypt(key, { fmt: 2, vault: [{ id: 'a', name: 'Banco', pw: 'x', cat: 'banco' }], totp: [] })));
    });
    await page.locator('[data-act="lockStartOpen"]').click();
    // (no Chrome o botão abre o seletor nativo de ficheiros; aqui usa-se o campo de ficheiro, o mesmo dos outros browsers)
    await page.locator('#file-input').setInputFiles({ name: 'meu.vault', mimeType: 'application/octet-stream', buffer: Buffer.from(file) });
    await expect(page.locator('#open-step-pw')).toBeVisible();
    await page.locator('#master-pw').fill('errada-000');
    await page.locator('#master-pw').press('Enter');
    await expect(page.locator('#lock-error')).not.toBeEmpty();
    expect(await page.evaluate(() => masterKey)).toBeNull();
    await page.locator('#master-pw').fill('certa-123');
    await page.locator('#master-pw').press('Enter');
    await page.waitForFunction(() => !!masterKey && vault.length === 1);
  });

  test('idioma, janelas de informação e o olho da palavra-passe', async ({ page }) => {
    await openApp(page);
    await page.locator('[data-act="setLang"][data-arg="en"]').first().click();
    expect(await page.evaluate(() => currentLang)).toBe('en');
    await page.locator('[data-act="setLang"][data-arg="pt"]').first().click();
    await page.locator('[data-act="openLoginModal"][data-arg="seg"]').first().click();
    await expect(page.locator('#lmodal-seg')).toHaveClass(/open/);
    await page.locator('#lmodal-seg').click({ position: { x: 5, y: 5 } }); // fundo escuro fecha
    await expect(page.locator('#lmodal-seg')).not.toHaveClass(/open/);
    await page.locator('[data-act="lockStartOpen"]').first().click();
    await page.evaluate(() => { pendingVaultText = '{}'; document.getElementById('open-step-file').style.display = 'none'; document.getElementById('open-step-pw').style.display = 'block'; setUnlockMode('master'); });
    const eye = page.locator('[data-act="lockToggleEye"][data-arg="master-pw"]');
    await eye.click();
    await expect(page.locator('#master-pw')).toHaveAttribute('type', 'text');
    await eye.click();
    await expect(page.locator('#master-pw')).toHaveAttribute('type', 'password');
  });

  test('PIN escrito no teclado abre o cofre', async ({ page }) => {
    await openApp(page);
    await page.evaluate(async () => {
      startNewVault(); document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'rightpass-123';
      await submitNewVault(); await saveFile({ auto: true }); await savePinUnlock('482915'); lockApp();
      // como depois de escolher o ficheiro do cofre: passo da palavra-passe/PIN visível
      const vaultText = pendingVaultText; startOpenVault(); pendingVaultText = vaultText; document.getElementById('open-step-file').style.display = 'none'; document.getElementById('open-step-pw').style.display = 'block';
      await refreshQuickUnlock(); setUnlockMode('pin');
    });
    await expect(page.locator('#pin-input')).toBeVisible();
    await page.locator('#pin-input').pressSequentially('482915');
    await page.waitForFunction(() => !!masterKey);
  });
});

// Cofre memorizado neste dispositivo (browsers sem acesso direto a ficheiros, como o Chrome no Android)
test.describe('Ecrã de entrada com cofre memorizado', () => {
  const remembered = async (page, extra = '') => {
    // sem a cópia de segurança automática do Safari (descarrega um ficheiro 2,5 s depois de abrir e apanhava o reload)
    await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
    await openApp(page);
    await page.evaluate(new Function(`return (async () => { startNewVault(); document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'rightpass-123';
      await submitNewVault(); await saveFile({ auto: true }); ${extra} })()`));
    await page.addInitScript(() => { addEventListener('DOMContentLoaded', () => { if (!window.__auto) window.lockAutoOk = false; }); });   // como depois de bloquear à mão: fica o convite a deslizar
    await page.reload();
    await page.waitForFunction(() => typeof lockSwipeNeed !== 'undefined' && lockOnPwStep());
  };
  const swipeUp = async page => {
    const b = await page.locator('#lk-swipe').boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(x, y - i * 20);
    await page.mouse.up();
  };

  test('mostra «desliza para cima»; deslizar mostra o PIN e o PIN abre o cofre', async ({ page }) => {
    await remembered(page, `await savePinUnlock('482915');`);
    await expect(page.locator('#lk-swipe')).toBeVisible();
    await expect(page.locator('#pin-input')).toBeHidden();
    await expect(page.locator('#l-enter-btn')).toBeHidden();
    await swipeUp(page);
    await expect(page.locator('#lk-swipe')).toBeHidden();
    await expect(page.locator('#pin-input')).toBeFocused();
    await page.locator('#pin-input').pressSequentially('482915');
    await page.waitForFunction(() => !!masterKey);
  });

  test('sem PIN nem impressão digital: depois de deslizar pede a palavra-passe mestra', async ({ page }) => {
    await remembered(page);
    await expect(page.locator('#master-pw')).toBeHidden();
    await page.locator('#lk-swipe').focus();
    await page.keyboard.press('Enter');                                    // também dá pelo teclado
    await expect(page.locator('#master-pw')).toBeFocused();
    await page.locator('#master-pw').fill('rightpass-123');
    await page.locator('#master-pw').press('Enter');
    await page.waitForFunction(() => !!masterKey);
  });

  for (const [w, h] of [[360, 780], [412, 915], [320, 568], [360, 640]]) test(`impressão digital no telemóvel (${w}×${h}): o convite a deslizar em baixo, ao centro, sem desenho que pareça um leitor`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await remembered(page, `await savePinUnlock('482915');`);
    await page.evaluate(async () => {
      window.__bio = 0; bioSupported = async () => true; doBioUnlock = async () => { window.__bio++; return 'cancelled'; };
      await idbSet('qu_bio', { credId: new Uint8Array(8), salt: new Uint8Array(16), iv: new Uint8Array(12), wrapped: new Uint8Array(32) });
      await refreshQuickUnlock(true);
    });
    const c = page.locator('#lk-swipe'), more = page.locator('#lk-more');
    await expect(c).toHaveAttribute('aria-label', /^Entrar com a /);
    await expect(page.locator('#sk-hint')).toBeHidden();
    await page.waitForTimeout(600);
    const b = await c.boundingBox(), m = await more.boundingBox();
    await expect(page.locator('#lk-swipe-hint')).toHaveText('Desliza para cima para entrar'); await expect(page.locator('#lk-swipe-hint')).toBeVisible();
    expect(await c.evaluate(e => getComputedStyle(e, '::before').display)).toBe('none');   // parecia o leitor do telemóvel e o dedo ficava lá à espera
    expect(Math.abs(b.x + b.width / 2 - w / 2)).toBeLessThan(2);
    expect((b.y + b.height / 2) / h).toBeGreaterThan(.7); expect(b.y + b.height).toBeLessThan(h);
    expect(m.y + m.height).toBeLessThanOrEqual(b.y);
    // tudo ao centro, sem nada em cima de nada e sem ter de deslizar
    const q = await page.evaluate(() => { const r = s => { const x = document.querySelector(s).getBoundingClientRect(); return { t: x.top, b: x.bottom, c: x.left + x.width / 2 }; }, l = document.getElementById('lock-screen'); return { nav: r('.lnav-links'), joia: r('.sk-joia'), nome: r('.sk-brand'), mais: r('#lk-more'), pe: r('.lock-footer>div:last-child'), cabe: l.scrollHeight <= innerHeight }; });
    expect(q.cabe).toBe(true);
    for (const k of ['joia', 'nome', 'mais', 'pe']) expect(Math.abs(q[k].c - w / 2), k + ' ao centro').toBeLessThan(2);
    expect(q.joia.t).toBeGreaterThanOrEqual(q.nav.b); expect(q.nome.t).toBeGreaterThanOrEqual(q.joia.b); expect(q.mais.t).toBeGreaterThanOrEqual(q.nome.b); expect(q.pe.t).toBeGreaterThan(b.y + b.height);
    // na app não há «Instalar como app» (só no browser): aí a joia fica a meio do espaço livre
    // (aparece sozinho 2,5 s depois de abrir: se não se travar, numa máquina lenta calha a meio das medidas)
    await page.evaluate(() => { window.isStandaloneMode = () => true; document.getElementById('pwa-install-btn').style.display = 'none'; });
    Object.assign(q, await page.evaluate(() => { const r = s => { const x = document.querySelector(s).getBoundingClientRect(); return { t: x.top, b: x.bottom }; }; return { joia: r('.sk-joia'), nome: r('.sk-brand'), mais: r('#lk-more') }; }));
    const acima = q.joia.t - q.nav.b, abaixo = q.mais.t - q.nome.b; expect(Math.abs(acima - abaixo), 'joia a meio do espaço livre').toBeLessThan(12);
    // a lista aberta fica no lugar do círculo, sem nada por cima; ao fechar, ele volta
    await more.click(); await expect(c).toBeHidden();
    await expect(page.locator('#lk-opts')).toBeVisible();
    await more.click(); await expect(c).toBeVisible();
    // abrir e fechar: a joia e o botão deslizam uma só vez, sem saltar para o lado contrário nem passar do sítio
    const filme = () => page.evaluate(async () => {
      const y = () => ['.sk-brand', '#lk-more', '#lk-swipe'].map(s => document.querySelector(s).getBoundingClientRect().top), L = [y()];
      lockMore(); L.push(y()); if (document.querySelector('#lk-opts').hidden) setTimeout(showInstallBtn, 380); const t0 = performance.now(); while (performance.now() - t0 < 450) { await new Promise(requestAnimationFrame); L.push(y()); } return L;
    });
    for (const passo of ['abrir', 'fechar']) {
      const L = await filme();
      for (const i of [0, 1, 2]) {
        const v = L.map(x => x[i]), a = v[0], z = v.at(-1), lo = Math.min(a, z) - 1.5, hi = Math.max(a, z) + 1.5;
        expect(v.filter(x => x < lo || x > hi), passo + ' ' + i).toEqual([]);
        if (i < 2) expect(Math.abs(v[1] - a), passo + ': não salta no primeiro instante').toBeLessThan(2);
      }
    }
    await expect(page.locator('.lk-opts.out')).toHaveCount(0);
    await c.click(); await expect.poll(() => page.evaluate(() => window.__bio)).toBe(1);
    await expect(page.locator('#lk-swipe-txt')).toHaveText('Tentar outra vez');
    await expect(page.locator('#lk-swipe-hint')).toHaveText('Desliza para tentar outra vez');
    await expect.poll(async () => Math.abs((await c.boundingBox()).y - b.y)).toBeLessThan(3);
  });

  for (const modo of ['bio', 'pin', 'master']) test(`abrir a app pede logo (${modo}); cancelar ou bloquear à mão deixa o convite a deslizar; sair e voltar pede outra vez`, async ({ page }) => {
    await page.setViewportSize({ width: 384, height: 780 });
    await page.addInitScript(() => { window.__auto = true; const real = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get; Object.defineProperty(document, 'hidden', { get: () => window.__esc ?? real.call(document) }); });   // só se finge quando o teste manda: senão, ao recarregar, a app achava que tinha voltado
    await remembered(page, modo === 'master' ? '' : `await savePinUnlock('482915');`);
    const campo = page.locator(modo === 'pin' ? '#pin-input' : '#master-pw'), convite = page.locator('#lk-swipe-hint'), vai = h => page.evaluate(h => { window.__esc = h; document.dispatchEvent(new Event('visibilitychange')); }, h);
    if (modo === 'bio') {
      await expect(page.locator('#pin-input')).toBeFocused();   // no browser, sem gesto, não há impressão digital: aqui finge-se a app
      await page.evaluate(async () => {
        window.__bio = 0; avIsApp = () => true; bioSupported = async () => true; doBioUnlock = () => { window.__bio++; return new Promise(r => { window.__larga = r; }); };
        await idbSet('qu_bio', { credId: new Uint8Array(8), salt: new Uint8Array(16), iv: new Uint8Array(12), wrapped: new Uint8Array(32) }); lockAutoOk = true; lockSwipeNeed = true; await refreshQuickUnlock(true);
      });
      await expect.poll(() => page.evaluate(() => window.__bio)).toBe(1);
      await vai(true); await vai(false); await page.evaluate(() => window.__larga('cancelled'));   // o próprio pedido do Android esconde a página
      await expect(convite).toHaveText('Desliza para tentar outra vez'); await page.waitForTimeout(600); expect(await page.evaluate(() => window.__bio)).toBe(1);
      await vai(true); await vai(false); await expect.poll(() => page.evaluate(() => window.__bio)).toBe(2); await page.evaluate(() => window.__larga('cancelled')); await expect(convite).toBeVisible();
    } else await expect(campo).toBeFocused();
    await page.evaluate(async () => { await submitOpenVault('rightpass-123'); }); await page.waitForFunction(() => !!masterKey);
    await page.evaluate(() => lockApp()); await expect(convite).toBeVisible(); await page.waitForTimeout(700); await expect(convite).toBeVisible();   // bloqueado à mão
    await page.evaluate(async () => { await submitOpenVault('rightpass-123'); }); await page.waitForFunction(() => !!masterKey);
    await page.evaluate(() => avBgLockNow());   // bloqueado por ter estado fora
    if (modo === 'bio') await expect.poll(() => page.evaluate(() => window.__bio)).toBe(3); else await expect(campo).toBeFocused();
  });

  for (const modo of ['bio', 'pin', 'master']) test(`telemóvel, ${modo}: desliza-se em qualquer sítio livre; a joia acompanha o dedo, e largar cedo volta atrás`, async ({ page }) => {
    await page.setViewportSize({ width: 384, height: 780 });
    await remembered(page, modo === 'master' ? '' : `await savePinUnlock('482915');`);
    if (modo === 'bio') await page.evaluate(async () => {
      window.__bio = 0; bioSupported = async () => true; doBioUnlock = () => { window.__bio++; return new Promise(r => { window.__larga = r; }); };
      await idbSet('qu_bio', { credId: new Uint8Array(8), salt: new Uint8Array(16), iv: new Uint8Array(12), wrapped: new Uint8Array(32) }); await refreshQuickUnlock(true);
    });
    await expect(page.locator('#lock-screen')).toHaveClass(/sk-bio/); await expect(page.locator('#lk-swipe-hint')).toBeVisible(); await page.waitForTimeout(500);
    const topo = () => page.evaluate(() => document.querySelector('.sk-brand').getBoundingClientRect().top), y0 = await topo(), x = 20, y = 640;
    const arrasta = async ate => { await page.mouse.move(x, y); await page.mouse.down(); for (let d = 8; d <= ate; d += 8) { await page.mouse.move(x, y - d); await page.waitForTimeout(25); } };
    await arrasta(40); expect(await topo()).toBeLessThan(y0 - 3); await page.mouse.up();   // curto e devagar: volta
    await expect.poll(async () => Math.abs(await topo() - y0)).toBeLessThan(1); expect(await page.evaluate(() => lockSwipeNeed)).toBe(true);
    await arrasta(96); await page.mouse.up();
    if (modo === 'bio') {
      await expect.poll(() => page.evaluate(() => window.__bio)).toBe(1); await expect(page.locator('#lock-screen')).toHaveClass(/lk-go/);
      await page.evaluate(() => window.__larga('cancelled')); await expect(page.locator('#lk-swipe-hint')).toHaveText('Desliza para tentar outra vez'); await expect(page.locator('#lock-screen')).not.toHaveClass(/lk-go/);
    } else { await expect(page.locator(modo === 'pin' ? '#pin-input' : '#master-pw')).toBeFocused(); await expect(page.locator('#lk-swipe')).toBeHidden(); await expect(page.locator('#lock-screen')).not.toHaveClass(/sk-bio|lk-go/); }
  });

  test('com impressão digital: só a pede depois de deslizar; ao bloquear volta a pedir para deslizar', async ({ page }) => {
    await remembered(page, `await savePinUnlock('482915');`);
    await page.evaluate(async () => {
      window.__bio = 0; bioSupported = async () => true; doBioUnlock = () => { window.__bio++; };
      await idbSet('qu_bio', { credId: new Uint8Array(8), salt: new Uint8Array(16), iv: new Uint8Array(12), wrapped: new Uint8Array(32) });
      await refreshQuickUnlock(true);
    });
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.__bio)).toBe(0);               // não pede sozinha ao abrir
    await expect(page.locator('#bio-btn')).toBeHidden();
    await swipeUp(page);
    await expect.poll(() => page.evaluate(() => window.__bio)).toBe(1);
    await page.evaluate(async () => { await submitOpenVault('rightpass-123'); });
    await page.waitForFunction(() => !!masterKey);
    await page.evaluate(() => lockApp());
    await expect(page.locator('#lk-swipe')).toBeVisible();
  });

  test('bloquear logo depois de criar o cofre volta ao cofre memorizado, com o PIN e os dados gravados', async ({ page }) => {
    await page.addInitScript(() => { delete window.showOpenFilePicker; localStorage.setItem('av_bk_freq', 'off'); });
    await openApp(page);
    await page.evaluate(async () => {
      startNewVault(); document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'rightpass-123';
      await submitNewVault(); await savePinUnlock('482915');
      vault.push({ id: 'z', name: 'Depois de abrir', user: 'u', pw: 'Abc!12345xyz', cat: 'email', created: Date.now() });
      markUnsaved(); await saveFile({ auto: true });
      lockApp();
    });
    // antes ficava no ecrã «Criar cofre» e pedia o ficheiro; agora é igual a abrir a app
    await page.waitForFunction(() => lockOnPwStep() && !!pendingVaultText && quickAvail.pin);
    await expect(page.locator('#login-state-new')).toBeHidden();
    await expect(page.locator('#l-file-name')).toContainText(/dispositivo|device/);
    await expect(page.locator('#lk-swipe')).toBeVisible();
    await swipeUp(page);
    // como nos outros testes: o campo do PIN só fica ativo uns instantes depois de deslizar
    await expect(page.locator('#lk-swipe')).toBeHidden();
    await expect(page.locator('#pin-input')).toBeFocused();
    await page.locator('#pin-input').pressSequentially('482915');
    // se não abrir, o valor mostra o estado do ecrã de entrada (para se perceber porquê)
    await expect.poll(() => page.evaluate(() => masterKey ? 'aberto' : JSON.stringify({
      erro: document.getElementById('lock-error').textContent, pinErr: (document.getElementById('pin-err') || {}).textContent,
      texto: !!pendingVaultText, ficheiro: !!pendingVaultFile, modo: unlockMode, deslizar: lockSwipeNeed, pin: document.getElementById('pin-input').value,
      ecra: ['login-state-initial', 'login-state-open', 'open-step-file', 'open-step-pw', 'login-state-new'].filter(id => getComputedStyle(document.getElementById(id)).display !== 'none'),
    })), { timeout: 30_000 }).toBe('aberto');
    expect(await page.evaluate(() => vault.some(e => e.name === 'Depois de abrir'))).toBe(true);
  });
});
