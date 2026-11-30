// Designer 30 Nov: Frontline AI commanders fly their Wasps at the enemy (they sat at the pad: nothing within 600 m of the base).
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const d = sim.d, tr = d.constants.tickRate;
sim.step();
// an enemy Air Pad by its Core and two crewed Wasps parked on it
sim.spawnUnit("air-pad", 1, 2350, 700, {});
const w = [0, 1].map((k) => sim.spawnUnit("wasp", 1, 2380 + k * 30, 720, { crew: "full" }));
const ws = w.map((id) => sim.idToSlot.get(id)), start = ws.map((s) => [sim.x[s], sim.z[s]]);
for (let k = 0; k < 60 * tr; k++) sim.step();
const moved = ws.map((s, i) => sim.alive[s] && sim.eid[s] === w[i] ? Math.round(Math.hypot(sim.x[s] - start[i][0], sim.z[s] - start[i][1])) : "dead");
check("the AI's Wasps leave the base to fight within a minute", moved.every((m) => m === "dead" || m > 400), moved);
process.exit(0);
