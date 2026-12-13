import { describe, expect, it } from 'vitest';
import {
    eventsOnDate, isAllDayOn, isFinished, minutesUntil, nextUp, nextWeekPlanningAfterLoad, planningOn, planningTimes, usableEnd, weekStartOf, ymd,
    NEXT_UP_MAX, NEXT_UP_WINDOW_MINUTES, type UpcomingItem,
} from './kioskUpcoming';

const at = (s: string) => new Date(s);

const dentist: UpcomingItem = { start_time: '2026-03-05T11:00:00', end_time: '2026-03-05T11:30:00' };
const allDay: UpcomingItem = { start_time: '2026-03-05T00:00:00', end_time: '2026-03-05T23:59:00', is_all_day: true };
const twoDay: UpcomingItem = { start_time: '2026-03-05T09:00:00', end_time: '2026-03-06T17:00:00' };
const noEnd: UpcomingItem = { start_time: '2026-03-05T11:00:00' };
const birthday: UpcomingItem = { start_time: '2026-03-05T00:00:00', kind: 'birthday' };

describe('constants', () => {
    it('match the agreed banner rules', () => {
        expect(NEXT_UP_WINDOW_MINUTES).toBe(60);
        expect(NEXT_UP_MAX).toBe(3);
    });
});

describe('eventsOnDate', () => {
    it('keeps an event on its own day only', () => {
        expect(eventsOnDate([dentist], '2026-03-05')).toEqual([dentist]);
        expect(eventsOnDate([dentist], '2026-03-06')).toEqual([]);
    });
    it('does not let an all-day event ending at 23:59 spill into the next day', () => {
        expect(eventsOnDate([allDay], '2026-03-05')).toEqual([allDay]);
        expect(eventsOnDate([allDay], '2026-03-06')).toEqual([]);
    });
    it('puts a two-day event on both days', () => {
        expect(eventsOnDate([twoDay], '2026-03-05')).toEqual([twoDay]);
        expect(eventsOnDate([twoDay], '2026-03-06')).toEqual([twoDay]);
        expect(eventsOnDate([twoDay], '2026-03-07')).toEqual([]);
    });
    it('puts an event with no end on its start date only', () => {
        expect(eventsOnDate([noEnd], '2026-03-05')).toEqual([noEnd]);
        expect(eventsOnDate([noEnd], '2026-03-06')).toEqual([]);
    });
    it('keeps an event ending exactly at midnight on its own day only', () => {
        const evening = { start_time: '2026-03-05T19:00:00', end_time: '2026-03-06T00:00:00' };
        expect(eventsOnDate([evening], '2026-03-05')).toEqual([evening]);
        expect(eventsOnDate([evening], '2026-03-06')).toEqual([]);
    });
    it('still puts an event running past midnight on the next day', () => {
        const late = { start_time: '2026-03-05T23:00:00', end_time: '2026-03-06T01:00:00' };
        expect(eventsOnDate([late], '2026-03-06')).toEqual([late]);
    });
    it('keeps the input order', () => {
        expect(eventsOnDate([twoDay, dentist, allDay], '2026-03-05')).toEqual([twoDay, dentist, allDay]);
    });
});

describe('isAllDayOn', () => {
    it('treats a two-day event as all-day on its second day only', () => {
        expect(isAllDayOn(twoDay, '2026-03-05')).toBe(false);
        expect(isAllDayOn(twoDay, '2026-03-06')).toBe(true);
    });
    it('treats all-day events and birthday rows as all-day', () => {
        expect(isAllDayOn(allDay, '2026-03-05')).toBe(true);
        expect(isAllDayOn(birthday, '2026-03-05')).toBe(true);
        expect(isAllDayOn(dentist, '2026-03-05')).toBe(false);
    });
});

describe('isFinished', () => {
    it('is finished once the end has passed', () => {
        expect(isFinished(dentist, at('2026-03-05T11:31:00'))).toBe(true);
        expect(isFinished(dentist, at('2026-03-05T11:29:00'))).toBe(false);
    });
    it('with no end, is finished an hour after the start', () => {
        expect(isFinished(noEnd, at('2026-03-05T12:01:00'))).toBe(true);
        expect(isFinished(noEnd, at('2026-03-05T11:59:00'))).toBe(false);
    });
    it('never finishes an all-day event on its day', () => {
        expect(isFinished(allDay, at('2026-03-05T23:00:00'))).toBe(false);
        expect(isFinished(birthday, at('2026-03-05T23:00:00'))).toBe(false);
    });
    it('never finishes an event that began on an earlier day', () => {
        expect(isFinished(twoDay, at('2026-03-06T10:00:00'))).toBe(false);
    });
});

