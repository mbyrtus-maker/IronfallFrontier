// Designer 29 Nov: credits from kills and time, grades 1-5 bought with them, their damage / armour effect, bounties.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, F = sim.fkit, G = F.R.grades;
F.bots.shop = () => {}; // (the bots buying grades would spend it)
for (let k = 0; k < 60 * tr; k++) sim.step();
const bots = F.bots.bots.map((b) => b.r.player);
const cr = bots.map((p) => F.creditsOf(p));
check("everyone earns credits over time", cr.every((c) => c >= 55), cr);
// grade maths: a Bastion at grade 5 takes 72 % of the damage
const bt = sim.d.typeIds.indexOf("bastion");
const r = sim.spawnUnit("bastion", 1, 2200, 900, { crew: "none" }), vs = sim.idToSlot.get(typeof r === "number" ? r : r.ids[0]);
sim.hitPilot = 0;
const m1 = F.gradeMul(sim, vs);
F.vgrade.set(1 * 1000 + bt, 5);
const m5 = F.gradeMul(sim, vs);
check("a grade 5 vehicle takes less damage (grade armour x its own armour perks)", m1 === 1 && Math.abs(m5 - (1 - 4 * G.vehicleArmourPerGrade) * F.perkOf(sim, 1, bt).armour) < 1e-9, { m1, m5 });
F.vgrade.delete(1000 + bt);
// buying
const pl = bots[0];
F.credits.set(pl, 1000);
check("buy loadout grade 2", F.buyGrade(sim, pl, "loadout") === null && F.loadoutGrade(pl) === 2 && F.creditsOf(pl) === 1000 - G.loadoutCost[2]);
check("too few credits is refused", F.buyGrade(sim, pl, "vehicle", bt) === null && F.buyGrade(sim, pl, "vehicle", bt) === null && F.buyGrade(sim, pl, "vehicle", bt) === "credits", { cr: F.creditsOf(pl), g: F.vehicleGrade(0, bt) });
check("a vehicle grade is the team's", F.vehicleGrade(sim.pilots.get(F.bots.bots[0].pid).team, bt) === 3);
// bounty
F.streak.set(bots[4], 5);
check("a 5-kill streak carries a bounty", F.bountyOf(bots[4]) === Math.min(G.bounty.max, G.bounty.perStreak * 3), F.bountyOf(bots[4]));
// a long match: the bots buy and the kills pay
const S2 = S.createScenarioSim(data, sc, map, { seed: 11, difficulty: "normal", players: 1 });
for (let k = 0; k < 600 * tr; k++) S2.step();
const F2 = S2.fkit, gs = F2.bots.bots.map((b) => F2.loadoutGrade(b.r.player)), earned = F2.bots.bots.map((b) => F2.creditsOf(b.r.player));
console.log("after 10 min: grades", gs, "credits left", earned, "vehicle grades", [...F2.vgrade], "buys", F2.bots.stats.buys);
check("the named AI pilots bought upgrades", (F2.bots.stats.buys ?? 0) >= 6 && gs.some((g) => g >= 2));
process.exit(0);
