# Calendar zoom: month → week → day

Date: 2026-11-30 · Status: draft for approval

## Intent

The Calendar should feel like one map seen at three zoom levels, not three separate screens. It opens on the **month**. Pinching in (or zooming in on a computer) moves to the **week** under your fingers, and pinching in again moves to that **day**. Zooming out goes back the same way.

The owner cares about two things most:

1. **Zooming feels smooth.** The calendar follows your fingers and settles with a spring, with no jank and no flash of blank content.
2. **No level feels cramped.** Each level is laid out for its own zoom level, especially on a phone.

## Goals

- Pinch to zoom on touch screens. On a computer: trackpad pinch, Ctrl + mouse wheel, and the `+` / `-` keys.
- Live follow: while pinching, the current view scales with your fingers around the point between them.
- On release, either spring back to the current level or settle into the next level with a morph. The target week or day grows out of the spot you aimed at, and zooming out shrinks back into it.
- Calendar always opens on Month when you arrive on the tab.
- Give each level more room (see "Making each level roomy").

## Non-goals

- No new zoom levels such as year or agenda.
- No redesign of the event dialog, the colours, or the plum theme.
- No drag-to-reschedule.

## Anti-goals (a failure even if it technically works)

- Pinching on the calendar zooms the whole web page instead of the calendar.
- The gesture stutters or redraws mid-pinch on a mid-range phone.
- An existing feature stops working: the Day / Week / Month buttons, prev / Today / next, tapping a day number, tapping empty space to add an event, friends' shared chips, diary rings, or the Schedule tab.
- Vertical scrolling of the week or day timeline breaks or feels sticky.

## Constraints

- Plain ES modules, no build step and no dependencies (the app is served as static files).
- `render()` in `js/router.js` rebuilds `#main` with `innerHTML`, so gesture state has to live outside the rendered markup and survive re-renders.
- Use the existing motion tokens in `css/motion.css` (`--spring`, `--ease-out`, `--dur-screen` and the others) and respect `prefers-reduced-motion`.
- Never turn off browser zoom for the whole page (accessibility). Only the calendar surface claims the pinch gesture.
- `tlV()` is shared with the Schedule tab. Layout changes there apply to both, and that is intended.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | **Snap and morph.** Nothing moves until a threshold is crossed, then the next level morphs in from the anchor. | Simplest. Smooth, but feels like a jump rather than holding the calendar. |
| **B** | **Follow fingers, then settle.** Live `transform: scale` during the gesture, then spring back or commit with A's morph. | **Chosen by the owner.** About a third more work. Text may look slightly soft mid-gesture. |
| C | Fade between views when a pinch is detected. | Dropped: doesn't feel like zooming. |

## How it works

### Levels and the anchor date

The levels are ordered `month(0) → week(1) → day(2)`.

- **Zooming in:** the anchor is the date under the gesture's centre point. In Month, that's the `.cell[data-date]` under the point, and you go to its week. In Week, it's the `.col` or header button under the point, and you go to that day. If nothing is under the point, use `C.d`.
- **Zooming out:** Day goes to the week containing `C.d`. Week goes to the month containing `C.d`.
- After committing, set `C.d` to the anchor date and `C.view` to the new level (the same state the buttons set today), then call `render()`.
- At Day, zooming in further and at Month, zooming out further rubber-bands (resists, then springs back).

### Gesture input (new module `js/ui/zoom.js`)

- **Touch:** Pointer Events. Two active pointers on the calendar surface start a pinch. The scale is the current finger distance divided by the starting distance, and the origin is the midpoint between the fingers.
- **iOS Safari:** also `preventDefault` on `gesturestart` / `gesturechange` while on the calendar surface, because iOS doesn't fully respect `touch-action`.
- **Trackpad pinch and Ctrl + wheel:** these arrive as `wheel` events with `ctrlKey`. Accumulate `exp(-deltaY * k)` into the scale and treat the gesture as released after about 140 ms with no wheel events.
- **Keys:** `+` / `=` zooms in and `-` zooms out when the Calendar is showing and focus isn't in a text field. These commit straight away using the morph, anchored on `C.d`.
- The calendar surface gets `touch-action: pan-x pan-y`, so one-finger scrolling still works and the browser doesn't take over the pinch.

### Live phase