describe('minutesUntil', () => {
    it('rounds up to whole minutes', () => {
        expect(minutesUntil('2026-03-05T11:00:00', at('2026-03-05T10:14:20'))).toBe(46);
        expect(minutesUntil('2026-03-05T11:00:00', at('2026-03-05T10:59:30'))).toBe(1);
    });
});

describe('nextUp', () => {
    it('takes an event exactly 60 minutes ahead, not 60 minutes and a second', () => {
        expect(nextUp([dentist], at('2026-03-05T10:00:00'), null).shown).toEqual([dentist]);
        expect(minutesUntil(dentist.start_time, at('2026-03-05T10:00:00'))).toBe(60);
        expect(nextUp([dentist], at('2026-03-05T09:59:59'), null).shown).toEqual([]);
    });
    it('drops an event at its start, and keeps it 30 seconds before', () => {
        expect(nextUp([dentist], at('2026-03-05T11:00:00'), null).shown).toEqual([]);
        expect(nextUp([dentist], at('2026-03-05T10:59:30'), null).shown).toEqual([dentist]);
    });
    it('never shows all-day events, birthday rows or events that began earlier', () => {
        expect(nextUp([allDay, birthday], at('2026-03-04T23:30:00'), null).shown).toEqual([]);
        expect(nextUp([twoDay], at('2026-03-06T08:30:00'), null).shown).toEqual([]);
    });
    it('shows the first three by start time and counts the rest', () => {
        const items = ['10:50', '10:20', '10:40', '10:30', '10:10'].map((t) => ({ start_time: `2026-03-05T${t}:00` }));
        const result = nextUp(items, at('2026-03-05T10:00:00'), null);
        expect(result.shown.map((i) => i.start_time.slice(11, 16))).toEqual(['10:10', '10:20', '10:30']);
        expect(result.more).toBe(2);
    });
    it('keeps the input order for events starting together', () => {
        const a = { start_time: '2026-03-05T10:30:00', id: 'a' };
        const b = { start_time: '2026-03-05T10:30:00', id: 'b' };
        expect(nextUp([a, b], at('2026-03-05T10:00:00'), null).shown).toEqual([a, b]);
        expect(nextUp([b, a], at('2026-03-05T10:00:00'), null).shown).toEqual([b, a]);
    });
    it('reaches across midnight', () => {
        const early = { start_time: '2026-03-06T00:30:00' };
        expect(nextUp([early], at('2026-03-05T23:30:00'), null).shown).toEqual([early]);
    });
    it('under a person filter shows only their events, untagged ones excluded', () => {
        const theirs = { start_time: '2026-03-05T10:30:00', family_members_data: [{ id: 'p1' }] };
        const other = { start_time: '2026-03-05T10:31:00', family_members_data: [{ id: 'p2' }] };
        const untagged = { start_time: '2026-03-05T10:32:00' };
        const now = at('2026-03-05T10:00:00');
        expect(nextUp([theirs, other, untagged], now, 'p1').shown).toEqual([theirs]);
        expect(nextUp([theirs, other, untagged], now, null).shown).toEqual([theirs, other, untagged]);
    });
    it('shows an event once when it is in both the today and the tomorrow list', () => {
        const late = { start_time: '2026-03-05T23:00:00', end_time: '2026-03-06T01:00:00' };
        const result = nextUp([late, late], at('2026-03-05T22:30:00'), null);
        expect(result.shown).toEqual([late]);
        expect(result.more).toBe(0);
    });
    it('has nothing more when three or fewer are due', () => {
        expect(nextUp([dentist], at('2026-03-05T10:30:00'), null).more).toBe(0);
    });
});

