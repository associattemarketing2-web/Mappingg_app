# 12 — Offline, network and app-lifecycle audit

All results are **CODE REVIEW** plus unit tests; network-condition testing on a device (slow 3G, switching, airplane mode) is **BLOCKED**.

| Requirement | Behaviour in code | Evidence |
|---|---|---|
| No crash without internet | Fetch failures become `ApiError('network')`; queries pause via `onlineManager` (NetInfo) | `client.ts`, `QueryProvider.tsx`, `client.test.ts` |
| No endless spinners | 20 s request timeout; location fix wrapped in `withTimeout`; panel shows an offline retry page; pull-to-refresh spinner now always clears on failure (MOB-001) | `reliability.test.ts`, `usePullToRefresh.dom.test.tsx` |
| Cached data shown offline | Pins + map layers persisted on disk (≤ 14 days) and shown at launch; screens show an error page only when there is **no** data (`isError && !data`) | `queryPersist.ts`, Home/Map/Projects/Explore |
| Recovery on reconnect | Paused queries resume; foreground triggers refetch of stale queries | React Query + `focusManager` from `AppState` |
| Important actions not silently lost | Mutations (enquiry, contact, site visit, CRM edits) are not retried or queued; on failure the user sees the error and the form keeps its input. **Not queued for later** — the user must resend | Screens' `catch` → `setError` / toast |
| Duplicate leads | Busy guards + server de-duplication (`already`) for enquiries; mutations never auto-retry | MOB-014 |
| Session expiry | Locally expired token dropped at launch; 401 on any authenticated call ends the session with a "session ended" state; foreground re-check renews or ends it | `AuthProvider.tsx`, `lib.test.ts` |
| Offline at launch while signed in | Stays signed in with the cached account, flagged offline; never locked out | `AuthProvider.tsx` |
| Stale data not shown as fresh | Saved copy is inserted with `updatedAt: 0` (stale) and replaced as soon as the network allows; no "updated just now" claims in the UI | `queryPersist.ts` |
| Background / foreground | Auth re-check, query refetch, map animation paused while hidden; no background tasks registered | `AuthProvider.tsx`, `LiveMap.tsx` |
| Timers / listeners cleanup | AppState, NetInfo, BackHandler, notification listeners all removed on unmount; intervals cleared. A few fire-once `setTimeout`s in `map.tsx` (pulse, open card after fly-to) are not cleared on unmount — harmless in React 18+ (no warnings, no leaks beyond a few seconds) | grep review |
| Offline sign-out | Device is always cleared; server logout and push unregister are best-effort (MOB-006) | `AuthProvider.signOut`, `push.ts` |

## Device scenarios still owed

Airplane mode at launch (signed out and signed in); toggling airplane mode on Home, Map and Project page; slow network (Android emulator network throttling or a 2G hotspot) to confirm no spinner hangs; lock/unlock while the panel is open; kill from recents during an enquiry submission; return after 30 min (session renew, data refresh without visible reload).
