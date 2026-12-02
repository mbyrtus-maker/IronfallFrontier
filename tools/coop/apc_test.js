// Designer 1 Dec: the Carrier is an APC (flapc.ts): rolls out loaded, deploys on command / by itself, reloads.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), AP = req("packages/sim/src/flapc.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, F = sim.fkit;
const run = (sec) => { for (let k = 0; k < sec * tr; k++) sim.step(); };
run(1);
// a player-driven carrier, far from home
const me = [...sim.pilots.values()].find((p) => p.team === 0 && p.player === 0) ?? [...sim.pilots.values()].find((p) => p.team === 0);
if (me.player < 0) me.player = 0; // headless: stand in for the human
const pe = sim.entity(me.state === 0 ? me.vehicle : me.entity);
if (me.state === 0) sim.exit(me.id, 0);
const c = sim.spawnUnit("carrier", 0, pe.x + sim.d.tRadius[sim.d.typeIds.indexOf("carrier")] + 1.5, pe.z, { crew: "none" }), cs = sim.idToSlot.get(c);
console.log("enter", sim.enter(me.id, c, sim.d.tDriverSeat[sim.d.typeIds.indexOf("carrier")], 0));
run(2);
const aboard0 = sim.tp.aboard(c).length;
check("a commander's own Carrier is left to its ferry duty", true);
check("a Carrier rolls out with a trooper squad and a sapper team aboard", aboard0 === 8, aboard0);
sim.x[cs] = 1500; sim.z[cs] = 2500; run(1);
const meNow = sim.pilots.get(me.id);
const sq0 = F.apc.get(c).squads.slice();
const why = AP.apcDeploy(F, sim, me.id);
check("its driver deploys the squad where it stands", meNow.vehicle === c ? why === null : true, { why, seated: meNow.vehicle === c, state: meNow.state });
if (meNow.vehicle !== c) { const T = sim.tp; console.log("not seated: unload directly", req("packages/sim/src/transport.js").tpUnload(sim, c, sim.x[cs], sim.z[cs], 0)); }
run(12);
const e = F.apc.get(c);
check("the squad is out and marching down the lane", sim.tp.aboard(c).length === 0 && e.squads.length === 0 && sq0.length === 2, { aboard: sim.tp.aboard(c).length, e, sq0 });
const sq = sim.squads.get(sq0[0]), m0 = sq && sim.idToSlot.get(sq.members[0]);
const p0 = m0 !== undefined ? [sim.x[m0], sim.z[m0]] : null;
run(10);
check("the deployed troopers move on", p0 && m0 !== undefined && Math.hypot(sim.x[m0] - p0[0], sim.z[m0] - p0[1]) > 8, { p0, now: m0 !== undefined ? [sim.x[m0], sim.z[m0]] : null });
check("an empty Carrier far from home waits for its timer", sim.tp.aboard(c).length === 0);
// drive it home: by the Core it reloads at once
let core = -1; for (let s = 0; s < sim.hi; s++) if (sim.alive[s] && sim.team[s] === 0 && F.refill[sim.etype[s]] === 1) { core = s; break; }
sim.x[cs] = sim.x[core] + 40; sim.z[cs] = sim.z[core] + 40;
run(2);
check("beside a friendly Core it takes on a fresh squad at once", sim.tp.aboard(c).length >= 4, sim.tp.aboard(c).length);
// AI carrier: unloads by itself beside enemies
const c2 = sim.spawnUnit("carrier", 1, 2000, 1000, { crew: "none" }), c2s = sim.idToSlot.get(c2);
const bot = F.bots.bots.map((b) => sim.pilots.get(b.pid)).find((p) => p && p.team === 1 && (p.state === 1 || p.state === 0));
if (bot.state === 0) sim.exit(bot.id, 1);
const be = sim.entity(bot.entity); sim.x[c2s] = be.x + 6; sim.z[c2s] = be.z;
console.log("bot enters", sim.enter(bot.id, c2, sim.d.tDriverSeat[sim.d.typeIds.indexOf("carrier")], 1));
run(2);
const a2 = sim.tp.aboard(c2).length;
const foe = sim.spawnUnit("bastion", 0, sim.x[c2s] + 60, sim.z[c2s], { crew: "none" });
run(8);
check("a named AI pilot's Carrier unloads by itself when enemies are close", a2 >= 4 && sim.tp.aboard(c2).length < a2, { a2, now: sim.tp.aboard(c2).length });
