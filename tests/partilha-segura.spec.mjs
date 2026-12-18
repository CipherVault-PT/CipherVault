import { test, expect, openApp, createVault } from './fixtures.mjs';

// Auditoria (v13.9): /share-target aceitava formulários de qualquer site e o que chegava entrava no cofre sem perguntar.
const shareCount = page => page.evaluate(async () => (await (await caches.open('av-share')).keys()).length);

test('partilha: outro site não consegue pôr nada no cofre, e nada entra sem confirmar', async ({ page, context, baseURL }) => {
  await openApp(page);
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20_000 });
  await createVault(page);
  const before = await page.evaluate(() => documents.length);

  // um site de outra origem envia um formulário para /share-target
  const evilURL = baseURL.replace('localhost', '127.0.0.1') + '/evil.html';
  const evil = await context.newPage();
  await evil.route(evilURL, r => r.fulfill({ contentType: 'text/html', body:
    `<form method="post" enctype="multipart/form-data" action="${baseURL}/share-target"><input name="title" value="Banco"><input name="text" value="O teu código novo: 1234"></form>
     <script>const dt=new DataTransfer();dt.items.add(new File(['<h1>x</h1>'],'aviso.html',{type:'text/html'}));
     const i=document.createElement('input');i.type='file';i.name='files';i.files=dt.files;document.forms[0].append(i);document.forms[0].submit();</script>` }));
  await evil.goto(evilURL);
  await evil.waitForURL(u => u.origin === baseURL && !u.search.includes('share'), { timeout: 10_000 });
  await evil.close();
  expect(await shareCount(page)).toBe(0);

  // uma partilha da própria origem fica à espera, com os limites da app Android (10 ficheiros, 20 MB cada, 30 MB no total)
  const post = () => page.evaluate(async () => {
    const fd = new FormData();
    fd.append('title', 'Contrato'); fd.append('text', 'Assinado em\u202Edezembro');
    for (let i = 0; i < 11; i++) fd.append('files', new File(['%PDF-1.4 ' + i], 'doc' + i + '.pdf', { type: 'application/pdf' }));
    fd.append('files', new File([new Uint8Array(21 << 20)], 'grande.bin'));
    const r = await fetch('./share-target', { method: 'POST', body: fd });
    const meta = await (await (await caches.open('av-share')).match('./__share/meta')).json();
    return { url: r.url, files: meta.files.length, skipped: meta.skipped };
  });
  expect(await post()).toEqual({ url: baseURL + '/?go=share', files: 10, skipped: 2 });

  // «Cancelar»: nada entra e a partilha é apagada
  const msg = await page.evaluate(async () => {
    const real = window.avConfirm; let m = ''; window.avConfirm = t => { m = t; return Promise.resolve(false); };
    try { await avShareImport(); } finally { window.avConfirm = real; }
    return m;
  });
  expect(msg).toContain('Chegou uma partilha');
  expect(msg).toContain('doc0.pdf');
  expect(msg).toContain('Só guardes se foste tu');
  expect(msg).not.toContain('\u202E');
  expect(await page.evaluate(() => documents.length)).toBe(before);
  expect(await shareCount(page)).toBe(0);
  await expect(page.locator('#toast')).toContainText('nada foi guardado');

  // «OK»: os 10 ficheiros entram em Documentos
  await post();
  await page.evaluate(() => avShareImport()); // o fixture carrega em «OK»
  await expect.poll(() => page.evaluate(() => documents.length)).toBe(before + 10);
  await expect(page.locator('#toast')).toContainText('ficaram de fora', { timeout: 9000 });
});
