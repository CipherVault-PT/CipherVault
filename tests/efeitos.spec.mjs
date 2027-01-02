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
async function open(page) {
  await openApp(page); await createVault(page);
  await page.evaluate(a => { vault.push(a); renderAll(); }, ACC);
}

test.describe('Efeitos', () => {
  test('interruptor: um toque muda, a bolinha estica-se a meio e fica redonda no fim', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('aurora'); });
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

  test('tempos de bloqueio: a marca estica-se até à escolha nova e assenta nela, para a frente e para trás', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('entrar'); });
    const pos = () => { const s = document.querySelector('[data-sec="bloqueio"] .s-seg'), c = getComputedStyle(s.querySelector('.fx-pill')), a = s.querySelector('button.active'), l = parseFloat(c.getPropertyValue('--a')); return { w: s.clientWidth - l - parseFloat(c.getPropertyValue('--b')), aw: a.offsetWidth, dx: Math.abs(l - a.offsetLeft) }; };
    await expect.poll(async () => (await page.evaluate(pos)).dx).toBeLessThan(1);
    for (const id of ['bg-300', 'bg-0']) {
      await page.locator('#' + id).click();
      const m = await half(page, 120, pos); expect(m.w).toBeGreaterThan(m.aw * 1.2);
      const f = await page.evaluate(pos); expect(f.dx).toBeLessThan(1); expect(Math.abs(f.w - f.aw)).toBeLessThan(1);
    }
    // a deslizar tem a mesma forma do botão parado: antes ficava quadrada a meio
    for (const [aba, q] of [['entrar', '#bg-15'], ['aspeto', '#s-lang-pt']]) {
      const r = await page.evaluate(([aba, q]) => { switchSettingsTab(aba); const b = document.querySelector(q), p = b.parentElement.querySelector('.fx-pill'); return [getComputedStyle(b).borderRadius, /round ([^)]+)\)/.exec(getComputedStyle(p).clipPath)?.[1]]; }, [aba, q]);
      expect(r[1], aba).toBe(r[0]); expect(parseFloat(r[0])).toBeGreaterThan(0);
    }
    await page.evaluate(() => switchSettingsTab('entrar'));
    await page.locator('#to-10').click(); await expect(page.locator('#bg-0')).toHaveClass(/active/);   // escolher um não apaga o outro
  });

  test('Aspeto: a marca do modo parte de onde estava, mesmo com o painel redesenhado', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); });
    const pos = () => { const s = document.querySelector('#sk-settings .sk-seg'), c = getComputedStyle(s.querySelector('.fx-pill')), a = s.querySelector('.on'); return { w: s.clientWidth - parseFloat(c.getPropertyValue('--a')) - parseFloat(c.getPropertyValue('--b')), aw: a.offsetWidth, dx: Math.abs(parseFloat(c.getPropertyValue('--a')) - a.offsetLeft) }; };
    await expect.poll(async () => (await page.evaluate(pos)).dx).toBeLessThan(1);
    // o modo muda um instante depois do toque (alastra a partir do botão): mede-se no momento em que o painel é redesenhado, não logo a seguir ao clique
    await page.evaluate(() => { window.__novo = new Promise(ok => new MutationObserver((_, o) => { o.disconnect(); document.getAnimations(); const L = document.querySelector('#sk-settings .sk-seg .fx-pill').getAnimations(); L.forEach(a => a.pause()); ok(L.length); }).observe(document.getElementById('sk-settings'), { childList: true })); });
    await page.locator('.sk-seg [data-arg="light"]').click();
    expect(await page.evaluate(() => window.__novo)).toBeGreaterThan(0);
    const m = await half(page, 120, pos); expect(m.w).toBeGreaterThan(m.aw * 1.2);
    expect((await page.evaluate(pos)).dx).toBeLessThan(1);
  });

  test('avisos de validades: é um interruptor e só liga depois de o aparelho autorizar', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { Notification.requestPermission = async () => window.RESP; Object.defineProperty(Notification, 'permission', { get: () => 'default' }); window.RESP = 'denied'; openSettings(); switchSettingsTab('avisos'); });
    await page.locator('#s-notif-on').click();
    await expect(page.locator('#toast')).toContainText('Permissão negada'); await expect(page.locator('#s-notif-off')).toHaveClass(/\bon\b/);
    await page.evaluate(() => { window.RESP = 'granted'; });
    await page.locator('#s-notif-on').click();
    await expect(page.locator('#s-notif-on')).toHaveClass(/\bon\b/);
    await page.locator('#s-notif-off').click(); await expect(page.locator('#s-notif-off')).toHaveClass(/\bon\b/);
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

  test('menos animações pedidas ao aparelho: tudo funciona e nada se mexe', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.evaluate(() => { openPwGen(); const s = document.getElementById('pwgen-len'); s.value = 40; s.dispatchEvent(new Event('input', { bubbles: true })); });
    const b = page.locator('#pwgen-overlay .btn-gold'), r = await b.boundingBox();
    await page.mouse.move(r.x + r.width - 6, r.y + r.height / 2);
    expect(await b.evaluate(e => e.style.rotate)).toBe('');
    await page.evaluate(() => { document.getElementById('pwgen-overlay').classList.remove('open'); openSettings(); switchSettingsTab('dados'); });
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.evaluate(() => { closeSettings(); tbToggleSearch(); tbToggleSearch(); });
    await expect(page.locator('.tb-find')).toHaveCount(0);
  });

  test('bloquear a meio de um efeito: nada fica pendurado', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { tbToggleSearch(); tbToggleSearch(); lockApp(); });
    await expect(page.locator('#lock-screen')).toBeVisible();
    await expect(page.locator('.tb-find, .tb-find-dim')).toHaveCount(0);
  });
});

