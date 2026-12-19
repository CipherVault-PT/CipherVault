import { readFileSync, statSync } from 'node:fs';
import { test, expect, openApp, createVault } from './fixtures.mjs';

// v13.14 — «20/20»: desempenho, tokens de cor e estilos fora do HTML (o que a auditoria técnica mede)
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
// declarações (propriedade, valor) de uma folha de estilo, fora de url(...)
function decls(css) {
  const out = [];
  for (const m of noComments(css).matchAll(/\{([^{}]*)\}/g)) {
    let cur = '', dep = 0;
    for (const ch of m[1] + ';') {
      if (ch === '(') dep++;
      if (ch === ')') dep--;
      if (ch === ';' && dep === 0) { const i = cur.indexOf(':'); if (i > 0) out.push([cur.slice(0, i).trim(), cur.slice(i + 1).trim()]); cur = ''; } else cur += ch;
    }
  }
  return out;
}
const SHEETS = ['styles.css', 'skin.css', 'utilities.css'];

test.describe('qualidade técnica', () => {
  test('nenhuma transição anima propriedades de layout (só transform, opacidade, cor, clip-path; acordeões pela grelha)', () => {
    const LAYOUT = /\b(width|height|max-height|min-height|top|left|right|bottom|margin[\w-]*|padding[\w-]*|inset|font-size|flex-basis)\b/;
    const bad = [];
    for (const f of SHEETS) for (const [p, v] of decls(read(f))) {
      if (p !== 'transition' && p !== 'transition-property') continue;
      const props = v.split(',').map(x => x.trim().split(/\s+/)[0]);
      for (const x of props) if (LAYOUT.test(x)) bad.push(f + ': ' + p + ':' + v);
    }
    // a única exceção: o tamanho do foco da visita guiada (elemento fixo, isolado, sem filhos em fluxo)
    expect(bad.filter(b => !/^styles\.css: transition:transform \.55s[^;]*width \.55s/.test(b))).toEqual([]);
  });

  test('cores só por tokens: nenhuma cor escrita à mão fora das definições (--x:…) e das máscaras', () => {
    const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/;
    const bad = [];
    for (const f of SHEETS) for (const [p, v] of decls(read(f))) {
      if (p.startsWith('--') || /^(-webkit-)?mask(-image)?$/.test(p)) continue;
      if (COLOR.test(v.replace(/url\([^)]*\)/g, ''))) bad.push(f + ': ' + p + ':' + v);
    }
    expect(bad).toEqual([]);
  });

  test('estilos em linha no index.html: só estado (display) e exceções contadas; as classes utilitárias existem todas', () => {
    const html = read('index.html'), util = read('utilities.css');
    expect((html.match(/\sstyle="/g) || []).length).toBeLessThanOrEqual(148);
    const defined = new Set([...util.matchAll(/^\.(u-[\w-]+)\{/gm)].map(m => m[1]));
    const used = new Set([...html.matchAll(/\sclass="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)).filter(c => c.startsWith('u-')));
    expect([...used].filter(c => !defined.has(c))).toEqual([]);
    expect([...defined].filter(c => !used.has(c))).toEqual([]);
    expect(html).toMatch(/<link rel="stylesheet" href="utilities\.css\?v=[\d.]+">/);
  });

  test('o browser carrega o código minificado e as fotos do fundo estão comprimidas', async ({ page }) => {
    await openApp(page);
    expect(await page.evaluate(() => [...document.scripts].map(s => s.getAttribute('src')).filter(Boolean).some(s => s.startsWith('app.min.js?v=')))).toBe(true);
    expect(statSync(new URL('../app.min.js', import.meta.url)).size).toBeLessThan(statSync(new URL('../app.js', import.meta.url)).size * 0.9);
    expect(statSync(new URL('../img/aurora-l.webp', import.meta.url)).size).toBeLessThan(160 * 1024);
    expect(statSync(new URL('../img/aurora-p.webp', import.meta.url)).size).toBeLessThan(130 * 1024);
  });
});

test.describe('comportamento depois da troca para transform/clip-path', () => {
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => { avSetMode('full'); for (let i = 0; i < 3; i++) vault.push({ id: 'q' + i, name: 'Conta ' + i, pw: 'x' + i, cat: 'outro', fav: true, created: Date.now(), updated: Date.now() }); renderAll(); switchTab('dashboard'); });
  });

  test('cartões do Início: fechados ficam só com o cabeçalho; abertos mostram o conteúdo todo', async ({ page }) => {
    const card = page.locator('#dcard-cats');
    const geo = () => card.evaluate(c => ({ card: Math.round(c.getBoundingClientRect().height), head: Math.round(c.querySelector('.dcard-head').getBoundingClientRect().height), body: Math.round(c.querySelector('.dcard-body').getBoundingClientRect().height), inner: Math.round(c.querySelector('.dcard-inner').scrollHeight) }));
    if (await card.evaluate(c => c.classList.contains('open'))) await card.locator('.dcard-head').click();
    await expect.poll(async () => (await geo()).body).toBe(0);
    await card.locator('.dcard-head').click();
    await expect.poll(async () => { const g = await geo(); return g.body > 0 && g.body === g.inner; }).toBe(true);
  });

  test('barra de força: mostra a parte certa sem mexer na largura (clip-path)', async ({ page }) => {
    await page.evaluate(() => openModal());
    await page.locator('#f-pw').fill('Kx9!mQ2#vL7$wR4@');
    await page.locator('#f-pw').dispatchEvent('input');
    const r = await page.locator('#pw-strength-bar').evaluate(b => ({ w: b.style.getPropertyValue('--w'), full: Math.round(b.getBoundingClientRect().width) === Math.round(b.parentElement.getBoundingClientRect().width), clip: getComputedStyle(b).clipPath }));
    expect(r.w).toBe('100%');
    expect(r.full).toBe(true);
    expect(r.clip).toMatch(/^inset\(/);
  });

  test('texto de perigo segue o tema por token (claro: vermelho escuro legível)', async ({ page }) => {
    await page.evaluate(() => { const d = document.createElement('div'); d.className = 'av-field-err'; d.id = 'zz-err'; d.textContent = 'x'; document.body.appendChild(d); setTheme('dark'); });
    const dark = await page.locator('#zz-err').evaluate(e => getComputedStyle(e).color);
    await page.evaluate(() => setTheme('light'));
    const light = await page.locator('#zz-err').evaluate(e => getComputedStyle(e).color);
    expect(dark).toBe('rgb(255, 138, 138)');
    expect(light).toBe('rgb(180, 35, 24)');
  });
});

test('a novidade do aspeto não tapa uma mensagem que já está à vista (fica para a próxima vez)', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { localStorage.setItem('av_skin', 'safira'); localStorage.removeItem('av_skin_intro'); toast('Partilha recusada: nada foi guardado'); skIntro(); });
  await page.waitForTimeout(2000);
  await expect(page.locator('#toast')).toHaveText('Partilha recusada: nada foi guardado');
  expect(await page.evaluate(() => localStorage.getItem('av_skin_intro'))).toBe('');
  // sem nada à vista, aparece como antes
  await page.evaluate(() => { document.getElementById('toast').classList.remove('show'); skIntro(); });
  await expect(page.locator('#toast')).toContainText('Safira & Platina');
});

test.describe('v13.15 — estrutura interna', () => {
  test('nenhuma parte da app substitui funções de outra: as extensões são ganchos declarados', () => {
    const src = read('app.js');
    const declared = new Set([...src.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]));
    const reassigned = [...src.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\b/g)].map(m => m[1]).filter(n => declared.has(n));
    expect(reassigned).toEqual([]);
  });

  test('ganchos: «antes» pode tratar a chamada, «depois» trocar o resultado, «no fim» corre mesmo com erro — pela ordem certa', async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(() => {
      const log = [];
      window.zzCore = function (x) { log.push('core:' + x); if (x === 'erro') throw new Error('x'); return x + '!'; };
      window.zz = function () { return avHooked('zz', zzCore, this, arguments); };
      avHook('zz', 'before', () => log.push('b1'));
      avHook('zz', 'after', ctx => { log.push('a1'); });
      avHook('zz', 'before', ctx => { log.push('b2'); if (ctx.args[0] === 'atalho') { ctx.skip = true; ctx.result = 'tratado'; } });
      avHook('zz', 'after', ctx => { log.push('a2'); if (ctx.result === 'ok!') ctx.result = 'OK!'; });
      avHook('zz', 'finally', () => log.push('fim'));
      const out = [zz('ok'), log.splice(0).join(','), zz('atalho'), log.splice(0).join(',')];
      try { zz('erro'); } catch (e) { out.push('erro'); }
      out.push(log.splice(0).join(','));
      return out;
    });
    expect(r).toEqual(['OK!', 'b2,b1,core:ok,a1,a2,fim', 'tratado', 'b2,a2,fim', 'erro', 'b2,b1,core:erro,fim']);
  });

  test('menos !important: só ficam os que fazem diferença ou protegem estados que o JavaScript controla', () => {
    const n = SHEETS.reduce((s, f) => s + (noComments(read(f)).match(/!\s*important/g) || []).length, 0);
    expect(n).toBeLessThanOrEqual(221);
  });

  test('envios para o Drive fazem fila: um de cada vez, pela ordem', async ({ page }) => {
    await openApp(page);
    const order = await page.evaluate(async () => {
      const log = []; const real = driveUploadNow;
      driveUploadNow = async j => { log.push('início ' + j); await new Promise(r => setTimeout(r, 40)); log.push('fim ' + j); return j; };
      const lvg = window.localVaultGet; window.localVaultGet = async () => null;
      await Promise.all([driveSafeUpload('A', false), driveSafeUpload('B', false)]);
      driveUploadNow = real; window.localVaultGet = lvg;
      return log;
    });
    expect(order).toEqual(['início A', 'fim A', 'início B', 'fim B']);
  });
});

test('arranque sem avisos nem erros na consola (PT e EN), também depois de abrir o cofre', async ({ page }) => {
  const msgs = [];
  page.on('console', m => { if (['warning', 'error'].includes(m.type()) && !/service ?worker|sw\.js|favicon/i.test(m.text())) msgs.push(m.type() + ': ' + m.text().split('\n')[0]); });
  await openApp(page);
  await createVault(page);
  await page.evaluate(() => { switchTab('cards'); setLang('en'); switchTab('dashboard'); setLang('pt'); });
  await page.reload();
  await page.waitForFunction(() => typeof submitOpenVault === 'function');
  await page.evaluate(() => setLang('en'));
  await page.reload();
  await page.waitForFunction(() => typeof submitOpenVault === 'function');
  await page.waitForTimeout(300);
  expect(msgs).toEqual([]);
});
