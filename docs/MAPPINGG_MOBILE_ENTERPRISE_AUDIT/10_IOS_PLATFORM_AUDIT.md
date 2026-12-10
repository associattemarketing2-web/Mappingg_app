# 10 — iOS platform audit

**All iOS testing: BLOCKED** — no macOS / Xcode / simulator available, and no iOS build exists in the project history (EAS can build iOS in the cloud, but that needs an Apple Developer account and approval). Android success does not imply iOS success.

## Configuration review (CODE REVIEW)

| Item | Value | Notes |
|---|---|---|
| Bundle identifier | `com.mappingg.app` (production) / `.preview` / `.dev` | `app.config.ts` |
| Version / build | `1.0.0`; build number managed remotely by EAS | `eas.json` |
| Deployment target | Expo SDK 58 default (not overridden) | Confirm in SDK 58 docs |
| Tablet | `supportsTablet: true` — **iPad layouts have never been checked**; either test on iPad or set to `false` before submission | Risk R-06 |
| Info.plist | `NSLocationWhenInUseUsageDescription`, `NSCameraUsageDescription`, `ITSAppUsesNonExemptEncryption: false` | Present and specific |
| Privacy manifest | Not configured explicitly; Expo modules ship their own — verify App Store Connect's privacy report on first build | — |
| Push | APNs via expo-notifications; needs APNs key in EAS credentials | Not set up (no evidence) |
| Keychain | `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` | Good |
| Sign in with Apple | Not needed: no third-party sign-in on iOS (Google sign-in isn't implemented) | App Store guideline 4.8 |
| Account deletion | In-app (`delete-account`) | Guideline 5.1.1(v) ✅ |
| In-app purchases | None; checkout hosts blocked in WebViews; subscription screens are view-only | Guideline 3.1.1 — confirm wording on Subscription/Premium screens doesn't direct users to buy outside the app |

## iOS-specific checks owed

Safe areas (notch / Dynamic Island) on the Home hero and map controls; keyboard avoidance on forms; WKWebView cookie behaviour for the panel (`sharedCookiesEnabled`) — the session hand-off in `bootHtml` relies on `document.cookie` and should be verified on iOS specifically; YouTube inline playback; MapLibre on iOS; push permission and tap-to-open.
