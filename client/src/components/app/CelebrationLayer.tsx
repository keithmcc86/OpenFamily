import React from 'react';
import { cn } from '../../lib/utils';
import type { Look } from '../../lib/celebrations';

/**
 * The look of a day worth celebrating, drawn behind the kiosk's panels: slow
 * shapes moved by CSS animations of `transform` only (index.css), so nothing
 * runs per frame in JavaScript. It takes no touches and says nothing to screen
 * readers. Each shape rests at its own `left`/`top`; with "reduce motion" the
 * animations are off and the shapes stand still there.
 *
 * Positions, sizes and timings come from the shape's index, not Math.random,
 * so a re-render never makes the shapes jump.
 */

interface LookStyle {
    count: number;
    /** What each shape shows; cycled through. Empty: a plain coloured bit (confetti). */
    glyphs: string[];
    /** Colours, cycled (text colour for glyphs, background for bits). */
    colors: string[];
    /** Seconds for one crossing of the screen, before the per-shape variation. */
    seconds: number;
    /** rem, before the per-shape variation. */
    size: number;
}

// Mid blues: readable on the light background and on the dark one (contrast 2:1 or more).
export const SNOW_COLORS = ['#60a5fa', '#3b82f6', '#2563eb'];

const LOOKS: Record<Look, LookStyle> = {
    balloons: { count: 16, glyphs: ['🎈'], colors: [], seconds: 26, size: 2.25 },
    hearts: { count: 16, glyphs: ['💕', '❤️', '💖'], colors: [], seconds: 28, size: 1.75 },
    snow: { count: 30, glyphs: ['❄'], colors: SNOW_COLORS, seconds: 22, size: 1.1 },
    confetti: { count: 28, glyphs: [], colors: ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7'], seconds: 18, size: 0.6 },
    bats: { count: 10, glyphs: ['🦇', '🦇', '🎃'], colors: [], seconds: 34, size: 2 },
};

// Spread over the screen without clumping: steps that share no factor with the range.
const spread = (index: number, step: number, offset: number, range: number) => ((index * step + offset) % range);

export const CelebrationLayer: React.FC<{ look: Look }> = ({ look }) => {
    const style = LOOKS[look];
    return (
        <div
            aria-hidden="true"
            data-look={look}
            className="celebration-layer pointer-events-none fixed inset-0 z-[5] overflow-hidden"
        >
            {Array.from({ length: style.count }, (_, index) => {
                const seconds = style.seconds + spread(index, 7, 3, 11);
                const glyph = style.glyphs.length > 0 ? style.glyphs[index % style.glyphs.length] : null;
                const color = style.colors.length > 0 ? style.colors[index % style.colors.length] : undefined;
                const size = style.size * (1 + spread(index, 5, 1, 4) * 0.2);
                return (
                    <span
                        key={index}
                        className={cn('celebration-piece', `celebration-${look}`)}
                        style={{
                            left: `${2 + spread(index, 61, 7, 96)}%`,
                            top: `${3 + spread(index, 37, 11, 92)}%`,
                            fontSize: glyph ? `${size}rem` : undefined,
                            width: glyph ? undefined : `${size}rem`,
                            height: glyph ? undefined : `${size * 0.45}rem`,
                            color: glyph ? color : undefined,
                            backgroundColor: glyph ? undefined : color,
                            animationDuration: `${seconds}s`,
                            // Negative: every shape is already on its way when the page opens.
                            animationDelay: `-${spread(index, 13, 5, seconds)}s`,
                        }}
                    >
                        {glyph}
                    </span>
                );
            })}
        </div>
    );
};
