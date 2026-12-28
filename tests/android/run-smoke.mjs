// Corre os testes no emulador (smoke.mjs e autofill.mjs) e repete cada um UMA vez só quando cai a ligação ao emulador — o emulador do GitHub
// perde por vezes a ligação ao adb ou o processo da página ("Target page… closed", "androidDevice.shell: FAIL"),
// sem que nenhuma verificação da app tenha falhado. Uma verificação que falhe ("✘" / "Falharam:") chumba logo.
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TESTS = ['./smoke.mjs', './autofill.mjs'].map(f => fileURLToPath(new URL(f, import.meta.url)));
const INFRA = /Target page, context or browser has been closed|androidDevice\.\w+: FAIL|device (?:not found|offline)|Timeout \d+ms exceeded/;

function run(file) {
  return new Promise(resolve => {
    let out = '';
    const p = spawn(process.execPath, [file], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', d => { out += d; process.stdout.write(d); });
    p.stderr.on('data', d => { out += d; process.stderr.write(d); });
    p.on('close', code => resolve({ code, out }));
  });
}

async function retryOnce(file) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { code, out } = await run(file);
    if (code === 0) return;
    const realFail = /\nFalharam: |^✘ /m.test(out);
    if (attempt === 1 && !realFail && INFRA.test(out)) {
      console.log('::warning::A ligação ao emulador caiu (infraestrutura, não uma verificação da app) — a repetir o teste uma vez.');
      try { execFileSync('adb', ['reconnect', 'offline'], { stdio: 'inherit' }); } catch (e) {}
      try { execFileSync('adb', ['wait-for-device'], { stdio: 'inherit', timeout: 120_000 }); } catch (e) {}
      // a 2.ª tentativa começa do zero (a 1.ª pode ter deixado um cofre criado); o smoke.mjs volta a dar as permissões
      try { execFileSync('adb', ['shell', 'pm', 'clear', 'pt.ciphervault.auroravault'], { stdio: 'inherit', timeout: 60_000 }); } catch (e) {}
      await new Promise(r => setTimeout(r, 5000));
      continue;
    }
    process.exit(code || 1);
  }
}

for (const file of TESTS) await retryOnce(file);
process.exit(0);
