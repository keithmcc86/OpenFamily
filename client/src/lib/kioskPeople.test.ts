import { describe, expect, it } from 'vitest';
import { avatarBox, initialsOf, isTheirs, orderTasksForKiosk } from './kioskPeople';

describe('initialsOf', () => {
    it('takes the first letter of a one-word name', () => {
        expect(initialsOf('Dan')).toBe('D');
    });

    it('takes the first letters of the first two words, upper-cased', () => {
        expect(initialsOf('mary anne smith')).toBe('MA');
    });

    it('ignores surrounding spaces', () => {
        expect(initialsOf('  Leo  ')).toBe('L');
    });

    it('gives a question mark for an empty name', () => {
        expect(initialsOf('')).toBe('?');
    });
});

describe('isTheirs', () => {
    it('is true for everything when nobody is selected', () => {
        expect(isTheirs([{ id: 'b' }], null)).toBe(true);
        expect(isTheirs([], null)).toBe(true);
        expect(isTheirs(undefined, null)).toBe(true);
    });

    it('is true when the selected person is one of several', () => {
        expect(isTheirs([{ id: 'b' }, { id: 'a' }], 'a')).toBe(true);
    });

    it('is false for someone else, and for nobody', () => {
        expect(isTheirs([{ id: 'b' }], 'a')).toBe(false);
        expect(isTheirs([], 'a')).toBe(false);
        expect(isTheirs(undefined, 'a')).toBe(false);
    });
});

describe('orderTasksForKiosk', () => {
    const task = (n: number, who: string[] = [], done = false) => ({
        id: `t${n}`,
        is_completed: done,
        assigned_to_members: who.map((id) => ({ id })),
    });
    const tasks = Array.from({ length: 10 }, (_, i) => task(i + 1, i >= 8 ? ['a'] : []));

    it('puts the selected person\'s tasks first, then applies the cap', () => {
        const shown = orderTasksForKiosk(tasks, 'a', 8);
        expect(shown).toHaveLength(8);
        expect(shown.slice(0, 2).map((t) => t.id)).toEqual(['t9', 't10']);
        expect(shown.slice(2).map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6']);
    });

    it('keeps the original order when nobody is selected', () => {
        expect(orderTasksForKiosk(tasks, null, 8).map((t) => t.id))
            .toEqual(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8']);
    });

    it('never shows a completed task', () => {
        const shown = orderTasksForKiosk([task(1, ['a'], true), task(2)], 'a', 8);
        expect(shown.map((t) => t.id)).toEqual(['t2']);
    });
});

describe('avatarBox', () => {
    it('gives fixed pixel sizes outside the kiosk', () => {
        expect(avatarBox(40, false)).toEqual({ width: 40, height: 40, fontSize: 16 });
    });

    it('grows with the kiosk text size setting on the kiosk', () => {
        expect(avatarBox(40, true)).toEqual({
            width: 'calc(40px * var(--kiosk-text-scale, 1))',
            height: 'calc(40px * var(--kiosk-text-scale, 1))',
            fontSize: 'calc(16px * var(--kiosk-text-scale, 1))',
        });
    });
});
