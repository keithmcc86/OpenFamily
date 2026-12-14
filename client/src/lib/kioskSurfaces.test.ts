import { describe, expect, it } from 'vitest';
import { panelSurface, topButtonSurface } from './kioskSurfaces';

describe('kiosk surfaces', () => {
    it('frosts the panels over still photos', () => {
        expect(panelSurface(true, false)).toContain('backdrop-blur');
        expect(topButtonSurface(true, false)).toContain('backdrop-blur');
    });

    it('never blurs over moving shapes, which would redraw the blur every frame', () => {
        expect(panelSurface(true, true)).not.toContain('backdrop-blur');
        expect(topButtonSurface(true, true)).not.toContain('backdrop-blur');
        expect(panelSurface(false, true)).not.toContain('backdrop-blur');
    });

    it('keeps the plain card without photos', () => {
        expect(panelSurface(false, false)).toBe('border-border bg-card');
    });
});
