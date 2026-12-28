// Fotografias da app com um cofre de exemplo, para ver o aspeto antes de publicar.
//   npm run capturas -- inicio cofre entrada          telemóvel (384 px), escuro
//   npm run capturas -- cofre --claro --pc            tema claro, no PC
// Ecrãs: ver SEPARADORES e JANELAS, mais «entrada».
// Opções: --claro  --pc  --en  --apk (como na app Android)  --estilo=safira|onix|nordico|classico
// Ficam em test-results/capturas/ (uma imagem por ecrã e todas.png com tudo lado a lado).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'test-results/capturas');
const args = process.argv.slice(2), op = n => args.includes('--' + n);
const estilo = args.find(a => a.startsWith('--estilo='))?.split('=')[1];
const ecras = args.filter(a => !a.startsWith('--'));
if (!ecras.length) ecras.push('entrada', 'inicio', 'cofre', 'mais');
const SEPARADORES = { inicio: 'dashboard', cofre: 'vault', '2fa': 'totp', cartoes: 'cards', lojas: 'store', documentos: 'docs', notas: 'notes', pessoal: 'info', garantias: 'warranty', veiculos: 'vehicle', arquivo: 'archive', reciclagem: 'trash' };
const JANELAS = { mais: 'skMoreOpen', definicoes: 'openSettings', nova: 'openModal', aurora: 'auroraOpen' };
const estranhos = ecras.filter(e => e !== 'entrada' && !SEPARADORES[e] && !JANELAS[e]);
if (estranhos.length) { console.error(`Não conheço: ${estranhos.join(', ')}. Há: entrada, ${Object.keys({ ...SEPARADORES, ...JANELAS }).join(', ')}.`); process.exit(1); }

const porta = 4300 + (process.pid % 500);
const servidor = spawn(process.execPath, [join(root, 'tests/serve.mjs'), String(porta)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => servidor.stdout.once('data', r));
const NUVEM = '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(NUVEM) ? { executablePath: NUVEM } : {});
let erros = 0;
try {
  const [width, height] = op('pc') ? [1280, 800] : [384, 780];
  const page = await browser.newPage({ viewport: { width, height }, ...(op('pc') ? {} : { hasTouch: true, isMobile: true }) });
  page.on('pageerror', e => { erros++; console.error('Erro na página:', e.message); });
  if (op('apk')) {   // a mesma ponte falsa dos testes da app Android
    const s = readFileSync(join(root, 'tests/app-android.spec.mjs'), 'utf8'), i = s.indexOf('const fakeNative = ') + 19;
    await page.addInitScript('(' + s.slice(i, s.indexOf('// Conta cifrada pelo código Java')).trim().replace(/;$/, '') + ')();');
  }
  await page.addInitScript(estilo => {
    for (const [k, v] of Object.entries({ cv_welcomed: '1', av_tour_offered: '1', av_skin_intro: '2', av_onb_hide: '1' })) localStorage.setItem(k, v);
    if (estilo) localStorage.setItem('av_skin', estilo);
  }, estilo);
  await page.goto(`http://localhost:${porta}/index.html`);
  await page.waitForFunction(() => typeof submitOpenVault === 'function' && typeof AuroraBG !== 'undefined');
  await page.evaluate(async ({ claro, en }) => {
    startNewVault();
    document.getElementById('new-pw1').value = document.getElementById('new-pw2').value = 'exemplo-de-cofre-1234';
    await submitNewVault();
    ['Correio', 'Loja Exemplo', 'Banco Exemplo', 'Biblioteca', 'Ginásio', 'Fórum'].forEach((name, i) => vault.push({ id: 'v' + i, name, user: 'ana@exemplo.pt', pw: 'X9#kd83jZ!' + i, url: `https://${i}.example`, cat: 'outro', tags: [], fields: [], fav: i < 2 }));
    vaultFolders.push({ id: 'f1', name: 'Trabalho' });
    notes.push({ id: 'n1', title: 'Lista de compras', body: 'Leite, pão e fruta', updated: Date.now() });
    setTheme(claro ? 'light' : 'dark'); if (en) setLang('en'); setMotion('desligado'); renderAll();
  }, { claro: op('claro'), en: op('en') });
  await page.waitForTimeout(3000);   // a animação de abertura e o salto para o Início

  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  const feitas = [];
  for (const e of [...ecras].sort((a, b) => (a === 'entrada') - (b === 'entrada'))) {   // a entrada fecha o cofre: fica para o fim
    if (e === 'entrada') await page.evaluate(() => { hasUnsaved = false; lockApp(); });
    else {
      await page.evaluate(sep => { skMoreClose(); auroraClose(); document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open')); switchTab(sep); scrollTo(0, 0); }, SEPARADORES[e] || 'dashboard');
      if (JANELAS[e]) await page.evaluate(f => window[f](), JANELAS[e]);
    }
    await page.waitForTimeout(1200);
    const ficheiro = join(out, e + '.png'); await page.screenshot({ path: ficheiro }); feitas.push(ficheiro);
    const largura = await page.evaluate(() => document.documentElement.scrollWidth);
    if (largura > width) { erros++; console.error(`${e}: a página é mais larga do que o ecrã (${largura} > ${width}).`); }
  }
  const folha = await browser.newPage({ viewport: { width: feitas.length * (width + 8), height } });
  await folha.setContent('<body style="margin:0;display:flex;gap:8px;background:#888">' + feitas.map(f => `<img src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join(''), { waitUntil: 'load' });
  await folha.screenshot({ path: join(out, 'todas.png') });
  console.log(`${feitas.length} ecrã(s) em test-results/capturas/ — ver todas.png`);
} finally { await browser.close(); servidor.kill(); }
process.exit(erros ? 1 : 0);
