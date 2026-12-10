# 08 — Mobile performance audit (MOBILE_PERFORMANCE_BEFORE_AFTER)

The reported problem was "loading delays and data reloading". Root causes were investigated before any change. Device metrics (cold/warm start, FPS, memory, transition times) are **BLOCKED** — no device; the targets in the brief remain unmeasured and are listed at the end with how to measure them.

## Root causes found

1. **Server: project list slow on CDN miss (MOB-004, backend).** `GET /api/db` pins is 1.1 MB; 84–150 ms on a CDN hit, **4.0–5.7 s on a miss**. `max-age=60` without `stale-while-revalidate` means a miss can happen every minute. Fix belongs in the website repo (see tracker).
2. **App: background refreshes looked like reloads (MOB-001, fixed).** The pull-to-refresh spinner was bound to `isRefetching`, so the saved-copy refresh on every launch and every stale refetch on foreground showed a spinner for the whole request — up to the 4–5.7 s above. Data was already on screen; only the spinner made it feel like a reload.
3. **App: 6.5 MB of unused fonts shipped (MOB-002, fixed).** Larger download/install and asset registry; no runtime CPU cost.

What is already right (code review): saved copy of pins/map layers shown instantly at launch (`queryPersist.ts`, files not AsyncStorage, 1.5 s cap on restore so a slow disk never blocks); React Query de-duplication; 3 min / 10 min stale times; map opens before pins arrive; pin logos pre-warmed 1.2 s after launch, off the critical path; FlatList for long lists; pins drawn as MapLibre layers (not React views) so 900+ pins stay fast; radar animation pauses when the map is hidden; image resizing via `&w=` on media URLs; expo-image for caching.

## Before / after (measured)

| Metric | Before | After | How measured |
|---|---|---|---|
| Spinner during background refresh (15 screens) | Shown for the full request (≤ 5.7 s on CDN miss) | Not shown; only on user pull | Code + 5 unit tests (device check owed) |
| Bundled font files | 37 files, 10,055 KB | **7 files, 3,336 KB** | `expo export --platform android` asset metadata |
| Hermes bytecode | 4,272,499 B | **4,101,750 B** | same |
| JS modules | 1,642 | **1,581** | same |
| PNG / WebP assets | 53 / 140 KB, 2 / 184 KB | unchanged | same |

## API latency baseline (10 Dec 2026, PC on broadband — not a phone)

| Endpoint | Size | CDN hit | Miss / uncached |
|---|---|---|---|
| Pins | 1,115,960 B | 84–150 ms | 4,016–5,702 ms |
| Map layers (each) | ≤ 5 KB | ~40 ms | — |
| Developers | 161 KB | ~57 ms | 333 ms |
| Session | 49 B | — | ~306 ms |
| Quick view | small | — | ~350 ms |
| Geo IP | 139 B | — | ~300 ms |

p95 < 500 ms is met for everything except the pin list on a miss.

## Recommendations not implemented (need approval or device profiling)

| Item | Why not now |
|---|---|
| Website: `s-maxage=60, stale-while-revalidate=600` on the pins response; drop `description` from the list query (−183 KB) | Website repo |
| Profile `RadarLayers` (re-renders map layers every 100 ms while highlighted pins are visible) | Needs a device profile to know if it costs frames |
| Lazy-load the map tab's heavy modules | No startup measurement available to justify |

## Device measurements still owed

On a mid-range Android (e.g. 4 GB RAM, Android 12+), release build: cold start to first Home frame (target < 2.5 s), warm start (< 1.5 s), tab switch (< 300 ms), Map tab pan/zoom FPS with all pins (60 fps target), memory after 10 project pages. Use `adb shell am start -W`, Android Studio profiler, and React Native's performance monitor. Record device, OS, network.
