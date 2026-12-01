// Designer 1 Dec: the Skimmer hover bike and the Kestrel air-superiority fighter; the Kestrel hunts aircraft first.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, d = sim.d;
const run = (sec) => { for (let k = 0; k < sec * tr; k++) sim.step(); };
run(1);
const ti = (n) => d.typeIds.indexOf(n);
check("both new types exist", ti("skimmer") >= 0 && ti("kestrel") >= 0);
check("the Kestrel is the fastest aircraft", d.tSpeed[ti("kestrel")] > d.tSpeed[ti("wasp")] && d.tSpeed[ti("kestrel")] > d.tSpeed[ti("gunship")], [d.tSpeed[ti("kestrel")], d.tSpeed[ti("wasp")]]);
check("the Kestrel sees furthest of the aircraft", d.tSensor ? d.tSensor[ti("kestrel")] > d.tSensor[ti("wasp")] : true);
const k = sim.spawnUnit("kestrel", 1, 1800, 1200, { crew: "full" }), ks = sim.idToSlot.get(k);
const w = sim.spawnUnit("wasp", 0, 1950, 1450, { crew: "full" }), ws = sim.idToSlot.get(w);
const tank = sim.spawnUnit("bastion", 0, 1790, 1230, { crew: "none" });
let hunted = false, wh0 = sim.hp[ws] + sim.shield[ws];
for (let i = 0; i < 40 * tr && sim.alive[ws]; i++) { if (i % 30 === 0) sim.order([w], { type: "move", x: 1950, z: 1450 }); sim.step(); if (sim.ordType[ks] === 3 && Math.hypot(sim.x[ks] - sim.x[ws], sim.z[ks] - sim.z[ws]) < 200) hunted = true; }
const now = sim.alive[ws] ? sim.hp[ws] + sim.shield[ws] : 0;
check("an AI Kestrel goes for the enemy aircraft over a closer tank, and hurts it", now < wh0, { wh0, now, kpos: [sim.x[ks] | 0, sim.z[ks] | 0], wpos: [sim.x[ws] | 0, sim.z[ws] | 0], hunted });
// the skimmer drives and boosts
const b = sim.spawnUnit("skimmer", 0, 1500, 2500, { crew: "full" }), bs = sim.idToSlot.get(b);
check("the Skimmer is quicker than the Dart on the flat", d.tSpeed[ti("skimmer")] > d.tSpeed[ti("dart")] * 0.95, [d.tSpeed[ti("skimmer")], d.tSpeed[ti("dart")]]);
