// Designer 29 Nov: an Air Pad rearms and repairs every friendly aircraft within crew.padRearmRadiusMetres, landed or not.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), S15 = req("packages/sim/src/s15.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const d = sim.d, tr = d.constants.tickRate;
sim.step();
sim.spawnUnit("air-pad", 0, 700, 2300, {});
let pad = -1; for (let o = 0; o < sim.hi; o++) if (sim.alive[o] && sim.team[o] === 0 && sim.isAirPadType(sim.etype[o])) { pad = o; break; }
check("team 0 has an Air Pad", pad >= 0, pad >= 0 ? d.typeIds[sim.etype[pad]] : null);
const R = d.crew.padRearm;
const ids = [0, 1, 2, 3].map((k) => sim.spawnUnit(k % 2 ? "wasp" : "gunship", 0, sim.x[pad] + 25 + k * 12, sim.z[pad] + 20, { crew: "full" }));
const slots = ids.map((id) => sim.idToSlot.get(id));
for (const s of slots) { const am = sim.s15State().ammo.get(sim.eid[s]); if (am) for (let m = 0; m < am.length; m++) if (am[m] >= 0) am[m] = 0; sim.hp[s] = d.tHp[sim.etype[s]] * 0.3; }
for (let k = 0; k < 25 * tr; k++) sim.step();
const full = slots.map((s) => { const am = sim.s15State().ammo.get(sim.eid[s]) ?? []; return am.every((v, m) => v < 0 || v >= S15.ammoFull?.(sim, s, m) || v >= d.wAmmo[sim.mWeapon[s * 12 + m]] - 1e-6); });
check("four aircraft round the pad all rearm together (no queue)", full.every(Boolean), full);
check("and are repaired", slots.every((s) => sim.hp[s] > d.tHp[sim.etype[s]] * 0.6), slots.map((s) => Math.round(sim.hp[s] / d.tHp[sim.etype[s]] * 100)));
const far = sim.spawnUnit("wasp", 0, sim.x[pad] + R + 200, sim.z[pad], { crew: "full" }), fs = sim.idToSlot.get(far);
check("an aircraft beyond the radius is not at the pad", !S15.atPad(sim, fs));
process.exit(0);
