# 16 — Completed work history

Sources: `git log` (32 commits, 17 Oct – 6 Dec 2026, two authors), the working tree, and the existing docs (`docs/FEATURES.md`, `docs/MAPPINGG-WEBSITE-APP-SYNC-REPORT.md`, `docs/MAPPINGG-SYNC-REPORT-2026-12-09.md`, `MAPPINGG_PRODUCTION_READINESS.md`, `docs/ACCOUNT-DELETION.md`, `docs/PUSH-NOTIFICATIONS.md`). Commit messages are mostly "ok" / "done", so per-commit intent is not recorded; dates and sizes below are from git, feature attribution from the docs. Nothing here is claimed without one of those sources.

## A. Implemented before the audit

| Period (git) | Evidence | Work |
|---|---|---|
| 17 Oct 2026 | `b262710` "done apk", 104 files, +29,282 | Initial app: Expo Router screens, API client, auth, live map, project pages, lists |
| 18 Oct – 4 Nov | 13 commits | Iterations across screens and services (feature map in `docs/FEATURES.md`) |
| 11 – 19 Nov | 9 commits incl. `5d4a0a0` (+3,958) and merge `fd925f6` "fix live map search and email password reset" | Website-parity work (`docs/MAPPINGG-WEBSITE-APP-SYNC-REPORT.md`), live map search fix, password reset fix |
| 27 Nov – 6 Dec | 8 commits incl. `d920e46` (70 files) | Subscriptions/plans screens, panel WebView, map tile licensing guard, Play Store prep (`docs/PLAY-STORE-RELEASE.md`) |
| Uncommitted at audit start (9 Dec) | `git status`: 27 files | Website sync of 9 Dec: push notifications (`PushProvider`, `services/push.ts`), channel-partner "Missing projects" and "My land", thank-you screen, IP-area fallback, partner info (`docs/MAPPINGG-SYNC-REPORT-2026-12-09.md`) |

Feature inventory: [04](04_FEATURE_FUNCTIONALITY_AUDIT.md). Pre-existing test suites (12 suites / 122 tests) are listed in [14](14_AUTOMATED_TEST_RESULTS.md).

## B. Improved during the audit

- Background refreshes no longer show the pull-to-refresh spinner on 15 screens (MOB-001).
- App ships 6.5 MB less font data (MOB-002).
- Repeatable live data-integrity check `npm run verify:data`.

## C. Bugs discovered and fixed

| ID | P | Summary |
|---|---|---|
| MOB-016 | P1 | Previous account's CRM leads / subscription / invoices / portfolio stayed cached after sign-out |
| MOB-001 | P2 | Spinner on every background refresh |
| MOB-002 | P2 | 30 unused font files shipped |
| MOB-003 | P3 | YouTube WebView origin prefix check |

## D. New tests

`accountCache.test.ts` (3), `usePullToRefresh.dom.test.tsx` (5), `liveData.test.ts` (8, opt-in via `npm run verify:data`).

## E. Performance optimisations

MOB-001, MOB-002 (measured: fonts 10,055 KB → 3,336 KB; bytecode 4.27 → 4.10 MB). Backend cache recommendation MOB-004 (not in this repo).

## F. Security improvements

MOB-016 (cross-account data on shared devices), MOB-003 (WebView origin check). Secret scan of full history: clean.

## G. Still pending

Everything marked Open in [15](15_MOBILE_BUG_TRACKER.md) and all device / iOS / signed-in verification in [19](19_REMAINING_ISSUES_AND_RISKS.md). Features not in the app by earlier decision (from `docs/FEATURES.md`): Google sign-in, agent "projects I enquired about", marketing pages, analytics.
