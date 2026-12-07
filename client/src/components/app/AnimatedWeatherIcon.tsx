import React from 'react';

// Animated weather icons for the kiosk, drawn as inline SVG.
//
// Why not a library: the kiosk is read from across a room, so the icon is large
// and only eight shapes are ever needed. Hand-drawn SVG keeps it to no new
// dependency, no network request, and no icon font to load before the wall
// display has anything to show.
//
// The movement is slow on purpose. This screen is on all day in a kitchen:
// anything quick reads as something demanding attention. Sun and moon turn or
// breathe, clouds drift, drops and flakes fall, lightning flashes. Someone who
// has asked their system for less motion gets the same icon, still.
//
// Colour: clouds take currentColor, so they follow the card's own colour (and
// the white used over a photo background). Sun, drops, flakes and the bolt keep
// their own colours, because at a glance colour is what tells them apart.
//
// The keyframes and the .ofwi-* classes live in src/index.css, beside the app's
// own prefers-reduced-motion rule, which already stops every animation for
// anyone who has asked their system for less motion.

const SUN = '#fbbf24';
const MOON = '#e2e8f0';
const RAIN = '#38bdf8';
const SNOW = '#e0f2fe';
const BOLT = '#fcd34d';

/** The cloud every cloudy icon is built on. Takes the card's own colour. */
// Where the cloud sits is set on the outer group and how it moves on the inner
// one. Both on one element and the drift animation's transform silently replaces
// the offset, which is how the cloud in the part-cloudy icons lost its nudge.
const CloudBody: React.FC<{ y?: number; opacity?: number }> = ({ y = 0, opacity = 1 }) => (
    <g transform={`translate(0 ${y})`} opacity={opacity}>
        <g className="ofwi-drift">
            <path
                d="M7 18h10a3.6 3.6 0 0 0 .3-7.2A5.4 5.4 0 0 0 7.2 10.8A3.6 3.6 0 0 0 7 18Z"
                fill="currentColor"
                fillOpacity="0.18"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
            />
        </g>
    </g>
);

const SunDisc: React.FC<{ cx?: number; cy?: number; r?: number }> = ({ cx = 12, cy = 12, r = 4 }) => (
    <circle className="ofwi-breathe" cx={cx} cy={cy} r={r} fill={SUN} />
);

const SunRays: React.FC = () => (
    <g className="ofwi-spin" stroke={SUN} strokeWidth="1.6" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            const inner = 6.6;
            const outer = 9.4;
            return (
                <line
                    key={i}
                    x1={12 + Math.cos(a) * inner}
                    y1={12 + Math.sin(a) * inner}
                    x2={12 + Math.cos(a) * outer}
                    y2={12 + Math.sin(a) * outer}
                />
            );
        })}
    </g>
);

/** Drops or flakes under a cloud, each starting a little after the last. */
const Precip: React.FC<{ kind: 'rain' | 'drizzle' | 'snow' }> = ({ kind }) => {
    const xs = kind === 'drizzle' ? [9.5, 14.5] : [8.5, 12, 15.5];
    return (
        <g>
            {xs.map((x, i) => (
                <g key={x} className={kind === 'snow' ? 'ofwi-flake' : 'ofwi-fall'} style={{ animationDelay: `${i * 0.45}s` }}>
                    {kind === 'snow' ? (
                        <circle cx={x} cy={19.5} r="1.1" fill={SNOW} />
                    ) : (
                        <line
                            x1={x}
                            y1={19}
                            x2={x - 0.5}
                            y2={kind === 'drizzle' ? 20.6 : 21.4}
                            stroke={RAIN}
                            strokeWidth="1.6"
                            strokeLinecap="round"
                        />
                    )}
                </g>
            ))}
        </g>
    );
};

type Condition = 'clear-day' | 'clear-night' | 'partly-day' | 'partly-night' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm' | 'cloud';

// One box for every condition does not work: the rainy icons need room beneath
// the cloud for the drops to fall through, and in that same box a bare cloud
// then sits in the top half with nothing under it, drawn small. So each
// condition is measured on its own, and the box is built from those bounds.
/**
 * What each condition actually draws, as [x, y, size] of a square that tightly
 * bounds it — including how far a drop travels while it is still visible. These
 * are the drawing's own bounds, not what the icon shows.
 */
