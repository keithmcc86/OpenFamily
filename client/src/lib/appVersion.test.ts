import { describe, expect, it } from 'vitest';
import { IDLE_BEFORE_RELOAD_MS, VERSION_CHECK_MS, entryScriptFrom, isEditable, openFamilyVersionOf, servesScreens, shouldReload } from './appVersion';

describe('timings', () => {
    it('match the agreed rules', () => {
        expect(VERSION_CHECK_MS).toBe(5 * 60_000);
        expect(IDLE_BEFORE_RELOAD_MS).toBe(60_000);
    });
});

describe('entryScriptFrom', () => {
    it("reads the main bundle from Vite's page", () => {
        const html = '<head><script type="module" crossorigin src="/assets/index-AbC123.js"></script>'
            + '<link rel="stylesheet" crossorigin href="/assets/index-x.css"></head>';
        expect(entryScriptFrom(html)).toBe('/assets/index-AbC123.js');
    });
    it('does not care about attribute order', () => {
        expect(entryScriptFrom('<script src="/assets/index-AbC123.js" crossorigin type="module"></script>'))
            .toBe('/assets/index-AbC123.js');
    });
    it('ignores classic scripts', () => {
        expect(entryScriptFrom('<script src="/x.js"></script>')).toBeNull();
    });
    it('finds nothing on an empty or error page', () => {
        expect(entryScriptFrom('')).toBeNull();
        expect(entryScriptFrom('<html><body>502 Bad Gateway</body></html>')).toBeNull();
    });
});

describe('shouldReload', () => {
    const base = { running: '/assets/index-old.js', latest: '/assets/index-new.js', lastTouchAt: 0, editing: false };
    it('reloads for a new version after a minute untouched', () => {
        expect(shouldReload({ ...base, now: 60_000 })).toBe(true);
    });
    it('waits while the screen was touched in the last minute', () => {
        expect(shouldReload({ ...base, now: 59_999 })).toBe(false);
    });
    it('does nothing for the same version', () => {
        expect(shouldReload({ ...base, latest: base.running, now: 120_000 })).toBe(false);
    });
    it('never reloads while someone is typing in a field', () => {
        expect(shouldReload({ ...base, editing: true, now: 600_000 })).toBe(false);
    });
    it('does nothing when either version is unknown', () => {
        expect(shouldReload({ ...base, latest: null, now: 120_000 })).toBe(false);
        expect(shouldReload({ ...base, running: null, now: 120_000 })).toBe(false);
    });
});

describe('isEditable', () => {
    it('counts text fields, text areas, selects and editable regions', () => {
        expect(isEditable({ tagName: 'INPUT', type: 'text' })).toBe(true);
        expect(isEditable({ tagName: 'TEXTAREA' })).toBe(true);
        expect(isEditable({ tagName: 'SELECT' })).toBe(true);
        expect(isEditable({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    });
    it('does not count buttons, checkboxes or nothing', () => {
        expect(isEditable({ tagName: 'BUTTON' })).toBe(false);
        expect(isEditable({ tagName: 'INPUT', type: 'checkbox' })).toBe(false);
        expect(isEditable({ tagName: 'INPUT', type: 'button' })).toBe(false);
        expect(isEditable(null)).toBe(false);
    });
});

describe('servesScreens', () => {
    const answer = (status: number, body: string) => async () => new Response(body, { status });
    it('says yes for a page with the app bundle', async () => {
        expect(await servesScreens('http://s.example', answer(200, '<title>OpenFamily</title><script type="module" src="/assets/index-a.js"></script>'))).toBe('yes');
    });
    it('says no for an address that answers without the screens (the API-only port)', async () => {
        expect(await servesScreens('http://s.example', answer(404, '{"success":false,"error":"Not found"}'))).toBe('no');
        expect(await servesScreens('http://s.example', answer(200, '{"status":"ok"}'))).toBe('no');
    });
    it("can't tell when the answer can't be read (a web server that doesn't allow the app to look)", async () => {
        expect(await servesScreens('http://s.example', async () => { throw new TypeError('Failed to fetch'); })).toBe('unknown');
    });
    it('asks for the root of the address', async () => {
        let asked = '';
        await servesScreens('http://s.example/', async (url) => { asked = String(url); return new Response('', { status: 200 }); });
        expect(asked).toBe('http://s.example/');
    });
});

describe('openFamilyVersionOf', () => {
    const page = (title: string, src: string) => `<html><head><title>${title}</title><script type="module" crossorigin src="${src}"></script></head></html>`;

    it('reads the version of an OpenFamily page', () => {
        expect(openFamilyVersionOf(page('OpenFamily - Gestion familiale', '/assets/index-abc.js'))).toBe('/assets/index-abc.js');
    });
    it('ignores another app answering in its place, such as a Wi-Fi sign-in page', () => {
        expect(openFamilyVersionOf(page('Hotel Wi-Fi login', '/assets/index-xyz.js'))).toBeNull();
    });
    it('ignores a page with no module script', () => {
        expect(openFamilyVersionOf('<title>OpenFamily</title>')).toBeNull();
    });
});

describe('servesScreens and another app', () => {
    it('says no for a page that is not OpenFamily, even with a module script', async () => {
        const fetchImpl = (async () => new Response('<title>Router admin</title><script type="module" src="/a.js"></script>', { status: 200 })) as typeof fetch;
        expect(await servesScreens('http://s.example', fetchImpl)).toBe('no');
    });
});
