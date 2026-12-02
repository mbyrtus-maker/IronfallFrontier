// Designer 2 Dec: AI pilots answer their Core being hit (a raider behind the Core was ignored).
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, F = sim.fkit, d = sim.d;
const run = (sec) => { for (let k = 0; k < sec * tr; k++) sim.step(); };
run(90); // the bots are out on their lanes
let core = -1; for (let s = 0; s < sim.hi; s++) if (sim.alive[s] && sim.team[s] === 1 && d.typeIds[sim.etype[s]] === "command-core") core = s;
const cx = sim.x[core], cz = sim.z[core];
const dist = () => F.bots.bots.filter((b) => b.r.team === 1).map((b) => { const p = sim.pilots.get(b.pid); const s = p && (p.state === 1 ? sim.idToSlot.get(p.entity) : p.state === 0 ? sim.idToSlot.get(p.vehicle) : undefined); return s === undefined ? null : Math.round(Math.hypot(sim.x[s] - cx, sim.z[s] - cz)); });
const before = dist();
// a raider behind the Core (away from the lanes), firing on it
const away = Math.atan2(cz - 1500, cx - 1500), rx = cx + Math.cos(away) * 140, rz = cz + Math.sin(away) * 140;
const r = sim.spawnUnit("bastion", 0, rx, rz, { crew: "full" }), rs = sim.idToSlot.get(r);
sim.hp[rs] = 1e6; sim.shield[rs] = 1e6;
let hitSeen = false, coreDefs = 0;
for (let k = 0; k < 45 * tr; k++) { if (k % tr === 0) sim.order([r], { type: "attack", targetId: sim.eid[core] }); sim.step(); if (sim.tick - sim.lastHit[core] < 5) hitSeen = true; }
const after = dist(), answering = F.bots.bots.filter((b) => b.r.team === 1 && b.coreDef).length;
check("the raider hits the Core", hitSeen);
check("the Core sees who shoots it", sim.detected(rs, 1));
check("named AI pilots answer the Core alarm", answering >= 3 || (F.bots.stats.coreDef ?? 0) >= 3, { answering, stats: F.bots.stats.coreDef });
const closer = after.filter((a, i) => a !== null && before[i] !== null && a < before[i] - 100).length;
check("they come back toward the Core", closer >= 2, { before, after });
let shotAt = 0; const log = sim.events;
for (let n = Math.max(0, log.next - log.count); n < log.next; n++) { const i = n % log.cap; if (log.kind[i] === req("packages/sim/src/events.js").EV.HIT && log.b[i] === r && log.team[i] === 1) shotAt++; }
check("the raider is being shot at", shotAt > 0, { shotAt });
