# 14 — Automated test results

Run on 10 Dec 2026, Windows 11, Node 24, after all audit changes. Nothing was skipped or weakened to get a pass; the 8 "pending" tests are the live-data suite, which by design runs only via `npm run verify:data`.

## Gates

| Gate | Command | Baseline (before changes) | Final |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | PASS (0 errors) | **PASS** (0 errors) |
| Lint | `npx eslint .` | PASS (0 problems) | **PASS** (0 problems) |
| Unit + DOM tests | `npx jest --ci` | PASS — 12 suites, 122 tests | **PASS — 14 suites, 130 tests** (+8 new), 1 suite / 8 tests skipped by design |
| Live data integrity | `npm run verify:data` | did not exist | **PASS — 8/8** against production (read-only) |
| API smoke | `node scripts/smoke-api.mjs` | PASS 11/11 | PASS 11/11 (unchanged; run once) |
| Isolation | `node scripts/check-isolation.mjs` | PASS | **PASS** (168 files) |
| Env check | `node scripts/check-env.mjs` | PASS | **PASS** |
| Native versions | `npx expo install --check` | **FAIL** (15 packages behind) | **FAIL** — unchanged, MOB-009 (needs approval) |
| Dependency audit | `npm audit --omit=dev` | 8 advisories (build tooling) | unchanged, MOB-010 |
| Secret scan | `gitleaks git .`, `gitleaks dir` | — | **PASS** — no leaks |
| Android JS bundle | `npx expo export --platform android` | PASS (1,642 modules, 4.27 MB) | **PASS** (1,581 modules, 4.10 MB) |
| `npm run verify` (all of the above in one) | — | FAIL at `check:deps` | FAIL at `check:deps` (MOB-009 only) |

## Suites (final run)

| Suite | Tests | Covers |
|---|---|---|
| `src/lib/__tests__/domain.test.ts` | 20 | Pin normalisation, public-card field visibility, hub groupings, explore by configuration/amenity, map search, fuzzy matching |
| `src/lib/__tests__/lib.test.ts` | 18 | Slugs, localities, city detection, developer names, project vs. non-project, phone rules, session cookie, geo |
| `src/lib/__tests__/subscriptions.test.ts` | 11 | Plan display, website account links → app screens, 402 plan refusals, buyer insights, dates |
| `src/lib/__tests__/websiteSync.test.ts` | 10 | RERA registry, custom fields, display names, duplicate pin numbers, overview/FAQ, panel paths |
| `src/lib/__tests__/websiteSyncNov26.test.ts` | 10 | Unit types, FAQ offerings, area units, green certification, panel tab icons |
| `src/lib/__tests__/reliability.test.ts` | 8 | `withTimeout` (near-me spinner), `openUrl` failures, map attribution |
| `src/lib/__tests__/mapTiles.test.ts` | 7 | Tile provider selection, keys, attribution |
| `src/lib/__tests__/panelBridge.dom.test.ts` | 7 | WebView boot / bridge scripts |
| `src/services/api/__tests__/client.test.ts` | 9 | HTTP client: errors, timeouts, cookies, parsing |
| `src/services/api/__tests__/push.test.ts` | 11 | Push registration, notification URL routing |
| `src/services/api/__tests__/partner.test.ts` | 7 | Website sync of 9 Dec 2026 (partner services) |
| `src/services/api/__tests__/deleteAccount.test.ts` | 4 | Account deletion + fallback |
| **`src/services/api/__tests__/accountCache.test.ts`** (new) | 3 | MOB-016: account data cleared on sign-out/in, public data kept |
| **`src/hooks/__tests__/usePullToRefresh.dom.test.tsx`** (new) | 5 | MOB-001: spinner only for user pulls; clears on error and unmount |
| **`src/services/api/__tests__/liveData.test.ts`** (new, opt-in) | 8 | Live DB→API→app integrity (see [06](06_DATABASE_AND_DATA_INTEGRITY_AUDIT.md)) |

## Not automated (and why)

| Area | Status | Reason |
|---|---|---|
| End-to-end UI (Maestro / Detox) | NOT RUN | No device/emulator; adding Maestro flows is recommended once a device is available (critical journeys: launch → Home → project → enquire; search on map; sign-in/out) |
| Component rendering of screens | NOT RUN | No React Native Testing Library in the project; adding it is a new dev dependency (not added without approval) |
| Authenticated API integration | BLOCKED | No test accounts / staging backend; most calls write production data |
| iOS | BLOCKED | No macOS |
