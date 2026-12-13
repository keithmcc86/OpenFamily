import React from 'react';
import {
    Bike, Briefcase, Cake, Church, Drama, Dumbbell, Film, Flag, Gift, Glasses, Landmark, Music,
    PartyPopper, PawPrint, Plane, School, Scissors, ShoppingBag, Smile, Stethoscope, Tent, TrainFront, Trash2,
    TreePalm, TreePine, Utensils, Volleyball, Waves, Wrench, Zap, type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { eventIconKey, type EventIconKey } from '../../lib/eventIcons';

export const EVENT_ICONS: Record<EventIconKey, LucideIcon> = {
    birthday: Cake,
    christmas: TreePine,
    dentist: Smile,
    doctor: Stethoscope,
    optician: Glasses,
    haircut: Scissors,
    vet: PawPrint,
    music: Music,
    theatre: Drama,
    cinema: Film,
    swimming: Waves,
    karting: Flag,
    ballSport: Volleyball,
    training: Dumbbell,
    cycling: Bike,
    scouts: Tent,
    holiday: TreePalm,
    school: School,
    flight: Plane,
    train: TrainFront,
    shopping: ShoppingBag,
    council: Landmark,
    bins: Trash2,
    power: Zap,
    church: Church,
    celebration: Gift,
    car: Wrench,
    meal: Utensils,
    party: PartyPopper,
    work: Briefcase,
};

/**
 * A small icon for an event, sized to the surrounding text (so it grows with
 * the kiosk's text size). With no matching keyword it leaves an empty slot of
 * the same size, so titles in a list stay lined up, unless `keepSlot` is false.
 * `kind` is the row's kind from the server: a birthday gets the cake in any
 * language. Decorative: the title says it all.
 */
export const EventIcon: React.FC<{ title: string; kind?: string; keepSlot?: boolean; className?: string }> = ({
    title, kind, keepSlot = true, className,
}) => {
    const key = eventIconKey(title, kind);
    const classes = cn('h-[1em] w-[1em] shrink-0 text-muted-foreground', className);
    if (!key) return keepSlot ? <span className={cn('inline-block', classes)} aria-hidden="true" /> : null;
    const Icon = EVENT_ICONS[key];
    return <Icon className={classes} aria-hidden="true" />;
};

export default EventIcon;
