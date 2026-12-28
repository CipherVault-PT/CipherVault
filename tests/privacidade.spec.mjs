import { test, expect, openApp, createVault } from './fixtures.mjs';
import { readFileSync } from 'node:fs';

test('a página de privacidade abre em português e inglês, sem código e sem pedir nada a terceiros', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/privacidade.html');
  await expect(page.locator('h1').first()).toHaveText('Privacidade');
  await expect(page.locator('#en h1')).toHaveText('Privacy');
  expect(await page.locator('script').count()).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // os dois idiomas têm as mesmas secções
  const [pt, en] = await page.evaluate(() => { const en = document.querySelectorAll('#en h2').length; return [document.querySelectorAll('main h2').length - en, en]; });
  expect(pt).toBe(en);
});

test('todos os servidores com que a app fala estão na página de privacidade', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const nomes = { 'www.googleapis.com': 'Google Drive', 'oauth2.googleapis.com': 'Google Drive', 'api.pwnedpasswords.com': 'Have I Been Pwned' };
  const csp = read('index.html').match(/connect-src([^;]*)/)[1].match(/https:\/\/[\w.-]+/g).map(u => u.slice(8)), txt = read('privacidade.html');
  for (const h of csp) { expect(nomes[h], `servidor novo sem linha na página: ${h}`).toBeTruthy(); expect(txt).toContain(nomes[h]); }
});

test('abrir a página de privacidade não ocupa o lugar da app sem internet', async ({ page }) => {
  await openApp(page);
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20_000 });
  await page.goto('/privacidade.html');
  await expect(page.locator('h1').first()).toHaveText('Privacidade');
  await page.waitForTimeout(800);   // o tempo de o service worker guardar (ou não) o que se abriu
  const guardada = () => page.evaluate(async () => (await (await (await caches.open('av-app-v2')).match('./index.html')).text()));
  expect(await guardada()).toContain('name="app-version"');
  // a página inicial continua a ser guardada, também com parâmetros
  await page.evaluate(async () => (await caches.open('av-app-v2')).put('./index.html', new Response('velha')));
  await page.goto('/index.html?go=dashboard');
  await expect.poll(guardada).toContain('name="app-version"');
});

test('as Definições e o «Sobre» da entrada levam à página, no idioma da app', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { window.__abriu = []; window.open = u => { __abriu.push(u); return null; }; });
  await createVault(page);
  await page.evaluate(() => { openSettings(); switchSettingsTab('sobre'); });
  await expect(page.locator('#s-legal-rights')).toContainText('Todos os direitos reservados');
  await page.locator('#s-legal-btn').click();
  await page.evaluate(() => setLang('en'));
  await expect(page.locator('#s-legal-btn')).toHaveText('Read the privacy policy');
  await expect(page.locator('#l-legal-btn')).toHaveText('Privacy policy');
  await page.locator('#s-legal-btn').click();
  const base = 'https://ciphervault-pt.github.io/CipherVault/privacidade.html';
  expect(await page.evaluate(() => __abriu)).toEqual([base, base + '#en']);
});
