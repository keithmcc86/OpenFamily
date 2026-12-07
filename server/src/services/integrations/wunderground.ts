import { decryptCredentials } from '../../utils/crypto';
import { safeFetch, readCappedText } from '../../lib/safeFetch';

// Weather Underground personal weather station (PWS) observations.
//
// Outbound calls go through safeFetch, like every other integration: redirects are
// re-validated on each hop and the request is bounded by a hard timeout. The API key
// never reaches the browser — the kiosk reads this through our own endpoint.
//
// The PWS "current" endpoint answers observations only: there is no forecast and no
// condition code in it. The kiosk therefore keeps Open-Meteo for the forecast and the
// icon, and takes the live readings from here (the family's own garden sensor).

const WU_HOST = 'https://api.weather.com';
const WU_TIMEOUT_MS = 10_000;
const WU_MAX_BYTES = 64 * 1024;

export interface StationObservation {
    stationId: string;
    /** Where the station says it is, when it says ("Winchburgh"). */
    neighborhood: string | null;
    observedAt: string;
    tempC: number | null;
    feelsLikeC: number | null;
    dewPointC: number | null;
    humidity: number | null;
    windKph: number | null;
    windGustKph: number | null;
    windDir: number | null;
    pressureMb: number | null;
    /** Rain since midnight, millimetres. */
    precipTotalMm: number | null;
    precipRateMm: number | null;
    uv: number | null;
}

interface WuMetric {
    temp?: number; heatIndex?: number; windChill?: number; dewpt?: number;
    windSpeed?: number; windGust?: number; pressure?: number;
    precipRate?: number; precipTotal?: number;
}

interface WuObservation {
    stationID?: string;
    neighborhood?: string | null;
    obsTimeUtc?: string;
    humidity?: number | null;
    winddir?: number | null;
    uv?: number | null;
    metric?: WuMetric;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Station ids are short alphanumerics (IBROXB26). Keep anything else out of the URL. */
export function cleanStationId(raw: string): string {
    return (raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);
}

function observationUrl(stationId: string, apiKey: string): string {
    const params = new URLSearchParams({
        stationId,
        format: 'json',
        units: 'm', // metric; the kiosk converts to °F on devices set that way
        apiKey,
        numericPrecision: 'decimal',
    });
    return `${WU_HOST}/v2/pws/observations/current?${params.toString()}`;
}

async function readObservation(stationId: string, apiKey: string): Promise<WuObservation> {
    const response = await safeFetch(observationUrl(stationId, apiKey), {
        timeoutMs: WU_TIMEOUT_MS,
        maxBytes: WU_MAX_BYTES,
        headers: { Accept: 'application/json' },
    });

    if (response.status === 401) throw new Error('Cle API Weather Underground refusee');
    if (response.status === 204) throw new Error(`La station ${stationId} n'a pas d'observation recente`);
    if (!response.ok) throw new Error(`Weather Underground HTTP ${response.status}`);

    const body = await readCappedText(response, WU_MAX_BYTES);
    const parsed = JSON.parse(body) as { observations?: WuObservation[] };
    const observation = parsed.observations?.[0];
    if (!observation) throw new Error(`Aucune observation pour la station ${stationId}`);
    return observation;
}

function normalise(o: WuObservation, fallbackId: string): StationObservation {
    const m = o.metric || {};
    return {
        stationId: o.stationID || fallbackId,
        neighborhood: o.neighborhood ?? null,
        observedAt: o.obsTimeUtc || new Date().toISOString(),
        tempC: num(m.temp),
        // The station reports heat index and wind chill; the relevant one depends on
        // the temperature, so take whichever actually differs from the dry reading.
        feelsLikeC: num(m.windChill) ?? num(m.heatIndex),
        dewPointC: num(m.dewpt),
        humidity: num(o.humidity),
        windKph: num(m.windSpeed),
        windGustKph: num(m.windGust),
        windDir: num(o.winddir),
        pressureMb: num(m.pressure),
        precipTotalMm: num(m.precipTotal),
        precipRateMm: num(m.precipRate),
        uv: num(o.uv),
    };
}

/** Read the configured station, for the kiosk. Credentials stay server-side. */
export async function fetchStationObservation(
    encryptedCredentials: string | null,
    config: Record<string, unknown>
): Promise<StationObservation> {
    if (!encryptedCredentials) throw new Error('Aucune cle API Weather Underground enregistree');
    const { apiKey } = decryptCredentials(encryptedCredentials);
    if (!apiKey) throw new Error('Aucune cle API Weather Underground enregistree');

    const stationId = cleanStationId(String(config.station_id || ''));
    if (!stationId) throw new Error('Aucun identifiant de station enregistre');

    return normalise(await readObservation(stationId, apiKey), stationId);
}

/** Test a key and station id before saving them. */
export async function testWundergroundConnection(
    apiKey: string,
    stationIdRaw: string
): Promise<{ success: boolean; message: string }> {
    const stationId = cleanStationId(stationIdRaw);
    if (!apiKey) return { success: false, message: 'Cle API requise' };
    if (!stationId) return { success: false, message: 'Identifiant de station requis' };

    try {
        const observation = normalise(await readObservation(stationId, apiKey), stationId);
        const where = observation.neighborhood ? ` (${observation.neighborhood})` : '';
        const temp = observation.tempC === null ? '' : `, ${observation.tempC} °C`;
        return { success: true, message: `Station ${observation.stationId}${where} lue${temp}` };
    } catch (e) {
        return { success: false, message: e instanceof Error ? e.message : 'Weather Underground indisponible' };
    }
}
