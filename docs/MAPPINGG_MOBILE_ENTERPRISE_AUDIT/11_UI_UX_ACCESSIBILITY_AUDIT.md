# 11 — UI/UX and accessibility audit (MOBILE_UI_UX_ACCESSIBILITY_AUDIT)

**Design preserved.** No screen's layout, colours, typography, spacing or navigation was changed. The audit's UI-visible change is behavioural only: the pull-to-refresh spinner no longer appears during background refreshes (MOB-001).

## Note on the brief's design spec

The brief describes a burgundy palette (`#4B173D`, `#6A335C`, cream), an "Agent M v1.0" master design, and an AI Overview / organic / sponsored result hierarchy. **None of these exist in this app.** The app's approved design is the website's forest-green system (`src/constants/theme.ts`: `forest #0f5c47`, `ink #1d2b26`, `gold #b8925a`, Inter only), and search results are project lists and map pins. The existing design was preserved as found; if the burgundy / Agent M design is meant for the mobile app, that is a redesign needing its own approval and spec.

## Accessibility (CODE REVIEW — device screen-reader testing BLOCKED)

| Check | Result |
|---|---|
| Touch targets | `TOUCH = 48` used as `minHeight` for buttons; compact buttons 40 dp + `hitSlop` |
| Roles and labels | 95 `Pressable`s scanned; all carry `accessibilityRole` and/or `accessibilityLabel` (the one scanner hit was a false positive) |
| State | Buttons expose `disabled` and `busy`; choice pills expose `selected` |
| Live regions | Result counts and "no exact match" lines use `accessibilityLiveRegion="polite"`; form errors use `accessibilityRole="alert"` |
| Font scaling | Never disabled (`allowFontScaling={false}`: 0 uses); 29 places cap growth with `maxFontSizeMultiplier` (e.g. 1.2–1.4 on pills/buttons) to keep layouts intact |
| Contrast (computed, WCAG 2.x formula) | Pass: `ink` on white 14.73:1 · `text` on white 8.16:1 · white on `forest` 7.95:1 · `muted` on white 5.69:1 · `muted` on `land` 5.17:1 · `danger` on `dangerBg` 5.75:1. **Fail (MOB-017):** white on WhatsApp green `#25d366` **1.98:1** — the "Sign in / Create account / Send code / Chat on WhatsApp" buttons (15 px semibold, needs 4.5:1); `gold #b8925a` on white **2.88:1** — invoice brand emphasis |
| Video | YouTube player has a label and a "Open in YouTube" fallback |
| Map | Pins are map layers (not individually focusable by TalkBack/VoiceOver); the Projects tab and search provide an accessible alternative |

## Responsive layout (CODE REVIEW)

Home hero computes its layout from `useWindowDimensions()` and measured text heights, and moves the photo down when text runs long (small phones / large fonts). Featured cards size to `(width − gutters) / 2` capped at 300. Portrait only. Widths 320/360/375/390/414 and tablets: **device/emulator check owed** — especially 320 dp with 200 % font scale on Home, sign-up and the project page action row.

## Owed on device

TalkBack and VoiceOver pass through Home → Projects → Project page → Contact; font scale 200 %; 320 dp width; keyboard covering fields on sign-up and contact; iPad if `supportsTablet` stays on.
