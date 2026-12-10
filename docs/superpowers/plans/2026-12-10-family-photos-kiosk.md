# Family Member Photos on the Kiosk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each family member can have a photo; the kiosk shows faces wherever it names a person and lets a tap on a face light up that person's events and tasks.

**Architecture:** The photo is a small JPEG data URL in the existing `family_members.avatar_url` column, accepted and returned by `/api/family` with the account-photo validation. Pure kiosk logic (initials, "is this theirs", task ordering) lives in `client/src/lib/kioskPeople.ts` with vitest tests; a shared `MemberAvatar` component draws a photo or initials; `Family.tsx` gets add/change/remove photo; `Kiosk.tsx` loads the family once, shows faces, and holds the selection.

**Tech Stack:** Express + PostgreSQL (vitest + supertest against a real DB), React 18 + TypeScript + Tailwind, lucide-react, react-i18next; client vitest (node env) for pure modules.

**Spec:** `docs/superpowers/specs/2026-12-10-family-photos-kiosk-design.md`

## Global Constraints

- Photo format: 256×256 centre-cropped JPEG, quality 0.85, as a data URL, made on the device.
- Server accepts `avatar_url` = `null` (remove) or a string matching `^data:image/(png|jpeg|jpg|webp|gif);base64,` of at most 1,500,000 characters; else 400. Only parents (routes are already parent-only).
- Appointment and task responses are unchanged (`id, name, color` per person); photos come only from `GET /api/family`.
- Kiosk stays read-only apart from today's task-done and shopping ticks.
- Only schedule rows, "who's where" rows and tasks fade; meals, shopping, weather, commute and notes never do.
- Every new string in `ca de en es fr pt ru zh` and `ja`. Lucide icons only, no emoji.
- No Node on the host: run node/npm in `docker run --rm -v /root/openfamily-src:/app -w <dir> node:26-alpine …`; server tests need the disposable Postgres `openfamily-test-pg` (`postgres:16-alpine`, user/pass/db `openfamily`/`openfamily`/`openfamily_test`, `127.0.0.1:5432`) and `--network host`.

## Review Focus

- A member with no photo, and a "person" not in the family list (planning entry with no linked member), must render initials and never a broken image.
- Selecting a person must keep a multi-person event ("Dan, Ann @ Dentist") bright for each of them, and fade untagged events and unassigned tasks.
- The selected person's tasks must not be hidden by the kiosk's 8-task cap.
- The selection must clear 30 s after the last touch, must not run out while the detail panel is open, and must not survive a reload.
- An oversized or non-image `avatar_url` must be refused by the server with 400, and removing a photo must work.

---

### Task 1: The family API stores and returns a photo

**Files:**
- Create: `server/src/lib/avatarDataUrl.ts`
- Modify: `server/src/routes/family.ts` (`mapFamilyMember` ~line 56, `POST /` ~line 116, `PUT /:id` ~line 204)
- Test: `server/test/familyPhotos.test.ts` (new; one `beforeAll(startSuite)/afterAll(stopSuite)` pair at module level)

**Interfaces:**
- Produces: `GET /api/family` items carry `avatar_url: string | null`. `POST /api/family` and `PUT /api/family/:id` accept `avatar_url`.
- `export const checkAvatarDataUrl: (value: unknown) => 'ok' | 'format' | 'size'` — `'ok'` for `null`; for a string, `'format'` unless it matches the pattern, `'size'` when longer than 1,500,000; `'format'` for any other type.

- [ ] **Step 1: Write the failing tests** (`registerWithPassword` + `request(app)` as in `calendarNameMatch.test.ts`; `PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(100)`):
  - `'returns no photo for a new member'` — POST `{name:'Ann'}` → GET item `avatar_url === null`.
  - `'saves a photo given when the member is created'` — POST `{name:'Ann', avatar_url: PHOTO}` → GET item `avatar_url === PHOTO`.
  - `'saves, then removes, a photo on update'` — PUT `{avatar_url: PHOTO}` → GET shows it; PUT `{avatar_url: null}` → GET `null`.
  - `'refuses something that is not an image data URL'` — PUT `{avatar_url: 'https://example.org/a.jpg'}` → 400; GET unchanged.
  - `'refuses a photo over 1.5 MB of text'` — PUT `{avatar_url: 'data:image/png;base64,' + 'A'.repeat(1_500_000)}` → 400.
  - `'leaves the photo alone when an update does not mention it'` — with a photo set, PUT `{name:'Annie'}` → photo still `PHOTO`.
- [ ] **Step 2: Run, expect FAIL** (no `avatar_url` in responses):
  `docker run --rm --network host -v /root/openfamily-src:/app -w /app/server node:26-alpine node ../node_modules/vitest/vitest.mjs run test/familyPhotos.test.ts`
