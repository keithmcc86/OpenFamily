import { describe, expect, it } from 'vitest';
import { currentVersionOf, describeKioskEvent, kioskWhen } from './kioskEventDetail';
import { planningAsEvent } from './kioskUpcoming';

describe('describeKioskEvent', () => {
    it('reads a synced all-day event as all day, on one date', () => {
        const d = describeKioskEvent({
            title: 'Bin day',
            start_time: '2027-06-25T00:00:00',
            end_time: '2027-06-25T23:59:00',
            is_all_day: true,
        });
        expect(d.allDay).toBe(true);
        expect(d.startDate).toBe('2027-06-25');
        expect(d.endDate).toBeNull();
        expect(d.startTime).toBeNull();
        expect(d.endTime).toBeNull();
    });

    it('keeps both dates for an overnight timed event', () => {
        const d = describeKioskEvent({ title: 'Gig', start_time: '2026-04-11T19:00:00', end_time: '2026-04-12T05:00:00' });
        expect(d.allDay).toBe(false);
        expect(d.endDate).toBe('2026-04-12');
        expect(d.startTime).toBe('2026-04-11T19:00:00');
        expect(d.endTime).toBe('2026-04-12T05:00:00');
    });

    it('keeps start and end time on a same-day event', () => {
        const d = describeKioskEvent({ title: 'Dan - Eye Test', start_time: '2026-12-09T15:30:00', end_time: '2026-12-09T16:00:00' });
        expect(d.endDate).toBeNull();
        expect(d.startTime).toBe('2026-12-09T15:30:00');
        expect(d.endTime).toBe('2026-12-09T16:00:00');
    });

    it('drops empty and whitespace-only fields', () => {
        const d = describeKioskEvent({
            title: 'Dentist',
            start_time: '2026-12-09T09:00:00',
            location: '  ',
            description: ' \n ',
            notes: '',
            subscription_name: null,
        });
        expect(d.location).toBeNull();
        expect(d.description).toBeNull();
        expect(d.notes).toBeNull();
        expect(d.sourceName).toBeNull();
        expect(d.members).toEqual([]);
    });

    it('trims the description but keeps its line breaks', () => {
        const d = describeKioskEvent({ title: 'X', start_time: '2026-12-09T09:00:00', description: '  Bring red book.\nArrive early.  ' });
        expect(d.description).toBe('Bring red book.\nArrive early.');
    });

    it('treats a birthday as all day', () => {
        const d = describeKioskEvent({ title: 'Ann', start_time: '2026-12-09T00:00:00', kind: 'birthday' });
        expect(d.allDay).toBe(true);
        expect(d.startTime).toBeNull();
    });

    it('names the source calendar of a synced event', () => {
        const d = describeKioskEvent({ title: 'X', start_time: '2026-12-09T09:00:00', subscription_name: ' Family ' });
        expect(d.sourceName).toBe('Family');
    });

    describe('a description written in HTML (Google Calendar web editor)', () => {
        const desc = (description: string) =>
            describeKioskEvent({ title: 'X', start_time: '2026-12-09T09:00:00', description }).description;

        it('turns <br> into line breaks and drops the tags around words', () => {
            expect(desc('<br><b>Name:</b> Dan  <br><b>Event:</b> Kids Club Fun Run'))
                .toBe('Name: Dan\nEvent: Kids Club Fun Run');
        });

        it('puts each paragraph on its own line', () => {
            expect(desc('<p>Dear Dan,</p><p>We look forward to seeing you.</p>'))
                .toBe('Dear Dan,\nWe look forward to seeing you.');
        });

        it('keeps a link\'s text, drops its address markup, and keeps at most one blank line', () => {
            expect(desc('Parking Booked<br> <br><br><a href="https://maps.app.goo.gl/x" target="_blank"><strong>Riverside Racecourse </strong></a>Mill Rd'))
                .toBe('Parking Booked\n\nRiverside Racecourse Mill Rd');
        });

        it('lists items one per line with a bullet', () => {
            expect(desc('<ul><li>Boots</li><li>Shin pads</li></ul>')).toBe('• Boots\n• Shin pads');
        });

        it('decodes entities after removing tags', () => {
            expect(desc('Fish &amp; chips&nbsp;night &#39;24 &lt;b&gt;')).toBe("Fish & chips night '24 <b>");
        });

        it('leaves plain text with a < in it alone', () => {
            expect(desc('Under 5s < 1 hour')).toBe('Under 5s < 1 hour');
        });

        it('treats a description of only tags as empty', () => {
            expect(desc('<p><br></p>')).toBeNull();
        });
    });

    it('handles an event with no end time', () => {
        const d = describeKioskEvent({ title: 'X', start_time: '2026-12-09T09:00:00' });
        expect(d.endTime).toBeNull();
        expect(d.endDate).toBeNull();
    });
});

