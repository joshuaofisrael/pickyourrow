#!/usr/bin/env node
/**
 * axe-core scan: home + 2 key pages (privacy, sample seat map).
 * Automation is not a WCAG conformance claim.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.A11Y_BASE_URL || 'http://127.0.0.1:4321';
const paths = ['/', '/privacy/', '/airlines/delta/737-900er/seat-map/'];

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const reports = [];

for (const path of paths) {
  const page = await context.newPage();
  const url = new URL(path, BASE).toString();
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  reports.push({
    url,
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target),
    })),
    passes: results.passes.length,
    incomplete: results.incomplete.length,
  });
  await page.close();
}

await browser.close();
console.log(JSON.stringify({ base: BASE, reports }, null, 2));

const serious = reports.flatMap((r) =>
  r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
);
if (serious.length) {
  console.error('A11Y CHECK: serious/critical violations present (see JSON)');
  process.exit(1);
}
console.error('A11Y CHECK: no critical/serious axe violations on sampled pages (not a conformance guarantee)');
process.exit(0);
