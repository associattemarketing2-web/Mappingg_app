# 15 — Mobile bug tracker

Priorities: **P0** data loss / corruption / security breach / crash on a critical journey · **P1** broken search, API, project data, auth, navigation · **P2** slow loading, repeated calls, memory, wrong filters, layout · **P3** minor.

Status: **Fixed** (code changed + automated verification) · **Fixed – device check owed** · **Open** · **Open – needs approval** · **Open – backend** · **Not a bug** · **Not reproduced**.

One P1 (privacy) defect was found and fixed (MOB-016). No P0 defects were found in the code paths and live data that could be exercised (see [20](20_TEST_ENVIRONMENT_AND_METHODOLOGY.md) for what could not be exercised).

| ID | P | Area | Title | Status |
|---|---|---|---|---|
| MOB-016 | **P1** | Privacy / data | Previous account's CRM leads, subscription, invoices and portfolio stayed cached after sign-out and could show to the next account | Fixed – device check owed |
| MOB-001 | P2 | Performance / UX | Pull-to-refresh spinner shown for every background refresh (15 screens) | Fixed – device check owed |
| MOB-002 | P2 | Performance / size | 30 unused font files (6.5 MB) shipped in the app | Fixed – device check owed |
| MOB-003 | P3 | Security | YouTube WebView accepted any URL that merely starts with the site origin | Fixed |
| MOB-004 | P2 | Performance (backend) | Project list request takes 4–5.7 s whenever the CDN copy has expired | Open – backend |
| MOB-005 | P2 | Security | Panel WebView keeps the session cookie after app sign-out | Open – needs approval |
| MOB-006 | P3 | Privacy | Push token stays registered if sign-out happens offline | Open |
| MOB-007 | P3 | Security | Panel WebView trusts bridge messages from any frame | Open |
| MOB-008 | P3 | Security | Brochure viewer loads pdf.js from a CDN without integrity check | Open |
| MOB-009 | P3 | Release | 15 Expo/RN packages behind the SDK 58 expected patch versions (`npm run verify` fails) | Open – needs approval |
| MOB-010 | P3 | Tooling | `npm audit`: 8 advisories, all in build tooling | Open – needs approval |
| MOB-011 | — | Product | Home city picker lists only Pune and Mumbai; ~530 projects (Bengaluru 446, Delhi NCR 69, Hyderabad 15…) can't be chosen as a city | Open – product decision |
| MOB-012 | P3 | Repo hygiene | WhatsApp export (Play Console screenshots) untracked and not git-ignored in the repo root | Open |
| MOB-018 | **P1** | Release / policy | Google Play: "Invalid Data safety form" — precise & approximate location not declared (version code 4, enforced 8 Dec 2026) | Open – owner action in Play Console (steps written) |
| MOB-013 | P3 | Docs | `docs/FEATURES.md` said project videos are thumbnail-only; the app plays them inline | Fixed (doc updated) |
| MOB-017 | P3 | Accessibility | WhatsApp buttons: white text on `#25d366` is 1.98:1 (AA needs 4.5:1); gold text on invoice 2.88:1 | Open – needs design approval |
| MOB-014 | — | Leads | Double-tap could create duplicate leads | Not reproduced |
| MOB-015 | — | Data | Pin #196 plotted in Dubai, far outside other pins | Not a bug |

---

