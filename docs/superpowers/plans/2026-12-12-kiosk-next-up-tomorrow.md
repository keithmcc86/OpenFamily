# Kiosk "Next up" Banner and Tomorrow Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the kiosk, a banner that counts down to each event starting within the next hour, a Tomorrow card, and a finished look for today's past events.

**Architecture:** A pure helper (`kioskUpcoming.ts`) holds every date and time rule: which events fall on a day, which are all-day on that day, which are finished, which are in the banner and their countdown, and which week tomorrow's planning comes from. The kiosk widens its appointment fetch to the end of tomorrow, splits the result per day with the helper, renders a Tomorrow card and a `NextUpBanner` component. Client only.

**Tech Stack:** React 19, TypeScript, lucide-react 0.460, Tailwind 3.4, i18next, vitest (node environment).

**Spec:** docs/superpowers/specs/2026-12-12-kiosk-next-up-tomorrow-design.md

## Global Constraints

- Client-only; no server or database change. The APK bundles the client, so a new APK is built at the end (after the family approves the push).
- Read-only: nothing added changes Google Calendar or any data.
- Banner timing (the family's rule): an event is in the banner when `0 < start − now ≤ 60 min`; countdown is whole minutes rounded up ("in 1 min" … "in 60 min"), never "in 0 min"; it leaves at its start.
- All-day events, birthday rows (`kind: 'birthday'`) and events that began on an earlier day never enter the banner.
- Up to 3 banner items side by side; more show as one "+N more" item.
- Under a person filter the banner holds only `isTheirs(...)` events (from `lib/kioskPeople.ts`); untagged events are not theirs.
- Timestamps are the API's naive local strings (`YYYY-MM-DDTHH:mm:ss`): read dates from the text (`slice(0, 10)`), never through a time zone. Parse times with `new Date(str)` (local).
- The finished look must not use opacity (the person filter already uses `opacity-[0.35]`).
- Every new string in all nine locales `ca de en es fr ja pt ru zh` (`client/src/i18n/locales/<lang>/kiosk.json`); `npm run check:i18n` must pass. Ruling against the spec's "counts use i18next plurals": the strings use the invariant abbreviation already used on the kiosk ("min") and a "+N" form, so placeholders are named `minutes` and `number` (not `count`) and need no plural forms.
- Sizes follow the kiosk text-size setting: avatars with `scaled`, text in the kiosk's existing classes, icons via `EventIcon`.
- No real family names, places or event titles in code, tests or docs; tests use made-up ones.
- Commands run in Docker (no Node on the host). Tests: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run` (append a file path to run one file). Build: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine sh -c "npm run build"`.

## Review Focus

1. Widening the fetch to tomorrow leaks tomorrow's events into today's schedule or "who's where" — expect today's panels unchanged. Pinned in Task 1 (`eventsOnDate`) and checked in Task 2 Step 5.
2. Today is the last day of the week (Sunday with Monday-start weeks, Saturday with Sunday-start) — expect tomorrow's planning from next week's request. Pinned in Task 1 (`weekStartOf`).
3. Late evening: at 23:30 an event at 00:30 tomorrow — expect it in the banner, "in 60 min". Pinned in Task 1.
4. Window edges: exactly 60 min ahead is in; 60 min and 1 s is out; at the start it is out; 30 s before it says "in 1 min". Pinned in Task 1.
5. An all-day event stored as `…T00:00:00`–`…T23:59:00` must not spill into the next day; a two-day event shows as all-day on its second day. Pinned in Task 1.

---

### Task 1: Date and countdown rules

**Files:**
- Create: `client/src/lib/kioskUpcoming.ts`
- Test: `client/src/lib/kioskUpcoming.test.ts`

**Interfaces:**
- Consumes: `isTheirs(people, selectedId)` from `client/src/lib/kioskPeople.ts`.
- Produces:
  - `export interface UpcomingItem { start_time: string; end_time?: string | null; is_all_day?: boolean; kind?: 'birthday'; family_members_data?: ReadonlyArray<{ id: string }> }`
  - `export const NEXT_UP_WINDOW_MINUTES = 60` and `export const NEXT_UP_MAX = 3`
  - `export const eventsOnDate = <T extends UpcomingItem>(items: readonly T[], date: string): T[]` — items whose span `[start date, end date ?? start date]` contains `date` (`YYYY-MM-DD`), order kept.
  - `export const isAllDayOn = (item: UpcomingItem, date: string): boolean` — `is_all_day`, or `kind === 'birthday'`, or the start date is before `date`.
  - `export const isFinished = (item: UpcomingItem, now: Date): boolean` — false when all-day on `ymd(now)`; otherwise the end has passed, or, with no end, start + 60 min has passed.
  - `export const minutesUntil = (start: string, now: Date): number` — `Math.ceil((start − now) / 60000)`.
  - `export const nextUp = <T extends UpcomingItem>(items: readonly T[], now: Date, selectedId: string | null): { shown: T[]; more: number }` — timed items (not all-day on their own start date) with `0 < start − now ≤ 60 min` and `isTheirs`, sorted by start (stable), first `NEXT_UP_MAX` in `shown`, the count of the rest in `more`.
  - `export const weekStartOf = (date: Date, firstDay: number): Date` — local midnight of the week's first day (`firstDay` 0 = Sunday … 6, as `weekStartsOn()` returns).
  - `export const ymd = (d: Date): string` — local `YYYY-MM-DD` (move the kiosk's copy here and import it in `Kiosk.tsx`).

- [ ] **Step 1: Write the failing tests** in `client/src/lib/kioskUpcoming.test.ts`, using `const at = (s: string) => new Date(s)` and made-up items such as `{ start_time: '2026-03-05T11:00:00', end_time: '2026-03-05T11:30:00' }`:
  - `eventsOnDate`: an item on 03-05 is in 03-05 and not in 03-06; an all-day `2026-03-05T00:00:00`–`2026-03-05T23:59:00` is only in 03-05; a `2026-03-05T09:00:00`–`2026-03-06T17:00:00` item is in both days; an item with no `end_time` is only on its start date.
  - `isAllDayOn`: the two-day item is false on 03-05 and true on 03-06; `is_all_day: true` and `kind: 'birthday'` are true.
  - `isFinished`: at 11:31 the 11:00–11:30 item is finished, at 11:29 it is not; with no end, finished at 12:01 and not at 11:59; an all-day item on its day is not finished at 23:00; the two-day item is not finished at 03-06 10:00.
  - `minutesUntil('2026-03-05T11:00:00', at('2026-03-05T10:14:20'))` is 46; at `10:59:30` it is 1.
  - `nextUp` window: at `10:00:00` an 11:00 item is shown (`minutesUntil` 60); at `09:59:59` it is not; at `11:00:00` it is not; at `10:59:30` it is shown.
  - `nextUp` exclusions: an all-day item, a birthday row and the two-day item at 03-06 08:30 (start in the past) are never shown.
  - `nextUp` order and cap: five items starting within the hour, given out of order → `shown` is the first three by start time, `more` is 2; two items with the same start keep their input order.
  - `nextUp` across midnight: at `2026-03-05T23:30:00` a `2026-03-06T00:30:00` item is shown.
  - `nextUp` filter: with `selectedId 'p1'`, an item tagged `[{id:'p1'}]` is shown, one tagged `[{id:'p2'}]` and an untagged one are not; with `null` all three are shown.
  - `weekStartOf`: for Sunday 2026-03-08 with `firstDay 1` → Monday 2026-03-02; for Monday 2026-03-09 with `firstDay 1` → 2026-03-09; for Saturday 2026-03-07 with `firstDay 0` → Sunday 2026-03-01 (compare with `ymd`).

- [ ] **Step 2: Run them and watch them fail**

Run: the test command with `src/lib/kioskUpcoming.test.ts`
Expected: FAIL, cannot resolve `./kioskUpcoming`.

- [ ] **Step 3: Implement `client/src/lib/kioskUpcoming.ts`** to the Interfaces above. Pure: no React, no i18n.

- [ ] **Step 4: Run them and watch them pass**

Run: the test command with `src/lib/kioskUpcoming.test.ts`
Expected: PASS, all tests.

- [ ] **Step 5: Commit**

```bash
git add client/src/lib/kioskUpcoming.ts client/src/lib/kioskUpcoming.test.ts
git commit -m "feat(kiosk): rules for tomorrow, finished events and the next-up window"
```

### Task 2: Tomorrow card, finished look, "All day" in today's schedule

**Files:**
- Modify: `client/src/pages/Kiosk.tsx` (`loadAll` ~274–300, `todayPlanning` ~499, `todayAppointments` ~524, `whereabouts` ~532, schedule rows ~749–785, right column ~787)
- Modify: `client/src/i18n/locales/{ca,de,en,es,fr,ja,pt,ru,zh}/kiosk.json`

**Interfaces:**
- Consumes: Task 1's `eventsOnDate`, `isAllDayOn`, `isFinished`, `weekStartOf`, `ymd`.
- Produces (for Task 3): in `Kiosk.tsx`, `todayAppointments: Appointment[]` (today only, as now) and `tomorrowAppointments: Appointment[]` (tomorrow's appointments plus tomorrow's planning, sorted by `start_time`, all-day first).

- [ ] **Step 1: Fetch through tomorrow.** In `loadAll`, the appointments request ends at `${ymd(tomorrow)}T23:59:59`. Keep the raw list in `appointments`; derive `todayAppts = eventsOnDate(appointments, ymd(now))` and `tomorrowAppts = eventsOnDate(appointments, ymd(tomorrow))` with `useMemo` keyed on `appointments` and the date string (so they roll at midnight). Use `todayAppts` everywhere `appointments` is used today (`todayAppointments`, `whereabouts`).

- [ ] **Step 2: Tomorrow's planning.** If `weekStartOf(tomorrow, weekStartsOn())` differs from this week's start, request `/api/planning?week_start=<that date>` too (in the same `Promise.all`, `.catch(() => null)` so a failure only costs tomorrow's planning) and keep it as `planningNextWeek`; otherwise tomorrow reads from `planning`. `tomorrowPlanning` filters by `isoDay(tomorrow)` and `excluded_dates`, exactly like `todayPlanning`, and only when `isModuleEnabled('planning')`. Map with `planningAsAppointment(p, ymd(tomorrow))`.

- [ ] **Step 3: Strings.** Add to every `kiosk.json`: `"tomorrow"` and `"empty.tomorrow"`:

| lang | tomorrow | empty.tomorrow |
|---|---|---|
| en | Tomorrow | Nothing planned tomorrow |
| ca | Demà | No hi ha res planificat per demà |
| de | Morgen | Morgen nichts geplant |
| es | Mañana | Nada planificado mañana |
| fr | Demain | Rien de prévu demain |
| ja | 明日 | 明日の予定はありません |
| pt | Amanhã | Nada planejado para amanhã |
| ru | Завтра | На завтра ничего не запланировано |
| zh | 明天 | 明天暂无安排 |

- [ ] **Step 4: Render.**
  - The Tomorrow card is the first `section` in the right column, above Meals, with `panelClass`, a `font-serif text-h2` heading with the lucide `CalendarDays` icon, and rows like the schedule's but one size smaller: time (or `t('kiosk:allDay')` when `isAllDayOn(a, tomorrowDate)`), `EventIcon`, title, avatars (`size={28} scaled`). Rows are buttons that `openDetail(a)` and use `fadedUnlessTheirs`. Empty → `t('kiosk:empty.tomorrow')` in the Meals empty style.
  - Today's schedule time cell shows `t('kiosk:allDay')` when `isAllDayOn(a, todayDate)`.
  - A today row with `isFinished(a, now)` gets `text-muted-foreground` on its time and title and `font-normal` instead of `font-semibold` on the title; no opacity.

- [ ] **Step 5: Verify.** Run the whole client suite and the build.
Expected: all tests pass; build prints no i18n or type errors. Then read the diff once for `appointments` used directly where `todayAppts` is meant (Review Focus 1); there should be none outside `loadAll` and the two `useMemo`s.

- [ ] **Step 6: Commit**

```bash
git add client/src/pages/Kiosk.tsx client/src/i18n/locales
git commit -m "feat(kiosk): a Tomorrow card, finished events muted, all-day events say so"
```

### Task 3: The "Next up" banner

**Files:**
- Create: `client/src/components/app/NextUpBanner.tsx`
- Modify: `client/src/pages/Kiosk.tsx` (between the faces row ~711–736 and `<main>`)
- Modify: `client/src/i18n/locales/{ca,de,en,es,fr,ja,pt,ru,zh}/kiosk.json`

**Interfaces:**
- Consumes: Task 1's `nextUp`, `minutesUntil`; Task 2's `todayAppointments`, `tomorrowAppointments`.
- Produces: `export function NextUpBanner(props: { shown: readonly BannerEvent[]; more: number; now: Date; photoOf: (id: string) => string | null; onOpen: (event: BannerEvent) => void; className?: string })` where `BannerEvent` is `{ id: string; occurrence_id?: string; title: string; start_time: string; location?: string; family_members_data?: { id: string; name: string; color: string }[] }`. Returns `null` when `shown` is empty.

- [ ] **Step 1: Strings.** Add `"nextUp"`, `"inMinutes"` (placeholder `{{minutes}}`) and `"more"` (placeholder `{{number}}`) to every `kiosk.json`:

| lang | nextUp | inMinutes | more |
|---|---|---|---|
| en | Next up | in {{minutes}} min | +{{number}} more |
| ca | A continuació | d'aquí a {{minutes}} min | +{{number}} més |
| de | Als Nächstes | in {{minutes}} Min. | +{{number}} weitere |
| es | A continuación | en {{minutes}} min | +{{number}} más |
| fr | À suivre | dans {{minutes}} min | +{{number}} de plus |
| ja | 次の予定 | あと{{minutes}}分 | 他{{number}}件 |
| pt | A seguir | em {{minutes}} min | +{{number}} mais |
| ru | Далее | через {{minutes}} мин | ещё {{number}} |
| zh | 接下来 | {{minutes}} 分钟后 | 另有 {{number}} 项 |

- [ ] **Step 2: Write `NextUpBanner`.** A row (`flex flex-wrap gap-4`) of items, each a `button` that calls `onOpen`, with the warm highlight from the approved mockup (`bg-primary-soft` and `rounded-card`, matching the kiosk's palette), padding like a panel. Inside: on the first item only a small uppercase `t('kiosk:nextUp')` label; start time (`formatTime`), `EventIcon`, title (`truncate`), location if any (muted, with `MapPin`), avatars (`MemberAvatar size={32} scaled`, `photoOf(m.id)`), and on the right `t('kiosk:inMinutes', { minutes: minutesUntil(e.start_time, now) })` large and bold in `text-primary`. Items share the row (`flex-1 min-w-0`, with a minimum width so three fit on a landscape tablet and they wrap on a phone). When `more > 0`, a last non-button item shows `t('kiosk:more', { number: more })`. The container is a `section` with `aria-label={t('kiosk:nextUp')}`; no live region (a minute-by-minute countdown would be read aloud constantly).

- [ ] **Step 3: Place it.** In `Kiosk.tsx`, `const banner = useMemo(() => nextUp([...todayAppointments, ...tomorrowAppointments], now, selectedMemberId), [todayAppointments, tomorrowAppointments, now, selectedMemberId])`, and render `<NextUpBanner shown={banner.shown} more={banner.more} now={now} photoOf={photoOf} onOpen={openDetail} className="px-6 pt-5 lg:px-12" />` between the faces row and `<main>`.

- [ ] **Step 4: Verify.** Run the whole client suite and the build.
Expected: all tests pass; build clean. Then load the built page with headless Chromium against a stub (as in item 4's alignment probe) or reason from the markup that three items fit in one row at 1280 px wide; ledger what was checked.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/app/NextUpBanner.tsx client/src/pages/Kiosk.tsx client/src/i18n/locales
git commit -m "feat(kiosk): a Next up banner counting down the hour before each event"
```

### Task 4: Deploy to the family's server

(After the final whole-branch review and its fixes.)

- [ ] **Step 1: Back up** the live database exactly as for earlier items (`pg_dump -Fc` inside the container, `docker cp` to `/root/backups/openfamily-<timestamp>.dump`, remove the copy inside, `chmod 600`).
Expected: a non-empty dump file.

- [ ] **Step 2: Build and replace** the container with the same image tag, ports, volume and `REGISTRATION_ENABLED=false` as before.
Expected: container healthy; HTTP 200 on both addresses; the served bundle contains a new string (e.g. "Nothing planned tomorrow").

- [ ] **Step 3: Scan the unpushed commits** for personal details (the usual case-sensitive names list and the places/IDs list) and run `scripts/check-public-safe.mjs`.
Expected: no hits except the author line; check passes. Then ask the family before pushing and building the APK.
