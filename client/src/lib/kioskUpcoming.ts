/**
 * What is coming up on the kiosk: which events fall on a day, which count as
 * all-day there, which are finished, and which are in the "Next up" banner.
 * Pure, so it can be tested in node. Timestamps are the API's naive local
 * strings ("YYYY-MM-DDTHH:mm:ss"): dates are read from the text, times are
 * parsed as local.
 */
import { isTheirs } from './kioskPeople';

export interface UpcomingItem {
    start_time: string;
    end_time?: string | null;
    is_all_day?: boolean;
    kind?: 'birthday';
    family_members_data?: ReadonlyArray<{ id: string }>;
}

/** An event enters the banner this many minutes before it starts. */
export const NEXT_UP_WINDOW_MINUTES = 60;
/** At most this many events side by side; the rest are counted. */
export const NEXT_UP_MAX = 3;

const MINUTE = 60_000;
const pad = (n: number) => String(n).padStart(2, '0');

export const ymd = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const startDate = (item: UpcomingItem) => item.start_time.slice(0, 10);
/** The end, unless it is before the start (the server stores those as given): then the event has none. */
export const usableEnd = (item: UpcomingItem): string | null =>
    item.end_time && item.end_time >= item.start_time ? item.end_time : null;
const lastDate = (item: UpcomingItem) => usableEnd(item)?.slice(0, 10) ?? startDate(item);

/** An end of exactly midnight belongs to the day before: a 19:00–00:00 evening is not on the next day. */
const endsAtStartOf = (item: UpcomingItem, date: string) =>
    startDate(item) < date && /^\d{4}-\d{2}-\d{2}T00:00(:00)?$/.test(usableEnd(item) ?? '') && lastDate(item) === date;

/** The events whose days include `date`, in the order given. */
export const eventsOnDate = <T extends UpcomingItem>(items: readonly T[], date: string): T[] =>
    items.filter((item) => startDate(item) <= date && date <= lastDate(item) && !endsAtStartOf(item, date));

/** All-day on `date`: marked all-day, a birthday row, or begun on an earlier day. */
export const isAllDayOn = (item: UpcomingItem, date: string): boolean =>
    item.is_all_day === true || item.kind === 'birthday' || startDate(item) < date;

/** Over: the end has passed, or, with no end, an hour after the start. All-day events never are on their day. */
export const isFinished = (item: UpcomingItem, now: Date): boolean => {
    if (isAllDayOn(item, ymd(now))) return false;
    const known = usableEnd(item);
    const end = known
        ? new Date(known).getTime()
        : new Date(item.start_time).getTime() + 60 * MINUTE;
    return end < now.getTime();
};

/** Whole minutes until `start`, rounded up. */
export const minutesUntil = (start: string, now: Date): number =>
    Math.ceil((new Date(start).getTime() - now.getTime()) / MINUTE);

/** The timed events starting within the next hour (soonest first, ties in input order), capped, and how many more. */
export const nextUp = <T extends UpcomingItem>(
    items: readonly T[],
    now: Date,
    selectedId: string | null,
): { shown: T[]; more: number } => {
    const window = NEXT_UP_WINDOW_MINUTES * MINUTE;
    // An event running past midnight is in both the today and the tomorrow list: once is enough.
    const due = [...new Set(items)]
        .filter((item) => !isAllDayOn(item, startDate(item)))
        .filter((item) => {
            const ahead = new Date(item.start_time).getTime() - now.getTime();
            return ahead > 0 && ahead <= window;
        })
        .filter((item) => isTheirs(item.family_members_data, selectedId))
        .map((item, index) => ({ item, index }))
        .sort((a, b) => a.item.start_time.localeCompare(b.item.start_time) || a.index - b.index)
        .map(({ item }) => item);
    return { shown: due.slice(0, NEXT_UP_MAX), more: Math.max(0, due.length - NEXT_UP_MAX) };
};

/** Local midnight of the first day of `date`'s week; `firstDay` 0 = Sunday … 6 = Saturday. */
export const weekStartOf = (date: Date, firstDay: number): Date => {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    start.setDate(start.getDate() - ((start.getDay() - firstDay + 7) % 7));
    return start;
};

/**
 * A planning entry's times on `date`. An entry that ends earlier than it
 * starts runs overnight, so its end is on the next day.
 */
export const planningTimes = (date: string, start: string, end: string): { start_time: string; end_time: string } => {
    const startTime = start.slice(0, 8);
    const endTime = end.slice(0, 8);
    const endDate = endTime < startTime
        ? ymd(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + 1))
        : date;
    return { start_time: `${date}T${startTime}`, end_time: `${endDate}T${endTime}` };
};

/** A weekly planning entry, as the kiosk reads it. */
export interface PlanningSource {
    id: string;
    title: string;
    start_time: string;
    end_time: string;
    location?: string;
    notes?: string | null;
}

/** A planning entry on `date` as an event, ending the next day when it runs overnight. */
export const planningAsEvent = <P>(entry: PlanningSource, date: string, people: P[]) => ({
    id: `planning-${entry.id}`,
    title: entry.title,
    ...planningTimes(date, entry.start_time, entry.end_time),
    location: entry.location,
    notes: entry.notes ?? null,
    family_members_data: people,
});

/** ISO weekday of a "YYYY-MM-DD" date: Monday 1 … Sunday 7. */
const isoDayOf = (date: string): number => ((new Date(`${date}T12:00:00`).getDay() + 6) % 7) + 1;

/** The weekly planning entries on `date` (its weekday, not skipped that day), by start time. */
export const planningOn = <E extends { day_of_week: number; start_time: string; excluded_dates?: string[] }>(
    entries: readonly E[],
    date: string,
): E[] => {
    const day = isoDayOf(date);
    return entries
        .filter((entry) => entry.day_of_week === day && !(entry.excluded_dates || []).includes(date))
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
};

/**
 * Next week's planning after a load, for tomorrow when it starts a new week:
 * a fresh answer replaces it; a failed request keeps the last good list for
 * that same week rather than blanking tomorrow; nothing is kept for another
 * week, or when tomorrow is in this week (`weekStart` null).
 */
export const nextWeekPlanningAfterLoad = <E>(
    previous: { weekStart: string; entries: E[] } | null,
    weekStart: string | null,
    fresh: E[] | null,
): { weekStart: string; entries: E[] } | null => {
    if (weekStart === null) return null;
    if (fresh !== null) return { weekStart, entries: fresh };
    return previous?.weekStart === weekStart ? previous : null;
};