describe('kioskWhen', () => {
    // Plain stand-ins for the panel's formatters, so the wording itself is pinned.
    const fmt = { day: (date: string) => `D${date.slice(8)}`, time: (ts: string) => ts.slice(11, 16), allDay: 'All day' };
    const when = (source: Parameters<typeof describeKioskEvent>[0]) => kioskWhen(describeKioskEvent(source), fmt);

    it('says the day and "all day" for a one-day all-day event', () => {
        expect(when({ title: 'x', start_time: '2026-12-09T00:00:00', is_all_day: true })).toBe('D09 · All day');
    });
    it('puts both days first and "all day" last for a multi-day all-day event', () => {
        expect(when({ title: 'x', start_time: '2026-12-09T00:00:00', end_time: '2026-12-11T00:00:00', is_all_day: true })).toBe('D09 – D11 · All day');
    });
    it('gives the day and both times for a same-day event', () => {
        expect(when({ title: 'x', start_time: '2026-12-09T10:00:00', end_time: '2026-12-09T11:30:00' })).toBe('D09 · 10:00 – 11:30');
    });
    it('names the second day when a timed event ends on another day', () => {
        expect(when({ title: 'x', start_time: '2026-12-09T22:00:00', end_time: '2026-12-10T06:00:00' })).toBe('D09 · 22:00 – D10 · 06:00');
    });
    it('gives only the start when there is no end', () => {
        expect(when({ title: 'x', start_time: '2026-12-09T10:00:00' })).toBe('D09 · 10:00');
    });
});

describe('a planning entry in the detail panel', () => {
    const entry = { id: 'p1', title: 'Night shift', start_time: '22:00:00', end_time: '06:00:00', location: 'Ward 3', notes: 'Bring lunch' };

    it('carries its notes', () => {
        expect(describeKioskEvent(planningAsEvent(entry, '2026-12-09', [])).notes).toBe('Bring lunch');
    });
    it('ends the next day when it runs overnight', () => {
        const d = describeKioskEvent(planningAsEvent(entry, '2026-12-09', []));
        expect(d.startDate).toBe('2026-12-09');
        expect(d.endDate).toBe('2026-12-10');
    });
    it('keeps its id, place and people', () => {
        const people = [{ id: 'm1', name: 'Sam', color: '#000' }];
        expect(planningAsEvent(entry, '2026-12-09', people)).toMatchObject({ id: 'planning-p1', location: 'Ward 3', family_members_data: people });
    });
});

describe('currentVersionOf', () => {
    const open = { id: 'a1', title: 'Swim', start_time: '2026-12-09T10:00:00' };

    it('shows the reloaded version of the open event', () => {
        const moved = { id: 'a1', title: 'Swim (moved)', start_time: '2026-12-09T11:00:00' };
        expect(currentVersionOf(open, [[moved], []])).toBe(moved);
    });
    it('matches a repeating event by its occurrence, not its series', () => {
        const opened = { id: 's1', occurrence_id: 's1@2026-12-09', title: 'Piano', start_time: '2026-12-09T16:00:00' };
        const otherDay = { id: 's1', occurrence_id: 's1@2026-12-10', title: 'Piano', start_time: '2026-12-10T16:00:00' };
        const sameDay = { ...opened, title: 'Piano (room 2)' };
        expect(currentVersionOf(opened, [[otherDay], [sameDay]])).toBe(sameDay);
    });
    it('keeps what was opened when the event is no longer listed', () => {
        expect(currentVersionOf(open, [[], []])).toBe(open);
    });
});

describe('an event stored with its end before its start, in the panel', () => {
    it('shows no end rather than a backwards one', () => {
        const d = describeKioskEvent({ title: 'x', start_time: '2026-12-09T11:00:00', end_time: '2026-12-08T10:00:00' });
        expect(d.endTime).toBeNull();
        expect(d.endDate).toBeNull();
    });
});
