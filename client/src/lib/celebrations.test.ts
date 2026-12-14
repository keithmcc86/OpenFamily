import { describe, expect, it } from 'vitest';
import { bannerWords, birthdayPeople, celebrationsOn, seasonalBackground, type BirthdayPerson, type FamilyDay } from './celebrations';

const on = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 30);
const ann: BirthdayPerson = { id: 'a', name: 'Ann', color: '#ff0000' };
const ben: BirthdayPerson = { id: 'b', name: 'Ben', color: '#00ff00' };
const movingIn: FamilyDay = { name: 'Moving-in day', month: 9, day: 3, look: 'hearts' };

describe('celebrationsOn', () => {
    it('celebrates nothing on an ordinary day', () => {
        expect(celebrationsOn(on(2026, 6, 10), [], [])).toEqual({ look: null, banners: [] });
    });

    it('snows from 1 to 26 December, and says Merry Christmas on the 25th only', () => {
        expect(celebrationsOn(on(2026, 11, 30), [], []).look).toBeNull();
        expect(celebrationsOn(on(2026, 12, 1), [], [])).toEqual({ look: 'snow', banners: [] });
        expect(celebrationsOn(on(2026, 12, 26), [], [])).toEqual({ look: 'snow', banners: [] });
        expect(celebrationsOn(on(2026, 12, 25), [], [])).toEqual({ look: 'snow', banners: [{ kind: 'christmas' }] });
        expect(celebrationsOn(on(2026, 12, 27), [], [])).toEqual({ look: null, banners: [] });
    });

    it('throws confetti on New Year’s Day and sends bats on Halloween', () => {
        expect(celebrationsOn(on(2027, 1, 1), [], [])).toEqual({ look: 'confetti', banners: [{ kind: 'newYear' }] });
        expect(celebrationsOn(on(2026, 10, 31), [], [])).toEqual({ look: 'bats', banners: [{ kind: 'halloween' }] });
    });

    it('floats balloons for birthdays, one banner each in the order given', () => {
        expect(celebrationsOn(on(2026, 6, 10), [ben, ann], [])).toEqual({
            look: 'balloons',
            banners: [{ kind: 'birthday', person: ben }, { kind: 'birthday', person: ann }],
        });
    });

    it('celebrates a family day on its date only, with its own look', () => {
        expect(celebrationsOn(on(2026, 9, 3), [], [movingIn])).toEqual({
            look: 'hearts',
            banners: [{ kind: 'familyDay', name: 'Moving-in day', look: 'hearts' }],
        });
        expect(celebrationsOn(on(2026, 9, 4), [], [movingIn])).toEqual({ look: null, banners: [] });
    });

    it('lets a family day lead, then a birthday, then the holiday', () => {
        const confettiDay: FamilyDay = { name: 'Our day', month: 12, day: 25, look: 'confetti' };
        expect(celebrationsOn(on(2026, 12, 25), [ann], [confettiDay])).toEqual({
            look: 'confetti',
            banners: [
                { kind: 'familyDay', name: 'Our day', look: 'confetti' },
                { kind: 'birthday', person: ann },
                { kind: 'christmas' },
            ],
        });
        expect(celebrationsOn(on(2026, 12, 25), [ann], [])).toEqual({
            look: 'balloons',
            banners: [{ kind: 'birthday', person: ann }, { kind: 'christmas' }],
        });
    });

    it('shows both of two family days on one date, with the first one’s look', () => {
        const other: FamilyDay = { name: 'Other day', month: 9, day: 3, look: 'balloons' };
        expect(celebrationsOn(on(2026, 9, 3), [], [movingIn, other])).toEqual({
            look: 'hearts',
            banners: [
                { kind: 'familyDay', name: 'Moving-in day', look: 'hearts' },
                { kind: 'familyDay', name: 'Other day', look: 'balloons' },
            ],
        });
    });

    it('celebrates 29 February on the 28th in years without one', () => {
        const leapDay: FamilyDay = { name: 'Leap day', month: 2, day: 29, look: 'balloons' };
        expect(celebrationsOn(on(2027, 2, 28), [], [leapDay]).banners).toHaveLength(1);
        expect(celebrationsOn(on(2028, 2, 28), [], [leapDay]).banners).toHaveLength(0);
        expect(celebrationsOn(on(2028, 2, 29), [], [leapDay]).banners).toHaveLength(1);
    });
});

describe('birthdayPeople', () => {
    it('takes the people of birthday events only, each once, in the order first seen', () => {
        expect(birthdayPeople([
            { family_members_data: [ann] },
            { kind: 'birthday', family_members_data: [ben] },
            { kind: 'birthday', family_members_data: [ann, ben] },
            { kind: 'birthday' },
        ])).toEqual([ben, ann]);
    });
});

describe('bannerWords', () => {
    it('gives the words of each banner', () => {
        expect(bannerWords({ kind: 'birthday', person: ann })).toEqual({ key: 'kiosk:celebration.birthday', values: { name: 'Ann' } });
        expect(bannerWords({ kind: 'christmas' })).toEqual({ key: 'kiosk:celebration.christmas' });
        expect(bannerWords({ kind: 'newYear' })).toEqual({ key: 'kiosk:celebration.newYear' });
        expect(bannerWords({ kind: 'halloween' })).toEqual({ key: 'kiosk:celebration.halloween' });
        expect(bannerWords({ kind: 'familyDay', name: 'Moving-in day', look: 'hearts' })).toEqual({ text: 'Moving-in day' });
    });
});

describe('seasonalBackground', () => {
    it('turns the kiosk pale blue for the whole of December only', () => {
        expect(seasonalBackground(on(2026, 12, 1))).toBe('december');
        expect(seasonalBackground(on(2026, 12, 31))).toBe('december');
        expect(seasonalBackground(on(2026, 11, 30))).toBeNull();
        expect(seasonalBackground(on(2027, 1, 1))).toBeNull();
    });
});
