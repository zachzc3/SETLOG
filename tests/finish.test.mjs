// Run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { openPage, readText } from "./fake-page.mjs";

const html = readText(new URL("../Workout_Tracker.html", import.meta.url));
const scripts = [html.match(/<script>\n([\s\S]*?)<\/script>/)[1]];
const HISTORY = "workout-sessions", ACTIVE = "active-session";

const set = (weight, done = true) => ({ weight, reps: 10, done });
const press = (...sets) => ({ libId: "demo-press", name: "Demo Press", mode: "strength", usesWeight: true, targetReps: 10, targetWeight: 50, restSets: 60, restNext: 60, sets });
const earlier = { id: "earlier", date: "2026-01-02T17:00:00.000Z", finishedAt: "2026-01-02T18:00:00.000Z", exercises: [press(set(40))] };
const doing = { id: "doing", date: "2026-01-05T17:00:00.000Z", exercises: [press(set(50), set(50, false))] };
const saved = (more = {}) => ({ profile: { name: "Demo" }, "exercise-library": [], "workout-templates": [], [HISTORY]: [earlier], [ACTIVE]: doing, ...more });

async function open(options = {}) {
  const page = openPage({ html, scripts, saved: saved(), ...options });
  await page.settle();
  return page;
}
const reload = (page, options = {}) => open({ saved: page.store, ...options });
const ids = page => page.read(HISTORY).map(s => s.id);
const problem = page => { const el = page.$("wt-save-problem"); return el && !el.hidden ? el.textContent : ""; };

test("a normal finish saves once and clears the workout", async () => {
  const page = await open();
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.ok(page.read(HISTORY)[0].finishedAt);
  assert.equal(page.store.has(ACTIVE), false);
  assert.ok(page.$("wt-start-btn"), "ready for a new workout");
});

test("a failed history save keeps the workout and the old history, even after a reload", async () => {
  const page = await open({ failOn: (op, key) => op === "set" && key === HISTORY });
  await page.click("wt-finish-btn");
  assert.deepEqual(page.read(HISTORY), [earlier]);
  assert.deepEqual(page.read(ACTIVE), doing);
  assert.ok(page.$("wt-finish-btn"), "the workout is still on screen");
  assert.match(problem(page), /isn't saved/i);

  const again = await reload(page);
  assert.ok(again.$("wt-finish-btn"));
  await again.click("wt-finish-btn");
  assert.deepEqual(ids(again), ["doing", "earlier"]);
  assert.equal(again.store.has(ACTIVE), false);
});

test("Try again works once there's room, and takes the message away", async () => {
  const page = await open({ failOn: (op, key) => key === HISTORY });
  await page.click("wt-finish-btn");
  page.failOn = () => false;
  await page.click("wt-problem-retry");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.equal(page.store.has(ACTIVE), false);
  assert.equal(problem(page), "");
});

test("the private copy holds the unsaved workout, in the normal backup format, with no secrets", async () => {
  const page = await open({ saved: saved({ profile: { name: "Demo", anthropicKey: "fake-key-for-test" } }), failOn: (op, key) => key === HISTORY });
  await page.click("wt-finish-btn");
  await page.click("wt-problem-download");
  const file = await page.lastDownload();
  assert.deepEqual(file.sessions.map(s => s.id), ["doing", "earlier"]);
  assert.ok(Array.isArray(file.library) && Array.isArray(file.templates));
  assert.doesNotMatch(JSON.stringify(file), /fake-key-for-test|Demo"/);
  assert.deepEqual(ids(page), ["earlier"], "downloading doesn't change what's saved");
});

test("if the finished workout can't be cleared, it isn't saved twice", async () => {
  const page = await open({ failOn: (op, key) => op === "remove" && key === ACTIVE });
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.match(problem(page), /saved in History/i);
  const finishedAt = page.read(HISTORY)[0].finishedAt;
  page.failOn = () => false;
  await page.click("wt-problem-retry");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.equal(page.read(HISTORY)[0].finishedAt, finishedAt, "the finish time doesn't move");
  assert.equal(page.store.has(ACTIVE), false);
});

test("a reload between the two writes cleans up by itself", async () => {
  const page = await open({ saved: saved({ [HISTORY]: [{ ...doing, finishedAt: "2026-01-05T18:00:00.000Z" }, earlier] }) });
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.equal(page.store.has(ACTIVE), false);
  assert.ok(page.$("wt-start-btn"));
});

test("sets added after a half-finished save are kept, not thrown away", async () => {
  const more = { ...doing, exercises: [press(set(50), set(55))] };
  const page = await open({ saved: saved({ [HISTORY]: [{ ...doing, finishedAt: "2026-01-05T18:00:00.000Z" }, earlier], [ACTIVE]: more }) });
  assert.ok(page.$("wt-finish-btn"), "still open, because it differs from history");
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.equal(page.read(HISTORY)[0].exercises[0].sets[1].weight, 55);
});

test("an older copy with fewer sets asks before replacing a fuller one", async () => {
  const full = { ...doing, exercises: [press(set(50), set(55))], finishedAt: "2026-01-05T18:00:00.000Z" };
  const page = await open({ saved: saved({ [HISTORY]: [full, earlier] }), confirm: q => !/already in History/.test(q) });
  await page.click("wt-finish-btn");
  assert.deepEqual(page.read(HISTORY), [full, earlier]);
  assert.deepEqual(page.read(ACTIVE), doing);
});

test("a double tap saves one workout", async () => {
  const page = await open();
  const button = page.$("wt-finish-btn");
  button.click(); button.click();
  await page.settle();
  assert.deepEqual(ids(page), ["doing", "earlier"]);
});

test("finishing never removes a different workout started somewhere else", async () => {
  const page = await open(), other = { ...doing, id: "other", exercises: [press(set(20))] };
  page.store.set(ACTIVE, JSON.stringify(other));
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["doing", "earlier"]);
  assert.deepEqual(page.read(ACTIVE), other);
});

test("history added by another tab isn't lost", async () => {
  const page = await open(), synced = { ...earlier, id: "synced", date: "2026-01-04T17:00:00.000Z" };
  page.store.set(HISTORY, JSON.stringify([synced, earlier]));
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["doing", "synced", "earlier"]);
});

