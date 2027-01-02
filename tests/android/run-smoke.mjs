// Corre os testes no emulador (smoke.mjs e autofill.mjs). O emulador do GitHub vai-se abaixo de vez em quando: perde a
// ligação ao adb, ou o próprio processo morre («device not found») sem que nenhuma verificação da app tenha falhado.
// Só nesses casos se repete, com um emulador arrancado de novo se ele morreu (até 5 tentativas por teste). Uma
// verificação que falhe («✘» / «Falharam:») com o emulador vivo chumba logo, à primeira.
import { spawn, execFileSync } from 'node:child_process';
import { rmSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TESTS = (process.env.AV_TESTS || './smoke.mjs ./autofill.mjs').split(' ').map(f => fileURLToPath(new URL(f, import.meta.url)));
const INFRA = /Target page, context or browser has been closed|androidDevice\.\w+: FAIL|device (?:'[^']*' )?(?:not found|offline)|Timeout \d+ms exceeded|Error: Sem emulador|Sem resposta$/;
const TRIES = 5, QUIET = +process.env.AV_QUIET || 180_000, APKS = (process.env.AV_APKS || '').split(' ').filter(Boolean);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (args, timeout = 60_000) => { try { return String(execFileSync('adb', args, { timeout, stdio: ['ignore', 'pipe', 'pipe'] })).trim(); } catch (e) { return ''; } };

function run(file) {
  return new Promise(resolve => {
    let out = '', quiet;
    const p = spawn(process.execPath, [file], { stdio: ['ignore', 'pipe', 'pipe'] });
    // o emulador também fica pendurado (os comandos nunca respondem): sem notícias durante QUIET, o teste é interrompido
    const seen = d => { clearTimeout(quiet); quiet = setTimeout(() => { out += '\nSem resposta'; console.log(`Sem resposta há ${QUIET / 1000} s — teste interrompido.`); p.kill('SIGKILL'); }, QUIET); if (d) out += d; };
    seen();
    p.stdout.on('data', d => { seen(d); process.stdout.write(d); });
    p.stderr.on('data', d => { seen(d); process.stderr.write(d); });
    p.on('close', code => { clearTimeout(quiet); resolve({ code, out }); });
  });
}

async function booted(ms) {
  for (const t = Date.now(); Date.now() - t < ms; await sleep(2000)) if (adb(['shell', 'getprop', 'sys.boot_completed'], 10_000) === '1') return true;
  return false;
}

// emulador novo, limpo, com as mesmas opções do android.yml
async function restart() {
  const { ANDROID_HOME, ANDROID_AVD_HOME, HOME, EMU_OPTS = '', AVD = 'test' } = process.env;
  if (!process.env.CI || !ANDROID_HOME) return false;
  adb(['emu', 'kill'], 10_000);
  try { execFileSync('pkill', ['-9', '-f', 'qemu-system']); } catch (e) {}
  await sleep(3000);
  const dir = `${ANDROID_AVD_HOME || HOME + '/.android/avd'}/${AVD}.avd`;
  try { for (const f of readdirSync(dir)) if (f.endsWith('.lock')) rmSync(`${dir}/${f}`, { recursive: true, force: true }); } catch (e) {}
  spawn(`${ANDROID_HOME}/emulator/emulator`, ['-port', '5554', '-avd', AVD, '-wipe-data', ...EMU_OPTS.split(' ').filter(Boolean)], { detached: true, stdio: 'ignore' }).unref();
  if (!await booted(300_000)) return false;
  await sleep(8000);
  adb(['shell', 'input', 'keyevent', '82']);
  for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) adb(['shell', 'settings', 'put', 'global', k, '0.0']);
  for (const a of APKS) execFileSync('adb', ['install', '-r', a], { stdio: 'inherit', timeout: 180_000 });
  return true;
}

async function runTest(file) {
  for (let n = 1; ; n++) {
    const { code, out } = await run(file);
    if (code === 0) return;
    // com o emulador vivo, uma verificação que falhou é mesmo da app; se ele morreu a meio, o que veio a seguir não conta
    adb(['reconnect', 'offline']);
    const alive = await booted(20_000), realFail = /\nFalharam: |^✘ /m.test(out);
    if (n === TRIES || (alive && (realFail || !INFRA.test(out)))) process.exit(code || 1);
    console.log(`::warning::${alive ? 'A ligação ao emulador caiu' : 'O emulador foi-se abaixo'} (infraestrutura, não uma verificação da app) — tentativa ${n + 1} de ${TRIES}.`);
    if (!alive && !await restart()) { console.error('Não foi possível arrancar outro emulador.'); process.exit(1); }
    // cada tentativa começa do zero (a anterior pode ter deixado um cofre criado); os testes voltam a dar as permissões
    adb(['shell', 'pm', 'clear', 'pt.ciphervault.auroravault']);
    await sleep(3000);
  }
}

for (const file of TESTS) await runTest(file);
process.exit(0);