test.describe('Efeitos do segundo vídeo', () => {
  test('modo claro: alastra a partir do botão e fica tudo limpo no fim', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); });
    await page.locator('.sk-seg [data-arg="light"]').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('fx-wipe'))).toBe(false);
    await expect(page.locator('.sk-seg [data-arg="light"]')).toHaveAttribute('aria-pressed', 'true');
    // só a página inteira entra no efeito: as barras não passam para a frente da janela
    const layers = await page.evaluate(async () => {
      if (!document.startViewTransition) return ['root'];
      AVM.tap = document.querySelector('.sk-seg [data-arg="dark"]'); AVM.tapT = performance.now(); skModeTap('dark'); await FX.vt.ready;
      const l = [...new Set(document.getAnimations().map(a => a.effect.pseudoElement || '').filter(x => x.includes('view-transition')).map(x => x.match(/\((.*)\)/)[1]))];
      await FX.vt.finished; skModeTap('light'); return l;
    });
    expect(layers).toEqual(['root']);
    await expect.poll(() => page.evaluate(() => [currentTheme, document.documentElement.classList.contains('fx-wipe')])).toEqual(['light', false]);
    // tocar no que já está escolhido não faz nada
    await page.locator('.sk-seg [data-arg="light"]').click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('fx-wipe'))).toBe(false);
  });

  test('totais das subscrições: rolam ao mudar, o texto é sempre o certo, e sem mudança ficam quietos', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { subscriptions.push({ id: 'r', name: 'Y', amount: 1, cycle: 'monthly', renewDay: '1' }); openSubsScreen(); }); await page.waitForTimeout(1300);
    const mes = page.locator('#subsscreen-overlay .subs-total-num').first();
    await page.evaluate(() => { subscriptions.push({ id: 's', name: 'X', amount: 11.5, cycle: 'monthly', renewDay: '1' }); renderSubs(); });
    expect(await mes.textContent()).toBe('12,50\u00a0€'); expect(await mes.locator('.fx-d').count()).toBeGreaterThan(0);
    await page.evaluate(() => renderSubs()); expect(await mes.textContent()).toBe('12,50\u00a0€');   // redesenhar a meio não estraga nada
    await page.waitForTimeout(1300); await page.evaluate(() => renderSubs()); await expect(mes.locator('.fx-d')).toHaveCount(0);
    await page.evaluate(() => lockApp()); expect(await page.evaluate(() => Object.keys(FX.num).length)).toBe(0);
  });

  test('mostrar a palavra-passe: forma-se e acaba certa; esconder a meio esconde mesmo', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { avPwGate = f => f(); avnOpen('f1'); });
    const pw = page.locator('#avn-pw'), eye = page.locator('#avn-sheet [data-act="avnPw"]');
    await eye.click(); await expect(pw).toHaveText('Abc#12345xyz'); await page.waitForTimeout(500); await expect(pw).toHaveText('Abc#12345xyz');
    await eye.click(); await expect(pw).toHaveText('••••••••••');
    await page.evaluate(() => { avnPw('f1'); requestAnimationFrame(() => avnPw('f1')); }); await page.waitForTimeout(600); await expect(pw).toHaveText('••••••••••');
  });

  test('apagar uma conta: a linha fecha-se no sítio, sem ids nem botões, e desaparece', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { vault.push({ id: 'f2', name: 'Outra', pw: 'x', cat: 'outro', created: 1 }); renderAll(); switchTab('vault'); });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => { deleteEntry('f1'); const g = document.querySelector('.fx-gone'); return g && [g.id, g.querySelectorAll('[id],[data-act]').length, g.getAttribute('aria-hidden')]; });
    expect(r).toEqual(['', 0, 'true']);
    await expect(page.locator('.fx-gone')).toHaveCount(0); await expect(page.locator('#cards-grid .entry-card')).toHaveCount(1);
    expect(await page.evaluate(() => { deleteEntry('f2'); lockApp(); return document.querySelectorAll('.fx-gone').length; })).toBe(0);
  });

  test('menos animações pedidas ao aparelho: nada disto se mexe', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const r = await page.evaluate(() => { avPwGate = f => f(); avnOpen('f1'); avnPw('f1'); const a = document.getElementById('avn-pw').textContent; skModeTap('light'); switchTab('vault'); deleteEntry('f1'); return [a, document.documentElement.dataset.theme, document.querySelectorAll('.fx-gone,.fx-d').length]; });
    expect(r).toEqual(['Abc#12345xyz', 'light', 0]);
  });
});