test("ending an empty workout still saves nothing", async () => {
  const page = await open({ saved: saved({ [ACTIVE]: { ...doing, exercises: [press(set(50, false))] } }) });
  await page.click("wt-finish-btn");
  assert.deepEqual(ids(page), ["earlier"]);
  assert.equal(page.store.has(ACTIVE), false);
});

test("history that can't be read is never overwritten", async () => {
  const page = await open({ saved: saved({ [HISTORY]: '[{"id":"earlier","da' }) });
  await page.click("wt-finish-btn");
  assert.equal(page.store.get(HISTORY), '[{"id":"earlier","da');
  assert.deepEqual(page.read(ACTIVE), doing);
  assert.match(problem(page), /can't be read/i);
});

test("a failed cancel says so and keeps the workout", async () => {
  const page = await open({ failOn: (op, key) => op === "remove" && key === ACTIVE });
  await page.click("wt-cancel-workout-btn");
  assert.deepEqual(page.read(ACTIVE), doing);
  assert.ok(!page.toasts.includes("Workout cancelled"));
});

// ---------- Restore and reset ----------
async function settings(options) {
  const page = await open(options);
  await page.openView("settings");
  return page;
}
const backup = { exportedAt: "2026-01-01T00:00:00.000Z", library: [{ id: "new", name: "New Lift", muscleGroup: "Back" }], sessions: [{ ...earlier, id: "from-file" }], templates: [] };

for (const key of [HISTORY, "workout-templates"]) test(`a restore that fails at ${key} puts everything back`, async () => {
  const page = await settings();
  const before = new Map(page.store);
  let failed = false;
  page.failOn = (op, k) => op === "set" && k === key && !failed && (failed = true);
  page.$("wt-import-box").value = JSON.stringify(backup);
  await page.click("wt-import-btn");
  assert.deepEqual([...page.store].sort(), [...before].sort());
  assert.ok(!page.toasts.includes("Data restored"));
});

test("a good restore still works", async () => {
  const page = await settings();
  page.$("wt-import-box").value = JSON.stringify(backup);
  await page.click("wt-import-btn");
  assert.deepEqual(ids(page), ["from-file"]);
  assert.ok(page.toasts.includes("Data restored"));
});

test("a reset that fails doesn't claim it worked", async () => {
  const page = await settings({ failOn: (op, key) => op === "set" && key === "workout-templates" });
  await page.click("wt-reset-btn");
  assert.deepEqual(ids(page), ["earlier"]);
  assert.deepEqual(page.read(ACTIVE), doing);
  assert.ok(!page.toasts.includes("Everything reset"));
});

test("recap compares matching lifts and excludes warm-ups from volume", async () => {
  const workout = { ...doing, exercises: [press({ ...set(20), isWarmup: true }, set(50))] };
  const page = await open({ saved: saved({ [ACTIVE]: workout }) });
  await page.click("wt-finish-btn");
  assert.match(page.$("wt-modal-root").innerHTML, /Volume · 500 lb/);
  assert.match(page.$("wt-modal-root").innerHTML, /\+25% volume/);
});

test("a max-effort set blocks a weight increase despite meeting the rep target", async () => {
  const hard = { ...earlier, exercises: [press({ ...set(50), rir: 0 })] };
  const next = { ...doing, exercises: [press(set(50, false))] };
  const page = await open({ saved: saved({ [HISTORY]: [hard], [ACTIVE]: next }) });
  assert.match(page.$("wt-view").innerHTML, /No reps left in reserve/);
  assert.doesNotMatch(page.$("wt-view").innerHTML, /data-use-weight/);
});
