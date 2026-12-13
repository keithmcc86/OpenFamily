import { describe, expect, it } from 'vitest';
import { chooseSavedServerUrl, serverUrlProblem } from './serverConfig';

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

describe('serverUrlProblem', () => {
    it('accepts an http or https address with a host', () => {
        expect(serverUrlProblem('http://192.168.1.20:5000')).toBeNull();
        expect(serverUrlProblem('https://family.example.org')).toBeNull();
        expect(serverUrlProblem('http://my-server.local:5000/')).toBeNull();
        expect(serverUrlProblem('http://[fd00::1]:5000')).toBeNull();
    });
    it('names an underscore in the host, which the app cannot open', () => {
        expect(serverUrlProblem('http://family_server:5000')).toBe('underscore');
    });
    it('refuses anything else', () => {
        expect(serverUrlProblem('family.example.org')).toBe('invalid');
        expect(serverUrlProblem('ftp://family.example.org')).toBe('invalid');
        expect(serverUrlProblem('http://')).toBe('invalid');
        expect(serverUrlProblem('http://my server')).toBe('invalid');
        expect(serverUrlProblem('')).toBe('invalid');
    });
});

describe('chooseSavedServerUrl and an unusable saved address', () => {
    it('treats a saved address the app cannot open as none, so setup asks again', () => {
        expect(chooseSavedServerUrl({ readable: true, value: 'not an address' }, null)).toBe('');
        expect(chooseSavedServerUrl({ readable: true, value: 'http://family_server:5000' }, null)).toBe('');
        expect(chooseSavedServerUrl({ readable: false, value: null }, 'garbage')).toBe('');
    });
});

describe('serverUrlProblem and letters the app cannot read', () => {
    it('refuses a host typed with accented letters, which the app could not open', () => {
        expect(serverUrlProblem('http://café.example:5000')).toBe('invalid');
    });
    it('still accepts the same host written in its ASCII form', () => {
        expect(serverUrlProblem('http://xn--caf-dma.example:5000')).toBeNull();
    });
});
