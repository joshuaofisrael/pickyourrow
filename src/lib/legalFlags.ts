/**
 * Legal-gate feature flags (reversible holds). Defaults are conservative.
 * Flip only after Joshua or counsel clears the related evidence.
 */
export const LEGAL_FLAGS = {
  /**
   * AdSense is pending / not active for this site's queue turn.
   * Keep the publisher id for ads.txt and future gating; do not load adsbygoogle
   * until this is true AND the visitor has accepted cookies.
   */
  ADSENSE_ENABLED: false,
  /** Publisher id kept intact for ads.txt and future gated loads. */
  ADSENSE_CLIENT: 'ca-pub-5681559774142917',
  /**
   * When true, seat-map pages that lack an airline.sources citation show a
   * provenance hold notice and soften "trust" claims. Schematics stay at 200
   * (URLs kept alive) because the site claims original SVGs, not third-party copies.
   */
  LEGAL_HOLD_UNSOURCED_CABIN_CLAIMS: true,
  /**
   * Reserve for third-party logos, SeatGuru/aeroLOPA extracts, or airline diagram
   * rasters if any are discovered. None are present in this build.
   */
  LEGAL_HOLD_THIRD_PARTY_CABIN_MEDIA: true,
} as const;
