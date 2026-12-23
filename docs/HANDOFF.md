# Handoff

Where Fintraq stands, for whoever picks it up next. Facts and rules are in `CLAUDE.md`; every
task, done and open, is in `docs/PLAN.md`. Updated 2026-12-23.

## Now

- **Version:** 2.2.0 in `app.json` and `package.json`; the build number comes from EAS. Release
  notes for the 15 store languages are in `update-note.txt`.
- **In the release:** savings goals (phase J1): two new tables (migration 0012), backup format 4,
  the Goals section on Plan, the goal's page and form, and the "What is new" note for 2.2. Also
  phase R's review asks, Rate Fintraq and setup without a name, merged after 2.1.0.
- **Branches:** released from `main`, tagged `2.2.0`. `develop` does not have it yet.

## Next

1. Owner: tag the latest `main` as `2.2.0`. GitHub makes the production build (`.github/workflows/production-build.yml`,
   needs the repository secret `EXPO_TOKEN`) and keeps the `.aab` with the run. Then the internal track,
   an upgrade from the version now in the store with real data, and the staged rollout with the notes
   from `update-note.txt`.
2. Owner: `latestVersionConfig` once at 100%; GA4 custom definitions (`source`, `dated`, `mode`,
   `way`, and 2.1's `cadence`, `on_day`, `action`, `state`).
3. The net worth trend (J2), in a later release.

## Not verified

- On iOS, nothing of 2.1.0 or 2.2.0.
- Goals on a phone, by Claude: the screens were looked at as a browser drawing only.
- Migration 0012 on a real install (tested on SQLite, over data shaped as 2.1.0 left it).
- Restoring a backup file on a phone (the share sheet leads into other apps).
- A real 9:00 repeating-item reminder firing; a TalkBack pass (I4.09).
- The 12 translations are machine translations; none was read on a phone.

## Building a test release

The local `android/` is a prebuild (`CI=1 npx expo prebuild --platform android --clean
--no-install`), git-ignored. Set `versionCode 80` in `android/app/build.gradle` so the update
sheet stays away, then build lightly (the defaults froze a 16 GB laptop):
`cd android && nohup nice -n 19 ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2
-Pkotlin.compiler.execution.strategy=in-process "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=768m"`,
then `./gradlew --stop`.
On a slow network Gradle's own download times out at 10 s: point
`android/gradle/wrapper/gradle-wrapper.properties` at the cached `gradle-9.3.1-all.zip`. Delete
`android/app/build` afterwards; storage is tight.
