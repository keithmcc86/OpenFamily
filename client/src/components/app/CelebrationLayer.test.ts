import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CelebrationLayer, SNOW_COLORS } from './CelebrationLayer';
import type { Look } from '../../lib/celebrations';

const LOOKS: Look[] = ['balloons', 'snow', 'confetti', 'bats', 'hearts'];
const html = (look: Look) => renderToStaticMarkup(createElement(CelebrationLayer, { look }));
const pieces = (markup: string) => markup.match(/class="[^"]*celebration-piece[^"]*"/g) ?? [];

describe('CelebrationLayer', () => {
    it.each(LOOKS)('is hidden from screen readers and takes no touches (%s)', (look) => {
        const markup = html(look);
        expect(markup).toContain('aria-hidden="true"');
        expect(markup).toContain('pointer-events-none');
    });

    it.each(LOOKS)('draws between 1 and 30 shapes (%s)', (look) => {
        const count = pieces(html(look)).length;
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(30);
    });

    it.each(LOOKS)('draws the same shapes every time (%s)', (look) => {
        expect(html(look)).toBe(html(look));
    });

    it.each(LOOKS)('rests every shape on the screen (%s)', (look) => {
        const markup = html(look);
        const lefts = [...markup.matchAll(/left:\s*([\d.]+)%/g)].map((m) => Number(m[1]));
        const tops = [...markup.matchAll(/top:\s*([\d.]+)%/g)].map((m) => Number(m[1]));
        const count = pieces(markup).length;
        expect(lefts).toHaveLength(count);
        expect(tops).toHaveLength(count);
        for (const value of [...lefts, ...tops]) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(100);
        }
    });
});

// Contrast ratio of two colours (WCAG relative luminance).
const luminance = (rgb: [number, number, number]) => {
    const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hexRgb = (hex: string): [number, number, number] =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const contrast = (a: [number, number, number], b: [number, number, number]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

describe('the snow', () => {
    // The kiosk's background in the light and the dark theme (design/tokens.css).
    const LIGHT: [number, number, number] = [247, 242, 233];
    const DARK: [number, number, number] = [15, 15, 16];

    // The kiosk's pale blue in December (.kiosk-december in index.css).
    const DECEMBER: [number, number, number] = [228, 239, 251];

    it.each(SNOW_COLORS)('can be seen on the light, the dark and the December background (%s)', (color) => {
        expect(contrast(hexRgb(color), LIGHT)).toBeGreaterThanOrEqual(2);
        expect(contrast(hexRgb(color), DARK)).toBeGreaterThanOrEqual(2);
        expect(contrast(hexRgb(color), DECEMBER)).toBeGreaterThanOrEqual(2);
    });
});
