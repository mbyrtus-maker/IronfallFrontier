// Designer 1 Dec: J request: the side's AI builds a vehicle (queued if it cannot be made now) and drives it to the requester.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), VR = req("packages/sim/src/flvreq.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, F = sim.fkit, d = sim.d;
const run = (sec) => { for (let k = 0; k < sec * tr; k++) sim.step(); };
run(2);
const me = sim.pilots.get(1);
if (me.player < 0) me.player = 0;
if (me.state === 0) sim.exit(me.id, 0);
run(1);
const ms = sim.idToSlot.get(me.entity);
// stand the pilot 300 m out from base toward the middle
sim.x[ms] += 250; sim.z[ms] -= 250;
sim.ore[0] = 5000; sim.gas[0] = 2000;
check("a structure is not requestable", VR.requestVehicle(F, sim, me.id, "command-core") !== null);
const why = VR.requestVehicle(F, sim, me.id, "lancer");
check("a Lancer request is queued at a building that makes it", why === null && F.vreq.length === 1, { why, r: F.vreq[0] });
check("only one request at a time", VR.requestVehicle(F, sim, me.id, "bastion") === "alreadyRequested");
let rolled = -1, arrived = -1, minD = 1e9;
for (let k = 0; k < 150 * tr; k++) {
  sim.step();
  const r = F.vreq[0];
  if (!r) break;
  if (r.phase >= 1 && rolled < 0) rolled = sim.tick;
  if (r.phase === 2 && arrived < 0) { arrived = sim.tick; break; }
  if (k % (10 * tr) === 0 && r.phase === 1) { const vs = sim.idToSlot.get(r.vid); if (vs !== undefined) minD = Math.min(minD, Math.hypot(sim.x[vs] - sim.x[ms], sim.z[vs] - sim.z[ms])); }
}
const r = F.vreq[0];
check("it rolls out with an AI crew", rolled > 0, { rolled });
check("the crew drives it to the requester and gets out; it is held for them", arrived > 0 && r && F.dropped.get(me.id) === r.vid, { arrived, minD, phase: r && r.phase });
const vs = r && sim.idToSlot.get(r.vid);
check("parked beside the requester", vs !== undefined && Math.hypot(sim.x[vs] - sim.x[ms], sim.z[vs] - sim.z[ms]) < 45, vs !== undefined ? Math.round(Math.hypot(sim.x[vs] - sim.x[ms], sim.z[vs] - sim.z[ms])) : null);
check("the driver seat is free for the requester", vs !== undefined && sim.occ[vs * 12 + d.tDriverSeat[sim.etype[vs]]] === 0);
// board: the request is done
sim.x[ms] = sim.x[vs] + d.tRadius[sim.etype[vs]] + 1.5; sim.z[ms] = sim.z[vs];
sim.stance[ms] = 0;
const en = sim.enter(me.id, r.vid, d.tDriverSeat[sim.etype[vs]], 0);
run(1);
check("the requester boards it and the request closes", en.ok && F.vreq.length === 0, en);
// queued when it cannot be built now (no ore)
sim.exit(me.id, 0); run(1);
sim.ore[0] = 0; sim.gas[0] = 0;
const w2 = VR.requestVehicle(F, sim, me.id, "bastion");
run(5);
check("with no ore it waits in the queue", w2 === null && F.vreq.length === 1 && F.vreq[0].phase === 0, { w2, r: F.vreq[0] });
check("cancel drops it", VR.cancelRequest(F, sim, me.id) && F.vreq.length === 0);
// an aircraft: it flies over and sets down beside the requester
sim.ore[0] = 5000; sim.gas[0] = 2000;
let hasPad = false; for (let o = 0; o < sim.hi; o++) if (sim.alive[o] && sim.team[o] === 0 && d.typeIds[sim.etype[o]] === "air-pad") hasPad = true;
if (!hasPad) { let c = -1; for (let o = 0; o < sim.hi; o++) if (sim.alive[o] && sim.team[o] === 0 && d.typeIds[sim.etype[o]] === "command-core") c = o; sim.spawnUnit("air-pad", 0, sim.x[c] + 90, sim.z[c] - 60, {}); sim.spawnUnit("armoury", 0, sim.x[c] - 90, sim.z[c] + 60, {}); }
const wq = VR.requestVehicle(F, sim, me.id, "wasp");
let wDone = -1, wr = null;
for (let k = 0; k < 200 * tr; k++) { sim.step(); wr = F.vreq[0]; if (wr && wr.phase === 2) { wDone = sim.tick; break; } if (!wr) break; }
const wvs = wr && sim.idToSlot.get(wr.vid);
check("a requested Wasp flies over and lands beside the requester", wq === null && wDone > 0 && sim.airS[wvs] === 0, { wq, wDone, r: wr, air: wvs !== undefined ? sim.airS[wvs] : null });
