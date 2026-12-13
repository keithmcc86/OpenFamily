# Kiosk celebrations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The kiosk dresses up on birthdays, Christmas, New Year's Day, Halloween and the family's own yearly days, with a background look and greeting banners.

**Architecture:** One pure client function (`celebrationsOn`) decides what today celebrates; a background layer draws one look with CSS animations, and a banner row shows the greetings. Family days are a JSON list on the family owner's `users` row, read by every member and written by parents, edited in a Settings card.

**Tech Stack:** React + TypeScript + Tailwind (client), Express + PostgreSQL (server), vitest for both.

**Spec:** `docs/superpowers/specs/2026-12-13-kiosk-celebrations-design.md`

## Global Constraints

- Order of whose look plays, and order of banners: family day, birthday, New Year, Halloween, Christmas.
- Christmas snow 1–26 December; the "Merry Christmas!" banner on 25 December only. New Year: 1 January. Halloween: 31 October.
- A family day on 29 February is celebrated on 28 February in years without one.
- Family day looks: `hearts`, `balloons`, `confetti`. At most 20 family days; name 1–60 characters (counted as characters, not UTF-16 units) after trimming.
- At most 30 shapes per look; animate `transform`/`opacity` only; the layer is `aria-hidden`, takes no touches, sits above the photo background and below the panels.
- With reduced motion the shapes stand still where they rest (the app-wide rule in `client/src/index.css` shortens animations to 1 ms; the layer must set `animation: none` instead).
- Every new word in the 9 languages: ca de en es fr ja pt ru zh. The i18n check in `npm run build` must say OK.
- No real family names, places or dates in code, tests or docs: use made-up ones ("Moving-in day", 3 September).
- Test commands (no Node on the host):
  - Client: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run [file]`
  - Client build: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine sh -c "npm run build"`
  - Server (test DB first: `docker run -d --name openfamily-test-pg -e POSTGRES_USER=openfamily -e POSTGRES_PASSWORD=openfamily -e POSTGRES_DB=openfamily_test -p 127.0.0.1:5432:5432 postgres:16-alpine`): `docker run --rm --network host -v /root/openfamily-src:/app -w /app/server node:26-alpine node ../node_modules/vitest/vitest.mjs run [file]`

## Review Focus

1. Midnight: the celebration follows `todayDate`, so the snow stops at midnight on 26/27 December and a birthday starts at midnight, without a reload.
2. Reduced motion: every shape rests on screen (inline `left`/`top` between 0 and 100 %), so with animations off the layer is a still scatter, not an empty screen — pinned in Task 3.
3. A damaged or older stored `family_days` value: the valid entries are kept and the rest dropped; the kiosk never fails to load — pinned in Task 1.
4. The family-days request failing (demo build, an older server, offline): the kiosk loads everything else and celebrates the built-in days.
5. Long or emoji names: 60 emoji are accepted and 61 refused (pinned in Task 1); the banner and the Settings row truncate instead of breaking the layout.

---

### Task 1: Family days on the server

**Files:**
- Create: `server/src/lib/familyDays.ts`
- Modify: `server/src/routes/userSettings.ts` (two routes), `server/src/migrations/registry.ts` (`core/0020-family-days`)
- Test: `server/test/familyDays.test.ts`

**Interfaces:**
- Produces: `GET /api/auth/family-days` (any signed-in member) → `{ success: true, data: { days: FamilyDay[] } }`; `PUT /api/auth/family-days` (parents, `requireParent`) with body `{ days: FamilyDay[] }` → same shape, saved list; a bad list → 400 `{ success: false, error: 'invalid_family_days' }`.
- `FamilyDay = { name: string; month: number; day: number; look: 'hearts' | 'balloons' | 'confetti' }`; lists come back sorted by month, day, then name.

- [ ] **Step 1: Write the failing tests** in `server/test/familyDays.test.ts`, following `dashboardPrefs.test.ts` (register a parent per test) and the `familyMember(role, email)` helper of `apiTokens.test.ts`:
  - `starts with no family days` — GET → 200, `data.days` `[]`.
  - `keeps what a parent saves, trimmed and in date order` — PUT `[{ name: '  Moving-in day ', month: 9, day: 3, look: 'confetti' }, { name: 'First flat', month: 3, day: 14, look: 'hearts' }]` → 200, `days` equals `[{ name: 'First flat', month: 3, day: 14, look: 'hearts' }, { name: 'Moving-in day', month: 9, day: 3, look: 'confetti' }]`; GET returns the same.
  - `is read by every member and written only by parents` — a child (`'enfant'`) GET sees the owner's list; child PUT → 403; another parent's PUT → 200 and the owner's GET sees it.
  - `refuses a bad list` — each of these → 400 `invalid_family_days`, and the saved list unchanged: body `{ days: 'x' }`; 21 valid entries; name `''`, `'   '`, `'a'.repeat(61)`, `'🎉'.repeat(61)`; month `0`, `13`, `1.5`; `{ month: 4, day: 31 }`; `{ month: 2, day: 30 }`; look `'fireworks'`.
  - `accepts 29 February and 60 emoji` — both → 200.
  - `reads a damaged stored value as no days, and keeps the good entries of a mixed one` — `UPDATE users SET family_days = 'not json'` → `[]`; a stored array with one valid entry and one `{ name: 5 }` → only the valid one.

