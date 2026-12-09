import { describe, expect, it } from 'vitest';
import { describeKioskEvent } from './kioskEventDetail';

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
