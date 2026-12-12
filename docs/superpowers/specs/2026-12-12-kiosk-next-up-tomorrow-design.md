# Kiosk "Next up" banner and Tomorrow card — design

Agreed with the family on 2026-12-12. Fifth UX item (item 4 was the event icons,
`2026-12-11-kiosk-event-icons-design.md`). Item 5 was first written as "calendar
week/agenda views and a dashboard Next up card"; it moved to the kiosk because the
kitchen tablet is the family's main screen and the phone screens are rarely used.

## Intent

The family's main screen is a kitchen tablet running OpenFamily's kiosk page in the
Android app. It is read-only: Google Calendar holds everything. The goal of the whole
UX series is **spotting things fast**. Asked what someone glancing at the tablet wants
to know that today's screen doesn't tell them, the answer was: **what's coming up next,
and tomorrow's plans.**

Today the kiosk loads only today's events and lists all of them, including finished
ones. Nothing marks what is next, and nothing shows tomorrow.

## Goals

1. **A "Next up" banner** across the top of the kiosk, below the row of faces and above
   the panels. The family decided its timing:
   - An event enters the banner **60 minutes before it starts**.
   - It shows a **countdown in whole minutes**: "in 45 min" … "in 1 min".
   - It **leaves the banner the moment the event starts**.
   - When nothing starts within the next 60 minutes, **there is no banner** (the space
     closes up; nothing else on the screen changes).
   - When **more than one event** starts within the next 60 minutes, they sit **side by
     side**, soonest first, each with its own countdown. Each joins when it comes within
     the hour and leaves when it starts.
2. **A Tomorrow card** at the top of the right-hand column, above Meals. It is always
   there and lists all of tomorrow's events, all-day ones included, in the same order
   and with the same sources as today's schedule. When tomorrow has none it says
   "Nothing planned tomorrow".
3. **Finished events in today's schedule look finished**, so the eye lands on what's
   still to come.

## Proposals the family accepted (2026-12-12)

- **All-day events never enter the banner**: they have no start time to count down to.
  They stay in today's schedule and in the Tomorrow card.
- **Up to three events side by side.** A fourth or later shows as a single "+N more"
  item at the end, so the banner stays readable from across the kitchen.
- **The person filter applies.** When someone taps a face to show only one person's
  things, the banner holds only that person's events. If none of theirs starts within
  the hour, there is no banner. When the selection clears, the banner goes back to
  everyone's.
- **Tapping an event in the banner opens the same detail panel** as tapping it in
  today's schedule (`openDetail`).
- **Finished events fade** in today's schedule (the mockup the family approved showed
  them dimmed).

## Calls made while writing this up (not yet seen by the family)

- Events that began on an earlier day and run into today are treated like all-day
  events: never in the banner, never finished today.
- The Tomorrow card follows the person filter the same way the schedule does: other
  people's rows fade, they are not removed.
- An event that began today or earlier and runs into tomorrow appears in the Tomorrow
  card as "All day", mirroring how today's kiosk treats events that began before today.
  The kiosk already asks the server for events overlapping a date range, so fetching
  through the end of tomorrow brings these with it.
- Under a person filter, an event tagged with nobody is not that person's, exactly as
  item 2 decided for the rest of the kiosk (`isTheirs`). So it leaves the banner while a
  face is selected, and comes back when the selection clears (by tap, or by itself after
  30 seconds).
- The banner does not wake the screensaver; it is visible whenever the kiosk screen is.

## Banner contents (per event)

Start time, event icon (item 4's `EventIcon`), title, location if any, the people's
circles (item 2's `MemberAvatar`, `scaled`), and the countdown on the right, large. The
first item carries a small "Next up" label. Text sizes follow the kiosk's text-size
setting like everything else on the screen.

## Definitions

- **Events** means what today's schedule already shows: the appointments (Google
  Calendar and others) plus the planning entries for that day. Tomorrow uses the same
  sources for tomorrow's date.
- **Starts within the hour**: `0 < start − now ≤ 60 min`, for timed events that start
  today or tomorrow (an event at 00:30 enters the banner at 23:30).
- **Countdown**: minutes rounded up, so at 10:14:20 an event at 11:00 says "in 46 min"
  and it never says "in 0 min". At the start minute it leaves.
- **Finished**: the event has an end time and it has passed. An event with no end time
  counts as finished one hour after it starts (builder's call, see below). All-day events
  and events that run past today are never finished today.

## Constraints

- Read-only: nothing on the banner or the Tomorrow card changes Google Calendar.
- Client-only: the server already returns appointments for any date range and planning
  for any week. No server or database changes.
- **Planning is per week**: `/api/planning?week_start=` returns one week. When tomorrow
  falls in the next week (today is the last day of the week, by the family's
  week-start setting), tomorrow's planning comes from the next week's request.
- The banner must keep up without a page reload: the kiosk already ticks `now` every
  15 seconds and reloads its data every minute and on every change pushed by the server.
  That is enough; no new timers are needed beyond what the countdown needs to be right
  to the minute (the 15-second tick is).
- Every new piece of text goes into all nine languages the kiosk ships (`ca de en es fr
  ja pt ru zh`); the build's i18n check requires it. Counts use i18next plurals.
- The finished look must be **distinguishable from the person-filter fade**, which
  already dims other people's rows to 35% opacity. Two kinds of dim on one list would be
  confusing.
- Children's photos stay behind sign-in, as with item 2 (the banner uses the same
  avatar sources; nothing new is exposed).
- The public repo must not gain family names, places or real event titles; tests use
  made-up ones.

## Approaches considered

1. **A — Everything inside the schedule panel** (highlight the next row, Tomorrow as a
   list under today's). Least disruption; nothing moves.
2. **B — A "Next up" banner across the top, Tomorrow as its own card.** Most
   eye-catching; pushes the panels down while it shows and takes the top slot on the
   right. **Chosen by the family**, who then set the banner's one-hour timing so it only
   takes space when something is imminent.
3. **C — Today and Tomorrow side by side** in the schedule panel. Both days at a glance;
   long titles are cut shorter.

How it gets built has one sensible way: the kiosk computes all of it from the data it
already loads, plus tomorrow's. A server "next up" endpoint was considered and dropped:
the countdown must tick on the device anyway, and the server knows nothing the device
doesn't.

## Left to the builder

- The exact look of the banner and its "Next up" label, within the approved mockup
  (warm highlight, countdown large on the right), and how three side-by-side items
  shrink on a narrow screen (they may wrap to a second line on a phone; the tablet in
  landscape must fit three).
- The exact "finished" look, within the constraint above (for example muted colour and
  normal weight instead of opacity).
- The no-end-time rule above, if there is a cleaner one.
- Where the time-window and countdown logic lives: a small pure helper in
  `client/src/lib/` with unit tests, in the style of `kioskPeople.ts` and
  `eventIcons.ts`, is expected.
- Whether today's schedule shows "All day" instead of `00:00` for all-day events (it
  shows the start time today). The Tomorrow card must show "All day"; making today match
  is welcome if it's cheap.

## Non-goals

- The phone Dashboard and the Calendar page: unchanged.
- Sound, vibration or notifications when the banner appears.
- Waking the screensaver (see the calls above).
- A week view or anything beyond tomorrow.
- Changing how events are fetched from Google.

## Anti-goals

- A banner that sits there most of the day: it is only present in the hour before
  something starts.
- A banner that shows a stale event: it must disappear at the start minute without
  waiting for a reload.
- Countdowns that jump or read "in 0 min".
