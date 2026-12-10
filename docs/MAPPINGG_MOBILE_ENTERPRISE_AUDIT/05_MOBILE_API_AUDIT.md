# 05 — Mobile API audit (MOBILE_API_INVENTORY + MOBILE_API_AUDIT)

Base URL: `https://www.mappingg.com` (from `EXPO_PUBLIC_API_BASE_URL`; `app.config.ts` refuses a non-HTTPS URL for preview/production builds). All calls go through `apiRequest` in `src/services/api/client.ts`.

## Client behaviour (all endpoints)

| Concern | Behaviour | Evidence |
|---|---|---|
| Timeout | 20 s default (8 s for `/api/geo/ip`), AbortController; reported as `timeout` | `client.ts`, `client.test.ts` |
| Cancellation | Caller's `AbortSignal` (React Query passes one) is linked; listener removed in `finally` | `client.ts` |
| Errors | Status → typed `ApiError` kind (401 unauthorized, 402 payment_required with plan info, 403, 404, 429, 4xx validation, 5xx server, bad JSON parse, network). Server message shown when present, safe default otherwise | `errors.ts`, `client.test.ts` |
| Retries | Queries: up to 3 with exponential backoff, **only** for network/timeout/5xx/parse. **Mutations never retry** → no duplicate leads from retries | `QueryProvider.tsx` |
| Auth | `auth: true` adds `Cookie: mg_session=…`; 401 on an authenticated call ends the session | `client.ts`, `AuthProvider.tsx` |
| Session renewal | Any `Set-Cookie: mg_session` is stored; `Max-Age=0` → signed out | `session.ts`, `lib.test.ts` |
| Offline | React Query `onlineManager` from NetInfo; queries pause and resume | `QueryProvider.tsx` |
| Deduplication | React Query de-duplicates concurrent queries with the same key | library behaviour |

## Endpoint inventory

Live results from 10 Dec 2026 (PC, Pune broadband; 5 requests each; see [20](20_TEST_ENVIRONMENT_AND_METHODOLOGY.md)). Authenticated endpoints were **not** called with a session (no test accounts; most create or change production data).

### Public reads

| Endpoint | Used for | Live result | Cache header |
|---|---|---|---|
| `GET /api/db?op={table:'pins'…}` | All projects (map, lists, pages) | 200 · 949 rows · **1,115,960 B** · 84–150 ms CDN hit, **4,016–5,702 ms on miss** (MOB-004) | `public, max-age=60` |
| `GET /api/db` `infra_markers` / `roads` / `infra_types` / `area_boundaries` / `map_settings` | Map layers | 200 · 15 / 11 / 1 / 4 / 1 rows · ~40 ms | `public, max-age=60` |
| `GET /api/db` `leads` (negative test) | — | **401** — private table refused ✅ | |
| `GET /api/developers` | Developer names + logos | 200 · 964 rows · 161 KB · ~57 ms | `public, max-age=60` |
| `GET /api/map/green` | Green certification per pin | 200 · empty object today · ~40 ms | `public, max-age=60` |
| `GET /api/project-quickview?n=` | Project details panel | 404 for `n=1` (no intake record) → app treats as "no extra details" ✅ · ~350 ms | `max-age=0` (deliberately fresh) |
| `GET /api/geo/ip` | City-level fallback when location is denied | 200 · ~300 ms | `private, max-age=1800` |
| `GET /api/auth/session` (no cookie) | Session check / OTP flag | 200 · `session: null` ✅ · ~306 ms | `max-age=0` |
| `GET /api/media/…` | Stored images (resizable `&w=`) | 200 · `image/webp` ✅ | |
| `GET /api/brochure/<pinId>` | Brochure viewer | not called (no known id with file at audit time) | |
| `GET /api/subscriptions/plans` | Plan list | not called | |

### Auth (POST, not executed — would send real OTPs / create accounts)

`/api/auth/login`, `/api/auth/signup`, `/api/auth/otp`, `/api/auth/otp-login`, `/api/auth/otp-quick`, `/api/auth/reset-password`, `/api/auth/logout`. Contract covered by unit tests of cookie capture and error mapping only.

### Signed-in (session cookie)

| Area | Endpoints | Negative test |
|---|---|---|
| Buyer | `GET/PUT/PATCH /api/my/profile`, `GET/PUT /api/my/compare`, `POST /api/my/mobile`, `GET/POST/DELETE /api/buyer/services`, `GET/POST/PATCH/DELETE /api/buyer/portfolio` | `/api/my/compare` without session → **401** ✅ |
| Leads | `POST /api/my/enquire` (enquiry + site visit), `POST /api/contact` (public) | not executed (creates leads) |
| Agent | `GET/PUT /api/my/favorites`, `GET/POST /api/my/cp-projects`, `GET/POST/PUT/DELETE /api/my/lands`, `GET/POST/PATCH/DELETE /api/cp/leads` (+ CSV), `GET /api/cp/future-price`, `GET /api/map/mandates`, `GET /api/sourcing-contact` | not executed |
| Developer | `GET/POST/PATCH/DELETE /api/my/projects`, `POST /api/my/projects/full-edit`, `GET/POST /api/my/notifications` | not executed |
| Subscriptions | `GET /api/subscriptions/current|history|invoices|invoices/<id>|notifications`, `POST …/notifications|cancel|city` | not executed |
| Account | `POST /api/my/account/delete` (password + `confirm: DELETE`) | unit-tested with a mocked server |
| Push | `POST /api/push` (`app_register` with session, `app_unregister` with token only) | unit-tested |

### Third-party

OSM / Esri / MapTiler / ArcGIS tiles (MapLibre), YouTube embed, cdnjs pdf.js (MOB-008), optional Google Apps Script lead-copy webhook (`EXPO_PUBLIC_LEAD_SHEET_WEBHOOK_URL`, HTTPS only, fire-and-forget), WhatsApp/phone/maps deep links.

## Findings

- No endpoint returned an unexpected shape; the app's parsers tolerate missing/odd fields (`str`/`num` normalisers, `Array.isArray` guards). Schema drift on the pin list is now detectable: `npm run verify:data` fails if any requested column disappears.
- No API keys or secrets in the bundle (gitleaks clean; only public `EXPO_PUBLIC_*` values; map keys are public client keys by design and documented as such).
- **MOB-004:** the pin list's cache policy is the single biggest latency risk (server-side fix).
- Authorization for other users' data (IDOR) could not be tested without two test accounts; the app never sends a user id for "my" data — the server derives it from the session — which is the correct pattern.