test.describe('Efeitos ao pormenor (13.34)', () => {
  test('apagar uma conta: a linha dobra-se no aspeto dela e as de baixo partem do sítio onde estavam', async ({ page }) => {
    await open(page); await page.setViewportSize({ width: 384, height: 780 });
    await page.evaluate(() => { ['g2', 'g3', 'g4'].forEach((id, i) => vault.push({ id, name: 'Conta ' + i, pw: 'x' + id, cat: 'outro', created: 1 })); renderAll(); switchTab('vault'); }); await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const top = id => document.getElementById('card-' + id).getBoundingClientRect(), a = top('g2'), b = top('g3'); deleteEntry('g2');
      const g = document.querySelector('.fx-gone'), q = g.getBoundingClientRect(), anda = document.getElementById('card-g3').getAnimations().length, dobra = g.getAnimations().flatMap(x => x.effect.getKeyframes()).some(k => /rotateX/.test(k.transform));
      return { fantasma: Math.abs(q.top - a.top) + Math.abs(q.height - a.height), salto: Math.abs(top('g3').top - b.top), anda, dobra };
    });
    expect(r.fantasma).toBeLessThan(2); expect(r.salto).toBeLessThan(2); expect(r.anda).toBeGreaterThan(0); expect(r.dobra).toBe(true);
    await expect(page.locator('.fx-gone')).toHaveCount(0);
  });

  test('números: passam por todos os algarismos do meio e, a descer, andam ao contrário', async ({ page }) => {
    await open(page);
    const r = await page.evaluate(async () => {
      const b = document.createElement('b'), faz = v => { b.textContent = v; fxNum(b, 'zz', v); return [b.textContent, [...b.querySelectorAll('.fx-d')].map(x => x.dataset.o.split('\n').join('')), !!b.querySelector('.dn')]; }; document.body.append(b);
      faz('5'); const sobe = faz('8'), desce = faz('6'); await new Promise(r => setTimeout(r, 1300)); return [sobe, desce, b.innerHTML];
    });
    expect(r).toEqual([['8', ['5678'], false], ['6', ['678'], true], '6']);
  });

  test('visto ao copiar: círculo e visto desenhados, e o botão fica como estava', async ({ page }) => {
    await open(page); await page.evaluate(() => switchTab('vault'));
    const b = page.locator('#cards-grid .entry-card button').first(), antes = await b.innerHTML();
    await b.evaluate(e => { avOk(e); avOk(e); }); await expect(b.locator('.fx-ck')).toHaveCount(1); await expect(b.locator('.fx-ck')).toBeVisible();
    await expect(b.locator('.fx-ck')).toHaveCount(0); expect(await b.innerHTML()).toBe(antes);
  });

  test('tinta: todas as imagens têm os mesmos pontos (senão o browser não as liga) e a última tapa o ecrã todo', async ({ page }) => {
    await open(page);
    const r = await page.evaluate(() => {
      const k = fxInk(60, 300, 384, 780).map(x => x.clipPath), c = document.createElement('canvas').getContext('2d'), p = new Path2D(k.at(-1).slice(6, -2));
      return { formas: new Set(k.map(x => x.replace(/[^MCZ]/g, ''))).size, erros: k.some(x => /NaN|Infinity/.test(x)), cantos: [[1, 1], [383, 1], [1, 779], [383, 779], [192, 390]].map(([x, y]) => c.isPointInPath(p, x, y)) };
    });
    expect(r).toEqual({ formas: 1, erros: false, cantos: [true, true, true, true, true] });
  });

  test('botão que segue o dedo: o conteúdo volta ao que era antes de qualquer ação lhe mexer', async ({ page }) => {
    await open(page); await page.evaluate(() => openPwGen());
    const r = await page.evaluate(() => {
      const b = document.querySelector('#pwgen-overlay .btn-gold'), h = b.innerHTML, q = b.getBoundingClientRect(), o = { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: q.right - 8, clientY: q.top + 8 };
      b.dispatchEvent(new PointerEvent('pointerdown', o)); const meio = [!!b.querySelector('.fx-in'), b.textContent]; b.dispatchEvent(new PointerEvent('pointerup', o));
      let visto; b.addEventListener('click', e => { visto = b.innerHTML; e.stopImmediatePropagation(); }, { capture: true, once: true }); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); return [meio[0], meio[1] === b.textContent, visto === h];
    });
    expect(r).toEqual([true, true, true]);
  });
});

