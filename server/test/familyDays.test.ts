import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, query, registerWithPassword, resetState, startSuite, stopSuite } from './helpers';
import { issueAccessToken } from '../src/lib/authTokens';

// The family's own yearly days (an anniversary, a moving-in day), which the
// kiosk celebrates. Family-wide: kept on the owner's row, read by every
// member, written by parents only.

beforeAll(startSuite);
afterAll(stopSuite);

let parent: { token: string; user: { id: string } };

beforeEach(async () => {
    await resetState();
    parent = await registerWithPassword('parent@example.org');
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const read = (token = parent.token) => request(app).get('/api/auth/family-days').set(bearer(token));
const save = (days: unknown, token = parent.token) =>
    request(app).put('/api/auth/family-days').set(bearer(token)).send({ days });

const familyMember = async (role: 'parent' | 'enfant', email: string) => {
    const created = await query(
        `INSERT INTO users (email, name, role, family_owner_id) VALUES ($1, $2, $3, $4)
         RETURNING id, family_owner_id, token_version`,
        [email, 'Member', role, parent.user.id],
    );
    return { id: created.rows[0].id as string, token: issueAccessToken(created.rows[0]) };
};

const day = (overrides: Record<string, unknown> = {}) => ({ name: 'Moving-in day', month: 9, day: 3, look: 'confetti', ...overrides });

describe('family days', () => {
    it('starts with no family days', async () => {
        const response = await read();
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: { days: [] } });
    });

    it('keeps what a parent saves, trimmed and in date order', async () => {
        const response = await save([
            { name: '  Moving-in day ', month: 9, day: 3, look: 'confetti' },
            { name: 'First flat', month: 3, day: 14, look: 'hearts' },
        ]);
        const expected = [
            { name: 'First flat', month: 3, day: 14, look: 'hearts' },
            { name: 'Moving-in day', month: 9, day: 3, look: 'confetti' },
        ];
        expect(response.status).toBe(200);
        expect(response.body.data.days).toEqual(expected);
        expect((await read()).body.data.days).toEqual(expected);
    });

    it('is read by every member and written only by parents', async () => {
        await save([day()]);
        const child = await familyMember('enfant', 'child@example.org');
        expect((await read(child.token)).body.data.days).toEqual([day()]);
        expect((await save([], child.token)).status).toBe(403);
        expect((await read()).body.data.days).toEqual([day()]);

        const otherParent = await familyMember('parent', 'other@example.org');
        expect((await save([day({ name: 'Other day' })], otherParent.token)).status).toBe(200);
        expect((await read()).body.data.days).toEqual([day({ name: 'Other day' })]);
    });

    it('refuses a bad list', async () => {
        await save([day()]);
        const bad: unknown[] = [
            'x',
            Array.from({ length: 21 }, (_, i) => day({ name: `Day ${i}` })),
            [day({ name: '' })],
            [day({ name: '   ' })],
            [day({ name: 'a'.repeat(61) })],
            [day({ name: '🎉'.repeat(61) })],
            [day({ month: 0 })],
            [day({ month: 13 })],
            [day({ month: 1.5 })],
            [day({ month: 4, day: 31 })],
            [day({ month: 2, day: 30 })],
            [day({ look: 'fireworks' })],
        ];
        for (const days of bad) {
            const response = await save(days);
            expect(response.status, JSON.stringify(days).slice(0, 60)).toBe(400);
            expect(response.body).toEqual({ success: false, error: 'invalid_family_days' });
        }
        expect((await read()).body.data.days).toEqual([day()]);
    });

    it('accepts 29 February and 60 emoji', async () => {
        expect((await save([day({ month: 2, day: 29 })])).status).toBe(200);
        expect((await save([day({ name: '🎉'.repeat(60) })])).status).toBe(200);
    });

    it('reads a damaged stored value as no days, and keeps the good entries of a mixed one', async () => {
        await query('UPDATE users SET family_days = $1 WHERE id = $2', ['not json', parent.user.id]);
        expect((await read()).body.data.days).toEqual([]);
        await query('UPDATE users SET family_days = $1 WHERE id = $2', [JSON.stringify([day(), { name: 5 }]), parent.user.id]);
        expect((await read()).body.data.days).toEqual([day()]);
    });

    it('goes with the family into an export, and comes back from it', async () => {
        await save([day()]);
        const exported = await request(app).get('/api/data/export').set(bearer(parent.token));
        expect(exported.status).toBe(200);

        const other = await registerWithPassword('other@example.org');
        const imported = await request(app).post('/api/data/import').set(bearer(other.token)).send(exported.body.data);
        expect(imported.status).toBe(200);
        expect((await read(other.token)).body.data.days).toEqual([day()]);
    });

    it('cleans the family days of an imported file', async () => {
        const exported = (await request(app).get('/api/data/export').set(bearer(parent.token))).body.data;
        exported.family_settings.family_days = JSON.stringify([day(), { name: 5 }]);
        const other = await registerWithPassword('other@example.org');
        expect((await request(app).post('/api/data/import').set(bearer(other.token)).send(exported)).status).toBe(200);
        expect((await read(other.token)).body.data.days).toEqual([day()]);
    });
});
