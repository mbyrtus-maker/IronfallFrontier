#!/usr/bin/env python3
"""Designer 30 Nov: a Frontline lane map of its own for each planet (Rust, Pale, Brume, Cinder).

Every map is point-symmetric about the centre ((x, z) -> (3000 - x, 3000 - z)): the top lane mirrors onto the bottom
lane, the mid lane onto itself. The Command Cores stay in the corners (the base layout, the opening cinematic and the
drops are relative to them). The planet's relief (sim relief.ts) raises mountains everywhere except the corridors built
from the map's points and its reliefPads (every lane bend and every objective site), so the lanes are valleys and passes.
Writes maps/frontline-<planet>.json and scenarios/frontline-<planet>.json (JS modules, like the other fixtures).
"""
import json, math, os, sys

S = 3000
C0, C1 = (430, 2570), (2570, 430)
FIX = "/home/claude/frontline/src/packages/sim/fixtures"


def M(p):
    return (S - p[0], S - p[1])


def L(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def along(path, k):
    """Point and direction at fraction k of a polyline's length."""
    seg = [L(path[i], path[i + 1]) for i in range(len(path) - 1)]
    tot, t = sum(seg), k * sum(seg)
    for i, s in enumerate(seg):
        if t <= s or i == len(seg) - 1:
            a, b = path[i], path[i + 1]
            f = t / s if s else 0
            return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), math.atan2(b[1] - a[1], b[0] - a[0])
        t -= s


