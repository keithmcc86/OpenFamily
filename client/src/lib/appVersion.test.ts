import { describe, expect, it } from 'vitest';
import { IDLE_BEFORE_RELOAD_MS, VERSION_CHECK_MS, entryScriptFrom, shouldReload } from './appVersion';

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
    const base = { running: '/assets/index-old.js', latest: '/assets/index-new.js', lastTouchAt: 0 };
    it('reloads for a new version after a minute untouched', () => {
        expect(shouldReload({ ...base, now: 60_000 })).toBe(true);
    });
    it('waits while the screen was touched in the last minute', () => {
        expect(shouldReload({ ...base, now: 59_999 })).toBe(false);
    });
    it('does nothing for the same version', () => {
        expect(shouldReload({ ...base, latest: base.running, now: 120_000 })).toBe(false);
    });
    it('does nothing when either version is unknown', () => {
        expect(shouldReload({ ...base, latest: null, now: 120_000 })).toBe(false);
        expect(shouldReload({ ...base, running: null, now: 120_000 })).toBe(false);
    });
});
