# 22 — Dependency and library audit (MOBILE_DEPENDENCY_INVENTORY)

36 runtime dependencies, 8 dev dependencies (`package.json`). No dependency was added, removed or upgraded by this audit. Builds on `docs/DEPENDENCY-AUDIT.md` (17 Oct 2026).

## Inventory by role

| Role | Packages |
|---|---|
| Core | `expo` ~58.0.25, `react` 19.3.0, `react-native` 0.88.1, `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `@expo/metro-runtime`, `expo-linking`, `expo-constants` |
| Data | `@tanstack/react-query`, `@react-native-async-storage/async-storage`, `expo-secure-store`, `expo-file-system`, `@react-native-community/netinfo` |
| Maps / location | `@maplibre/maplibre-react-native`, `expo-location` |
| UI / media | `@expo/vector-icons`, `@expo-google-fonts/inter`, `expo-font`, `expo-image`, `expo-video`, `react-native-webview`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui` |
| Platform features | `expo-notifications`, `expo-device`, `expo-sharing`, `expo-print`, `expo-clipboard`, `expo-web-browser` |
| Build | `expo-build-properties`, `expo-dev-client` |
| Test-only runtime deps | `react-dom`, `react-native-web` (used by the `jest-expo/web` DOM test project) |
| Dev | `typescript` ~6.0.3, `eslint` + `eslint-config-expo`, `jest` ~30.5 + `jest-expo`, `@types/*` |

All Expo-maintained where an Expo module exists; third-party native modules are MapLibre, WebView, NetInfo, AsyncStorage, Screens, Safe Area — all standard in Expo projects.

## Findings

| Finding | Evidence | Recommendation |
|---|---|---|
| 15 packages behind SDK 58 expected patch versions (MOB-009) | `npx expo install --check` | `npx expo install --fix`, rebuild, device regression — approval |
| `@expo-google-fonts/playfair-display` unused | 0 imports in `src` | Remove (`npm uninstall`) — approval. Not shipped in the app (never imported) |
| Comment drift: `app.config.ts` says "react-native-web is intentionally not installed" but it is in `dependencies` (needed by the DOM test project) | `package.json` | Move `react-dom` / `react-native-web` to `devDependencies` and update the comment — approval |
| Whole-package imports shipped unused fonts (MOB-002) | export asset metadata | **Fixed** — per-weight / per-family imports |
| `npm audit --omit=dev`: 8 advisories — cross-spawn (critical), ws (high), minimatch, terser, node-forge (moderate), 1 low (MOB-010) | `npm audit` 10 Dec 2026 | All Node-side tooling (CLI, Metro, dev server). `npm audit fix` (never `--force`, which proposes `expo@52`) — approval |
| No `@types/react-dom` | tsc error when writing the DOM hook test | Local declaration `src/types/react-dom-client.d.ts` instead of a new dependency |

## Licences

Expo/React Native ecosystem packages are MIT; Inter font OFL-1.1 (redistribution in apps permitted); map data © OpenStreetMap contributors (ODbL — attribution shown); Esri imagery: public endpoint is not licensed for store apps — the production build guard enforces a licensed provider.
