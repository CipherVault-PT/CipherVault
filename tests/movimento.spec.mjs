import { test, expect, openApp, createVault } from './fixtures.mjs';

// Efeitos com ida e volta (35-movimento): o que entra a deslizar sai a deslizar, sem mudar o que a app faz
const entrada = (id, name) => ({ id, name, cat: 'outro', user: 'ana', pw: 'Segredo-' + id + '-9xQ!', url: '', notes: '', tags: [], createdAt: 1, order: 0 });
const comCofre = async page => { await openApp(page); await createVault(page); await page.evaluate(l => { vault.push(...l); renderAll(); switchTab('vault'); }, ['a', 'b', 'c'].map(x => entrada('mv-' + x, 'Conta ' + x))); await page.waitForTimeout(400); };
const estado = (page, id) => page.evaluate(id => { const s = getComputedStyle(document.getElementById(id)); return { d: s.display, pe: s.pointerEvents }; }, id);

test('uma janela sai com efeito, sem aceitar toques enquanto sai', async ({ page }) => {
  await comCofre(page);
  await page.evaluate(() => openModal()); await page.waitForTimeout(400);
  expect((await estado(page, 'modal-overlay')).pe).toBe('auto');
  const s = await page.evaluate(() => { document.getElementById('modal-overlay').classList.remove('open'); const c = getComputedStyle(document.getElementById('modal-overlay')); return { d: c.display, pe: c.pointerEvents, dentro: document.getElementById('modal-overlay').contains(document.activeElement) }; });
  expect(s.d).toBe('flex'); expect(s.pe).toBe('none');
  expect(await page.evaluate(() => document.getElementById('modal-overlay').contains(document.activeElement))).toBe(false);
  await expect(page.locator('#modal-overlay')).toBeHidden();
});

test('uma pergunta sai inteira e a seguinte não é apagada pela anterior', async ({ page }) => {
  await comCofre(page);
  await page.evaluate(() => { window.__avAskManual = true; avConfirm('Primeira?'); }); await page.waitForTimeout(300);
  expect(await page.evaluate(() => { avAskClose(false); return document.getElementById('av-ask').textContent; })).toContain('Primeira?');
  await page.evaluate(() => { avConfirm('Segunda?'); }); await page.waitForTimeout(500);
  await expect(page.locator('#av-ask')).toContainText('Segunda?');
  await page.evaluate(() => avAskClose(false));
  await expect(page.locator('#av-ask')).toBeEmpty();
});

test('ao bloquear nada sai devagar: janelas e faixas desaparecem na hora', async ({ page }) => {
  await comCofre(page);
  await page.evaluate(() => { openModal('mv-a'); waitBar(null, { text: 'A enviar…' }); }); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { lockApp(); return { d: getComputedStyle(document.getElementById('modal-overlay')).display, f: document.querySelectorAll('.av-wait.float').length, a: document.getAnimations().filter(x => x.effect?.target?.closest?.('.modal-overlay')).length }; });
  expect(r).toEqual({ d: 'none', f: 0, a: 0 });
  // e também se a janela já estava a sair quando se bloqueou
  await openApp(page); await createVault(page);
  await page.evaluate(() => openModal()); await page.waitForTimeout(400);
  expect(await page.evaluate(async () => { closeModal(true); await new Promise(r => setTimeout(r, 40)); lockApp(); return getComputedStyle(document.getElementById('modal-overlay')).display; })).toBe('none');
});

test('o «✓» aparece no botão só quando a cópia resultou, e sai sozinho', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await comCofre(page);
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'tcopia'; b.textContent = 'Copiar'; b.dataset.act = 'copyText'; b.dataset.arg = 'ana'; b.style.cssText = 'position:fixed;left:10px;top:200px;z-index:9999;padding:12px'; document.body.appendChild(b); });
  const b = page.locator('#tcopia'), antes = await b.boundingBox();
  await b.click(); await expect(b).toHaveClass(/av-ok/); expect(await b.boundingBox()).toEqual(antes);
  await expect(b).not.toHaveClass(/av-ok/);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('não')); });
  await b.click(); await page.waitForTimeout(150); await expect(b).not.toHaveClass(/av-ok/);
  // só quando a função diz que correu bem
  await page.evaluate(() => waitBtn('tcopia', async () => {})); await expect(b).not.toHaveClass(/av-ok/);
  await page.evaluate(() => waitBtn('tcopia', async () => 'ok')); await expect(b).toHaveClass(/av-ok/);
});

