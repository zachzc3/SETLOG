# SETLOG

A personal workout logging app built around one gym, one set of equipment, and real training goals — not a generic template. Started as a Claude artifact; this repo lets it also run standalone (e.g. GitHub Pages).

## Run it

Just open `Workout_Tracker.html` in a browser — no build step, no dependencies. Data is saved to that browser's `localStorage` when run outside Claude (see `Workout_App_Technical_Reference.md` for how the storage shim works).

## Features

- Exercise library grouped by muscle group, with day tags (Push/Pull/Legs/Cardio)
- Live workout logging: sets, reps, weight (editable ahead of time, auto-fills forward), warm-up sets, plate calculator
- Inline rest timer (editable, manual start), elapsed session timer
- Workout templates, personal record tracking, reorderable exercises
- Cardio mode (duration/distance) alongside strength exercises
- Progress charts, full history, text-based backup/restore
- **Body card on Progress**: weight, waist, steps and blood pressure from [Coach](https://zachzc3.github.io/zach-personal/coach/), when both are opened in the same browser. SETLOG only reads this data and never puts it in cloud sync or backups.
- Bodyweight exercises use Coach's 7-day average weight from around the workout date. If there was no weigh-in in the 30 days before, they use the weight typed in Settings.
- Optional AI-generated routines (needs your own Anthropic API key when run outside Claude — see Settings)

## Docs

- [`Workout_App_Project_Brief.md`](Workout_App_Project_Brief.md) — vision, roadmap, decision log
- [`Workout_App_Technical_Reference.md`](Workout_App_Technical_Reference.md) — architecture, data schemas, feature internals

Personal project — not affiliated with or a replacement recommendation against any commercial fitness app.

## Credits

- Exercise drawings: [Everkinetic](https://github.com/everkinetic/data), CC BY-SA 4.0 (files in `img/everkinetic/`).
- Muscle map shapes: [react-body-highlighter](https://github.com/giavinh79/react-body-highlighter), MIT License, Copyright (c) 2020 GV79.
