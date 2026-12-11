import type React from 'react';
import { Dumbbell } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { EVENT_ICON_GROUPS } from '../../lib/eventIcons';
import { EVENT_ICONS, EventIcon } from './EventIcon';

// Called as a function, not rendered: in this repo's dev install lucide-react
// resolves a different React copy from react-dom, which a render would trip on.
const elementFor = (title: string) =>
    (EventIcon as (props: { title: string }) => React.ReactElement<{ className: string; 'aria-hidden': string }>)({ title });

describe('EventIcon', () => {
    it('has an icon for every keyword group', () => {
        for (const { key } of EVENT_ICON_GROUPS) {
            expect(EVENT_ICONS[key], key).toBeDefined();
        }
    });

    it('draws the matching icon, hidden from screen readers', () => {
        const element = elementFor('Fitness Training');
        expect(element.type).toBe(Dumbbell);
        expect(element.props['aria-hidden']).toBe('true');
        expect(element.props.className).toContain('h-[1em]');
    });

    it('keeps an empty slot the same size when nothing matches', () => {
        const element = elementFor('Call the plumber');
        expect(element.type).toBe('span');
        expect(element.props.className).toContain('h-[1em]');
        expect(element.props.className).toContain('w-[1em]');
        expect(element.props['aria-hidden']).toBe('true');
    });
});
