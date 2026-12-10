# 13 — Maps and location audit

Map rendering, gestures, marker taps and permission dialogs need a device: **BLOCKED**. Data accuracy and logic were verified with live data and unit tests.

## Implementation (CODE REVIEW)

- **Engine:** MapLibre React Native (`LiveMap.tsx`), pins drawn as symbol/circle layers from one GeoJSON source (fast with 900+ pins); Leaflet-in-WebView fallback (`WebMap.tsx`) and a plain list fallback if the native map fails (`MapListFallback`).
- **Tiles:** OSM street + Esri imagery by default; MapTiler / ArcGIS when keys are set; production EAS builds refuse to build without licensed satellite tiles (`app.config.ts`). Attribution shown (`mapAttribution.ts`, tested). Tile requests identify the app (`Mappingg/<version>` user agent).
- **Layers:** project pins (status colour, size, logo, highlighted radar), infrastructure markers, roads, area boundaries, main boundary.
- **Search ↔ map sync:** the same `searchMap` algorithm as the website (`src/lib/search.ts`); results filter pins and fit bounds; "no results" keeps all pins visible and flies to the named place. Unit-tested in `domain.test.ts` / `websiteSync*.test.ts`.
- **Map → project:** pin card → "Know more" / enquire → project page by slug.
- **Location:** foreground permission only; asked once on first map focus; permanently denied → Settings prompt; any failure or timeout → approximate city area from `/api/geo/ip` (no "you are here" dot, labelled approximate), else the full map. Denial never blocks the rest of the app.

## Data accuracy (live, 10 Dec 2026)

| Check | Result |
|---|---|
| All 949 pins have finite, non-zero coordinates | PASS (`verify:data`) |
| Pin identity/coordinates displayed exactly as stored | PASS (0 mismatches) |
| Coordinates consistent with stated location | Spot-checked the only outlier (#196, Dubai) — consistent |
| City assignment from coordinates (bounding boxes) | Pune 292, Bengaluru 446, Mumbai 120, Delhi NCR 69, Hyderabad 15, Dubai 1, Nashik 1, outside all boxes 5 (assigned by location text, else Pune) |
| City pages contain only that city's projects | PASS |
| Map layers load independently (one failing table doesn't blank the map) | CODE REVIEW — `fetchMapData` settles each request separately |

Observation: 5 pins fall outside every city box and default to **Pune** unless their location text names another city — worth a data check by the content team to make sure none is mis-plotted.

## Owed on device

First map open time with and without the saved copy; pan/zoom smoothness with all pins; tap accuracy on overlapping pins; near-me with GPS off / indoors (timeout path); permission "Only this time" (Android 11+) and iOS "Allow once"; satellite toggle; map tab in background for 10 min (battery, radar paused).
