/**
 * Composes the final store screenshots from the raw in-app captures.
 *
 * Reads the copy from `store/slides.json` and the captures produced by
 * `store/capture.mjs`, then renders upload-ready PNGs at the exact sizes the
 * App Store and Google Play ask for, plus the Play feature graphic and icon.
 *
 *   node store/capture.mjs && node store/compose.mjs
 *
 * Output: store/out/<store>/<device>/<locale>/NN-<id>.png
 */
import { readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CAPTURES = path.join(HERE, 'captures');
const OUT = path.join(HERE, 'out');
// Browser: CHROMIUM_PATH if set, else the locally installed Google Chrome, else Playwright's own.
const LAUNCH = process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH }
  : { channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' };

// STORE_LOCALES=en regenerates English only and leaves the other languages untouched.
const LOCALES = (process.env.STORE_LOCALES || 'en,fr').split(',').map((l) => l.trim()).filter(Boolean);

/**
 * `capture` names the folder under store/captures/ to pull device shots from.
 * Sizes are the pixel dimensions the store expects.
 */
const TARGETS = [
  { store: 'app-store', device: 'iphone-6.9', width: 1290, height: 2796, capture: 'phone' },
  { store: 'app-store', device: 'ipad-13', width: 2064, height: 2752, capture: 'tablet' },
  // Google Play refuses screenshots longer than twice their width, so the Play phone set is 9:16.
  { store: 'play-store', device: 'phone', width: 1080, height: 1920, capture: 'phone', deviceWidth: 0.64 },
  { store: 'play-store', device: 'tablet-10', width: 2064, height: 2752, capture: 'tablet' },
];

const TONES = {
  light: { bg: '#F4F1EC', text: '#1B1A1F', muted: '#6F6B64', accent: '#D7263D', frame: '#1B1A1F' },
  dark: { bg: '#141317', text: '#F7F5F2', muted: '#9B978F', accent: '#FF5C72', frame: '#000000' },
  mint: { bg: '#E8F3EA', text: '#14261A', muted: '#5C7263', accent: '#1E9E52', frame: '#14261A' },
  sand: { bg: '#F6EDE1', text: '#241C12', muted: '#7A6A56', accent: '#D7263D', frame: '#241C12' },
};

async function dataUri(file) {
  const buffer = await readFile(file);
  return `data:image/png;base64,${buffer.toString('base64')}`;
}

async function fontFaces() {
  const [woff2, regular] = await Promise.all([
    readFile(path.join(ROOT, 'src/assets/RubikGlitch-Regular.woff2')),
  ]).then(([a]) => [a, null]);
  return `
    @font-face {
      font-family: 'RubikGlitch';
      src: url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2');
      font-display: block;
    }
  `.concat(regular ? '' : '');
}

/** `Every {em}red flag{/em}, in one look.` -> HTML with the accent span. */
function renderHeadline(text) {
  return text
    .split('\n')
    .map(
      (line) =>
        `<span class="line">${line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/\{em\}/g, '<em>')
          .replace(/\{\/em\}/g, '</em>')}</span>`,
    )
    .join('');
}

function slideHtml({ slide, locale, target, css, screenshot, logo }) {
  const tone = TONES[slide.tone] ?? TONES.light;
  const headline = renderHeadline(slide.headline[locale] ?? slide.headline.en);
  const features = (slide.features?.[locale] ?? slide.features?.en ?? [])
    .map((feature) => `<li>${feature}</li>`)
    .join('');

  const device = screenshot
    ? `<div class="device"><img src="${screenshot}" alt="" /></div>`
    : '';

  const body =
    slide.layout === 'feature-wall'
      ? `<div class="wall">
           <h1>${headline}</h1>
           <ul class="features">${features}</ul>
           <img class="logo" src="${logo}" alt="" />
         </div>`
      : `<div class="stack stack--${slide.layout}">
           <h1>${headline}</h1>
           ${device}
         </div>`;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${css}
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: ${target.width}px; height: ${target.height}px; }
    body {
      background: ${tone.bg};
      color: ${tone.text};
      font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      overflow: hidden;
    }
    .stack {
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: ${Math.round(target.height * 0.055)}px ${Math.round(target.width * 0.07)}px 0;
      gap: ${Math.round(target.height * 0.035)}px;
    }
    .stack--device-top { flex-direction: column-reverse; padding-top: 0; padding-bottom: ${Math.round(target.height * 0.055)}px; }
    /*
     * Clean bold sans for the sentence, the brand's glitch face only on the
     * emphasised word: distinctive, and still legible at thumbnail size.
     */
    h1 {
      font-weight: 800;
      font-size: ${Math.round(target.width * 0.072)}px;
      line-height: 1.2;
      text-align: center;
      letter-spacing: -0.02em;
      flex: 0 0 auto;
    }
    h1 .line { display: block; }
    h1 em {
      font-style: normal;
      font-family: 'RubikGlitch', sans-serif;
      font-weight: 400;
      color: ${tone.accent};
    }
    /* The frame deliberately bleeds off the canvas edge rather than floating. */
    .device {
      flex: 1 1 auto;
      min-height: 0;
      width: ${Math.round(target.width * (target.deviceWidth ?? 0.8))}px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      overflow: hidden;
    }
    .stack--device-top .device { align-items: flex-end; }
    .device img {
      width: 100%;
      height: auto;
      flex: 0 0 auto;
      border-radius: ${Math.round(target.width * 0.035)}px;
      border: ${Math.max(6, Math.round(target.width * 0.007))}px solid ${tone.frame};
      box-shadow: 0 ${Math.round(target.width * 0.02)}px ${Math.round(target.width * 0.05)}px rgba(0, 0, 0, 0.28);
      background: #fff;
    }
    .wall {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: ${Math.round(target.height * 0.045)}px;
      padding: 0 ${Math.round(target.width * 0.09)}px;
    }
    .wall h1 { text-align: left; font-size: ${Math.round(target.width * 0.092)}px; }
    .features {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: ${Math.round(target.width * 0.022)}px;
    }
    .features li {
      font-size: ${Math.round(target.width * 0.04)}px;
      font-weight: 600;
      color: ${tone.text};
      border: ${Math.max(2, Math.round(target.width * 0.0025))}px solid ${tone.muted};
      border-radius: 999px;
      padding: ${Math.round(target.width * 0.016)}px ${Math.round(target.width * 0.032)}px;
      opacity: 0.92;
    }
    .logo { width: ${Math.round(target.width * 0.12)}px; height: auto; opacity: 0.9; }
  </style></head><body>${body}</body></html>`;
}

function featureGraphicHtml({ copy, css, logo }) {
  const tone = TONES.dark;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${css}
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 1024px; height: 500px; }
    body {
      background: radial-gradient(120% 160% at 12% 20%, #2A1116 0%, ${tone.bg} 62%);
      color: ${tone.text};
      display: flex;
      align-items: center;
      gap: 44px;
      padding: 0 72px;
      font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      overflow: hidden;
    }
    img { width: 168px; height: 168px; flex: 0 0 auto; }
    h1 { font-family: 'RubikGlitch', sans-serif; font-weight: 400; font-size: 88px; line-height: 1; }
    p { margin-top: 18px; font-size: 32px; color: ${tone.muted}; }
    strong { color: ${tone.accent}; font-weight: inherit; }
  </style></head><body>
    <img src="${logo}" alt="" />
    <div>
      <h1>Evil<strong>Check</strong></h1>
      <p>${copy.subtitle}</p>
    </div>
  </body></html>`;
}

