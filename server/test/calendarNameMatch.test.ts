import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, query, registerWithPassword, resetState, startSuite, stopSuite } from './helpers';
import { matchFamilyMemberIds } from '../src/lib/calendarNameMatch';
import { coreMigrations } from '../src/migrations/registry';

const members = [
    { id: 'dan-id', name: 'Dan' },
    { id: 'morag-id', name: 'Morag' },
    { id: 'tom-id', name: 'Tom' },
    { id: 'leo-id', name: 'Leo' },
    { id: 'ann-id', name: 'Ann' },
];

beforeAll(startSuite);
afterAll(stopSuite);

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

    it('does not match a name that is the start of a longer, unrelated word', () => {
        expect(matchFamilyMemberIds('Annual Day Trip', members)).toEqual([]);
        expect(matchFamilyMemberIds('Anniversary Ferry Timetable', members)).toEqual([]);
    });

    it('still matches a possessive form with an apostrophe', () => {
        expect(matchFamilyMemberIds("Tom's Sports Day", members)).toEqual(['tom-id']);
    });
});

describe('auto-tagging a newly synced appointment', () => {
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
        const changed = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:u4\r\nSUMMARY:Dan and Leo - Dentist\r\n` +
            `DTSTART:20270101T110000Z\r\nDTEND:20270101T120000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
        await importIcs(changed);
        // Still one row (updated, not duplicated), renamed, and still untagged:
        // a name newly in the title does not override the hand correction either.
        const rows = await query("SELECT title, family_member_ids FROM appointments WHERE external_uid = 'u4'");
        expect(rows.rows).toHaveLength(1);
        expect(rows.rows[0].title).toBe('Dan and Leo - Dentist');
        expect(rows.rows[0].family_member_ids).toEqual([]);
    });
});

describe('core/0019-calendar-name-match-backfill', () => {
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
        const lowerCase = await appointment('dan - swimming', []); // ~* matches whatever the case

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
        expect(await idsOf(lowerCase)).toEqual([dan]);
    });
});