test('apagar uma conta: as outras deslizam para o sítio e «Desfazer» fá-la entrar', async ({ page }) => {
  await comCofre(page);
  const mexe = f => page.evaluate(f => { f === 'apagar' ? deleteEntry('mv-a') : document.querySelector('#av-snack .av-snack-b').click(); return document.getAnimations().filter(a => a.effect?.target?.id?.startsWith('card-mv') && !(a instanceof CSSTransition)).map(a => a.effect.target.id).sort(); }, f);
  expect(await mexe('apagar')).toEqual(['card-mv-b', 'card-mv-c']);
  await expect(page.locator('#cards-grid .entry-card')).toHaveCount(2);
  await page.waitForTimeout(300);
  expect(await mexe('desfazer')).toContain('card-mv-a');
  await expect(page.locator('#cards-grid .entry-card')).toHaveCount(3);
});

for (const modo of ['antes de abrir', 'com a app aberta']) test('com menos movimento pedido ao aparelho (' + modo + ') nada desliza e tudo funciona', async ({ page }) => {
  if (modo === 'antes de abrir') await page.emulateMedia({ reducedMotion: 'reduce' });
  await comCofre(page); if (modo === 'com a app aberta') await page.emulateMedia({ reducedMotion: 'reduce' });
  const r = await page.evaluate(() => {
    openModal(); closeModal(true); const d = getComputedStyle(document.getElementById('modal-overlay')).display;
    avConfirm('Sim?'); avAskClose(false); const q = document.getElementById('av-ask').innerHTML;
    const w = waitBar(null, { text: 'x' }); w.end(); deleteEntry('mv-a');
    return { d, q, f: document.querySelectorAll('.av-wait').length, a: document.getAnimations().filter(x => x.effect?.target?.id?.startsWith('card-mv')).length };
  });
  expect(r).toEqual({ d: 'none', q: '', f: 0, a: 0 });
});

test('a faixa de progresso sai a deslizar e uma nova não fica por cima da antiga', async ({ page }) => {
  await comCofre(page);
  const n = await page.evaluate(async () => { const a = waitBar(null, { text: 'um' }); await new Promise(r => setTimeout(r, 300)); a.end(); const x = document.querySelectorAll('.av-wait.float.out').length; waitBar(null, { text: 'dois' }); return [x, document.querySelectorAll('.av-wait.float').length]; });
  expect(n).toEqual([1, 1]); await page.evaluate(() => WAIT.float.end()); await expect(page.locator('.av-wait.float')).toHaveCount(0);
});

test('ao confirmar quem és, o que se escreveu sai logo do campo, antes de a janela acabar de sair', async ({ page }) => {
  await comCofre(page);
  const v = await page.evaluate(() => { const o = document.createElement('div'); o.id = 'av-auth'; o.innerHTML = '<div class="av-auth-box"><input id="av-auth-in" type="password" value="segredo"></div>'; document.body.appendChild(o); o.querySelector('input').focus(); avEmpty(o); return [o.children.length, o.querySelector('input').value, !!document.getElementById('av-auth-in'), o.contains(document.activeElement)]; });
  expect(v).toEqual([1, '', false, false]); await expect(page.locator('#av-auth')).toBeEmpty();
});

test('o menu «⋯» sai com efeito, mas só em imagem: o verdadeiro já está no sítio', async ({ page }) => {
  await comCofre(page); await page.evaluate(() => { documents.push({ id: 'd', title: 'Recibo', cat: 'outro', file: { name: 'r.txt', type: 'text/plain', data: 'data:text/plain;base64,YQ==' } }); renderAll(); switchTab('docs'); });
  const mais = page.locator('#docs-grid .cbx-more').first();
  await expect(mais).toBeVisible(); await mais.click(); await expect(page.locator('body>.cbx-menu')).toBeVisible(); await page.waitForTimeout(250);
  expect(await page.evaluate(() => { avxClose(); const g = [...document.querySelectorAll('body>.cbx-menu')]; return [g.length, g.every(x => x.inert && !x.querySelector('[data-act],[id]')), !!AVX.menu]; })).toEqual([1, true, false]);
  await expect(page.locator('body>.cbx-menu')).toHaveCount(0);
  await mais.click(); await expect(page.locator('body>.cbx-menu')).toBeVisible();   // volta a abrir
  expect(await page.evaluate(() => { lockApp(); return document.querySelectorAll('body>.cbx-menu').length; })).toBe(0);
});

