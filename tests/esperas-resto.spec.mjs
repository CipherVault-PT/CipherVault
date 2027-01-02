import { test, expect, openApp, createVault } from './fixtures.mjs';
import { statSync } from 'node:fs';

// Esperas fora do Drive: fotos, fugas, anexos, câmara, botões curtos e entrada
test.use({ serviceWorkers: 'block' });   // senão o leitor de fotos vem da memória e não se simula a falta de rede
const foto = (page, texto = 'Validade 12/05/2031') => page.evaluate(t => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 260; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 260); g.fillStyle = '#000'; g.font = '64px sans-serif'; g.fillText(t, 40, 150); return c.toDataURL('image/png');
}, texto);
const docComFoto = async page => { const d = await foto(page); await page.evaluate(d => { openDocModal(); pendingDocFile = { name: 'cc.png', type: 'image/png', size: 9, data: d }; showDocFilePreview('cc.png', 9, 'image/png'); }, d); };

test('os tamanhos do leitor de fotos são os dos ficheiros (a percentagem é verdadeira)', async ({ page }) => {
  await openApp(page);
  const s = await page.evaluate(() => AV_OCR_SIZE);
  for (const [f, n] of Object.entries(s)) expect(statSync(new URL('../vendor/tesseract-5.1.1/' + f, import.meta.url)).size, f).toBe(n);
});

test('ler a validade: barra da descarga, depois da leitura, e o resultado no campo', async ({ page }) => {
  await openApp(page); await createVault(page); await docComFoto(page);
  await page.evaluate(() => { window.__v = []; const o = waitBar; waitBar = (...a) => { const w = o(...a), s = w.set; w.set = (...x) => { s(...x); __v.push(w.el.querySelector('.av-wait-n').textContent); }; return w; }; avOcrDoc(); });
  await expect(page.locator('#doc-ocr-status')).toContainText('Validade encontrada: 12/05/2031', { timeout: 30000 });
  await expect(page.locator('#doc-expiry')).toHaveValue('2031-05-12');
  const v = await page.evaluate(() => __v);
  expect(v.some(x => /MB de 7,2 MB$/.test(x))).toBe(true); expect(v.some(x => /^\d+ %$/.test(x))).toBe(true);
  await expect(page.locator('#doc-ocr-status .av-wait')).toHaveCount(0);
});

test('ler a validade: cancelar para, sem rede explica e deixa repetir, e trocar de documento não mistura', async ({ page }) => {
  await openApp(page); await createVault(page); await docComFoto(page);
  let modo = 'preso'; await page.route('**/vendor/tesseract-5.1.1/**', r => modo === 'preso' ? undefined : modo === 'falha' ? r.abort() : r.continue());
  await page.evaluate(() => { avOcrDoc(); });
  await page.locator('#doc-ocr-status .av-wait-btn').click();
  await expect(page.locator('#doc-ocr-status .av-wait')).toHaveCount(0);
  await expect(page.locator('#doc-ocr-btn')).not.toHaveAttribute('aria-busy', 'true');
  modo = 'falha';
  await page.evaluate(() => { avOcrDoc(); });
  await expect(page.locator('#doc-ocr-status')).toContainText(/Sem internet|Não consegui ler/);
  await expect(page.locator('#doc-ocr-status .go')).toHaveText('Tentar outra vez');
  modo = 'preso';
  await page.evaluate(() => { avOcrDoc(); openDocModal(); });
  await page.waitForTimeout(300);
  await expect(page.locator('#doc-expiry')).toHaveValue('');
  await expect(page.locator('#doc-ocr-status .av-wait')).toHaveCount(0);
});

test('fugas à mão: barra com a contagem, um só pedido de cada vez, cancelar e repetir', async ({ page }) => {
  let falha = false, n = 0;
  await page.route('https://api.pwnedpasswords.com/range/**', async r => { n++; if (falha) return r.abort(); await new Promise(x => setTimeout(x, 400)); return r.fulfill({ status: 200, contentType: 'text/plain', body: 'AAA:1' }).catch(() => {}); });
  await openApp(page); await createVault(page);
  await page.evaluate(() => { for (let i = 0; i < 8; i++) vault.push({ id: 'v' + i, name: 'C' + i, cat: 'outro', pw: 'pal-' + i }); switchTab('vault'); renderAll(); openHealthCheck(); checkBreaches(); checkBreaches(); });
  const b = page.locator('#breach-status [role="progressbar"]');
  await expect(b).toHaveAttribute('aria-valuetext', /^[1-3] de 8$/);
  await page.evaluate(() => renderAll());   // a lista é redesenhada a meio: a barra continua lá
  await expect(b).toHaveAttribute('aria-valuetext', /^[1-7] de 8$/);
  await page.locator('#breach-status .av-wait-btn').click();
  await expect(page.locator('#breach-status')).toHaveText('Verificação cancelada.');
  expect(n).toBeLessThan(8); expect(await page.evaluate(() => payloadExtras.leakChk ?? null)).toBe(null);
  falha = true; await page.evaluate(() => checkBreaches());
  await expect(page.locator('#breach-results')).toContainText('não puderam ser verificadas');
  falha = false; await page.locator('.leak-retry').click();
  await expect(page.locator('#breach-results')).toContainText('Nenhuma das 8', { timeout: 15000 });
});

const pausaLeitura = page => page.evaluate(() => { const o = FileReader.prototype.readAsDataURL; window.__solta = []; FileReader.prototype.readAsDataURL = function (f) { __solta.push(() => o.call(this, f)); }; });
const PDF = { name: 'recibo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 teste') };

