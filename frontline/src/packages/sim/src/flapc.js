"use strict";
/**
 * Designer 1 Dec ("the carrier was made to move troops, repurpose that"): in Frontline the Carrier is an APC.
 * Every Carrier rolls out with a trooper squad aboard (the transport system's cargo, transport.ts). Its driver unloads it
 * where it stands (a player: U; an AI driver: on its own, beside enemies or at a point its side does not hold), and the
 * squad marches on down the nearest lane. A fresh squad boards at once beside a friendly Command Core, Barracks or
 * forward base, or by itself after reloadSeconds anywhere.
 * State (FKit.apc: vehicle id -> {next, squad}) is plain data, so checkpoints carry it.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const transport_ts_1 = require("./transport.js");
const MAX_SEATS = require("./data.js").MAX_SEATS;
function rules(sim) { return sim.d.raw.constants.frontline?.apc ?? null; }
/** Every 20 ticks. */
function apcStep(F, sim) {
    const A = rules(sim);
    if (!A)
        return;
    // an APC deploys where it is: its unload spot rides with it (a moving Carrier keeps dropping troopers beside the hull)
    if (sim.tp)
        for (const u of sim.tp.unloads)
            if (F.apc.has(u.vehicle)) {
                const vs = sim.idToSlot.get(u.vehicle);
                if (vs !== undefined) {
                    u.x = sim.x[vs];
                    u.z = sim.z[vs];
                }
            }
    if (sim.tick % 20 !== 7)
        return;
    const d = sim.d, tr = d.constants.tickRate, ct = d.typeIds.indexOf(A.vehicle ?? "carrier");
    if (ct < 0)
        return;
    const T = sim.tp;
    for (const [vid, e] of F.apc) // gone carriers
        if (sim.idToSlot.get(vid) === undefined)
            F.apc.delete(vid);
    for (let s = 0; s < sim.hi; s++) {
        if (!sim.alive[s] || sim.etype[s] !== ct || sim.team[s] > 1 || sim.hp[s] <= 0)
            continue;
        const vid = sim.eid[s], team = sim.team[s];
        // only pilot-driven Carriers (a player or a named AI pilot): the commander's own Carriers already ferry squads (transport.ts)
        const driven = pilotDriving(F, sim, s, vid);
        if (!driven && !F.apc.has(vid))
            continue;
        let e = F.apc.get(vid);
        if (!e) {
            e = { next: sim.tick, squad: 0, sent: 0, hold: 0 };
            F.apc.set(vid, e);
        }
        const aboard = T ? T.aboard(vid).length : 0, unloading = T ? T.unloads.some((u) => u.vehicle === vid) : false;
        // the squad that got out: on down the lane (once)
        if (e.squad && aboard === 0 && !unloading && e.sent !== e.squad) {
            sendDownLane(sim, e.squad, team);
            e.sent = e.squad;
            e.next = Math.max(e.next, sim.tick + A.reloadSeconds * tr);
            e.hold = sim.tick + (A.homeHoldSeconds ?? 12) * tr; // a squad that just got out is not swapped for a new one on the spot
        }
        // reload: empty, not mid-unload, and either beside a friendly refill building or the timer is up
        if (driven && aboard === 0 && !unloading && sim.slotsLeft() >= (A.squadSize ?? 5) + 8 && (sim.tick >= e.next || (sim.tick >= e.hold && nearHome(F, sim, s, A)))) {
            const r = sim.spawnSquad(A.squadType ?? "trooper-squad", team, sim.x[s] - 6, sim.z[s], A.squadSize ?? undefined, 2);
            const res = (0, transport_ts_1.tpLoad)(sim, r.squadId, vid, team);
            if (res.ok) {
                e.squad = r.squadId;
                e.next = sim.tick + A.reloadSeconds * tr;
            }
            continue;
        }
        // an AI driver unloads by itself: enemies close, or a point its side does not hold
        if (driven && aboard > 0 && !unloading && !sim.driverIsPlayer(s) && (enemyNear(sim, s, team, A.autoEnemyMetres) || pointNear(sim, s, team, A.autoPointMetres)))
            (0, transport_ts_1.tpUnload)(sim, vid, sim.x[s], sim.z[s], team);
    }
}
exports.apcStep = apcStep;
/** A pilot driving a Carrier unloads its squad where it stands. null or a refusal reason. */
function apcDeploy(F, sim, pid) {
    const p = sim.pilots.get(pid), A = rules(sim);
    if (!A || !p || p.state !== 0 || !p.vehicle)
        return "notInCarrier";
    const s = sim.idToSlot.get(p.vehicle);
    if (s === undefined || sim.d.typeIds[sim.etype[s]] !== (A.vehicle ?? "carrier"))
        return "notInCarrier";
    const T = sim.tp;
    if (!T || T.aboard(p.vehicle).length === 0)
        return "empty";
    const r = (0, transport_ts_1.tpUnload)(sim, p.vehicle, sim.x[s], sim.z[s], sim.team[s]);
    return r.ok ? null : r.reason ?? "refused";
}
exports.apcDeploy = apcDeploy;
/** HUD: squads aboard / seconds to the next squad, for the carrier vid. */
function apcHud(F, sim, vid) {
    const e = F.apc.get(vid), T = sim.tp;
    if (!e)
        return null;
    const n = T ? T.aboard(vid).length : 0;
    return { aboard: n, next: n ? 0 : Math.max(0, Math.ceil((e.next - sim.tick) / sim.d.constants.tickRate)) };
}
exports.apcHud = apcHud;
/** A player or a named AI pilot (flbots) at the wheel (not one of the commander's crews). */
function pilotDriving(F, sim, s, vid) {
    const pid = sim.occ[s * MAX_SEATS + sim.d.tDriverSeat[sim.etype[s]]];
    return pid !== 0 && (sim.driverIsPlayer(s) || sim.isBotPilot(pid));
}
function nearHome(F, sim, s, A) {
    const r2 = (A.homeMetres ?? 180) ** 2;
    for (let o = 0; o < sim.hi; o++)
        if (sim.alive[o] && sim.team[o] === sim.team[s] && F.refill[sim.etype[o]] === 1 && (sim.x[o] - sim.x[s]) ** 2 + (sim.z[o] - sim.z[s]) ** 2 <= r2)
            return true;
    return false;
}
function enemyNear(sim, s, team, R) {
    const r2 = R * R, d = sim.d;
    for (let o = 0; o < sim.hi; o++) {
        if (!sim.alive[o] || sim.team[o] === team || sim.team[o] > 1 || d.tStructure[sim.etype[o]] || (d.tAir[sim.etype[o]] && sim.airborne[o] !== 0))
            continue;
        if ((sim.x[o] - sim.x[s]) ** 2 + (sim.z[o] - sim.z[s]) ** 2 <= r2 && sim.isDetectedBy(sim.eid[o], team))
            return true;
    }
    return false;
}
function pointNear(sim, s, team, R) {
    const P = sim.pts;
    if (!P)
        return false;
    for (let p = 0; p < P.n; p++)
        if (P.owner[p] !== team && (P.px[p] - sim.x[s]) ** 2 + (P.pz[p] - sim.z[s]) ** 2 <= R * R)
            return true;
    return false;
}
/** The squad marches on along the nearest lane toward the enemy Core, from the waypoint ahead of it. */
function sendDownLane(sim, squadId, team) {
    const sq = sim.squads.get(squadId);
    if (!sq || !sq.members.length || !sim.lanes)
        return;
    const s0 = sim.idToSlot.get(sq.members[0]);
    if (s0 === undefined)
        return;
    const x = sim.x[s0], z = sim.z[s0], L = sim.lanes;
    let best = null;
    for (let i = 0; i < L.rules.paths.length; i++) {
        const P = L.path(team, i);
        for (let k = 0; k < P.length; k++) {
            const dd = (P[k][0] - x) ** 2 + (P[k][1] - z) ** 2;
            if (!best || dd < best.dd)
                best = { dd, P, k };
        }
    }
    if (!best)
        return;
    const wps = best.P.slice(Math.min(best.k + 1, best.P.length - 1)).map(([a, b]) => [a, b]);
    sim.order(sq.members, { type: "attackMove", waypoints: wps });
}
