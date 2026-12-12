# Tablet app: load the screens from the server, and sign every build with one key — design

Agreed with the family on 2026-12-12.

## Intent

The family's main screen is a kitchen tablet running the OpenFamily Android app (a
Capacitor shell) on the kiosk page. Their self-hosted server is updated often; until
now every change to the screens meant a new APK, and **installing a new APK over the
old one fails**, so each update meant uninstalling and reinstalling, which also wipes
the app's saved server address, sign-in and kiosk display settings.

Asked what should happen on the tablet when a new version is ready, the family's answer
was: **"loads the screens from the server"**. So the app stops carrying its own copy of
the screens for everyday use and shows the server's, and a server update reaches the
tablet without anyone installing anything. The rare app update that is still needed
must install over the top and keep its settings.

## Why installs fail today (found 2026-12-12)

`.github/workflows/android.yml` runs `./gradlew assembleDebug` on a fresh GitHub runner,
which signs with a debug key generated on that runner. Every build therefore has a
different signature, and Android refuses an update whose signature differs from the
installed app's. The release signing config is already wired in
`client/android/app/build.gradle`: it reads `keystore.properties`, or the environment
variables `ANDROID_KEYSTORE_FILE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`; nothing supplies them.

## Goals

1. **The app shows the server's own screens.** When a server address is saved, the app
   opens it at start-up, full screen inside the app (no browser bars), instead of the
   copy of the screens bundled in the APK. The bundled copy is kept for:
   - first-time setup (the existing server-address screen), and
   - a "can't reach the server" screen when the server does not answer at start-up,
     which retries by itself and offers a way to change the server address.
2. **A server update reaches the kiosk by itself.** When the server is updated, the
   tablet shows the new screens without anyone touching it: the open page notices the
   server has a new version and reloads itself, but only once the screen has been
   untouched for a while, so it never reloads under someone's finger.
3. **Every APK is signed with one permanent key**, so a new APK installs over the old
   one and keeps the app's settings.

## Proposals (the builder's starting point; the family has not seen these details)

- **How the app opens the server:** at start-up `MainActivity` reads the saved address
  (the Capacitor Preferences store, key `openfamily.serverUrl`, which lives in
  SharedPreferences `CapacitorStorage`) and, if there is one, builds the Capacitor
  config with `server.url` set to it, keeping today's settings (`androidScheme: http`,
  cleartext, mixed content). This is Capacitor's own mechanism for remote content: the
  Capacitor bridge is still injected, so the served pages still see themselves as the
  app (`isNative()` true) and the saved address, and the app's own Settings entry for
  changing the server keeps working. Saving an address on the setup screen restarts the
  app's page load so it opens the server straight away.
- **"Can't reach the server":** Capacitor's `server.errorPath`, a small page in the
  bundled assets: what is wrong in one line, automatic retry every 30 seconds, a
  "Try again" button and a "Change server address" button that clears the saved
  address and returns to setup.
- **Reload on a new version:** the open page compares the server's current build with
  the one it is running (for example the hashed main bundle named in the server's
  `index.html`), every 5 minutes and whenever the live connection to the server
  reconnects (a server restart drops it). On a difference it reloads once the screen has
  been untouched for 60 seconds. This also helps any browser left open on the kiosk
  page.
- **Service worker:** the web build registers a PWA service worker that keeps an offline
  copy of the screens. Inside the app it must not keep the tablet on an old version, and
  it must not interfere with the Capacitor bridge on the server's pages. The simplest
  safe choice is not to register it when running inside the app (and to unregister one
  that exists); the builder may keep it if the reload rule above still holds.
- **Signing:** create one release keystore, keep it on the host with owner-only
  permissions (and tell the family to keep a second copy somewhere safe: losing it means
  one more uninstall), and give GitHub Actions on the family's fork four repository
  secrets (the keystore as base64, its password, the key alias, the key password). The
  workflow decodes the keystore and runs `assembleRelease` when the secrets are present,
  and keeps today's `assembleDebug` when they are not, so builds elsewhere (upstream,
  other forks) are unchanged. The artifact keeps its name, `OpenFamily-APK` /
  `OpenFamily.apk`. The passwords are generated, never printed, and never committed.
