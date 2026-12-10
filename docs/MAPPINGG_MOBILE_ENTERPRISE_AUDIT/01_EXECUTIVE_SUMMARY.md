# 01 — Executive summary

**Mappingg mobile app audit, 10 Dec 2026.** Expo SDK 58 / React Native 0.88 / TypeScript app that reads the Mappingg website's API. Android is the live target; iOS is configured but has never been built.

## Bottom line

The codebase is well engineered: one HTTP client with timeouts and typed errors, session token only in the OS keystore, HTTPS enforced for release builds, sensible caching, and 122 tests passing before the audit. The live project data reaches the screen intact — **949 of 949 projects** checked end to end with 0 mismatches.

The audit found and fixed one serious defect and three smaller ones, all verified by automated checks:

| | What was wrong | Effect of the fix |
|---|---|---|
| **MOB-016 (P1, privacy)** | After sign-out, the previous account's CRM leads, subscription, invoices and portfolio stayed cached for 30 minutes and could show to the next person who signed in on the same phone | Every non-public cached item is now cleared on sign-out, sign-in and sign-up |
| **MOB-001 (P2)** | The pull-to-refresh spinner showed on every background refresh, on 15 screens, for up to 5.7 s. This is the likely source of the "data reloading" complaint | Background refreshes are silent; the spinner shows only when the person pulls to refresh |
| **MOB-002 (P2)** | 30 font files the app never uses were shipped with it | 6.5 MB less: fonts went from 10.1 MB to 3.3 MB |
| **MOB-003 (P3)** | The video player's link check accepted look-alike domains | The domain must now match exactly |

The main remaining cause of slow loading is **on the server, not in the app** (MOB-004). The project list is 1.1 MB. It loads in about 0.1 s from the CDN, but takes 4–5.7 s whenever the CDN's 60-second copy has expired. A one-line cache-header change on the website fixes this.

## What could not be verified

There was no Android device or emulator, no macOS, and no test accounts, and production data must not be written. As a result:
- No screen was exercised on a device.
- No signed-in journey (enquiry, site visit, CRM, panel and so on) was run.
- Start-up time, frame rate and memory use were not measured.
- Nothing was tested on iOS.

These items are listed as owed rather than passed. See [20](20_TEST_ENVIRONMENT_AND_METHODOLOGY.md) and [23](23_FINAL_MOBILE_ENTERPRISE_QA_REPORT.md).

## Decisions needed from you

1. **Review the MOB-016 change.** It touches the sign-in/sign-out path; only the cache is affected.
2. **Approve `npx expo install --fix`.** 15 native packages are behind SDK 58, so `npm run verify` fails. A rebuild is needed afterwards.
3. **Website changes:** add a cache header for the project list (MOB-004), and confirm whether logout revokes the session (MOB-005).
4. **Design:** the brief describes a burgundy "Agent M" design with AI Overview and sponsored results. This app uses the website's green design and has none of those features. The existing design was preserved, not changed. Confirm which design applies to mobile.
5. **Product:**
   - Bengaluru (446 projects), Delhi NCR (69) and Hyderabad (15) can't be picked as a Home city (MOB-011).
   - WhatsApp buttons fail the contrast guideline (MOB-017).
6. **Housekeeping:** remove the personal WhatsApp images from the repo root before committing (MOB-012).

## Where things are

Bug tracker: [15](15_MOBILE_BUG_TRACKER.md) · Changes: [17](17_MOBILE_CHANGELOG.md) · Release readiness: [18](18_MOBILE_RELEASE_READINESS.md) · Risks: [19](19_REMAINING_ISSUES_AND_RISKS.md).

The separate files the brief asks for, and where each one's content is:

| Requested file | Covered in |
|---|---|
| `MOBILE_PROJECT_ARCHITECTURE` | [02](02_MOBILE_PROJECT_ARCHITECTURE.md) |
| `MOBILE_DATABASE_INVENTORY` | [02](02_MOBILE_PROJECT_ARCHITECTURE.md) |
| `MOBILE_PLATFORM_COMPATIBILITY` | [02](02_MOBILE_PROJECT_ARCHITECTURE.md) |
| `MOBILE_SCREEN_INVENTORY` | [03](03_COMPLETE_SCREEN_AUDIT.md) |
| `MOBILE_FEATURE_INVENTORY` | [04](04_FEATURE_FUNCTIONALITY_AUDIT.md) |
| `MOBILE_API_INVENTORY` and `MOBILE_API_AUDIT` | [05](05_MOBILE_API_AUDIT.md) |
| `MOBILE_SECURITY_AUDIT` | [07](07_MOBILE_SECURITY_AUDIT.md) |
| `MOBILE_PERFORMANCE_BEFORE_AFTER` | [08](08_MOBILE_PERFORMANCE_AUDIT.md) |
| `MOBILE_UI_UX_ACCESSIBILITY_AUDIT` | [11](11_UI_UX_ACCESSIBILITY_AUDIT.md) |
| `MOBILE_RELEASE_READINESS` | [18](18_MOBILE_RELEASE_READINESS.md) |
| `MOBILE_DEPENDENCY_INVENTORY` | [22](22_DEPENDENCY_AND_LIBRARY_AUDIT.md) |