for (const tel of [false, true]) test('o painel do «+» ' + (tel ? 'desce como subiu (telemóvel)' : 'encolhe como abriu (PC)') + ' e ao bloquear some na hora', async ({ page }) => {
  if (tel) await page.setViewportSize({ width: 384, height: 780 });
  await comCofre(page);
  const ver = () => page.evaluate(() => { const c = getComputedStyle(document.getElementById('av-add-pop')); return [c.display, c.pointerEvents]; });
  await page.evaluate(() => avAddMenu()); await page.waitForTimeout(400); expect(await ver()).toEqual(['block', 'auto']);
  expect(await page.evaluate(() => { avAddClose(); const c = getComputedStyle(document.getElementById('av-add-pop')); return [c.display, c.pointerEvents]; })).toEqual(['block', 'none']);
  await expect(page.locator('#av-add-pop')).toBeHidden(); await expect(page.locator('#av-add-dim')).toBeHidden();
  await page.evaluate(() => avAddMenu()); await page.waitForTimeout(400);
  expect(await page.evaluate(() => { avAddClose(); lockApp(); return getComputedStyle(document.getElementById('av-add-pop')).display; })).toBe('none');
});

test('janelas do ecrã de entrada: saem com efeito, não apanham toques enquanto saem, e com menos movimento fecham na hora', async ({ page }) => {
  await openApp(page);
  const fecha = () => page.evaluate(() => { closeLoginModal(); const m = document.getElementById('lmodal-seg'), c = getComputedStyle(m); return [c.display, c.pointerEvents]; });
  await page.evaluate(() => openLoginModal('seg')); await page.waitForTimeout(500);
  expect(await fecha()).toEqual(['flex', 'none']);
  await expect(page.locator('#lmodal-seg')).toBeHidden();
  // trocar de uma para outra
  await page.evaluate(() => { openLoginModal('como'); openLoginModal('sobre'); }); await expect(page.locator('#lmodal-sobre')).toBeVisible(); await expect(page.locator('#lmodal-como')).toBeHidden();
  await page.evaluate(() => closeLoginModal()); await expect(page.locator('#lmodal-sobre')).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => openLoginModal('seg')); expect((await fecha())[0]).toBe('none');
});

// O que se vê a meio da saída: sem isto, uma janela podia ficar 200 ms à espera já invisível e o teste passava na mesma.
// «cedo»: fechar ainda a meio da entrada volta para trás, sem saltos nem ficar a subir
for (const tel of [false, true]) test('a meio da entrada e da saída vê-se mesmo o efeito em todas as janelas e menus (' + (tel ? 'telemóvel' : 'PC') + ')', async ({ page }) => {
  if (tel) await page.setViewportSize({ width: 384, height: 780 });
  const meio = async (abre, fecha, sel, dentro) => {
    for (const cedo of [false, true]) {
      const r = await page.evaluate(([abre, fecha, sel, dentro, cedo]) => {
        const no = () => document.querySelector(sel), cx = () => dentro ? no().querySelector(dentro) : no();
        const ver = () => { const m = no(), c = cx(), s = getComputedStyle(m); return { mostra: s.display !== 'none', o: +s.opacity * (c === m ? 1 : +getComputedStyle(c).opacity), y: c.getBoundingClientRect().top }; };
        const em = t => { ver(); const A = no().getAnimations({ subtree: true }).filter(a => a.playState !== 'finished'); A.forEach(a => { a.pause(); a.currentTime = t; }); return A; };
        (0, eval)(abre); const A = em(60), entra = ver(), nA = A.length; if (!cedo) A.forEach(a => a.finish()); const parado = ver();
        (0, eval)(fecha); const B = em(cedo ? 0 : 60), sai = ver(); B.forEach(a => a.finish());
        const dif = (a, b) => Math.abs(a.o - b.o) > 0.01 || Math.abs(a.y - b.y) > 0.5;
        return cedo ? { entra: nA > 0, sai: sai.mostra && sai.o > 0.02, salto: Math.abs(sai.o - entra.o) > 0.05 || Math.abs(sai.y - entra.y) > 3 } : { entra: nA > 0 && dif(entra, parado), sai: sai.mostra && sai.o > 0.02 && dif(sai, parado), salto: false };
      }, [abre, fecha, sel, dentro, cedo]);
      expect(r, sel + (cedo ? ' cedo' : '')).toEqual({ entra: true, sai: true, salto: false }); await expect(page.locator(sel)).toBeHidden();
    }
  };
  await openApp(page);
  for (const k of ['como', 'seg', 'sobre']) await meio(`openLoginModal('${k}')`, 'closeLoginModal()', '#lmodal-' + k, '.login-modal-card');
  await comCofre(page); await page.evaluate(() => { window.__avAskManual = true; });
  await meio('openModal()', 'closeModal(true)', '#modal-overlay', '.modal');
  await meio('openSettings()', 'closeSettings()', '#settings-overlay', '.modal');
  await meio("void avConfirm('Sim?')", 'avAskClose(false)', '#av-ask', '.av-auth-box');
  await meio('avAddMenu()', 'avAddClose()', '#av-add-pop', '');
});
