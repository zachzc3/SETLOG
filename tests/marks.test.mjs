// Run: node --test tests/*.test.mjs
// Marked days on the Progress charts. All data is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, readText } from "./fake-page.mjs";

const html = readText(new URL("../Workout_Tracker.html", import.meta.url)), app = html.match(/<script>\n([\s\S]*?)<\/script>/)[1].replace('let progressMode = "body"', 'let progressMode = "workouts"');
// Stands in for marks.js, which lives in zach-personal: it reports where each line would go
const stub = `window.FitMarks = { lines: (c, b) => (c?.events || []).map(e => [e.day, b.at(e.day)]).filter(([, x]) => x != null).map(([d, x]) => "[" + d + "@" + Math.round(x) + "]").join("") };`;
const workout = (id, day) => ({ id, date: `${day}T17:00:00`, finishedAt: `${day}T18:00:00`, exercises: [{ name: "Demo", usesWeight: true, sets: [{ done: true, reps: 5, weight: 100 }] }] });
const saved = days => ({ "workout-sessions": [workout("d", "2026-03-20"), workout("c", "2026-03-10"), workout("b", "2026-03-04"), workout("a", "2026-03-01")], coach_v1: { events: days.map(day => ({ day, name: "Demo" })) } });
const progress = async (data, scripts) => { const p = openPage({ html, scripts, saved: data }); await p.settle(); await p.openView("progress"); let seen = p.$("wt-view").innerHTML; if (!/Weight Moved/.test(seen)) throw new Error("the workout charts aren't showing"); return seen; };

test("the line goes between workouts, after one on the same day, and only inside the chart", async () => {
  const seen = await progress(saved(["2026-02-01", "2026-03-04", "2026-03-15", "2026-04-01"]), [stub, app]);
  assert.equal(seen.split("[2026-03-04@156]").length - 1, 3); assert.equal(seen.split("[2026-03-15@215]").length - 1, 3);
  assert.doesNotMatch(seen, /\[2026-02-01|\[2026-04-01/);
});
test("without marks.js the charts still show", async () => { assert.match(await progress(saved(["2026-03-04"]), [app]), /Top Set Weight/); });
