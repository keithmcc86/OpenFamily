# App Loads the Server's Screens, Permanent Signing Key — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Android app shows the family server's own screens (so server updates reach the tablet by themselves), and every APK is signed with one permanent key (so app updates install over the top).

**Architecture:** At start-up `MainActivity` reads the saved server address from the Capacitor Preferences store and, when usable, loads a runtime copy of `capacitor.config.json` with `server.url` and `server.errorPath` added; a small local plugin (`ServerShell`) lets the web code restart that load after the address changes. The served web pages skip the service worker inside the app and reload themselves when the server's main bundle changes and the screen has been idle for 60 s. The workflow signs with a release keystore from repository secrets when present.

**Tech Stack:** Capacitor 8 (Android, Java), Gradle, JUnit 4, React 19 + TypeScript, Vite + vite-plugin-pwa, vitest, GitHub Actions.

**Spec:** docs/superpowers/specs/2026-12-12-app-loads-server-screens-design.md

## Global Constraints

- Privacy (public fork): no server address, network address, family names or places in the repo, workflow, APK or logs. The keystore and its passwords never enter the repo and are never printed (generate them into owner-only files and pipe from the files).
- Upstream compatibility: with no signing secrets the workflow builds exactly as today (`assembleDebug`, artifact `OpenFamily-APK` / `OpenFamily.apk`); the web build served to browsers keeps its service worker.
- No new runtime dependencies. Test-only: `org.json:json` for JUnit (Android's `org.json` is stubbed in local unit tests).
- New user-facing text in all nine languages `ca de en es fr ja pt ru zh`; `npm run build` (i18n check + tsc + vite) and the client tests pass.
- Saved-address storage: SharedPreferences group `CapacitorStorage`, key `openfamily.serverUrl` (what `@capacitor/preferences` and `client/src/lib/serverConfig.ts` already use).
- Timings from the spec: version check every 5 minutes and on every live-connection (WebSocket) open; reload only after 60 s with no touch or key; "can't reach" page retries every 30 s.
- Keep `versionCode 20400`.
- Commands (no Node or Android SDK on the host):
  - Client tests: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run`
  - Client build: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine sh -c "npm run build"`
  - Native web build + sync: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine sh -c "npm run build:native && npx cap sync android"`
  - Android: `docker run --rm -v /root/openfamily-src:/app -v openfamily-gradle:/root/.gradle -w /app/client/android ghcr.io/cirruslabs/android-sdk:36 ./gradlew --no-daemon <tasks>` (first pull is large; the named volume caches Gradle).
- After any sync, `git status` must show no generated files (web assets, `capacitor.config.json` copies) staged or untracked outside what the repo already ignores; never commit them.

## Review Focus

1. Server not answering when the app starts (tablet boots before the server, Wi-Fi slow) — expect the "can't reach" page, then the server's screens on their own once it answers. Pinned in Task 3 (page self-contained, retries) and the error-path wiring.
2. A saved address that is unusable (no scheme, `ftp:`, spaces, empty) — expect the bundled setup screen, never a blank app. Pinned in Task 3 (`RuntimeConfig.isUsableServerUrl`).
3. A new version detected while someone is using the screen — expect no reload until 60 s without a touch. Pinned in Task 2.
4. The version fetch fails or returns a page without a module script (server restarting, proxy error page) — expect no reload. Pinned in Task 2.
5. Workflow run with no signing secrets (upstream, other forks) — expect today's debug build and artifact. Pinned in Task 4 by running the step's shell logic both ways.

---

### Task 1: Service worker only outside the app; announce live-connection opens

**Files:**
- Create: `client/src/lib/serviceWorkerPolicy.ts`, `client/src/lib/serviceWorkerPolicy.test.ts`, `client/src/lib/appVersion.ts`
- Modify: `client/vite.config.ts` (VitePWA `injectRegister: false`; `define: { __OPENFAMILY_PWA__: JSON.stringify(usePwa) }`), `client/src/vite-env.d.ts` (declare `__OPENFAMILY_PWA__: boolean`), `client/src/main.tsx`, `client/src/contexts/WebSocketContext.tsx` (~line 102)

**Interfaces:**
- Produces:
  - `export type ServiceWorkerAction = 'register' | 'unregister' | 'none'`
  - `export const serviceWorkerAction = (opts: { pwaBuild: boolean; native: boolean; supported: boolean }): ServiceWorkerAction` — `unregister` when native and supported; `register` when pwaBuild, not native, supported; otherwise `none`.
  - `export const WS_OPEN_EVENT = 'openfamily:ws-open'` in a new `client/src/lib/appVersion.ts` (this task creates the file with only this constant; Task 2 adds the rest).
  - `WebSocketContext`'s `ws.onopen` dispatches `window.dispatchEvent(new Event(WS_OPEN_EVENT))`.

- [ ] **Step 1: Failing tests** in `serviceWorkerPolicy.test.ts`: `{pwaBuild:true,native:false,supported:true}` → `register`; `{pwaBuild:true,native:true,supported:true}` → `unregister`; `{pwaBuild:false,native:false,supported:true}` → `none`; `{pwaBuild:true,native:false,supported:false}` → `none`; `{pwaBuild:false,native:true,supported:true}` → `unregister`.
- [ ] **Step 2: Run** the file. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the helper; in `main.tsx`, before render, act on it: `register` → on `load`, `navigator.serviceWorker.register('/sw.js', { scope: '/' })` (what `registerSW.js` did); `unregister` → `getRegistrations()` then `unregister()` each. Set `injectRegister: false`; add the `define`; add the WebSocket event.
- [ ] **Step 4: Run** the client tests and the client build. Expected: all pass; build clean; `client/dist/index.html` has no `registerSW` script; `client/dist/sw.js` still exists.
- [ ] **Step 5: Commit** `feat(app): no service worker inside the app; announce live-connection opens`.

### Task 2: Reload when the server has a new version

**Files:**
- Modify: `client/src/lib/appVersion.ts`; Create: `client/src/lib/appVersion.test.ts`, `client/src/hooks/useReloadOnNewVersion.ts`
- Modify: `client/src/App.tsx` (call the hook once, unconditionally, at the top of `App`)

**Interfaces:**
- Consumes: `WS_OPEN_EVENT` (Task 1).
- Produces:
  - `export const VERSION_CHECK_MS = 5 * 60_000`, `export const IDLE_BEFORE_RELOAD_MS = 60_000`
  - `export const entryScriptFrom = (html: string): string | null` — the `src` of the first `<script type="module" … src="…">` (attribute order free), else null.
  - `export const shouldReload = (o: { running: string | null; latest: string | null; lastTouchAt: number; now: number }): boolean` — true only when both are non-null, they differ, and `now − lastTouchAt ≥ IDLE_BEFORE_RELOAD_MS`.
  - `export function useReloadOnNewVersion(): void` — active only in builds served by the server (`import.meta.env.MODE !== 'native' && !import.meta.env.VITE_DEMO`); `running` = `entryScriptFrom(document.documentElement.outerHTML)` at start; checks on mount, every `VERSION_CHECK_MS`, on `WS_OPEN_EVENT` and on `visibilitychange` to visible: `fetch('/', { cache: 'no-store' })`, `latest = entryScriptFrom(text)`; on a fetch error or non-OK status, do nothing. Tracks `lastTouchAt` from `pointerdown` and `keydown` (capture, passive). When a newer `latest` is known, checks `shouldReload` every 10 s and calls `window.location.reload()` once.

- [ ] **Step 1: Failing tests** in `appVersion.test.ts`:
  - `entryScriptFrom` on Vite's real shape `<script type="module" crossorigin src="/assets/index-AbC123.js"></script>` → `/assets/index-AbC123.js`; with `src` before `type` → same; with only a classic `<script src="/x.js">` → null; on `''` and on a proxy error page (`<html><body>502 Bad Gateway</body></html>`) → null.
  - `shouldReload`: different names, idle 60 000 ms → true; idle 59 999 → false; same names → false; `latest` null → false; `running` null → false.
- [ ] **Step 2: Run** the file. Expected: FAIL (functions missing).
- [ ] **Step 3: Implement** the helpers and the hook; call it in `App`.
- [ ] **Step 4: Run** the client tests and build. Expected: pass; clean.
- [ ] **Step 5: Commit** `feat(app): reload by itself, when idle, after the server is updated`.

### Task 3: The app opens the saved server; "can't reach the server" page

**Files:**
- Create: `client/android/app/src/main/java/fr/nexaflow/openfamily/RuntimeConfig.java`, `…/ServerShellPlugin.java`, `client/android/app/src/test/java/fr/nexaflow/openfamily/RuntimeConfigTest.java`
- Modify: `…/MainActivity.java`, `client/android/app/build.gradle` (`testImplementation "org.json:json:20240303"`)
- Create: `client/public/server-unreachable.html`, `client/src/lib/serverShell.ts`, `client/src/lib/serverUnreachablePage.test.ts`
- Modify: `client/src/pages/ServerSetup.tsx` (after saving), `client/src/pages/Settings.tsx` (~line 903, "change server")

**Interfaces:**
- Produces (Java):
  - `static boolean RuntimeConfig.isUsableServerUrl(String url)` — non-null, trimmed, parses as a URI with scheme `http` or `https` and a non-empty host, no whitespace.
  - `static String RuntimeConfig.withServer(String assetConfigJson, String serverUrl, String errorPath) throws JSONException` — the asset config with `server.url` = the address without trailing slashes and `server.errorPath` = `errorPath`, every other key kept.
  - `public static final String RuntimeConfig.ERROR_PATH = "server-unreachable.html"`, `PREFS_GROUP = "CapacitorStorage"`, `SERVER_KEY = "openfamily.serverUrl"`.
  - `ServerShellPlugin` (`@CapacitorPlugin(name = "ServerShell")`): `reload()` recreates the activity on the UI thread; `forget()` removes `SERVER_KEY` from `PREFS_GROUP`, then recreates.
  - `MainActivity.onCreate`: `registerPlugin(ServerShellPlugin.class)`; read the address; when usable, write `withServer(<assets capacitor.config.json>, address, ERROR_PATH)` to `<filesDir>/runtime-config/capacitor.config.json` and set `config = CapConfig.loadFromFile(this, <that dir>)`; on any exception, log and leave `config` null (bundled app). Then `super.onCreate`.
- Produces (TS, `serverShell.ts`): `reloadShell(): Promise<void>` and `forgetServer(): Promise<void>` — on native call the plugin; on the web `window.location.reload()` / no-op.
- `server-unreachable.html`: one self-contained file (inline CSS and JS only; no `src=` or `href=` to other files), kiosk colours; text picked from `navigator.language` among the nine languages (fallback en): a heading ("Can't reach the server"), one line ("The tablet will keep trying."), a "Try again" button (`Capacitor.Plugins.ServerShell.reload()`) and a "Change server address" button (`…forget()`); auto-retry with `reload()` every 30 s.

- [ ] **Step 1: Failing JUnit tests** in `RuntimeConfigTest`: `isUsableServerUrl` true for `http://192.0.2.10:5000` and `https://family.example`; false for `null`, `""`, `"   "`, `"family.example"`, `"ftp://family.example"`, `"http://"`, `"http://fam ily.example"`. `withServer("{\"appId\":\"x\",\"server\":{\"androidScheme\":\"http\",\"cleartext\":true},\"android\":{\"allowMixedContent\":true}}", "http://192.0.2.10:5000/", ERROR_PATH)` → `server.url` `http://192.0.2.10:5000`, `server.errorPath` `server-unreachable.html`, `server.androidScheme` `http`, `server.cleartext` true, `android.allowMixedContent` true, `appId` `x`; with `"{}"` → a `server` object is created.
- [ ] **Step 2: Failing vitest** in `serverUnreachablePage.test.ts` (reads `client/public/server-unreachable.html` with `fs`): no `src=` and no `href=` attributes pointing to other files; contains each of `ca de en es fr ja pt ru zh` as a key of its strings table; contains `ServerShell` and `30000`.
- [ ] **Step 3: Run** the native web build + sync, then Android `testDebugUnitTest`, and the vitest file. Expected: both FAIL (classes missing; file missing).
- [ ] **Step 4: Implement** the Java classes, `MainActivity`, the page, `serverShell.ts`; `ServerSetup` calls `reloadShell()` after `setServerUrl` when native; Settings' change-server button calls `forgetServer()` when native (keeps `clearServerUrl` + reload on the web).
- [ ] **Step 5: Run** sync, `./gradlew --no-daemon testDebugUnitTest assembleDebug`, the client tests and the client build. Expected: all pass; APK built; `git status` clean of generated files.
- [ ] **Step 6: Commit** `feat(app): open the saved server's own screens; a page for when it can't be reached`.

### Task 4: Sign with a permanent key when the secrets exist

**Files:**
- Modify: `.github/workflows/android.yml`, `docs/MOBILE.md` (a short section: the four secrets and what they do)

**Interfaces:**
- Secrets (names only): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- The build step: if `ANDROID_KEYSTORE_BASE64` is non-empty, decode it to `$RUNNER_TEMP/openfamily.jks`, export `ANDROID_KEYSTORE_FILE` (absolute path) and the three others, run `./gradlew assembleRelease --no-daemon`, copy `app/build/outputs/apk/release/app-release.apk`; else today's `assembleDebug` and `app-debug.apk`. Either way the result is `dist/android/OpenFamily.apk`. Secrets reach the step only through `env:`; nothing is echoed.

- [ ] **Step 1: Local proof with a throwaway key** (not the family's): generate a test keystore in a temp dir with `keytool` (inside the Android image), run the step's shell logic locally with it → `assembleRelease`; then `apksigner verify --print-certs` on the result shows the throwaway certificate. Run the logic with the variable empty → `assembleDebug` path. Expected: both produce `dist/android/OpenFamily.apk`; delete the throwaway key and the outputs.
- [ ] **Step 2: Edit** the workflow and `docs/MOBILE.md` to match what Step 1 proved.
- [ ] **Step 3: Check** the YAML parses (`python3 -I -c "import sys,yaml; yaml.safe_load(open(sys.argv[1]))"` if PyYAML exists, else a node one-liner with the `yaml` package from the repo's node_modules if present; otherwise a careful read) and `git diff` shows no secret values.
- [ ] **Step 4: Commit** `ci(android): sign with a permanent key when the secrets are set`.

### Task 5: Deploy the server (after the final review and its fixes)

- [ ] **Step 1:** Back up the database as before (`/root/backups/openfamily-<timestamp>.dump`, owner-only). Expected: non-empty file.
- [ ] **Step 2:** Rebuild the image and replace the container (same tag, ports, volume, `REGISTRATION_ENABLED=false`). Expected: healthy; HTTP 200 on both addresses; served `index.html` has no `registerSW` script; `/server-unreachable.html` is served (harmless; it is also in the web build).

### Task 6: Create the permanent key and the repository secrets

- [ ] **Step 1:** In `/root/secrets/openfamily-android/` (mode 700): random passwords into files (mode 600) from `/dev/urandom`; `keytool -genkeypair` (RSA 4096, validity 10000 days, alias `openfamily`, a generic `CN=OpenFamily`) reading passwords from those files (inside a JDK container with the folder mounted); never echo them. Expected: `openfamily.jks` exists, mode 600.
- [ ] **Step 2:** `gh secret set <NAME> -R keithmcc86/OpenFamily < <file>` for the four secrets (the keystore as base64 in a 600 file first). Expected: `gh secret list -R keithmcc86/OpenFamily` shows the four names.
- [ ] **Step 3:** Record the certificate's SHA-256 fingerprint (`keytool -list -v`, store password from file) into `/root/secrets/openfamily-android/cert-sha256.txt` for the APK check.

### Task 7: Scan, then ask before pushing

- [ ] **Step 1:** Scan the unpushed commits for personal details (the usual names list case-sensitive; places, IDs, address, image tag case-insensitive) and run `scripts/check-public-safe.mjs`. Expected: only the author line; check passes.
- [ ] **Step 2:** Ask the family to approve the push. After a yes: push, dispatch the workflow on the branch, download the APK, `apksigner verify --print-certs` → SHA-256 equals `cert-sha256.txt`; unpack and check for personal details as before; hand over the path and the one-time switch steps.
