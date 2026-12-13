import type React from 'react';
import { Cake, Dumbbell } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { EVENT_ICON_GROUPS } from '../../lib/eventIcons';
import { EVENT_ICONS, EventIcon } from './EventIcon';

// Called as a function, not rendered: in this repo's dev install lucide-react
// resolves a different React copy from react-dom, which a render would trip on.
type Props = { title: string; kind?: string; keepSlot?: boolean };
const render = (props: Props) =>
    (EventIcon as (props: Props) => React.ReactElement<{ className: string; 'aria-hidden': string }> | null)(props);
const elementFor = (title: string) => render({ title })!;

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
    it('leaves no slot at all when asked not to keep one', () => {
        expect(render({ title: 'Call the plumber', keepSlot: false })).toBeNull();
        expect(render({ title: 'Fitness Training', keepSlot: false })!.type).toBe(Dumbbell);
    });

    it('draws the cake for a birthday row whatever its title says', () => {
        expect(render({ title: 'Anniversaire de Sam', kind: 'birthday' })!.type).toBe(Cake);
    });
});
