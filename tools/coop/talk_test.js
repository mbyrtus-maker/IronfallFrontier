// Designer 29 Nov: pilot-kill events (trash talk, taunts) and the AI traits (grudges).
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const S = req("packages/sim/src/index.js"), EV = req("packages/sim/src/events.js").EV, talk = req("packages/client/src/talk.js"), FB = req("packages/sim/src/flbots.js");
const sc = req("packages/sim/fixtures/scenarios/frontline.json"), map = req("packages/sim/fixtures/maps/frontline-3.json");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const sim = S.createScenarioSim(data, sc, map, { seed: 7, difficulty: "normal", players: 1 });
const tr = sim.d.constants.tickRate, log = sim.events;
let kills = 0, last = log.next;
for (let k = 0; k < 600 * tr; k++) { sim.step(); for (let q = Math.max(last, log.next - log.count); q < log.next; q++) { const i = q % log.cap; if (log.kind[i] === EV.CALL_EFFECT && (log.flags[i] & 15) === 14) kills++; } last = log.next; }
check("pilot kills are announced (sub 14)", kills > 0, kills);
const W = ["kill", "died", "reply", "streak", "revenge"];
check("every trait has a voice with all its lines", Object.keys(FB.TRAITS).length >= 14 && Object.keys(FB.TRAITS).every((t) => talk.VOICES[t] && W.every((w) => talk.botLine("X", w, 3, t))), Object.keys(FB.TRAITS).length);
check("every named pilot's dealt trait is a sim trait", sim.fkit.bots.bots.every((b) => FB.TRAITS[b.r.trait]), sim.fkit.bots.bots.map((b) => b.r.name + ":" + b.r.trait));
const names = ["Vance", "Okoro", "Reyes", "Kade", "Morrow", "Ishi", "Brask"], deals = [1, 2, 3, 4, 5].map((sd) => JSON.stringify(FB.dealTraits(sd, names)));
check("traits are dealt differently per match seed, none repeated in a match", new Set(deals).size >= 4 && Object.values(FB.dealTraits(7, names)).length === new Set(Object.values(FB.dealTraits(7, names))).size);
check("the deal is the same for the same seed (host and guests agree)", JSON.stringify(FB.dealTraits(7, names)) === JSON.stringify(FB.dealTraits(7, names)));
// a grudge: a vengeful pilot killed by a player takes the player's lane
const ishi = sim.fkit.bots.bots.find((b) => b.r.name === "Ishi"); ishi.r = { ...ishi.r, trait: "vengeful" }; const pl = { id: 9999, player: 0, team: 0, state: 1 };
sim.pilots.set(9999, pl); sim.fkit.laneOf.set(9999, ishi.r.lane === 0 ? 2 : 0);
const want = sim.fkit.laneOf.get(9999);
sim.fkit.bots.onPilotKill(sim, 9999, ishi.pid);
check("a vengeful pilot moves to its killer's lane", ishi.r.lane === want && sim.fkit.laneOf.get(ishi.pid) === want);
sim.pilots.delete(9999);
process.exit(0);