# ---------------------------------------------------------------- planets
# top: the whole top lane, core 0 -> core 1, as [x, z, point type or None, name]; mid: core 0 -> just before the centre.
# jungle: off-lane resource points (team 0 side) linked to lane points. obj: laser / mortar sites on the x = z diagonal
# (team 0 side; the Titan bay and the cloak generator are their mirrors; the Boost Relay sits at the centre).
# blobs: terrain-layer features (team 0 side, mirrored): (char, cx, cz, rx, rz).
PLANETS = {
    "rust": dict(
        name="Rust: three canyons through the mesas",
        legend={".": "open-plain", "c": "canyon", "o": "crater-field", "s": "soft-ground"},
        top=[(430, 2570, None, "core"), (310, 2080, None, ""), (520, 1640, "chokepoint", "choke-top-w"), (330, 1180, None, ""),
             (560, 640, "citadel-site", "forward-nw"), (1150, 330, None, ""), (1620, 520, "chokepoint", "choke-top-n"), (2080, 300, None, ""), (2570, 430, None, "core")],
        mid=[(430, 2570, None, "core"), (860, 2380, None, ""), (780, 1960, "chokepoint", "mid-w1"), (1180, 1760, None, ""), (1320, 1420, "chokepoint", "mid-w2")],
        jungle=[("ore-field", (1050, 1330), ["mid-w2", "choke-top-w"]), ("gas-vent", (1180, 2280), ["mid-w1", "BOT"])],
        home_ore=(780, 2380), home_gas=(700, 2120),
        obj=dict(laser=(960, 960), mortar=(560, 1000)),
        blobs=[("c", 900, 1600, 160, 90), ("o", 1700, 2350, 170, 130), ("s", 2350, 2650, 150, 120), ("c", 250, 250, 160, 160)],
    ),
    "pale": dict(
        name="Pale: ice valleys between alpine peaks",
        legend={".": "open-plain", "i": "ice-glass-flats", "o": "crater-field"},
        top=[(430, 2570, None, "core"), (620, 2120, None, ""), (420, 1720, "chokepoint", "choke-top-w"), (650, 1250, None, ""),
             (430, 800, None, ""), (760, 470, "citadel-site", "forward-nw"), (1250, 640, "chokepoint", "choke-top-n"), (1800, 380, None, ""), (2570, 430, None, "core")],
        mid=[(430, 2570, None, "core"), (900, 2150, "chokepoint", "mid-w1"), (980, 1700, None, ""), (1250, 1640, "chokepoint", "mid-w2")],
        jungle=[("ore-field", (1080, 1120), ["mid-w2", "choke-top-w"]), ("gas-vent", (1320, 2200), ["mid-w1", "BOT"])],
        home_ore=(820, 2420), home_gas=(640, 2200),
        obj=dict(laser=(880, 880), mortar=(1200, 1200)),
        blobs=[("i", 1500, 1500, 140, 140), ("i", 850, 1450, 130, 220), ("o", 1900, 2500, 160, 110), ("i", 300, 300, 200, 200)],
    ),
    "brume": dict(
        name="Brume: three valleys round the misty lakes",
        legend={".": "open-plain", "~": "liquid", "s": "soft-ground", "f": "rock-forest-ruins"},
        top=[(430, 2570, None, "core"), (360, 1980, "chokepoint", "choke-top-w"), (620, 1500, None, ""), (360, 1000, None, ""),
             (480, 480, "citadel-site", "forward-nw"), (1000, 620, None, ""), (1500, 360, "chokepoint", "choke-top-n"), (2020, 620, None, ""), (2570, 430, None, "core")],
        mid=[(430, 2570, None, "core"), (760, 2140, None, ""), (1120, 2050, "chokepoint", "mid-w1"), (1100, 1640, None, ""), (1360, 1580, "chokepoint", "mid-w2")],
        jungle=[("ore-field", (980, 1200), ["mid-w2", "choke-top-w"]), ("gas-vent", (1500, 2250), ["mid-w1", "BOT"])],
        home_ore=(760, 2440), home_gas=(560, 2200),
        obj=dict(laser=(800, 800), mortar=(1120, 1120)),
        blobs=[("~", 1250, 1300, 120, 90), ("~", 1700, 1250, 90, 120), ("~", 850, 1650, 120, 160), ("f", 1900, 2400, 180, 120), ("s", 260, 1300, 120, 260)],
    ),
    "cinder": dict(
        name="Cinder: lanes between the lava rivers and cones",
        legend={".": "open-plain", "L": {"type": "liquid", "lava": True}, "r": "ridge", "s": "soft-ground"},
        top=[(430, 2570, None, "core"), (540, 2100, None, ""), (330, 1650, "chokepoint", "choke-top-w"), (560, 1150, None, ""),
             (380, 620, "citadel-site", "forward-nw"), (900, 520, None, ""), (1400, 300, "chokepoint", "choke-top-n"), (1950, 520, None, ""), (2570, 430, None, "core")],
        mid=[(430, 2570, None, "core"), (980, 2420, None, ""), (1020, 1980, "chokepoint", "mid-w1"), (1380, 1860, None, ""), (1240, 1520, "chokepoint", "mid-w2")],
        jungle=[("ore-field", (1000, 1350), ["mid-w2", "choke-top-w"]), ("gas-vent", (1550, 2300), ["mid-w1", "BOT"])],
        home_ore=(700, 2400), home_gas=(820, 2180),
        obj=dict(laser=(860, 860), mortar=(640, 1150)),
        blobs=[("L", 820, 1600, 90, 230), ("L", 1400, 1150, 200, 70), ("s", 1800, 2600, 200, 140), ("L", 2300, 2300, 150, 150)],
    ),
}


