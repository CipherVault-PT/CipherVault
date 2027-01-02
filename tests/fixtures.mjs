import { test as base, expect } from '@playwright/test';

export { expect };

// Cada teste: página limpa, sem o ecrã de boas-vindas, diálogos aceites, sem depender da internet
// e a falhar se aparecer algum erro de JavaScript.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [], external = [];
    // (o WebKit relata como erro da página a verificação automática do service worker interrompida por um recarregamento)
    page.on('pageerror', e => { if (!/sw\.js due to access control checks/.test(e.message)) errors.push(e.message); });
    // A app não pode falar com servidores de terceiros (só o Drive e a verificação de fugas, que os testes simulam)
    page.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.hostname !== 'localhost') external.push(u.hostname); });
    page.on('dialog', d => d.accept().catch(() => {}));
    await page.addInitScript(() => {
      try { localStorage.setItem('cv_welcomed', '1'); localStorage.setItem('av_tour_offered', '1'); } catch (e) {}
      // a disposição «Nova» (v12.4) tem testes próprios; os restantes usam a «Anterior» (cartões com os botões à vista)
      try { if (!localStorage.getItem('av_layout')) localStorage.setItem('av_layout', 'atual'); } catch (e) {}
    });
    // as perguntas da app (avAsk, que substituem o confirm() do navegador) também são aceites, como os diálogos;
    // um teste que quer responder ele próprio põe window.__avAskManual = true
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (window.__avAskManual) return;
        const ok = document.querySelector('#av-ask.open #av-ask-ok');
        if (ok && !ok.dataset.auto) { ok.dataset.auto = '1'; setTimeout(() => ok.click(), 0); }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    });
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    });
    await use(page);
    expect(errors, 'erros de JavaScript na página').toEqual([]);
    expect(external.filter(h => !['example.invalid', 'www.googleapis.com', 'oauth2.googleapis.com', 'api.pwnedpasswords.com'].includes(h)), 'pedidos a servidores de terceiros').toEqual([]);
    const csp = await page.evaluate(() => window.__csp || []).catch(() => []);
    expect(csp, 'bloqueios da política de segurança (CSP)').toEqual([]);
  },
});

export async function openApp(page) {
  await page.goto('/index.html');
  await page.waitForFunction(() => typeof submitOpenVault === 'function' && typeof skArtBuild === 'function');
}

export async function createVault(page, pw = 'test-pass-1234') {
  await page.evaluate(async pw => {
    startNewVault();
    document.getElementById('new-pw1').value = pw;
    document.getElementById('new-pw2').value = pw;
    await submitNewVault();
  }, pw);
  await page.waitForFunction(() => !!masterKey && getComputedStyle(document.getElementById('app')).display !== 'none');
}

// «Confirma que és tu» (mostrar uma palavra-passe ou um cartão): sem PIN nem biometria pede a palavra-passe mestra
export async function confirmIdentity(page, pw = 'test-pass-1234') {
  await page.locator('#av-auth.open #av-auth-in').fill(pw);
  await page.locator('#av-auth.open #av-auth-go').click();
  await page.locator('#av-auth.open').waitFor({ state: 'detached' }).catch(() => {});
}

// Cofre no formato antigo (PBKDF2 com 200 000 iterações, sem «iter» no ficheiro)
export async function legacyVaultText(page, pw, data) {
  return page.evaluate(async ([pw, data]) => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), { name: 'PBKDF2' }, false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return JSON.stringify({ salt: Array.from(salt), payload: await encrypt(key, data) });
  }, [pw, data]);
}

export async function openVaultText(page, text, pw) {
  await page.evaluate(async ([text, pw]) => {
    pendingVaultText = text;
    document.getElementById('master-pw').value = pw;
    await submitOpenVault();
  }, [text, pw]);
}

// Espera que as janelas abertas acabem de animar: a entrada (0,28 s) começa uns fotogramas depois e sobe o conteúdo ~13 px,
// e um clique feito antes disso pode cair ao lado do alvo (máquinas carregadas no CI)
export async function modalSettled(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('.modal-overlay.open')]
    .every(o => o.getAnimations({ subtree: true }).every(a => a.playState === 'finished' || a.playState === 'idle' || (a.effect && a.effect.getComputedTiming().iterations === Infinity))));
}
