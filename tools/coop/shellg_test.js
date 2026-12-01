// Designer 30 Nov: ballistic rounds fall at >= 1 g, so low-gravity planets keep Halcyon's artillery ranges and flight times.
const { load, makeRequire } = require("../srcmap.js");
const { SRC, DATA } = load(require("path").join(__dirname, "../../frontline")); const req = makeRequire(SRC);
const data = req("data/load.mjs").loadDataSync((n) => DATA[n]);
const D = req("packages/sim/src/data.js");
const check = (k, ok, v) => console.log(`CHECK ${ok ? "PASS" : "FAIL"} ${k}${v !== undefined ? " " + JSON.stringify(v) : ""}`);
const h = D.compileData(data, "halcyon"), p = D.compileData(data, "pale"), c = D.compileData(data, "cinder");
const ball = h.weaponIds.filter((id, i) => h.wBallistic[i] === 1);
check("ballistic ranges on Pale equal Halcyon's", ball.every((id) => Math.abs(p.wRange[p.weaponIds.indexOf(id)] - h.wRange[h.weaponIds.indexOf(id)]) < 1e-6), ball.slice(0, 4).map((id) => [id, Math.round(p.wRange[p.weaponIds.indexOf(id)])]));
check("shell gravity: Pale 1 g, Cinder 1.5 g; the planet's own gravity is unchanged", Math.abs(p.shellGravity - 9.81) < 0.1 && Math.abs(c.shellGravity - c.gravity) < 1e-9 && p.gravity < 3, [p.gravity, p.shellGravity, c.shellGravity]);
process.exit(0);
