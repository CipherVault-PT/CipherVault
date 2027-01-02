import { test, expect, openApp, createVault } from './fixtures.mjs';

// Início: quatro quadrados com informação verdadeira, favoritas que copiam, e avisos só quando há o que tratar
const abrir = async (page, width = 384) => { await page.setViewportSize({ width, height: 780 }); await openApp(page); await createVault(page); await page.evaluate(() => { localStorage.setItem('av_onb_hide', '1'); switchTab('dashboard'); }); };
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const q = (page, i) => page.locator('.hm-t').nth(i);

test('cofre vazio: diz que não há nada, sem inventar números nem avisos', async ({ page }) => {
  await abrir(page); await page.evaluate(() => renderAll());
  await expect(q(page, 0)).toContainText('Ainda sem palavras-passe'); await expect(q(page, 1)).toContainText('Nada marcado'); await expect(q(page, 2)).toContainText('Documentos'); await expect(q(page, 3)).toContainText('Nenhuma');
  await expect(page.locator('#aur-alerts')).toHaveCount(0); await expect(page.locator('.hm-e')).toHaveCount(0);
});

test('os números são os do cofre e mudam com ele; o que está arquivado não conta', async ({ page }) => {
  await abrir(page);
  await page.evaluate(d => {
    vault.push({ id: 'a', name: 'A', pw: '123', cat: 'outro', tags: [] }, { id: 'b', name: 'B', pw: '123', cat: 'outro', tags: [] }, { id: 'c', name: 'C', pw: 'Xk9!fA2#zzQ7', cat: 'outro', tags: [] }, { id: 'z', name: 'Z', pw: '123', cat: 'outro', tags: [], archived: true });
    subscriptions.push({ id: 's', name: 'Serviço', amount: 12, cycle: 'yearly', renewDate: d[2] }, { id: 't', name: 'Outro', amount: 9, cycle: 'monthly', renewDay: '' }); documents.push({ id: 'd', title: 'Passe', cat: 'outro', expiry: d[0] }); renderAll();
  }, [dia(1), dia(5), dia(40)]);
  await expect(q(page, 0)).toContainText('2 fracas · 2 repetidas'); await expect(q(page, 0)).toContainText(await page.evaluate(() => String(calcSecurityScore())));
  await expect(q(page, 1)).toContainText('Amanhã'); await expect(q(page, 1)).toContainText('Passe'); await expect(q(page, 2)).toContainText('€10,00'); await expect(q(page, 2)).toContainText('2 serviços');
  await expect(page.locator('#aur-alerts')).toHaveCount(0);   // amanhã já está no quadrado: não se repete em «Avisos»
  await page.evaluate(() => archiveDoc('d')); await expect(q(page, 1)).toContainText('40 dias');
});

test('cada quadrado abre o pormenor', async ({ page }) => {
  await abrir(page); await page.evaluate(d => { vault.push({ id: 'a', name: 'A', pw: '123', cat: 'outro', tags: [] }); subscriptions.push({ id: 's', name: 'Serviço', amount: 5, cycle: 'yearly', renewDate: d }); renderAll(); }, dia(4));
  for (const [i, ov] of [[0, 'cv-sec'], [1, 'calendar-overlay'], [2, 'subsscreen-overlay'], [3, 'settings-overlay']]) {
    await q(page, i).click(); await expect(page.locator('#' + ov)).toHaveClass(/open/);
    await page.evaluate(() => avBackHandle()); await expect(page.locator('#' + ov)).not.toHaveClass(/open/);
  }
});

test('favoritas: um toque copia; sem palavra-passe abre a conta; o nome leva escape', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => { window.__c = []; copyText = v => window.__c.push(v); vault.push({ id: 'a', name: '<img src=x onerror=window.__x=1>', pw: 'segredo-1', cat: 'outro', tags: [], fav: true }, { id: 'b', name: 'Sem nada', pw: '', cat: 'outro', tags: [], fav: true }); renderAll(); });
  await page.locator('.hm-fav').first().click(); await expect.poll(() => page.evaluate(() => window.__c)).toEqual(['segredo-1']);
  await page.locator('.hm-fav').nth(1).click(); await expect(page.locator('#avn-sheet')).toContainText('Sem nada'); expect(await page.evaluate(() => window.__x)).toBeUndefined();
  expect(await page.evaluate(() => { lockApp(); return document.getElementById('dash-home').innerHTML; })).toBe('');
});

test('avisos: só o que já expirou, cópias e fugas', async ({ page }) => {
  await abrir(page);
  await page.evaluate(d => { documents.push({ id: 'v', title: 'Velho', cat: 'outro', expiry: d[0] }, { id: 'n', title: 'Novo', cat: 'outro', expiry: d[1] }); vault.push({ id: 'a', name: 'A', pw: '123', cat: 'outro', tags: [] }); renderAll(); aurAlertsRender(); }, [dia(-2), dia(3)]);
  await expect(page.locator('#aur-alerts .avw-row')).toHaveCount(1); await expect(page.locator('#aur-alerts')).toContainText('Velho');
});

for (const width of [320, 384, 1200]) for (const lang of ['pt', 'en']) test(`cabe no ecrã (${width}px, ${lang})`, async ({ page }) => {
  await abrir(page, width);
  await page.evaluate(([l, d]) => { setLang(l); vaultName = 'Nome Mesmo Muito Comprido'; for (let i = 0; i < 8; i++) vault.push({ id: 'f' + i, name: 'Conta com nome comprido ' + i, pw: '123', cat: 'outro', tags: [], fav: true }); documents.push({ id: 'd', title: 'Documento com um título muito comprido mesmo', cat: 'outro', expiry: d }); subscriptions.push({ id: 's', name: 'S', amount: 12345.67, cycle: 'monthly', renewDay: '' }); renderAll(); }, [lang, dia(9)]);
  const r = await page.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, fora: [...document.querySelectorAll('.hm-t,.hm-fav')].filter(e => { const x = e.getBoundingClientRect(); return x.left < 0 || x.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).length }));
  expect(r.w).toBeLessThanOrEqual(0); expect(r.fora).toBe(0);   // negativo: é o lugar guardado para a barra de deslizar, no computador
});
