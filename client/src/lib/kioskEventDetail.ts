/**
 * What the kiosk's event detail panel shows for one event. Pure, so it can be
 * tested in node: no i18n, no formatting — the panel formats dates and times.
 * Timestamps are the API's naive local ones, so dates are read from the text,
 * never converted through a time zone.
 */

export interface KioskMember { id: string; name: string; color: string }

export interface KioskEventSource {
    title: string;
    start_time: string;
    end_time?: string | null;
    is_all_day?: boolean;
    kind?: 'birthday';
    location?: string | null;
    description?: string | null;
    notes?: string | null;
    subscription_name?: string | null;
    family_members_data?: KioskMember[];
}

export interface KioskEventDetail {
    title: string;
    allDay: boolean;
    startDate: string;
    /** Only when the event ends on another day than it starts. */
    endDate: string | null;
    startTime: string | null;
    endTime: string | null;
    location: string | null;
    members: KioskMember[];
    description: string | null;
    notes: string | null;
    sourceName: string | null;
}

const text = (value?: string | null): string | null => {
    const trimmed = (value ?? '').trim();
    return trimmed ? trimmed : null;
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decodeEntity = (whole: string, name: string): string => {
    if (name[0] === '#') {
        const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
};

/**
 * Google Calendar's web editor saves descriptions as HTML, and the sync keeps
 * them as received: read them as the lines a person wrote. Tags are removed
 * before entities are decoded, so an escaped "&lt;b&gt;" stays visible text.
 */
const htmlToText = (value: string): string => value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, decodeEntity)
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

export const describeKioskEvent = (event: KioskEventSource): KioskEventDetail => {
    const allDay = event.is_all_day === true || event.kind === 'birthday';
    const startDate = event.start_time.slice(0, 10);
    const end = text(event.end_time);
    const lastDate = end ? end.slice(0, 10) : startDate;
    return {
        title: event.title,
        allDay,
        startDate,
        endDate: lastDate !== startDate ? lastDate : null,
        startTime: allDay ? null : event.start_time,
        endTime: allDay ? null : end,
        location: text(event.location),
        members: event.family_members_data ?? [],
        description: text(htmlToText(event.description ?? '')),
        notes: text(event.notes),
        sourceName: text(event.subscription_name),
    };
};
