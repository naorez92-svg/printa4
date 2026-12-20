#!/usr/bin/env node
// Opens pages in a phone-sized browser and reports what a visitor would hit.
// Usage: node smoke.cjs <output-dir> <url> [url...]
// Exits 1 if a page fails to load, is blank, crashes, has broken files, or scrolls sideways.
// Analytics calls are blocked, so checking the live site does not count as visits.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const WIDTH = 390;
const ANALYTICS = /\/rest\/v1\/events(\?|$)|\/\/connect\.facebook\.net\/|\/\/www\.facebook\.com\/tr/;
// Outside services may be unreachable from here. That is worth a note, not a failure.
const NETWORK = /Failed to load resource|Failed to fetch|net::ERR_/;
const [outDir, ...urls] = process.argv.slice(2);
if (!outDir || !urls.length) {
  console.error('Usage: node smoke.cjs <output-dir> <url> [url...]');
  process.exit(2);
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  let failed = false;

  for (const [i, url] of urls.entries()) {
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: 844 }, isMobile: true, hasTouch: true, locale: 'he-IL',
    });
    await context.route(ANALYTICS, (route) => route.abort());
    const page = await context.newPage();
    const problems = [];
    const notes = [];
    const origin = new URL(url).origin;

    page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
    // React error screens catch the crash and only log it, so a logged error is a failure too.
    page.on('console', (m) => {
      if (m.type() === 'error') (NETWORK.test(m.text()) ? notes : problems).push(`console: ${m.text().slice(0, 300)}`);
    });
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(origin + '/')) problems.push(`${r.status()} ${r.url()}`);
    });

    try {
      const res = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      if (!res || !res.ok()) problems.push(`page status ${res ? res.status() : 'none'}`);
      await page.waitForTimeout(2000); // let the app render
      // Compare with WIDTH, not window.innerWidth: a phone zooms out to fit content that is too wide.
      const seen = await page.evaluate((width) => ({
        text: document.body.innerText.trim().length,
        extra: document.documentElement.scrollWidth - width,
        dir: getComputedStyle(document.body).direction,
        broken: [...document.images]
          .filter((img) => img.currentSrc.startsWith(location.origin + '/') && img.complete && !img.naturalWidth)
          .map((img) => img.currentSrc),
      }), WIDTH);
      if (!seen.text) problems.push('blank page');
      if (seen.extra > 1) problems.push(`scrolls sideways by ${seen.extra}px`);
      for (const src of seen.broken) problems.push(`broken image: ${src}`);
      if (seen.dir !== 'rtl') notes.push('page direction is not RTL');
      await page.screenshot({ path: path.join(outDir, `${i + 1}.png`) });
    } catch (e) {
      problems.push(`did not load: ${e.message.split('\n')[0]}`);
    }

    if (problems.length) failed = true;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${i + 1}.png ${url}`);
    for (const p of new Set(problems)) console.log(`     - ${p}`);
    for (const n of new Set(notes)) console.log(`     (${n})`);
    await context.close();
  }

  await browser.close();
  process.exit(failed ? 1 : 0);
})();
