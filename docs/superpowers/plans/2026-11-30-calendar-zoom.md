# Calendar Zoom Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pinch / Ctrl + wheel / `+` `-` zoom between Month, Week and Day in the Calendar. The view follows your fingers live and settles with a morph, and each level gets a roomier layout.

**Architecture:** Pure level, threshold and anchor logic lives in `js/core/calzoom.js` (unit-tested). DOM gesture capture, live scaling and the commit morph live in `js/ui/zoom.js`, bound once at startup with document-level listeners, so it survives `innerHTML` re-renders. `calendar.js` renders a `.cal-zoom` wrapper around `.month` / `.tl` and gets density tweaks.

**Tech Stack:** Vanilla ES modules, Pointer Events, Web Animations API (`el.animate`), CSS. Tests use `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-calendar-zoom-design.md`

## Global Constraints

- No build step, no new dependencies.
- Animate only `transform` and `opacity`. Use the motion tokens: `--spring`, `--ease-out`, `--dur-screen` (380ms), `--dur-spring` (520ms).
- Commit thresholds: scale ≥ 1.35 means in, ≤ 0.75 means out. Wheel gesture ends after 140 ms idle.
- Never disable page zoom globally. Only `.cal-zoom` claims the pinch (`touch-action: pan-x pan-y`).
- `prefers-reduced-motion`: no live scale; commit with a crossfade.
- Add every new JS file to `SHELL` in `service-worker.js` and bump `VERSION`.

## Review Focus

1. A single-finger vertical scroll inside the week or day timeline must still scroll, not start a zoom.
2. A pinch that starts on an event chip or block must not open the event dialog when the fingers lift.
3. Pressing `+` / `-` while typing in an input, textarea or the event dialog must not zoom.
4. Re-rendering mid-gesture (a sync tick every ~30 s, or friends refreshing) must not leave a stuck transform or orphaned overlay.
5. The Schedule tab (which shares `tlV`) must not pinch-zoom, and its day/week must still render and click-to-add at the right hour.

---

### Task 1: Pure zoom logic

**Files:**
- Create: `js/core/calzoom.js`
- Test: `tests/calzoom.test.mjs`

**Interfaces:**
- Produces:
  - `LEVELS = ['month','week','day']`
  - `nextLevel(view: string, dir: 1|-1) => string|null` (null at the edges)
  - `zoomTarget(view, dir, anchor: Date) => {view, date: Date}|null`. Zooming in from month to week uses date = anchor. Week to day uses anchor. Day to week and week to month keep the anchor date.
  - `decide(scale: number, velocity: number) => 'in'|'out'|'back'`, where velocity is scale change per ms over the last 80 ms. A flick is `|velocity| > 0.004`, in its direction.
  - `rubber(scale: number, canIn: boolean, canOut: boolean) => number`. Beyond a disallowed direction, use `1 + (s-1)*0.35` (or `1 - (1-s)*0.35`).
  - `monthRows(year: number, month0: number) => 5|6`, counted from the Monday on or before the 1st.
  - `HOUR_PX = {day: 64, week: 48}`

- [ ] **Step 1: Write failing tests** in `tests/calzoom.test.mjs`:
  - `nextLevel('month',1)==='week'`, `nextLevel('day',1)===null`, `nextLevel('month',-1)===null`, `nextLevel('day',-1)==='week'`
  - `zoomTarget('week',1,new Date(2026,10,18))` gives `{view:'day'}` with date `2026-11-18` (check with `ymd`)
  - `decide(1.4,0)==='in'`, `decide(0.7,0)==='out'`, `decide(1.1,0)==='back'`, `decide(1.1,0.006)==='in'`, `decide(0.95,-0.006)==='out'`
  - `rubber(1.5,false,true)` is between 1 and 1.5 and equals `1.175`. `rubber(1.5,true,true)===1.5`
  - `monthRows(2026,1)===5` (Feb 2026 starts on a Sunday). `monthRows(2026,5)===5` (June 2026, starting Monday). `monthRows(2026,7)===6` (Aug 2026, starting Saturday, 31 days)
