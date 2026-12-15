import { test, expect, openApp, createVault } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// v12.8: texto legível (contraste AA) nos estilos e temas onde já falhou — temas claros, o «Céu» (azul médio onde nem preto
// nem branco chegam a 4,5:1) e o «Esmeralda» escuro (vermelho sobre verde-escuro)
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const COMBOS = [
  ['classico', 'light', null], ['classico', 'light', 'ceu'], ['classico', 'dark', 'esmeralda'],
  ['safira', 'light', null], ['nordico', 'light', null], ['onix', 'light', null],
  ['safira', 'dark', null], ['onix', 'dark', null], ['nordico', 'dark', null], ['classico', 'dark', null],
];
const SCREENS = ['switchTab("dashboard")', 'switchTab("vault")', 'switchTab("docs")', 'openSettings();switchSettingsTab("aspeto")',
  'openSettings();switchSettingsTab("seguranca")', 'openSubModal()', 'openWifiManager()'];

for (const [skin, theme, preset] of COMBOS) {
  test(`contraste legível: ${skin} ${theme}${preset ? ' ' + preset : ''}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(([s, t]) => { localStorage.setItem('av_skin', s); localStorage.setItem('cv_theme_mode', t); localStorage.setItem('av_mode', 'complete'); localStorage.setItem('av_motion', 'desligado'); }, [skin, theme]);
    await openApp(page);
    await page.evaluate(AXE);
    await createVault(page);
    await page.evaluate(pr => {
      if (pr) applyThemePreset(pr);
      const now = Date.now(), iso = d => new Date(now + d * 864e5).toISOString().slice(0, 10);
      vault.push({ id: 'a1', name: 'Gmail', cat: 'email', user: 'ana@gmail.com', pw: 'Xk9!fA2#pQ', url: 'gmail.com', fav: true },
        { id: 'a2', name: 'Revolut', cat: 'banco', user: 'a', pw: '123456' }, { id: 'a3', name: 'Trade', cat: 'banco', user: 'a', pw: '123456' });   // etiquetas «fracas/repetidas»
      documents.push({ id: 'd1', title: 'CC', cat: 'pessoal', expiry: iso(20) });
      wifiNets.push({ id: 'w1', name: 'Casa', ssid: 'Casa', pw: 'x', sec: 'WPA' });
      subscriptions.push({ id: 'u1', name: 'Netflix', amount: 9.99, cycle: 'monthly', renewDay: String(new Date(now + 2 * 864e5).getDate()) });
      renderAll();
    }, preset);
    const found = [];
    for (const js of SCREENS) {
      const v = await page.evaluate(async js => {
        document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open'));
        (0, eval)(js);
        await new Promise(r => setTimeout(r, 300));
        // também os casos que o axe deixa «por decidir» (fundo semitransparente) mas cuja razão já calculou
        const r = await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations', 'incomplete'] });
        const nodes = [...(r.violations[0] || { nodes: [] }).nodes, ...((r.incomplete || []).find(v => v.id === 'color-contrast') || { nodes: [] }).nodes];
        // quando o axe não consegue (imagem de fundo por trás), calcula-se: camadas de fundo semitransparentes sobre o --bg do tema
        const rgba = c => { let m = c.match(/^rgba?\(([^)]+)\)/); if (m) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; }
          m = c.match(/^color\(srgb ([^)]+)\)/); if (m) { const v = m[1].split(/[\s/]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]; } return null; };
        const over = (top, bot) => [0, 1, 2].map(i => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
        const lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const base = rgba(getComputedStyle(document.body).backgroundColor) || [0, 0, 0, 1];
        const pageBg = (() => { const h = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().match(/^#([0-9a-f]{6})$/i);
          return h ? [0, 2, 4].map(i => parseInt(h[1].substr(i, 2), 16)).concat(1) : base; })();
        const manual = el => {
          const cs = getComputedStyle(el), fg = rgba(cs.color), fill = rgba(cs.webkitTextFillColor || '');
          if (!fg || fg[3] === 0 || (fill && fill[3] === 0)) return 99;          // texto pintado com o fundo (logótipo)
          // só etiquetas com fundo translúcido próprio («3 fracas», «EMAIL»…) e fora de janelas: o resto não se calcula bem à mão
          const own = rgba(cs.backgroundColor);
          if (!own || own[3] <= 0 || own[3] >= 1 || el.closest('.modal-overlay')) return 99;
          const layers = [];
          for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
            const s = getComputedStyle(e);
            if (s.backgroundImage !== 'none' && !e.matches('#app,.app-main,.content,main')) return 99;   // degradê/imagem: não dá para calcular
            const c = rgba(s.backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
          }
          let bg = pageBg; for (const l of layers.reverse()) bg = over(l, bg);
          return Math.round(ratio(over(fg, bg), bg) * 100) / 100;
        };
        return nodes.map(n => { const d = (n.any[0] || {}).data || {}, el = document.querySelector(n.target[0]);
            const r = d.contrastRatio || (el && el.textContent.trim() ? manual(el) : 99);
            return { n, d, r, need: parseFloat(d.expectedContrastRatio) || 4.5 }; })
          .filter(x => x.r < x.need)
          .map(({ n, d, r }) => n.target.join(' ') + ' ' + (d.fgColor || '') + '/' + (d.bgColor || 'calculado') + ' ' + r);
      }, js);
      v.forEach(x => found.push(js + ' → ' + x));
    }
    expect(found).toEqual([]);
  });
}
