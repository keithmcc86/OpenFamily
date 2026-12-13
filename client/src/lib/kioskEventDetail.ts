/**
 * What the kiosk's event detail panel shows for one event. Pure, so it can be
 * tested in node: no i18n, no formatting — the panel formats dates and times.
 * Timestamps are the API's naive local ones, so dates are read from the text,
 * never converted through a time zone.
 */

export interface KioskMember { id: string; name: string; color: string }

export interface KioskEventSource {
    id?: string;
    occurrence_id?: string;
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
    // An end before the start (stored as given) is shown as no end.
    const given = text(event.end_time);
    const end = given && given >= event.start_time ? given : null;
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

/** How the panel writes a day, a time, and "all day" in the family's language. */
export interface KioskWhenFormat {
    day: (date: string) => string;
    time: (timestamp: string) => string;
    allDay: string;
}

/**
 * The panel's "when" line: "Wed 9 Dec · 10:00 – 11:30", "Wed 9 Dec · 22:00 –
 * Thu 10 Dec · 06:00", "Wed 9 Dec · All day", "Wed 9 Dec – Fri 11 Dec · All day".
 */
export const kioskWhen = (d: KioskEventDetail, fmt: KioskWhenFormat): string => {
    if (d.allDay) {
        return `${fmt.day(d.startDate)}${d.endDate ? ` – ${fmt.day(d.endDate)}` : ''} · ${fmt.allDay}`;
    }
    const start = `${fmt.day(d.startDate)} · ${fmt.time(d.startTime ?? d.startDate)}`;
    if (!d.endTime) return start;
    return `${start} – ${d.endDate ? `${fmt.day(d.endDate)} · ` : ''}${fmt.time(d.endTime)}`;
};

const keyOf = (event: KioskEventSource): string | undefined => event.occurrence_id ?? event.id;

/**
 * The open panel follows the lists as they reload: the same event (the same
 * occurrence of a repeating one) as it is now, or what was opened if it has
 * gone from the lists.
 */
export const currentVersionOf = <T extends KioskEventSource>(open: T, lists: ReadonlyArray<ReadonlyArray<T>>): T => {
    const key = keyOf(open);
    if (key === undefined) return open;
    for (const list of lists) {
        const found = list.find((event) => keyOf(event) === key);
        if (found) return found;
    }
    return open;
};
