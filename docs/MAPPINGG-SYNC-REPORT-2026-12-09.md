# Mappingg website ⇄ app sync report — 9 Dec 2026

Scope: every website commit after the 26 Nov sync (website `d13b61c`) up to `d7c9240`
(9 Dec 2026; the website working tree was clean). The website stays the source of truth
for every feature except **Favourites**, which went the other way (app → website).
No backend route, database schema or production data was changed. The app's home page,
tabs, colours, fonts and components are unchanged; the admin panel's design is untouched.

## 1. Architecture (re-verified)

- One backend and one database. The app calls the website's routes over HTTPS
  (`EXPO_PUBLIC_API_BASE_URL`); there is no app database.
- The admin panel and the developer panel are the website's own pages inside the app's panel
  WebView. Every admin feature added this fortnight (Approvals, Land, Channel partners,
  employee publish access, date filters, buyer-lead assignment, activity log, HR) works in the
  app automatically with the same permissions.
- Favourites already had a shared backend: `GET/PUT /api/my/favorites` (`users.favorite_pins`,
  buyers + channel partners, max 200). The app, the live map card and now the project pages all
  use it, so a project saved on one device shows as saved everywhere.

## 2. Feature comparison (website changes since 26 Nov)

| # | Website change | In app before | Action |
|---|---|---|---|
| 1 | Explore more: Payment Plan / Floor Plans / Brochure for everyone, view only; payment-plan types + images; “on request”; no 360° | Old 4 tiles; payment plan = one file | **Updated** |
| 2 | Brochure download refused for everyone | CPs/staff had a Download button (would now fail) | **Removed** the button |
| 3 | No brochure button on the map pin card | Card had one | **Removed** from card |
| 4 | Mandate company (CP / developer / staff only) | Missing | **Added** (card row, project chip) |
| 5 | Site sourcing manager (approved CPs) | Missing | **Added** (project page) |
| 6 | CP: Add a missing project | Missing | **Added** screen |
| 7 | CP: My land | Missing | **Added** screen |
| 8 | Developer: staged-edit notes | Missing | **Added** |
| 9 | “RERA no.” label | “MahaRERA agent no.” | **Updated** |
| 10 | CP “Know more” not a lead | Compatible | No change |
| 11 | Land Parcel pins on the map | Compatible | No change |
| 12 | Admin / developer panel tabs | Automatic | Icons + short labels |
| 13 | Developer search on the map | Already present | No change |
| 14 | IP-area location fallback, loading overlay, marker batching, local Leaflet | Web map internals | Not ported (see §5) |
| 15 | Web push, PWA install, events, blog, share pages, security hardening | Website only | Not applicable |

## 3. Implemented

**Mobile app (`Mappingg_app`)**
- `src/app/project/[slug].tsx` — Explore more tiles (Payment Plan with types / “on request”, plan
  images, Floor Plans, Brochure, 360° only when present), mandate chip, sourcing-manager box.
- `src/components/map/PinSheet.tsx` — mandate row; brochure button removed.
- `src/app/brochure/[id].tsx` — view only.
- `src/app/cp-projects.tsx` (new) — list with approval status + add form (map link / “lat, lng” / current location).
- `src/app/my-land.tsx` (new) — list, details, add, edit (back to approval), request delete; same fields and choices as the website form.
- `src/app/(tabs)/account.tsx` — channel partner rows “Add a missing project” and “My land”.
- `src/app/my-projects/index.tsx` — staged-edit / not-approved notes.
- `src/services/partner.ts`, `src/hooks/usePartnerInfo.ts` (new); `src/services/account.ts`, `src/types/models.ts` — payment plans, view-only brochure path.
- `src/components/panel/panelTabs.ts` — Land / Approvals / Channel partners icons.
- `src/app/_layout.tsx`, `src/app/auth/sign-up.tsx`, `src/services/contact.ts` — routes, RERA label.
- Tests: `src/services/api/__tests__/partner.test.ts` (6 tests).

**Website (`mappingg`)**
- `components/FavoriteButton.tsx` (new) — “♡ Save / Saved” on project pages; “My favourites” link once something is saved; guests → sign in; failed saves (e.g. plan limits) roll back and show the server's message.
- `app/projects/[slug]/page.tsx` — button in the existing action row, existing button style.
- `components/SiteHeader.tsx` — “My favourites” in the menu for buyers and channel partners.

No admin panel change was needed: favourites have no admin settings, and the new partner features
are already managed in Super admin → Land / Developer projects.

## 4. Testing

| Check | Result |
|---|---|
| App `tsc --noEmit` | 0 errors (Expo typed routes regenerated for the two new screens) |
| App `eslint src` | clean |
| App `jest` | **109/109** (103 existing + 6 new) |
| App `check:isolation`, `check:env` | pass |
| Website `tsc --noEmit` | 0 errors |
| Website `next lint` (changed files) | clean |
| Website `npm test` | **272/272** |
| Website dev server, guest | project page 200; headless Chrome shows “♡ Save” in the action row (desktop + phone width); `/api/my/favorites` 401, `/api/map/mandates` 403, `/api/sourcing-contact` 403, `/api/my/lands` 401, `/api/brochure?download=1` 403; quick view returns `paymentPlans`, `paymentPlanTypes`, `cpLadder: []` |

**Not tested (needs signed-in test accounts and a device):** saving a favourite on the website and
seeing it in the app (and back); channel-partner screens (missing project, land) end to end; mandate
and sourcing-manager display for a CP; payment-plan images on a project that has them. These call the
same routes the website uses. I didn't sign in or write anything against the database the local
`.env` points to.

## 5. Not ported / decisions for you

1. **IP-area location fallback** (`/api/geo/ip`) — the website uses it when the browser's GPS is
   refused. The app relies on the phone's location permission; adding the fallback would change how
   the app's “near you” behaves. It can be added if you want it.
2. **“On request” tiles** do nothing on the website; in the app they open WhatsApp to ask the team,
   as the app did before, so the tile is never a dead button.
3. **360° tour** — the website removed the tile; the app keeps it only for projects that actually
   have a tour link.
4. The website map's own favourites popup is still for channel partners only; buyers reach their
   list from the new button, the header menu and their profile.
5. No new native module was added, so this can ship as an OTA update or a normal build.
