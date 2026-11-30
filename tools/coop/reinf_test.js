// Designer 29 Nov: Reinforcements drops three crates around the beacon: a trooper squad, a Lancer and a Dart (empty).
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), FK = req("packages/sim/src/fkit.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, F = sim.fkit, R = sim.callRules;
let b = null;
for (let k = 0; k < 120 * tr && !b; k++) { sim.step(); if (k % 20 === 0) b = F.bots.bots.find((q) => q.r.team === 1 && sim.pilots.get(q.pid)?.state === 1); }
const pid = b.pid, s = sim.idToSlot.get(sim.pilots.get(pid).entity);
sim.x[s] = 2250; sim.z[s] = 760; b.r = { ...b.r, kit: { ...b.r.kit, calls: ["reinforcements"] } };
const cst = sim.callState(); cst.caller(pid).loadout = [R.ids.indexOf("reinforcements")];
const x = 2270, z = 780, count = (t) => { let n = 0; for (let o = 0; o < sim.hi; o++) if (sim.alive[o] && sim.team[o] === 1 && sim.d.typeIds[sim.etype[o]] === t && Math.hypot(sim.x[o] - x, sim.z[o] - z) < 45) n++; return n; };
const before = { tr: count("trooper-squad") + count("trooper"), l: count("lancer"), d: count("dart") };
console.log("refusal", sim.callRefusal(pid, R.ids.indexOf("reinforcements"), 1));
sim.queueCall(sim.tick + 1, pid, "reinforcements", x, z, 1);
for (let k = 0; k < 10 * tr; k++) { sim.x[s] = 2250; sim.z[s] = 760; sim.step(); }
const after = { tr: count("trooper-squad") + count("trooper"), l: count("lancer"), d: count("dart") };
console.log(before, after);
check("a Lancer and a Dart were dropped", after.l === before.l + 1 && after.d === before.d + 1);
const crewed = (t) => { for (let o = sim.hi - 1; o >= 0; o--) if (sim.alive[o] && sim.team[o] === 1 && sim.d.typeIds[sim.etype[o]] === t) return sim.nOcc[o] > 0; return false; };
check("they came down crewed", crewed("lancer") && crewed("dart"));
check("troopers were dropped", after.tr > before.tr);
const spots = FK.reinfSpots(1, x, z);
check("three spots 15 m around the beacon", spots.length === 3 && spots.every((p) => Math.abs(Math.hypot(p.x - x, p.z - z) - 15) < 0.01));
process.exit(0);
