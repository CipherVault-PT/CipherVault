import { test, expect, openApp, createVault } from './fixtures.mjs';

// Início: a joia diz como está o cofre e abre a segurança; favoritas que copiam; por baixo, só o que há a tratar e o que vem a seguir
const abrir = async (page, width = 384) => { await page.setViewportSize({ width, height: 780 }); await openApp(page); await createVault(page); await page.evaluate(() => { localStorage.setItem('av_onb_hide', '1'); switchTab('dashboard'); }); };
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const joia = page => page.locator('#hm-j');

test('cofre vazio: a joia está lá, sem inventar números nem avisos, sem quadrados, pesquisa nem subscrições', async ({ page }) => {
  await abrir(page); await page.evaluate(d => { subscriptions.push({ id: 's', name: 'Serviço', amount: 5, cycle: 'yearly', renewDate: d }); renderAll(); }, dia(4));
  await expect(joia(page)).toBeVisible(); await expect(joia(page).locator('.sk-gem')).toBeVisible();
  await expect(page.locator('#dash-home .hm-fav')).toHaveCount(0); await expect(page.locator('#aur-alerts .hm-r')).toHaveCount(0);
  await expect(page.locator('#dash-home input, #dash-home .hm-t')).toHaveCount(0); await expect(page.locator('#dash-home')).not.toContainText('Serviço');
});

test('a joia diz o que falta melhorar, muda com o cofre e não conta o que está arquivado', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { vault.push({ id: 'a', name: 'A', pw: '123', cat: 'outro', tags: [] }, { id: 'b', name: 'B', pw: '123', cat: 'outro', tags: [] }, { id: 'c', name: 'C', pw: 'Xk9!fA2#zzQ7', cat: 'outro', tags: [] }, { id: 'z', name: 'Z', pw: '123', cat: 'outro', tags: [], archived: true }); renderAll(); });
  await expect(joia(page)).toContainText('2 palavras-passe');
  await page.evaluate(() => { vault.find(v => v.id === 'a').pw = 'Ty8$kLm2!qWe9'; renderAll(); }); await expect(joia(page)).toContainText('1 palavra-passe');
});

test('tocar na joia abre uma só janela, com o que falta tratar e as fugas', async ({ page }) => {
  await abrir(page); await page.evaluate(() => { vault.push({ id: 'a', name: 'Conta fraquinha', pw: '123', cat: 'outro', tags: [] }); renderAll(); });
  await joia(page).click(); const j = page.locator('#healthcheck-overlay'); await expect(j).toHaveClass(/open/);
  await expect(j).toContainText('Segurança do cofre'); await expect(j.locator('.hc-issue').first()).toContainText('fraca'); await expect(j.locator('#breach-btn')).toBeVisible();
  await expect(j.locator('.hc-det')).not.toHaveAttribute('open', /.*/);   // os números só para quem os quer ver
  await page.evaluate(() => avBackHandle()); await expect(j).not.toHaveClass(/open/);
});

test('a luz passa pela joia, descansa, e para quando não se está a ver', async ({ page }) => {
  await abrir(page); await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await page.evaluate(() => { homeShine(); return !!HOME.raf; })).toBe(true);
  await page.evaluate(() => openSettings()); await expect.poll(() => page.evaluate(() => HOME.raf)).toBe(0);
  await page.evaluate(() => { closeSettings(); switchTab('vault'); homeShine(); }); expect(await page.evaluate(() => HOME.raf)).toBe(0);
  await page.evaluate(() => { switchTab('dashboard'); lockApp(); }); expect(await page.evaluate(() => HOME.raf)).toBe(0);
});

test('favoritas: um toque copia; sem palavra-passe abre a conta; o nome leva escape', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { window.__c = []; copyText = v => window.__c.push(v); vault.push({ id: 'a', name: '<img src=x onerror=window.__x=1>', pw: 'segredo-1', cat: 'outro', tags: [], fav: true }, { id: 'b', name: 'Sem nada', pw: '', cat: 'outro', tags: [], fav: true }); renderAll(); });
  await page.locator('.hm-fav').first().click(); await expect.poll(() => page.evaluate(() => window.__c)).toEqual(['segredo-1']);
  await page.locator('.hm-fav').nth(1).click(); await expect(page.locator('#avn-sheet')).toContainText('Sem nada'); expect(await page.evaluate(() => window.__x)).toBeUndefined();
  expect(await page.evaluate(() => { lockApp(); return document.getElementById('dash-home').innerHTML; })).toBe('');
});

test('«Para tratar» e «A seguir»: o nome em cima, o que se passa por baixo; um toque leva lá', async ({ page }) => {
  await abrir(page);
  await page.evaluate(d => { documents.push({ id: 'v', title: 'Velho <b>x</b>', cat: 'outro', expiry: d[0] }, { id: 'n', title: 'Novo', cat: 'outro', expiry: d[1] }); renderAll(); aurAlertsRender(); }, [dia(-2), dia(3)]);
  const L = page.locator('#aur-alerts .hm-r'); await expect(L).toHaveCount(2);
  await expect(L.nth(0).locator('b')).toHaveText('Velho <b>x</b>'); await expect(L.nth(0).locator('small')).toHaveText('Documento · expirou há 2 dias');
  await expect(L.nth(1).locator('b')).toHaveText('Novo'); await expect(L.nth(1).locator('small')).toHaveText('Documento · expira em 3 dias');
  await L.nth(1).click(); await expect(page.locator('#avn-sheet')).toContainText('Novo'); expect(await page.evaluate(() => avCurTab)).toBe('docs');
});

for (const width of [320, 384, 1200]) for (const lang of ['pt', 'en']) test(`cabe no ecrã (${width}px, ${lang})`, async ({ page }) => {
  await abrir(page, width);
  await page.evaluate(([l, d]) => { setLang(l); vaultName = 'Nome Mesmo Muito Comprido'; for (let i = 0; i < 8; i++) vault.push({ id: 'f' + i, name: 'Conta com nome comprido ' + i, pw: '123', cat: 'outro', tags: [], fav: true }); documents.push({ id: 'd', title: 'Documento com um título muito comprido mesmo', cat: 'outro', expiry: d }); subscriptions.push({ id: 's', name: 'S', amount: 12345.67, cycle: 'monthly', renewDay: '' }); renderAll(); }, [lang, dia(9)]);
  const r = await page.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, fora: [...document.querySelectorAll('.hm-j,.hm-fav,.hm-r')].filter(e => { const x = e.getBoundingClientRect(); return x.left < 0 || x.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).length }));
  expect(r.w).toBeLessThanOrEqual(0); expect(r.fora).toBe(0);   // negativo: é o lugar guardado para a barra de deslizar, no computador
});
