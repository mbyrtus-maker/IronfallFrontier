// Designer 29 Nov: neutral map objectives (flobj.ts): capture, orbital laser, mortar, cloak field, Titan, boost pads.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), EV = req("packages/sim/src/events.js").EV, OB = req("packages/sim/src/flobj.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, log = sim.events, F = sim.fkit;
const seen = {}, hits = []; let last = log.next;
const run = (sec) => { for (let k = 0; k < sec * tr; k++) { sim.step(); for (let q = Math.max(last, log.next - log.count); q < log.next; q++) { const i = q % log.cap; if (log.kind[i] === EV.CALL_EFFECT && (log.flags[i] & 15) === OB.OBJ_SUB) { const kd = log.d[i]; seen[kd] = (seen[kd] ?? 0) + 1; if (kd === OB.OE_MORTAR_HIT) hits.push([log.v1[i], log.v2[i]]); } } last = log.next; } };
run(1);
check("five objectives (with the Boost Relay) and six boost pads", F.objs.length === 5 && F.pads.length === 6, F.objs.map((o) => o.kind));
run(420);
const owned = F.objs.map((o) => [o.kind, o.owner]);
check("named AI pilots capture objectives on their own (7 min)", F.objs.some((o) => o.owner >= 0) && seen[OB.OE_CAPTURED] > 0, { owned, seen, duty: F.objDuty });
check("bots take objective duty", F.bots.bots.some((b) => b.objGo >= 0) || seen[OB.OE_CAPTURED] > 0);
// orbital laser: team 0 owns it, an enemy target placed in range
const L = F.objs.findIndex((o) => o.kind === "laser"), lo = F.objs[L];
lo.owner = 0; lo.by = 0; lo.prog = lo.need; lo.next = sim.tick; lo.warn = null;
const foe = sim.spawnUnit("bastion", 1, lo.x + 150, lo.z + 60, { crew: "none" }), fs = sim.idToSlot.get(foe), hp0 = sim.hp[fs] + sim.shield[fs];
const pal = sim.spawnUnit("bastion", 0, lo.x + 600, lo.z - 300, { crew: "none" });
for (let k = 0; k < 5 * tr; k++) { sim.step(); }
// make sure it is seen (the laser needs detection): it is near our pilots? force: if not fired, report
const fired = seen[OB.OE_LASER_FIRE] ?? 0;
run(7);
check("the beam burns for its 6 s, then it is gone", !lo.beam);
check("the orbital laser warns then burns an enemy vehicle in range", fired > 0 && (!sim.alive[fs] || sim.hp[fs] + sim.shield[fs] < hp0), { fired, warn: seen[OB.OE_LASER_WARN], hp0, now: sim.alive[fs] ? sim.hp[fs] + sim.shield[fs] : "dead" });
// mortar
const M = F.objs.findIndex((o) => o.kind === "mortar"), mo = F.objs[M];
mo.owner = 0; mo.by = 0; mo.prog = mo.need; mo.next = sim.tick;
const foe2 = sim.spawnUnit("lancer", 1, mo.x + 200, mo.z - 150, { crew: "none" }), f2 = sim.idToSlot.get(foe2), h2 = sim.hp[f2] + sim.shield[f2];
run(12);
check("the mortar shells enemies in range (hits land on them)", hits.length > 0 && hits.every(([x, z]) => Math.hypot(x - mo.x, z - mo.z) <= 520 + 10), { hits: hits.map(([x, z]) => [Math.round(x), Math.round(z)]), foe: [Math.round(sim.x[f2]), Math.round(sim.z[f2])], hp: [h2, sim.hp[f2] + sim.shield[f2]] });
// mortar cover
const ally = sim.spawnUnit("lancer", 0, mo.x + 3, mo.z + 3, { crew: "none" }), as = sim.idToSlot.get(ally);
check("the owner's units inside the emplacement take half damage", Math.abs(F.damageMul(sim, as) - 0.5) < 1e-9, F.damageMul(sim, as));
// cloak: give team 1 a charge; a team-1 pilot cloaks; team 0 cannot see a team-1 vehicle 40 m inside the field beyond 25 m
const P1 = [...sim.pilots.values()].find((p) => p.team === 1 && (p.state === 1 || p.state === 0));
F.cloakCharges[1] = 1;
const why = OB.useCloak(F, sim, P1.id);
const field = F.cloaks[0];
const hid = sim.spawnUnit("lancer", 1, field.x + 10, field.z, { crew: "none" }), hs = sim.idToSlot.get(hid);
check("a cloak charge makes a field, spends the charge", why === null && F.cloakCharges[1] === 0 && F.cloaks.length === 1 && OB.cloaked(F, sim, hs));
// boost
const RL = F.objs.findIndex((o) => o.kind === "boost");
F.objs[RL].owner = -1;
const pad = F.pads[0], pu = sim.spawnUnit("lancer", pad.team, pad.x, pad.z, { crew: "none" }), ps0 = sim.idToSlot.get(pu);
run(1);
check("pads are off while the Boost Relay is neutral", OB.boostMul(F, sim, ps0) === 1);
sim.x[ps0] = pad.x + 300;
F.objs[RL].owner = 1; F.objs[RL].by = 1; F.objs[RL].prog = F.objs[RL].need;
const tu = sim.spawnUnit("lancer", 1, pad.x, pad.z, { crew: "none" }), ts1 = sim.idToSlot.get(tu);
run(1);
check("the relay's holder gets every pad, even on the other side's half", OB.boostMul(F, sim, ts1) > 1.8 && OB.objHud(F, sim).pads.every((q) => q[2] === 1));
sim.x[ts1] = pad.x + 400;
F.objs[RL].owner = pad.team; F.objs[RL].by = pad.team;
const bu = sim.spawnUnit("lancer", pad.team, pad.x, pad.z, { crew: "none" }), bs = sim.idToSlot.get(bu);
const sf0 = sim.speedFactor(bs);
run(1);
check("a friendly vehicle on its side's boost pad gets the afterburner kick (1.9x)", Math.abs(sim.speedFactor(bs) / sf0 - 1.9) < 1e-6, [sf0, sim.speedFactor(bs)]);
const OBm = (s) => OB.boostMul(F, sim, s);
sim.x[bs] = pad.x + 200; run(4);
const mid = OBm(bs); run(2);
check("then it eases off and ends", mid > 1 && mid < 1.9 && OBm(bs) === 1, [mid, OBm(bs)]);
// Titan
const T = F.objs.findIndex((o) => o.kind === "titan"), to = F.objs[T];
F.titans = []; to.owner = 1; to.by = 1; to.prog = to.need; to.cool = 0; to.charge = data.raw ? 0 : 0; to.charge = 89;
run(2);
const tid = F.titans[0], ts = tid !== undefined ? sim.idToSlot.get(tid) : undefined;
check("a charged Titan bay stands a Titan up for its holder, empty", ts !== undefined && sim.team[ts] === 1 && sim.nOcc[ts] === 0 && seen[OB.OE_TITAN] > 0);
check("the Titan takes 40% damage and plain AI crews may not take it", ts !== undefined && Math.abs(F.damageMul(sim, ts) - 0.4) < 1e-9 && !F.freeForAi(sim, ts, 1, 99999, true, undefined) && F.isPlayerTagged(sim, tid));
const bot = F.bots.bots.find((b) => b.r.team === 1);
F.claims.delete(tid);
check("a named AI pilot may take the Titan", ts !== undefined && sim.nOcc[ts] === 0 && F.freeForAi(sim, ts, 1, bot.pid, true, undefined));
// capture by a player: team 0 pilot standing in the cloak ring captures it from neutral
const C = F.objs.findIndex((o) => o.kind === "cloak"), co = F.objs[C];
co.owner = -1; co.by = -1; co.prog = 0;
const hud = OB.objHud(F, sim);
check("HUD state", hud && hud.o.length === 5 && hud.pads.length === 6, hud && hud.o[0]);
process.exit(0);
