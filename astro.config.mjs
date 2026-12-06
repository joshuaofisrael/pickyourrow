import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { nonCanonicalSeatMapPaths, retiredBestSeatRedirects } from './src/lib/configDuplicates.mjs';

const site = 'https://pickyourrow.com';

/** Retired guide URLs and the thank you page stay out of the sitemap. */
const unlisted = new Set([
  `${site}/contact/thanks/`,
  `${site}/guides/connecting-flights-seat-strategy/`,
  `${site}/guides/window-versus-aisle-tradeoffs/`,
  `${site}/guides/overnight-red-eye-seat-picks/`,
  `${site}/guides/bassinet-rows-and-family-seating/`,
]);

/** Seat maps that repeat another airline's cabin. The aircraft page is the canonical URL. */
const sharedSeatMaps = new Set(nonCanonicalSeatMapPaths().map((path) => `${site}${path}`));

export default defineConfig({
  site,
  trailingSlash: 'always',
  redirects: {
    '/guides/connecting-flights-seat-strategy/': '/guides/connecting-flight-seat-strategy/',
    '/guides/window-versus-aisle-tradeoffs/': '/guides/aisle-vs-window/',
    '/guides/overnight-red-eye-seat-picks/': '/guides/red-eye-seat-strategy/',
    '/guides/bassinet-rows-and-family-seating/': '/guides/bassinet-bulkhead-seats/',
    ...retiredBestSeatRedirects(),
  },
  integrations: [
    sitemap({
      // Per airline and per aircraft best seats pages canonicalize to the airline hub and seat map pages.
      // Shared cabin copies canonicalize to the aircraft type page, so they stay out of the sitemap.
      filter: (page) =>
        !unlisted.has(page) &&
        !sharedSeatMaps.has(page) &&
        !/\/best-seats\/[^/]+\//.test(page) &&
        !page.includes('/rss.xml'),
    }),
  ],
});
