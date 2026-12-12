import { describe, expect, it } from 'vitest';
import { serviceWorkerAction } from './serviceWorkerPolicy';

describe('serviceWorkerAction', () => {
    it('registers in a browser on a build that has one', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: false, supported: true })).toBe('register');
    });
    it('removes it inside the app, where the server pages must never be cached stale', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: true, supported: true })).toBe('unregister');
        expect(serviceWorkerAction({ pwaBuild: false, native: true, supported: true })).toBe('unregister');
    });
    it('does nothing on a build without one', () => {
        expect(serviceWorkerAction({ pwaBuild: false, native: false, supported: true })).toBe('none');
    });
    it('does nothing where the browser has no service workers', () => {
        expect(serviceWorkerAction({ pwaBuild: true, native: false, supported: false })).toBe('none');
        expect(serviceWorkerAction({ pwaBuild: true, native: true, supported: false })).toBe('none');
    });
});
