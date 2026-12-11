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
 * the same size, so titles stay lined up. Decorative: the title says it all.
 */
export const EventIcon: React.FC<{ title: string; className?: string }> = ({ title, className }) => {
    const key = eventIconKey(title);
    const classes = cn('h-[1em] w-[1em] shrink-0 text-muted-foreground', className);
    if (!key) return <span className={cn('inline-block', classes)} aria-hidden="true" />;
    const Icon = EVENT_ICONS[key];
    return <Icon className={classes} aria-hidden="true" />;
};

export default EventIcon;
