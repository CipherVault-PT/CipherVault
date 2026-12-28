// Muda o número da versão em todos os sítios (index.html, src/01-estado-idiomas.js, README.md) e gera o app.js.
//   npm run versao 13.24
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const nova = process.argv[2], root = new URL('..', import.meta.url);
if (!/^\d+\.\d+$/.test(nova || '')) { console.error('Uso: npm run versao 13.24'); process.exit(1); }
const read = f => readFileSync(new URL(f, root), 'utf8'), estado = 'src/01-estado-idiomas.js';
const atual = read(estado).match(/const APP_VERSION='([\d.]+)'/)[1], esc = atual.replace('.', '\\.');

// só onde o número é mesmo a versão da app
const SITIOS = {
  'index.html': [`(name="app-version" content=")${esc}(")`, `(const APP_VERSION=')${esc}(')`, `(\\?v=)${esc}(")`, `(· v)${esc}(<)`],
  [estado]: [`(const APP_VERSION=')${esc}(')`],
  'README.md': [`(\\(v13\\.0–)${esc}(\\))`],
};
for (const [f, regras] of Object.entries(SITIOS)) {
  let s = read(f), n = 0;
  for (const r of regras) s = s.replace(new RegExp(r, 'g'), (_, a, b) => (n++, a + nova + b));
  if (!n) throw new Error(`${f}: não encontrei a versão ${atual}.`);
  writeFileSync(new URL(f, root), s);
  console.log(`${f}: ${n} sítio(s)`);
}
execFileSync(process.execPath, [new URL('scripts/build.mjs', root).pathname], { stdio: 'inherit' });
console.log(`v${atual} → v${nova}`);
