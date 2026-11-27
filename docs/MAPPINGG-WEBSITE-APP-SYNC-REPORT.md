# Mappingg website → app sync report — 26 Nov 2026

Scope: every website commit since the app's last full sync (website `39bc4fb`, 17 Nov 2026 —
see `docs/FEATURES.md` for the earlier syncs of Oct–17 Nov), up to website `d13b61c`
(26 Nov 2026) plus the website's uncommitted working tree. The website is the source of truth;
the app keeps its own design. No backend, database or production data was changed.

## 1. Architecture (unchanged, verified)

- **One backend, one database.** The app calls the website's own routes over HTTPS
  (`EXPO_PUBLIC_API_BASE_URL` → `https://www.mappingg.com`). No app database, no hardcoded projects.
- **Map data = the website's map data.** Pins come from the same `/api/db` `pins` select the
  website's live map makes (hidden pins removed server-side, same `field_visibility` rules), so
  IDs, numbers, coordinates, status, price, configuration, developer and locality are identical.
  Admin adds / edits / hides / deletes show in the app on the next fetch (below).
- **Admin panels** are the website's pages inside the app's panel WebView, so every admin module
  (including the ones added this week) works with the same permissions automatically.

## 2. Website changes since 17 Nov and their status in the app

| # | Website change (commit) | Affects app? | Status |
|---|---|---|---|
| 1 | Map card green certification + `GET /api/map/green` (1f3d9bf, 20 Nov) | Yes | **Implemented** |
| 2 | Unit types beyond BHK (`unitKinds`, `configLabel`, FAQ `offeringText`) (86ed923/97b9cab, 18 Nov) | Yes | **Implemented** |
| 3 | `withSqft` area unit (c5c53ba, 20 Nov) | Yes | **Implemented** |
| 4 | Project page: “About” without empty “()”, highlights split on `\|` / newline / • (2163321, 22 Nov) | Yes | **Implemented** (highlights already split that way) |
| 5 | `/api/project-quickview` sent uncached so “Publish update” shows on next open (8be6724) | Yes | **Implemented** (refetch on every open) |
| 6 | Quick view finds the intake record via `pin_id` / submission fallbacks; configs include unit kinds | Server-side | Automatic |
| 7 | Developer “Edit all details” → `POST /api/my/projects/full-edit` (ffe5bf4, 18 Nov) | Yes | **Implemented** in native My projects; automatic in the developer panel |
| 8 | Password-reset code by email (80fbb36, 19 Nov) | Yes | Already in app (19 Nov) — verified |
| 9 | Company name → Associatte Ai Technologies LLP; consent texts v2026-11 (1e5f110, 26 Nov) | Yes | **Implemented** (contact consent labels) |
| 10 | `/api/db`: internal pin fields stripped for the public; operator filters (`$regex`…) refused (2163321) | Check | No change needed — app requests none of those fields and only uses plain `eq` filters (verified live) |
| 11 | Shared (cross-instance) rate limits on login / OTP / reset / signup | Check | No change — app already shows the 429 message |
| 12 | Admin: HR & Attendance, Event registrations, WhatsApp Inbox, Pins Data, grouped nav, dev-assign, developer mandate company, DB-guard banner, notification bell | Panel | Automatic; **added** tab icons/labels and camera access for the HR selfie |
| 13 | Live map viewport culling / clustering (22 Nov) | No | Web-only performance work; the app already draws pins as MapLibre layers |
| 14 | `/event` launch page, app-launch banner, SEO hubs, blog thumbs, WhatsApp bot/scheduling, gateway, salary slips, payroll | No | Website / back-office only |
| 15 | Uncommitted on the website: admin web-push (`app/api/admin/push`, `lib/web-push.ts`, `public/sw.js`) | Not deployed | Not synced — web push does not run inside a WebView; revisit when it ships |

## 3. Implemented in the app

1. **Green certification on the map card** — `src/lib/green.ts` (same three-step rule as the
   website: public custom field → project text → `/api/map/green`), `useMapGreen` (one request,
   loaded when the first card opens, cached 5 min), shown as a leaf pill under the status in
   `PinSheet`. The project page uses the details-panel value and falls back to the same rule.
2. **Unit types** — `src/lib/unitKinds.ts` ports `unitKinds` / `configLabel` / `bhkSizes`.
   Project key facts and list-card chips show “3, 4 BHK · Penthouse”; the configurations FAQ says
   “offers 3 and 4 BHK homes and penthouses”.
3. **Area unit** — `withSqft` on the pin card and project page (“2 acres” no longer becomes
   “2 acres sq.ft”).
4. **About text** — empty “()” removed.
5. **Fresh project details** — quick view `staleTime: 0`: the cached copy shows instantly and is
   refreshed every time a project opens, matching the website's no-cache change.
6. **Edit all details** (approved developers) — My projects → “Edit all details” calls
   `/api/my/projects/full-edit` and opens the full form in the in-app browser; plan refusals (402)
   show the plan popup; the list refreshes afterwards.
