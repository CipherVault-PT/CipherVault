// Junta src/*.js (por ordem do nome) em app.js e gera app.min.js (o que o browser carrega) com o mapa app.min.js.map.
// Editar sempre em src/ e correr «npm run build». «npm run check» falha se app.js ou app.min.js não corresponderem a src/.
// Os nomes globais (funções e variáveis de topo) não se encurtam: os botões chamam funções pelo nome (data-act) e
// vários módulos substituem funções globais por outras.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { minify } from 'terser';
const root = new URL('..', import.meta.url);
const files = readdirSync(new URL('src/', root)).filter(f => f.endsWith('.js')).sort();
const out = files.map(f => readFileSync(new URL('src/' + f, root), 'utf8')).join('');
const target = new URL('app.js', root), minTarget = new URL('app.min.js', root), mapTarget = new URL('app.min.js.map', root);

async function minified() {
  const r = await minify({ 'app.js': out }, {
    ecma: 2020, toplevel: false, keep_fnames: true, keep_classnames: true,
    compress: { passes: 1, toplevel: false },
    mangle: { toplevel: false },
    format: { comments: false, ascii_only: false },
    sourceMap: { filename: 'app.min.js', url: 'app.min.js.map', includeSources: false },
  });
  return r;
}

const r = await minified();
if (process.argv.includes('--check')) {
  const bad = [];
  if (readFileSync(target, 'utf8') !== out) bad.push('app.js');
  if (!existsSync(minTarget) || readFileSync(minTarget, 'utf8') !== r.code) bad.push('app.min.js');
  if (!existsSync(mapTarget) || readFileSync(mapTarget, 'utf8') !== r.map) bad.push('app.min.js.map');
  if (bad.length) { console.error(bad.join(', ') + ' não corresponde(m) a src/ — corre «npm run build».'); process.exit(1); }
  console.log(`app.js e app.min.js correspondem a src/ (${files.length} ficheiros).`);
} else {
  writeFileSync(target, out);
  writeFileSync(minTarget, r.code);
  writeFileSync(mapTarget, r.map);
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  console.log(`app.js gerado a partir de ${files.length} ficheiros em src/ (${kb(out.length)}); app.min.js ${kb(r.code.length)}.`);
}
