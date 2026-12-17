// Self-check for the service-day logic: runs active() straight out of trn.html against the real schedule.json.
// Run: node test-days.js
const fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(__dirname + "/trn.html", "utf8");
const src = html.match(/function active\(ds, dow\) \{[\s\S]*?\n\}/)[0];
const S = JSON.parse(fs.readFileSync(__dirname + "/schedule.json", "utf8"));
let stale = false;
const active = eval("(" + src + ")");
const dow = ds => (new Date(Date.UTC(+ds.slice(0, 4), ds.slice(4, 6) - 1, +ds.slice(6))).getUTCDay() + 6) % 7;
const on = (ds, id) => active(ds, dow(ds)).has(id);
const last = Object.values(S.services).reduce((m, v) => v.end > m ? v.end : m, "");
const next = (() => { const d = new Date(Date.UTC(+last.slice(0, 4), last.slice(4, 6) - 1, +last.slice(6))); return n => new Date(+d + n * 864e5).toISOString().slice(0, 10).replaceAll("-", ""); })();

// every date inside the data has at least one service
for (const [id, v] of Object.entries(S.services)) assert(active(v.start, dow(v.start)).size, `${v.start} has no service`);
assert(!stale, "dates inside the data must not be flagged stale");
// a service removed by calendar_dates is off that day
for (const [id, d, t] of S.exceptions) assert.strictEqual(on(d, id), t === 1, `${d} ${id} exception ignored`);
// past the data end: one-off and replaced services must not come back, long-running ones repeat
for (let n = 1; n <= 7; n++) {
  const ds = next(n), a = active(ds, dow(ds));
  assert(a.size, `${ds} has no service`);
  for (const id of a) assert.strictEqual(S.services[id].end, last, `${ds} ${id} ended early but came back`);
}
assert(stale, "dates past the data end must be flagged stale");
// event timetables are marked special, normal ones are not
const special = eval("(" + html.match(/function special\(id\) \{.*\}/)[0] + ")");
S.services = {SERVICE_WD_CCL: {start: "20260101", end: "20271231"}, SERVICE_WD_CCL_BTS: {start: "20261217", end: "20261222"}, SERVICE_WE_X: {start: "20261231", end: "20270101"}, SERVICE_SPECIAL: {start: "20260101", end: "20271231"}};
assert.deepStrictEqual(Object.keys(S.services).filter(special), ["SERVICE_WD_CCL_BTS", "SERVICE_WE_X", "SERVICE_SPECIAL"]);
assert(special("DATES_ONLY")); // only in calendar_dates.txt, so it has no services entry
console.log("ok");