const BOUNDS: Record<Condition, [number, number, number]> = {
    'clear-day':    [2.2, 2.2, 19.6],  // the rays reach furthest
    'clear-night':  [2.4, 5.6, 16.2],  // crescent plus its star
    'partly-day':   [1.2, -0.4, 20.6], // the sun rides above the cloud
    'partly-night': [2.2, 1.6, 18],
    fog:            [3.6, 6.4, 17],    // cloud plus the two drifting bands
    drizzle:        [3.4, 6.6, 17.6],
    rain:           [3.0, 6.6, 18.4],
    snow:           [3.0, 6.6, 18.4],
    storm:          [3.4, 6.6, 17.6],
    cloud:          [4.6, 5.8, 14.8],
};

/**
 * How much of the icon's box the drawing fills. Fitted exactly to its bounds it
 * crowds the card and reads as too heavy next to the temperature, so the box is
 * opened out around it to leave a margin. Lower this to draw smaller, raise it
 * to draw bigger: every condition moves together and stays centred.
 *
 * 0.54 rather than a rounder number because the card grew by a quarter at the
 * same time as the drawing was asked to come down a tenth: 0.75 × 0.9 ÷ 1.25.
 * Scale the card again and this wants recomputing, or the drawing grows with it.
 */
const FILL = 0.54;

const viewBoxFor = (condition: Condition): string => {
    const [x, y, size] = BOUNDS[condition];
    const box = size / FILL;
    const margin = (box - size) / 2;
    return `${(x - margin).toFixed(2)} ${(y - margin).toFixed(2)} ${box.toFixed(2)} ${box.toFixed(2)}`;
};

/** WMO weather code → which icon to draw. Mirrors the kiosk's static mapping. */
export const conditionFromCode = (code: number, isDay: boolean): Condition => {
    if (code === 0) return isDay ? 'clear-day' : 'clear-night';
    if (code === 1 || code === 2) return isDay ? 'partly-day' : 'partly-night';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'cloud';
};

const Shapes: React.FC<{ condition: Condition }> = ({ condition }) => {
    switch (condition) {
        case 'clear-day':
            return <><SunRays /><SunDisc /></>;
        case 'clear-night':
            return (
                <>
                    <path
                        className="ofwi-breathe"
                        d="M16.5 14.8A6.2 6.2 0 0 1 9.2 7.5a6.4 6.4 0 1 0 7.3 7.3Z"
                        fill={MOON}
                    />
                    <circle className="ofwi-flash" cx="17.6" cy="7.2" r="1" fill={MOON} />
                </>
            );
        case 'partly-day':
            return (
                <>
                    <g transform="translate(2.5 -2) scale(0.72)"><SunRays /><SunDisc /></g>
                    <CloudBody y={1.5} />
                </>
            );
        case 'partly-night':
            return (
                <>
                    <path
                        className="ofwi-breathe"
                        d="M17.4 10.6A4.6 4.6 0 0 1 12 5.2a4.8 4.8 0 1 0 5.4 5.4Z"
                        fill={MOON}
                        transform="translate(1 -1)"
                    />
                    <CloudBody y={1.5} />
                </>
            );
        case 'fog':
            return (
                <>
                    <CloudBody opacity={0.85} />
                    <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.75">
                        <line className="ofwi-haze" x1="6" y1="20.5" x2="18" y2="20.5" />
                        <line className="ofwi-haze" style={{ animationDelay: '-4.5s' }} x1="8" y1="22.6" x2="16" y2="22.6" />
                    </g>
                </>
            );
        case 'drizzle':
            return <><CloudBody /><Precip kind="drizzle" /></>;
        case 'rain':
            return <><CloudBody /><Precip kind="rain" /></>;
        case 'snow':
            return <><CloudBody /><Precip kind="snow" /></>;
        case 'storm':
            return (
                <>
                    <CloudBody />
                    <path className="ofwi-flash" d="M13 18.4l-3.1 4.4h2.4l-.8 3.4 3.3-4.6h-2.4l.6-3.2Z" fill={BOLT} />
                </>
            );
        default:
            return <CloudBody />;
    }
};

interface Props {
    code: number;
    isDay: boolean;
    className?: string;
    /** Spoken label, e.g. "Light rain". Omitted, the icon is decorative. */
    title?: string;
}

/**
 * The kiosk's main weather icon. Sized by className, like the lucide icons it
 * replaces, so the card keeps control of how big it is.
 */
export const AnimatedWeatherIcon: React.FC<Props> = ({ code, isDay, className, title }) => {
    const condition = conditionFromCode(code, isDay);
    return (
        <svg
            className={`ofwi ${className ?? ''}`}
            viewBox={viewBoxFor(condition)}
            fill="none"
            role={title ? 'img' : undefined}
            aria-hidden={title ? undefined : true}
            aria-label={title}
        >
            {title && <title>{title}</title>}
            <Shapes condition={condition} />
        </svg>
    );
};

export default AnimatedWeatherIcon;
