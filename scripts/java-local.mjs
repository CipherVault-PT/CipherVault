// Verifica o código Java da app Android sem o Android SDK (nos sítios onde o SDK não se consegue descarregar):
// confere os tipos contra o Android 16 e corre o AutofillLogicTest na JVM. Precisa do Java 21 e do Maven Central.
//   npm run java            confere os tipos e corre os testes          npm run java -- --tipos   só os tipos
// Ficam de fora as classes que dependem do Capacitor, do WorkManager ou do Kotlin (FORA) e os recursos XML:
// essas só o GitHub as compila. As bibliotecas (~190 MB, 1.ª vez) ficam em node_modules/.cache/java-local.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const cache = join(root, 'node_modules/.cache/java-local');
const app = join(root, 'android/app/src'), pkg = 'java/pt/ciphervault/auroravault';
const FORA = /^(MainActivity|AuroraNativePlugin|LockTileService|Reminder\w*)\.java$/;
const LIBS = {
  'android.jar': ['org/robolectric/android-all/16-robolectric-13921718-2/android-all-16-robolectric-13921718-2.jar', 'ead18e465e8a4c2b93a59d7d7a68c1830f3cd8f1b6bcdfd96f45d658ba979ce3'],
  'junit.jar': ['junit/junit/4.13.2/junit-4.13.2.jar', '8e495b634469d64fb8acfa3495a065cbacc8a0fff55ce1e31007be4c16dc57d3'],
  'hamcrest.jar': ['org/hamcrest/hamcrest-core/1.3/hamcrest-core-1.3.jar', '66fdef91e9739348df7a096aa384a5685f4e875584cce89386a7a47251c4d8e9'],
  'json.jar': ['org/json/json/20240303/json-20240303.jar', '3cf6cd6892e32e2b4c1c39e0f52f5248a2f5b37646fdfbb79a66b46b618414ed'],
};

mkdirSync(join(cache, 'lib'), { recursive: true });
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
for (const [name, [path, hash]] of Object.entries(LIBS)) {
  const f = join(cache, 'lib', name);
  if (existsSync(f) && sha(f) === hash) continue;
  console.log('A descarregar ' + path.split('/').pop() + '…');
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', f + '.tmp', 'https://repo1.maven.org/maven2/' + path], { stdio: 'inherit' });
  if (sha(f + '.tmp') !== hash) throw new Error(name + ': a impressão digital (SHA-256) não corresponde.');
  renameSync(f + '.tmp', f);
}

// R.java com os nomes dos recursos (os números não interessam: nada disto corre num telemóvel)
const res = join(app, 'main/res'), names = {};
const add = (type, n) => (names[type] ??= new Set()).add(n.replace(/\./g, '_'));
for (const dir of readdirSync(res)) for (const f of readdirSync(join(res, dir))) {
  const type = dir.split('-')[0], xml = f.endsWith('.xml') ? readFileSync(join(res, dir, f), 'utf8') : '';
  if (type === 'values') for (const m of xml.matchAll(/<(string|color|dimen|style|bool|integer)\s+name="([^"]+)"/g)) add(m[1], m[2]);
  else add(type, f.replace(/\..*$/, ''));
  for (const m of xml.matchAll(/@\+id\/(\w+)/g)) add('id', m[1]);
}
const gen = join(cache, 'R.java');
writeFileSync(gen, 'package pt.ciphervault.auroravault; public final class R {\n' + Object.entries(names).map(([t, s]) =>
  `public static final class ${t} { ${[...s].map((n, i) => `public static final int ${n}=${i + 1};`).join(' ')} }`).join('\n') + '\n}\n');

const lib = n => join(cache, 'lib', n);
const java = d => readdirSync(d, { recursive: true }).filter(f => f.endsWith('.java')).map(f => join(d, f));
function javac(out, files, cp) {
  rmSync(out, { recursive: true, force: true });
  const r = spawnSync('javac', ['-nowarn', '-proc:none', '-source', '21', '-target', '21', '-d', out, '-cp', cp.join(':'), ...files], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.error ? 'Falta o javac (Java 21).' : r.stderr); process.exit(1); }
}
const main = join(cache, 'main'), test = join(cache, 'test');
const src = java(join(app, 'main', pkg)).filter(f => !FORA.test(f.split('/').pop()));
javac(main, [gen, ...java(join(root, 'scripts/java-local/stubs')), ...src], [lib('android.jar')]);
console.log(`Tipos certos em ${src.length} classes.`);
if (process.argv.includes('--tipos')) process.exit(0);

// json.jar primeiro: o org.json do Android é só um esqueleto fora do telemóvel
const cp = [lib('json.jar'), main, lib('junit.jar'), lib('hamcrest.jar'), lib('android.jar')];
javac(test, [join(app, 'test', pkg, 'AutofillLogicTest.java')], cp);
const r = spawnSync('java', ['-cp', [test, ...cp].join(':'), 'org.junit.runner.JUnitCore', 'pt.ciphervault.auroravault.AutofillLogicTest'], { cwd: join(root, 'android/app'), encoding: 'utf8' });
console.log(r.stdout.split('\n').filter(l => l.trim() && !/^\s+at (org\.junit|java\.base|jdk\.)/.test(l)).slice(0, 60).join('\n'));
process.exit(r.status ?? 1);
