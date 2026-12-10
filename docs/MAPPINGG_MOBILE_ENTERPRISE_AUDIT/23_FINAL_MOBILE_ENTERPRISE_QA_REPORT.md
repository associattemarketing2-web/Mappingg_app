# 23 — Final mobile QA report

Date: 10 Dec 2026 · Scope: Mappingg Expo app (`main` @ `a2b637e` + uncommitted 9 Dec sync work + audit changes) · Environment: [20](20_TEST_ENVIRONMENT_AND_METHODOLOGY.md)

The application is **not** declared production-ready by this report. The code-level gates pass and the data pipeline is verified against live data, but no critical user journey has been exercised on a device, signed-in journeys could not be run, and iOS has never been built.

## Results by category

| Category | Tested and passed | Tested and failed | Not tested / blocked |
|---|---|---|---|
| TypeScript | `tsc --noEmit` (0 errors) | — | — |
| Lint | `eslint .` (0 problems) | — | — |
| Unit / DOM tests | 130/130 in 14 suites | — | — |
| Data integrity (DB → API → app) | 8/8 live checks over 949 pins | — | Signed-in data (no accounts) |
| API contract (public) | 11/11 smoke + latency on 7 endpoints | Pin list > 4 s on CDN miss (MOB-004, backend) | All authenticated endpoints (BLOCKED) |
| Security | Secret scan (history + source), config review, negative auth tests (401s), WebView/deep-link review | — | Authenticated IDOR, session revocation, rooted device, MITM (BLOCKED / DEVICE) |
| Dependencies | — | `expo install --check` (MOB-009); `npm audit` tooling advisories (MOB-010) | — |
| Android build | Production JS bundle (`expo export`) | — | Native build, install, run (BLOCKED — no SDK/device; EAS build not started without approval) |
| iOS | — | — | Everything (BLOCKED — no macOS, never built) |
| End-to-end journeys | — | — | All (BLOCKED / DEVICE) |
| Performance | Bundle/asset sizes before/after; API latency | — | Cold/warm start, transitions, FPS, memory (DEVICE) |
| Accessibility | Roles/labels scan, font scaling, contrast computation | Contrast: WhatsApp buttons 1.98:1, invoice gold 2.88:1 (MOB-017) | TalkBack / VoiceOver (DEVICE) |
| Offline / lifecycle | Unit tests for timeouts and refresh-spinner cleanup; code review | — | Network-condition and lifecycle scenarios (DEVICE) |
| Maps | Coordinates and city assignment (live); search/tiles/attribution (unit) | — | Rendering, gestures, permissions (DEVICE) |

## Defects

| | Found | Fixed and verified (automated) | Open |
|---|---|---|---|
| P0 | 0 | — | — |
| P1 | 1 (MOB-016 cross-account cached data) | 1 | 0 |
| P2 | 4 | 2 (MOB-001, MOB-002) | 2 (MOB-004 backend, MOB-005 needs approval) |
| P3 | 9 | 2 (MOB-003; MOB-013 doc) | 7 |
| Product / not a bug / not reproduced | 3 | — | MOB-011 product decision |

All fixes still need the device checks listed in [15](15_MOBILE_BUG_TRACKER.md).

## Critical user journeys — status

| Journey | Status |
|---|---|
| Launch → Home → featured project → project page | Data path LIVE-verified; UI **DEVICE** |
| Map search → pin → project page | Logic UNIT-verified; UI **DEVICE** |
| Guest → contact form → thank-you | **DEVICE** (submission creates a lead) |
| Sign in → enquire / book visit | **BLOCKED** |
| Agent CRM / land / missing projects | **BLOCKED** |
| Developer projects / panel | **BLOCKED** |
| Sign out → sign in as another account → no leaked data | UNIT-verified (MOB-016); **DEVICE** with two accounts |
| Offline launch with cached data | CODE; **DEVICE** |

## Sign-off conditions

1. Device pass on Android (preview build) per [09](09_ANDROID_PLATFORM_AUDIT.md), including MOB-001/002/016 checks.
2. Signed-in journeys with test accounts.
3. `npm run verify` green (after MOB-009 approval).
4. Review of the MOB-016 change.
5. iOS: first build and device pass, or explicitly out of scope for this release.
