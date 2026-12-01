// Designer 30 Nov: the Strider's three guns: a heavy tank cannon (driver, LMB), the chin guns (driver, RMB) and the artillery (gunner).
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const d = sim.d, tr = d.constants.tickRate, T = d.typeIds.indexOf("strider"), W = (id) => d.weaponIds.indexOf(id);
sim.step();
const mw = [...Array(d.tMountCount[T]).keys()].map((m) => d.weaponIds[d.tMountWeapon ? d.tMountWeapon[T * 12 + m] : -1]);
const st = sim.spawnUnit("strider", 0, 1500, 1500, { crew: "full" }), s = sim.idToSlot.get(st);
const mws = [0, 1, 2].map((m) => d.weaponIds[sim.mWeapon[s * 12 + m]]);
check("three guns: heavy cannon, chin guns, artillery", JSON.stringify(mws) === JSON.stringify(["strider-heavy-cannon", "strider-chin-guns", "strider-siege-gun"]) && d.tMountCount[T] === 3, mws);
const near = sim.spawnUnit("bastion", 1, 1700, 1500, { crew: "full" }), far = sim.spawnUnit("bastion", 1, 2400, 1500, { crew: "none" });
const fired = [0, 0, 0];
for (let k = 0; k < 20 * tr; k++) { sim.step(); for (let m = 0; m < 3; m++) if (sim.cooldown[s * 12 + m] > 0.05) fired[m]++; if (!sim.alive[s]) break; }
check("the AI crew fires all three at enemies in range", fired.every((n) => n > 0), fired);
process.exit(0);