- [ ] **Step 2:** Run `npm test` and expect it to FAIL on the missing module.
- [ ] **Step 3:** Implement `js/core/calzoom.js` (imports `addD`, `mon` from `./utils.js` for `monthRows`).
- [ ] **Step 4:** Run `npm test` and expect it to PASS (55 existing tests plus the new ones).
- [ ] **Step 5:** Commit with the message `Add pure calendar zoom logic`.

### Task 2: Roomier calendar layouts

**Files:**
- Modify: `js/features/calendar.js` (`calView`, `monthV`, `tlV`)
- Modify: `js/controller.js:13` (click-to-add hour math)
- Modify: `js/router.js` (`render`: entering the calendar sets `C.view='month'`)
- Modify: `css/components.css`, `css/responsive.css`, `css/theme.css` (only as needed)

**Interfaces:**
- Consumes: `monthRows`, `HOUR_PX` from Task 1.
- Produces:
  - `calView()` wraps the grid in `<div class="cal-zoom" data-level="${C.view}">…</div>`.
  - `tlV(days)` sets `--hour:${px}px` on `.tl` and `data-hour="${px}"` on each `.col`, with `px = days.length===1 ? HOUR_PX.day : HOUR_PX.week`.
  - The phone week adds the class `fit` to `.tl.wk`.

- [ ] **Step 1:** `monthV` renders `monthRows(y,m)*7` cells instead of 42. `.month` uses `grid-template-rows:auto repeat(var(--rows),minmax(var(--rowmin),1fr))` with `--rows` set inline, and `min-height:calc(100dvh - 260px)`. `--rowmin` is 96px on desktop and 64px on phone. Desktop chips: show 3, or 4 if `--rows` is 5.
- [ ] **Step 2:** On phone (≤700px), month dots sit in a fixed 3-column dot area, with `+n` after 5. The day number `.n` is 15px.
- [ ] **Step 3:** `tlV` replaces every hard-coded `48` with the per-view `px`: block `top` and `height`, the `.now` line, and hour row heights via `var(--hour)` in CSS. In the day view, blocks show the title, then time and category.
- [ ] **Step 4:** On phone, remove `.tl.wk>*{min-width:640px}`. The week fits the screen width, block times are hidden (`.tl.wk .blk span{display:none}` at ≤700px), the font is 11px, and hour labels are short (`9a`). Render both the full and short label, toggled in CSS.
- [ ] **Step 5:** In `controller.js`, click-to-add uses `+c.dataset.hour||48` instead of `48`.
- [ ] **Step 6:** In `router.js`, when entering the calendar, always set `C.view='month'` (drop `C.cv||`). Keep `C.cv` writes harmless or remove them.
- [ ] **Step 7:** Run `npm test` (all pass). Then `npm start`, and in the browser pane check month, week and day at desktop width and at the mobile preset: no horizontal scroll, the month fills the height, and clicking an empty day-view slot at 2pm opens the dialog with a 14:00 start.
- [ ] **Step 8:** Commit with the message `Give calendar month, week and day more room`.

### Task 3: Gesture and morph engine

**Files:**
- Create: `js/ui/zoom.js`
- Modify: `js/app.js` (call `bindCalZoom()`)
- Modify: `js/controller.js` (route `data-cv` button clicks through `zoomTo`)
- Modify: `css/motion.css` (zoom rules, reduced-motion branch)
- Modify: `service-worker.js` (add `./js/core/calzoom.js` and `./js/ui/zoom.js`, bump `VERSION` to `w2d-v12`)

**Interfaces:**
- Consumes: Task 1 functions, the `.cal-zoom` wrapper from Task 2, `C` from `features/calendar.js`, `render` from `router.js`.
- Produces:
  - `bindCalZoom(): void`
  - `zoomTo(view: string, anchor: Date, origin?: {x,y}): void`. Morphs from the current view to `view` and updates `C`.

