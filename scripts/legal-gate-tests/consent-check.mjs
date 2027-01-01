#!/usr/bin/env node
/**
 * Consent network/storage check for Pick Your Row legal gate.
 * Uses Playwright against a base URL (live or local preview).
 * Contexts: US-like and EEA-like locales (geo-IP cannot be simulated — noted in report).
 */
import { chromium } from 'playwright';

const BASE = process.env.CONSENT_BASE_URL || 'http://127.0.0.1:4321';
const TRACKING =
  /googletagmanager\.com|google-analytics\.com|pagead2\.googlesyndication\.com|adsbygoogle|doubleclick\.net|fundingchoicesmessages\.google\.com/i;

async function runScenario(name, { locale, timezoneId, extraHTTPHeaders, emulateGpc, path = '/' }) {
  const browser = await chromium.launch({ headless: true });
  const result = {
    name,
    locale,
    timezoneId,
    gpcHeader: Boolean(extraHTTPHeaders && extraHTTPHeaders['Sec-GPC']),
    emulateGpc: Boolean(emulateGpc),
    phases: {},
  };

  async function phase(phaseName, setup) {
    const context = await browser.newContext({
      locale,
      timezoneId,
      extraHTTPHeaders: extraHTTPHeaders || {},
    });
    if (emulateGpc) {
      await context.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
          get: () => true,
          configurable: true,
        });
      });
    }
    const page = await context.newPage();
    const reqs = [];
    const clearReqs = () => {
      reqs.length = 0;
    };
    page.on('request', (req) => {
      const u = req.url();
      if (TRACKING.test(u)) reqs.push(u);
    });
    await setup(page, context, clearReqs);
    await page.waitForTimeout(1200);
    const cookies = await context.cookies();
    const storage = await page.evaluate(() => {
      const out = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        out[k] = localStorage.getItem(k);
      }
      return out;
    });
    const gaCookies = cookies.filter((c) => c.name === '_ga' || c.name.startsWith('_ga_'));
    const equalButtons = await page.evaluate(() => {
      const box = document.getElementById('mtm-consent');
      if (!box) return null;
      const acc = box.querySelector('button.acc');
      const rej = box.querySelector('button.rej');
      if (!acc || !rej) return false;
      const as = getComputedStyle(acc);
      const rs = getComputedStyle(rej);
      return {
        bothPresent: true,
        accMinHeight: as.minHeight,
        rejMinHeight: rs.minHeight,
      };
    });
    result.phases[phaseName] = {
      trackingRequests: [...new Set(reqs.map((u) => u.split('?')[0]))],
      gaCookies: gaCookies.map((c) => c.name),
      localStorage: storage,
      bannerButtons: equalButtons,
    };
    await context.close();
  }

  await phase('1_first_load_before_interaction', async (page) => {
    await page.goto(new URL(path, BASE).toString(), { waitUntil: 'networkidle', timeout: 60000 });
  });

  await phase('2_after_reject', async (page) => {
    await page.goto(new URL(path, BASE).toString(), { waitUntil: 'networkidle', timeout: 60000 });
    const rej = page.locator('#mtm-consent button.rej');
    if (await rej.count()) await rej.click();
  });

  await phase('3_after_withdraw', async (page, _ctx, clearReqs) => {
    await page.goto(new URL(path, BASE).toString(), { waitUntil: 'networkidle', timeout: 60000 });
    const acc = page.locator('#mtm-consent button.acc');
    if (await acc.count()) await acc.click();
    await page.waitForTimeout(800);
    const open = page.locator('[data-consent-open]');
    if (await open.count()) await open.first().click();
    const rej = page.locator('#mtm-consent button.rej');
    if (await rej.count()) await rej.click();
    await page.waitForTimeout(300);
    clearReqs();
    await page.goto(new URL(path, BASE).toString(), { waitUntil: 'networkidle', timeout: 60000 });
  });

  await phase('4_after_accept', async (page) => {
    await page.goto(new URL(path, BASE).toString(), { waitUntil: 'networkidle', timeout: 60000 });
    const acc = page.locator('#mtm-consent button.acc');
    if (await acc.count()) await acc.click();
    await page.waitForTimeout(1500);
  });

  await browser.close();

  const nonessentialOk = (phase) => result.phases[phase].trackingRequests.length === 0;
  result.pass =
    nonessentialOk('1_first_load_before_interaction') &&
    nonessentialOk('2_after_reject') &&
    nonessentialOk('3_after_withdraw');
  if (emulateGpc) {
    result.pass = result.pass && nonessentialOk('4_after_accept');
  }
  result.afterAcceptHasAds = result.phases['4_after_accept'].trackingRequests.some((u) =>
    /pagead2|adsbygoogle/i.test(u),
  );
  result.afterAcceptHasGa = result.phases['4_after_accept'].trackingRequests.some((u) =>
    /googletagmanager|google-analytics/i.test(u),
  );
  return result;
}

const scenarios = [
  {
    name: 'US-like (en-US, America/New_York)',
    locale: 'en-US',
    timezoneId: 'America/New_York',
  },
  {
    name: 'EEA-like locale (de-DE, Europe/Berlin) — geo-IP NOT simulated',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  },
  {
    name: 'US-like with Sec-GPC: 1 + navigator.globalPrivacyControl',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    extraHTTPHeaders: { 'Sec-GPC': '1' },
    emulateGpc: true,
  },
];

const out = [];
for (const s of scenarios) {
  out.push(await runScenario(s.name, s));
}

const summary = {
  base: BASE,
  note: 'Real geo-IP cannot be simulated in Playwright; EEA-like is locale/timezone only. GPC scenario sets Sec-GPC header and navigator.globalPrivacyControl.',
  results: out,
};
console.log(JSON.stringify(summary, null, 2));

const failed = out.filter((r) => !r.pass || r.afterAcceptHasAds);
if (failed.length) {
  console.error('CONSENT CHECK FAILED');
  process.exit(1);
}
console.error(
  'CONSENT CHECK PASSED (no nonessential tracking before consent / after reject / GPC; no AdSense after Accept while pending)',
);
process.exit(0);
