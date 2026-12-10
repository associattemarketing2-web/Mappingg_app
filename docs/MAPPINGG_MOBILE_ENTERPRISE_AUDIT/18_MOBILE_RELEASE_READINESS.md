# 18 — Release readiness (MOBILE_RELEASE_READINESS)

No build was started and nothing was submitted. Identifiers and signing were not changed.

## Verdict

**Android: not ready to submit from this audit's evidence alone.** Code-level gates pass, but no release build has been installed and exercised on a device since these changes (and the uncommitted 9 Dec work), and `npm run verify` fails on native package versions. **iOS: not ready** — never built.

## Android checklist

| Item | Status | Notes |
|---|---|---|
| Application ID `app.mappingg.realestate` | ✅ | Unchanged (memory: production builds owned by @mappingg/mappingg) |
| versionCode / versionName | ✅ | EAS remote auto-increment; `1.0.0` |
| Signing | ✅ EAS-managed | Not inspected (no EAS access used) |
| AAB | ✅ configured | `eas.json` production `app-bundle` |
| Permissions minimal and justified | ✅ | Location (foreground), camera (staff HR), notifications |
| Target SDK meets Play requirement | ⚠ verify | SDK 58 default; check at submission |
| Native versions match SDK | ❌ | MOB-009 — run `npx expo install --fix`, rebuild |
| Push (FCM) | ⚠ | Needs `GOOGLE_SERVICES_JSON` on EAS or push silently off |
| Licensed satellite tiles | ⚠ | Production EAS build fails without them (by design) |
| Data safety form | ❌ **Rejected 8 Dec (MOB-018)** — location not declared; fix steps in `docs/PLAY-STORE-RELEASE.md` §0. | Must declare: location (approximate + precise, optional), personal info (name, email, phone), app interactions/enquiries, device push token; data encrypted in transit; account deletion available in-app |
| Account deletion | ✅ | In-app screen + web fallback (`docs/ACCOUNT-DELETION.md`) |
| Payments policy | ✅ | Nothing sold in-app; checkout hosts blocked |
| Store assets | ⚠ not reviewed | `store-assets/` exists |
| Device regression on release build | ❌ | Owed — see [09](09_ANDROID_PLATFORM_AUDIT.md) |
| P1 fix reviewed (MOB-016) | ⚠ | Touches sign-in/out path; review + two-account device check |
| Repo hygiene before commit | ⚠ | MOB-012 personal images in repo root |

## iOS checklist

Bundle id `com.mappingg.app` ✅ · permission strings ✅ · encryption declaration ✅ · in-app account deletion ✅ · **first build, APNs key, signing/provisioning, iPad decision (`supportsTablet`), App Privacy answers, device test — all owed** ([10](10_IOS_PLATFORM_AUDIT.md)).

## Recommended order

1. Commit the 9 Dec sync work and this audit as separate commits (after removing MOB-012 files from the repo root).
2. Approve and run `npx expo install --fix` (MOB-009); `npm run verify` must pass.
3. `npm run build:apk` (preview) → full device pass from [09](09_ANDROID_PLATFORM_AUDIT.md) incl. two-account check for MOB-016.
4. Website: cache header for pins (MOB-004); decide MOB-005 (session revocation).
5. `npm run build:prod` → internal testing track (draft, per `eas.json` submit config) → promote after sign-off.