**Behaviour (decisions the implementer can't infer):**
- Listen on `document` with `{passive:false}` where needed. Act only when the event target is inside `.cal-zoom` and `document.body.dataset.view==='calendar'`. This also keeps the Schedule tab out of it.
- **Touch:** track pointers in a Map. A second `pointerdown` starts a gesture: record the starting distance and midpoint, call `setPointerCapture` on both, and add the `zooming` class to `.cal-zoom`. `pointermove` sets `s = rubber(dist/startDist, canIn, canOut)` and applies `transform: scale(s)` with `transform-origin` at the midpoint relative to `.cal-zoom`'s box. Keep the last ~80 ms of `(t, s)` samples for velocity. Releasing either pointer ends the gesture.
- After any gesture with two fingers, swallow the next `click` (capture phase, once, within 400 ms). This stops a pinch that started on a chip from opening a dialog.
- iOS: `gesturestart`, `gesturechange` and `gestureend` each call `preventDefault` when the target is inside `.cal-zoom`.
- **Wheel:** a `wheel` event with `ctrlKey` calls `preventDefault`, then `s *= Math.exp(-e.deltaY*0.01)`. The origin is the cursor. End after 140 ms idle.
- **End:** run `decide(s, v)`. For `'back'`, animate the transform back to `scale(1)` over `--dur-spring` with `--spring`, then clear it. Otherwise find the anchor with `document.elementFromPoint(origin)`, then `.closest('[data-date],[data-day]')`. Read the date from `dataset.date || dataset.day`, falling back to `C.d`. Then call `zoomTo(target.view, target.date, origin)`.
- **`zoomTo`:**
  1. Find `anchorRect`: the old anchor element's rect, or the `.cal-zoom` rect if there isn't one.
  2. Clone `.cal-zoom` and position it `fixed` at its own rect, with its current transform, `pointer-events:none`, in `document.body`.
  3. Set `C.d`, `C.view` and `Router.calDir=null`, then call `render()`.
  4. Zooming in: the new `.cal-zoom` animates from a transform that maps its rect into `anchorRect` (translate + scale) to `none`, over `--dur-screen` with `--ease-out`. The clone animates to `scale(rect.w/anchorRect.w)` around the anchor centre, and opacity goes to 0.
  5. Zooming out: the mirror of that.
  6. Remove the clone on `finish`, or on the next `render`, whichever comes first.
  7. Reduced motion: no transforms, only a 180 ms opacity crossfade.
- **Keys:** `+` or `=` calls `zoomTo(nextLevel(C.view,1), C.d)`, and `-` zooms out. Skip when `e.target` is inside `input, textarea, select, [contenteditable], dialog`, or when a modifier other than Shift is held.
- **Stuck state:** at the start of every gesture or `zoomTo`, remove any existing `.cal-zoom-ghost` and clear inline transforms.
- **CSS:** `.cal-zoom{touch-action:pan-x pan-y;transform-origin:0 0}`, `.cal-zoom.zooming{will-change:transform}`, and `.cal-zoom-ghost{position:fixed;z-index:5;pointer-events:none;margin:0}`. The Day / Week / Month button for the target level gets `data-preview` while past the threshold during a gesture, and is styled like the hover state.

- [ ] **Step 1:** Implement `js/ui/zoom.js` as above and call `bindCalZoom()` in `app.js`, next to the other `bind*` calls.
- [ ] **Step 2:** In `controller.js`, the `d.cv` branch calls `zoomTo(d.cv, C.d)` when the level changes, instead of `render()`.
- [ ] **Step 3:** Update the motion CSS and service worker.
- [ ] **Step 4:** Run `npm test` (all pass).
- [ ] **Step 5:** Browser check with `npm start` (each item below must be observed):
  - Ctrl + wheel over a month cell: live scale, then commit to that week. Zoom again to reach the day. Zoom out back to the month.
  - A small Ctrl + wheel tick springs back.
  - `+` and `-` work, but typing `+` in the event dialog's title doesn't zoom.
  - Button clicks morph.
  - At the mobile preset, one-finger vertical scroll in the day view still scrolls.
  - The Schedule tab doesn't zoom, and its day click-to-add still works.
  - Reduced motion (`prefers-reduced-motion` emulated by toggling a `@media` override in devtools) crossfades.
  - No console errors.
- [ ] **Step 6:** Commit with the message `Add pinch and wheel zoom between calendar levels`.

### Task 4: Docs

- [ ] **Step 1:** In the README "Design and navigation" section, add one bullet on Calendar zoom (pinch, Ctrl + wheel, `+` / `-`; opens on Month).
- [ ] **Step 2:** Commit with the message `Document calendar zoom`.
