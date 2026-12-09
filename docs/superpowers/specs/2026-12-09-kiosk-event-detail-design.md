# Kiosk event detail panel — design

Approved by the family on 2026-12-09. A small change: kiosk page only, no server change.

## Intent

The kitchen tablet runs OpenFamily's kiosk page. Its agenda cuts each event to one
line (time, title, location, members) and tapping an event does nothing. The family
wants to tap an event and see its fuller detail, without the tablet ever changing a
calendar entry: Google Calendar is the single source of truth (every one of the 387
appointments is synced one-way from it), and a read-only tablet avoids the kitchen
and everyone's phones disagreeing.

## Goals

- Tapping an appointment in the kiosk's **today agenda** or its **"who's where"**
  list opens a small panel with the event's full detail.
- The panel shows, leaving out any field that is empty:
  - the full title (never truncated);
  - when: date and start–end time; "All day" for all-day events; both dates for
    events spanning more than one day;
  - location;
  - the tagged family members (colour dot + name);
  - the description (from Google), in full, line breaks kept;
  - the OpenFamily notes, when set;
  - the source: "From <calendar name>" for a synced event.
- Text follows the kiosk's existing text-size setting (`--kiosk-text-scale`).
- It closes with ✕, a tap outside it, or Escape, and **by itself after 30 seconds**
  untouched (a touch inside the panel restarts the 30 seconds).
- The screensaver behaves as today: the open panel counts as someone being there,
  as the open settings panel already does; the panel is closed when the screensaver
  starts.

## Non-goals

- No edit, delete, move or reschedule on the tablet: not for synced events, not for
  events made in OpenFamily.
- No change to the Calendar or Today pages, or to phones/desktop.
- No server or API change: `/api/appointments` already returns `description`,
  `notes` and `subscription_name`; the kiosk's `Appointment` type just doesn't
  declare them yet.
- Two-way Google sync is a possible later, separate project.

## Anti-goals

- Anything on the tablet that writes to an appointment.
- A panel that stays open over the kitchen screen indefinitely.

## Constraints

- The existing kiosk "done" button for tasks and the shopping ticks **stay**: they
  are household lists that do not exist in Google, so they cannot conflict.
- Every new UI string goes into all 8 complete locales (`ca de en es fr pt ru zh`,
  `client/src/i18n/complete-languages.json`) or the client build's i18n check fails;
  `ja` is in progress and may lag.
- Icons are the app's own lucide line icons, never emoji.

## Approaches

1. **A panel inside the kiosk page, styled like its display-settings overlay**
   (chosen). Fits the kiosk's own look and text scaling; nothing else changes.
2. A shared detail component also used by the Calendar and Today pages: left out,
   those pages are for editing and the family scoped this to the tablet.
3. Expanding the row in place: squashes the rest of the agenda on a busy day.

## What the family decided

Read-only tablet; Google is the single source of truth; tapping opens "a small
prompt that provides the fuller information/detail"; tasks/shopping ticking stays
(proposed, not objected to).

## Left to the builder

- **Planning entries.** The agenda and "who's where" also list the family's weekly
  planning entries (not appointments). Tapping one opens the same panel with what
  it has (title, time, location, people) — builder's call, so every row behaves the
  same.
- **Birthdays** in the agenda open the panel too, showing the title and "All day".
- **Testing.** The client has no test runner. The date/time wording and which
  fields show are pure logic: put them in a small module and test it with vitest
  (already installed at the repo root) via a minimal client vitest setup. The panel
  itself is checked by building, deploying, and the family tapping it on the tablet.
