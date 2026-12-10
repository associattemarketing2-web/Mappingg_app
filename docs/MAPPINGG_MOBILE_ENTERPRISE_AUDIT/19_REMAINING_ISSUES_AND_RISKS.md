# 19 — Remaining issues and risks

Open defects are tracked in [15](15_MOBILE_BUG_TRACKER.md). This page lists what is still **unverified** and the risks that follow.

| ID | Risk | Likelihood / impact | What closes it |
|---|---|---|---|
| R-01 | No screen has been exercised on a device during this audit; all screen findings are code review + unit tests | High / High | Device pass ([09](09_ANDROID_PLATFORM_AUDIT.md)), ideally Maestro flows for the critical journeys |
| R-02 | Signed-in journeys (enquire, site visit, compare, favourites, CRM, land, developer projects, subscription, delete account, panel) not executed | High / High | Test accounts per role on a non-production backend, or approved production test accounts with lead clean-up |
| R-03 | iOS never built | Certain / High for an iOS launch | First EAS iOS build + device pass |
| R-04 | MOB-016 fix touches the sign-in/out path | Low / Medium | Code review + two-account device check |
| R-05 | Native package drift (MOB-009) — patch-level fixes not shipped | Medium / Low–Medium | `expo install --fix` + rebuild |
| R-06 | iPad enabled (`supportsTablet: true`) but never laid out or tested | Medium / Medium (App Review rejects broken iPad layouts) | Test on iPad or disable tablet support |
| R-07 | Session cookie persists in the panel WebView after sign-out (MOB-005); impact depends on server revocation | Unknown / Medium | Confirm server behaviour on `/api/auth/logout` |
| R-08 | Pin list slow on CDN miss (MOB-004) | Certain (every minute) / Medium | Website cache header |
| R-09 | No crash reporting or analytics in production — field crashes would be invisible | Medium / Medium | Add a crash reporter (e.g. Sentry via its Expo config plugin) — new dependency, needs approval and a privacy-policy update |
| R-10 | Brief's design (burgundy, Agent M, AI Overview, sponsored results) does not match this app | — | Product to confirm which design applies to mobile |
| R-11 | Bengaluru (446) / Delhi NCR (69) / Hyderabad (15) projects not offered as Home cities (MOB-011) | — | Product decision |
| R-12 | Low-contrast WhatsApp buttons and invoice gold text need design sign-off (MOB-017) | Low / Low | Design approval |
| R-13 | Data quality: 33 pins without developer, 60 projects without price, 5 pins outside every city box | Low / Low | Content team review |
