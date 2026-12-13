import { describe, expect, it } from 'vitest';
import { forgetVia } from './serverShell';

describe('forgetVia', () => {
    it('uses the plugin when it works', async () => {
        const calls: string[] = [];
        await forgetVia({ forget: async () => { calls.push('plugin'); } }, { forget: () => calls.push('shell') });
        expect(calls).toEqual(['plugin']);
    });
    it("falls back to the app's own handle when the plugin fails", async () => {
        const calls: string[] = [];
        await forgetVia({ forget: async () => { throw new Error('not implemented'); } }, { forget: () => calls.push('shell') });
        expect(calls).toEqual(['shell']);
    });
    it('fails when neither is there, so the page can say so', async () => {
        await expect(forgetVia({ forget: async () => { throw new Error('not implemented'); } }, undefined)).rejects.toThrow();
    });
});
