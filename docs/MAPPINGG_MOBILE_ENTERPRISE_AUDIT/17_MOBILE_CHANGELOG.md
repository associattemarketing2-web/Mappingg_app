# 17 — Mobile changelog (audit, 10 Dec 2026)

Uncommitted at the time of writing; on top of the existing uncommitted 9 Dec sync work. No visual design, navigation, identifiers, signing or native config changed.

## Fixed
- **Account data no longer survives sign-out (MOB-016, P1).** New `src/services/accountCache.ts`; `src/providers/AuthProvider.tsx` clears every non-public cached query on sign-out, sign-in and sign-up (previously only `['me', …]`).
- **Pull-to-refresh spinner only for user pulls (MOB-001).** New `src/hooks/usePullToRefresh.ts`; used in `(tabs)/index`, `(tabs)/explore`, `(tabs)/projects`, `browse/[kind]/index`, `project/[slug]`, `components/saved/SavedList`, `cp-projects`, `my-land`, `my-projects/index`, `notifications`, `crm`, `premium`, `subscription/index`.
- **Smaller app (MOB-002).** Per-weight Inter imports in `src/app/_layout.tsx`; per-family icon imports (`@expo/vector-icons/Ionicons`, `…/MaterialCommunityIcons`) in 41 files.
- **YouTube WebView origin check (MOB-003).** `src/components/YouTubePlayer.tsx`.

## Added
- `npm run verify:data` → `scripts/verify-live-data.mjs` + `src/services/api/__tests__/liveData.test.ts` (read-only live integrity check; skipped in `npm test`).
- Tests: `src/services/api/__tests__/accountCache.test.ts`, `src/hooks/__tests__/usePullToRefresh.dom.test.tsx`.
- `src/types/react-dom-client.d.ts` (types for the one react-dom function the DOM test uses; no new dependency).
- `PIN_COLUMNS` exported from `src/services/publicData.ts` (single source for the live check).
- `docs/MAPPINGG_MOBILE_ENTERPRISE_AUDIT/` (this folder).

## Rollback
Each item is independent. To undo one, revert its files (listed above) with `git checkout -- <files>` — but note that about 20 of the same files also contain the earlier uncommitted 9 Dec work (for example `(tabs)/index.tsx`, `(tabs)/map.tsx`, `project/[slug].tsx`, `_layout.tsx`, `PanelWebView.tsx`, `publicData.ts`, `package.json`), so prefer reverting the audit hunks with `git diff` / a patch rather than whole files. Committing the 9 Dec work first, then the audit separately, is recommended.

## Design note (10 Dec 2026)
- Two older Home designs (`0f2f2b4`, `e839f37`) were tried at the owner's request and rejected; the Home is back to the 9 Dec hero-photo design with project pins on the buildings (`a2b637e` + the uncommitted 9 Dec changes + the audit fixes). Net design change: none.
