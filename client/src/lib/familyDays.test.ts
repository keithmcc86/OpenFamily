import { describe, expect, it } from 'vitest';
import { clampDay, daysInMonth, withAddedDay } from './familyDays';

describe('daysInMonth', () => {
    it('gives every month its days, February 29 for a yearly date', () => {
        expect(daysInMonth(1)).toBe(31);
        expect(daysInMonth(2)).toBe(29);
        expect(daysInMonth(4)).toBe(30);
    });
});

describe('clampDay', () => {
    it('brings a day back into a shorter month, and leaves a day that fits', () => {
        expect(clampDay(31, 4)).toBe(30);
        expect(clampDay(30, 2)).toBe(29);
        expect(clampDay(12, 4)).toBe(12);
    });
});

describe('withAddedDay', () => {
    const saved = { name: 'Moving-in day', month: 9, day: 3, look: 'hearts' as const };
    const added = { name: 'First flat', month: 3, day: 14, look: 'confetti' as const };

    it('adds to the list that was loaded', () => {
        expect(withAddedDay([saved], added)).toEqual([saved, added]);
    });

    it('gives nothing to save while the list has not loaded, so the saved days are never replaced', () => {
        expect(withAddedDay(null, added)).toBeNull();
    });
});
