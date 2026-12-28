// Run: node --test tests/*.test.mjs
// Saved text can never become part of the page, bad backups change nothing, and the API key isn't saved. All data is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, readText } from "./fake-page.mjs";

const html = readText(new URL("../Workout_Tracker.html", import.meta.url));
const scripts = [html.match(/<script>\n([\s\S]*?)<\/script>/)[1]];
const EVIL = `x"' onfocus=alert(1) autofocus><img src=x onerror=alert(1)>`, NAME = `Tom's “Big” <b>Press</b> & 卧推 💪`;
const open = async saved => { const page = openPage({ html, scripts, saved }); await page.settle(); return page; };
const everything = page => { const seen = []; const walk = el => { if (!el) return; seen.push(el.innerHTML || ""); el.children.forEach(walk); }; for (const id of ["wt-view", "wt-modal-root"]) walk(page.$(id)); return seen.join("\n"); };
const nasty = v => ({
  profile: { name: v, bodyweight: v },
  "exercise-library": [{ id: v, name: v, muscleGroup: v, day: v, mode: "strength", usesWeight: true, sets: v, reps: v, weight: v, restSets: v, restNext: v, videoUrl: v }, { id: `${v}2`, name: v, mode: "cardio", sets: v, durationMin: v, distanceMi: v, restSets: v, restNext: v }],
  "workout-templates": [{ id: v, name: v, exerciseIds: [v] }],
  "workout-sessions": [{ id: v, date: "2026-01-02T17:00:00.000Z", finishedAt: "2026-01-02T18:00:00.000Z", exercises: [{ libId: v, name: v, usesWeight: true, sets: [{ done: true, reps: v, weight: v, durationMin: v, distanceMi: v }] }, { name: v, mode: "cardio", sets: [{ done: true, durationMin: v, distanceMi: v }] }] }]
});
const active = v => ({ "active-session": { id: v, date: "2026-01-05T17:00:00.000Z", exercises: [{ libId: v, name: v, usesWeight: true, targetReps: v, targetWeight: v, restSets: v, restNext: v, sets: [{ reps: v, weight: v, done: true, isPR: true }, { reps: v, weight: v }] }, { name: v, mode: "cardio", targetDurationMin: v, targetDistanceMi: v, restSets: v, restNext: v, sets: [{ durationMin: v, distanceMi: v }] }] } });

test("saved text never becomes part of the page, on any view", async () => {
  for (const extra of [{}, active(EVIL)]) {
    const page = await open({ ...nasty(EVIL), ...extra });
    let seen = everything(page);
    for (const view of ["exercises", "history", "progress", "settings", "workout"]) { await page.openView(view); seen += everything(page); }
    assert.ok(seen.includes("&lt;img src=x"), "the text is shown as text");
    assert.doesNotMatch(seen, /<img src=x|" onfocus|' onfocus/);
  }
});

test("names with quotes, brackets, accents and emoji are kept as typed", async () => {
  const page = await open({ ...nasty("5"), "exercise-library": [{ id: "a", name: NAME, sets: 3, reps: 10, weight: 5, usesWeight: true, restSets: 60, restNext: 60 }] });
  await page.openView("exercises");
  assert.ok(everything(page).includes("Tom&#39;s “Big” &lt;b&gt;Press&lt;/b&gt; &amp; 卧推 💪"));
  assert.equal(page.read("exercise-library")[0].name, NAME);
});

const good = () => ({ exportedAt: "2026-01-09T00:00:00.000Z", library: [{ id: "a", name: NAME, sets: 3, reps: "10", weight: "" }], templates: [{ id: "t", name: "Day", exerciseIds: ["a"] }], sessions: [{ id: "s", date: "2026-01-02T17:00:00.000Z", exercises: [{ name: NAME, sets: [{ reps: "8", weight: 40.5, done: true }] }] }] });
async function restore(backup) {
  const page = await open({ profile: { name: "Demo" }, "exercise-library": [{ id: "old", name: "Old", sets: 3, reps: 10 }], "workout-templates": [], "workout-sessions": [] });
  const before = JSON.stringify([...page.store]);
  await page.openView("settings");
  page.$("wt-import-box").value = JSON.stringify(backup);
  await page.click("wt-import-btn");
  return { page, same: before === JSON.stringify([...page.store]) };
}
test("a good backup restores exactly", async () => {
  const { page } = await restore(good());
  assert.deepEqual([page.read("exercise-library"), page.read("workout-sessions"), page.read("workout-templates")], [good().library, good().sessions, good().templates]);
});
test("a backup with a bad record changes nothing", async () => {
  for (const [name, edit] of Object.entries({
    "id with HTML": b => { b.library[0].id = EVIL; }, "same id twice": b => b.sessions.push(b.sessions[0]), "no id": b => { delete b.sessions[0].id; }, "no sets": b => { delete b.sessions[0].exercises[0].sets; },
    "words for reps": b => { b.sessions[0].exercises[0].sets[0].reps = "<b>1</b>"; }, "bad date": b => { b.sessions[0].date = "soon"; }, "templates not a list": b => { b.templates = {}; }, "empty record": b => { b.library.push(null); }
  })) { const b = good(); edit(b); assert.ok((await restore(b)).same, name); }
});

test("a new API key is used but never saved", async () => {
  const page = await open({ profile: { name: "Demo" }, "exercise-library": [], "workout-templates": [], "workout-sessions": [] });
  await page.openView("settings");
  page.$("wt-set-apikey").value = "fake-key-for-test";
  await page.click("wt-set-apikey-save");
  assert.doesNotMatch(JSON.stringify([...page.store]), /fake-key/);
  assert.doesNotMatch(everything(page), /fake-key/);
});
test("a key saved earlier stays until it's removed, and isn't written into the page", async () => {
  const page = await open({ profile: { name: "Demo", anthropicKey: "fake-key-for-test" }, "exercise-library": [], "workout-templates": [], "workout-sessions": [] });
  await page.openView("settings");
  assert.equal(page.read("profile").anthropicKey, "fake-key-for-test");
  assert.doesNotMatch(everything(page), /fake-key/);
  await page.click("wt-remove-key");
  assert.deepEqual(page.read("profile"), { name: "Demo" });
});