- **Version number:** keep `versionCode 20400`. Android installs an APK with the same
  version code and the same signature as an update; the code only has to go up when the
  family wants to block going back.

## Who does what, in what order (as for the earlier UX items)

1. Claude writes and tests the code on branch `feat/weather-and-commute`.
2. Claude redeploys the family's server first (database backup, rebuild, health check),
   so the server already serves the new screens, with the reload check, before any new
   APK exists. An old APK keeps working against it.
3. Claude creates the keystore on the host (passwords generated and piped straight
   into the file and the secrets, never printed), stores it owner-only under `/root`,
   and sets the four repository secrets on the family's fork with `gh secret set`. The
   family approved the signing fix; this is that step.
4. Claude scans the new commits for personal details, then **asks the family** before
   pushing the branch, as always. After their yes: push, run the workflow by manual
   dispatch on the branch (no tag), download the APK, and check it is release-signed
   with the new key (and, from the second build on, that the certificate matches).
5. The family does the one-time switch below on the tablet.

## The one-time switch (what the family will see)

- One last uninstall and reinstall, to move from the throwaway-key app to the
  permanent-key app. After that, app updates install over the top.
- The tablet asks for the server address again (the uninstall wiped it), then shows the
  server's screens.
- The tablet signs in once more and the kiosk's display settings (weather location,
  text size, photo background, screensaver) are set once more: they are stored per
  device and the uninstall wipes them.

## Constraints

- **Privacy (public fork):** the family's server address, network address, names and
  places must not appear in the repo, the workflow, the APK or any log. The address is
  only ever typed on the device. The keystore and its passwords never enter the repo or
  this conversation's output.
- **Photos of children must stay behind sign-in**: loading screens from the server
  changes nothing about the API; the served pages use the same sign-in.
- Upstream compatibility: with no signing secrets the workflow behaves exactly as now;
  the web build served to browsers behaves exactly as now.
- Client checks: `npm run build` (i18n check, TypeScript, Vite) and the client tests
  must pass; new text in all nine languages (`ca de en es fr ja pt ru zh`).
- No new third-party dependencies unless unavoidable.

## Approaches considered

1. **A — The app opens the server's own screens; the bundled copy is only for setup and
   the "can't reach" screen.** Server updates reach the tablet by themselves; small
   change. Costs: one more sign-in after the switch; phone-only extras (SSO sign-in,
   links that open the app, the native barcode scanner) behave as they do in the browser
   version if the bridge doesn't cover them; needs the server, which the kiosk needs
   anyway. **Chosen by the family.**
2. **B — The app downloads and keeps a copy of the screens from the server** (a
   live-update library). Works while the server is down, but needs an add-on library and
   a publishing step; no benefit when the kiosk is useless without the server.
3. **C — Build the server address into the app.** Rejected: puts the family's address
   in the public repo and APK, and a new address would need a new APK.

The family also chose to fix signing alongside A, for the rare app updates.

## Left to the builder

- The exact way the setup screen hands over to the server's page (restart the activity,
  or reload the bridge with the new config).
- The exact build-version check (what to compare, which file to read) within the
  rule above.
- Whether the service worker is disabled inside the app or kept (see above).
- The look and wording of the "can't reach the server" page, in the kiosk's style, in
  all nine languages.
- How to check the result without the tablet: at minimum the APK's signing certificate
  is the same across two builds (`apksigner verify --print-certs` or the certificate
  digest in `META-INF/`), and the web build still builds and passes its tests.

## Non-goals

- An in-app "check for updates / download APK" feature (no longer needed for screen
  changes; may come back later for app updates).
- Publishing APKs as GitHub releases.
- Silent installs (Android always asks someone to confirm an APK install).
- Offline use of the screens.
- Google Play.

## Anti-goals

- A kiosk that reloads while someone is touching it.
- A kiosk stuck on an old version because of a cached copy.
- A white or browser-style error page when the server is down.
- Anything that puts the family's address or the signing key into the public fork.
