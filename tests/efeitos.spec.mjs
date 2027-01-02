import { test, expect, openApp, createVault } from './fixtures.mjs';

// pára as animações e transições que estão a correr ao fim de «ms» e devolve a medida pedida nesse instante
const half = (page, ms, fn, arg) => page.evaluate(([ms, src, arg]) => {
  const mine = [];
  document.getAnimations().forEach(a => { const t = a.effect.getComputedTiming(); if (t.iterations === 1 && t.duration < 3000) { a.pause(); a.currentTime = ms; mine.push(a); } });
  const r = (0, eval)('(' + src + ')')(arg);
  mine.forEach(a => a.finish());
  return r;
}, [ms, fn.toString(), arg]);
const ACC = { id: 'f1', name: 'Conta de teste', user: 'ana', pw: 'Abc#12345xyz', cat: 'email', created: 1 };
async function open(page, motion = 'suave') {
  await openApp(page); await createVault(page);
  await page.evaluate(([m, a]) => { setMotion(m); vault.push(a); renderAll(); }, [motion, ACC]);
}

test.describe('Efeitos', () => {
  test('interruptor: um toque muda, a bolinha estica-se a meio e fica redonda no fim', async ({ page }) => {
    await open(page);
    await page.evaluate(() => openSettings());
    const knob = () => { const s = document.querySelector('.sw:has(#s-nudge-on)'), c = getComputedStyle(s, '::after'), l = parseFloat(c.getPropertyValue('--a')), r = parseFloat(c.getPropertyValue('--b')); return { w: s.clientWidth - l - r, h: s.clientHeight - 6, l }; };
    await page.locator('#s-nudge-on').scrollIntoViewIfNeeded();
    const a = await page.evaluate(knob); expect(a.w).toBe(a.h);
    const was = await page.evaluate(() => avNudgesOn()), box = await page.locator('.sw:has(#s-nudge-on)').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const m = await half(page, 120, knob); expect(m.w).toBeGreaterThan(m.h + 3);
    const b = await page.evaluate(knob); expect(b.w).toBe(b.h); expect(b.l).not.toBe(a.l);
    expect(await page.evaluate(() => avNudgesOn())).toBe(!was);
    await expect(page.locator(was ? '#s-nudge-off' : '#s-nudge-on')).toHaveAttribute('aria-pressed', 'true');
    // à direita do texto e com o texto do lado dele, não por baixo
    const t = await page.locator('#s-nudge-lbl').boundingBox(), s = await page.locator('.sw:has(#s-nudge-on)').boundingBox();
    expect(s.x).toBeGreaterThan(t.x + t.width);
    // segundo toque no mesmo sítio: volta atrás
    await page.mouse.click(s.x + s.width / 2, s.y + s.height / 2);
    expect(await page.evaluate(() => avNudgesOn())).toBe(was);
  });

  test('abas das Definições: a marca estica-se até à nova e assenta nela, para a frente e para trás', async ({ page }) => {
    await open(page);
    await page.evaluate(() => openSettings());
    const pos = () => { const p = document.querySelector('.settings-nav>.fx-pill'), c = getComputedStyle(p), i = p.getBoundingClientRect(), l = parseFloat(c.getPropertyValue('--a')), a = document.querySelector('.settings-nav-btn.active').getBoundingClientRect(); return { w: i.width - l - parseFloat(c.getPropertyValue('--b')), aw: a.width, dx: Math.abs(i.left + l - a.left) }; };
    await expect.poll(async () => (await page.evaluate(pos)).dx).toBeLessThan(1);
    for (const tab of ['dados', 'aspeto']) {
      await page.locator(`.settings-nav-btn[data-stab="${tab}"]`).click();
      const m = await half(page, 120, pos); expect(m.w).toBeGreaterThan(m.aw * 1.2);
      const f = await page.evaluate(pos); expect(f.dx).toBeLessThan(1); expect(Math.abs(f.w - f.aw)).toBeLessThan(1);
    }
  });

  test('Aspeto: a marca do Movimento parte de onde estava, mesmo com o painel redesenhado', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); });
    const pos = () => { const s = [...document.querySelectorAll('.sk-seg')].pop(), c = getComputedStyle(s.querySelector('.fx-pill')), a = s.querySelector('.on'); return { w: s.clientWidth - parseFloat(c.getPropertyValue('--a')) - parseFloat(c.getPropertyValue('--b')), aw: a.offsetWidth, dx: Math.abs(parseFloat(c.getPropertyValue('--a')) - a.offsetLeft) }; };
    await expect.poll(async () => (await page.evaluate(pos)).dx).toBeLessThan(1);
    await page.locator('.sk-seg [data-arg="completo"]').click();
    const m = await half(page, 120, pos); expect(m.w).toBeGreaterThan(m.aw * 1.2);
    expect((await page.evaluate(pos)).dx).toBeLessThan(1);
  });

  test('avisos de validades: é um interruptor e só liga depois de o aparelho autorizar', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { Notification.requestPermission = async () => window.RESP; Object.defineProperty(Notification, 'permission', { get: () => 'default' }); window.RESP = 'denied'; openSettings(); });
    await page.locator('#s-notif-on').click();
    await expect(page.locator('#toast')).toContainText('Permissão negada'); await expect(page.locator('#s-notif-off')).toHaveClass(/\bon\b/);
    await page.evaluate(() => { window.RESP = 'granted'; });
    await page.locator('#s-notif-on').click();
    await expect(page.locator('#s-notif-on')).toHaveClass(/\bon\b/); await expect(page.locator('#notif-state')).toHaveText('Ligados');
    await page.locator('#s-notif-off').click(); await expect(page.locator('#notif-state')).toHaveText('Desligados');
  });

  test('gerador: o número segue a barra, inclina-se com a velocidade e endireita-se', async ({ page }) => {
    await open(page);
    await page.evaluate(() => openPwGen());
    const tilt = await page.evaluate(async () => {
      const s = document.getElementById('pwgen-len'), set = v => { s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); };
      set(12); await new Promise(r => setTimeout(r, 20)); set(40); return document.querySelector('.fx-bub').style.rotate;
    });
    expect(parseFloat(tilt)).toBeLessThan(-5);
    await expect(page.locator('.fx-bub')).toHaveText('40');
    await expect.poll(() => page.evaluate(() => document.querySelector('.fx-bub').style.rotate)).toBe('0deg');
    await expect(page.locator('.fx-bub')).not.toHaveClass(/\bon\b/);
  });

  test('botão principal: inclina-se para o dedo (ou o rato), larga, e o toque conta na mesma', async ({ page }, testInfo) => {
    await open(page);
    await page.evaluate(() => openPwGen());
    const b = page.locator('#pwgen-overlay .btn-gold'), rot = () => b.evaluate(e => e.style.rotate);
    await b.hover(); await page.mouse.move(2, 2);   // espera que a janela acabe de entrar
    await expect(b).not.toHaveClass(/fx-mag/);
    const r = await b.boundingBox(), y = r.y + r.height / 2;
    if (testInfo.project.name === 'mobile') {
      const cdp = await page.context().newCDPSession(page), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await touch('touchStart', r.x + r.width - 6); expect(parseFloat(await rot())).toBeGreaterThan(0.5);
      await touch('touchEnd'); expect(await rot()).toBe('');
    } else {
      await page.mouse.move(r.x + r.width - 6, y); expect(parseFloat(await rot())).toBeGreaterThan(0.5);
      await page.mouse.move(r.x + 6, y); expect(parseFloat(await rot())).toBeLessThan(-0.5);
      await page.mouse.move(2, 2); expect(await rot()).toBe('');
      await b.click();
    }
    await expect(page.locator('#pwgen-overlay')).not.toHaveClass(/open/);
  });

  test('tarefa com percentagem: o botão passa a barra, enche com o progresso verdadeiro e volta a botão', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const b = document.createElement('button'); b.className = 'btn btn-gold'; b.id = 'zz'; b.textContent = 'Verificar'; b.style.cssText = 'position:fixed;left:20px;top:200px;width:220px;z-index:9999';
      document.body.appendChild(b); b.addEventListener('click', () => { window.W = waitBar(null, { text: 'A verificar…' }); });
    });
    await page.locator('#zz').click();
    await expect(page.locator('#zz')).not.toHaveClass(/fx-bar/);   // sem total conhecido não há percentagem inventada
    await page.evaluate(() => W.set(3, 10, 'n'));
    await expect(page.locator('#zz')).toHaveClass(/fx-bar/);
    expect(await page.evaluate(() => document.getElementById('zz').style.getPropertyValue('--p'))).toBe('30%');
    await expect(page.locator('.av-wait [role="progressbar"]')).toHaveAttribute('aria-valuenow', '30');
    await page.evaluate(() => W.end());
    await expect(page.locator('#zz')).not.toHaveClass(/fx-(un)?bar/);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('zz')).clipPath)).toBe('none');
  });

  test('favorito: a estrela enche ao marcar e esvazia ao tirar; ao reabrir está parada', async ({ page }) => {
    await open(page);
    await page.evaluate(() => avnOpen('f1'));
    const star = page.locator('#avn-sheet .fx-star'), btn = page.locator('#avn-sheet [data-arg="toggleFav"]');
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await btn.click();
    await expect(star).toHaveClass(/\bon\b.*\bgo\b/); await expect(btn).toHaveAttribute('aria-pressed', 'true');
    const y = () => new DOMMatrix(getComputedStyle(document.querySelector('.fx-star .fx-w')).transform).f;
    expect(await half(page, 200, y)).toBeGreaterThan(5); expect(await page.evaluate(y)).toBe(-6);
    await btn.click(); await expect(star).not.toHaveClass(/\bon\b/);
    await page.evaluate(() => { avnClose(); avnOpen('f1'); });
    await expect(star).not.toHaveClass(/\bgo\b/);
  });

  test('pesquisa: estica-se a partir da lupa e volta para ela', async ({ page, isMobile }) => {
    await open(page);
    if (!await page.locator('#tb-search-btn').isVisible()) { await expect(page.locator('#search-input')).toBeVisible(); return; }   // no computador o campo está sempre à vista
    await page.locator('#tb-search-btn').click();
    const clip = () => getComputedStyle(document.querySelector('.topbar .search-wrap')).clipPath;
    await expect(page.locator('#search-input')).toBeVisible();
    await page.evaluate(() => tbToggleSearch());
    expect(await half(page, 120, clip)).toMatch(/^inset\(0px \d/);
    await expect(page.locator('.topbar')).not.toHaveClass(/m-(out|search)/);
    await expect(page.locator('#search-input')).toBeHidden();
  });

  test('movimento desligado: tudo funciona e nada se mexe', async ({ page }) => {
    await open(page, 'desligado');
    await page.evaluate(() => { openPwGen(); const s = document.getElementById('pwgen-len'); s.value = 40; s.dispatchEvent(new Event('input', { bubbles: true })); });
    const b = page.locator('#pwgen-overlay .btn-gold'), r = await b.boundingBox();
    await page.mouse.move(r.x + r.width - 6, r.y + r.height / 2);
    expect(await b.evaluate(e => e.style.rotate)).toBe('');
    await page.evaluate(() => { document.getElementById('pwgen-overlay').classList.remove('open'); openSettings(); switchSettingsTab('dados'); });
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.evaluate(() => { closeSettings(); tbToggleSearch(); tbToggleSearch(); });
    await expect(page.locator('.topbar')).not.toHaveClass(/m-out/);
  });

  test('bloquear a meio de um efeito: nada fica pendurado', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { tbToggleSearch(); tbToggleSearch(); lockApp(); });
    await expect(page.locator('#lock-screen')).toBeVisible();
    await expect(page.locator('.topbar')).not.toHaveClass(/m-(out|search)/);
  });
});
