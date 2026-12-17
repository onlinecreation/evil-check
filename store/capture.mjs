/**
 * Captures real in-app screenshots for the store listings.
 *
 * Runs the built app through a headless browser at App Store screenshot
 * resolutions, with the Open Food Facts API stubbed by the fixtures in
 * `store/fixtures/` so the captures are reproducible and never hit the
 * network (or the 15 requests/minute rate limit).
 *
 *   node store/capture.mjs
 *
 * Requires: `npm run build` first, and Playwright available (see readme).
 */
import { createServer } from 'node:http';
import { readFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(HERE, 'captures');

// Browser: CHROMIUM_PATH if set, else the locally installed Google Chrome, else Playwright's own.
const LAUNCH = process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH }
  : { channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' };

/**
 * One entry per store screenshot family. The logical viewport times the scale
 * gives the exact pixel size the stores ask for.
 */
const DEVICES = [
  // iPhone 6.9" -> 1290x2796, also used as-is for Google Play phone.
  { id: 'phone', viewport: { width: 430, height: 932 }, scale: 3, mobile: true },
  // iPad 13" -> 2064x2752.
  { id: 'tablet', viewport: { width: 1032, height: 1376 }, scale: 2, mobile: false },
];

// STORE_LOCALES=en regenerates English only and leaves the other languages untouched.
const LOCALES = (process.env.STORE_LOCALES || 'en,fr').split(',').map((l) => l.trim()).filter(Boolean);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

/** Serves `dist/` with an SPA fallback so deep links like /product/… work. */
function serve() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    // Fixture product photos are served alongside the built app so the captures
    // never depend on the network.
    const file = pathname.startsWith('/fixture-images/')
      ? path.join(HERE, 'fixtures', 'images', pathname.slice('/fixture-images/'.length))
      : path.join(DIST, pathname);
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      const body = await readFile(path.join(DIST, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(body);
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function loadFixtures() {
  const dir = path.join(HERE, 'fixtures');
  const entries = await readdir(dir);
  const byBarcode = new Map();
  for (const name of entries.filter((n) => n.endsWith('.json'))) {
    const product = JSON.parse(await readFile(path.join(dir, name), 'utf-8'));
    byBarcode.set(product.code, product);
  }
  return byBarcode;
}

const SHOTS = [
  { name: '01-home', route: '/' },
  { name: '02-evil', route: '/product/3001234567892' },
  { name: '03-angelic', route: '/product/3760020507350' },
  { name: '04-mixed', route: '/product/5449000000996' },
  { name: '05-not-found', route: '/product/1234567890128' },
];

async function main() {
  const fixtures = await loadFixtures();
  const { server, port } = await serve();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch(LAUNCH);

  try {
    for (const device of DEVICES) {
      for (const locale of LOCALES) {
      const dir = path.join(OUT, device.id, locale);
      await mkdir(dir, { recursive: true });

      const context = await browser.newContext({
        viewport: device.viewport,
        deviceScaleFactor: device.scale,
        isMobile: device.mobile,
        hasTouch: device.mobile,
        locale,
        colorScheme: 'light',
      });

      // Stub the API: deterministic captures, no network, no rate limit.
      await context.route('**/world.openfoodfacts.org/api/**', async (route) => {
        const code = new URL(route.request().url()).pathname.match(/product\/(\d+)\.json/)?.[1];
        const found = fixtures.get(code) ?? fixtures.get(String(Number(code)));
        // The real API returns the name in the requested language; mirror that.
        const product = found && {
          ...found,
          product_name: found[`product_name_${locale}`] ?? found.product_name,
          generic_name: found[`generic_name_${locale}`] ?? found.generic_name,
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(product ? { status: 1, product } : { status: 0, status_verbose: 'not found' }),
        });
      });
      const page = await context.newPage();

      // Walk the products once so the home screen has a populated history.
      for (const shot of SHOTS.filter((s) => s.route.startsWith('/product/') && s.name !== '05-not-found')) {
        await page.goto(`${base}${shot.route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(400);
      }

      for (const shot of SHOTS) {
        // Drop the product cache so the captures show a fresh lookup rather
        // than the "shown from your device" notice. The history is a separate
        // key and survives, which is what populates the home screen.
        await page.evaluate(() => localStorage.removeItem('CapacitorStorage.evilcheck.products.v1'));
        await page.goto(`${base}${shot.route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(900);
        await page.screenshot({ path: path.join(dir, `${shot.name}.png`) });
        console.log(`captured ${device.id}/${locale}/${shot.name}.png`);
      }

      await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
