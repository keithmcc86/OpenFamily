import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PartyPopper, Trash2 } from 'lucide-react';
import { Card, CardContent, Button, Input, Select } from '../ui';
import { api } from '../../lib/api';
import { intlLocale } from '../../i18n/format';
import type { FamilyDay } from '../../lib/celebrations';
import { clampDay, daysInMonth, withAddedDay } from '../../lib/familyDays';

const LOOKS: FamilyDay['look'][] = ['hearts', 'balloons', 'confetti'];
const MAX_NAME = 60;

/**
 * Settings card, for parents: the family's own yearly days (an anniversary, a
 * moving-in day). The kiosk celebrates each on its date with the look chosen
 * here. Every change saves the whole list; what is shown is what the server kept.
 */
const FamilyDaysCard: React.FC = () => {
    const { t } = useTranslation('settings');
    const [days, setDays] = useState<FamilyDay[] | null>(null);
    const [name, setName] = useState('');
    const [month, setMonth] = useState(1);
    const [day, setDay] = useState(1);
    const [look, setLook] = useState<FamilyDay['look']>('hearts');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    // A list that failed to load is never shown as empty: adding to it would wipe the saved days.
    const [loadFailed, setLoadFailed] = useState(false);

    const load = () => {
        setLoadFailed(false);
        api.get<{ success: boolean; data: { days: FamilyDay[] } }>('/api/auth/family-days')
            .then((res) => setDays(res.data.days))
            .catch(() => setLoadFailed(true));
    };
    useEffect(load, []);

    // Month names and "3 September" in the person's own language; 2000 is a leap year.
    const monthName = useMemo(() => new Intl.DateTimeFormat(intlLocale(), { month: 'long' }), []);
    const dayAndMonth = useMemo(() => new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'long' }), []);
    const monthOptions = useMemo(
        () => Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName.format(new Date(2000, i, 1)) })),
        [monthName],
    );
    const dayOptions = useMemo(
        () => Array.from({ length: daysInMonth(month) }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
        [month],
    );
    const lookOptions = LOOKS.map((value) => ({ value, label: t(`familyDays.looks.${value}`) }));

    const save = async (next: FamilyDay[]): Promise<boolean> => {
        if (saving) return false;
        setSaving(true);
        setError('');
        try {
            const res = await api.put<{ success: boolean; data: { days: FamilyDay[] } }>('/api/auth/family-days', { days: next });
            setDays(res.data.days);
            return true;
        } catch {
            setError(t('familyDays.saveFailed'));
            return false;
        } finally {
            setSaving(false);
        }
    };

    const trimmed = name.trim();

    const add = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!trimmed) return;
        const next = withAddedDay(days, { name: trimmed, month, day, look });
        if (next && (await save(next))) setName('');
    };

    if (!days && !loadFailed) return null;

    return (
        <Card>
            <CardContent className="p-6">
                <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-primary-soft text-primary">
                        <PartyPopper className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-caption font-semibold text-foreground">{t('familyDays.title')}</h3>
                        <p className="mt-1 text-micro text-muted-foreground">{t('familyDays.description')}</p>

                        {!days ? (
                            <div className="mt-3 flex flex-wrap items-center gap-3">
                                <p className="text-caption text-danger">{t('familyDays.loadFailed')}</p>
                                <Button type="button" variant="ghost" size="sm" onClick={load}>{t('familyDays.retry')}</Button>
                            </div>
                        ) : days.length === 0 ? (
                            <p className="mt-3 text-caption text-muted-foreground">{t('familyDays.empty')}</p>
                        ) : (
                            <ul className="mt-3 divide-y divide-border">
                                {days.map((familyDay, index) => (
                                    <li key={`${familyDay.month}-${familyDay.day}-${familyDay.name}`} className="flex items-center gap-3 py-2">
                                        <span className="min-w-0 flex-1 truncate text-caption font-medium">{familyDay.name}</span>
                                        <span className="shrink-0 text-caption text-muted-foreground">
                                            {dayAndMonth.format(new Date(2000, familyDay.month - 1, familyDay.day))}
                                        </span>
                                        <span className="shrink-0 text-micro text-muted-foreground">{t(`familyDays.looks.${familyDay.look}`)}</span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="shrink-0 px-2"
                                            disabled={saving}
                                            aria-label={t('familyDays.remove', { name: familyDay.name })}
                                            onClick={() => void save(days.filter((_, i) => i !== index))}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {days && <form onSubmit={(event) => void add(event)} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1.4fr_0.8fr_1.2fr_auto] lg:items-end">
                            <label className="block">
                                <span className="mb-1 block text-micro text-muted-foreground">{t('familyDays.name')}</span>
                                <Input value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
                            </label>
                            <div>
                                <span className="mb-1 block text-micro text-muted-foreground">{t('familyDays.month')}</span>
                                <Select
                                    value={String(month)}
                                    options={monthOptions}
                                    onValueChange={(value) => {
                                        const next = Number(value);
                                        setMonth(next);
                                        setDay((current) => clampDay(current, next));
                                    }}
                                />
                            </div>
                            <div>
                                <span className="mb-1 block text-micro text-muted-foreground">{t('familyDays.day')}</span>
                                <Select value={String(day)} options={dayOptions} onValueChange={(value) => setDay(Number(value))} />
                            </div>
                            <div>
                                <span className="mb-1 block text-micro text-muted-foreground">{t('familyDays.look')}</span>
                                <Select value={look} options={lookOptions} onValueChange={(value) => setLook(value as FamilyDay['look'])} />
                            </div>
                            <Button type="submit" variant="secondary" size="sm" disabled={saving || !trimmed}>
                                {t('familyDays.add')}
                            </Button>
                        </form>}
                        {error && <p className="mt-2 text-micro text-danger">{error}</p>}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default FamilyDaysCard;
