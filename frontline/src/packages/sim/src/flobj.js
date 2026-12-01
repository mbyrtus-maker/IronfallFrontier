"use strict";
/**
 * Designer 29 Nov: neutral map objectives between the lanes (Frontline). Pilots (players and named AI pilots) capture
 * them by standing (or parking a ground vehicle) in the ring with no enemy pilot there.
 *   laser   Orbital Uplink: every intervalSeconds the owner's orbital laser burns the biggest enemy target in range.
 *   titan   Titan bay: holding it charges the Titan (a heavily armoured Strider); at full charge it stands up for the
 *           holder, empty, for a player or a named AI pilot to take. One at a time; the bay recharges after it dies.
 *   mortar  Reinforced mortar emplacement: shells enemies in range; slow to capture; the owner's troops inside it take
 *           less damage.
 *   cloak   Cloaking field generator: the holder earns field charges (limited uses); a pilot spends one to cloak
 *           every friend within the radius for a few seconds (enemies see them only close up).
 *   boost   Lane boost pads (owned by the side they are on): a friend crossing one moves faster for a few seconds.
 * State is plain data on FKit (objs, cloaks, boosted, cloakCharges, titans, objDuty) so checkpoints carry it.
 * Events: CALL_EFFECT sub OBJ_SUB, a = objective index, b = team, c = extra, d = OE_* kind, v1 v2 = position.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const events_ts_1 = require("./events.js");
exports.OBJ_SUB = 15;
exports.OE_CAPTURED = 0, exports.OE_LASER_WARN = 1, exports.OE_LASER_FIRE = 2, exports.OE_MORTAR_FIRE = 3, exports.OE_MORTAR_HIT = 4;
exports.OE_CLOAK = 5, exports.OE_TITAN = 6, exports.OE_NEUTRAL = 7, exports.OE_BOOST = 8, exports.OE_CLOAK_END = 9;
function rules(sim) { return sim.d.raw.constants.frontline?.objectives ?? null; }
exports.objRules = rules;
function ev(sim, i, team, c, kind, x, z) {
    sim.events.push(events_ts_1.EV.CALL_EFFECT, sim.tick, team, i, team, c, kind, x, z, exports.OBJ_SUB);
}
/** Creates the objectives (first step). */
function objInit(F, sim) {
    const O = rules(sim);
    F.objInited = true;
    if (!O)
        return;
    const tr = sim.d.constants.tickRate;
    const LR = sim.lanes ? sim.lanes.rules : null; // designer 30 Nov: each planet's lane map places its own objectives
    F.objs = (LR?.objectives ?? O.list).map((o) => ({ kind: o.kind, x: o.x, z: o.z, r: o.radiusMetres ?? O.captureRadiusMetres, owner: -1, prog: 0, by: -1,
        need: (o.captureSeconds ?? O.captureSeconds) * tr, next: 0, charge: 0, warn: null, contested: false }));
    F.pads = (LR?.pads ?? O.boost?.pads ?? []).map(([x, z, team, yaw]) => ({ x, z, team, yaw: yaw ?? 0 }));
    F.boostObj = F.objs.findIndex((o) => o.kind === "boost"); // designer 29 Nov: the Boost Relay turns every pad on for its holder
}
exports.objInit = objInit;
/** The slots (body or vehicle) of live pilots by team, with their pilot ids (ground only). */
function pilotPlaces(sim) {
    const out = [];
    for (const p of sim.pilots.values()) {
        let s;
        if (p.state === 1)
            s = sim.idToSlot.get(p.entity);
        else if (p.state === 0 && p.vehicle)
            s = sim.idToSlot.get(p.vehicle);
        if (s === undefined || !sim.alive[s] || (sim.d.tAir[sim.etype[s]] && sim.airborne[s] !== 0))
            continue;
        out.push({ s, pid: p.id, player: p.player, team: p.team, x: sim.x[s], z: sim.z[s] });
    }
    return out;
}
function objStep(F, sim) {
    if (!F.objInited)
        objInit(F, sim);
    if (!F.objs.length)
        return;
    const O = rules(sim), tr = sim.d.constants.tickRate, t = sim.tick;
    if (t % 5 === 0)
        boostStep(F, sim, O);
    if (F.cloaks.length && t % 10 === 0) {
        const live = F.cloaks.filter((c) => c.until > t);
        for (const c of F.cloaks)
            if (c.until <= t)
                ev(sim, -1, c.team, 0, exports.OE_CLOAK_END, c.x, c.z);
        F.cloaks = live;
    }
    if (t % tr === 0)
        captureStep(F, sim, O, tr);
    for (let i = 0; i < F.objs.length; i++) {
        const o = F.objs[i];
        if (o.kind === "laser")
            laserStep(F, sim, O.laser, o, i, tr);
        else if (o.kind === "mortar")
            mortarStep(F, sim, O.mortar, o, i, tr);
        else if (o.kind === "titan" && t % tr === 0)
            titanStep(F, sim, O.titan, o, i, tr);
        else if (o.kind === "cloak" && t % tr === 0 && o.owner >= 0) {
            o.charge++;
            if (o.charge >= O.cloak.chargeEverySeconds) {
                o.charge = 0;
                F.cloakCharges[o.owner] = Math.min(O.cloak.maxCharges, F.cloakCharges[o.owner] + 1);
            }
        }
    }
}
exports.objStep = objStep;
function captureStep(F, sim, O, tr) {
    const P = pilotPlaces(sim);
    for (let i = 0; i < F.objs.length; i++) {
        const o = F.objs[i], n = [0, 0], who = [];
        for (const q of P) {
            if (q.team > 1 || (q.x - o.x) ** 2 + (q.z - o.z) ** 2 > o.r * o.r)
                continue;
            n[q.team]++;
            who.push(q);
        }
        o.contested = n[0] > 0 && n[1] > 0;
        if (o.contested || (n[0] === 0 && n[1] === 0)) {
            if (!o.contested && o.owner < 0 && o.prog > 0) // nobody there: an unfinished capture fades
                o.prog = Math.max(0, o.prog - tr);
            continue;
        }
        const team = n[0] > 0 ? 0 : 1, rate = tr * Math.min(3, 1 + (n[team] - 1) * 0.5); // more pilots: faster, up to 2x
        if (o.owner === team) {
            o.prog = o.need;
            o.by = team;
            continue;
        }
        if (o.by !== team) { // the other side's progress (or ownership) has to be undone first
            o.prog -= rate;
            if (o.prog <= 0) {
                o.prog = 0;
                if (o.owner >= 0) {
                    ev(sim, i, o.owner, 0, exports.OE_NEUTRAL, o.x, o.z);
                    o.owner = -1;
                }
                o.by = team;
            }
            continue;
        }
        o.prog += rate;
        if (o.prog >= o.need) {
            o.prog = o.need;
            o.owner = team;
            o.charge = 0;
            ev(sim, i, team, who.length, exports.OE_CAPTURED, o.x, o.z);
            const G = F.R.grades;
            if (G)
                for (const q of who)
                    if (q.team === team && q.player >= 0)
                        F.pay(sim, q.player, team, G.income.objective, "objective");
        }
    }
}
/** Biggest enemy (of team) within range of (x, z): vehicles and structures by max health; pilots count little. */
function bestTarget(sim, team, x, z, range, minRange, sees = 0) {
    let best = -1, bv = 0;
    const d = sim.d;
    for (let s = 0; s < sim.hi; s++) {
        if (!sim.alive[s] || sim.team[s] === team || sim.team[s] > 1 || sim.hp[s] <= 0)
            continue;
        const t = sim.etype[s];
        if (d.tAir[t] && sim.airborne[s] !== 0)
            continue;
        const dd = (sim.x[s] - x) ** 2 + (sim.z[s] - z) ** 2;
        if (dd > range * range || dd < minRange * minRange)
            continue;
        if (dd > sees * sees && !sim.isDetectedBy(sim.eid[s], team))
            continue; // (its own sensors see sees metres round it)
        const v = (t === d.pilotType ? 300 : d.tStructure[t] ? d.tHp[t] * 0.35 : d.tHp[t] + 400) - Math.sqrt(dd) * 0.2; // vehicles first
        if (v > bv) {
            bv = v;
            best = s;
        }
    }
    return best;
}
function hurt(sim, team, x, z, r, dmg) {
    const n = sim.callAreaTeam ? sim.callAreaTeam(x, z, r, dmg, "explosive", team, 0) : sim.callArea(x, z, r, dmg, "explosive", team, 0);
    return n;
}
function laserStep(F, sim, L, o, i, tr) {
    const t = sim.tick;
    if (o.warn && t >= o.warn.at) { // designer 30 Nov: a beam that burns for beamSeconds, crawling toward the nearest enemy
        o.beam = { x: o.warn.x, z: o.warn.z, team: o.warn.team, until: t + Math.round(L.beamSeconds * tr) };
        ev(sim, i, o.warn.team, Math.round(L.beamSeconds * 10), exports.OE_LASER_FIRE, o.warn.x, o.warn.z);
        o.warn = null;
    }
    if (o.beam) {
        const b = o.beam;
        if (t >= b.until)
            o.beam = null;
        else {
            // track: toward the nearest enemy ground target within trackMetres of the beam
            let best = -1, bd = L.trackMetres * L.trackMetres;
            for (let s = 0; s < sim.hi; s++) {
                if (!sim.alive[s] || sim.team[s] === b.team || sim.team[s] > 1 || sim.hp[s] <= 0)
                    continue;
                const ty = sim.etype[s];
                if (sim.d.tAir[ty] && sim.airborne[s] !== 0)
                    continue;
                const dd = (sim.x[s] - b.x) ** 2 + (sim.z[s] - b.z) ** 2;
                if (dd < bd) {
                    bd = dd;
                    best = s;
                }
            }
            if (best >= 0) {
                const dx = sim.x[best] - b.x, dz = sim.z[best] - b.z, d = Math.hypot(dx, dz), step = L.trackSpeed / tr;
                if (d > 0.01) {
                    const k = Math.min(1, step / d);
                    b.x += dx * k;
                    b.z += dz * k;
                }
            }
            if (t % 4 === 0) // annihilating: dps in pulses of 4 ticks, enemies only
                hurt(sim, b.team, b.x, b.z, L.radiusMetres, L.dps * 4 / tr);
        }
    }
    if (o.owner < 0 || o.warn || o.beam) {
        if (o.owner < 0)
            o.next = Math.max(o.next, t + 10 * tr); // a fresh owner waits a little before the first shot
        return;
    }
    if (t < o.next)
        return;
    const s = bestTarget(sim, o.owner, o.x, o.z, L.rangeMetres, 0, L.seesMetres);
    if (s < 0) {
        o.next = t + 2 * tr;
        return;
    }
    o.next = t + L.intervalSeconds * tr;
    o.warn = { at: t + Math.round(L.warnSeconds * tr), x: sim.x[s], z: sim.z[s], team: o.owner };
    ev(sim, i, o.owner, Math.round(L.warnSeconds * 10), exports.OE_LASER_WARN, sim.x[s], sim.z[s]);
}
function mortarStep(F, sim, M, o, i, tr) {
    const t = sim.tick;
    if (o.shells && o.shells.length) {
        const keep = [];
        for (const q of o.shells) {
            if (t < q.at) {
                keep.push(q);
                continue;
            }
            hurt(sim, q.team, q.x, q.z, M.radiusMetres, M.damage);
            ev(sim, i, q.team, 0, exports.OE_MORTAR_HIT, q.x, q.z);
        }
        o.shells = keep;
    }
    if (o.owner < 0 || t < o.next)
        return;
    const s = bestTarget(sim, o.owner, o.x, o.z, M.rangeMetres, M.minRangeMetres, M.seesMetres);
    if (s < 0) {
        o.next = t + tr;
        return;
    }
    o.next = t + M.intervalSeconds * tr;
    // a little spread (deterministic: from the tick)
    const a = (t * 2.39996) % (Math.PI * 2), sp = (t % 7) / 7 * M.spreadMetres;
    const x = sim.clampMap(sim.x[s] + Math.cos(a) * sp), z = sim.clampMap(sim.z[s] + Math.sin(a) * sp);
    (o.shells ??= []).push({ at: t + Math.round(M.flightSeconds * tr), x, z, team: o.owner });
    ev(sim, i, o.owner, Math.round(M.flightSeconds * 10), exports.OE_MORTAR_FIRE, x, z);
}
function titanStep(F, sim, T, o, i, tr) {
    const live = F.titans.filter((v) => { const s = sim.idToSlot.get(v); return s !== undefined && sim.alive[s]; });
    F.titans = live;
    if (o.owner < 0 || live.length || o.contested)
        return;
    if (o.cool > sim.tick)
        return;
    o.charge++;
    if (o.charge < T.chargeSeconds)
        return;
    o.charge = 0;
    o.cool = sim.tick + T.cooldownSeconds * tr;
    const id = sim.spawnUnit(T.unit, o.owner, o.x + T.standOffMetres, o.z + T.standOffMetres, { crew: "none" });
    if (id) {
        F.titans.push(id);
        ev(sim, i, o.owner, 0, exports.OE_TITAN, o.x + T.standOffMetres, o.z + T.standOffMetres);
    }
}
function boostStep(F, sim, O) {
    const B = O.boost, t = sim.tick;
    if (!B || !F.pads.length)
        return;
    for (const [k, u] of F.boosted)
        if (u <= t)
            F.boosted.delete(k);
    const own = padOwner(F, -1);
    if (own === -2)
        return; // the relay is neutral: every pad is off
    const r2 = B.radiusMetres * B.radiusMetres, dur = Math.round((B.seconds + (B.fadeSeconds ?? 0)) * sim.d.constants.tickRate);
    for (let s = 0; s < sim.hi; s++) {
        if (!sim.alive[s] || sim.team[s] > 1)
            continue;
        const ty = sim.etype[s];
        if (sim.d.tStructure[ty] || (sim.d.tAir[ty] && sim.airborne[s] !== 0))
            continue;
        for (let p = 0; p < F.pads.length; p++) {
            const pad = F.pads[p];
            if ((own >= 0 ? own : pad.team) !== sim.team[s] || (sim.x[s] - pad.x) ** 2 + (sim.z[s] - pad.z) ** 2 > r2)
                continue;
            const id = sim.eid[s], had = F.boosted.get(id) ?? 0;
            F.boosted.set(id, t + dur);
            if (had <= t && sim.d.tDriverSeat[ty] >= 0 && sim.nOcc[s] > 0)
                ev(sim, p, pad.team, id, exports.OE_BOOST, pad.x, pad.z);
            break;
        }
    }
}
/** Who the pads work for: the Boost Relay's holder; -2 when it is neutral; -1 (no relay on the map): each pad its own side. */
function padOwner(F) {
    const i = F.boostObj ?? -1;
    if (i < 0 || !F.objs[i])
        return -1;
    return F.objs[i].owner >= 0 ? F.objs[i].owner : -2;
}
exports.padOwner = padOwner;
/** Speed multiplier from a boost pad for slot s. */
function boostMul(F, sim, s) {
    const u = F.boosted.get(sim.eid[s]);
    if (u === undefined || u <= sim.tick)
        return 1;
    const B = rules(sim).boost, tr = sim.d.constants.tickRate, left = (u - sim.tick) / tr, fade = B.fadeSeconds ?? 0;
    const top = sim.etype[s] === sim.d.pilotType ? (B.footMul ?? B.mul) : B.mul; // the afterburner kick, then it eases off
    return fade > 0 && left < fade ? 1 + (top - 1) * (left / fade) : top;
}
exports.boostMul = boostMul;
/** Is slot o (an entity of a team) inside an active cloak field of its own team? */
function cloaked(F, sim, o) {
    const tm = sim.team[o];
    for (const c of F.cloaks)
        if (c.team === tm && c.until > sim.tick && (sim.x[o] - c.x) ** 2 + (sim.z[o] - c.z) ** 2 <= c.r * c.r)
            return true;
    return false;
}
exports.cloaked = cloaked;
/** A pilot spends one of its team's cloak charges: a field round it. Returns null or a refusal reason. */
function useCloak(F, sim, pid) {
    const O = rules(sim), p = sim.pilots.get(pid);
    if (!O || !p || (p.state !== 0 && p.state !== 1))
        return "noPilot";
    const tm = p.team;
    if (!(F.cloakCharges[tm] > 0))
        return "noCharges";
    const s = p.state === 1 ? sim.idToSlot.get(p.entity) : sim.idToSlot.get(p.vehicle);
    if (s === undefined)
        return "noPilot";
    F.cloakCharges[tm]--;
    const C = O.cloak, until = sim.tick + Math.round(C.seconds * sim.d.constants.tickRate);
    F.cloaks.push({ team: tm, x: sim.x[s], z: sim.z[s], r: C.radiusMetres, until, by: pid });
    ev(sim, -1, tm, Math.round(C.seconds), exports.OE_CLOAK, sim.x[s], sim.z[s]);
    return null;
}
exports.useCloak = useCloak;
/** Damage multiplier on slot e from the objectives: the Titan's armour, the reinforced emplacement's cover. */
function objDamageMul(F, sim, e) {
    let m = 1;
    if (F.titans.length && F.titans.includes(sim.eid[e]))
        m *= rules(sim).titan.damageTakenMul;
    for (const o of F.objs)
        if (o.kind === "mortar" && o.owner === sim.team[e] && (sim.x[e] - o.x) ** 2 + (sim.z[e] - o.z) ** 2 <= o.r * o.r) {
            m *= rules(sim).mortar.coverDamageMul;
            break;
        }
    return m;
}
exports.objDamageMul = objDamageMul;
/** For the HUD: [kind, owner, progress 0-100 toward `by`, by, contested, charge 0-100, x, z]. */
function objHud(F, sim) {
    const O = rules(sim);
    if (!O || !F.objs.length)
        return null;
    const tr = sim.d.constants.tickRate;
    return {
        o: F.objs.map((o) => [o.kind, o.owner, Math.round(o.prog / o.need * 100), o.by, o.contested ? 1 : 0,
            o.kind === "titan" ? (F.titans.length ? 100 : Math.round(o.charge / O.titan.chargeSeconds * 100)) : o.kind === "cloak" ? Math.round(o.charge / O.cloak.chargeEverySeconds * 100) : o.kind === "laser" && o.owner >= 0 ? Math.max(0, Math.round((o.next - sim.tick) / tr)) : 0,
            o.x, o.z]),
        pads: F.pads.map((p) => { const own = padOwner(F); const tm = own === -1 ? p.team : own === -2 ? -1 : own; return [p.x, p.z, tm, tm >= 0 && tm !== p.team ? p.yaw + Math.PI : p.yaw]; }),
        cloak: F.cloakCharges.slice(),
        fields: F.cloaks.map((c) => [Math.round(c.x), Math.round(c.z), c.r, c.team, Math.max(0, Math.ceil((c.until - sim.tick) / tr))]),
        titans: F.titans.slice(),
        beams: F.objs.filter((o) => o.beam).map((o) => [Math.round(o.beam.x * 10) / 10, Math.round(o.beam.z * 10) / 10, o.beam.team, Math.max(0, (o.beam.until - sim.tick) / tr)]),
        boosted: [...F.boosted].filter(([, u]) => u > sim.tick).map(([k]) => k),
    };
}
exports.objHud = objHud;
/** Named AI pilots: which objective (index) should the bot with pilot id pid go for, or -1. One bot per team at a time,
 *  re-chosen every 20 s: an objective the team does not hold (or one of its own under attack), nearest to a live bot. */
function objDuty(F, sim, team, pid, places) {
    if (!F.objs.length)
        return -1;
    const tr = sim.d.constants.tickRate, cur = F.objDuty[team];
    if (cur && sim.tick < cur.until) {
        const o = F.objs[cur.obj];
        if (o && (o.owner !== team || o.contested))
            return cur.pid === pid ? cur.obj : -1;
    }
    let best = null;
    for (let i = 0; i < F.objs.length; i++) {
        const o = F.objs[i];
        if (o.owner === team && !o.contested)
            continue;
        for (const q of places) {
            const dd = Math.hypot(q.x - o.x, q.z - o.z) - (o.kind === "laser" || o.kind === "titan" ? 250 : o.kind === "boost" ? 150 : 0);
            if (!best || dd < best.dd)
                best = { obj: i, pid: q.pid, dd };
        }
    }
    F.objDuty[team] = best ? { obj: best.obj, pid: best.pid, until: sim.tick + 45 * tr } : { obj: -1, pid: 0, until: sim.tick + 20 * tr };
    return best && best.pid === pid ? best.obj : -1;
}
exports.objDuty = objDuty;
