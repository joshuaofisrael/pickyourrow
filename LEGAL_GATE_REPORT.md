# Legal gate report — pickyourrow.com (1 January 2027)

Branch: `legal-gate-2027-01`. Draft PR only. Do not merge or deploy from this work.

## Overlapping open PRs (do not assume merged)

| PR | Title | Overlap with this gate |
| --- | --- | --- |
| [#39](https://github.com/joshuaofisrael/pickyourrow/pull/39) | Add baggage finder, lounge guide, and train seat maps | **High** — baggage/fare source + last-checked work; leave that PR to finish baggage pages; this branch does not merge it |
| [#38](https://github.com/joshuaofisrael/pickyourrow/pull/38) | 31 Dec SEO MAX 7 / Southwest / dual config | Medium — capacity citations; notes AdSense left off |
| [#37](https://github.com/joshuaofisrael/pickyourrow/pull/37) | Deepen AF A350 / Southwest MAX 7 | Medium — seat-map content |
| [#36](https://github.com/joshuaofisrael/pickyourrow/pull/36) | Match seat map titles to search queries | Low |
| [#35](https://github.com/joshuaofisrael/pickyourrow/pull/35) | Seat finder tool | Low |
| [#34](https://github.com/joshuaofisrael/pickyourrow/pull/34) | AdSense content depth | Medium — AdSense readiness copy |
| [#33](https://github.com/joshuaofisrael/pickyourrow/pull/33) | Load GA4 on every visit with Consent Mode v2 | **High conflict** — less conservative than this gate (loads gtag every visit) |
| [#32](https://github.com/joshuaofisrael/pickyourrow/pull/32) | Cabin layout labels | Low |

## Live vs repo

Fetched `https://pickyourrow.com/` on 1 January 2027. Live Cloudflare Pages build is **ahead / divergent**:

- Live loads `googletagmanager` gtag.js and `pagead2.../adsbygoogle.js` in the document head before Accept.
- Live Consent Mode grants `analytics_storage` by default outside EEA/UK/CH.
- Live `ads.txt` contains `pub-5681559774142917` (restored on this branch).
- Repo main had removed AdSense scripts (#30) but still claimed AdSense was live in privacy/disclosure/disclaimer.

**Fix must be ported to live** after approval. Recorded as live-only drift below.

## Issue table

| domain | exact URL | observed issue | priority | current evidence | fix made | test results | unresolved / owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| pickyourrow.com | https://pickyourrow.com/ (live) | AdSense + gtag load before consent; analytics_storage granted by default outside EEA | P0 | Live HTML includes async gtag.js and adsbygoogle.js; consent.js comment describes regional analytics grant | Repo branch: Consent Mode defaults all denied; gtag/ads fetch only after Accept; GPC treated as reject; page_location stripped of query; AdSense enable flag false (pending) | Consent test on local preview: no gtag/ads before Accept / after Reject / with Sec-GPC (see test log). Live still fails until ported | Port to live after Joshua approval; certified CMP for EEA personalized ads — Joshua |
| pickyourrow.com | https://pickyourrow.com/privacy/ | Policy claimed AdSense live and ads cookies always; mismatched repo + pending status | P0 | privacy/index.astro Advertising section (pre-fix) | Rewrote advertising/analytics sections for pending AdSense, Accept/Reject/GPC/Cookie settings, page_location stripping | Legal-pages check: privacy mentions pending AdSense and GPC | Counsel review of privacy wording — counsel |
| pickyourrow.com | https://pickyourrow.com/disclosure/ | Claimed AdSense on; affiliate status unclear vs pending ads | P0 | disclosure “Current status (November 2026)” | Updated January 2027 status: no affiliates; AdSense pending; ads.txt retained; script gated | Legal-pages check pass | Joshua to clear AdSense queue before enabling flag |
| pickyourrow.com | https://pickyourrow.com/disclaimer/ | Claimed AdSense advertising live | P0 | disclaimer Affiliate links section | Aligned with pending AdSense / no affiliates; stronger no-guarantee on seat/fare/bags | Legal-pages check pass | none for this text row |
| pickyourrow.com | seat-map / cabin schematics sitewide | Need provenance vs SeatGuru/aeroLOPA/airline diagrams; rights evidence | P0 | methodology claims original SVG; aircraft.json has no per-config license; 34/56 airlines lack sources[] | No SeatGuru/aeroLOPA/logo assets found (no finding to move). Added `_legal_hold/`, `LEGAL_HOLD_*` flags, ProvenancePanel on seat-map and best-seats leaves, hub hold when sources missing | Build pass; license-manifest.csv rows | Written commercial rights file for historic drafting process — Joshua/counsel; add official sources for 34 airlines — Joshua |
| pickyourrow.com | airline logos | Risk of unlicensed logo use | P0 | `find` for logo assets empty; no logo img paths in public/ | no finding — documented in license-manifest and image-policy | Asset scan: 0 logo files | Monitor if future PRs add logos — Joshua |
| pickyourrow.com | https://pickyourrow.com/data/seat-pitch-and-width/ | Measurement data needs official links, dates, no guarantees | P0 | seat-pitch.json already has sourceUrl + dateChecked 2026-11-20 on all 34 rows | Strengthened “not guarantees” copy on the table page; kept CSV/source columns | Pitch CSV check in build | Re-open airline pages periodically — Joshua |
| pickyourrow.com | fare / baggage claims | Timestamped official sources required; baggage finder only in PR #39 | P0 | No baggage.json on main; BookingCTA has no affiliate/booking stubs; some seat-reviews mention fare brands narratively | Provenance/no-guarantee panels; disclosure unchanged (no affiliates). Did not merge #39 | N/A for baggage routes on this branch | Complete #39 source audit or hold baggage feature — Joshua; do not deploy ungated baggage |
| pickyourrow.com | affiliate disclosures | Need accurate status | P0 | Footer already links /disclosure/; BookingCTA links disclosure | Disclosure page corrected; footer Cookie settings label | Legal-pages check | List programs before any affiliate launch — Joshua |
| pickyourrow.com | consent UX | Need equal Accept/Reject, withdraw link, GPC, no nonessential before consent | P0 | Repo consent.js previously lacked GPC + page_location strip; live worse | Rewrote public/consent.js; footer “Cookie settings” | Consent Playwright-style script pass on local | Real geo-IP for EEA cannot be simulated — noted; certified CMP — Joshua |
| pickyourrow.com | accessibility of consent + key pages | WCAG 2.2 AA target; automation is not conformance | P1 | Banner buttons min-height 44px; focus-visible styles | Kept equal Accept/Reject; dialog labeling; ran axe on home, privacy, sample seat map | axe: see test log | Manual SR pass — qualified engineer |
| pickyourrow.com | legal pages inventory | Privacy/terms/disclaimer/disclosure/image-policy/methodology/contact/about | P1 | Pages exist and linked from footer | Updated privacy/disclaimer/disclosure/image-policy/methodology; link check via build | Legal-pages check pass | none |
| pickyourrow.com | Cloudflare Web Analytics beacon | Cookieless beacon loads without consent | monitor | BaseLayout footer beacon token 46a57aeca73046a88fcd534eb1143d34 | Left intact per brief (necessary/cookieless per policy) | Observed in HTML | Confirm Cloudflare classification remains nonessential-exempt — Joshua |
| pickyourrow.com | contact form / FormSubmit | Third-party processor | monitor | privacy describes FormSubmit + Gmail | no finding / left as documented | not retested end-to-end (no external submit per house rules) | DPA/processor review — counsel |

## Unverified (state plainly)

- Whether any historical drafting used SeatGuru/aeroLOPA screenshots outside git was **not** forensically proven; only the current tree was scanned.
- Official airline source URLs were **not** re-fetched for all 56 carriers in this sprint (light requests / robots respect); pitch table dates remain 20 November 2026.
- Live Pages HTML was sampled; full live crawl of every seat-map URL was not completed.
- No Google-certified CMP is installed; personalized ads in EEA/UK/CH remain unresolved.
- Accessibility: automated axe only; no claim of WCAG conformance.

## Tests run

| Check | Target | Result |
| --- | --- | --- |
| `npm run build` (legal_gate.py, pitch CSV, Astro, leaf/type titles, internal links) | branch | **PASS** (613 pages) |
| Consent Playwright (`scripts/legal-gate-tests/consent-check.mjs`) | local `http://127.0.0.1:4321` US + EEA-locale + GPC | **PASS** — 0 tracking before interaction / after reject / after withdraw reload; GA only after Accept; no AdSense (pending). Raw: `scripts/legal-gate-tests/out/consent-local.json` |
| Consent Playwright | live `https://pickyourrow.com` | **FAIL (expected live-only drift)** — gtag + adsbygoogle + doubleclick on first load before interaction. Raw: `scripts/legal-gate-tests/out/consent-live.json` |
| axe-core (`scripts/legal-gate-tests/a11y-check.mjs`) | `/`, `/privacy/`, `/airlines/delta/737-900er/seat-map/` | **PASS** — no critical/serious violations after RelatedReads/overhead fixes. Not a WCAG conformance claim. Raw: `scripts/legal-gate-tests/out/a11y-local.json` |
| Legal pages (`scripts/legal-gate-tests/legal-pages-check.mjs`) | privacy, terms, disclaimer, disclosure, image-policy, methodology, contact, about | **PASS** |
| License manifest | repo assets | **Written** `license-manifest.csv` (56 rows). Airline logos / SeatGuru / aeroLOPA copies: **no finding** |
| Link checks | changed pages via build internal-link script | **PASS** |

Real geo-IP for EEA/UK/CH cannot be simulated; EEA scenario is locale/timezone only.
