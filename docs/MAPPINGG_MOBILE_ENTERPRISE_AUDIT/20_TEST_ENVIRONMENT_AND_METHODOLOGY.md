# 20 — Test environment and methodology

Audit date: **10 Dec 2026**. Branch `main` at `a2b637e`, plus the uncommitted working-tree changes that were already present when the audit started (27 modified/untracked files from the 9 Dec website sync — see `git status`). Audit changes are listed in [16_COMPLETED_WORK_HISTORY.md](16_COMPLETED_WORK_HISTORY.md).

## What was available

| Resource | Available | Notes |
|---|---|---|
| Windows 11 PC, Node 22+, npm | ✅ | All static checks, unit tests, bundling |
| Production API `https://www.mappingg.com` | ✅ read-only | Only public GET endpoints were called. No sign-in, no writes, no leads created. |
| Android SDK / `adb` / emulator | ❌ | Not installed on this PC |
| Physical Android phone | ❌ | Not connected |
| macOS / Xcode / iOS simulator | ❌ | Not available |
| Test accounts (buyer / agent / developer / staff) | ❌ | None provided |
| Staging backend | ❌ | None exists (`docs/DEVICE-TESTING.md` §4: dev builds talk to production) |
| EAS account | Not used | No builds were started (release needs approval) |

## How each result is labelled

Every check in this folder carries one of:

- **PASS** — executed during this audit and passed (command and output recorded).
- **FAIL** — executed and failed.
- **NOT RUN** — not executed.
- **BLOCKED** — could not be executed for the reason given (no device, no account, no macOS).
- **DEVICE** — needs a physical-device check before it can be called verified.
- **CODE REVIEW** — verified by reading the code path, not by running it.

Nothing is marked PASS on the strength of a successful build alone.

## Commands executed

| # | Command | Purpose |
|---|---|---|
| 1 | `npx tsc --noEmit` | TypeScript, whole project |
| 2 | `npx eslint .` | Lint (eslint-config-expo) |
| 3 | `npx jest --ci` | Unit + DOM tests (2 Jest projects) |
| 4 | `node scripts/check-isolation.mjs` | Nothing imported from outside the app |
| 5 | `node scripts/check-env.mjs` | No secrets / bad values in env files |
| 6 | `npx expo install --check` | SDK-compatible native versions |
| 7 | `npm audit --omit=dev` | Known-vulnerable packages |
| 8 | `node scripts/smoke-api.mjs` | Live public API contract (GET only) |
| 9 | Ad-hoc latency script (5 GETs per endpoint, Node fetch) | API timing, payload size, cache headers |
| 10 | `npm run verify:data` (new) | Live pins through the app's own normalisation, slugs and groupings |
| 11 | `npx expo export --platform android` | Production JS bundle compiles; bundle and asset sizes |
| 12 | `gitleaks git .` and `gitleaks dir src|scripts|app.config.ts` | Secrets in history and source |

## Network conditions for API timings

Home broadband from Pune (India) to Vercel's CDN, 10 Dec 2026 ~12:50 IST, Node 22 `fetch` with `Accept-Encoding: gzip, br`. Times are wall-clock including TLS on the first request. These are **PC** numbers, not phone numbers; a phone on 4G will be slower.

## What this audit could not do (and why)

- **On-device functional testing** of any screen (Android or iOS): no device or emulator. The screen-by-screen audit ([03](03_COMPLETE_SCREEN_AUDIT.md)) is therefore a code-path review plus automated tests, and each screen lists the on-device checks still owed.
- **Signed-in journeys** (enquiry, site visit, compare, favourites, CRM, panel, subscription, account deletion): no test accounts, and creating leads on production is not allowed. Their API contracts were checked to the extent public endpoints allow (unauthenticated calls correctly get 401).
- **Cold/warm start, FPS, memory**: need a device with a release build.
- **iOS anything**: no macOS. The app is configured for iOS but has no evidence of ever having been built for it (`build:ios` script exists; no iOS build records found in the repo).