describe('weekStartOf', () => {
    it('goes back to Monday from a Sunday with Monday-start weeks', () => {
        expect(ymd(weekStartOf(at('2026-03-08T15:00:00'), 1))).toBe('2026-03-02');
    });
    it('keeps a Monday with Monday-start weeks', () => {
        expect(ymd(weekStartOf(at('2026-03-09T08:00:00'), 1))).toBe('2026-03-09');
    });
    it('goes back to Sunday from a Saturday with Sunday-start weeks', () => {
        expect(ymd(weekStartOf(at('2026-03-07T20:00:00'), 0))).toBe('2026-03-01');
    });
    it('returns local midnight', () => {
        const start = weekStartOf(at('2026-03-08T15:00:00'), 1);
        expect([start.getHours(), start.getMinutes(), start.getSeconds()]).toEqual([0, 0, 0]);
    });
});

describe('planningTimes', () => {
    it('puts both times on the given day', () => {
        expect(planningTimes('2026-03-05', '09:00:00', '15:30:00'))
            .toEqual({ start_time: '2026-03-05T09:00:00', end_time: '2026-03-05T15:30:00' });
    });
    it('moves the end to the next day for an overnight entry', () => {
        expect(planningTimes('2026-03-31', '22:00:00', '06:00:00'))
            .toEqual({ start_time: '2026-03-31T22:00:00', end_time: '2026-04-01T06:00:00' });
    });
    it('keeps an overnight entry unfinished before it starts', () => {
        expect(isFinished(planningTimes('2026-03-05', '22:00:00', '06:00:00'), at('2026-03-05T18:00:00'))).toBe(false);
    });
});

describe('an event stored with its end before its start', () => {
    const backwards: UpcomingItem = { start_time: '2026-03-05T11:00:00', end_time: '2026-03-04T10:00:00' };

    it('still shows on the day it starts', () => {
        expect(eventsOnDate([backwards], '2026-03-05')).toEqual([backwards]);
        expect(eventsOnDate([backwards], '2026-03-04')).toEqual([]);
    });
    it('is treated as having no end: over an hour after it starts', () => {
        expect(isFinished(backwards, at('2026-03-05T11:30:00'))).toBe(false);
        expect(isFinished(backwards, at('2026-03-05T12:01:00'))).toBe(true);
    });
});

describe('planningOn', () => {
    const entries = [
        { id: 'b', day_of_week: 4, start_time: '16:00:00' },
        { id: 'a', day_of_week: 4, start_time: '09:00:00' },
        { id: 'c', day_of_week: 5, start_time: '09:00:00' },
        { id: 'd', day_of_week: 4, start_time: '10:00:00', excluded_dates: ['2026-03-05'] },
    ];
    it('lists the entries of the weekday of the date given (not of the clock), by time', () => {
        // 2026-03-05 is a Thursday (ISO day 4), 2026-03-06 a Friday.
        expect(planningOn(entries, '2026-03-05').map((e) => e.id)).toEqual(['a', 'b']);
        expect(planningOn(entries, '2026-03-06').map((e) => e.id)).toEqual(['c']);
    });
    it('keeps an entry skipped on another date', () => {
        expect(planningOn(entries, '2026-03-12').map((e) => e.id)).toEqual(['a', 'd', 'b']);
    });
});

describe('nextWeekPlanningAfterLoad', () => {
    const good = { weekStart: '2026-03-09', entries: [{ id: 'x' }] };

    it('takes a fresh answer', () => {
        expect(nextWeekPlanningAfterLoad(null, '2026-03-09', [{ id: 'y' }])).toEqual({ weekStart: '2026-03-09', entries: [{ id: 'y' }] });
    });
    it('keeps the last good list for the same week when a request fails', () => {
        expect(nextWeekPlanningAfterLoad(good, '2026-03-09', null)).toBe(good);
    });
    it('does not keep a list for another week', () => {
        expect(nextWeekPlanningAfterLoad(good, '2026-03-16', null)).toBeNull();
    });
    it('needs nothing when tomorrow is in this week', () => {
        expect(nextWeekPlanningAfterLoad(good, null, null)).toBeNull();
    });
});

describe('usableEnd', () => {
    it('gives the end when it is not before the start', () => {
        expect(usableEnd({ start_time: '2026-03-05T11:00:00', end_time: '2026-03-05T12:00:00' })).toBe('2026-03-05T12:00:00');
    });
    it('gives none for a backwards or missing end', () => {
        expect(usableEnd({ start_time: '2026-03-05T11:00:00', end_time: '2026-03-05T10:00:00' })).toBeNull();
        expect(usableEnd({ start_time: '2026-03-05T11:00:00' })).toBeNull();
    });
});
