# Push notifications — setup (9 Dec 2026)

## What is sent, to whom

The website decides; the app only receives. Same server, same rules as the website.

| Who | What | Sent from (website) |
|---|---|---|
| Mappingg team (admin; employees with the matching permission) | Every admin alert the website emails (new leads, sign-ups, project / land changes waiting for review…), WhatsApp inbox messages, opened share links | `lib/push.ts` `pushToStaff` — the same alerts as the website's browser push |
| Every account (buyer, channel partner, developer) | Their own news: project approved / not approved / deleted, account verified, land approved / not approved / access changed… | `lib/notify.ts` → `pushToUser` (the same events that are emailed to them) |

Tapping a notification opens the matching screen (`src/services/push.ts` `routeForPushUrl`):
project → project page, `/map` → map, My land / missing projects → those screens, subscription → My subscription,
anything in a dashboard → the panel (staff / developers) or Account.

The phone is registered after sign-in (the system asks once for permission) and removed at sign-out, so a shared
phone never shows the previous person's notifications. If someone declined, Account shows "Turn on notifications".

## One-time setup (needed before Android phones receive anything)

Android push goes through Google's Firebase Cloud Messaging. Until this is done the app works normally, just
without push on Android (no error is shown).

1. **Firebase project** — https://console.firebase.google.com → Add project (or use an existing one).
2. **Add an Android app** with the package name **`app.mappingg.realestate`** (production — the Play Store app).
   If you also test with preview / development builds, add `com.mappingg.app.preview` and `com.mappingg.app.dev`
   as two more Android apps in the same Firebase project; one downloaded `google-services.json` then covers all three.
   Download **`google-services.json`**.
3. **Give it to EAS** (don't commit it — it is in `.gitignore`):
   `npx eas-cli@latest env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment production --visibility secret`
   (repeat for `preview` / `development` if you build those). For a local build, put the file next to `app.config.ts`.
4. **FCM V1 key for Expo** — Firebase → Project settings → Service accounts → Generate new private key (JSON).
   Then `npx eas-cli@latest credentials` → Android → production → Google Service Account →
   "Manage your Google Service Account Key for Push Notifications (FCM V1)" → upload that JSON.
5. **iPhone** (when you ship iOS): `eas credentials` creates the Apple push key automatically on the first iOS build.
6. **New build** — `npm run build:prod` (a native module was added: `expo-notifications`; an OTA update is not enough).

Optional: if you turn on "Enhanced push security" in the Expo project, create an access token at expo.dev and set
`EXPO_ACCESS_TOKEN` in the **website's** Vercel environment.

## Check it works

1. Install the new build, sign in, tap **Allow** on the notification prompt.
2. As a developer account: add a project in the app; approve it in Super admin → Developer projects →
   the phone shows "Project approved". Tap it → the live map opens.
3. As an admin account: send a test enquiry on the website → the phone shows the new-lead alert.
4. Sign out → trigger again → nothing arrives on that phone.

## Play Console

Data safety: declare **Device or other IDs** (collected, not shared, app functionality) — see `docs/PLAY-STORE-RELEASE.md`.
Website privacy policy: "Notifications" paragraph added under The Mappingg mobile app.
