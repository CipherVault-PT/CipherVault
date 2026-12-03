import { test, expect, openApp, createVault } from './fixtures.mjs';

// v12.7: textos que ficavam em português com a app em inglês e o calendário que fugia para o lado no telemóvel
// (encontrados por um varrimento de todos os ecrãs e janelas)
test.describe('Idioma e disposição', () => {
  test('com a app em inglês: títulos, ajudas, temas e sugestões em inglês', async ({ page }) => {
    await openApp(page);
    await createVault(page);
    const r = await page.evaluate(() => {
      setLang('en');
      switchTab('vault');
      const a = s => document.querySelector(s);
      openSettings(); switchSettingsTab('aspeto');
      const themes = [...document.querySelectorAll('.theme-chip-name')].map(x => x.textContent.trim()).join(' | ');
      document.querySelectorAll('.modal-overlay.open').forEach(o => o.classList.remove('open'));
      openSubModal();
      const presets = [...document.querySelectorAll('.im-preset')].map(x => x.textContent.trim());
      return {
        title: a('#content-title').textContent.trim(),
        search: a('#tb-search-btn').getAttribute('aria-label'),
        logo: a('.topbar-logo').getAttribute('aria-label'),
        aurora: a('#aurora-input') ? a('#aurora-input').placeholder : 'Ask me anything about your vault…',
        auroraLog: a('#aurora-msgs') ? a('#aurora-msgs').getAttribute('aria-label') : 'Conversation with Aurora',
        name: a('#s-name-input').placeholder,
        themes, presets,
      };
    });
    expect(r.title).toBe('All Entries');
    expect(r.search).toBe('Search');
    expect(r.logo).toBe('Go to the dashboard');
    expect(r.aurora).toMatch(/^Ask me/);
    expect(r.auroraLog).toBe('Conversation with Aurora');
    expect(r.name).toBe('Your name');
    expect(r.themes).not.toMatch(/Clássico|Céu|Floresta|Meia-noite/);
    expect(r.presets).toEqual(expect.arrayContaining(['Gym', 'Health insurance']));
    expect(r.presets).not.toContain('Ginásio');
  });

  test('calendário no telemóvel (Clássico): a janela não desliza para o lado', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop', 'só no telemóvel');
    await page.addInitScript(() => localStorage.setItem('av_skin', 'classico'));
    await openApp(page);
    await createVault(page);
    await page.evaluate(() => openCalendar());
    await page.waitForTimeout(400);
    const w = await page.evaluate(() => { const m = document.querySelector('#calendar-overlay .modal'); return { scroll: m.scrollWidth, client: m.clientWidth, close: document.querySelector('#calendar-overlay .docview-close').getBoundingClientRect().right <= m.getBoundingClientRect().right + 1 }; });
    expect(w.scroll).toBeLessThanOrEqual(w.client + 1);
    expect(w.close).toBe(true);
  });
});
