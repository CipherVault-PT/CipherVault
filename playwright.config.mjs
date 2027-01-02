import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// Sessões do Claude Code na nuvem: já trazem um Chromium, noutra pasta (não é preciso «playwright install»)
const NUVEM = '/opt/pw-browsers/chromium', naNuvem = existsSync(NUVEM);
const chromium = naNuvem ? { launchOptions: { executablePath: NUVEM } } : {};

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.mjs',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: naNuvem ? 4 : undefined,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // localhost (e não 127.0.0.1): contexto seguro para o service worker e para a biometria (WebAuthn)
    baseURL: `http://localhost:${PORT}`,
    trace: naNuvem ? 'off' : 'retain-on-failure',
  },
  webServer: {
    command: `node tests/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...chromium } },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...chromium }, testMatch: ['layout.spec.mjs', 'smoke.spec.mjs', 'aspeto-acoes.spec.mjs', 'qr-2fa.spec.mjs', 'estilos.spec.mjs', 'interior.spec.mjs', 'seguranca-auditoria.spec.mjs', 'idioma-layout.spec.mjs', 'navegacao-mais.spec.mjs', 'joia-dedo.spec.mjs', 'efeitos.spec.mjs', 'vault-ui.spec.mjs'] },
    // Safari do iPhone (motor WebKit): só no GitHub, onde o browser é instalado (PW_WEBKIT=1 para correr noutro sítio)
    ...(process.env.CI || process.env.PW_WEBKIT ? [{
      name: 'iphone', use: { ...devices['iPhone 14'] },
      testMatch: ['smoke.spec.mjs', 'layout.spec.mjs', 'crypto.spec.mjs', 'pin.spec.mjs', 'lock-ui.spec.mjs', 'vault-ui.spec.mjs',
        'ui-modals.spec.mjs', 'tabs-ui.spec.mjs', 'data-safety.spec.mjs', 'regressions.spec.mjs', 'a11y.spec.mjs', 'aurora.spec.mjs', 'aurora-conversa.spec.mjs', 'aurora-avisos.spec.mjs', 'aurora-entende.spec.mjs', 'aurora-memoria.spec.mjs', 'aurora-mais.spec.mjs', 'aurora-motor.spec.mjs', 'aurora-seguranca.spec.mjs', 'aspeto-acoes.spec.mjs', 'qr-2fa.spec.mjs', 'estilos.spec.mjs', 'interior.spec.mjs', 'aurora-registar.spec.mjs', 'seguranca-auditoria.spec.mjs', 'idioma-layout.spec.mjs', 'navegacao-mais.spec.mjs'],
    }] : []),
  ],
});
