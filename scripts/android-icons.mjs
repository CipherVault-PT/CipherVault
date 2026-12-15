// Gera os ícones Android (normal, redondo e adaptativo) a partir de img/av-icon-v1.svg, desenhados pelo Chromium.
// Só é preciso voltar a correr se o ícone mudar: «node scripts/android-icons.mjs».
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const res = new URL('android/app/src/main/res/', root);
const svg = readFileSync(new URL('img/av-icon-v1.svg', root), 'utf8');
const defs = svg.match(/<defs>[\s\S]*<\/defs>/)[0];
const emblem = svg.match(/<g transform="[^"]*" filter="url\(#glow\)">([\s\S]*?)<\/g>/)[1];

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
// emblema: x 36…104, y 26…112 (centro 70,69; altura 86) nas coordenadas do desenho original
const emblemAt = (size, heightFrac) => {
  const s = (size * heightFrac) / 86, tx = size / 2 - 70 * s, ty = size / 2 - 69 * s;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(4)})" filter="url(#glow)">${emblem}</g>`;
};
const doc = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${defs}${body}</svg>`;

const jobs = [];
for (const [d, k] of Object.entries(DENS)) {
  const legacy = Math.round(48 * k), layer = Math.round(108 * k);
  // ícone antigo (Android < 8): o mesmo desenho da app, com cantos arredondados
  jobs.push([`mipmap-${d}/ic_launcher.png`, doc(legacy, `<rect width="${legacy}" height="${legacy}" rx="${legacy * 0.22}" fill="url(#bg)"/>${emblemAt(legacy, 0.69)}`)]);
  jobs.push([`mipmap-${d}/ic_launcher_round.png`, doc(legacy, `<circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}" fill="url(#bg)"/>${emblemAt(legacy, 0.6)}`)]);
  // ícone adaptativo: fundo a toda a área + emblema dentro da zona segura (o Android corta-o em círculo, gota, quadrado…)
  jobs.push([`mipmap-${d}/ic_launcher_background.png`, doc(layer, `<rect width="${layer}" height="${layer}" fill="url(#bg)"/>`)]);
  jobs.push([`mipmap-${d}/ic_launcher_foreground.png`, doc(layer, emblemAt(layer, 0.42))]);
}

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await browser.newPage();
for (const [file, markup] of jobs) {
  const size = +markup.match(/width="(\d+)"/)[1];
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  mkdirSync(new URL(file.split('/')[0] + '/', res), { recursive: true });
  writeFileSync(new URL(file, res), png);
}
await browser.close();
console.log(`${jobs.length} ícones gerados em android/app/src/main/res/`);
