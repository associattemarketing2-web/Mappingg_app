# 02 — Mobile project architecture (discovery)

Covers the requested MOBILE_PROJECT_ARCHITECTURE, MOBILE_DATABASE_INVENTORY and MOBILE_PLATFORM_COMPATIBILITY inventories. Screens → [03](03_COMPLETE_SCREEN_AUDIT.md), features → [04](04_FEATURE_FUNCTIONALITY_AUDIT.md), APIs → [05](05_MOBILE_API_AUDIT.md), dependencies → [22](22_DEPENDENCY_AND_LIBRARY_AUDIT.md). Everything below was read from the code, not inferred from file names.

## Stack

| Item | Value | Source |
|---|---|---|
| Framework | **Expo SDK 58** (managed, Continuous Native Generation — no `android/` or `ios/` in git) | `package.json`, `.gitignore` |
| React Native / React | 0.88.1 / 19.3.0, Hermes | `package.json`, export output (`.hbc`) |
| Language | TypeScript 6.0 (strict), 168 source files, ~20 k lines | `tsconfig.json`, `wc -l` |
| Navigation | Expo Router 58 (file routes in `src/app/`, typed routes on) | `app.config.ts` `experiments.typedRoutes` |
| Server state | TanStack React Query 5 — retries only network/timeout/5xx/parse; pauses offline (NetInfo); refetch on foreground | `src/providers/QueryProvider.tsx` |
| Client state | React context providers (Auth, Toast, GuestGate, PrefAsk, PlanGate, Push); no Redux/Zustand | `src/providers/` |
| Maps | MapLibre React Native 11 (native vector/raster), OSM / Esri / optional MapTiler & ArcGIS tiles; Leaflet WebView fallback (`WebMap.tsx`) | `src/components/map/` |
| Backend | The Mappingg website's own Next.js API at `https://www.mappingg.com` (no separate mobile backend) | `src/constants/config.ts` |
| Build / release | EAS Build (development / preview APK, production AAB), remote version codes | `eas.json` |

## Layers

```
src/app/            screens (Expo Router) — presentation + screen state
src/components/     reusable UI (ui/, map/, panel/, home/, auth/, saved/, subscription/)
src/hooks/          data hooks (React Query wrappers, location, likes, pull-to-refresh)
src/providers/      app-wide context (auth session, guest gate, plan gate, push, toasts, query client)
src/services/       API access — one HTTP client (api/client.ts) + one module per area
src/lib/            pure logic (search, slugs, city/locality grouping, field visibility, session cookie parsing, WebView bridge scripts)
src/constants/      config, theme tokens, status labels, map tiles, contact links
src/types/models.ts shared data types
```

Business logic is in `lib/` and `services/` and is unit-tested; screens mostly compose hooks. There is one HTTP entry point (`apiRequest`) — no duplicated fetch logic except two deliberate fire-and-forget calls (optional Google Sheet copy, WebView-internal fetches).

## Authentication and session

- The website's `mg_session` cookie (signed JWT, 60-day rolling) is captured from `Set-Cookie` on login/sign-up/OTP and stored **only** in `expo-secure-store` (Android Keystore / iOS Keychain, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). Requests send it as a `Cookie` header with `credentials: 'omit'`, so the platform cookie jar is not used. (`src/services/sessionStore.ts`, `src/services/api/client.ts`, `src/lib/session.ts`)
- Launch: token read, locally expired tokens dropped, cached user shown at once, then `/api/auth/session` confirms. Offline → stays signed in with an "offline" flag; 401 → signed out with "session ended". Foreground → re-check and renew. (`AuthProvider.tsx`)
- Authorization is entirely server-side; the app only hides features by role (`isBuyer/isAgent/isDeveloper/isStaff`, `panelOf`).
- Sign-in methods: email + password, WhatsApp OTP, "quick" OTP account creation. Google sign-in is not implemented (needs backend change — `docs/FEATURES.md`).

## Local storage inventory (MOBILE_DATABASE_INVENTORY)

There is **no local database** (no SQLite / Realm / WatermelonDB). Stored on the phone:

| What | Where | Sensitive | Expiry / invalidation |
|---|---|---|---|
| Session token `mappingg.session` | SecureStore (Keystore/Keychain) | **Yes** | Removed on sign-out, 401, or local JWT expiry |
| Last account (name, role, email, mobile) `mappingg.user` | SecureStore | Personal data | Removed with the token |
| Public pins and map layers (`query-cache/*.json`) | App documents directory (expo-file-system) | No (public data) | 14 days max; always treated as stale → refetched on use |
| Pin logo images | Cache directory `pin-logos/` (`logoCache.ts`); their sizes in AsyncStorage | No | OS may clear the cache dir |
| Guest free-view counters (`mappingg.guestViews.v1`), "what are you looking for" prompt state | AsyncStorage | No | Per device |
| Panel WebView cookies, DOM storage, HTTP cache | Android WebView / WKWebView stores | **Yes (session cookie — see MOB-005)** | Not cleared on sign-out |

No passwords are stored anywhere (grep for password storage: only form state and request bodies).

## Server-side data (read via API)

Public tables reached through the website's `/api/db` read proxy: `pins`, `infra_markers`, `roads`, `map_settings`, `infra_types`, `area_boundaries`. Private tables are refused (verified: `/api/db` `leads` → HTTP 401). Account data goes through `/api/my/*`, `/api/cp/*`, `/api/buyer/*`, `/api/subscriptions/*` with the session. Live row counts on 10 Dec 2026: 949 pins, 15 infra markers, 11 roads, 1 infra type, 4 area boundaries, 964 developers.

## Native capabilities in use

| Capability | Module | Permission |
|---|---|---|
| Foreground location ("Near me", city pick) | expo-location | `ACCESS_FINE/COARSE_LOCATION`, `NSLocationWhenInUseUsageDescription`; background location explicitly blocked |
| Camera (HR attendance selfie inside staff panel WebView only) | WebView `getUserMedia` | `CAMERA`, `NSCameraUsageDescription`; hardware marked optional (`plugins/withOptionalHardware.js`) |
| Push notifications | expo-notifications (FCM on Android; needs `google-services.json`) | Android 13 notification permission asked after sign-in |
| Secure storage | expo-secure-store | — |
| Files / share (panel exports, invoices) | expo-file-system, expo-sharing, expo-print | — |
| Video | expo-video, YouTube in WebView | — |
| In-app browser | expo-web-browser | — |
| Deep links | scheme `mappingg://` (Expo Router) | — |

No background tasks, no analytics SDK, no crash-reporting SDK, no payment SDK in the app (in-app purchases are deliberately absent; payment hosts are blocked in the panel WebView).

## Platform compatibility (MOBILE_PLATFORM_COMPATIBILITY)

| Platform | Configured | Built during audit | Evidence of earlier builds |
|---|---|---|---|
| Android | Yes — package `app.mappingg.realestate` (production), portrait, predictive back off | JS bundle only (`expo export`) | Git history ("done apk", 17 Oct 2026); `docs/PLAY-STORE-RELEASE.md` |
| iOS | Yes — bundle `com.mappingg.app`, tablet supported, Info.plist strings set | No (no macOS) | None found |
| Web | Disabled (`platforms: ['android','ios']`) | — | — |

Minimum OS versions are Expo SDK 58 defaults (not overridden in `expo-build-properties`); confirm against the SDK 58 docs before store submission.
