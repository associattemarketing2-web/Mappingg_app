# 21 — Backup and recovery

## What the app holds (nothing authoritative)

All business data lives on the Mappingg server. The phone holds only: the session token and last account (secure storage), a cached copy of public pins/map layers (rebuilt from the API), logo cache, and a few UI counters ([02](02_MOBILE_PROJECT_ARCHITECTURE.md)). Losing any of it loses no user data — the next launch refetches, or the person signs in again. The audit changes only clear in-memory cache; they delete nothing on disk or server.

## Recovery paths

| Situation | Recovery |
|---|---|
| Bad release on Play | Halt rollout in Play Console; previous AAB stays live for existing users; ship a fix with a higher versionCode (EAS auto-increments) |
| JS-only regression | The project has no EAS Update channel configured (no `updates` in `app.config.ts`), so a JS fix also needs a store build. Consider configuring EAS Update for faster rollback — needs approval |
| Corrupt local cache | `queryPersist.ts` ignores unreadable copies; clearing app storage resets everything except the session (re-sign-in) |
| Lost signing credentials | Held by EAS (`@mappingg/mappingg`); Play App Signing holds the app signing key — confirm Play App Signing is enabled in the Play Console |
| Lost source | GitHub remote; note ~27 files of 9 Dec work + the audit are **uncommitted** at the time of writing — commit and push them |
| Backend data | Website's own backups (panel has a "Backups" section per `docs/FEATURES.md`) — out of scope for the app |

## Before every release

Tag the commit used for the build (`git tag v1.0.0-build<code>`), keep the EAS build id and the AAB on record (per project memory, production AABs are saved to the Desktop), and record the `npm run verify` and `npm run verify:data` output with the release notes.
