import { test, expect, openApp, createVault } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// v12.8: texto legível (contraste AA) nos estilos e temas onde já falhou — temas claros, o «Céu» (azul médio onde nem preto
// nem branco chegam a 4,5:1) e o «Esmeralda» escuro (vermelho sobre verde-escuro)
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const COMBOS = [
  ['classico', 'light', null], ['classico', 'light', 'ceu'], ['classico', 'dark', 'esmeralda'],
  ['safira', 'light', null], ['nordico', 'light', null], ['onix', 'light', null],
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
      vault.push({ id: 'a1', name: 'Gmail', cat: 'email', user: 'ana@gmail.com', pw: 'Xk9!fA2#pQ', url: 'gmail.com', fav: true });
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
        const r = await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations'] });
        return (r.violations[0] || { nodes: [] }).nodes.map(n => { const d = (n.any[0] || {}).data || {}; return n.target.join(' ') + ' ' + d.fgColor + '/' + d.bgColor + ' ' + d.contrastRatio; });
      }, js);
      v.forEach(x => found.push(js + ' → ' + x));
    }
    expect(found).toEqual([]);
  });
}
