import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, registerWithPassword, resetState, startSuite, stopSuite } from './helpers';
import { checkAvatarDataUrl } from '../src/lib/avatarDataUrl';

const PHOTO = `data:image/jpeg;base64,${'A'.repeat(100)}`;

beforeAll(startSuite);
afterAll(stopSuite);

describe('family member photos', () => {
    let token: string;
    let userId: string;

    beforeEach(async () => {
        await resetState();
        const owner = await registerWithPassword('owner@example.org', 'correct-horse-1', 'Alex');
        token = owner.token;
        userId = owner.user.id;
    });

    const create = (body: Record<string, unknown>) =>
        request(app).post('/api/family').set('Authorization', `Bearer ${token}`).send(body);
    const update = (id: string, body: Record<string, unknown>) =>
        request(app).put(`/api/family/${id}`).set('Authorization', `Bearer ${token}`).send(body);
    const photoOf = async (id: string) => {
        const res = await request(app).get('/api/family').set('Authorization', `Bearer ${token}`);
        return res.body.data.find((m: { id: string }) => m.id === id).avatar_url;
    };

    it('returns no photo for a new member', async () => {
        const res = await create({ name: 'Ann' });
        expect(res.status).toBe(200);
        expect(await photoOf(res.body.data.id)).toBeNull();
    });

    it('saves a photo given when the member is created', async () => {
        const res = await create({ name: 'Ann', avatar_url: PHOTO });
        expect(await photoOf(res.body.data.id)).toBe(PHOTO);
    });

    it('saves, then removes, a photo on update', async () => {
        const id = (await create({ name: 'Ann' })).body.data.id;
        expect((await update(id, { avatar_url: PHOTO })).status).toBe(200);
        expect(await photoOf(id)).toBe(PHOTO);
        expect((await update(id, { avatar_url: null })).status).toBe(200);
        expect(await photoOf(id)).toBeNull();
    });

    it('refuses something that is not an image data URL', async () => {
        const id = (await create({ name: 'Ann' })).body.data.id;
        expect((await update(id, { avatar_url: 'https://example.org/a.jpg' })).status).toBe(400);
        expect(await photoOf(id)).toBeNull();
    });

    it('refuses a photo too large for a request, keeping the old one', async () => {
        const id = (await create({ name: 'Ann' })).body.data.id;
        const tooBig = `data:image/png;base64,${'A'.repeat(1_500_000)}`;
        // The API's 1 MB body limit refuses it before the route sees it.
        expect((await update(id, { avatar_url: tooBig })).status).toBe(413);
        expect(await photoOf(id)).toBeNull();
    });

    it('checks a photo value on its own: format and size', () => {
        expect(checkAvatarDataUrl(null)).toBe('ok');
        expect(checkAvatarDataUrl(PHOTO)).toBe('ok');
        expect(checkAvatarDataUrl('https://example.org/a.jpg')).toBe('format');
        expect(checkAvatarDataUrl(42)).toBe('format');
        expect(checkAvatarDataUrl(`data:image/png;base64,${'A'.repeat(1_500_000)}`)).toBe('size');
    });

    it("shows an account's own photo on its posts, ahead of its family card's photo", async () => {
        const own = `data:image/png;base64,${'B'.repeat(100)}`;
        expect((await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${token}`).send({ avatar_url: own })).status).toBe(200);
        const memberId = (await create({ name: 'Alex', avatar_url: PHOTO })).body.data.id;
        const linked = await request(app).put(`/api/family/${memberId}/link`).set('Authorization', `Bearer ${token}`).send({ user_id: userId });
        expect(linked.status).toBe(200);
        expect(linked.body.data.linked_user_id).toBe(userId);
        expect((await request(app).post('/api/posts').set('Authorization', `Bearer ${token}`).send({ content: 'Hello' })).status).toBeLessThan(300);

        const posts = await request(app).get('/api/posts').set('Authorization', `Bearer ${token}`);
        expect(posts.body.data[0].author_avatar).toBe(own);
    });

    it('leaves the photo alone when an update does not mention it', async () => {
        const id = (await create({ name: 'Ann', avatar_url: PHOTO })).body.data.id;
        expect((await update(id, { name: 'Annie' })).status).toBe(200);
        expect(await photoOf(id)).toBe(PHOTO);
    });
    it('refuses to create a member with something that is not an image, creating nobody', async () => {
        const res = await create({ name: 'Ann', avatar_url: 'https://example.org/a.jpg' });
        expect(res.status).toBe(400);
        const all = await request(app).get('/api/family').set('Authorization', `Bearer ${token}`);
        expect(all.body.data).toEqual([]);
    });

    it('refuses a photo that is not text at all', async () => {
        const id = (await create({ name: 'Ann', avatar_url: PHOTO })).body.data.id;
        const res = await update(id, { avatar_url: 42 });
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Invalid image format');
        expect(await photoOf(id)).toBe(PHOTO);
    });

    it('returns the photo when one member is read on its own', async () => {
        const id = (await create({ name: 'Ann', avatar_url: PHOTO })).body.data.id;
        const res = await request(app).get(`/api/family/${id}`).set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
        expect(res.body.data.avatar_url).toBe(PHOTO);
    });

    it("checks an account's own photo the same way as a member's", async () => {
        const res = await request(app).put('/api/auth/profile').set('Authorization', `Bearer ${token}`).send({ avatar_url: 42 });
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Invalid image format');
    });
});