- [ ] **Step 3: Implement** `checkAvatarDataUrl`; `mapFamilyMember` adds `avatar_url: row.avatar_url ?? null`; `POST` inserts it when present and valid; `PUT` uses `pushUpdate('avatar_url', …)` only when `avatar_url !== undefined`. Invalid → `400 {success:false, error:'Invalid image format'}` / `'Image too large'`.
- [ ] **Step 4: Run the same command, expect PASS** (6 tests).
- [ ] **Step 5: Commit** — `feat(family): a photo for each family member`.

### Task 2: Pure kiosk people logic

**Files:**
- Create: `client/src/lib/kioskPeople.ts`, `client/src/lib/kioskPeople.test.ts`

**Interfaces:**
- Produces:
```ts
export const initialsOf: (name: string) => string;
export const isTheirs: (people: ReadonlyArray<{ id: string }> | undefined, selectedId: string | null) => boolean;
export const orderTasksForKiosk: <T extends { is_completed: boolean; assigned_to_members?: ReadonlyArray<{ id: string }> }>(
    tasks: readonly T[], selectedId: string | null, cap: number) => T[];
```
`isTheirs` is `true` when nothing is selected. `orderTasksForKiosk` keeps only pending tasks, puts the selected person's first (each group in its original order), then takes `cap`.

- [ ] **Step 1: Write the failing tests:**
  - `initialsOf`: `'Dan'`→`'D'`; `'mary anne smith'`→`'MA'`; `'  Leo  '`→`'L'`; `''`→`'?'`.
  - `isTheirs`: no selection → `true` (also for `undefined`/`[]` people); selected `'a'` with people `[{id:'b'},{id:'a'}]` → `true`; with `[{id:'b'}]` → `false`; with `[]` → `false`.
  - `orderTasksForKiosk`: 10 pending tasks where only the 9th and 10th are assigned to `'a'`, cap 8, selected `'a'` → first two are the 9th and 10th, length 8; same with no selection → the first 8 in order; completed tasks never appear.
- [ ] **Step 2: Run, expect FAIL** (module not found):
  `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run`
- [ ] **Step 3: Implement** the three functions (no imports from `i18n/`).
- [ ] **Step 4: Run, expect PASS** (all client tests, these included).
- [ ] **Step 5: Commit** — `feat(kiosk): who an item belongs to, and whose tasks come first`.

### Task 3: Faces component and photos on the Family page

**Files:**
- Create: `client/src/components/app/MemberAvatar.tsx`, `client/src/lib/squarePhoto.ts`
- Modify: `client/src/pages/Family.tsx` (`FamilyMember` type ~line 12, `formData` ~line 90, `handleSubmit` ~line 307, `handleEdit` ~line 352, member card circle ~line 438, dialog form ~line 833)
- Modify: `client/src/i18n/locales/*/family.json`

**Interfaces:**
- Consumes: `initialsOf` (Task 2); `avatar_url` from `/api/family` (Task 1).
- Produces:
```tsx
export interface MemberAvatarProps { name: string; color: string; photo?: string | null; size: number /* px */; className?: string }
export const MemberAvatar: React.FC<MemberAvatarProps>;
export const toSquarePhoto: (file: File, size?: number /* 256 */, quality?: number /* 0.85 */) => Promise<string>;
```
`MemberAvatar`: with `photo`, a round `<img alt={name}>` of `size`×`size`, `object-cover`, ring `2px` in `color`; without, a round element filled with `color`, white bold initials sized ~40% of `size`, `aria-label={name}`, `role="img"`. `toSquarePhoto` is the Settings account-photo routine (FileReader → Image → centre-crop canvas → `toDataURL('image/jpeg', quality)`), rejecting a non-`image/*` file.

- [ ] **Step 1:** Write `squarePhoto.ts` and `MemberAvatar.tsx`.
- [ ] **Step 2: Family page.** `FamilyMember.avatar_url?: string | null`; `formData.avatar_url: string | null` (from the member in `handleEdit`, `null` for a new one) sent in the POST/PUT payload. In the dialog, above the name field: the `MemberAvatar` (size 64) with an "Add photo"/"Change photo" button (hidden `<input type="file" accept="image/*">`) and, when set, a "Remove photo" button; errors shown under it. Member cards use `MemberAvatar` (size 64) instead of the initial-letter circle.
- [ ] **Step 3: Strings** in each `family.json` under `"photo"`: `add`, `change`, `remove`, `error`:
  - en: Add photo / Change photo / Remove photo / That file couldn't be used as a photo.
  - fr: Ajouter une photo / Changer la photo / Retirer la photo / Ce fichier ne peut pas servir de photo.
  - es: Añadir foto / Cambiar foto / Quitar foto / Ese archivo no se puede usar como foto.
  - ca: Afegeix una foto / Canvia la foto / Treu la foto / Aquest fitxer no es pot fer servir com a foto.
  - de: Foto hinzufügen / Foto ändern / Foto entfernen / Diese Datei kann nicht als Foto verwendet werden.
  - pt: Adicionar foto / Alterar foto / Remover foto / Esse arquivo não pode ser usado como foto.
  - ru: Добавить фото / Изменить фото / Удалить фото / Этот файл нельзя использовать как фото.
  - zh: 添加照片 / 更换照片 / 移除照片 / 该文件无法用作照片。
  - ja: 写真を追加 / 写真を変更 / 写真を削除 / このファイルは写真として使用できません。
