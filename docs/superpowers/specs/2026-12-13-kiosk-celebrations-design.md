# Kiosk celebrations — design

## Intent

On days that matter to the family, the kiosk dresses up for the day: balloons
on a birthday, snow through December, confetti on New Year's Day, and the
family's own days (an anniversary, say) with a look of their own. The point is
that the kitchen screen feels part of the occasion — without ever getting in
the way of reading it or using it.

## Goals

- **Birthdays** — all day on a family member's birthday (from the dates of birth
  on the Family page, already delivered to the kiosk as `kind: 'birthday'`
  appointments): balloons drift up behind the panels, and a banner reads
  "Happy birthday, [name]!" with their face. Two birthdays the same day: both
  banners.
- **Christmas** — 1 to 26 December: gentle snow behind the panels. 25 December
  only: a "Merry Christmas!" banner.
- **New Year's Day** (1 January): confetti and "Happy New Year!".
- **Halloween** (31 October): bats and pumpkins drift across, "Happy Halloween!".
- **Family days** — the family's own yearly dates (the person asking wants
  their wedding anniversary). Parents add them in Settings: a name, a day and
  month, and a look (hearts, balloons or confetti). On the day the look plays
  and the banner shows the name as typed.
- An on/off switch, **Celebrations**, in the kiosk's display settings (on by
  default, per tablet like the other display settings).

## Non-goals

- The no-sign-in display links (`/display/...`) and the screensaver do not
  celebrate. The screensaver covers the kiosk; celebrations resume on wake.
- No other holidays now (Easter moves every year; adding fixed ones later is a
  line each).
- No sound, no images or files: everything is drawn with CSS and emoji/SVG.

## Anti-goals

- Anything that makes a panel harder to read or a button harder to press: the
  layer sits behind the panels and takes no touches.
- A busy, flickering or battery-hungry screen: a few dozen slow shapes, CSS
  animations of `transform`/`opacity` only, nothing per frame in JavaScript.
- Motion for someone who asked for none: with the device's "reduce motion"
  setting, the shapes stand still, scattered where they are.
- A family's private dates in the public repository: family days live only in
  the family's database; tests and docs use made-up names and dates.

## Constraints

- The tablet loads the server's screens: a server deploy delivers all of this,
  no new app.
- The app-wide reduced-motion rule (`client/src/index.css`) shortens every
  animation to 1 ms; the celebration layer must turn its animations off
  instead, so the shapes rest on screen rather than jump to their end state.
- Family-wide settings are stored as JSON text on the owner's `users` row,
  parents write, every member reads (as `disabled_modules` is).
- All new words in the 9 languages (ca de en es fr ja pt ru zh).
- The day is the tablet's local date, the one the kiosk already rolls at
  midnight (`todayDate`).

## Approaches

1. **Built-in occasions plus family days stored on the server** (chosen —
   the person approved the design and asked for a yearly anniversary). One
   pure function decides what today celebrates; one background layer draws a
   look; one banner row shows the greetings. Family days are a small list in
   the family's settings, so they reach every kiosk and survive an app
   reinstall.
2. Family days in the kiosk's own display settings (stored on the tablet).
   Less work, but lost if the app's data is cleared and not shared with a
   second screen; rejected.
3. Mark a calendar event as a celebration (a keyword in its title). No new
   settings, but it couples the decoration to how an event is named and
   would need a calendar entry every year; rejected.

## How it behaves (decided)

- What today celebrates, in order of whose look plays when several fall on one
  day: family day, birthday, New Year, Halloween, Christmas snow. Only one look
  plays at a time; every banner that applies shows, in that same order.
- A family day on 29 February is celebrated on 28 February in other years.
- The banner row sits at the top of the page content, above the "next up"
  banner, and is part of the page (it scrolls with it, takes no touches).
- With a photo background, the layer sits above the photos and below the
  panels.

## Calls left to the builder (marked as the designer's calls)

- Exact shapes, colours, counts (≤ 30), speeds and sizes of each look.
- The emoji or small SVG that accompanies each banner.
- Limits on family days: at most 20; a name of 1–60 characters after trimming.
- The Settings card's layout (list plus an add row, parents only, hidden in the
  demo build like the time-zone card).
