import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The app shows this page when the family server does not answer. Anything it
// linked to would be fetched from that same (down) server, so it must stand alone.
const page = readFileSync(resolve(__dirname, '../../public/server-unreachable.html'), 'utf8');

describe('server-unreachable.html', () => {
    it('loads nothing from elsewhere', () => {
        expect(page).not.toMatch(/\ssrc\s*=/i);
        expect(page).not.toMatch(/\shref\s*=/i);
    });
    it('speaks all nine languages', () => {
        for (const lang of ['ca', 'de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh']) {
            expect(page).toMatch(new RegExp(`\\b${lang}\\s*:\\s*\\{`));
        }
    });
    it('retries every 30 seconds through the app', () => {
        expect(page).toContain('ServerShell');
        expect(page).toContain('30000');
    });
});