### MOB-016 — Previous account's private data kept in the cache after sign-out (P1)
- **Evidence (code + test):** `AuthProvider` removed only queries under `['me', …]` on sign-out and sign-in (`grep removeQueries src` → 2 hits, both `['me']`); sign-up removed nothing. Account data is also cached under `['cp', …]` (CRM leads: client names, phones, notes; price outlook), `['sub', …]` (current plan, payment history, invoices, notices), `['buyer', …]` (portfolio, service requests) and `['quickview', n]` (loaded on the account's plan). These stayed in memory for `gcTime` = 30 min.
- **Failure scenario:** shared office phone — agent A opens CRM, signs out; agent B signs in within 30 min and opens CRM → React Query returns A's cached leads immediately; if A's fetch was < 60 s ago (`staleTime`) it is not even refetched, so B sees A's client list until it goes stale. Same for subscription/invoices and buyer portfolio.
- **Fix:** `src/services/accountCache.ts` — `clearAccountQueries` removes every query except an allow-list of public ones (pins, map layers, green labels, developer directory, plan list, OTP flag). Called in `dropSession` immediately after the token is dropped (before any re-render), at the end of sign-in, and after sign-up. An allow-list, so future account queries are covered without changes. Memory only — nothing is deleted on the server or on disk.
- **Verification:** `src/services/api/__tests__/accountCache.test.ts` (3 tests) seeds every key the app uses and asserts all 20 private keys are dropped and all 6 public keys kept; unknown keys default to private. `tsc`, `eslint`, full Jest — PASS.
- **Owed (device + two test accounts):** sign in as A, open CRM / Subscription, sign out, sign in as B, open the same screens → only B's data, with a loading state first.
- **Review note:** this touches the sign-in / sign-out path (cache only; tokens, storage and server calls unchanged). Please review before release.

### MOB-001 — Pull-to-refresh spinner shown for every background refresh
- **Evidence:** 15 screens bound `RefreshControl refreshing` to React Query's `isRefetching` (`grep isRefetching src` before the fix: Home, Explore, Projects, Browse, Project page, Saved, CRM, Missing projects, My land, My projects, Notifications, Premium, Subscription). `isRefetching` is true for *any* background fetch, not only a pull.
- **Root cause:** `src/services/queryPersist.ts` restores the saved pin list with `updatedAt: 0` (deliberately stale), so on every launch Home/Projects/Explore immediately refetch in the background → the top-of-screen refresh spinner appears for the whole request. Measured request time on a CDN miss: 4.0–5.7 s (MOB-004). The same happens on every return to the foreground after 3 min (focus refetch). To a user this looks like the screen "reloading" even though the data is already shown.
- **Fix:** new `src/hooks/usePullToRefresh.ts` — the spinner follows only a refresh the person started by pulling; background refreshes stay silent and swap the data in when it arrives. Applied to all 15 call sites. No visual change to any screen.
- **Verification:** 5 new tests (`src/hooks/__tests__/usePullToRefresh.dom.test.tsx`): idle by default, shows during a pull, hides on success, hides on failure (no endless spinner offline), tolerates sync throw / void return, no state update after unmount. `tsc`, `eslint`, full Jest suite, Android export — PASS.
- **Owed:** on-device check that pull-to-refresh still shows and hides on Home, Projects and a signed-in list.

### MOB-002 — 30 unused font files shipped in the app
- **Evidence:** `expo export --platform android` before the fix: 37 `.ttf` assets, 10,055 KB. The app uses 5 Inter weights, Ionicons and MaterialCommunityIcons.
- **Root cause:** `import { Inter_400Regular, … } from '@expo-google-fonts/inter'` loads the package's main file, which `require`s all 18 Inter files; `import { Ionicons } from '@expo/vector-icons'` loads `build/IconsLazy.js`, which `require`s all 19 icon families. Metro ships every asset that is `require`d, used or not.
- **Fix:** per-weight Inter imports in `src/app/_layout.tsx`; per-family icon imports (`@expo/vector-icons/Ionicons`, `…/MaterialCommunityIcons`) in the 41 files that used the package root. No icon, weight or style changed.
- **Verification:** re-export after the fix: **7 `.ttf`, 3,336 KB** (−6.5 MB); JS bytecode 4,272,499 → 4,101,750 bytes; modules 1,642 → 1,581. `tsc`, `eslint`, Jest — PASS.
- **Owed:** on-device glance that icons and all five weights render (fonts are loaded up front in `_layout.tsx`, so a missing one would show as a box/system font on the first screen).

### MOB-003 — YouTube WebView origin prefix check
- **Evidence:** `src/components/YouTubePlayer.tsx` `keepInside` allowed `url.startsWith('https://www.mappingg.com')`, which also matches `https://www.mappingg.com.example.net/…`.
- **Impact:** low — only a top-frame navigation inside the video card, and the embed only links to YouTube.
- **Fix:** exact origin, or origin followed by `/`. `tsc`/lint/tests PASS. Only instance of this pattern in `src` (grep).

### MOB-004 — Project list slow whenever the CDN copy has expired
- **Evidence (10 Dec, 5 runs):** `GET /api/db` pins — 1,115,960 bytes JSON (Brotli on the wire), `cache-control: public, max-age=60`, `x-vercel-cache: HIT` → 84–150 ms; first request after expiry 4,016 ms and 5,702 ms. Every other public endpoint is < 350 ms.
- **Root cause:** server (website repo, not this app). With `max-age=60` and no `stale-while-revalidate`, the first visitor after each minute waits for the full database query + 1.1 MB serialisation. 16 % of the payload (183 KB) is project descriptions.
- **App-side mitigation already present:** the last list is saved on the phone and shown at once on launch (`queryPersist.ts`); MOB-001 removes the spinner that made the wait visible.
- **Recommendation (website):** `Cache-Control: public, s-maxage=60, stale-while-revalidate=600` on this response, so the CDN serves the last copy while refreshing; optionally drop `description` from the list query (the project page can load it).

### MOB-005 — Panel WebView keeps the session cookie after app sign-out
- **Evidence (code review):** `src/lib/panelBridge.ts` `bootHtml` writes `mg_session` into the WebView with `document.cookie` (Max-Age 60 days, not HttpOnly). `signOut` in `AuthProvider` clears secure storage and calls `/api/auth/logout`, but nothing clears the WebView cookie store (`grep -i cookiemanager|clearCookies src` → none).
- **Impact:** only for accounts that open the panel (staff, approved developers). The next panel open checks the email and signs a different account out (`bootHtml` `who()`), so another person can't see the old panel through the app UI. The residual risk is the token itself remaining in the WebView's on-disk cookie store until it expires — material only if the server does **not** revoke sessions on logout (not verifiable from this repo).
- **Options (approval needed):** (a) preferred: server revokes the JWT on `/api/auth/logout` (session version / deny-list); (b) app: add `@react-native-cookies/cookies` and clear cookies on sign-out — new native dependency, new build.

### MOB-006 — Push token stays registered after an offline sign-out
- **Evidence (code review):** `src/services/push.ts` `unregisterPush` forgets the token locally first, then calls `/api/push` and swallows any error. Signed out without a connection, the server keeps sending that account's notifications to the phone; the next person using the phone can see notification previews (titles/bodies) for the previous account until the token is replaced.
- **Recommendation:** keep a pending-unregister flag in secure storage and retry on next launch / reconnect.

### MOB-007 — Panel WebView trusts bridge messages from any frame
- **Evidence (code review):** on Android, `window.ReactNativeWebView` is available to every frame of the page; `PanelWebView.onMessage` acts on `download`, `open`, `share`, `clipboard` without checking the sender. Navigations are origin-restricted, but iframes are allowed (`isTopFrame === false → true`).
- **Impact:** low — needs a hostile iframe inside a mappingg.com panel page; actions still go through the share sheet / browser.
- **Recommendation:** website CSP `frame-src` allow-list on panel pages.

### MOB-008 — pdf.js from CDN without integrity
- **Evidence:** `src/app/brochure/[id].tsx` loads `cdnjs…/pdf.js/3.11.174/pdf.min.js` and its worker with no `integrity`. A CDN compromise would run script in a page whose origin is mappingg.com.
- **Recommendation:** add `integrity` + `crossorigin` to the script tag (hash from cdnjs), or bundle pdf.js with the app. Not changed in this audit because the brochure viewer can't be re-tested without a device.

### MOB-009 — Packages behind SDK 58 expected versions
- **Evidence:** `npx expo install --check` → 15 packages (e.g. `expo 58.0.25 → ~58.1.2`, `react-native 0.88.1 → 0.88.2`, `expo-router 58.0.31 → ~58.0.35`, `react-native-screens 4.30.1 → ~4.31.0`). `npm run verify` stops at `check:deps`.
- **Fix:** `npx expo install --fix`, then a new development build and a device regression pass (native code changes). Needs approval.

### MOB-010 — npm audit
- **Evidence:** `npm audit --omit=dev`: cross-spawn (critical), ws (high), minimatch, terser, node-forge (moderate/low). All are Node-side dependencies of Expo CLI / Metro / the dev server and build tooling (process spawning, websockets for the dev server, minification, cert generation); none is imported by `src/` or is a runtime library on the phone.
- **Fix:** `npm audit fix` (non-forced; do **not** use `--force`, which proposes downgrading Expo to 52). Lockfile change — approval.

### MOB-011 — Home city picker vs. project coverage
- **Evidence:** live data (`npm run verify:data` + bounding-box count): Pune 292, Bengaluru 446, Mumbai 120, Delhi NCR 69, Hyderabad 15, Dubai 1, Nashik 1, other 5. `cityGroups` lists only `HUB_CITIES` = Pune, Mumbai (same rule as the website's `/cities/*` pages). A visitor in Bengaluru is shown Pune by default (`index.tsx`: user city used only if it is in the list). "All cities (946)" does include everything.
- **Not changed:** Home is locked and this mirrors the website. Needs a product decision.

### MOB-012 — Personal images in the repo root
- `WhatsApp Unknown 2026-12-09 at 2.54.10 PM.zip` and its folder (5 JPEGs — screenshots of the Play Console policy issue, MOB-018) are untracked and not ignored; `git add .` would commit them. Move them out of the repo once MOB-018 is resolved.

### MOB-018 — Play Data safety form missing location
- **Evidence:** Play Console screenshots (repo root WhatsApp folder): "Data safety (Precise location not declared)" and "(Approximate location not declared)", version code 4, enforced 8 Dec 2026. Code confirms location leaves the device: developer "Use my current location" (`my-projects/edit.tsx`), channel-partner missing-project form (`cp-projects.tsx`), staff HR check-in in the panel WebView (`geolocationEnabled`); plus the server's IP-based city fallback (`/api/geo/ip`).
- **Fix:** declare both location types (collected, not shared, optional, app functionality) in Play Console and send for review — no code change or new build needed. Step-by-step in `docs/PLAY-STORE-RELEASE.md` §0. The draft form in §3 was also missing **Photos** (HR selfie, project pictures uploaded in the panel); added.
- **Also fixed in that doc:** it named the old EAS project/owner and package (`0f37ac60…`, `mapping`, `com.mappingg.app`) as the production target; now matches `app.config.ts` (`@mappingg/mappingg`, `app.mappingg.realestate`).

### MOB-013 — Docs drift
- `docs/FEATURES.md` ("Project video … ◐ YouTube thumbnail; tap opens YouTube") — the app now has an inline muted player (`YouTubePlayer.tsx`).

### MOB-017 — Low-contrast WhatsApp buttons and invoice gold text
- **Evidence:** computed WCAG contrast — white on `colors.whatsapp #25d366` = 1.98:1, used by `Button variant="whatsapp"` in sign-in, sign-up, WhatsApp OTP form and thank-you (15 px semibold text, so the 4.5:1 rule applies); `colors.gold #b8925a` on white = 2.88:1 (`subscription/invoice/[id].tsx` `brandEm`).
- **Not changed:** it alters the look of the buttons. Options that keep the WhatsApp identity: dark `ink` text on the same green (7.43:1), or white on WhatsApp's dark green `#075E54` (7.67:1). For the invoice, `goldDeep #8f6f42` on white is 4.65:1. Needs design approval.

### MOB-014 — Duplicate leads on double tap (not reproduced)
- Contact form, site visit and "Enquire now" each ignore taps while busy, and `Button` drops `onPress` while `loading`. React flushes the state update from a tap before the next tap is handled, so the guard holds. The server also de-duplicates enquiries (`already` flag). Needs a device check with a test account; no code change.

### MOB-015 — Pin #196 in Dubai (not a bug)
- `Oleander Residencies by Yoo`, location "Dubai Island A, Dubai", 25.29 / 55.31 — coordinates match the stated location.
