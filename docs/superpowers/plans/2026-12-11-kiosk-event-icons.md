# Kiosk Event Icons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An icon before each event title on the kiosk, chosen from the title's words by a fixed keyword list.

**Architecture:** A pure matcher (`eventIconKey`) maps a title to a group key, or null; a small component (`EventIcon`) maps the key to a lucide icon, or renders an empty slot of the same size. The kiosk puts `EventIcon` in three places. Client only.

**Tech Stack:** React 19, TypeScript, lucide-react 0.460, Tailwind 3.4, vitest (node environment).

**Spec:** docs/superpowers/specs/2026-12-11-kiosk-event-icons-design.md

## Global Constraints

- Client-only; no server or database change. The APK bundles the client, so a new APK is built at the end.
- Icons from lucide-react 0.460 only; no emoji.
- Icons scale with the kiosk text-size setting: size them in `em` (`h-[1em] w-[1em]`), so they follow the text, which already scales with `--kiosk-text-scale`.
- Decorative: every icon and empty slot carries `aria-hidden="true"`.
- No real family event titles, names or places anywhere in code, tests or docs; tests use generic made-up titles.
- Commands run in Docker (no Node on the host): `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine node ../node_modules/vitest/vitest.mjs run` for client tests, `… sh -c "npm run build"` for the build.

## Review Focus

1. A keyword hidden inside a longer word ("Massage" ⊃ mass, "Restraining" ⊃ training, "Binoculars" ⊃ bin, "Vetting" ⊃ vet) — expect no icon. Pinned in Task 1.
2. A title that hits two groups ("Football training", "School holiday", "Dentist at the hospital") — expect the earlier group in the spec's table. Pinned in Task 1.
3. Two-word keywords written with a hyphen, an apostrophe or capitals ("Half-term", "Parents' Evening", "Parent's evening", "EYE TEST") — expect a match. Pinned in Task 1.
4. Empty, whitespace-only or emoji-only titles — expect null, no throw. Pinned in Task 1.
5. A row whose title matches nothing — expect an empty slot the same size as an icon so titles stay aligned. Pinned in Task 2.

---

### Task 1: The keyword matcher

**Files:**
- Create: `client/src/lib/eventIcons.ts`
- Test: `client/src/lib/eventIcons.test.ts`

**Interfaces:**
- Produces:
  - `export type EventIconKey = 'birthday' | 'christmas' | 'dentist' | 'doctor' | 'optician' | 'haircut' | 'vet' | 'music' | 'theatre' | 'cinema' | 'swimming' | 'karting' | 'ballSport' | 'training' | 'cycling' | 'scouts' | 'holiday' | 'school' | 'flight' | 'train' | 'shopping' | 'council' | 'bins' | 'power' | 'church' | 'celebration' | 'car' | 'meal' | 'work'` (29 keys, one per row of the spec's table, same order)
  - `export const EVENT_ICON_GROUPS: ReadonlyArray<{ key: EventIconKey; words: readonly string[] }>` in the spec's table order, with the spec's keywords. Builder's change: row 18's "parents evening" is written `parent evening` (the ending rule below covers parents / parent's / parents').
  - `export const eventIconKey = (title: string): EventIconKey | null`

Matching rule (the part the tests don't fully determine): for each keyword, each word gets an optional ending `(?:e?s)?(?:['’]s?)?`; words are joined by `[\s-]+`; the whole is wrapped as `(?:^|[^\p{L}\p{N}])` … `(?![\p{L}\p{N}])` with flags `iu`. Escape regex characters in keywords. Build the regexes once at module load. The first group (in array order) with any matching keyword wins.

- [ ] **Step 1: Write the failing tests** in `client/src/lib/eventIcons.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EVENT_ICON_GROUPS, eventIconKey } from './eventIcons';

