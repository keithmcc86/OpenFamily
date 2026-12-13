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
        expect(page).toContain('30000');
    });
    // Capacitor shows this page at http://localhost/…, where its own bridge
    // (window.Capacitor) is not injected and '/' is the tablet itself.
    it("uses the app's own handle, never Capacitor's bridge", () => {
        expect(page).toContain('window.OpenFamilyShell');
        expect(page).not.toContain('window.Capacitor');
        expect(page).toContain('.serverUrl()');
        expect(page).toContain('.retry()');
        expect(page).toContain('.forget()');
    });
    it('never navigates to its own origin', () => {
        expect(page).not.toMatch(/location\.(replace|assign)\(\s*['"]\//);
        expect(page).not.toMatch(/location\.href\s*=\s*['"]\//);
        expect(page).not.toMatch(/fetch\(\s*['"]\//);
    });
    it('has the same handle name the app registers', () => {
        const config = readFileSync(resolve(__dirname, '../../android/app/src/main/java/fr/nexaflow/openfamily/RuntimeConfig.java'), 'utf8');
        const activity = readFileSync(resolve(__dirname, '../../android/app/src/main/java/fr/nexaflow/openfamily/MainActivity.java'), 'utf8');
        expect(config).toContain('JS_INTERFACE = "OpenFamilyShell"');
        expect(activity).toContain('addJavascriptInterface');
    });
});
