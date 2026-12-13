import { describe, expect, it } from 'vitest';
import { restoredStartPath, screenToRemember } from './startScreen';

describe('screenToRemember', () => {
    it('remembers the kiosk, and anything else as not the kiosk', () => {
        expect(screenToRemember('/kiosk')).toBe('kiosk');
        expect(screenToRemember('/')).toBe('other');
        expect(screenToRemember('/settings')).toBe('other');
    });
});

describe('restoredStartPath', () => {
    it('reopens the kiosk when the app starts on the start page and last showed the kiosk', () => {
        expect(restoredStartPath({ native: true, path: '/', remembered: 'kiosk' })).toBe('/kiosk');
    });
    it('stays put when the app last showed something else, or nothing yet', () => {
        expect(restoredStartPath({ native: true, path: '/', remembered: 'other' })).toBeNull();
        expect(restoredStartPath({ native: true, path: '/', remembered: null })).toBeNull();
    });
    it('respects a start on another page', () => {
        expect(restoredStartPath({ native: true, path: '/settings', remembered: 'kiosk' })).toBeNull();
    });
    it('leaves browsers as they are', () => {
        expect(restoredStartPath({ native: false, path: '/', remembered: 'kiosk' })).toBeNull();
    });
});