7. **Company name** in the contact-form consent checkboxes.
8. **Panel** — icons and short bottom-bar labels for the new tabs; `mediaCapturePermissionGrantType`
   plus Android `CAMERA` / iOS `NSCameraUsageDescription` so the HR check-in selfie works inside
   the app (the OS still asks the person once). **Needs a new native build.**

No dead buttons were found among the screens touched; the only new button (“Edit all details”)
calls the real server route. Design: only the existing components, colours and fonts were used.

## 4. Environment variable mapping

| Website | App | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` / canonical origin | `EXPO_PUBLIC_API_BASE_URL` | `https://www.mappingg.com`; https enforced for preview/production in `app.config.ts` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | — | App gets the key id from the server's order response (unchanged) |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | — | Not used; app uses OSM / licensed tiles (`EXPO_PUBLIC_MAP_*`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (website `.env.local`, uncommitted push work) | — | Web push only |
| New this week: `WHATSAPP_META_*`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID`, `WHATSAPP_OTP_TEMPLATE*`, `WA_GATEWAY_URL/SECRET`, `HR_DATABASE_URL` | — | **Server secrets — must never be in the app.** Not copied. |
| `DATABASE_URL`, `AUTH_SECRET`, SMTP, Razorpay secret, storage keys, `CRON_SECRET`, `SUBSCRIPTIONS_*` | — | Server-only; app reads the subscription switch from `/api/subscriptions/plans` |

No `.env` file was copied or overwritten. `npm run check:env` passes.

## 5. Sync / freshness of admin data

| Data | How the app gets the latest |
|---|---|
| Pins (map + lists + project pages) | React Query, stale after 3 min; refetch on app foreground and pull-to-refresh; hidden/deleted pins disappear on the next fetch (server filters them) |
| Project details panel | Refetched on every open (new) |
| Green certifications | 5 min |
| Map layers, developer directory | 10 / 30 min, pull-to-refresh |
| Subscriptions, account data | Fetched on screen open, invalidated after every change |
| Admin modules | Live website pages in the panel |

No realtime channel was added (not needed for this data; would require backend work).

## 6. Testing

| Check | Result |
|---|---|
| `tsc --noEmit` | 0 errors (after `npm install` — `expo-print` was missing locally — and regenerating Expo typed routes, which were stale for the 17 Nov screens) |
| `eslint` | clean |
| `jest` | 96/96 (10 new tests in `websiteSyncNov26.test.ts`, using the website's own expected values). `panelBridge.dom.test.ts` (unchanged code) is timing-sensitive and failed in 2 of 7 runs under load |
| `check:isolation`, `check:env` | pass |
| `smoke:api` (read-only, production) | 11/11 — 933 public pins, layers, 960 developers, private tables refused |
| App vs website logic on **all 933 live pins** (`configLabel`, `withSqft` run from both codebases) | **0 differences**; 226 pins have non-BHK unit types now shown |
| `/api/map/green` live | 200, `{"937":"IGBC certified · Gold rating"}` |
| `/api/db` live | internal fields absent; `$regex` filter → 400 (app unaffected) |
| `/api/my/projects/full-edit` live without a session | 401 as expected |
| `/api/project-quickview` cache header | `max-age=0, must-revalidate` |

**Not tested (needs a device and test accounts):** signed-in flows on a phone (developer
“Edit all details”, HR selfie in the panel), admin add → app shows it end to end. These use the same
server routes as the website; please test on a new dev/preview build.

## 7. Remaining items / decisions for you

1. **New native build required** (camera permission). The Play Store data-safety form should
   mention camera use for staff attendance. If you'd rather not add camera to the public app,
   revert the 3 camera lines in `app.config.ts` and `PanelWebView.tsx`; HR then still works on
   the website.
2. Still open from earlier syncs (need backend approval): Bearer-token auth for mobile, Google
   sign-in for the app, agent enquiry history API (`docs/API.md`).
3. Website web-push for admins is uncommitted; WebView won't receive it — native push would be a
   separate project.
4. Flaky timing test `panelBridge.dom.test.ts` — worth replacing its fixed sleeps.

## 8. Modified files (Mappingg_app)

- `app.config.ts` — camera permission / usage text
- `src/app/contact.tsx` — company name in consent labels
- `src/app/my-projects/index.tsx` — “Edit all details”
- `src/app/project/[slug].tsx` — config label, area unit, about cleanup, green fallback
- `src/components/ProjectCard.tsx` — config label chip
- `src/components/map/PinSheet.tsx` — green certification, area unit
- `src/components/panel/PanelWebView.tsx` — media capture for HR selfie
- `src/components/panel/panelTabs.ts` — new tab icons / short labels
- `src/hooks/usePublicData.ts` — `useMapGreen`, quick view always revalidated
- `src/lib/projectMeta.ts` — `offeringText`, configurations FAQ
- `src/services/account.ts` — `openFullEdit`
- `src/services/publicData.ts` — `fetchGreenByNumber`
- New: `src/lib/green.ts`, `src/lib/unitKinds.ts`, `src/lib/__tests__/websiteSyncNov26.test.ts`
- Docs: `docs/FEATURES.md` (new section), this report

Website repo: no files changed.
