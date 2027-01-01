# SETLOG

A personal workout logging app built around one gym, one set of equipment, and real training goals — not a generic template. Started as a Claude artifact; this repo lets it also run standalone (e.g. GitHub Pages).

## Run it

Just open `Workout_Tracker.html` in a browser — no build step, no dependencies. On the web, https://zachzc3.github.io/SETLOG/ opens it (`index.html` only redirects there). Data is saved to that browser's `localStorage` when run outside Claude, and copied to your other devices if you sign in ([Fitness](https://github.com/zachzc3/zach-personal/tree/main/fitness)) (see `Workout_App_Technical_Reference.md` for how the storage shim works).

## Features

- Exercise library grouped by muscle group, with day tags (Push/Pull/Legs/Cardio)
- Live workout logging: sets, reps, weight (editable ahead of time, auto-fills forward), warm-up sets, plate calculator
- Inline rest timer (editable, manual start), elapsed session timer
- Start screen with a muscle map of the last 7 days. Colors follow gym plates everywhere: red is push, blue is pull, yellow is legs, green is core, and steel is cardio or anything else
- **Add a plan** (Settings): paste workouts as text to add them as templates, one `Name | Group | 3x10 | rest 90 | no weight | steady | note: ...` per line under a `# Template name`. It only adds. `steady` turns off the "try more weight" hint for that exercise, and a note shows while you train
- **Weekly plan**: pick a template for each weekday under This week on the start screen. Today's workout gets its own button here and on [Today](https://zachzc3.github.io/zach-personal/fitness/). A planned workout counts as done when its template was finished on any day that week (Monday to Sunday), or when any other workout was done on its day. The dates are worked out by `plan.js` in zach-personal
- Workout templates, personal record tracking, reorderable exercises
- Cardio mode (duration/distance) alongside strength exercises
- Progress charts, full history, text-based backup/restore
- **Body view on Progress (`#body`)**: weight, steps, blood pressure, waist, body fat, calories eaten and the last workout on one screen, with a chart for each. The data is shared with [Coach](https://zachzc3.github.io/zach-personal/coach/) and [MacroScale](https://zachzc3.github.io/zach-personal/macro-tracker/) when they are opened in the same browser.
- **Add Today's Numbers**: saves weight, blood pressure, pulse and waist into Coach's data (`coach_v1`), so they appear in all three. Scale and Garmin files are still added in Coach. Body data isn't part of SETLOG's own backup file; use Coach's backup button.
- **Marked days**: a day marked on [Fitness Trends](https://zachzc3.github.io/zach-personal/fitness/trends.html), such as an injury, shows as a line on the Progress charts. In the charts with a bar for each workout, it sits between the last workout up to that day and the first one after. The marks are read from `coach_v1` and drawn by `marks.js` in zach-personal.
- Bodyweight exercises use Coach's 7-day average weight from around the workout date. If there was no weigh-in in the 30 days before, they use the weight typed in Settings.
- Optional AI-generated routines (needs your own Anthropic API key when run outside Claude — see Settings; the key is kept only until the page closes)

## If a save fails

Finishing a workout writes it to History first and clears the open copy after. If History can't be written, the workout stays open with a message that offers **Try again** and **Download a copy**. A reload or double tap doesn't save it twice. A restore or reset that fails puts the old data back, or says so if it couldn't.

## Tests

`node --test tests/*.test.mjs` runs the page's own code with made-up data and no network. `tests/fake-page.mjs` is the stand-in browser, and zach-personal has a copy of it.

## Docs

- [`Workout_App_Project_Brief.md`](Workout_App_Project_Brief.md) — vision, roadmap, decision log
- [`Workout_App_Technical_Reference.md`](Workout_App_Technical_Reference.md) — architecture, data schemas, feature internals

Personal project — not affiliated with or a replacement recommendation against any commercial fitness app.

## Credits

- Exercise drawings: [Everkinetic](https://github.com/everkinetic/data), CC BY-SA 4.0 (files in `img/everkinetic/`).
- Muscle map shapes: [react-body-highlighter](https://github.com/giavinh79/react-body-highlighter), MIT License, Copyright (c) 2020 GV79.
