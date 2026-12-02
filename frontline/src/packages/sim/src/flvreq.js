"use strict";
/**
 * Designer 1 Dec ("J request: requests the AI to build something and pilot it to the requester for pickup; it goes in
 * the queue if it cannot be built right now"): a pilot asks its side's AI for a vehicle. It is queued at the side's own
 * building that makes it (the shortest queue, then the nearest), waits there like any queued item (short of ore / gas,
 * caps), rolls out with an AI crew, and the crew drives (or flies) it to the requester. Beside the requester the driver
 * gets out (the crew walks home) and the vehicle is held for the requester (FKit.dropped: no AI pilot takes it) until
 * they board it or 120 s pass.
 * State: FKit.vreq (plain records) and FKit.vreqEv (the event cursor), so checkpoints carry it.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const events_ts_1 = require("./events.js");
const R = { arriveMetres: 28, airArriveMetres: 40, holdSeconds: 120, maxPerPilot: 1 };
exports.VREQ_RULES = R;
/** The vehicle types a pilot may request: crewable vehicles (a driver seat) one of the team's building types makes. */
function requestable(sim) {
    const d = sim.d, out = [];
    for (let t = 0; t < d.unitCount; t++)
        if (!d.tStructure[t] && d.tDriverSeat[t] >= 0 && !d.tPilot[t] && d.tSquadSize[t] <= 1 && d.tCostOre[t] + d.tCostGas[t] > 0 && (d.raw.units[t]?.category ?? "combat") === "combat")
            out.push(t);
    return out;
}
exports.requestable = requestable;
/** The team's buildings that can make type t now (alive, finished), best first: shortest queue, then nearest (x, z). */
function makers(sim, team, t, x, z) {
    const d = sim.d, out = [];
    for (let s = 0; s < sim.hi; s++) {
        if (!sim.alive[s] || sim.team[s] !== team || sim.hp[s] <= 0)
            continue;
        const bt = sim.etype[s];
        if (!d.tStructure[bt] || !d.tProduces[bt].includes(t) || !(d.tProducesTierMask[bt] & (1 << d.tTier[t])))
            continue;
        if (sim.con && sim.con.underConstruction(sim.eid[s]))
            continue;
        const q = sim.prod.get(sim.eid[s]);
        out.push({ id: sim.eid[s], q: q ? q.items.length : 0, dist: Math.hypot(sim.x[s] - x, sim.z[s] - z) });
    }
    out.sort((a, b) => a.q - b.q || a.dist - b.dist || a.id - b.id);
    return out;
}
function placeOf(sim, p) {
    const s = sim.idToSlot.get(p.state === 0 ? p.vehicle : p.entity);
    return s === undefined ? null : [sim.x[s], sim.z[s]];
}
/** Pilot pid asks for a vehicle of type id `typeId`. null on success, else the refusal reason. */
function requestVehicle(F, sim, pid, typeId) {
    const p = sim.pilots.get(pid), d = sim.d;
    if (!p)
        return "noPilot";
    const t = d.typeIds.indexOf(typeId);
    if (t < 0 || !requestable(sim).includes(t))
        return "notRequestable";
    const old = F.vreq.findIndex((r) => r.pid === pid && r.phase === 2); // one waiting for pickup is let go for the new one
    if (old >= 0) {
        release(F, F.vreq[old]);
        F.vreq.splice(old, 1);
    }
    if (F.vreq.filter((r) => r.pid === pid).length >= R.maxPerPilot)
        return "alreadyRequested";
    const at = placeOf(sim, p) ?? [0, 0], ms = makers(sim, p.team, t, at[0], at[1]);
    if (!ms.length)
        return d.tProduces.some((list, bt) => d.tStructure[bt] && list.includes(t)) ? (sim.tierOpen(p.team, d.tTier[t]) ? "noBuilding" : "tierLocked") : "noBuilding";
    let why = "noBuilding";
    for (const m of ms) {
        const r = sim.addToQueue(m.id, typeId, p.team, -1, true);
        if (r.ok) {
            F.vreq.push({ pid, team: p.team, t, b: m.id, vid: 0, phase: 0, at: sim.tick, until: 0, landing: 0 });
            return null;
        }
        why = r.reason ?? why;
    }
    return why;
}
exports.requestVehicle = requestVehicle;
/** The pilot drops its request: a queued item is cancelled (refunded by the queue), a vehicle already out is let go. */
function cancelRequest(F, sim, pid) {
    const i = F.vreq.findIndex((r) => r.pid === pid);
    if (i < 0)
        return false;
    const r = F.vreq[i];
    if (r.phase === 0) {
        const q = sim.prod.get(r.b);
        if (q) {
            // the last queued item of this type (the newest: most likely ours)
            for (let k = q.items.length - 1; k >= 0; k--)
                if (q.items[k].type === r.t) {
                    sim.cancelProduction(r.b, k, r.team);
                    break;
                }
        }
    }
    release(F, r);
    F.vreq.splice(i, 1);
    return true;
}
exports.cancelRequest = cancelRequest;
function release(F, r) {
    if (r.vid && F.dropped.get(r.pid) === r.vid)
        F.dropped.delete(r.pid);
}
/** Every 10 ticks (FKit.step). */
function vreqStep(F, sim) {
    if (!F.vreq.length) {
        F.vreqEv = sim.events.next;
        return;
    }
    const d = sim.d, log = sim.events, tr = d.constants.tickRate;
    // rolled out: match PRODUCED events to waiting requests (first come, first served)
    for (let n = Math.max(F.vreqEv, log.next - log.count); n < log.next; n++) {
        const i = n % log.cap;
        if (log.kind[i] !== events_ts_1.EV.PRODUCED)
            continue;
        const r = F.vreq.find((q) => q.phase === 0 && q.b === log.a[i] && q.t === log.c[i] && q.team === log.team[i]);
        if (r) {
            r.vid = log.b[i];
            r.phase = 1;
            r.at = sim.tick;
        }
    }
    F.vreqEv = log.next;
    for (let k = F.vreq.length - 1; k >= 0; k--) {
        const r = F.vreq[k], p = sim.pilots.get(r.pid);
        if (!p || p.team !== r.team) {
            release(F, r);
            F.vreq.splice(k, 1);
            continue;
        }
        if (r.phase === 0) {
            if (sim.idToSlot.get(r.b) === undefined || !sim.prod.get(r.b)?.items.some((it) => it.type === r.t)) { // the building fell / the item went
                F.vreq.splice(k, 1);
                continue;
            }
            continue;
        }
        const vs = sim.idToSlot.get(r.vid);
        if (vs === undefined || !sim.alive[vs] || sim.hp[vs] <= 0) {
            release(F, r);
            F.vreq.splice(k, 1);
            continue;
        }
        if (p.state === 0 && p.vehicle === r.vid) { // picked up
            release(F, r);
            F.vreq.splice(k, 1);
            continue;
        }
        const air = d.tAir[sim.etype[vs]] === 1;
        if (r.phase === 1) { // driving to the requester (or to the Core door while they are dead / inside)
            const at = p.state === 0 || p.state === 1 ? placeOf(sim, p) : null;
            if (!at)
                continue; // wait where it is until the requester is back out
            const dist = Math.hypot(sim.x[vs] - at[0], sim.z[vs] - at[1]), near = air ? R.airArriveMetres : R.arriveMetres;
            if (dist <= near) {
                // arrived: hold, the driver climbs out, the vehicle is kept for the requester
                sim.order([r.vid], { type: "move", x: sim.x[vs], z: sim.z[vs] });
                const ds = d.tDriverSeat[sim.etype[vs]], dp = sim.occ[vs * MAX_SEATS() + ds];
                if (dp && !sim.isBotPilot(dp) && !sim.driverIsPlayer(vs) && (!air || sim.airS[vs] === 0))
                    sim.exit(dp, r.team);
                if (!air || sim.airS[vs] === 0) {
                    F.dropped.set(r.pid, r.vid);
                    r.phase = 2;
                    r.until = sim.tick + R.holdSeconds * tr;
                }
                else {
                    r.landing = 1; // moveUnit sets it down (sim.ts: a requested aircraft landing)
                }
                continue;
            }
            // (re)steer every second toward where the requester is now, a little short of them
            if (sim.tick % tr < 10) {
                const k2 = Math.max(0, (dist - near * 0.6) / dist);
                sim.order([r.vid], { type: "move", x: sim.x[vs] + (at[0] - sim.x[vs]) * k2, z: sim.z[vs] + (at[1] - sim.z[vs]) * k2 });
            }
            continue;
        }
        if (r.phase === 2 && sim.tick >= r.until) { // never picked up: let it go
            release(F, r);
            F.vreq.splice(k, 1);
        }
    }
}
exports.vreqStep = vreqStep;
/** HUD: the pilot's request (type index, phase 0 queued / 1 on its way / 2 waiting, queue place, metres away, seconds held). */
function vreqHud(F, sim, pid) {
    const r = F.vreq.find((q) => q.pid === pid);
    if (!r)
        return null;
    const out = { t: r.t, phase: r.phase, b: r.b, vid: r.vid, place: 0, dist: 0, left: 0, hold: 0 };
    if (r.phase === 0) {
        const q = sim.prod.get(r.b);
        out.place = q ? q.items.findIndex((it) => it.type === r.t) + 1 : 0;
        out.hold = q ? q.hold : 0;
    }
    else {
        const vs = sim.idToSlot.get(r.vid), p = sim.pilots.get(pid), at = p ? placeOf(sim, p) : null;
        if (vs !== undefined && at)
            out.dist = Math.round(Math.hypot(sim.x[vs] - at[0], sim.z[vs] - at[1]));
        if (r.phase === 2)
            out.left = Math.max(0, Math.ceil((r.until - sim.tick) / sim.d.constants.tickRate));
    }
    return out;
}
exports.vreqHud = vreqHud;
let MS = 0;
function MAX_SEATS() { return MS || (MS = require("./data.js").MAX_SEATS); }