- [ ] **Step 2: Run** `... vitest run test/familyDays.test.ts`. Expected: FAIL (404 on the routes).

- [ ] **Step 3: Implement**
  - Migration `core/0020-family-days`: `ALTER TABLE users ADD COLUMN family_days TEXT`.
  - `familyDays.ts`: `FAMILY_DAY_LOOKS`, `FamilyDay`, `validFamilyDays(input: unknown): FamilyDay[] | null` (strict: null if anything is wrong; trims; sorts) and `parseFamilyDays(raw: unknown): FamilyDay[]` (for stored text: bad JSON → `[]`, keeps only entries that are valid on their own). Day limit per month uses 29 for February.
  - Routes beside `/modules`, read and written on `req.userId` (the owner's row).

- [ ] **Step 4: Run** the same command. Expected: PASS. Then `dashboardPrefs.test.ts` and `apiTokens.test.ts` still PASS.

- [ ] **Step 5: Commit** `feat(settings): the family's own yearly days, kept on the server`

### Task 2: What today celebrates

**Files:**
- Create: `client/src/lib/celebrations.ts`
- Test: `client/src/lib/celebrations.test.ts`

**Interfaces:**
- Produces:
  - `type Look = 'balloons' | 'snow' | 'confetti' | 'bats' | 'hearts'`
  - `interface FamilyDay` (as Task 1), `interface BirthdayPerson { id: string; name: string; color: string }`
  - `type Banner = { kind: 'familyDay'; name: string; look: Look } | { kind: 'birthday'; person: BirthdayPerson } | { kind: 'newYear' } | { kind: 'halloween' } | { kind: 'christmas' }`
  - `celebrationsOn(date: Date, birthdays: BirthdayPerson[], familyDays: FamilyDay[]): { look: Look | null; banners: Banner[] }` (local date parts of `date`)
  - `birthdayPeople(events: ReadonlyArray<{ kind?: string; family_members_data?: BirthdayPerson[] }>): BirthdayPerson[]` (birthday events only, each person once, first-seen order)
  - `bannerWords(banner: Banner): { key: string; values?: Record<string, string> } | { text: string }` — birthday → `{ key: 'kiosk:celebration.birthday', values: { name } }`; christmas/newYear/halloween → `kiosk:celebration.<kind>`; familyDay → `{ text: name }`.

- [ ] **Step 1: Write the failing tests** (`new Date(y, m - 1, d)` dates):
  - an ordinary day (10 June 2026, nothing given) → `{ look: null, banners: [] }`.
  - Christmas: 30 Nov → null; 1 Dec and 26 Dec → `snow`, no banner; 25 Dec → `snow`, `[{ kind: 'christmas' }]`; 27 Dec → null.
  - 1 Jan → `confetti`, `[{ kind: 'newYear' }]`; 31 Oct → `bats`, `[{ kind: 'halloween' }]`.
  - two birthdays → `balloons`, two birthday banners in the order given.
  - a family day `{ name: 'Moving-in day', month: 9, day: 3, look: 'hearts' }` on 3 Sep → `hearts`, `[{ kind: 'familyDay', name: 'Moving-in day', look: 'hearts' }]`; on 4 Sep → nothing.
  - precedence: on 25 Dec with a `confetti` family day and a birthday → look `confetti`, banners `[familyDay, birthday, christmas]`; a birthday on 25 Dec → `balloons`, `[birthday, christmas]`.
  - two family days on one date → both banners, the first one's look.
  - 29 Feb: celebrated 28 Feb 2027; not 28 Feb 2028; celebrated 29 Feb 2028.
  - `birthdayPeople` ignores other events and lists a person in two birthday events once.
  - `bannerWords` for each kind.

- [ ] **Step 2: Run** `... vitest run src/lib/celebrations.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the functions above.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(kiosk): work out what today celebrates`

### Task 3: The background layer and the banners

**Files:**
- Create: `client/src/components/app/CelebrationLayer.tsx`, `client/src/components/app/CelebrationBanners.tsx`
- Modify: `client/src/index.css` (keyframes and the reduced-motion rule)
- Test: `client/src/components/app/CelebrationLayer.test.ts`

**Interfaces:**
- Consumes: `Look`, `Banner`, `bannerWords` (Task 2); `MemberAvatar` (`decorative`).
- Produces: `<CelebrationLayer look={Look} />`; `<CelebrationBanners banners={Banner[]} photoOf={(id: string) => string | null} />` (renders nothing for an empty list).

- [ ] **Step 1: Write the failing tests** with `renderToStaticMarkup(React.createElement(CelebrationLayer, { look }))`, for every look:
  - `is hidden from screen readers and takes no touches` — markup has `aria-hidden="true"` and `pointer-events-none`.
  - `draws between 1 and 30 shapes` — count of `celebration-piece`.
  - `draws the same shapes every time` — two renders are equal (positions come from the index, not `Math.random`).
  - `rests every shape on the screen` — every inline `left` and `top` is a percentage between 0 and 100.

- [ ] **Step 2: Run** `... vitest run src/components/app/CelebrationLayer.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement**
  - Layer: `fixed inset-0 z-[5] overflow-hidden pointer-events-none`, `data-look`; each shape a `span.celebration-piece.celebration-<look>` with inline `left`, `top`, `animation-delay`, `animation-duration`. Shapes: 🎈 (in the family's colours is optional), ❄ snow, coloured confetti bits, 🦇/🎃, 💕.
  - CSS: keyframes moving by `transform` only (rise for balloons/hearts, fall for snow/confetti, drift across for bats); after the app-wide reduced-motion rule, `@media (prefers-reduced-motion: reduce) { .celebration-piece { animation: none !important; } }`.
  - Banners: a wrapping row of rounded cards; birthday shows the person's `MemberAvatar` (decorative) and the words from `bannerWords` through `t`; a family-day name truncates (`min-w-0 truncate`).
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `feat(kiosk): balloons, snow, confetti, bats and hearts behind the panels, and greeting banners`

### Task 4: The kiosk celebrates

**Files:**
- Modify: `client/src/pages/Kiosk.tsx`, `client/src/demo/mockApi.ts`, `client/src/i18n/locales/*/kiosk.json`

**Interfaces:**
- Consumes: Tasks 1–3.

- [ ] **Step 1: Wire it in** (Kiosk cannot be rendered in the node tests: build-only, ledger the ruling):
  - `KioskSettings.celebrations: boolean`, default `true`; loaded as `parsed.celebrations !== false`; a switch row in the display settings like the photo background one.
  - `loadAll` also reads `/api/auth/family-days` with `.catch(() => null)`; `familyDays` state keeps the last good list.
  - `celebration` memo keyed on `todayDate`, the birthdays of today's appointments (`birthdayPeople`), `familyDays` and the setting; off → `{ look: null, banners: [] }`.
  - `<CelebrationLayer>` right after the photo background block, only when there is a look and the screensaver is not showing; `<CelebrationBanners>` just above the `NextUpBanner`.
  - Demo `mockApi.ts`: `GET /api/auth/family-days` → `{ days: [] }`.
  - `kiosk.json` in 9 languages: `celebration.birthday` ("Happy birthday, {{name}}!"), `celebration.christmas` ("Merry Christmas!"), `celebration.newYear` ("Happy New Year!"), `celebration.halloween` ("Happy Halloween!"), `displaySettings.celebrations` ("Celebrations"), `displaySettings.celebrationsHint` ("Balloons, snow and greetings on birthdays, holidays and your family days").
- [ ] **Step 2: Run** the whole client suite and the build. Expected: all PASS, i18n OK for 9 languages.
- [ ] **Step 3: Commit** `feat(kiosk): celebrate birthdays, Christmas, New Year, Halloween and family days`

### Task 5: Family days in Settings

**Files:**
- Create: `client/src/lib/familyDays.ts`, `client/src/components/app/FamilyDaysCard.tsx`
- Modify: `client/src/pages/Settings.tsx`, `client/src/i18n/locales/*/settings.json`
- Test: `client/src/lib/familyDays.test.ts`

**Interfaces:**
- Consumes: Task 1's routes; `FamilyDay` from `lib/celebrations.ts`.
- Produces: `daysInMonth(month: number): number` (February 29); `clampDay(day: number, month: number): number`.

- [ ] **Step 1: Write the failing tests**: `daysInMonth(1) = 31`, `(2) = 29`, `(4) = 30`; `clampDay(31, 4) = 30`, `clampDay(30, 2) = 29`, `clampDay(12, 4) = 12`.
- [ ] **Step 2: Run** `... vitest run src/lib/familyDays.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers, then the card: parents only and not in the demo build (`{isParent && !import.meta.env.VITE_DEMO && <FamilyDaysCard />}`, next to the time-zone card). It lists each day (name truncated, the date as "3 September" via `Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'long' })`, the look, a remove button labelled with the name), and an add row (name, max 60; month; day limited by `daysInMonth`, clamped on month change; look; Add disabled for a blank name). Every change PUTs the whole list and shows the saved list; a failure shows `familyDays.saveFailed`. `settings.json` in 9 languages: `familyDays.title` "Family days", `.description` "Your own yearly days, such as an anniversary. The kiosk celebrates them.", `.name`, `.day`, `.month`, `.look`, `.looks.hearts|balloons|confetti`, `.add`, `.remove` ("Remove {{name}}"), `.empty` "No family days yet.", `.saveFailed` "Could not save. Try again."
- [ ] **Step 4: Run** the whole client suite and the build. Expected: all PASS, i18n OK.
- [ ] **Step 5: Commit** `feat(settings): parents add the family's own days for the kiosk`
