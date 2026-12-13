import { describe, expect, it } from 'vitest';
import { serviceWorkerAction } from './serviceWorkerPolicy';

describe('serviceWorkerAction', () => {
    it('registers in a browser on a build that has one', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: false, supported: true, dev: false })).toBe('register');
    });
    it('removes it inside the app, where the server pages must never be cached stale', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: true, supported: true, dev: false })).toBe('unregister');
        expect(serviceWorkerAction({ pwaBuild: false, native: true, supported: true, dev: false })).toBe('unregister');
    });
    it('does nothing on a build without one', () => {
        expect(serviceWorkerAction({ pwaBuild: false, native: false, supported: true, dev: false })).toBe('none');
    });
    it('does nothing where the browser has no service workers', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: false, supported: false, dev: false })).toBe('none');
        expect(serviceWorkerAction({ pwaBuild: true, native: true, supported: false, dev: false })).toBe('none');
    });
    it('does nothing on the development server, which has no /sw.js', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: false, supported: true, dev: true })).toBe('none');
    });
});
