# Calendar Name Match Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a calendar sync creates a new appointment, or a one-time migration looks at existing ones, automatically tick any family member whose first name appears in the appointment's title.

**Architecture:** A pure matching function (`matchFamilyMemberIds`) decides which family members a title names; `storeEvents` calls it only when inserting a brand-new synced appointment, unioning the result into the subscription's default `family_member_ids`. A one-time migration applies the same rule (word-start, case-insensitive) to every existing appointment via a single `UPDATE`.

**Tech Stack:** TypeScript (Node), PostgreSQL (`pg`), Vitest + Supertest for tests.

**Spec:** `docs/superpowers/specs/2026-12-08-calendar-name-match-design.md`

## Global Constraints

- Matching is case-insensitive and matches at word start only: the name may be followed by more letters ("Leos" matches "Leo") but must not be preceded by one ("Jordanhill" must not match "Dan").
- A title may name more than one family member; tag all that match.
- Matching uses `family_members.name` (first name), scoped to the appointment's own family (`user_id`).
- Tags are additive only: existing `family_member_ids` are never removed, by either the forward path or the migration.
- Editing an existing appointment never re-evaluates its tags — `storeEvents`'s `UPDATE` branch must stay exactly as it is today (it does not write `family_member_ids`).

## Review Focus

- A lowercase or mixed-case title ("dan - dentist") must still match "Dan" — case sensitivity is easy to get backwards in a hand-written regex.
- A name embedded mid-word ("Jordanhill" for "Dan") must not match — the one real false positive found in this family's data; the most likely rule-writing mistake (plain substring match) would reintroduce it.
- A title naming several family members ("Dan, Ann, Leo & Tom @ Dentist") must tag all of them, not just the first match found.
- Resyncing an appointment whose event did not change, or whose title changed, must leave its `family_member_ids` exactly as it was — a tempting "while I'm in here, also update the tags on every sync" change would silently undo manual corrections.
- The migration must add matches to an appointment that already has some ids set (union, not replace) and must not duplicate an id already present.

---

## Task 1: Name matching function

**Files:**
- Create: `server/src/lib/calendarNameMatch.ts`
- Test: `server/test/calendarNameMatch.test.ts`

**Interfaces:**
- Produces: `matchFamilyMemberIds(title: string, members: { id: string; name: string }[]): string[]` — used by Task 2.

- [ ] **Step 1: Write the failing tests**