test.describe('com o dedo', () => {
  test.use({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true });
  test('mudar de tema, deslizar entre separadores e voltar a mudar: a app nunca fica presa debaixo de uma transição', async ({ page }) => {
    await openApp(page); await createVault(page);
    test.skip(!await page.evaluate(() => !!document.startViewTransition), 'este browser não tem transições de ecrã');
    const tema = async s => { await page.evaluate(() => { openSettings(); switchSettingsTab('aspeto'); }); await page.waitForTimeout(450); await page.locator(`.sk-opt[data-arg="${s}"]`).tap(); await expect.poll(() => page.evaluate(() => avSkin())).toBe(s); };
    const presa = () => page.evaluate(() => document.getAnimations().filter(a => /view-transition/.test(a.effect?.pseudoElement || '')).length);
    await page.evaluate(() => switchTab('vault')); await tema('nordico'); await expect.poll(presa, { timeout: 4000 }).toBe(0); await page.evaluate(() => closeSettings()); await page.waitForTimeout(400);
    // o dedo arrasta a página do Cofre para o separador ao lado: a tinta do tema não pode voltar
    const cdp = await page.context().newCDPSession(page), dedo = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 500 }] });
    await dedo('touchStart', 330); for (const x of [310, 280, 240, 200, 160]) { await dedo('touchMove', x); await page.waitForTimeout(40); }
    expect(await page.evaluate(() => document.getAnimations().filter(a => /view-transition/.test(a.effect?.pseudoElement || '') && a.effect.getKeyframes().some(k => /path/.test(k.clipPath || ''))).length)).toBe(0);
    await dedo('touchEnd', 160); await expect.poll(presa, { timeout: 4000 }).toBe(0);
    for (const s of ['onix', 'nordico']) { await tema(s); await expect.poll(presa, { timeout: 4000 }).toBe(0); await page.locator('#settings-x').tap(); await expect(page.locator('#settings-overlay')).not.toHaveClass(/open/); }
  });

  test('uma transição que não acaba sai sozinha: a app volta a responder', async ({ page }) => {
    await openApp(page); await createVault(page);
    test.skip(!await page.evaluate(() => !!document.startViewTransition), 'este browser não tem transições de ecrã');
    const r = await page.evaluate(async () => {
      const t = avVTGuard(document.startViewTransition(() => {}), 700); await t.ready;
      document.getAnimations().filter(a => /view-transition/.test(a.effect?.pseudoElement || '')).forEach(a => a.pause());
      const t0 = performance.now(), fim = await Promise.race([t.finished.then(() => true), new Promise(x => setTimeout(() => x(false), 4000))]); return [fim, performance.now() - t0 < 2500];
    });
    expect(r).toEqual([true, true]);
  });
});
