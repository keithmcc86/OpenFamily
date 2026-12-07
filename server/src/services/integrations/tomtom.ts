import { decryptCredentials } from '../../utils/crypto';
import { safeFetch, readCappedText } from '../../lib/safeFetch';

// Live commute times from the TomTom Routing API.
//
// Each route is a person and a destination ("Keith → Heriot Watt"). The kiosk shows
// how long the drive takes right now, and how much of that is traffic. Outbound calls
// go through safeFetch and the API key never reaches the browser.
//
// Waze has no public API for this (its traffic data is shared only through the Waze
// for Cities partner programme), which is why this uses TomTom.

const TT_HOST = 'https://api.tomtom.com';
const TT_TIMEOUT_MS = 12_000;
const TT_MAX_BYTES = 256 * 1024;

/** A sane ceiling: the kiosk card is not a route planner. */
export const MAX_COMMUTE_ROUTES = 6;

export interface CommuteRoute {
    /** Whose commute this is ("Keith"). */
    name: string;
    /** Postcode, or "lat,lon". */
    from: string;
    to: string;
    /** What to call the destination on screen ("Heriot Watt"). */
    toLabel?: string;
}

export interface CommuteTime {
    name: string;
    toLabel: string;
    minutes: number;
    /** Minutes of that total attributable to current traffic. */
    delayMinutes: number;
    km: number;
}

export interface CommuteFailure {
    name: string;
    toLabel: string;
    error: string;
}

interface LatLon { lat: number; lon: number }

// Postcodes resolve to the same point every time, so resolve each one once per
// process. Bounded so a bad config cannot grow it without limit.
const GEOCODE_CACHE = new Map<string, LatLon>();
const GEOCODE_CACHE_MAX = 200;

const COORD_RE = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

/** "Keith | EH52 6GN | EH14 4AP | Heriot Watt" lines → route objects. */
function routesFromText(text: string): Record<string, string>[] {
    return text
        .split(/[\r\n;]+/)
        .map((line) => line.split('|').map((part) => part.trim()))
        .filter((parts) => parts.length >= 3 && parts[0] && parts[1] && parts[2])
        .map(([name, from, to, toLabel]) => ({ name, from, to, toLabel: toLabel || to }));
}

/** "55.96,-3.47" → a point; anything else is treated as a place to geocode. */
function asCoords(value: string): LatLon | null {
    const m = COORD_RE.exec(value || '');
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
}

async function geocode(apiKey: string, place: string, countrySet: string): Promise<LatLon> {
    const direct = asCoords(place);
    if (direct) return direct;

    const key = `${countrySet}:${place.trim().toLowerCase()}`;
    const cached = GEOCODE_CACHE.get(key);
    if (cached) return cached;

    const params = new URLSearchParams({ key: apiKey, limit: '1' });
    if (countrySet) params.set('countrySet', countrySet);
    const url = `${TT_HOST}/search/2/geocode/${encodeURIComponent(place.trim())}.json?${params.toString()}`;

    const response = await safeFetch(url, {
        timeoutMs: TT_TIMEOUT_MS,
        maxBytes: TT_MAX_BYTES,
        headers: { Accept: 'application/json' },
    });
    if (response.status === 403) throw new Error('Cle API TomTom refusee');
    if (!response.ok) throw new Error(`TomTom geocodage HTTP ${response.status}`);

    const parsed = JSON.parse(await readCappedText(response, TT_MAX_BYTES)) as {
        results?: { position?: { lat?: number; lon?: number } }[];
    };
    const position = parsed.results?.[0]?.position;
    if (typeof position?.lat !== 'number' || typeof position?.lon !== 'number') {
        throw new Error(`Adresse introuvable : ${place}`);
    }

    const point = { lat: position.lat, lon: position.lon };
    if (GEOCODE_CACHE.size >= GEOCODE_CACHE_MAX) GEOCODE_CACHE.clear();
    GEOCODE_CACHE.set(key, point);
    return point;
}

interface RouteSummary {
    travelSeconds: number;
    noTrafficSeconds: number;
    metres: number;
}

async function routeSummary(apiKey: string, from: LatLon, to: LatLon): Promise<RouteSummary> {
    const params = new URLSearchParams({
        key: apiKey,
        traffic: 'true',
        computeTravelTimeFor: 'all',
        travelMode: 'car',
        routeType: 'fastest',
    });
    const path = `${from.lat},${from.lon}:${to.lat},${to.lon}`;
    const url = `${TT_HOST}/routing/1/calculateRoute/${path}/json?${params.toString()}`;

    const response = await safeFetch(url, {
        timeoutMs: TT_TIMEOUT_MS,
        maxBytes: TT_MAX_BYTES,
        headers: { Accept: 'application/json' },
    });
    if (response.status === 403) throw new Error('Cle API TomTom refusee');
    if (!response.ok) throw new Error(`TomTom itineraire HTTP ${response.status}`);

    const parsed = JSON.parse(await readCappedText(response, TT_MAX_BYTES)) as {
        routes?: { summary?: {
            travelTimeInSeconds?: number;
            noTrafficTravelTimeInSeconds?: number;
            lengthInMeters?: number;
        } }[];
    };
    const summary = parsed.routes?.[0]?.summary;
    if (typeof summary?.travelTimeInSeconds !== 'number') throw new Error('Aucun itineraire trouve');

    return {
        travelSeconds: summary.travelTimeInSeconds,
        noTrafficSeconds: summary.noTrafficTravelTimeInSeconds ?? summary.travelTimeInSeconds,
        metres: summary.lengthInMeters ?? 0,
    };
}

