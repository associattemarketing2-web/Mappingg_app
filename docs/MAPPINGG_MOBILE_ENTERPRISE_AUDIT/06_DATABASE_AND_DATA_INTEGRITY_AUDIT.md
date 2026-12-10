# 06 — Database and data-integrity audit

The app has no database of its own (see [02](02_MOBILE_PROJECT_ARCHITECTURE.md) → local storage inventory). Integrity was verified along **database → API → app code → what screens compute**, using production data read-only.

## End-to-end check (new, repeatable)

`npm run verify:data` (`scripts/verify-live-data.mjs` + `src/services/api/__tests__/liveData.test.ts`) downloads the public pins exactly as the app requests them and runs them through the app's real code. It is skipped by plain `npm test`, so CI never depends on the network.

**Run on 10 Dec 2026 — 8/8 PASS:**

| Check | Result |
|---|---|
| Every requested column is present in the API answer (schema drift) | PASS |
| 949 rows in → 949 pins out; ids unique; pin numbers unique | PASS |
| id, number, lat, lng, price, status, RERA number, location shown exactly as stored (no project shows another's data) | PASS — 0 mismatches |
| Only known statuses (available 36, construction 870, upcoming 31, sold 12) | PASS |
| Every pin has usable coordinates (none missing / at 0,0) | PASS |
| Every project slug is unique and opens that same project | PASS — 949/949 |
| Every browse page (189 localities, 575 developers, 103 configurations, 6 sizes, 3 statuses, cities) opens and its count equals its list | PASS |
| City pages never include a project from another city | PASS |

Additional observations from the same data:

- 946 of 949 pins are property projects; the other 3 (#1 the company office, #73 and #74 land parcels) stay on the map but are correctly left out of lists and counts.
- 432 titles are displayed differently from storage — the deliberate ALL-CAPS → Title Case display rule (`developerName.ts`); slugs are built from the stored title so links match the website.
- 33 pins have no developer; 60 projects have no price. Screens hide empty fields rather than showing placeholders (code review of `ProjectCard` / project page).
- Pin #196 is in Dubai — genuine (MOB-015).
- Home counts are shown as "N+" (e.g. "290+ projects") by design; underlying numbers match the data.

## Caching and staleness

| Data | Fresh for | Behaviour |
|---|---|---|
| Pins | 3 min | Saved copy (≤ 14 days) shown at launch as **stale** → refetched at once; refetched on foreground after 3 min; not shown as "fresh" anywhere |
| Map layers | 10 min | Same persistence |
| Project details (quick view) | 0 | Last copy shown, refetched on every open so admin edits appear |
| Developer directory | 30 min | Memory only |
| Account data (`me`, `cp`, `sub`, `buyer`, `quickview` keys) | 1 min default | **All** removed on sign-out, sign-in and sign-up (MOB-016 fix) |

**Defect found and fixed — MOB-016 (P1):** before this audit, sign-out / sign-in removed only `['me', …]` queries, so CRM leads (`['cp', …]`), subscription and invoices (`['sub', …]`), buyer portfolio and services (`['buyer', …]`) of the previous account stayed in memory for 30 minutes and could be shown to the next account on the same phone. Now every non-public query is removed on sign-out, sign-in and sign-up (`src/services/accountCache.ts`, allow-list of public keys, 3 unit tests). See [15](15_MOBILE_BUG_TRACKER.md#mob-016).

## Data-safety rules followed during the audit

No writes to production. No leads, accounts, OTPs or push messages were created. Test data was a local, temporary copy of public pins, deleted after each run.
