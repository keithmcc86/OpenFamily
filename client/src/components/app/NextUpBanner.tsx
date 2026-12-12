import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import { formatTime } from '../../i18n/format';
import { cn } from '../../lib/utils';
import { minutesUntil } from '../../lib/kioskUpcoming';
import { EventIcon } from './EventIcon';
import { MemberAvatar } from './MemberAvatar';

export interface BannerEvent {
    id: string;
    occurrence_id?: string;
    title: string;
    start_time: string;
    location?: string;
    family_members_data?: { id: string; name: string; color: string }[];
}

interface NextUpBannerProps<T extends BannerEvent> {
    shown: readonly T[];
    more: number;
    now: Date;
    photoOf: (id: string) => string | null;
    onOpen: (event: T) => void;
    className?: string;
}

/**
 * The events starting within the hour, side by side, each counting down to its
 * start. Nothing at all when none is due. No live region: a countdown that
 * changes every minute would be read aloud all the time.
 */
export function NextUpBanner<T extends BannerEvent>({ shown, more, now, photoOf, onOpen, className }: NextUpBannerProps<T>) {
    const { t } = useTranslation('kiosk');
    if (shown.length === 0) return null;
    return (
        <section aria-label={t('kiosk:nextUp')} className={cn('flex flex-wrap gap-4', className)}>
            {shown.map((event, index) => (
                <button
                    type="button"
                    key={event.occurrence_id || event.id}
                    aria-haspopup="dialog"
                    onClick={() => onOpen(event)}
                    className="flex min-w-[15rem] flex-1 items-center gap-4 rounded-card bg-primary-soft px-5 py-4 text-left transition-colors active:bg-surface-2"
                >
                    <div className="min-w-0 flex-1">
                        {index === 0 && (
                            <p className="text-micro font-semibold uppercase tracking-wide text-primary">{t('kiosk:nextUp')}</p>
                        )}
                        <p className="flex items-center gap-2 font-serif text-h2">
                            <span className="whitespace-nowrap tabular-nums">{formatTime(event.start_time)}</span>
                            <EventIcon title={event.title} />
                            <span className="min-w-0 truncate font-semibold">{event.title}</span>
                        </p>
                        {(event.location || (event.family_members_data || []).length > 0) && (
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-muted-foreground">
                                {event.location && (
                                    <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{event.location}</span></span>
                                )}
                                {(event.family_members_data || []).map((m) => (
                                    <MemberAvatar key={m.id} name={m.name} color={m.color} photo={photoOf(m.id)} size={32} scaled />
                                ))}
                            </div>
                        )}
                    </div>
                    <span className="whitespace-nowrap text-h1 font-bold tabular-nums text-primary">
                        {t('kiosk:inMinutes', { minutes: minutesUntil(event.start_time, now) })}
                    </span>
                </button>
            ))}
            {more > 0 && (
                <div className="flex items-center rounded-card bg-primary-soft px-5 py-4 text-h2 font-semibold text-primary">
                    {t('kiosk:more', { number: more })}
                </div>
            )}
        </section>
    );
}
