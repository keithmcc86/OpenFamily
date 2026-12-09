# Kiosk Event Detail Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tapping an event on the kiosk's agenda or "who's where" list opens a read-only panel with its full detail, closing by itself after 30 seconds.

**Architecture:** A pure module (`client/src/lib/kioskEventDetail.ts`) turns an appointment into the fields the panel shows (empty fields dropped, all-day and multi-day worked out); it is unit-tested with vitest. `Kiosk.tsx` makes each row a button, holds the open event in state, and renders the panel in the same overlay style as its display-settings panel. No server change.

**Tech Stack:** React 18 + TypeScript, Tailwind, lucide-react, react-i18next; vitest (hoisted at repo root) for the pure module.

**Spec:** `docs/superpowers/specs/2026-12-09-kiosk-event-detail-design.md`

## Global Constraints

- Read-only: the panel has no edit, delete, move or reschedule control, for any event.
- The kiosk's existing task "done" button and shopping ticks stay unchanged.
- Every new string exists in `ca de en es fr pt ru zh` (the client build's i18n check fails otherwise); add `ja` too.
- Icons are lucide line icons, never emoji.
- Panel closes on ✕, tap outside, Escape, and after 30 s without a touch inside it.
- Text scales with the kiosk's text-size setting (use `text-body` / `text-h1` / `text-caption` classes inside the `.kiosk-text` root).
- The host has no Node: run every node/npm command in `docker run --rm -v /root/openfamily-src:/app -w <dir> node:26-alpine …`.

## Review Focus

- A synced all-day event (stored `00:00`–`23:59` same day) must read "All day", not "00:00 – 23:59".
- An overnight timed event (19:00 Sat → 05:00 Sun) must show both dates, not a backwards-looking "19:00 – 05:00".
- A description that is only whitespace, or a `null` `subscription_name`, must not render an empty line or "From null".
- A birthday row and a planning-entry row (no description, no source) must open the panel too, without errors.
- The panel must not stay open over the kitchen screen: the 30 s timer restarts on a touch inside the panel and the screensaver cannot start while it is open.

---

### Task 1: Pure event-detail module, with tests

**Files:**
- Create: `client/src/lib/kioskEventDetail.ts`
- Create: `client/src/lib/kioskEventDetail.test.ts`
- Create: `client/vitest.config.ts` (`test.include: ['src/**/*.test.ts']`, `environment: 'node'`)
- Modify: `client/package.json` — add script `"test": "vitest run"`

**Interfaces:**
- Produces:
```ts
export interface KioskMember { id: string; name: string; color: string }
export interface KioskEventSource {
    title: string; start_time: string; end_time?: string | null; is_all_day?: boolean;
    kind?: 'birthday'; location?: string | null; description?: string | null;
    notes?: string | null; subscription_name?: string | null; family_members_data?: KioskMember[];
}
export interface KioskEventDetail {
    title: string;
    allDay: boolean;
    startDate: string;          // 'yyyy-MM-dd' from start_time
    endDate: string | null;     // 'yyyy-MM-dd' only when it differs from startDate
    startTime: string | null;   // start_time as given; null when allDay
    endTime: string | null;     // end_time as given; null when allDay or absent
    location: string | null;    // trimmed; null when empty
    members: KioskMember[];     // [] when absent
    description: string | null; // trimmed; null when empty; inner line breaks kept
    notes: string | null;       // trimmed; null when empty
    sourceName: string | null;  // trimmed subscription_name; null when empty/absent
}
export const describeKioskEvent: (event: KioskEventSource) => KioskEventDetail;
```
`allDay` = `is_all_day === true || kind === 'birthday'`. Dates are the first 10 characters of the naive local timestamps (no time-zone conversion).

- [ ] **Step 1: Write the failing tests** in `kioskEventDetail.test.ts`:
  - `'reads a synced all-day event as all day, on one date'`: `{title:'Bin day', start_time:'2027-06-25T00:00:00', end_time:'2027-06-25T23:59:00', is_all_day:true}` → `allDay true, startDate '2027-06-25', endDate null, startTime null, endTime null`.
  - `'keeps both dates for an overnight timed event'`: start `'2026-04-11T19:00:00'`, end `'2026-04-12T05:00:00'` → `allDay false, endDate '2026-04-12', startTime/endTime` equal the inputs.
  - `'keeps start and end time on a same-day event'`: 15:30–16:00 same day → `endDate null`, both times set.
  - `'drops empty and whitespace-only fields'`: `location:'  ', description:' \n ', notes:'', subscription_name:null` → all four `null`, `members []`.
  - `'trims the description but keeps its line breaks'`: `'  Bring red book.\nArrive early.  '` → `'Bring red book.\nArrive early.'`.
  - `'treats a birthday as all day'`: `kind:'birthday'`, no `is_all_day` → `allDay true`.
  - `'names the source calendar of a synced event'`: `subscription_name:' Family '` → `sourceName 'Family'`.
  - `'handles an event with no end time'`: no `end_time` → `endTime null, endDate null`.
- [ ] **Step 2: Run, expect FAIL** (module not found):
  `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run`
- [ ] **Step 3: Implement `describeKioskEvent`** in `kioskEventDetail.ts`, plus the vitest config and script. The module imports nothing from `i18n/` (it must run in node).
- [ ] **Step 4: Run the same command, expect PASS** (8 tests).
- [ ] **Step 5: Commit** — `feat(kiosk): work out what an event's detail panel shows`.

### Task 2: The panel in the kiosk

**Files:**
- Modify: `client/src/pages/Kiosk.tsx` — `Appointment` interface (~line 1 area), state (~line 227), screensaver effect (~line 330), `whereabouts` memo (~line 477), agenda rows (~line 660), whereabouts rows (~line 745), new panel beside the settings overlay (~line 878).
- Modify: `client/src/i18n/locales/{ca,de,en,es,fr,ja,pt,ru,zh}/kiosk.json`

**Interfaces:**
- Consumes: `describeKioskEvent`, `KioskEventSource` from Task 1.

- [ ] **Step 1: Extend the kiosk `Appointment` type** with `description?: string | null; notes?: string | null; subscription_name?: string | null` (already in the API response).
- [ ] **Step 2: State and closing.** `const [detail, setDetail] = useState<Appointment | null>(null)` and `const [detailTouchedAt, setDetailTouchedAt] = useState(0)`. An effect, while `detail` is set: `setTimeout(() => setDetail(null), 30_000)` re-armed whenever `detailTouchedAt` changes, plus a `keydown` listener closing on `Escape`; both cleaned up. Opening sets `detail` and `detailTouchedAt = Date.now()`.
- [ ] **Step 3: Screensaver guard.** In the screensaver effect's early return add `|| detail !== null` and add `detail` to its dependency list.
- [ ] **Step 4: Rows become buttons.** In the agenda, wrap each row's content in `<button type="button" aria-haspopup="dialog" className="grid w-full grid-cols-[auto_1fr] items-baseline gap-4 py-4 text-left …" onClick={() => openDetail(a)}>` keeping today's layout. In `whereabouts`, give every row an `event: Appointment` (appointments: the appointment itself; planning: the same shape `todayAppointments` builds, plus `end_time: \`${date}T${p.end_time.slice(0, 8)}\``) and make each row's content a full-width button opening it.
- [ ] **Step 5: The panel.** When `detail` is set, render (after the settings overlay) the same structure as the settings overlay — `fixed inset-0 z-50` wrapper, `bg-black/40 backdrop-blur-sm` backdrop closing on click, card `max-w-lg` — with `role="dialog" aria-modal="true" aria-labelledby="kiosk-detail-title"` and `onPointerDown={() => setDetailTouchedAt(Date.now())}`. From `describeKioskEvent(detail)` show, each only when present:
  - header: `<h2 id="kiosk-detail-title" className="font-serif text-h1">` full title (no `truncate`), ✕ button `aria-label={t('kiosk:detail.close')}`;
  - `Clock` row: all day → `t('kiosk:allDay')` (plus ` – ` and the end date when `endDate`); else date + `formatTime(startTime)` [+ ` – ` + (end date when `endDate`) + `formatTime(endTime)`]. Dates via `new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', day: 'numeric', month: 'short' })` on `new Date(\`${date}T12:00:00\`)`;
  - `MapPin` row: location;
  - `Users` row: members as colour dot + name (same markup as the agenda);
  - description in `text-body whitespace-pre-line`;
  - notes: `StickyNote` icon + `t('kiosk:detail.notes')` label, then the text, `whitespace-pre-line`;
  - footer `text-caption text-muted-foreground`: `RefreshCw` icon + `t('kiosk:detail.source', { name: sourceName })`.
  Body text uses `text-body` so it scales with the text-size setting. No other buttons.
- [ ] **Step 6: Strings.** Add `"detail": { "close": …, "notes": …, "source": "From {{name}}" }` to each locale's `kiosk.json`:
  - en: Close / Notes / From {{name}}
  - fr: Fermer / Notes / Depuis {{name}}
  - es: Cerrar / Notas / Desde {{name}}
  - ca: Tanca / Notes / Des de {{name}}
  - de: Schließen / Notizen / Aus {{name}}
  - pt: Fechar / Notas / De {{name}}
  - ru: Закрыть / Заметки / Из {{name}}
  - zh: 关闭 / 备注 / 来自 {{name}}
  - ja: 閉じる / メモ / {{name}} から
- [ ] **Step 7: Build the client, expect success** (runs the i18n check, `tsc`, `vite build`):
  `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine npm run build`
  Then rerun Task 1's tests, expect PASS.
- [ ] **Step 8: Commit** — `feat(kiosk): open an event's full detail with a tap`.

### Task 3: Build and deploy

**Files:** none.

- [ ] **Step 1: Back up the database** to `/root/backups/openfamily-<timestamp>.dump` (`pg_dump -Fc` inside the container, `docker cp` out, `chmod 600`).
- [ ] **Step 2: Build the image** from the repo root: `docker build -f docker/all-in-one/Dockerfile -t openfamily:dan-weather-commute .` — expect success.
- [ ] **Step 3: Recreate the container** with exactly the current flags: `-p 127.0.0.1:5000:3000 -p 10.32.0.237:5000:3000 -v openfamily:/data -e REGISTRATION_ENABLED=false --restart unless-stopped`.
- [ ] **Step 4: Verify** — container reports `healthy`; the served bundle contains the new strings: `docker exec openfamily sh -c 'grep -rl "kiosk-detail-title" /app/client/dist/assets | head -1'` prints a file.
- [ ] **Step 5:** Ask the family to tap an event on the kitchen tablet (no browser is available on this host to check the panel by eye).

## Self-review notes

- Spec coverage: every Goals bullet maps to Task 1 (fields, all-day, multi-day, empty fields dropped) or Task 2 (rows, panel, closing, screensaver, text scale); non-goals hold (no server change, no write controls). Planning/birthday rows: Task 2 Step 4 and Review Focus.
- The panel's look cannot be tested here (no browser, no jsdom); the logic that decides what it shows is.