/**
 * Routes come either from stored config (an array) or from the connection form,
 * which can only send text. The text form is one route per line:
 *
 *   Keith | EH52 6GN | EH14 4AP | Heriot Watt
 *
 * (who, from, to, and what to call the destination — the last part optional).
 */
export function parseCommuteRoutes(raw: unknown): CommuteRoute[] {
    if (typeof raw === 'string') return parseCommuteRoutes(routesFromText(raw));
    if (!Array.isArray(raw)) return [];
    const routes: CommuteRoute[] = [];
    for (const entry of raw.slice(0, MAX_COMMUTE_ROUTES)) {
        if (!entry || typeof entry !== 'object') continue;
        const r = entry as Record<string, unknown>;
        const name = String(r.name ?? '').trim().slice(0, 60);
        const from = String(r.from ?? '').trim().slice(0, 120);
        const to = String(r.to ?? '').trim().slice(0, 120);
        if (!name || !from || !to) continue;
        const toLabel = String(r.toLabel ?? '').trim().slice(0, 60) || to;
        routes.push({ name, from, to, toLabel });
    }
    return routes;
}

/**
 * Current drive time for every configured route. One failing route does not hide the
 * others: it comes back in `failed` with its reason, so the card can still show the
 * rest instead of going blank.
 */
export async function fetchCommuteTimes(
    encryptedCredentials: string | null,
    config: Record<string, unknown>
): Promise<{ times: CommuteTime[]; failed: CommuteFailure[] }> {
    if (!encryptedCredentials) throw new Error('Aucune cle API TomTom enregistree');
    const { apiKey } = decryptCredentials(encryptedCredentials);
    if (!apiKey) throw new Error('Aucune cle API TomTom enregistree');

    const routes = parseCommuteRoutes(config.routes);
    if (routes.length === 0) throw new Error('Aucun trajet enregistre');
    const countrySet = String(config.country_set || '').trim().toUpperCase().slice(0, 16);

    const settled = await Promise.allSettled(routes.map(async (route) => {
        const [from, to] = await Promise.all([
            geocode(apiKey, route.from, countrySet),
            geocode(apiKey, route.to, countrySet),
        ]);
        const summary = await routeSummary(apiKey, from, to);
        const minutes = Math.round(summary.travelSeconds / 60);
        const noTraffic = Math.round(summary.noTrafficSeconds / 60);
        return {
            name: route.name,
            toLabel: route.toLabel || route.to,
            minutes,
            delayMinutes: Math.max(0, minutes - noTraffic),
            km: Math.round(summary.metres / 100) / 10,
        } satisfies CommuteTime;
    }));

    const times: CommuteTime[] = [];
    const failed: CommuteFailure[] = [];
    settled.forEach((outcome, i) => {
        if (outcome.status === 'fulfilled') {
            times.push(outcome.value);
        } else {
            failed.push({
                name: routes[i].name,
                toLabel: routes[i].toLabel || routes[i].to,
                error: outcome.reason instanceof Error ? outcome.reason.message : 'Trajet indisponible',
            });
        }
    });

    return { times, failed };
}

/** Test a key (and the routes, if any were given) before saving. */
export async function testTomTomConnection(
    apiKey: string,
    routesRaw: unknown
): Promise<{ success: boolean; message: string }> {
    if (!apiKey) return { success: false, message: 'Cle API requise' };

    const routes = parseCommuteRoutes(routesRaw);
    try {
        if (routes.length === 0) {
            // No routes yet: prove the key works with a geocode, which costs one call.
            await geocode(apiKey, 'EH1 1YZ', 'GB');
            return { success: true, message: 'Cle API TomTom valide. Ajoutez un trajet.' };
        }

        const route = routes[0];
        const [from, to] = await Promise.all([
            geocode(apiKey, route.from, 'GB'),
            geocode(apiKey, route.to, 'GB'),
        ]);
        const summary = await routeSummary(apiKey, from, to);
        const minutes = Math.round(summary.travelSeconds / 60);
        return { success: true, message: `${route.name} → ${route.toLabel || route.to} : ${minutes} min` };
    } catch (e) {
        return { success: false, message: e instanceof Error ? e.message : 'TomTom indisponible' };
    }
}