def build(planet, P):
    top = [(x, z) for x, z, _, _ in P["top"]]
    bottom = [M(p) for p in reversed(top)]
    mid_half = [(x, z) for x, z, _, _ in P["mid"]]
    mid = mid_half + [(1500, 1500)] + [M(p) for p in reversed(mid_half)]
    lanes = [("top", top), ("mid", mid), ("bottom", bottom)]

    # ---- strategic points (team 0 side + mirrors)
    pts = {}

    def add(pid, typ, xz, owner, radius, links):
        pts[pid] = dict(id=pid, type=typ, x=round(xz[0]), z=round(xz[1]), radius=radius, owner=owner, links=list(links))

    def mirror_id(pid):
        return pid[:-2] + ("-e" if pid.endswith("-w") else "-w") if pid.endswith(("-w", "-e")) else pid + "-m"

    # lane points: top lane named points (both halves are written in P["top"]), mid lane first-half points + mirrors
    lane_pts = {"top": [], "mid": [], "bottom": []}
    for x, z, typ, nm in P["top"]:
        if typ:
            lane_pts["top"].append((nm, typ, (x, z)))
    for x, z, typ, nm in P["mid"]:
        if typ:
            lane_pts["mid"].append((nm, typ, (x, z)))
    # bottom lane: mirrors of the top lane's points (in core-0 order)
    for nm, typ, xz in reversed(lane_pts["top"]):
        lane_pts["bottom"].append((nm + "-m", typ, M(xz)))
    mids = lane_pts["mid"]
    lane_pts["mid"] = mids + [(nm + "-m", typ, M(xz)) for nm, typ, xz in reversed(mids)]

    add("citadel-west", "citadel-site", C0, 0, 150, [])
    add("citadel-east", "citadel-site", C1, 1, 150, [])
    for lane in ("top", "mid", "bottom"):
        seq = ["citadel-west"] + [nm for nm, _, _ in lane_pts[lane]] + ["citadel-east"]
        for nm, typ, xz in lane_pts[lane]:
            if nm not in pts:
                add(nm, typ, xz, None, 130 if typ == "citadel-site" else 80, [])
        for a, b in zip(seq, seq[1:]):
            if b not in pts[a]["links"]:
                pts[a]["links"].append(b)
    # home resources
    add("home-ore-west", "ore-field", P["home_ore"], 0, 100, ["citadel-west"])
    add("home-gas-west", "gas-vent", P["home_gas"], 0, 100, ["citadel-west"])
    add("home-ore-east", "ore-field", M(P["home_ore"]), 1, 100, ["citadel-east"])
    add("home-gas-east", "gas-vent", M(P["home_gas"]), 1, 100, ["citadel-east"])
    pts["citadel-west"]["links"] += ["home-ore-west", "home-gas-west"]
    pts["citadel-east"]["links"] += ["home-ore-east", "home-gas-east"]
    # jungle (between lanes), linked to lane points ("BOT": the bottom lane's first point on team 0's side)
    bot_first = lane_pts["bottom"][0][0]
    for k, (typ, xz, links) in enumerate(P["jungle"]):
        idw, ide = f"jungle-{typ.split('-')[0]}-{k}-w", f"jungle-{typ.split('-')[0]}-{k}-e"
        lw = [bot_first if l == "BOT" else l for l in links]
        le = []
        for l in lw:
            le.append(l[:-2] if l.endswith("-m") else l + "-m")
        add(idw, typ, xz, None, 100, lw)
        add(ide, typ, M(xz), None, 100, le)
    # deposits and geysers (two each per resource point, beside its centre)
    deposits, geysers = [], []
    for p in pts.values():
        if p["type"] == "ore-field":
            for j, (dx, dz, r, ore) in enumerate([(-20, -15, 12, 8000), (25, 15, 10, 6000)]):
                deposits.append(dict(id=f"{p['id']}-{j}", x=p["x"] + dx, z=p["z"] + dz, radius=r, ore=ore))
        if p["type"] == "gas-vent":
            for j, (dx, dz, g) in enumerate([(-12, -10, 4), (13, 12, 3)]):
                geysers.append(dict(id=f"{p['id']}-{j}", x=p["x"] + dx, z=p["z"] + dz, radius=6, gasPerSecond=g))

    # ---- relief pads: every lane bend (not already a point), linked along its lane; the objective sites
    rpads = {}

    def near_pt(xz):
        for p in pts.values():
            if math.hypot(p["x"] - xz[0], p["z"] - xz[1]) < 5:
                return p["id"]
        return None

    for lname, path in lanes:
        ids = []
        for k, xz in enumerate(path):
            pid = near_pt(xz)
            if pid is None:
                pid = f"lane-{lname}-{k}"
                if pid not in rpads:
                    rpads[pid] = dict(id=pid, type="chokepoint", x=round(xz[0]), z=round(xz[1]), radius=30, links=[])
            ids.append(pid)
        for a, b in zip(ids, ids[1:]):
            if a in pts and b in pts:
                continue  # (a supply link of the point network already)
            if a in pts:
                rpads[b]["links"].append(a)  # strategic points link only to strategic points (sim points.ts)
            else:
                rpads[a]["links"].append(b)

    objs = {"laser": P["obj"]["laser"], "mortar": P["obj"]["mortar"]}
    objs["titan"] = M(objs["laser"])
    objs["cloak"] = M(objs["mortar"])
    objs["boost"] = (1500, 1500)

    def nearest_lane_nodes(xz, n=2):
        cand = []
        for lname, path in lanes:
            best = min(range(len(path)), key=lambda k: L(path[k], xz))
            cand.append((L(path[best], xz), lname, best))
        cand.sort()
        out = []
        for d, lname, k in cand[:n]:
            path = dict(lanes)[lname]
            out.append(near_pt(path[k]) or f"lane-{lname}-{k}")
        return out

    for kind, xz in objs.items():
        if kind == "boost":
            continue
        rpads[f"obj-{kind}"] = dict(id=f"obj-{kind}", type="chokepoint", x=round(xz[0]), z=round(xz[1]), radius=55, links=nearest_lane_nodes(xz))

    # ---- boost pads: 38 % along each lane from core 0 (team 0's) and their mirrors (team 1's), pointing at the enemy
    pads = []
    for lname, path in lanes:
        (x, z), yaw = along(path, 0.38)
        pads.append([round(x), round(z), 0, round(yaw, 4)])
        mx, mz = M((x, z))
        pads.append([round(mx), round(mz), 1, round(yaw + math.pi if yaw + math.pi <= math.pi else yaw - math.pi, 4)])

    # ---- terrain layer (60 x 60 cells of 50 m), features mirrored
    n = S // 50
    grid = [["." for _ in range(n)] for _ in range(n)]
    for ch, cx, cz, rx, rz in P["blobs"]:
        for (bx, bz) in ((cx, cz), M((cx, cz))):
            for j in range(n):
                for i in range(n):
                    x, z = (i + 0.5) * 50, (j + 0.5) * 50
                    if ((x - bx) / rx) ** 2 + ((z - bz) / rz) ** 2 <= 1:
                        grid[j][i] = ch
    # keep the lanes, the bases and the objective sites clear of features
    def clear(x0, z0, r):
        for j in range(n):
            for i in range(n):
                if math.hypot((i + 0.5) * 50 - x0, (j + 0.5) * 50 - z0) < r:
                    grid[j][i] = "."
    for _, path in lanes:
        for a, b in zip(path, path[1:]):
            steps = int(L(a, b) / 25) + 1
            for s in range(steps + 1):
                f = s / steps
                clear(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 90)
    for xz in list(objs.values()) + [C0, C1]:
        clear(xz[0], xz[1], 120)
    # and the objective sites' access corridors (a basin across one is a cliff step)
    allp = {**{k: (v["x"], v["z"]) for k, v in pts.items()}, **{k: (v["x"], v["z"]) for k, v in rpads.items()}}
    for k, v in rpads.items():
        if not k.startswith("obj-"):
            continue
        for l in v["links"]:
            a, b = (v["x"], v["z"]), allp[l]
            steps = int(L(a, b) / 25) + 1
            for s_ in range(steps + 1):
                f = s_ / steps
                for q in (((a[0] + (b[0] - a[0]) * f), (a[1] + (b[1] - a[1]) * f)),):
                    clear(q[0], q[1], 100)
                    m = M(q)
                    clear(m[0], m[1], 100)
    layer = dict(cellMetres=50, legend=P["legend"], rows=["".join(r) for r in grid])

    # ---- scenario
    base0 = [("command-core", 430, 2570), ("refinery", 530, 2530), ("foundry", 430, 2430), ("barracks", 560, 2630), ("gun-tower", 540, 2460),
             ("harvester", 580, 2490), ("harvester", 600, 2510), ("constructor", 590, 2590)]
    spawns = []
    for t, x, z in base0:
        spawns.append(dict(type=t, team=0, x=x, z=z))
    for t, x, z in base0:
        mx, mz = M((x, z))
        spawns.append(dict(type=t, team=1, x=mx, z=mz))
    # a lane tower at each lane's first point on each side, 35 m off the lane
    for lname, path in lanes:
        lp = lane_pts[lname][0][2]
        k = min(range(len(path)), key=lambda q: L(path[q], lp))
        a, b = path[max(0, k - 1)], path[min(len(path) - 1, k + 1)]
        ang = math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi / 2
        tx, tz = lp[0] + math.cos(ang) * 40, lp[1] + math.sin(ang) * 40
        spawns.append(dict(type="gun-tower", team=0, x=round(tx), z=round(tz)))
        mx, mz = M((tx, tz))
        spawns.append(dict(type="gun-tower", team=1, x=round(mx), z=round(mz)))
    spawns.append(dict(type="dart", team=0, x=452, z=2576, tag="start-dart"))

    sk = load_js(f"{FIX}/scenarios/skirmish-{planet}.json")
    hal = load_js(f"{FIX}/scenarios/frontline.json")
    olist = [dict(kind=k, x=round(xz[0]), z=round(xz[1])) for k, xz in objs.items()]
    for o in olist:
        o.update({"laser": {"captureSeconds": 25}, "titan": {"captureSeconds": 25}, "mortar": {"captureSeconds": 40, "radiusMetres": 24}, "cloak": {"captureSeconds": 18}, "boost": {"captureSeconds": 20}}[o["kind"]])
    lanes_def = dict(hal["lanes"])
    lanes_def["paths"] = [dict(name=nm, points=[[round(x), round(z)] for x, z in path]) for nm, path in lanes]
    lanes_def["objectives"] = olist
    lanes_def["pads"] = pads
    scen = dict(id=f"frontline-{planet}", name=f"Frontline on {planet.capitalize()}: {P['name']}", map=f"../maps/frontline-{planet}.json", planetId=planet,
                mapSize=S, relief=True, teams=hal["teams"], spawns=spawns, lanes=lanes_def, terrainLayer=layer)
    if sk.get("weather"):
        scen["weather"] = sk["weather"]
    mp = dict(id=f"frontline-{planet}", name=f"Frontline {planet}: three lanes, point-symmetric about the centre", size=S, mirror=dict(type="point", centre=1500), straightCorridors=True, flatFloor=True,
              points=list(pts.values()), reliefPads=list(rpads.values()), deposits=deposits, geysers=geysers)
    write_js(f"{FIX}/maps/frontline-{planet}.json", mp)
    write_js(f"{FIX}/scenarios/frontline-{planet}.json", scen)
    return scen, mp


def load_js(p):
    s = open(p).read()
    i = s.index("module.exports = ") + len("module.exports = ")
    return json.loads(s[i:].rstrip().rstrip(";"))


def write_js(p, obj):
    open(p, "w").write('"use strict";\nmodule.exports = ' + json.dumps(obj, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    for pl in (sys.argv[1:] or PLANETS.keys()):
        sc, mp = build(pl, PLANETS[pl])
        print(pl, "points", len(mp["points"]), "reliefPads", len(mp["reliefPads"]), "spawns", len(sc["spawns"]))