```typescript
import { describe, expect, it } from 'vitest';
import { matchFamilyMemberIds } from '../src/lib/calendarNameMatch';

const members = [
    { id: 'dan-id', name: 'Dan' },
    { id: 'morag-id', name: 'Morag' },
    { id: 'tom-id', name: 'Tom' },
    { id: 'leo-id', name: 'Leo' },
    { id: 'ann-id', name: 'Ann' },
];

describe('matchFamilyMemberIds', () => {
    it('matches a name at the start of the title', () => {
        expect(matchFamilyMemberIds('Dan - Dentist', members)).toEqual(['dan-id']);
    });

    it('is case-insensitive', () => {
        expect(matchFamilyMemberIds('dan - DENTIST', members)).toEqual(['dan-id']);
    });

    it('matches a name followed by more letters (possessive form)', () => {
        expect(matchFamilyMemberIds('Leos Birthday', members)).toEqual(['leo-id']);
    });

    it('does not match a name embedded mid-word', () => {
        expect(matchFamilyMemberIds('Jordanhill Swifts - Colts', members)).toEqual([]);
    });

    it('matches every family member named in the title', () => {
        expect(matchFamilyMemberIds('Dan, Ann, Leo & Tom @ Dentist', members).sort())
            .toEqual(['leo-id', 'ann-id', 'dan-id', 'tom-id'].sort());
    });

    it('returns nothing when no name appears', () => {
        expect(matchFamilyMemberIds('Lochford Academy: Parent Council', members)).toEqual([]);
    });

    it('ignores a family member with a blank name', () => {
        expect(matchFamilyMemberIds('Dan - Dentist', [...members, { id: 'blank-id', name: '  ' }]))
            .toEqual(['dan-id']);
    });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: FAIL — `calendarNameMatch` module not found.

- [ ] **Step 3: Implement `matchFamilyMemberIds` in `server/src/lib/calendarNameMatch.ts`**

Regex-escape each member's (trimmed) name, build a case-insensitive pattern requiring a word-start boundary immediately before it and, after it, only an optional possessive tail ("'s", "s") and then no further letter (`(^|[^\p{L}])` before the escaped name, `(?:['’]?s)?(?![\p{L}])` after it, `u` and `i` flags — as implemented after the word-end fix), skip blank names, and return the ids whose pattern tests true against `title`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
cd /root/openfamily-src
git add server/src/lib/calendarNameMatch.ts server/test/calendarNameMatch.test.ts
git commit -m "feat(calendar): match family member names in appointment titles"
```

---

## Task 2: Auto-tag new synced appointments

**Files:**
- Modify: `server/src/lib/calendarSources.ts:111-182` (the `storeEvents` function, specifically the `else` / insert branch)
- Test: `server/test/calendarNameMatch.test.ts` (same file as Task 1, new `describe` block)

**Interfaces:**
- Consumes: `matchFamilyMemberIds(title, members)` from Task 1.
- No change to `storeEvents`'s own exported signature — the family members list is fetched inside the function, using the `client` and `userId` it already receives.

- [ ] **Step 1: Write the failing test**

Add to `server/test/calendarNameMatch.test.ts`, following the request/response conventions already used by `server/test/taskAssignment.test.ts` (`app`, `query`, `registerWithPassword`, `resetState`, `startSuite`, `stopSuite` from `./helpers`):

```typescript
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { app, query, registerWithPassword, resetState, startSuite, stopSuite } from './helpers';

describe('auto-tagging a newly synced appointment', () => {
    beforeAll(startSuite);
    afterAll(stopSuite);

    let owner: { token: string; user: { id: string } };
    let dan: string;
    let leo: string;

    beforeEach(async () => {
        await resetState();
        owner = await registerWithPassword('owner@example.org', 'correct-horse-1', 'Alex');
        const member = async (name: string) => (await query(
            "INSERT INTO family_members (user_id, name, color) VALUES ($1, $2, '#16A34A') RETURNING id",
            [owner.user.id, name],
        )).rows[0].id as string;
        dan = await member('Dan');
        leo = await member('Leo');
    });

    const ics = (summary: string, uid: string) =>
        `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:${uid}\r\nSUMMARY:${summary}\r\n` +
        `DTSTART:20270101T090000Z\r\nDTEND:20270101T100000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;

    const importIcs = (text: string) => request(app)
        .post('/api/calendar/import')
        .set('Authorization', `Bearer ${owner.token}`)
        .set('Content-Type', 'text/calendar')
        .send(text);

    it('tags the family member named in a new appointment', async () => {
        const res = await importIcs(ics('Dan - Dentist', 'u1'));
        expect(res.status).toBe(200);
        const row = await query("SELECT family_member_ids FROM appointments WHERE title = 'Dan - Dentist'");
        expect(row.rows[0].family_member_ids).toEqual([dan]);
    });

    it('does not tag a name embedded mid-word', async () => {
        await importIcs(ics('Jordanhill Swifts', 'u2'));
        const row = await query("SELECT family_member_ids FROM appointments WHERE title = 'Jordanhill Swifts'");
        expect(row.rows[0].family_member_ids).toEqual([]);
    });

    it('unions a matched name into the import\'s own member_ids, not replacing it', async () => {
        const res = await request(app)
            .post(`/api/calendar/import?member_ids=${leo}`)
            .set('Authorization', `Bearer ${owner.token}`)
            .set('Content-Type', 'text/calendar')
            .send(ics('Dan - Dentist', 'u3'));
        expect(res.status).toBe(200);
        const row = await query("SELECT family_member_ids FROM appointments WHERE title = 'Dan - Dentist'");
        expect((row.rows[0].family_member_ids as string[]).sort()).toEqual([leo, dan].sort());
    });

    it('leaves a manual correction in place when storeEvents later updates that same appointment', async () => {
        await importIcs(ics('Dan - Dentist', 'u4'));
        // Simulate the family unticking Dan by hand.
        await query("UPDATE appointments SET family_member_ids = '[]'::jsonb WHERE title = 'Dan - Dentist'");
        // Same UID, changed time: storeEvents finds the existing row by (user_id,
        // subscription_id, external_uid) and takes its UPDATE branch, not INSERT —
        // even though the title still contains "Dan".
        const changed = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:u4\r\nSUMMARY:Dan - Dentist\r\n` +
            `DTSTART:20270101T110000Z\r\nDTEND:20270101T120000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
        await importIcs(changed);
        const row = await query("SELECT family_member_ids FROM appointments WHERE title = 'Dan - Dentist'");
        expect(row.rows[0].family_member_ids).toEqual([]);
    });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: FAIL on the new `describe` block — imported appointment's `family_member_ids` is `[]`, not `[dan]`.

- [ ] **Step 3: Implement in `server/src/lib/calendarSources.ts`**

At the top of `storeEvents` (after destructuring `options`), fetch the family's members once:

```typescript
const members = (await client.query<{ id: string; name: string }>(
    'SELECT id, name FROM family_members WHERE user_id = $1',
    [userId],
)).rows;
```

In the insert branch (the `else` that currently does `JSON.stringify(memberIds)`), compute the row's actual member ids as the union of `memberIds` and `matchFamilyMemberIds(event.title, members)` (dedupe via `Set`), and use that in place of the bare `memberIds` in the `INSERT`'s parameter list. Import `matchFamilyMemberIds` from `./calendarNameMatch`. The `UPDATE` branch above it is not touched.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: PASS (11 tests total)

- [ ] **Step 5: Commit**

```bash
cd /root/openfamily-src
git add server/src/lib/calendarSources.ts server/test/calendarNameMatch.test.ts
git commit -m "feat(calendar): auto-tag family members on new synced appointments"
```

---

## Task 3: Backfill migration

**Files:**
- Modify: `server/src/migrations/registry.ts` (append after `core/0018-notify-task-assigned`)
- Test: `server/test/calendarNameMatch.test.ts` (same file, new `describe` block)

**Interfaces:**
- Consumes: `coreMigrations` export from `../src/migrations/registry` (array of `{ id, statements }`).
- No new exports — this task only adds one entry to the array.

- [ ] **Step 1: Write the failing test**

Add to `server/test/calendarNameMatch.test.ts`:

```typescript
import { coreMigrations } from '../src/migrations/registry';

describe('core/0019-calendar-name-match-backfill', () => {
    beforeAll(startSuite);
    afterAll(stopSuite);

    it('adds matching family members to existing appointments, additively', async () => {
        await resetState();
        const owner = await registerWithPassword('owner2@example.org', 'correct-horse-1', 'Alex');
        const member = async (name: string) => (await query(
            "INSERT INTO family_members (user_id, name, color) VALUES ($1, $2, '#16A34A') RETURNING id",
            [owner.user.id, name],
        )).rows[0].id as string;
        const dan = await member('Dan');
        const tom = await member('Tom');
        const appointment = async (title: string, existing: string[]) => (await query(
            `INSERT INTO appointments (user_id, title, start_time, family_member_ids)
             VALUES ($1, $2, now(), $3::jsonb) RETURNING id`,
            [owner.user.id, title, JSON.stringify(existing)],
        )).rows[0].id as string;

        const untouched = await appointment('Tom - Football', []);
        const alreadyTagged = await appointment('Fitness training', [tom]); // no name in title, manually set
        const noMatch = await appointment('Jordanhill Swifts', []);
        const multi = await appointment('Dan, Tom @ Dentist', [tom]); // Tom already set, Dan should be added

        const migration = coreMigrations.find((m) => m.id === 'core/0019-calendar-name-match-backfill');
        expect(migration).toBeDefined();
        for (const statement of migration!.statements) {
            await query(statement);
        }

        const idsOf = async (id: string) => (await query('SELECT family_member_ids FROM appointments WHERE id = $1', [id])).rows[0].family_member_ids;
        expect(await idsOf(untouched)).toEqual([tom]);
        expect(await idsOf(alreadyTagged)).toEqual([tom]);
        expect(await idsOf(noMatch)).toEqual([]);
        expect((await idsOf(multi)).sort()).toEqual([dan, tom].sort());
    });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: FAIL — `migration` is `undefined` (`toBeDefined()` fails).

- [ ] **Step 3: Implement the migration in `server/src/migrations/registry.ts`**

Append one entry to `coreMigrations`, id `core/0019-calendar-name-match-backfill`, with a one-line comment explaining the rule and that it does not escape regex metacharacters in names (a one-time fix for this family's current, plain-word names; the forward-looking `calendarNameMatch.ts` does escape, since it runs for any future name). One `UPDATE appointments` statement: for each appointment, the new `family_member_ids` is the existing array unioned (via `jsonb_agg(DISTINCT ...)` over a sub-select union, or equivalent) with the ids of every `family_members` row sharing the appointment's `user_id` whose (trimmed, non-blank) `name` matches the title at word start (`~*` with a leading `(^|[^[:alpha:]])`, mirroring the constraint above), falling back to `'[]'::jsonb` when the result is otherwise null.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd server && npx vitest run test/calendarNameMatch.test.ts`
Expected: PASS (12 tests total)

- [ ] **Step 5: Run the full server test suite**

Run: `cd server && npm test`
Expected: PASS — in particular, no existing migration's checksum test or startup path breaks.

- [ ] **Step 6: Commit**

```bash
cd /root/openfamily-src
git add server/src/migrations/registry.ts server/test/calendarNameMatch.test.ts
git commit -m "feat(calendar): backfill family member tags on existing appointments"
```

---

## Task 4: Build and deploy

**Files:** none (operational task — no source changes)

**Interfaces:** none

- [ ] **Step 1: Build the image**

Run (from `/root/openfamily-src`): `docker build -f docker/all-in-one/Dockerfile -t openfamily:dan-weather-commute .`
Expected: build succeeds.

- [ ] **Step 2: Recreate the running container**

Stop and remove the current `openfamily` container, then run it again with the same flags as the live deployment (loopback + LAN port bindings, named volume, `REGISTRATION_ENABLED=false`, same image tag) so the new image starts against the existing data volume and the migration runs automatically on boot.

- [ ] **Step 3: Verify the container is healthy and the migration ran**

Run: `docker ps --filter name=openfamily --format "{{.Status}}"` — expect `healthy`.
Run: `docker logs openfamily --since 1m | grep migrations_complete` — expect its `applied` list to include `core/0019-calendar-name-match-backfill`.

- [ ] **Step 4: Verify against real data**

Run: `docker exec openfamily psql -U openfamily -d openfamily -t -c "SELECT count(*) FROM appointments WHERE family_member_ids != '[]'::jsonb;"`
Expected: `113` (today's 4 already-tagged + the 109 found in brainstorming).
Spot-check: `docker exec openfamily psql -U openfamily -d openfamily -t -c "SELECT title, family_member_ids FROM appointments WHERE title = 'Tom - Football';"` — expect Tom's id, not `[]`.

---

## Self-review notes

- **Spec coverage:** forward-tagging (Task 2), backfill (Task 3), additive/non-destructive guarantee (tested in both Task 2's "unrelated resync" test and Task 3's "already tagged" / "multi" cases), word-start + case-insensitive + multi-name matching (Task 1), rollout (Task 4). All spec goals have an owning task.
- **Type consistency:** `matchFamilyMemberIds(title: string, members: { id: string; name: string }[]): string[]` is the one signature introduced; Task 2 and Task 3's test both consume it (Task 3 only indirectly, via the migration's own SQL, which restates the same rule rather than calling it — flagged explicitly in Task 3 Step 3 so the implementer doesn't reach for an import that doesn't exist there).
- **Review Focus:** all five lines above are each pinned to a specific test (case-insensitivity: Task 1 Step 1 test 2; mid-word false positive: Task 1 test 4 and Task 2 test 2; multi-name: Task 1 test 5; resync leaves tags untouched: Task 2 test 4; migration unions rather than replaces: Task 3's `alreadyTagged`/`multi` assertions).