test('anexos: guardar espera pelo ficheiro em vez de o perder', async ({ page }) => {
  await openApp(page); await createVault(page); await pausaLeitura(page);
  await page.evaluate(() => { switchTab('vault'); openModal(); document.getElementById('f-name').value = 'Com recibo'; document.getElementById('f-pw').value = 'x9!kkd2L'; });
  await page.locator('#f-attach').setInputFiles([PDF, { ...PDF, name: 'dois.pdf' }]);
  await expect(page.locator('#attach-list .att-wait')).toHaveText(/A preparar 2 ficheiros/);
  await page.evaluate(() => { saveEntry(); });
  await expect(page.locator('#modal-save-btn')).toHaveAttribute('aria-busy', 'true');
  expect(await page.evaluate(() => vault.length)).toBe(0);
  await page.evaluate(() => __solta.forEach(f => f()));
  await expect.poll(() => page.evaluate(() => vault.map(v => v.attachments.map(a => a.name).sort().join()).join('|'))).toBe('dois.pdf,recibo.pdf');
});

test('anexos: uma foto lenta não vai parar à conta que se abre a seguir', async ({ page }) => {
  await openApp(page); await createVault(page); await pausaLeitura(page);
  await page.evaluate(() => { switchTab('vault'); openModal(); });
  await page.locator('#f-attach').setInputFiles(PDF);
  await page.evaluate(() => { entryAttachments = []; document.getElementById('modal-overlay').classList.remove('open'); openModal(); __solta.forEach(f => f()); });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => [entryAttachments.length, attBusy('entry')])).toEqual([0, false]);
});

test('documentos: «A preparar…», e guardar espera pelo ficheiro', async ({ page }) => {
  await openApp(page); await createVault(page); await pausaLeitura(page);
  await page.evaluate(() => { openDocModal(); document.getElementById('doc-title-input').value = 'Recibo'; });
  await page.locator('#doc-file-input').setInputFiles(PDF);
  await expect(page.locator('#doc-file-size')).toContainText('A preparar');
  await page.evaluate(() => { saveDoc(); });
  expect(await page.evaluate(() => documents.length)).toBe(0);
  await page.evaluate(() => __solta.forEach(f => f()));
  await expect.poll(() => page.evaluate(() => documents.map(d => d.file && d.file.name).join())).toBe('recibo.pdf');
});

test('botões curtos: dois toques valem por um, e voltam ao normal também quando há erro', async ({ page }) => {
  await openApp(page); await createVault(page);
  const r = await page.evaluate(async () => {
    const o = {}, S = (i, v) => { document.getElementById(i).value = v; }; let d = 0; downloadVault = () => { d++; };
    const livre = id => !document.getElementById(id).hasAttribute('aria-busy');
    openChangePwModal(); S('cp-current', 'errada'); await changeMasterPw(); o.erro = [document.getElementById('cp-error').textContent !== '', livre('cp-save-btn')];
    S('cp-current', 'test-pass-1234'); S('cp-new', 'nova-palavra-9911'); S('cp-confirm', 'nova-palavra-9911');
    const p = changeMasterPw(); o.ocupado = !livre('cp-save-btn'); await Promise.all([p, changeMasterPw()]); o.mudar = [masterPwRaw, d, livre('cp-save-btn')];
    vault.push({ id: 'a', name: 'A', user: 'u', pw: 'p' }); openShareModal('a'); await Promise.all([generateShareQR(), generateShareQR()]); o.qr = [document.getElementById('share-step-qr').style.display, livre('share-gen-btn')];
    return o;
  });
  expect(r).toEqual({ erro: [true, true], ocupado: true, mudar: ['nova-palavra-9911', 1, true], qr: ['block', true] });
});

test('entrar: a rodinha só aparece se demorar, e uma palavra-passe errada deixa o botão livre', async ({ page }) => {
  await openApp(page); await createVault(page);
  await page.evaluate(async () => { const j = JSON.stringify(mkContainer(keySnap(), await encrypt(masterKey, vaultPayload()))); hasUnsaved = false; lockApp(); pendingVaultFile = null; pendingVaultText = j; lockShowPwStep(); });
  const r = await page.evaluate(async () => {
    const b = document.getElementById('l-enter-btn'), o = {}, real = deriveKey; let solta;
    deriveKey = async (...a) => { await new Promise(r => { solta = r; }); return real(...a); };
    const tentar = async (pw, ms) => { document.getElementById('master-pw').value = pw; const p = submitOpenVault(); await new Promise(r => setTimeout(r, ms)); const x = b.classList.contains('av-busy'); solta(); await p; return [x, b.hasAttribute('aria-busy'), !!masterKey]; };
    o.errada = await tentar('errada-123', 500); o.rapida = await tentar('errada-456', 60); o.certa = await tentar('test-pass-1234', 500); deriveKey = real; return o;
  });
  expect(r).toEqual({ errada: [true, false, false], rapida: [false, false, false], certa: [true, false, true] });
});

test('câmara: diz que está a iniciar, e fechar a meio não a deixa ligada', async ({ page }) => {
  await openApp(page); await createVault(page);
  const r = await page.evaluate(async () => {
    window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13']; } async detect() { return []; } };
    let parada = 0, dar; const s = () => ({ getTracks: () => [{ stop() { parada++; } }] });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => new Promise(r => { dar = () => r(s()); }) }, configurable: true });
    const p = avScanStore(); await new Promise(r => setTimeout(r, 50)); const txt = document.querySelector('.av-scan-wait').textContent.trim(); avScanClose(); dar(); await p;
    const q = openQrScanner(); await new Promise(r => setTimeout(r, 50)); closeQrScanner(); dar(); await q;
    return { txt, parada, ligada: !!qrScanStream };
  });
  expect(r).toEqual({ txt: 'A iniciar a câmara…', parada: 2, ligada: false });
});
