# Design system

The page is the clock sign a shopkeeper hangs on the door: *back at 4:30*. A visitor wanted something else and landed here, so the page answers three questions and gets out of the way: **what** is happening, **when** it ends, **where** to go meanwhile. The clock answers "when" at a glance. The type answers the rest.

## Principles

1. **One bold object.** The dial is the only loud thing on the page. Everything around it is quiet type.
2. **The clock tells the truth.** Its hands are set to your ETA in the visitor's time. The colored sector is the real gap between now and then on the hour scale, so it shrinks as the wait does. With no ETA there's nothing to set the hands to, so they turn slowly.
3. **Color means state.** Signal yellow while you work, orange when you overrun, green when you're back. It shows in three places only: the dial, the lamp by the site name, and the overdue caption.
4. **Two typefaces, each with a job.** A DIN-style signage face for the headline, the site name and the countdown. The platform UI face for reading.
5. **Motion answers events.** The clock sets itself once on load, sends out a ring each time the page checks your site, and swings its hands into a check mark when you're back. Without an ETA, the slowly turning hands are the only ambient motion. All of it is off under `prefers-reduced-motion`.
6. **Zero dependencies.** No fonts, scripts, or images from the network. The page cannot break while the site is down.

## Tokens

All tokens live in `:root` in `index.html`. Theme colors are defined once with `light-dark(light, dark)`. Browsers without `light-dark()` get the light column and no theme toggle.

### Color

| Token        | Light     | Dark      | Use                                          |
|--------------|-----------|-----------|----------------------------------------------|
| `--paper`    | `#eeeff1` | `#18191c` | Page background, button text                 |
| `--ink`      | `#0d0e10` | `#f3f3f4` | Headline, body, button fill                  |
| `--muted`    | `#5d6168` | `#9da1a9` | Lead, state, captions                        |
| `--line`     | `#d3d5da` | `#303237` | Link underlines, toggle border               |
| `--late-ink` | `#b23c0a` | `#ff8a57` | Overdue caption (AA on paper)                |
| `--face`     | `#000`    | `#000`    | The dial, in both themes                     |
| `--rim`      | `#000`    | `#35373c` | Dial edge, so it holds on the dark page      |
| `--work`     | `#ffc400` |           | Signal yellow: sector and lamp, maintenance  |
| `--late`     | `#ff5c1a` |           | Signal orange: sector, lamp, favicon, overdue |
| `--up`       | `#10a957` |           | Signal green: dial face, lamp, favicon, back |

`--signal` points at the current state's color and is what the dial, lamp and ping use.

### Type

Display: Bahnschrift on Windows, DIN Alternate on Apple, then Franklin Gothic, Nimbus Sans Narrow, a condensed sans. Text: `system-ui`.

| Token     | Size       | Face, weight  | Use                                              |
|-----------|------------|---------------|--------------------------------------------------|
| `--t-sm`  | 15px       | text 400/500  | State, controls, captions, check line            |
| `--t-base`| 17px       | text 400      | Body. The site name uses it in the display face  |
| `--t-lg`  | 20px       | text 400      | Lead                                             |
| `--t-xl`  | 28px       | display 600   | Countdown, tabular figures                       |
| `--t-2xl` | 44 to 80px | display 600   | Headline, tracking -1.5%. Titles over 48 characters drop to 32 to 52px |

Apostrophes are set as `’` automatically, in custom titles too.

### Layout

- Two columns from 60rem: copy, actions and check line on the left, the clock on the right, both centered vertically.
- One column below that, with the clock between the lead and the actions.
- The dial is 18 to 28rem wide on desktop, and never more than 56vh, so a laptop screen doesn't scroll.

### Shape and motion

- Round wherever it echoes the clock: the dial, the pill button, the theme toggle. Nothing else has a radius.
- `--ease` `cubic-bezier(.2, .8, .2, 1)` for draws and fades. `--spring` `cubic-bezier(.3, 1.3, .5, 1)` for the hands: a small overshoot, like a real hand settling.
- Intro: the face rises (0.8s), the ticks draw clockwise (1.2s), the hands sweep from 12 to the ETA with one extra turn of the minute hand (1.5s), and the sector grows with them.
- Ping: a ring in the state color, 1.6s, on every check.
- Without an ETA, the minute hand turns once every 24s and the hour hand twelve times slower.

## The dial

- `viewBox="-120 -120 240 240"` puts the center at the origin, so every rotation and scale happens around (0, 0).
- Ticks are dashes on two circles with `pathLength` 60 and 12. The dash pattern starts between markers, so no seam shows, and the minute dots skip the hour positions.
- The sector is a circle whose stroke is as wide as its diameter, which draws a pie. With `pathLength="360"`, the dash length is the angle in degrees.
- The angles come from `dial()` in the core script and are covered by `test.mjs`. A wait longer than 12 hours can't be shown on a dial, so it gets no sector.
- Back online: the page reads the hands' current angles, freezes them, then turns them clockwise to -45° and 40°. The short hand and the long hand become a check mark while the face turns green.

## States

| State       | Signal | Header state         | Dial                                                   | Caption                                       |
|-------------|--------|----------------------|--------------------------------------------------------|-----------------------------------------------|
| Maintenance | yellow | Down for maintenance | Hands at the ETA, sector from now to the ETA. Without an ETA the hands turn | Back in about 1h 30m. Expected by 4:30 AM today, your time (India Standard Time). |
| Overdue     | orange | Running late         | Hands at the ETA, sector from the ETA to now           | Running behind by 20m, in `--late-ink`        |
| Back        | green  | Back online          | Green face, the hands form a check mark                | Hidden                                        |

The favicon follows: a black clock, an orange clock, then a green check. An ETA more than a day old is hidden, not shown as days late.

## Components

- **Header**: lamp, site name, state sentence (`role="status"`, announced when it changes). Theme toggle on the right, a half-filled circle labeled with the action it performs.
- **Headline and lead**: ink, then muted. Sentence case, ends with a period.
- **Clock and caption**: the dial is decorative (`aria-hidden`). The caption under it carries the same facts as text.
- **Actions**: one filled pill button ("Try again", then "Go to example.com"), then text links with leading icons. The button's icon turns while a check the visitor asked for is running.
- **Check line**: muted sentence that says what the page is doing and when it last did it, or that the visitor is offline.

## Writing

Sentence case. Plain verbs. Say what happens: "Try again", "Go to example.com", "Still down.", "You're offline." No apologies, no exclamation marks.
