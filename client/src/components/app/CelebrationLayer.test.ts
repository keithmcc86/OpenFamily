import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CelebrationLayer } from './CelebrationLayer';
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
