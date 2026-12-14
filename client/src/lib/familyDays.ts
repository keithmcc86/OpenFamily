/**
 * Dates of the family's own yearly days (Settings → Family days). A yearly day
 * has no year, so February has 29: the kiosk keeps the 29th on the 28th in
 * other years (lib/celebrations.ts).
 */

import type { FamilyDay } from './celebrations';

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Days in a month (1–12) of a yearly date. */
export const daysInMonth = (month: number): number => DAYS_IN_MONTH[month - 1] ?? 31;

/** A day brought back into the month when the month is changed to a shorter one. */
export const clampDay = (day: number, month: number): number => Math.min(day, daysInMonth(month));

/**
 * The list to save once a day is added, or null while the saved list has not
 * loaded: every save replaces the whole list, so one built from nothing would
 * wipe the days already kept.
 */
export const withAddedDay = (loaded: FamilyDay[] | null, added: FamilyDay): FamilyDay[] | null =>
    loaded === null ? null : [...loaded, added];
