# Legal hold shelf (reversible)

This folder is for third-party cabin media or copied datasets that must not stay in the public tree until written commercial rights are established.

## Current status (1 January 2027)

- No SeatGuru, aeroLOPA, or airline-site diagram rasters were found in `public/` or `src/` for this build.
- No airline logo image files were found in this repository.
- Cabin schematics are generated as original SVG from `src/data/aircraft.json` via `src/lib/seatMapSvg.ts`.
- If a copied asset is discovered later, move it here (do not delete), leave the public URL on a hold notice (HTTP 200), and set `LEGAL_HOLD_THIRD_PARTY_CABIN_MEDIA` in `src/lib/legalFlags.ts`.

Do not treat attribution or a generic image policy as permission.
