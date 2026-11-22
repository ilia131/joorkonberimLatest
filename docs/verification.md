# Verification — 2026-11-06

- `pytest backend/tests -q`: 11 passed. Tests cover catalog filtering, validated and persistent contacts, group aggregation/deduplication, invalid Jalali dates, authentication, account isolation, server-calculated booking totals, inactive payments, hidden surprise destination, Persian errors concurrent database access and isolation of proxy rate limits per traveler.
- `npm run typecheck`: passed.
- `npm run build`: passed; 41 generated Next routes including metadata and 404.
- Production HTTP sweep: 38 content pages returned 200; nonexistent route returned 404; same-origin API health returned 200.
- Browser tested: consultation form, account registration and redirect back to tour, 2-person installment request, profile display, disabled Zarinpal response; mobile group request using Jalali calendar with 15 travelers and threshold reached.
- Actual production concurrency: 24 simultaneous authenticated booking-list requests all returned 200 after fixing per-request SQLite thread handling.
- Inspected desktop 1440×900, compact desktop 1280×633 and mobile 390×844. No horizontal overflow on inspected home and tours routes; no broken images on home. All catalog image files exist.
- QA screenshots retained locally under `artifacts/` (ignored). Design references are under `docs/design/`.

## Deliberate limitations
Local preview, not publicly deployed. Merchant connection disabled by owner request. Contact details await owner. Catalog is sample content, no real traveler reviews/agency license claims. Phone verification, automatic SMS/email notification and password recovery are not configured. Photography commercial reuse rights need owner-approved assets before public launch. Request management is local CLI; no public admin dashboard.

## Traveler portraits and motion update

Added configurable overlapping portrait groups to hero, trust photograph and group invitation. Demonstration portraits are labeled and no unverifiable traveler counts/ratings appear. Checked desktop 1440×900 and mobile 390×844: three community groups, four hero portraits, no horizontal overflow or broken loaded images. TypeScript and production build passed. Added staggered text entrances, postcard drift, animated route dashes, portrait and button hover motion, plus scroll reveals; reduced-motion CSS overrides them. Configuration lives at `frontend/lib/travel-community.json`.
