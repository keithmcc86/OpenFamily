import { describe, expect, it } from 'vitest';
import { chooseSavedServerUrl } from './serverConfig';

describe('chooseSavedServerUrl', () => {
    it('uses the app store when it has an address', () => {
        expect(chooseSavedServerUrl({ readable: true, value: 'http://a.example' }, 'http://b.example')).toBe('http://a.example');
    });
    it('keeps an address the app has forgotten forgotten, despite an old backup copy', () => {
        expect(chooseSavedServerUrl({ readable: true, value: null }, 'http://old.example')).toBe('');
    });
    it('falls back to the backup copy only when the app store cannot be read', () => {
        expect(chooseSavedServerUrl({ readable: false, value: null }, 'http://b.example')).toBe('http://b.example');
        expect(chooseSavedServerUrl({ readable: false, value: null }, null)).toBe('');
    });
    it('drops trailing slashes', () => {
        expect(chooseSavedServerUrl({ readable: true, value: 'http://a.example/' }, null)).toBe('http://a.example');
    });
});
