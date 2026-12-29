// Run: node --test tests/*.test.mjs
// Adding a pasted plan only adds, and a plan with a mistake changes nothing. All data is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, readText } from "./fake-page.mjs";

const html = readText(new URL("../Workout_Tracker.html", import.meta.url));
const scripts = [html.match(/<script>\n([\s\S]*?)<\/script>/)[1]];
const LIB = "exercise-library", TPL = "workout-templates";
const press = { id: "old", name: "Demo Press", muscleGroup: "Chest", usesWeight: true, sets: 5, reps: 5, weight: 100, restSets: 90, restNext: 60 };
const start = () => ({ profile: { name: "Demo" }, [LIB]: [press], [TPL]: [{ id: "t", name: "Kept", exerciseIds: ["old"] }], "workout-sessions": [] });
async function add(text, more = {}) {
  const page = openPage({ html, scripts, saved: start(), ...more }); await page.settle();
  const before = JSON.stringify([...page.store]);
  await page.openView("settings"); page.$("wt-plan-input").value = text; await page.click("wt-plan-btn");
  return { page, same: before === JSON.stringify([...page.store]) };
}
const PLAN = "# Day A\ndemo press | Legs | 9x9\nDemo Leg | Legs | 3x12 | rest 90 | steady | note: <b>slow</b>\nDemo Hold | Core | 2x1 | no weight\n\n# kept\nOther | 1x1";

test("a plan adds templates and new exercises, and leaves the old ones alone", async () => {
  const { page } = await add(PLAN), lib = page.read(LIB), tpl = page.read(TPL);
  assert.deepEqual(lib[0], press); assert.deepEqual(tpl[0], start()[TPL][0]);
  assert.deepEqual(lib.slice(1).map(e => [e.name, e.muscleGroup, e.sets, e.reps, e.restSets, e.usesWeight, !!e.steady]), [["Demo Leg", "Legs", 3, 12, 90, true, true], ["Demo Hold", "Core", 2, 1, 60, false, false]]);
  assert.deepEqual(tpl.slice(1).map(t => [t.name, t.exerciseIds]), [["Day A", ["old", lib[1].id, lib[2].id]]]);
  assert.match(page.asked[0], /1 template and 2 new exercises.*Skipping ones you have: kept/);
});
test("a mistake, a no, or a failed save changes nothing", async () => {
  for (const bad of ["", "Demo | 3x10", "# A", "# A\nDemo | Legs", "# A\nDemo | 3x10 | heavy", "#"]) assert.ok((await add(bad)).same, bad);
  assert.ok((await add(PLAN, { confirm: () => false })).same);
  assert.ok((await add(PLAN, { failOn: (op, key) => key === TPL })).same);
});
test("a steady exercise gets no push to add weight, and its note is shown as text", async () => {
  for (const steady of [true, false]) {
    const saved = { ...start(), [LIB]: [{ ...press, steady, note: "<b>slow</b>" }], "active-session": { id: "a", date: new Date().toISOString(), exercises: [{ libId: "old", name: "Demo Press", usesWeight: true, targetReps: 5, targetWeight: 100, restSets: 60, restNext: 60, sets: [{ reps: 5, weight: 100, done: true }] }] } };
    const page = openPage({ html, scripts, saved }); await page.settle();
    const seen = page.$("wt-view").innerHTML;
    assert.equal(/next time/.test(seen), !steady); assert.ok(seen.includes("&lt;b&gt;slow&lt;/b&gt;"));
  }
});
