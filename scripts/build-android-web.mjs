// Prepara a app web para o APK: copia para dist-android/ só o que a app carrega (sem service worker, testes nem node_modules).
// Depois: «npx cap sync android» copia dist-android/ para dentro do projeto Android.
import { cpSync, mkdirSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
const out = new URL('dist-android/', root);

execFileSync(process.execPath, [new URL('scripts/build.mjs', root).pathname, '--check'], { stdio: 'inherit' });

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'app.min.js', 'app.min.js.map', 'styles.css', 'skin.css', 'utilities.css', 'js', 'img', 'vendor']) {
  const src = new URL(f, root);
  if (!existsSync(src)) throw new Error('Falta ' + f);
  cpSync(src, new URL(f, out), { recursive: true });
}

// tudo o que o index.html pede tem de existir na cópia
const html = readFileSync(new URL('index.html', out), 'utf8');
const refs = [...html.matchAll(/(?:href|src)="([\w/.-]+)(?:\?[^"]*)?"/g)].map(m => m[1]);
const missing = refs.filter(r => !existsSync(new URL(r, out)));
if (missing.length) throw new Error('Ficheiros em falta na cópia: ' + missing.join(', '));

const ver = (readFileSync(new URL('src/01-estado-idiomas.js', root), 'utf8').match(/const APP_VERSION='([\d.]+)'/) || [])[1];
console.log(`dist-android/ pronto (v${ver}, ${refs.length} referências verificadas).`);
