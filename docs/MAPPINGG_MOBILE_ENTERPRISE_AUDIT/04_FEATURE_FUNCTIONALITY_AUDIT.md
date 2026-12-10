# 04 — Feature functionality audit (MOBILE_FEATURE_INVENTORY)

The authoritative website → app feature map is `docs/FEATURES.md` (kept by the team; one drift found — MOB-013). This page records, per feature, how far it was verified in this audit.

Verification levels: **LIVE** (run against production data, read-only) · **UNIT** (automated test) · **CODE** (code review) · **DEVICE** owed · **BLOCKED** (needs an account / device / macOS).

| Feature | Implemented | Verified | Gaps / findings |
|---|---|---|---|
| Project data (949 pins) — names, numbers, developers, locations, prices, statuses, RERA | ✅ | LIVE + UNIT | 0 mismatches between DB/API and what the app shows |
| Project pages by slug | ✅ | LIVE (949/949 resolve) | — |
| Browse: localities, developers, configurations, sizes, statuses, cities | ✅ | LIVE (counts consistent) | Home city picker: MOB-011 |
| Projects list: search, filters (status/city/type), sorting | ✅ | UNIT (search/fuzzy) + CODE | DEVICE |
| Home: hero, counts, featured, explore by need | ✅ | CODE; counts LIVE | Design untouched; MOB-001 fixed |
| Live map: pins, layers, search + suggestions, near me, legend, cards | ✅ | UNIT (search, tiles, attribution) + CODE | DEVICE (rendering, gestures) |
| Location permission + IP-area fallback | ✅ | CODE + UNIT (`withTimeout`) | DEVICE |
| Project details: photos, unit table, floor plans, payment plans, 360° tour, green certification | ✅ | LIVE (endpoint shape) + UNIT (green) | DEVICE |
| Brochure viewer (view-only) | ✅ | CODE | MOB-008; DEVICE |
| Project video (inline YouTube, muted) | ✅ | CODE | MOB-003 fixed; DEVICE |
| Compare (buyers, max 3) | ✅ | CODE | BLOCKED (account) |
| Favourites (agents, max 200) | ✅ | CODE | BLOCKED |
| Like (♡) | ✅ | CODE | BLOCKED |
| Enquire now (signed-in one tap) / guest contact form | ✅ | CODE | BLOCKED (creates real leads); MOB-014 |
| Book site visit | ✅ | CODE | BLOCKED |
| Contact form | ✅ | CODE (validation) | Not submitted (creates a lead) |
| Sign in (email / WhatsApp OTP), sign up (3 roles), forgot password, add mobile | ✅ | UNIT (session cookie, errors) + CODE | BLOCKED (would send OTPs / create accounts) |
| Session restore / renew / expiry / offline | ✅ | UNIT + CODE | DEVICE |
| Sign-out clears account data | ✅ (now) | UNIT | **MOB-016 fixed** |
| Developer: my projects, notifications, full edit | ✅ | CODE | BLOCKED |
| Channel partner: CRM leads (+CSV), missing projects, my land, mandates, sourcing contact | ✅ | UNIT (partner services) + CODE | BLOCKED |
| Buyer premium: services, portfolio, insights | ✅ | UNIT (insights) + CODE | BLOCKED |
| Subscription / invoices (view-only) | ✅ | UNIT (plan display, 402 handling) | BLOCKED |
| Staff / approved-developer panel (website in WebView) | ✅ | UNIT (bridge scripts) + CODE | BLOCKED; MOB-005, MOB-007 |
| Push notifications + tap-to-open | ✅ | UNIT (routing, register/unregister) | BLOCKED (FCM config + device); MOB-006 |
| Account deletion | ✅ | UNIT | BLOCKED |
| Share project | ✅ | CODE | DEVICE |
| Guest gate (free views → sign-up popup) | ✅ | CODE | DEVICE |
| Offline banner + cached data | ✅ | CODE | DEVICE |

**Not in the app** (by earlier decision, `docs/FEATURES.md`): Google sign-in, analytics, marketing pages, agent "projects I enquired about". **Named in the brief but absent:** AI Overview, organic/sponsored results, Agent M, separate videos/floor-plan screens, onboarding carousel.
