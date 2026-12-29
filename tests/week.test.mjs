// Run: node --test tests/*.test.mjs
// The weekly plan on the start screen, with a stand-in for plan.js, which lives in zach-personal. All data is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, readText } from "./fake-page.mjs";

const html = readText(new URL("../Workout_Tracker.html", import.meta.url)), app = html.match(/<script>\n([\s\S]*?)<\/script>/)[1];
const stub = `window.FitPlan = { ORDER: [1], dayName: () => "Mon", daysOf: t => t.days || [], on: (l, d) => l.find(t => (t.days || []).includes(d)) || null, say: () => "SAID",
  week: l => { const tpl = l.find(t => t.days); if (!tpl) return null; const day = { d: 1, tpl, done: false }; return { days: [day], today: day }; },
  assign: (l, p) => l.map(t => ({ ...t, days: p[1] === t.id ? [1] : undefined })) };`;
const TPL = "workout-templates", ex = { id: "e", name: "Demo Press", muscleGroup: "Chest", usesWeight: true, sets: 3, reps: 5, weight: 100, restSets: 60, restNext: 60 };
const saved = days => ({ profile: { name: "Demo" }, "exercise-library": [ex], [TPL]: [{ id: "t", name: "Day <A>", exerciseIds: ["e"], ...(days && { days }) }], "workout-sessions": [] });
const open = async (more, scripts = [stub, app]) => { const p = openPage({ html, scripts, saved: saved([1]), ...more }); await p.settle(); return p; };

test("today's workout gets a button that starts it", async () => {
  const p = await open(); assert.match(p.$("wt-due-btn") && p.$("wt-view").innerHTML, /Start Day &lt;A&gt;[\s\S]*SAID/);
  await p.click("wt-due-btn"); assert.equal(p.read("active-session").templateId, "t");
});
test("without plan.js the start screen still works", async () => {
  const p = await open({}, [app]); assert.ok(!p.$("wt-due-btn") && !p.$("wt-plan-edit")); assert.match(p.$("wt-view").innerHTML, /Templates/);
});
test("a link starts its template, and never replaces an open workout", async () => {
  const p = await open({ hash: "#start=t" }); assert.equal(p.read("active-session").templateId, "t"); assert.equal(p.window.location.hash, "");
  const busy = { ...saved([1]), "active-session": { id: "x", date: new Date().toISOString(), exercises: [] } };
  assert.equal((await open({ hash: "#start=t", saved: busy })).read("active-session").id, "x");
  for (const hash of ["#start=gone", "#start=%E0"]) assert.equal((await open({ hash })).read("active-session"), null);
});
test("the plan saves, and a failed save keeps the old one", async () => {
  for (const fail of [false, true]) {
    const p = await open({ hash: "#plan", saved: saved(), failOn: (op, key) => fail && key === TPL });
    p.$("wt-day-1").value = "t"; await p.click("wt-week-save");
    assert.deepEqual(p.read(TPL)[0].days, fail ? undefined : [1]); assert.equal(!!p.$("wt-due-btn"), !fail);
  }
});
test("editing a template keeps its days", () => assert.match(app, /templates\[idx\] = \{ \.\.\.templates\[idx\], name, exerciseIds \}/));