describe('eventIconKey', () => {
    it.each([
        ['Fitness Training', 'training'],
        ['Birthday party', 'birthday'],
        ['Dentist check-up', 'dentist'],
        ['School trip', 'school'],
        ['Summer holiday', 'holiday'],
        ['Christmas fair', 'christmas'],
        ['Swimming lesson', 'swimming'],
        ['Bin day', 'bins'],
        ['Lunch with Sam', 'meal'],
        ['Team meeting', 'work'],
    ])('gives %s the %s icon', (title, key) => {
        expect(eventIconKey(title)).toBe(key);
    });

    it('ignores capitals and allows plurals and possessives', () => {
        expect(eventIconKey('CHRISTMAS CONCERT')).toBe('christmas');
        expect(eventIconKey('Birthdays this week')).toBe('birthday');
        expect(eventIconKey("Sam's swim")).toBe('swimming');
        expect(eventIconKey('Rehearsals')).toBe('music');
    });

    it('does not match a keyword hidden inside a longer word', () => {
        expect(eventIconKey('Massage')).toBeNull();
        expect(eventIconKey('Restraining order')).toBeNull();
        expect(eventIconKey('Binoculars')).toBeNull();
        expect(eventIconKey('Vetting forms')).toBeNull();
        expect(eventIconKey('Schooling options')).toBeNull();
    });

    it('lets the earlier group win when a title hits two', () => {
        expect(eventIconKey('Football training')).toBe('ballSport');
        expect(eventIconKey('School holiday')).toBe('holiday');
        expect(eventIconKey('Dentist at the hospital')).toBe('dentist');
    });

    it('matches two-word keywords across hyphens, apostrophes and capitals', () => {
        expect(eventIconKey('Half-term')).toBe('holiday');
        expect(eventIconKey('half term')).toBe('holiday');
        expect(eventIconKey("Parents' Evening")).toBe('school');
        expect(eventIconKey("Parent's evening")).toBe('school');
        expect(eventIconKey('EYE TEST')).toBe('optician');
    });

    it('gives no icon to titles with no keyword, or no words at all', () => {
        expect(eventIconKey('Call the plumber')).toBeNull();
        expect(eventIconKey('')).toBeNull();
        expect(eventIconKey('   ')).toBeNull();
        expect(eventIconKey('🎉')).toBeNull();
    });

    it('keeps one group per row of the design, in its order', () => {
        expect(EVENT_ICON_GROUPS).toHaveLength(29);
        expect(EVENT_ICON_GROUPS[0].key).toBe('birthday');
        expect(EVENT_ICON_GROUPS[28].key).toBe('work');
        expect(new Set(EVENT_ICON_GROUPS.map((g) => g.key)).size).toBe(29);
    });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: client test command with `src/lib/eventIcons.test.ts`
Expected: FAIL — cannot resolve `./eventIcons`.

- [ ] **Step 3: Implement `eventIcons.ts`** per the Interfaces block and matching rule.

- [ ] **Step 4: Run to verify it passes**

Run: the same command.
Expected: all eventIcons tests PASS.

- [ ] **Step 5: Commit**

```bash
git add client/src/lib/eventIcons.ts client/src/lib/eventIcons.test.ts
git commit -m "feat(kiosk): pick an icon for an event from its title"
```

### Task 2: The icon on the kiosk

**Files:**
- Create: `client/src/components/app/EventIcon.tsx`
- Test: `client/src/components/app/EventIcon.test.ts`
- Modify: `client/src/pages/Kiosk.tsx` (schedule row title ~line 767, who's-where row title ~line 859, detail title ~line 1226)

**Interfaces:**
- Consumes: `eventIconKey`, `EventIconKey`, `EVENT_ICON_GROUPS` from Task 1.
- Produces:
  - `export const EVENT_ICONS: Record<EventIconKey, LucideIcon>` — the spec's table's icons (Cake, TreePine, Smile, Stethoscope, Glasses, Scissors, PawPrint, Music, Drama, Film, Waves, Flag, Volleyball, Dumbbell, Bike, Tent, TreePalm, School, Plane, TrainFront, ShoppingBag, Landmark, Trash2, Zap, Church, Gift, Wrench, Utensils, Briefcase).
  - `export const EventIcon: React.FC<{ title: string; className?: string }>` — an icon with classes `h-[1em] w-[1em] shrink-0` (+ className) and `aria-hidden="true"`, or, with no match, a `<span>` with the same size classes and `aria-hidden="true"`.

- [ ] **Step 1: Write the failing tests** in `EventIcon.test.ts` (`.ts`, so use `React.createElement`; render with `renderToStaticMarkup` from `react-dom/server`):
  - `it('has an icon for every keyword group')`: every `EVENT_ICON_GROUPS[i].key` is a key of `EVENT_ICONS` with a defined value.
  - `it('draws the matching icon, hidden from screen readers')`: markup for `title: 'Fitness Training'` contains `<svg`, `lucide-dumbbell` and `aria-hidden="true"`.
  - `it('keeps an empty slot the same size when nothing matches')`: markup for `title: 'Call the plumber'` contains no `<svg`, starts with `<span`, and contains `h-[1em]`, `w-[1em]` and `aria-hidden="true"`.

- [ ] **Step 2: Run to verify it fails**

Run: client test command with `src/components/app/EventIcon.test.ts`
Expected: FAIL — cannot resolve `./EventIcon`.

- [ ] **Step 3: Implement `EventIcon.tsx`** per the Interfaces block; muted colour `text-muted-foreground` by default.

- [ ] **Step 4: Run to verify it passes.** Expected: PASS.

- [ ] **Step 5: Place it on the kiosk.** In each of the three places, put `<EventIcon title={…} />` immediately before the title text inside a flex row with a small gap, so the icon sits at the title's font size:
  - schedule row: wrap the `kiosk-apt-title` text as `flex items-center gap-2` with the title in a `truncate` span;
  - who's-where row: before the `row.title` span (the row is already `flex … gap-3`);
  - detail panel: inside `#kiosk-detail-title`, before `{d.title}`, as `flex items-center gap-3`.

- [ ] **Step 6: Build and run all client tests**

Run: `docker run --rm -v /root/openfamily-src:/app -w /app/client node:26-alpine sh -c "npm run build >/dev/null 2>&1 && node ../node_modules/vitest/vitest.mjs run"`
Expected: build succeeds (exit 0) and every client test passes.

- [ ] **Step 7: Commit**

```bash
git add client/src/components/app/EventIcon.tsx client/src/components/app/EventIcon.test.ts client/src/pages/Kiosk.tsx
git commit -m "feat(kiosk): an icon before each event's title"
```

### Task 3: Deploy and tablet app

**Files:** none (operations).

- [ ] **Step 1: Back up** the live database (`pg_dump -Fc` in the container, `docker cp` to `/root/backups/`, `chmod 600`).
- [ ] **Step 2: Build the image** under the tag the running container uses, from `docker/all-in-one/Dockerfile`; expect success.
- [ ] **Step 3: Recreate the container** with the current flags; expect `healthy` and HTTP 200 on 127.0.0.1:5000.
- [ ] **Step 4: Verify** the served bundle contains `lucide-dumbbell` and `h-[1em]`.
- [ ] **Step 5: Scan the unpushed commits** for personal details (family names, places, postcode, network address, image tag) and ask the family before pushing; then push with the node shim on PATH, run the Android workflow on the fork, download the APK and check it contains the new code and no personal details.
