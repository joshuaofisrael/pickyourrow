#!/usr/bin/env node
/**
 * Legal pages presence + accuracy heuristics for the legal gate.
 */
import { chromium } from 'playwright';

const BASE = process.env.LEGAL_BASE_URL || 'http://127.0.0.1:4321';
const pages = [
  '/privacy/',
  '/terms/',
  '/disclaimer/',
  '/disclosure/',
  '/image-policy/',
  '/methodology/',
  '/contact/',
  '/about/',
];

const must = {
  '/privacy/': [/AdSense is pending/i, /Global Privacy Control|GPC/i, /Cookie settings/i, /Joshua Israel Ventures LLC/i],
  '/disclosure/': [/no live affiliate/i, /AdSense is pending/i, /Joshua Israel Ventures LLC/i],
  '/disclaimer/': [/no guarantee/i, /AdSense is pending/i, /SeatGuru|aeroLOPA/i],
  '/image-policy/': [/airline logo/i, /AI generated/i],
  '/methodology/': [/SeatGuru|aeroLOPA/i, /last-checked|Last checked/i],
  '/terms/': [/Joshua Israel Ventures LLC/i],
  '/contact/': [/contact/i],
  '/about/': [/Joshua Israel Ventures LLC/i],
};

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const findings = [];

for (const path of pages) {
  const url = new URL(path, BASE).toString();
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const status = res ? res.status() : 0;
  const text = await page.locator('main').innerText();
  const missing = (must[path] || []).filter((re) => !re.test(text));
  const hasCookieSettings = (await page.locator('[data-consent-open]').count()) > 0;
  findings.push({
    url,
    status,
    missingPatterns: missing.map(String),
    hasCookieSettingsControl: hasCookieSettings,
    ok: status === 200 && missing.length === 0 && hasCookieSettings,
  });
}

await browser.close();
console.log(JSON.stringify({ base: BASE, findings }, null, 2));
if (findings.some((f) => !f.ok)) {
  console.error('LEGAL PAGES CHECK FAILED');
  process.exit(1);
}
console.error('LEGAL PAGES CHECK PASSED');
process.exit(0);
