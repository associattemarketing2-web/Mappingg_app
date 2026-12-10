# 03 — Complete screen audit (MOBILE_SCREEN_INVENTORY)

36 route files in `src/app/` (33 screens + 3 layouts). Built from the file tree and each screen's code — not from the brief's list. **Modules named in the brief that do not exist in this app:** splash/onboarding carousel (there is a native splash + a `welcome` screen), AI Overview, organic vs. sponsored results, "Agent M" design, floor-plan viewer as a separate screen (floor plans are part of the project page's details), videos screen, document viewer other than the brochure.

**Every screen below: on-device verification is BLOCKED** (no Android device/emulator, no macOS — see [20](20_TEST_ENVIRONMENT_AND_METHODOLOGY.md)). Columns record what the code does (CODE REVIEW) and what automated checks cover it.

Legend — L: loading state · E: error state with retry/message · ∅: empty state · ↻: pull-to-refresh · 🔒: needs sign-in / role.

## Tabs (`src/app/(tabs)/`)

| Screen | Purpose | L | E | ∅ | ↻ | 🔒 | Notes / findings |
|---|---|---|---|---|---|---|---|
| `index` Home | Hero photo with project pins on the buildings, city picker, live counts, search entry, live map preview, featured projects, explore-by-need | ✅ | ✅ (only when no cached data) | — | ✅ | Routes staff/approved developers to `/panel`, unverified partners to a pending gate, accounts without mobile to add-mobile | **MOB-001 fixed** (spinner during background refresh). Design untouched. City picker scope: MOB-011. Counts verified against live data (Pune: 290 projects, 75 localities, 106 developers, 195 with RERA) |
| `map` Live map | Full-screen MapLibre map, search + suggestions, near-me, legend, pin card, infra/road cards | ✅ | ✅ + list fallback if the native map fails | "No results" line keeps all pins | — | Guests: limited free pins (GuestGate) | Location denied → IP-area fallback, never blocks. Search algorithm unit-tested (`domain.test.ts`) |
| `projects` | Searchable, filterable (status/city/type), sortable list | ✅ | ✅ | ✅ | ✅ | — | MOB-001 fixed. FlatList (virtualised) |
| `explore` | Browse hubs (localities, developers, configurations, sizes, statuses) | ✅ | ✅ | — | ✅ | — | MOB-001 fixed |
| `saved` | Compare list (buyers) / favourites (agents) | via `SavedList` | ✅ | ✅ | ✅ | 🔒 | MOB-001 fixed |
| `account` | Profile entry, role-specific menu, sign out, delete account, legal links, push toggle, API env label | — | — | — | — | Partly | |

## Stack screens

| Screen | Purpose | L | E | ∅ | ↻ | 🔒 | Notes / findings |
|---|---|---|---|---|---|---|---|
| `welcome` | First-run welcome | — | — | — | — | — | |
| `project/[slug]` | Project page: facts, RERA verify, highlights, video, details (photos, unit table, floor plans, payment plans, 360° tour), FAQ, related, enquire / site visit / share / compare / like / WhatsApp / call / directions | ✅ | ✅ | ✅ unknown slug | ✅ | Enquire needs sign-in (guests → contact form) | MOB-001 fixed. Slug resolution verified for all 949 live pins (`verify:data`). Quick-view refetched on every open (staleTime 0) so admin edits appear |
| `browse/[kind]/index` | List of localities / developers / configs / sizes / statuses | ✅ | ✅ | ✅ | ✅ | — | MOB-001 fixed. All groups resolve (live check) |
| `browse/[kind]/[slug]` | Projects in one group | ✅ | ✅ | ✅ | — | — | Counts verified equal to group size (live check) |
| `compare` | Side-by-side up to 3 projects | ✅ | ✅ | ✅ | — | 🔒 buyer | |
| `favorites` | Agent favourites | via `SavedList` | ✅ | ✅ | ✅ | 🔒 agent | |
| `brochure/[id]` | View-only brochure (PDF via pdf.js or image) | ✅ | Message in page | "No brochure" message on 404 | — | — | MOB-008 (no SRI) |
| `site-visit` | Pick date (today + 60 days) and slot → saved on the lead | Button busy | ✅ inline | — | — | 🔒 (guests → sign-in or contact) | Double-submit guarded (MOB-014) |
| `contact` | Contact form (topics, buyer needs, opt-ins) | Button busy | ✅ inline validation | — | — | — | Email/phone/name validation in code |
| `thank-you` | Confirmation after contact / visit | — | — | — | — | — | |
| `auth/sign-in` | Email + password, WhatsApp OTP | busy | ✅ | — | — | — | |
| `auth/sign-up` | Buyer / developer / agent sign-up with OTP | busy | ✅ | — | — | — | |
| `auth/forgot-password` | Reset by email or mobile code | busy | ✅ | — | — | — | |
| `auth/add-mobile` | Required mobile for older/Google accounts | busy | ✅ | — | — | 🔒 | |
| `profile` | Buyer profile | ✅ | ✅ | ✅ | — | 🔒 | |
| `my-projects/index`, `my-projects/edit` | Developer's own projects (held for review), request delete, full edit | ✅ | ✅ | ✅ | ✅ | 🔒 developer | MOB-001 fixed |
| `notifications` | Developer notifications | ✅ | ✅ | ✅ | ✅ | 🔒 | MOB-001 fixed |
| `cp-projects` | Channel partner: missing projects submitted | ✅ | ✅ | ✅ | ✅ | 🔒 agent | MOB-001 fixed |
| `my-land` | Channel partner land listings (add/edit/delete) | ✅ | ✅ | ✅ | ✅ | 🔒 agent | MOB-001 fixed |
| `crm` | Channel partner leads CRM (add, edit, archive, CSV export) | ✅ | ✅ | ✅ | ✅ | 🔒 agent + plan | MOB-001 fixed |
| `premium` | Plan-gated tools | ✅ | ✅ | ✅ | ✅ | 🔒 | MOB-001 fixed |
| `subscription/index`, `subscription/invoice/[id]` | View plan, history, invoices (view-only — nothing sold in-app) | ✅ | ✅ | ✅ | ✅ | 🔒 | MOB-001 fixed |
| `panel` | Website admin / developer panel in a WebView with native tab bar | ✅ | ✅ offline retry | — | Reload in menu | 🔒 staff / approved developer | MOB-005, MOB-007 |
| `live-map` | Map opened from the panel | ✅ | — | — | — | 🔒 | |
| `delete-account` | Password-confirmed deletion (falls back to a deletion request if the server lacks the route) | busy | ✅ | — | — | 🔒 | Unit-tested (`deleteAccount.test.ts`) |
| `+not-found` | Unknown route / deep link | — | — | ✅ | — | — | |

## Cross-cutting behaviour verified in code

- **Back navigation:** Expo Router stack; the panel handles the Android back button inside the WebView first (`BackHandler` in `panel.tsx`, removed on unmount).
- **Error boundary:** any render crash shows a "Try again" page (`AppErrorBoundary`, exported from the root layout).
- **Offline:** `OfflineBanner`; queries pause and resume on reconnect (see [12](12_OFFLINE_AND_LIFECYCLE_AUDIT.md)).
- **Keyboard:** `Screen` wraps content in `KeyboardAvoidingView`; forms use `ScrollView` — needs a device check on small screens.
- **Orientation:** portrait only (`app.config.ts`), so landscape is not applicable.

## On-device checklist still owed (per screen)

For each screen: open cold and warm; pull to refresh (spinner must appear and disappear — MOB-001); airplane mode then retry; back button / gesture; font scale 200 %; 320 dp width. Signed-in screens additionally need buyer, agent, developer and staff **test accounts** on a non-production backend (or explicit approval to use production test accounts, since enquiries create real leads).
