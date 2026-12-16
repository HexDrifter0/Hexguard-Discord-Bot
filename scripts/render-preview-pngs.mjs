import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const directory = path.join('docs', 'social', 'preview');
const transparentMascot = path.resolve('docs/centinel-transparent.png');
const fallbackMascot = path.resolve('docs/Centinel.png');
let mascot = transparentMascot;
let useMascotFallback = false;

try {
  await fs.access(transparentMascot);
} catch {
  mascot = fallbackMascot;
  useMascotFallback = true;
}

const mascotData = `data:image/png;base64,${(
  await fs.readFile(mascot)
).toString('base64')}`;
const fallbackDefs = `
  <radialGradient id="mascotFade">
    <stop offset=".68" stop-color="white"/>
    <stop offset=".88" stop-color="#b8b8b8"/>
    <stop offset="1" stop-color="black"/>
  </radialGradient>
  <clipPath id="mascotClip">
    <rect x="690" y="865" width="300" height="300" rx="52"/>
  </clipPath>
  <mask id="mascotMask" maskUnits="userSpaceOnUse" x="690" y="865" width="300" height="300">
    <rect x="690" y="865" width="300" height="300" fill="url(#mascotFade)"/>
  </mask>`;
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1350 },
    deviceScaleFactor: 1,
  });

  for (let index = 1; index <= 4; index += 1) {
    const name = `slide-0${index}`;
    const svg = await fs.readFile(path.join(directory, `${name}.svg`), 'utf8');
    let embedded = svg.replace('../../centinel-transparent.png', mascotData);

    if (useMascotFallback) {
      embedded = embedded
        .replace('</defs>', `${fallbackDefs}\n  </defs>`)
        .replace(
          /(<image\\b[^>]*?)\\/>/,
          '$1 clip-path="url(#mascotClip)" mask="url(#mascotMask)"/>',
        );
    }

    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;width:1080px;height:1350px;overflow:hidden}</style></head><body>${embedded}</body></html>`,
      { waitUntil: 'load' },
    );
    await page.screenshot({
      path: path.join(directory, `${name}.png`),
      type: 'png',
    });
  }
} finally {
  await browser.close();
}