- The live scale is applied as `transform: scale(s)` with the gesture point as the origin, on a wrapper around `.month` / `.tl`. The wrapper is promoted with `will-change: transform` only while a gesture is running.
- No re-render happens during the gesture.
- Rubber band: past the limits, extra stretch is reduced (for example `1 + (s-1)*0.35` beyond the limit), so it feels like resistance.

### Release: commit or spring back

- **Commit** if the scale is ≥ 1.35 (in) or ≤ 0.75 (out), or if the last 80 ms moved fast in one direction (a flick). Otherwise spring back to scale 1 with `--spring` over `--dur-spring`.
- The thresholds are constants in `zoom.js` so they can be tuned after trying it on a device.

### Commit morph

1. Measure the anchor element's rectangle in the old view.
2. Clone the old view as a frozen overlay (`position: absolute`, `pointer-events: none`), keeping its current live transform.
3. Render the new level normally underneath.
4. **Zooming in:** the new view starts transformed so the whole of it fits inside the anchor's rectangle, then animates to its normal size over `--dur-screen` with `--ease-out`. The old overlay keeps scaling up around the anchor and fades out.
5. **Zooming out:** the reverse. The new view starts scaled up so the anchor's spot fills the screen, then shrinks to its normal size while the old overlay shrinks into the anchor's spot and fades.
6. Remove the overlay when the animation ends. Only `transform` and `opacity` animate.

The existing prev / next slide (`data-cal-dir`) stays as it is. Clicking the Day / Week / Month buttons uses the same morph, anchored on `C.d`, so zooming always looks the same however it's triggered.

**Reduced motion:** no live scaling. Releasing past the threshold swaps levels with a short crossfade.

### Pure logic (unit-tested)

`js/core/calzoom.js` holds pure functions: `nextLevel(level, dir)`, `anchorTarget(level, dir, anchorDate)` returning `{view, date}`, `decide(scale, velocity)` returning `'in' | 'out' | 'back'`, and `rubber(s)`. Tests go in `tests/calzoom.test.mjs`.

## Making each level roomy

**Month**

- Show **5 rows** when the month fits in 5 weeks, and only use 6 when it needs them (today it always shows 42 cells).
- The grid fills the space available below the header (`height: calc(100dvh - header)`, rows `1fr`, with a minimum per row) instead of fixed 112 px / 70 px rows.
- Phone: keep the coloured dots, but give them a fixed 2 × 3 slot area with "+n" after 5. Make the day number bigger (15 px) and use the extra row height as padding.
- Desktop: chips stay. Up to 3, or 4 when the row is tall enough, then "+n more".

**Week**

- Phone: drop the 640 px minimum width and horizontal scroll. Seven columns fit the screen width, and event blocks show the title only (time hidden, 11 px, colour bar kept). Hour labels shorten to "9a".
- Desktop: unchanged apart from a little more padding inside event blocks.

**Day**

- Hour rows go from 48 px to 64 px, and blocks show title, time and category. The hour height becomes one constant (`HOUR_PX`) used by `tlV()` and by the click-to-add handler in `js/controller.js`, which currently hard-codes 48.
- Week keeps 48 px rows so the whole working day stays visible.

**Header**

- Phone: title on one line, with the Day / Week / Month buttons and prev / Today / next on a second line. The Day / Week / Month buttons also act as the "where am I" indicator during a pinch (the target level lights up once you're past the threshold).

## Files touched

- New: `js/ui/zoom.js` (gesture and morph), `js/core/calzoom.js` (pure logic), `tests/calzoom.test.mjs`.
- `js/features/calendar.js`: wrapper element, 5/6-row month, `HOUR_PX`, phone week density.
- `js/router.js`: always open on Month when entering the Calendar, and attach zoom after rendering the calendar.
- `js/controller.js`: use `HOUR_PX` in click-to-add, and route the Day / Week / Month buttons through the morph.
- CSS: `css/components.css`, `css/responsive.css` and `css/motion.css` (the morph and live-scale rules).

## Calls made by the builder (owner to check)

- Opening the Calendar always starts on Month, even if you last left it on Week.
- Commit thresholds of 1.35× in and 0.75× out, plus flick detection.
- `+` / `-` keys and Ctrl + wheel count as zoom on desktop.
- The phone week fits the screen width (no sideways scroll), shows titles only, and this also applies to the Schedule tab's week.
- Day view gets taller hour rows (64 px), and Week stays at 48 px.
- Month shows 5 rows when possible.

## Left to the builder

The exact rubber-band curve, flick velocity, overlay clean-up details, and fine spacing values within the tokens above.
