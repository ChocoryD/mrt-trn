// Turns an unzipped LTA train GTFS folder into schedule.json (MRT lines only, LRT dropped),
// and adds any new station or line it finds to names.json (existing entries are never changed).
// Run: node tools/build.js <gtfs folder> schedule.json [names.json]   (CI does this daily: .github/workflows/update-schedule.yml)
const fs = require("fs"), path = require("path");
const [dir, out, namesFile] = process.argv.slice(2);
if (!dir || !out) { console.error("usage: node tools/build.js <gtfs dir> <out.json>"); process.exit(1); }

// LTA files have no quoted fields, so a plain split is enough
function csv(name) {
  const [head, ...rows] = fs.readFileSync(path.join(dir, name), "utf8").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  const k = head.split(",");
  return rows.map(r => { const v = r.split(","), o = {}; k.forEach((h, i) => o[h] = v[i] ?? ""); return o; });
}
const secs = t => { const [h, m, s] = t.split(":").map(Number); return h * 3600 + m * 60 + s; };

const services = {};
for (const c of csv("calendar.txt"))
  services[c.service_id] = { days: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map(d => +c[d]), start: c.start_date, end: c.end_date };
const exceptions = fs.existsSync(path.join(dir, "calendar_dates.txt")) ? csv("calendar_dates.txt").map(c => [c.service_id, c.date, +c.exception_type]) : [];

const stops = csv("stops.txt"), routes = csv("routes.txt");
const code = {}; for (const s of stops) code[s.stop_id] = s.stop_code || s.stop_id.split("_")[0];
// route_type 1 = metro (MRT); LRT is 0. A new MRT line is picked up by its route_id prefix.
const lineOf = {}; for (const r of routes) if (r.route_type === "1") lineOf[r.route_id] = r.route_id.split("_")[0];

const trips = [], byId = {};
for (const t of csv("trips.txt")) {
  const line = lineOf[t.route_id]; if (!line) continue;
  const p = t.trip_id.split("_");
  trips.push(byId[t.trip_id] = { id: t.trip_id, line, trn: p.at(-2).replace(/^0+(?=\d)/, ""), service: t.service_id, headsign: t.trip_headsign, dir: +t.direction_id, stops: [] });
}
for (const s of csv("stop_times.txt")) { const t = byId[s.trip_id]; if (t) t.stops.push([+s.stop_sequence, code[s.stop_id] || s.stop_id, secs(s.arrival_time), secs(s.departure_time)]); }
const keep = trips.filter(t => t.stops.length);
for (const t of keep) { t.stops = t.stops.sort((a, b) => a[0] - b[0]).map(s => s.slice(1)); if (!t.headsign) t.headsign = t.stops.at(-1)[0]; }

if (keep.length < 1000) { console.error(`only ${keep.length} MRT trips, refusing to write`); process.exit(1); }
fs.writeFileSync(out, JSON.stringify({ services, exceptions, trips: keep }));

if (namesFile) {
  const n = JSON.parse(fs.readFileSync(namesFile, "utf8")), before = JSON.stringify(n), used = new Set(keep.flatMap(t => t.stops.map(s => s[0])));
  n.lines ??= {};
  for (const s of stops) { const c = code[s.stop_id];
    if (s.location_type !== "2" && used.has(c) && !n.names[c]) n.names[c] = s.stop_name;
    if (used.has(c) && !n.pos[c] && s.stop_lat) n.pos[c] = [+(+s.stop_lat).toFixed(5), +(+s.stop_lon).toFixed(5)]; }
  for (const r of routes) { const l = lineOf[r.route_id]; if (!l || n.colors[l]) continue;
    n.colors[l] = "#" + r.route_color.toLowerCase(); n.lines[l] = r.route_long_name.replace(/ Line$/, ""); }
  if (!Object.keys(n.lines).length) delete n.lines;
  const after = JSON.stringify(n); if (after !== before) { fs.writeFileSync(namesFile, after); console.log("names.json updated"); }
}
console.log(`${keep.length} trips, ${Object.keys(services).length} services, ${exceptions.length} exceptions`);
