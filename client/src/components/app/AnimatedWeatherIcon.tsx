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

const KEYFRAMES = `
@keyframes ofwi-spin { to { transform: rotate(360deg); } }
@keyframes ofwi-breathe {
    0%, 100% { transform: scale(1); }
    50%      { transform: scale(1.06); }
}
@keyframes ofwi-drift {
    0%, 100% { transform: translateX(-1.1px); }
    50%      { transform: translateX(1.1px); }
}
@keyframes ofwi-fall {
    0%   { transform: translateY(-2.5px); opacity: 0; }
    20%  { opacity: 1; }
    80%  { opacity: 1; }
    100% { transform: translateY(5.5px); opacity: 0; }
}
@keyframes ofwi-flake {
    0%   { transform: translate(0, -2.5px); opacity: 0; }
    25%  { opacity: 1; }
    75%  { opacity: 1; }
    100% { transform: translate(1.2px, 5.5px); opacity: 0; }
}
@keyframes ofwi-flash {
    0%, 55%, 100% { opacity: 0.25; }
    60%, 70%      { opacity: 1; }
    65%           { opacity: 0.4; }
}
@keyframes ofwi-haze {
    0%, 100% { transform: translateX(-2px); }
    50%      { transform: translateX(2px); }
}
.ofwi * { transform-box: fill-box; transform-origin: center; }
.ofwi-spin    { animation: ofwi-spin 28s linear infinite; }
.ofwi-breathe { animation: ofwi-breathe 5s ease-in-out infinite; }
.ofwi-drift   { animation: ofwi-drift 7s ease-in-out infinite; }
.ofwi-fall    { animation: ofwi-fall 1.6s linear infinite; }
.ofwi-flake   { animation: ofwi-flake 3.2s linear infinite; }
.ofwi-flash   { animation: ofwi-flash 4s ease-in-out infinite; }
.ofwi-haze    { animation: ofwi-haze 9s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
    .ofwi * { animation: none !important; }
}
`;

/** Injected once, not per icon: eight copies of the same keyframes is waste. */
let keyframesInjected = false;
const useKeyframes = (): void => {
    React.useEffect(() => {
        if (keyframesInjected || typeof document === 'undefined') return;
        const style = document.createElement('style');
        style.dataset.ofwi = 'weather-icon-keyframes';
        style.textContent = KEYFRAMES;
        document.head.appendChild(style);
        keyframesInjected = true;
    }, []);
};

const SUN = '#fbbf24';
const MOON = '#e2e8f0';
const RAIN = '#38bdf8';
const SNOW = '#e0f2fe';
const BOLT = '#fcd34d';

/** The cloud every cloudy icon is built on. Takes the card's own colour. */
const CloudBody: React.FC<{ y?: number; opacity?: number }> = ({ y = 0, opacity = 1 }) => (
    <g className="ofwi-drift" opacity={opacity} transform={`translate(0 ${y})`}>
        <path
            d="M7 18h10a3.6 3.6 0 0 0 .3-7.2A5.4 5.4 0 0 0 7.2 10.8A3.6 3.6 0 0 0 7 18Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
        />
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
    useKeyframes();
    const condition = conditionFromCode(code, isDay);
    // The viewBox is trimmed to what is actually drawn (sun rays reach y≈2.6, the
    // longest raindrop y≈26), so the shape fills its box instead of sitting in empty
    // space: at the same box size it reads noticeably bigger.
    return (
        <svg
            className={`ofwi ${className ?? ''}`}
            viewBox="1.5 1 21 25"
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