function iconHtml(icon) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { margin: 0; padding: 0; }
    html, body { width: 512px; height: 512px; overflow: hidden; }
    img { width: 512px; height: 512px; display: block; }
  </style></head><body><img src="${icon}" alt="" /></body></html>`;
}

async function main() {
  const config = JSON.parse(await readFile(path.join(HERE, 'slides.json'), 'utf-8'));
  const css = await fontFaces();
  const logo = await dataUri(path.join(ROOT, 'src/assets/logo.png'));
  const icon = await dataUri(path.join(ROOT, 'resources/icon.png'));

  // Only clear what this run regenerates, so a single-locale run keeps the other languages.
  for (const target of TARGETS) {
    for (const locale of LOCALES) {
      await rm(path.join(OUT, target.store, target.device, locale), { recursive: true, force: true });
    }
  }
  const browser = await chromium.launch(LAUNCH);

  try {
    for (const target of TARGETS) {
      for (const locale of LOCALES) {
        const dir = path.join(OUT, target.store, target.device, locale);
        await mkdir(dir, { recursive: true });
        const page = await browser.newPage({
          viewport: { width: target.width, height: target.height },
          deviceScaleFactor: 1,
        });

        for (const [index, slide] of config.slides.entries()) {
          const screenshot = slide.capture
            ? await dataUri(path.join(CAPTURES, target.capture, locale, `${slide.capture}.png`))
            : null;
          await page.setContent(slideHtml({ slide, locale, target, css, screenshot, logo }), {
            waitUntil: 'load',
          });
          await page.evaluate(() => document.fonts.ready);
          const file = path.join(dir, `${String(index + 1).padStart(2, '0')}-${slide.id.slice(3)}.png`);
          await page.screenshot({ path: file });
          console.log(`composed ${path.relative(HERE, file)}`);
        }

        await page.close();
      }
    }

    // Google Play listing extras.
    const extras = path.join(OUT, 'play-store', 'listing');
    await mkdir(extras, { recursive: true });

    for (const locale of LOCALES) {
      const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
      await page.setContent(featureGraphicHtml({ copy: config.featureGraphic[locale], css, logo }), {
        waitUntil: 'load',
      });
      await page.evaluate(() => document.fonts.ready);
      const file = path.join(extras, `feature-graphic-${locale}-1024x500.png`);
      await page.screenshot({ path: file });
      console.log(`composed ${path.relative(HERE, file)}`);
      await page.close();
    }

    const iconPage = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
    await iconPage.setContent(iconHtml(icon), { waitUntil: 'load' });
    const iconFile = path.join(extras, 'icon-512x512.png');
    await iconPage.screenshot({ path: iconFile });
    console.log(`composed ${path.relative(HERE, iconFile)}`);
    await iconPage.close();
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
