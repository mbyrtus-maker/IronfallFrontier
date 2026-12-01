// Designer 29 Nov: vehicles gain weapons at grades (frontline.grades.vehicleWeapons), fired by the AI while crewed.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), EV = req("packages/sim/src/events.js").EV;
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const F = sim.fkit, d = sim.d, T = (id) => d.typeIds.indexOf(id), tr = d.constants.tickRate, MM = 12;
sim.step();
const VW = data.constants.frontline.grades.vehicleWeapons;
check("every listed weapon exists and fits the mounts", Object.entries(VW).filter(([k]) => k !== "_doc").every(([id, L]) => L.every((e) => d.weaponIds.includes(e.weapon) && d.tMountCount[T(id)] + L.length <= MM)));
const W = (id) => d.weaponIds.indexOf(id);
// a crewed team-0 Lancer, grade 3, an enemy gunship hovering near
const l = sim.spawnUnit("lancer", 0, 1500, 1500, { crew: "full" }), ls = sim.idToSlot.get(l), base = d.tMountCount[T("lancer")];
sim.step(); sim.step();
check("grade I: no extra mount", sim.mCount[ls] === base, sim.mCount[ls]);
F.vgrade.set(T("lancer"), 3);
for (let k = 0; k < 12; k++) sim.step();
check("grade III Lancer carries the AA rack", sim.mCount[ls] === base + 1 && sim.mWeapon[ls * MM + base] === W("up-aa-missiles") && sim.mOn[ls * MM + base] === 1, { mc: sim.mCount[ls] });
const g = sim.spawnUnit("gunship", 1, 1650, 1520, { crew: "full" }), gs = sim.idToSlot.get(g);
let shots = 0, last = sim.events.next;
for (let k = 0; k < 12 * tr; k++) {
  sim.step();
  if (sim.cooldown[ls * MM + base] > 0.5) shots++;
}
check("it fires its AA rack at an enemy aircraft", shots > 0, { shots, tgt: sim.mTgtSlot[ls * MM + base], gs, alt: sim.airborne[gs] });
// an empty vehicle's grade weapon does not fire
const e = sim.spawnUnit("lancer", 0, 1300, 1500, { crew: "none" }), es = sim.idToSlot.get(e);
for (let k = 0; k < 12; k++) sim.step();
check("an empty vehicle's grade weapon is off", sim.mCount[es] === base + 1 && sim.mOn[es * MM + base] === 0);
// designer 1 Dec: the Flak tank's grade II SAM launcher
const f = sim.spawnUnit("flak", 0, 1500, 1800, { crew: "full" }), fs = sim.idToSlot.get(f), fb = d.tMountCount[T("flak")];
F.vgrade.set(T("flak"), 2);
for (let k = 0; k < 12; k++) sim.step();
check("grade II Flak carries the SAM launcher", sim.mCount[fs] === fb + 1 && sim.mWeapon[fs * MM + fb] === W("up-sam") && sim.mOn[fs * MM + fb] === 1, { mc: sim.mCount[fs], fb });
const g2 = sim.spawnUnit("wasp", 1, 1500 + 180, 1800, { crew: "full" });
let sam = 0;
for (let k = 0; k < 10 * tr; k++) { sim.step(); if (sim.cooldown[fs * MM + fb] > 0.5) sam++; }
check("it fires SAMs at an enemy aircraft", sam > 0, { sam });
process.exit(0);