- [ ] **Step 4: Build, expect success:** `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine npm run build`; client tests still pass.
- [ ] **Step 5: Commit** — `feat(family): add, change or remove a member's photo`.

### Task 4: Faces and the person filter on the kiosk

**Files:**
- Modify: `client/src/pages/Kiosk.tsx`, `client/src/i18n/locales/*/kiosk.json`

**Interfaces:**
- Consumes: `MemberAvatar` (Task 3), `isTheirs`, `orderTasksForKiosk` (Task 2), `avatar_url` (Task 1).

- [ ] **Step 1: Load the family.** Add `api.get('/api/family')` to `loadAll`'s `Promise.all`; keep `family: {id,name,color,avatar_url}[]`; `useWebSocketUpdates('family', …)`. `const photoOf = (id: string) => family.find((m) => m.id === id)?.avatar_url ?? null`.
- [ ] **Step 2: Selection state.** `selectedMemberId: string | null` (never persisted) and `selectionTouchedAt`. An effect, while selected and no detail panel open: clear after 30 s; a window `pointerdown` listener (passive) bumps `selectionTouchedAt`.
- [ ] **Step 3: Face row** in the header, beside the clock/date: one `<button type="button" aria-pressed={selected} aria-label={t('kiosk:people.only', { name })}>` per family member wrapping `MemberAvatar` size 56; the selected one gets a visible outline; others get `opacity-40` only while someone is selected. Tapping the selected face clears; tapping another selects it.
- [ ] **Step 4: Faces in rows.** Schedule rows: `MemberAvatar` (size 32) + name instead of dot + name. "Who's where": stacked `MemberAvatar`s (size 32, `-space-x-2`) instead of dots. Detail panel people line: `MemberAvatar` size 40 + name. Tasks: replace the assignee name text with stacked `MemberAvatar`s (size 28), names kept in their `aria-label`.
- [ ] **Step 5: Fading.** Schedule rows, "who's where" rows and task rows get `opacity-35 transition-opacity` when `!isTheirs(people, selectedMemberId)`. `pendingTasks` becomes `orderTasksForKiosk(tasks, selectedMemberId, 8)`. Faded rows keep working (detail panel, task done).
- [ ] **Step 6: Strings** — each `kiosk.json` gets `"people": { "only": … }` (the face button's label):
  en "Show only {{name}}'s things" · fr "Afficher seulement pour {{name}}" · es "Mostrar solo lo de {{name}}" · ca "Mostra només el de {{name}}" · de "Nur {{name}} zeigen" · pt "Mostrar só o de {{name}}" · ru "Показать только для: {{name}}" · zh "只显示 {{name}} 的事项" · ja "{{name}} の予定だけ表示".
- [ ] **Step 7: Build, expect success** (command as Task 3 Step 4); client tests pass.
- [ ] **Step 8: Commit** — `feat(kiosk): faces for everyone, and tap a face to see only theirs`.

### Task 5: Deploy

**Files:** none.

- [ ] **Step 1:** Back up the database to `/root/backups/openfamily-<timestamp>.dump` (`chmod 600`).
- [ ] **Step 2:** `docker build -f docker/all-in-one/Dockerfile -t openfamily:local .` — success.
- [ ] **Step 3:** Recreate the container with the current flags (`-p 127.0.0.1:5000:3000 -p 192.0.2.10:5000:3000 -v openfamily:/data -e REGISTRATION_ENABLED=false --restart unless-stopped`); expect `healthy`.
- [ ] **Step 4:** `curl` is not enough (auth); verify instead that the served bundle contains `people.only`'s English text and that `GET /api/family` code path is live: `docker exec openfamily sh -c 'grep -rlq "Show only" /app/client/dist/assets'` and the container log shows no startup error.
- [ ] **Step 5:** The tablet needs a new APK: **ask the family before pushing** the branch to their public fork (scan for personal details first), then run the Android workflow on `keithmcc86/OpenFamily` and verify the APK contains the new code.

## Self-review notes

- Spec coverage: photo per member (Tasks 1, 3), faces in four kiosk places (Task 4 Step 4), filter row + fading + 30 s reset + detail-panel pause (Task 4 Steps 2–5), every call in the spec's "Calls made" section (isTheirs semantics, all members in row, unknown person initials, task cap, server POST+PUT, websocket refresh).
- The kiosk's look can only be checked on the tablet; the logic deciding faces, fading and task order is unit-tested.
