// Self-check for the service-day logic: runs active() straight out of trn.html against the real schedule.json.
// Run: node test-days.js
const fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(__dirname + "/trn.html", "utf8");
const src = html.match(/function active\(ds, dow\) \{[\s\S]*?\n\}/)[0];
const S = JSON.parse(fs.readFileSync(__dirname + "/schedule.json", "utf8"));
let stale = false;
const active = eval("(" + src + ")");
const dow = ds => (new Date(Date.UTC(+ds.slice(0, 4), ds.slice(4, 6) - 1, +ds.slice(6))).getUTCDay() + 6) % 7;
const has = (ds, id, yes = true) => assert.strictEqual(active(ds, dow(ds)).has(id), yes, `${ds} ${id} should be ${yes ? "on" : "off"}`);

has("20261216", "SERVICE_WD"); has("20261216", "SERVICE_PH", false);   // plain Wednesday
has("20261219", "SERVICE_WE"); has("20261219", "SERVICE_WD", false);   // Saturday
has("20261225", "SERVICE_PH"); has("20261225", "SERVICE_WD", false);   // Christmas (Fri)
assert(!stale, "2026 dates must not be flagged stale");
has("20270106", "SERVICE_WD"); assert(stale, "2027 dates must be flagged stale"); // past data end: pattern repeats
has("20270101", "SERVICE_PH"); has("20270101", "SERVICE_WD", false);   // New Year 2027 (Fri)
has("20270501", "SERVICE_PH"); has("20270501", "SERVICE_WE", false);   // Labour Day 2027 (Sat)
has("20270208", "SERVICE_PH_CCL"); has("20270208", "SERVICE_WD_CCL", false); // CNY observed (Mon)
console.log("ok");
