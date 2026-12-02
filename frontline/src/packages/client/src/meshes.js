"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VIEWMODEL_AXIS = exports.COCKPITS = exports.MULE_MUZZLES = exports.MUZZLES = exports.EDGE_FLOATS = exports.FBW = exports.FBT = exports.DP = exports.KINDS = exports.UNDER_DARK = exports.EDGE_DARK = exports.GRIT = exports.MeshBuilder = exports.VERTEX_FLOATS = void 0;
exports.buildKind = buildKind;
exports.kindFor = kindFor;
exports.buildEdges = buildEdges;
exports.circleEdges = circleEdges;
exports.puffMesh = puffMesh;
exports.ringMesh = ringMesh;
exports.shieldMesh = shieldMesh;
exports.viewModelMeshes = viewModelMeshes;
exports.oreMesh = oreMesh;
exports.geyserMesh = geyserMesh;
exports.propPalette = propPalette;
exports.rockMesh = rockMesh;
exports.treeMesh = treeMesh;
exports.treeMeshLo = treeMeshLo;
exports.treeMeshFar = treeMeshFar;
exports.broadleafMeshFar = broadleafMeshFar;
exports.broadleafMeshLo = broadleafMeshLo;
exports.stumpMesh = stumpMesh;
exports.grassTuftMesh = grassTuftMesh;
exports.bushMesh = bushMesh;
exports.broadleafMesh = broadleafMesh;
exports.pebbleMesh = pebbleMesh;
exports.spireMesh = spireMesh;
exports.dressingMesh = dressingMesh;
const w1_walker_ts_1 = require("./w1-walker.js");
// Procedural low-poly meshes, generated in code (no assets). Flat-shaded: every
// triangle carries its own face normal. Model space: +x forward, +y up, +z to
// the right (the sim's dir (cos yaw, sin yaw) maps model +x to world (dirX, dirZ)).
//
// Vertex layout (11 floats): position 3, normal 3, colour 3, part 1, material 1.
//   part (F3: 10-13 rotor blades, 14-17 rotor blur discs, MeshData.rotors): 0 hull, 1 turret (rotates to the aim about the kind's pivot), 2 gun barrel (turns with the turret and
//         recoils along it when the unit fires), 3 / 4 left / right leg, 5 / 6 left / right arm (infantry walk cycle)
//   material: 0 plain colour, 1 hull (colour x team hull colour), 2 team glow (unlit), 3 engine glow (unlit, dimmer)
exports.VERTEX_FLOATS = 11;
class MeshBuilder {
    d = [];
    part = 0;
    mat = 1;
    col = [1, 1, 1];
    /**
     * P3 (unit graphics pass): per-face wear, 0 off. Each lit face (materials 0 and 1) gets a small fixed brightness
     * variation of up to ±grit (hashed from its centre), and faces turned down are darkened (UNDER_DARK). Vertex
     * colours only: no texture.
     */
    grit = 0;
    set(col, mat = 1, part = this.part) { this.col = col; this.mat = mat; this.part = part; return this; }
    get vertexCount() { return this.d.length / exports.VERTEX_FLOATS; }
    /** Triangle; flipped if needed so its normal points away from `inside`. */
    tri(a, b, c, inside) {
        let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-12)
            return;
        nx /= l;
        ny /= l;
        nz /= l;
        if (inside) {
            const cx = (a[0] + b[0] + c[0]) / 3 - inside[0], cy = (a[1] + b[1] + c[1]) / 3 - inside[1], cz = (a[2] + b[2] + c[2]) / 3 - inside[2];
            if (nx * cx + ny * cy + nz * cz < 0) {
                const t = b;
                b = c;
                c = t;
                nx = -nx;
                ny = -ny;
                nz = -nz;
            }
        }
        void ux;
        void uy;
        void uz;
        void vx;
        void vy;
        void vz;
        let col = this.col;
        if (this.grit > 0 && this.mat < 1.5) {
            const h = Math.abs(Math.sin((a[0] + b[0] + c[0]) * 4.31 + (a[1] + b[1] + c[1]) * 7.93 + (a[2] + b[2] + c[2]) * 3.17) * 43758.5453) % 1;
            let f = 1 + this.grit * (h * 2 - 1);
            if (ny < -0.35)
                f *= exports.UNDER_DARK;
            col = [col[0] * f, col[1] * f, col[2] * f];
        }
        for (const p of [a, b, c])
            this.d.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], this.part, this.mat);
    }
    /**
     * P3: a hull lofted along x through cross-sections. Each station is [x, right half of the section as (y, z) points
     * from the bottom up, z > 0]; the left half is mirrored, every station has the same point count and the sections
     * are convex. Both ends are capped. `edge`: indices of right-half segments (k joins point k to k + 1) drawn
     * EDGE_DARK darker on both sides (chamfers read as worn edges). `cz`: centre line z.
     */
    loft(st, edge = [], cz = 0) {
        const m = st[0][1].length, n = m * 2;
        const rings = st.map(([x, r]) => [...r, ...r.slice().reverse().map(([y, z]) => [y, -z])].map(([y, z]) => [x, y, cz + z]));
        const c = [0, 0, 0];
        for (const r of rings)
            for (const p of r) {
                c[0] += p[0] / (rings.length * n);
                c[1] += p[1] / (rings.length * n);
                c[2] += p[2] / (rings.length * n);
            }
        const dark = new Set();
        for (const k of edge) {
            dark.add(k);
            dark.add(n - 2 - k);
        }
        const base = this.col;
        for (let s = 0; s + 1 < rings.length; s++)
            for (let j = 0; j < n; j++) {
                const k = (j + 1) % n;
                if (dark.has(j))
                    this.col = [base[0] * exports.EDGE_DARK, base[1] * exports.EDGE_DARK, base[2] * exports.EDGE_DARK];
                this.poly([rings[s][j], rings[s + 1][j], rings[s + 1][k], rings[s][k]], c);
                this.col = base;
            }
        this.poly(rings[0], c);
        this.poly(rings[rings.length - 1], c);
    }
    /** P3: a one-sided flat quad (decal: panel line, glow plate, lamp) facing away from `inside`. */
    quad(a, b, c, d, inside) { this.poly([a, b, c, d], inside); }
    /** P3: a flat one-sided disc facing along +axis (dir 1) or -axis (dir -1): hover glow plates, exhaust glow, hatches. */
    disc(x, y, z, r, n, axis = "y", dir = 1, rot = 0) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + rot, u = Math.cos(a) * r, v = Math.sin(a) * r;
            pts.push(axis === "y" ? [x + u, y, z + v] : axis === "x" ? [x, y + u, z + v] : [x + u, y + v, z]);
        }
        this.poly(pts, axis === "y" ? [x, y - dir, z] : axis === "x" ? [x - dir, y, z] : [x, y, z - dir]);
    }
    /** Convex planar polygon (fan). */
    poly(pts, inside) { for (let i = 1; i + 1 < pts.length; i++)
        this.tri(pts[0], pts[i], pts[i + 1], inside); }
    /** Axis-aligned box: centre and half sizes. */
    box(cx, cy, cz, hx, hy, hz) {
        const c = [cx, cy, cz];
        const p = (sx, sy, sz) => [cx + sx * hx, cy + sy * hy, cz + sz * hz];
        this.poly([p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1)], c);
        this.poly([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], c);
        this.poly([p(-1, -1, -1), p(-1, 1, -1), p(-1, 1, 1), p(-1, -1, 1)], c);
        this.poly([p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1)], c);
        this.poly([p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], c);
        this.poly([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], c);
    }
    /**
     * Armoured hull: a convex side profile (x forward, y up) extruded across z,
     * with half-width hwBot at the profile's lowest y and hwTop at its highest
     * (sloped sides). Gives chamfered noses, sloped glacis and tapered tops.
     */
    hull(profile, hwBot, hwTop, cz = 0, cy = 0) {
        let y0 = Infinity, y1 = -Infinity, sx = 0, sy = 0;
        for (const [x, y] of profile) {
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
            sx += x;
            sy += y;
        }
        const hw = (y) => hwBot + (hwTop - hwBot) * ((y - y0) / (y1 - y0 || 1));
        const c = [sx / profile.length, cy + sy / profile.length, cz];
        const L = profile.map(([x, y]) => [x, cy + y, cz - hw(y)]), R = profile.map(([x, y]) => [x, cy + y, cz + hw(y)]);
        this.poly(L, c);
        this.poly(R, c);
        for (let i = 0; i < profile.length; i++) {
            const j = (i + 1) % profile.length;
            this.poly([L[i], L[j], R[j], R[i]], c);
        }
    }
    /** Cylinder / frustum along an axis: centre of the base, radii, length, segments. */
    cyl(cx, cy, cz, r0, r1, len, n, axis = "y", caps = true, rot = 0) {
        const pt = (r, a, h) => {
            const u = Math.cos(a + rot) * r, v = Math.sin(a + rot) * r;
            return axis === "y" ? [cx + u, cy + h, cz + v] : axis === "x" ? [cx + h, cy + u, cz + v] : [cx + u, cy + v, cz + h];
        };
        const c = axis === "y" ? [cx, cy + len / 2, cz] : axis === "x" ? [cx + len / 2, cy, cz] : [cx, cy, cz + len / 2];
        const bot = [], top = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            bot.push(pt(r0, a, 0));
            top.push(pt(r1, a, len));
        }
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            this.poly([bot[i], bot[j], top[j], top[i]], c);
        }
        if (caps) {
            this.poly(bot, c);
            if (r1 > 1e-6)
                this.poly(top, c);
        }
    }
    /** Low-poly ball (icosahedron, optionally subdivided once). */
    ball(cx, cy, cz, r, sub = 0, sy = 1) {
        const t = (1 + Math.sqrt(5)) / 2;
        let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
        let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
        v = v.map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; });
        for (let s = 0; s < sub; s++) {
            const nf = [], cache = new Map();
            const mid = (a, b) => {
                const k = a < b ? `${a},${b}` : `${b},${a}`;
                let i = cache.get(k);
                if (i === undefined) {
                    const p = [(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2];
                    const l = Math.hypot(...p);
                    v.push([p[0] / l, p[1] / l, p[2] / l]);
                    i = v.length - 1;
                    cache.set(k, i);
                }
                return i;
            };
            for (const [a, b, c] of f) {
                const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
                nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
            }
            f = nf;
        }
        const P = (p) => [cx + p[0] * r, cy + p[1] * r * sy, cz + p[2] * r];
        for (const [a, b, c] of f)
            this.tri(P(v[a]), P(v[b]), P(v[c]), [cx, cy, cz]);
    }
    /** Index to pass to rotZ: everything added after this call. */
    mark() { return this.d.length; }
    /** Pitches the vertices added since `from` about the z axis through (px, py): positive angles raise +x toward +y. */
    rotZ(from, ang, px, py) {
        const c = Math.cos(ang), s = Math.sin(ang), d = this.d;
        for (let i = from; i < d.length; i += exports.VERTEX_FLOATS) {
            const x = d[i] - px, y = d[i + 1] - py, nx = d[i + 3], ny = d[i + 4];
            d[i] = px + x * c - y * s;
            d[i + 1] = py + x * s + y * c;
            d[i + 3] = nx * c - ny * s;
            d[i + 4] = nx * s + ny * c;
        }
    }
    /** Ruling 130: turns the vertices added since `from` about the y axis by ang (model +x toward +z). */
    rotY(from, ang) {
        const c = Math.cos(ang), s = Math.sin(ang), d = this.d;
        for (let i = from; i < d.length; i += exports.VERTEX_FLOATS) {
            const x = d[i], z = d[i + 2], nx = d[i + 3], nz = d[i + 5];
            d[i] = x * c - z * s;
            d[i + 2] = x * s + z * c;
            d[i + 3] = nx * c - nz * s;
            d[i + 5] = nx * s + nz * c;
        }
    }
    /** Mirror of everything added by fn across the z = 0 plane (left/right symmetric details). */
    mirrored(fn) { fn(1); fn(-1); }
    build(pivot, hover, bob, recoil = 0) {
        const verts = new Float32Array(this.d);
        let h = 0, lo = Infinity, r = 0;
        for (let i = 0; i < verts.length; i += exports.VERTEX_FLOATS) {
            h = Math.max(h, verts[i + 1]);
            lo = Math.min(lo, verts[i + 1]);
            r = Math.max(r, Math.hypot(verts[i], verts[i + 2]));
        }
        if (!(lo < Infinity))
            lo = 0;
        return { verts, count: verts.length / exports.VERTEX_FLOATS, pivot, hover, bob, height: h, radius: r, minY: lo, midY: (lo + h) / 2, recoil };
    }
}
exports.MeshBuilder = MeshBuilder;
// ---------------------------------------------------------------- palette (sRGB-ish, multiplied by lighting)
const DARK = [0.16, 0.17, 0.16];
const GUN = [0.24, 0.25, 0.24];
const RUBBER = [0.11, 0.11, 0.1];
const HAZARD = [0.78, 0.62, 0.16];
const CANVAS = [0.42, 0.4, 0.3];
const CONCRETE = [0.56, 0.55, 0.5];
const P1 = [1, 1, 1], P2 = [0.86, 0.86, 0.84], P3 = [0.72, 0.72, 0.7];
// P3 (unit graphics pass): the approved concept's extra colours and the wear settings (designer's choices)
const STEEL = [0.27, 0.3, 0.31]; // engine pods, nacelles, exhausts (the concept's #3d474a, darkened for the lighting)
const OLIVE = [0.46, 0.5, 0.32]; // stowage boxes and panniers
const GLASS = [0.36, 0.52, 0.58]; // canopies and vision blocks (the concept's #9fd9e6 under the scene's lighting)
const PANEL = [0.62, 0.63, 0.6]; // panel lines on a team-tinted hull (multiplied by the hull colour: a darker inset strip)
/** Per-face brightness variation on the reworked units (±). */
exports.GRIT = 0.07;
/** Darkening of chamfer faces (worn edges) and of faces turned down. */
exports.EDGE_DARK = 0.8, exports.UNDER_DARK = 0.62;
// G2 (detail pass): every kind is built twice. The base mesh (the G1 / P3 shape) is the far level of detail and the
// source of the command view's outlines and of every measured size (height, radius, pivot); the near mesh adds the
// detail inside G2(() => ...) blocks. Material 5 (new): a blinking beacon (unlit, on / off with the unit's phase).
let LO = false;
/** Runs fn only for the near (detailed) mesh. */
function G2(fn) { if (!LO)
    fn(); }
function glowStripe(b, x0, x1, y, z, h = 0.12) {
    b.set([1, 1, 1], 2);
    b.box((x0 + x1) / 2, y, z, (x1 - x0) / 2, h, 0.05);
}
/** Hover skirt plates and the engine glow under a vehicle. */
function skirt(b, len, hw, y, h) {
    b.mirrored((s) => { b.set(DARK, 0); b.box(0, y, s * hw, len, h, 0.1); });
    b.set([1, 1, 1], 3);
    b.box(0, 0.06, 0, len * 0.85, 0.04, hw * 0.75); // underside glow pad
}
// ---------------------------------------------------------------- designer 20 Nov: gun builders
// "Make sure the guns look like guns and not sticks with cylinders on them": shared weapon shapes, all pointing +x with
// the muzzle tip at (tx, y, z), drawn in the current b.part. s scales a reference size (s 1: a 7 cm machine-gun bore).
const GBLK = [0.06, 0.06, 0.06];
/** Belt-fed machine gun: a chamfered receiver with a feed cover and a box magazine, a perforated cooling jacket, the
 *  barrel, a front sight and a slotted flash hider. len: tip to receiver back. */
function gunMG(b, tx, y, z, len, s = 1, mag = true) {
    const part = b.part, rx0 = tx - len, rx1 = tx - len * 0.55, jl = (tx - rx1) * 0.55, h = 0.085 * s, w = 0.065 * s;
    b.set(GUN, 0, part);
    b.hull([[rx0, y - h], [rx1, y - h], [rx1 + 0.04 * s, y - h * 0.3], [rx1, y + h], [rx0 + 0.1 * s, y + h * 1.15], [rx0, y + h * 0.4]], w, w * 0.85, z);
    b.set(DARK, 0, part);
    b.box(rx0 + (rx1 - rx0) * 0.55, y + h * 1.2, z, (rx1 - rx0) * 0.32, 0.018 * s, w * 0.8); // feed cover
    b.box(rx0 + 0.02 * s, y - h * 0.2, z, 0.03 * s, h * 0.6, w * 0.7); // butt plate
    if (mag) {
        b.set(OLIVE, 0, part);
        b.box(rx0 + (rx1 - rx0) * 0.45, y - h * 1.9, z + w * 0.2, (rx1 - rx0) * 0.22, h * 0.8, w * 1.3); // ammunition box
    }
    b.set(STEEL, 0, part);
    b.cyl(rx1, y, z, 0.05 * s, 0.05 * s, jl, 8, "x", true, Math.PI / 8); // cooling jacket
    b.set(GBLK, 0, part);
    for (let i = 0; i < 4; i++)
        for (const k of [-1, 1])
            b.box(rx1 + jl * (0.18 + i * 0.2), y + k * 0.032 * s, z + 0.03 * s, 0.025 * s, 0.009 * s, 0.022 * s); // jacket ports
    b.set(GUN, 0, part);
    b.cyl(rx1 + jl, y, z, 0.026 * s, 0.026 * s, tx - rx1 - jl - 0.1 * s, 8, "x", false); // barrel
    b.box(rx1 + jl * 0.95, y + 0.065 * s, z, 0.012 * s, 0.025 * s, 0.006 * s); // front sight
    b.set(DARK, 0, part);
    b.cyl(tx - 0.1 * s, y, z, 0.038 * s, 0.042 * s, 0.1 * s, 8, "x", true, Math.PI / 8); // flash hider
    b.set(GBLK, 0, part);
    b.disc(tx + 0.001, y, z, 0.022 * s, 6, "x", 1);
}
/** Rotary gun: a motor housing, a rotor drum, n barrels round a centre rod, two barrel clamps, a muzzle ring and a feed
 *  chute out of the housing's underside. len: tip to housing back. */
function gunMinigun(b, tx, y, z, len, s = 1, n = 6) {
    const part = b.part, x0 = tx - len, hl = len * 0.26, R = 0.06 * s;
    b.set(GUN, 0, part);
    b.cyl(x0, y, z, R * 1.5, R * 1.7, hl, 8, "x", true, Math.PI / 8); // motor housing
    b.set(DARK, 0, part);
    b.cyl(x0 + hl, y, z, R * 1.45, R * 1.3, len * 0.07, 8, "x", true); // rotor drum
    b.cyl(x0 - 0.02 * s, y, z, R * 0.9, R * 0.9, 0.03 * s, 6, "x", true); // drive cap
    b.set(GUN, 0, part);
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, yy = y + Math.cos(a) * R, zz = z + Math.sin(a) * R;
        b.cyl(x0 + hl + len * 0.07, yy, zz, 0.016 * s, 0.016 * s, tx - (x0 + hl + len * 0.07), 5, "x", false);
    }
    b.set(STEEL, 0, part);
    b.cyl(x0 + hl, y, z, R * 0.4, R * 0.4, tx - x0 - hl - 0.02 * s, 6, "x", false); // centre rod
    b.set(DARK, 0, part);
    for (const f of [0.45, 0.97])
        b.cyl(x0 + hl + (tx - x0 - hl) * f - 0.03 * s, y, z, R * 1.35, R * 1.35, 0.05 * s, 8, "x", true, Math.PI / 8); // clamps
    b.set(OLIVE, 0, part);
    b.box(x0 + hl * 0.5, y - R * 2.2, z, hl * 0.4, R * 0.6, R * 0.9); // feed chute
}
/** Cannon: a stepped thermal sleeve with bands, a fume extractor, the tapering barrel and a box muzzle brake with side
 *  ports; x0 the barrel's base (at the mantlet), r the barrel radius. */
function gunCannon(b, x0, tx, y, z, r, brake = true) {
    const part = b.part, L = tx - x0, bl = brake ? Math.max(r * 2.6, L * 0.07) : 0;
    b.set(GUN, 0, part);
    b.cyl(x0, y, z, r * 1.75, r * 1.6, L * 0.12, 10, "x", true, Math.PI / 10); // sleeve at the mantlet
    b.set(STEEL, 0, part);
    b.cyl(x0 + L * 0.12, y, z, r * 1.2, r * 1.12, L * 0.32, 10, "x", false, Math.PI / 10); // thermal sleeve
    b.set(DARK, 0, part);
    for (const f of [0.22, 0.34])
        b.cyl(x0 + L * f, y, z, r * 1.24, r * 1.24, L * 0.012, 10, "x", false, Math.PI / 10); // sleeve bands
    b.set(GUN, 0, part);
    b.cyl(x0 + L * 0.44, y, z, r * 1.08, r * 1.0, L * 0.1, 10, "x", false, Math.PI / 10);
    b.cyl(x0 + L * 0.5, y, z, r * 1.0, r * 1.55, L * 0.03, 10, "x", false, Math.PI / 10);
    b.cyl(x0 + L * 0.53, y, z, r * 1.55, r * 1.55, L * 0.1, 10, "x", false, Math.PI / 10);
    b.cyl(x0 + L * 0.63, y, z, r * 1.55, r * 0.98, L * 0.03, 10, "x", false, Math.PI / 10); // fume extractor
    b.set(STEEL, 0, part);
    b.cyl(x0 + L * 0.66, y, z, r * 0.98, r * 0.9, tx - bl - x0 - L * 0.66, 10, "x", false, Math.PI / 10);
    if (brake) {
        b.set(DARK, 0, part);
        b.box(tx - bl / 2, y, z, bl / 2, r * 1.25, r * 1.3); // muzzle brake
        b.set(GBLK, 0, part);
        b.mirrored((m) => {
            for (const f of [0.28, 0.68])
                b.quad([tx - bl * (f + 0.14), y - r * 0.8, z + m * r * 1.31], [tx - bl * (f - 0.08), y - r * 0.8, z + m * r * 1.31], [tx - bl * (f - 0.08), y + r * 0.8, z + m * r * 1.31], [tx - bl * (f + 0.14), y + r * 0.8, z + m * r * 1.31], [tx - bl / 2, y, z]); // ports
        });
        b.disc(tx + 0.002, y, z, r * 0.7, 8, "x", 1); // bore
    }
    else {
        b.set(DARK, 0, part);
        b.cyl(tx - r * 1.2, y, z, r * 1.1, r * 1.15, r * 1.2, 10, "x", true, Math.PI / 10);
        b.set(GBLK, 0, part);
        b.disc(tx + 0.002, y, z, r * 0.7, 8, "x", 1);
    }
}
/** Builds fn's gun (pointing +x, at x 0..tip on the axis z 0) turned to point along heading ang and moved by (dx, dz). */
function gunTurned(b, fn, ang, dx, dz) {
    const m = b.mark();
    fn();
    b.rotY(m, ang);
    for (let i = m; i < b.d.length; i += exports.VERTEX_FLOATS) {
        b.d[i] += dx;
        b.d[i + 2] += dz;
    }
}
/** Autocannon: a boxy receiver with a top cover and a side feed, a short jacketed barrel and a pepperpot brake. */
function gunAutocannon(b, tx, y, z, len, s = 1) {
    const part = b.part, x0 = tx - len, rl = len * 0.35, r = 0.07 * s;
    b.set(GUN, 0, part);
    b.hull([[x0, y - r * 2], [x0 + rl, y - r * 2], [x0 + rl + r, y - r], [x0 + rl, y + r * 2], [x0 + r * 1.5, y + r * 2.2], [x0, y + r]], r * 1.6, r * 1.4, z); // receiver
    b.set(DARK, 0, part);
    b.box(x0 + rl * 0.5, y + r * 2.25, z, rl * 0.35, r * 0.15, r * 1.2); // top cover
    b.set(OLIVE, 0, part);
    b.box(x0 + rl * 0.45, y - r * 0.4, z - r * 2.3, rl * 0.25, r * 1.1, r * 0.8); // side feed
    b.set(STEEL, 0, part);
    b.cyl(x0 + rl, y, z, r * 1.3, r * 1.15, len * 0.3, 8, "x", false, Math.PI / 8); // jacket
    b.set(GUN, 0, part);
    b.cyl(x0 + rl + len * 0.3, y, z, r * 0.75, r * 0.7, tx - x0 - rl - len * 0.3 - r * 3, 8, "x", false);
    b.set(DARK, 0, part);
    b.cyl(tx - r * 3, y, z, r * 1.05, r * 1.05, r * 3, 8, "x", true, Math.PI / 8); // pepperpot brake
    b.set(GBLK, 0, part);
    for (let i = 0; i < 3; i++)
        for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            b.box(tx - r * (2.5 - i * 0.8), y + Math.cos(a) * r * 1.03, z + Math.sin(a) * r * 1.03, r * 0.16, r * 0.16, r * 0.16);
        }
    b.disc(tx + 0.002, y, z, r * 0.5, 6, "x", 1);
}
function tankTurret(b, px, py, r, h, barrelLen, barrelR, gun) {
    // P3: an octagonal frustum with a sloped mantlet, a barrel sleeve, a slotted muzzle brake (sized to the gun),
    // smoke dischargers, a roof MG, a loader's hatch and a team plate on the roof; the driver's cupola on the pivot
    b.part = 1;
    b.set(P2, 1, 1);
    b.cyl(px, py, 0, r, r * 0.82, h, 8, "y", false, Math.PI / 8);
    b.disc(px, py + h, 0, r * 0.82, 8, "y", 1, Math.PI / 8);
    b.set(P1, 1, 1);
    b.hull([[px - r * 0.2, py + h], [px + r * 0.9, py + h], [px + r * 1.15, py + h * 0.45], [px + r * 0.9, py + 0.02], [px - r * 0.2, py + 0.02]], r * 0.7, r * 0.55); // sloped mantlet block
    b.set(PANEL, 1, 1);
    b.quad([px + r * 0.92, py + h * 0.98, -r * 0.5], [px + r * 0.98, py + h * 0.86, -r * 0.5], [px + r * 0.98, py + h * 0.86, r * 0.5], [px + r * 0.92, py + h * 0.98, r * 0.5], [px, py, 0]); // seam
    const gy = py + h * 0.55;
    if (gun)
        gun(b, px + r * 0.9, gy); // F2: a weapon of its own (the Lancer's laser cannon)
    else {
        b.part = 2; // the barrel recoils (part 2); designer 20 Nov: a proper cannon (sleeve, fume extractor, box brake)
        gunCannon(b, px + r * 0.9, px + r * 1.3 + barrelLen * 1.12, gy, 0, barrelR * 1.05);
    }
    b.part = 1;
    // team marker on the rear of the turret roof (reads from above in command view)
    b.set([1, 1, 1], 2, 1);
    b.quad([px - r * 0.86, py + h + 0.02, -r * 0.16], [px - r * 0.38, py + h + 0.02, -r * 0.16], [px - r * 0.38, py + h + 0.02, r * 0.16], [px - r * 0.86, py + h + 0.02, r * 0.16], [px, 0, 0]);
    // bustle with a stowage rack
    b.set(P3, 1, 1);
    b.loft([[px - r * 1.3, [[py + h * 0.2, r * 0.42], [py + h * 0.7, r * 0.5], [py + h * 0.86, r * 0.4]]], [px - r * 0.6, [[py + h * 0.15, r * 0.55], [py + h * 0.75, r * 0.6], [py + h * 0.9, r * 0.5]]]], [1]);
    b.set(OLIVE, 0, 1);
    b.box(px - r * 1.12, py + h * 0.98, 0, r * 0.18, h * 0.12, r * 0.36);
    // smoke dischargers on the cheeks, a roof MG, the loader's hatch
    b.set(DARK, 0, 1);
    b.mirrored((s) => b.box(px + r * 0.35, py + h * 0.7, s * r * 0.86, r * 0.16, h * 0.13, r * 0.09));
    b.set(GUN, 0, 1);
    b.box(px - r * 0.05, py + h + 0.06, -r * 0.45, 0.05, 0.06, 0.05); // roof MG pintle
    gunMG(b, px - r * 0.2 + 0.7 + r * 0.35, py + h + 0.16, -r * 0.45, 0.7 + r * 0.35, 1 + r * 0.25);
    b.set(GUN, 0, 1);
    b.disc(px - r * 0.1, py + h + 0.015, r * 0.42, r * 0.22, 6, "y", 1);
    // slice 3b: the driver's cupola, on the turret pivot (it does not swing with the turret) where the sim's driver hit
    // zone is (constants.crew.pilotHitZone): a dark cupola with a lit vision band, the long rifle's target
    cupola(b, px, py + h, Math.min(0.36, r * 0.3), 1);
    G2(() => turretDetail(b, px, py, r, h, barrelLen, barrelR, !gun));
    b.part = 0;
}
/** Driver's cupola: a dark low cylinder with a glowing vision band all round (team colour). Its centre is COCKPITS[kind]. */
const CUPOLA_H = 0.3;
function cupola(b, x, y, rad, part) {
    b.set(DARK, 0, part);
    b.cyl(x, y, 0, rad, rad * 0.9, CUPOLA_H, 8, "y", false, Math.PI / 8);
    b.set([1, 1, 1], 2, part);
    b.cyl(x, y + CUPOLA_H * 0.45, 0, rad * 1.02, rad * 0.98, CUPOLA_H * 0.22, 8, "y", false, Math.PI / 8);
    b.set(GUN, 0, part);
    b.disc(x, y + CUPOLA_H, 0, rad * 0.9, 8, "y", 1, Math.PI / 8); // hatch lid
    b.box(x - rad * 0.55, y + CUPOLA_H + 0.04, 0, rad * 0.1, 0.04, rad * 0.4); // hinge
}
exports.KINDS = ["bike", "light", "medium", "artillery", "flak", "heavy", "siege", "air", "infantry", "economy", "structure", "tower", "mast", "silo", "extractor", "gastank", "battery", "reactor",
    "core", "factory", "pad", "dome", "bay", "carrier", "dropship", "node", "bunker", "wall", "hauler", "constructor", "fbv",
    "barracks", "armoury", "techlab", "refinery", "uplink", "massdriver", "depot", "bgun0", "bgun1", "bgun2", "bikewreck", "scout", "rockettank", "sleg", "droppod", "fbturret", "fbwall", "mech", "gunship", "mleg", "mechb", "mlegb", "flpod", "flcrate", "fldrop", "fldropwall", "fldropbase", "flrocket", "rrstation", "aapod", "shieldpod", "objlaser", "objcloak", "objmortar", "objboost", "objtitan", "titan", "skimmer", "kestrel", "bulwark", "tankworks", "outpost", "outflag", "outpost2", "outpost3", "outpost4"];
/** P3: a hover hull section (right half, bottom up): chamfered at the top, c the chamfer. */
const hsec = (yb, ym, yt, wb, wm, wt, c) => [[yb, wb], [ym, wm], [yt - c, wt], [yt, wt - c]];
/** P3: a dark hover nacelle along x at side z: tapered ends, round glow plates under it (the concept's hover engines). */
function nacelle(b, x0, x1, z, y0, y1, hw, plates) {
    b.set(STEEL, 0);
    const t = Math.min(0.5, (x1 - x0) * 0.12);
    b.loft([[x0, [[y0 + 0.1, hw * 0.6], [y1 - 0.08, hw * 0.75], [y1, hw * 0.45]]], [x0 + t, [[y0, hw], [y1 - 0.1, hw], [y1, hw * 0.7]]], [x1, [[y0 + 0.12, hw * 0.7], [y1 - 0.1, hw * 0.8], [y1, hw * 0.5]]]], [], z);
    b.set([1, 1, 1], 3);
    for (const x of plates)
        b.disc(x, y0 - 0.01, z, hw * 0.78, 6, "y", -1);
}
/** P3: hull-coloured skirt plates hanging outside a nacelle (one-sided, outward), n plates from x0 to x1. */
function skirtPlates(b, x0, x1, z, y0, y1, n) {
    const w = (x1 - x0) / n, s = Math.sign(z);
    for (let i = 0; i < n; i++) {
        const a = x0 + i * w + 0.04, c = x0 + (i + 1) * w - 0.04;
        b.set(i % 2 ? P2 : P1);
        b.quad([a, y0, z], [c, y0, z], [c, y1, z], [a, y1, z], [(a + c) / 2, (y0 + y1) / 2, z - s]);
    }
}
function lightTank() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // P3: lofted lower hull with chamfered upper edges and a sloped glacis down to a tapered nose (same length and width)
    b.set(P1);
    b.loft([
        [-3.3, hsec(0.45, 0.85, 1.25, 1.42, 1.62, 1.45, 0.16)],
        [-2.9, hsec(0.3, 0.85, 1.3, 1.52, 1.72, 1.5, 0.2)],
        [2.3, hsec(0.3, 0.8, 1.28, 1.52, 1.72, 1.45, 0.2)],
        [3.35, hsec(0.55, 0.74, 0.88, 1.15, 1.32, 1.12, 0.06)],
    ], [2]);
    b.set(PANEL);
    b.quad([2.6, 1.22, -1.25], [2.68, 1.2, -1.25], [2.68, 1.2, 1.25], [2.6, 1.22, 1.25], [2.6, 0, 0]); // glacis seam
    // engine deck with louvres
    b.set(P2);
    b.loft([[-3.25, [[1.24, 1.15], [1.42, 1.05], [1.46, 0.95]]], [-1.5, [[1.27, 1.15], [1.42, 1.05], [1.46, 0.95]]]], [1]);
    b.set(DARK, 0);
    for (let i = 0; i < 3; i++)
        b.quad([-3.0 + i * 0.5, 1.465, -0.75], [-2.8 + i * 0.5, 1.465, -0.75], [-2.8 + i * 0.5, 1.465, 0.75], [-3.0 + i * 0.5, 1.465, 0.75], [-2.9 + i * 0.5, 0, 0]);
    // hover nacelles with skirt plates and glow plates; the team stripe, exhausts, lamps, stowage, antenna
    b.mirrored((s) => {
        nacelle(b, -3.0, 2.4, s * 1.55, 0.12, 0.62, 0.42, [-1.8, 1.4]);
        skirtPlates(b, -2.6, 2.2, s * 1.99, 0.32, 0.82, 3);
        glowStripe(b, -1.6, 1.8, 1.0, s * 1.68, 0.1);
        b.set(STEEL, 0);
        b.cyl(-3.55, 0.85, s * 0.8, 0.2, 0.22, 0.32, 6, "x", false);
        b.set([1, 1, 1], 3);
        b.disc(-3.55, 0.85, s * 0.8, 0.16, 6, "x", -1);
        b.set([1, 1, 1], 2);
        b.disc(3.26, 0.78, s * 0.95, 0.09, 4, "x", 1);
    });
    b.set(OLIVE, 0);
    b.box(-1.0, 1.36, 1.25, 0.55, 0.12, 0.2);
    b.set(DARK, 0);
    b.cyl(-2.9, 1.4, -1.1, 0.03, 0.02, 0.9, 4, "y", false);
    tankTurret(b, 0.1, 1.28, 1.05, 0.62, 2.8, 0.13, lancerLasers);
    G2(() => g2Lancer(b));
    return b.build([0.1, 1.28, 0], 0.85, 0.12, 0.35);
}
/**
 * F2 (ruling 91): the Lancer's weapons from the mantlet at (x, y): a laser cannon (a capacitor housing with copper charge
 * coils, a long emitter barrel with three glowing emitter rings and a lit lens; part 2, so it kicks on the shot) and a
 * small rapid-laser emitter slung under the barrel (coaxial, so both fire from near the data muzzle at 4.6 m forward).
 */
const COPPER = [0.7, 0.44, 0.2];
function lancerLasers(b, x, y) {
    b.set(GUN, 0, 1);
    b.box(x + 0.3, y, 0, 0.36, 0.2, 0.22); // capacitor housing
    b.set(COPPER, 0, 1);
    for (let i = 0; i < 4; i++)
        b.cyl(x + 0.02 + i * 0.16, y, 0, 0.19, 0.19, 0.08, 8, "x"); // charge coils
    b.set(GUN, 0, 2);
    b.cyl(x + 0.66, y, 0, 0.12, 0.1, 2.6, 10, "x"); // emitter barrel
    b.set(STEEL, 0, 2);
    b.cyl(x + 0.66, y, 0, 0.17, 0.15, 0.3, 10, "x"); // barrel collar
    b.set(DARK, 0, 2);
    for (let i = 0; i < 6; i++)
        b.box(x + 1.15 + i * 0.1, y, 0, 0.018, 0.17, 0.17); // heat-sink fins
    for (const k of [-1, 1])
        b.box(x + 2.05, y + k * 0.13, 0, 0.5, 0.025, 0.04); // field rails
    b.set([1, 1, 1], 3, 2);
    for (const t of [1.0, 1.7, 2.4])
        b.cyl(x + t, y, 0, 0.15, 0.15, 0.07, 8, "x", false); // emitter rings
    b.set(DARK, 0, 2);
    b.cyl(x + 3.26, y, 0, 0.17, 0.15, 0.24, 8, "x"); // lens shroud
    b.set([1, 1, 1], 3, 2);
    b.cyl(x + 3.5, y, 0, 0.09, 0.0, 0.05, 8, "x"); // lens (tip at the data muzzle)
    // rapid laser: a thin emitter slung under the barrel, with its own small glowing tip
    b.set(GUN, 0, 1);
    b.box(x + 1.9, y - 0.2, 0, 0.12, 0.06, 0.07); // clamp
    b.box(x + 1.55, y - 0.23, 0, 0.25, 0.08, 0.08); // emitter body
    b.set(STEEL, 0, 1);
    b.cyl(x + 1.8, y - 0.21, 0, 0.055, 0.05, 1.4, 8, "x", false);
    b.set(DARK, 0, 1);
    for (const t of [2.2, 2.6, 3.0])
        b.cyl(x + t, y - 0.21, 0, 0.075, 0.075, 0.05, 8, "x", true); // focusing rings
    b.cyl(x + 3.2, y - 0.21, 0, 0.08, 0.07, 0.15, 8, "x", true);
    b.set([1, 1, 1], 3, 1);
    b.cyl(x + 3.35, y - 0.21, 0, 0.065, 0.065, 0.05, 8, "x", false);
}
function mediumTank(variant = "gun") {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // P3: lofted lower hull with chamfered upper edges and a sloped glacis (same length and width as before)
    b.set(P1);
    b.loft([
        [-3.65, hsec(0.5, 0.95, 1.45, 1.62, 1.85, 1.62, 0.18)],
        [-3.25, hsec(0.3, 0.95, 1.5, 1.75, 1.98, 1.65, 0.22)],
        [2.75, hsec(0.3, 0.9, 1.48, 1.75, 1.98, 1.6, 0.22)],
        [3.85, hsec(0.6, 0.82, 0.98, 1.3, 1.5, 1.25, 0.06)],
    ], [2]);
    b.set(PANEL);
    b.quad([3.05, 1.42, -1.4], [3.13, 1.4, -1.4], [3.13, 1.4, 1.4], [3.05, 1.42, 1.4], [3.0, 0, 0]); // glacis seam
    b.quad([-0.6, 1.505, -1.45], [-0.52, 1.505, -1.45], [-0.52, 1.505, 1.45], [-0.6, 1.505, 1.45], [-0.6, 0, 0]); // deck seam
    // raised engine deck with louvres
    b.set(P2);
    b.loft([[-3.45, [[1.44, 1.4], [1.7, 1.28], [1.76, 1.16]]], [-1.2, [[1.47, 1.4], [1.7, 1.28], [1.76, 1.16]]]], [1]);
    b.set(DARK, 0);
    for (let i = 0; i < 4; i++)
        b.quad([-3.15 + i * 0.5, 1.765, -0.95], [-2.95 + i * 0.5, 1.765, -0.95], [-2.95 + i * 0.5, 1.765, 0.95], [-3.15 + i * 0.5, 1.765, 0.95], [-3.05 + i * 0.5, 0, 0]);
    b.mirrored((s) => {
        nacelle(b, -3.35, 2.9, s * 1.75, 0.12, 0.66, 0.45, [-2.0, 1.8]);
        skirtPlates(b, -2.9, 2.5, s * 2.22, 0.34, 0.88, 3);
        glowStripe(b, -2.0, 2.2, 1.08, s * 1.92);
        b.set(STEEL, 0);
        b.cyl(-3.95, 0.92, s * 1.0, 0.22, 0.24, 0.35, 6, "x", false);
        b.set([1, 1, 1], 3);
        b.disc(-3.95, 0.92, s * 1.0, 0.18, 6, "x", -1);
        b.set([1, 1, 1], 2);
        b.disc(3.73, 0.86, s * 1.12, 0.1, 4, "x", 1);
        b.set(s > 0 ? OLIVE : P3, s > 0 ? 0 : 1);
        b.box(0.2, 1.6, s * 1.5, 1.0, 0.12, 0.28); // stowage boxes
    });
    b.set(DARK, 0);
    b.cyl(-3.1, 1.76, -1.2, 0.03, 0.02, 1.0, 4, "y", false); // antenna
    if (variant === "gun")
        tankTurret(b, 0.3, 1.45, 1.3, 0.72, 3.2, 0.17);
    else if (variant === "artillery") {
        // mortar carrier: a squat ring mount with chamfered trunnion cheeks, one fat tube raised high, recoil cylinders
        b.part = 1;
        b.set(P2, 1, 1);
        b.cyl(0.0, 1.45, 0, 1.35, 1.2, 0.5, 8, "y", false, Math.PI / 8);
        b.disc(0.0, 1.95, 0, 1.2, 8, "y", 1, Math.PI / 8);
        b.set(DARK, 0, 1);
        b.cyl(0.0, 1.45, 0, 1.38, 1.38, 0.1, 8, "y", false, Math.PI / 8); // ring race
        b.set([1, 1, 1], 2, 1);
        b.quad([-1.0, 1.96, -0.18], [-0.3, 1.96, -0.18], [-0.3, 1.96, 0.18], [-1.0, 1.96, 0.18], [0, 0, 0]);
        b.set(P3, 1, 1);
        b.mirrored((s) => b.loft([[-0.4, [[1.95, 0.12], [2.55, 0.12], [2.8, 0.1]]], [0.8, [[1.95, 0.12], [2.45, 0.12], [2.6, 0.1]]]], [1], s * 0.62)); // trunnion cheeks
        b.set(OLIVE, 0, 1);
        b.box(-0.95, 2.15, 0.75, 0.25, 0.2, 0.3);
        b.box(-0.95, 2.15, -0.75, 0.25, 0.2, 0.3); // ready racks
        cupola(b, 0.3, 1.95, 0.3, 1); // driver's cupola on the ring, at the pivot
        const m = b.mark();
        // designer 20 Nov: a heavy mortar tube (12-sided, a stepped breech with a firing mechanism, cradle straps, a swelled
        // muzzle with a blast ring) on a cradle with proper recoil cylinders
        b.set(GUN, 0, 1);
        b.cyl(-0.6, 2.25, 0, 0.42, 0.37, 3.85, 12, "x", false, Math.PI / 12);
        b.set(STEEL, 0, 1);
        b.cyl(-1.05, 2.25, 0, 0.44, 0.52, 0.2, 12, "x", true, Math.PI / 12);
        b.cyl(-0.85, 2.25, 0, 0.52, 0.5, 0.75, 12, "x", false, Math.PI / 12); // breech
        b.set(DARK, 0, 1);
        b.box(-1.12, 2.25, 0, 0.08, 0.16, 0.16); // firing mechanism
        b.cyl(0.35, 2.25, 0, 0.5, 0.5, 0.35, 12, "x", false, Math.PI / 12); // cradle strap
        b.mirrored((s) => {
            b.set(STEEL, 0, 1);
            b.cyl(-0.4, 2.25 + 0.32, s * 0.28, 0.1, 0.1, 1.7, 8, "x", true); // recoil cylinders
            b.set(GUN, 0, 1);
            b.cyl(1.3, 2.25 + 0.32, s * 0.28, 0.05, 0.05, 0.9, 6, "x", false); // piston rods
            b.box(-0.45, 2.25 + 0.32, s * 0.28, 0.06, 0.12, 0.12);
        });
        b.set(GUN, 0, 1);
        b.cyl(3.25, 2.25, 0, 0.37, 0.47, 0.12, 12, "x", false, Math.PI / 12);
        b.cyl(3.37, 2.25, 0, 0.47, 0.47, 0.18, 12, "x", false, Math.PI / 12); // muzzle swell
        b.set(DARK, 0, 1);
        b.cyl(3.55, 2.25, 0, 0.47, 0.5, 0.08, 12, "x", true, Math.PI / 12); // blast ring
        b.set(GBLK, 0, 1);
        b.disc(3.64, 2.25, 0, 0.33, 12, "x", 1, Math.PI / 12); // bore
        b.rotZ(m, 0.95, 0.2, 2.25);
        // the commander's machine gun on a pintle at the ring's front left (the driver's weapon, hammer-machine-gun)
        b.set(GUN, 0, 1);
        b.cyl(0.7, 1.95, -0.85, 0.05, 0.05, 0.12, 6, "y", true);
        gunMG(b, 1.55, 2.12, -0.85, 1.0, 1.25);
        b.part = 0;
    }
    else if (false) {
        b.part = 0;
    }
    else {
        // anti-air: a chamfered mount with four long barrels angled up (flash hiders), ammo drums and a small radar dish
        b.part = 1;
        b.set(P2, 1, 1);
        b.hull([[-1.2, 1.45], [1.0, 1.45], [1.3, 2.0], [0.9, 2.6], [-1.1, 2.6]], 1.0, 0.85);
        b.set(PANEL, 1, 1);
        b.quad([-0.2, 2.605, -0.8], [-0.12, 2.605, -0.8], [-0.12, 2.605, 0.8], [-0.2, 2.605, 0.8], [0, 0, 0]);
        // the crew cab: a glazed band round the mount below the guns, lit at the front (the driver hit zone)
        b.set(GLASS, 0, 1);
        b.hull([[-0.6, 1.72], [1.12, 1.72], [1.24, 1.92], [1.16, 2.08], [-0.6, 2.08]], 1.03, 0.97);
        b.set([1, 1, 1], 2, 1);
        b.box(1.2, 1.9, 0, 0.04, 0.06, 0.55);
        b.set([1, 1, 1], 2, 1);
        b.quad([-0.8, 2.61, -0.15], [-0.2, 2.61, -0.15], [-0.2, 2.61, 0.15], [-0.8, 2.61, 0.15], [0, 0, 0]);
        b.set(OLIVE, 0, 1);
        b.mirrored((s) => b.cyl(-0.4, 2.2, s * 1.0, 0.32, 0.32, 0.22, 6, "z", true)); // ammo drums
        // designer 20 Nov: two twin autocannon: a chamfered receiver per pair, jacketed barrels with port rows, pepperpot
        // muzzle brakes (tips at x 3.4)
        const m = b.mark();
        b.mirrored((s) => {
            b.set(GUN, 0, 1);
            b.hull([[0.3, 1.9], [1.15, 1.9], [1.27, 2.05], [1.15, 2.32], [0.42, 2.34], [0.3, 2.15]], 0.24, 0.2, s * 0.625);
            b.set(DARK, 0, 1);
            b.box(0.72, 2.35, s * 0.625, 0.3, 0.02, 0.17); // top covers
        });
        for (const z of [-0.75, -0.5, 0.5, 0.75]) {
            b.set(STEEL, 0, 1);
            b.cyl(1.15, 2.1, z, 0.1, 0.095, 0.95, 8, "x", true, Math.PI / 8); // jacket
            b.set(GBLK, 0, 1);
            for (let i = 0; i < 4; i++)
                b.box(1.3 + i * 0.2, 2.18, z, 0.05, 0.02, 0.04);
            b.set(GUN, 0, 1);
            b.cyl(2.1, 2.1, z, 0.055, 0.05, 1.0, 8, "x", false);
            b.set(DARK, 0, 1);
            b.cyl(3.1, 2.1, z, 0.085, 0.085, 0.3, 8, "x", true, Math.PI / 8); // pepperpot brake
            b.set(GBLK, 0, 1);
            for (let i = 0; i < 2; i++)
                for (const k of [-1, 1]) {
                    b.box(3.18 + i * 0.12, 2.1 + k * 0.085, z, 0.025, 0.012, 0.025);
                    b.box(3.18 + i * 0.12, 2.1, z + k * 0.085, 0.025, 0.025, 0.012);
                }
            b.disc(3.402, 2.1, z, 0.04, 6, "x", 1);
        }
        b.rotZ(m, 0.6, 0.6, 2.1);
        b.set(CONCRETE, 0, 1);
        b.cyl(-0.9, 2.6, 0, 0.06, 0.06, 0.6, 5, "y", false);
        b.cyl(-0.9, 3.2, 0, 0.1, 0.55, 0.2, 8);
        b.set(DARK, 0, 1);
        b.cyl(-0.9, 3.38, 0, 0.03, 0.03, 0.35, 4, "y", false);
        b.part = 0;
    }
    G2(() => (variant === "artillery" ? g2Hammer(b) : variant === "flak" ? g2Flak(b) : g2Medium(b, 1.75)));
    return b.build([0.3, 1.45, 0], 0.95, 0.12, variant === "gun" ? 0.45 : 0);
}
function heavyTank() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // P3: lofted hull with chamfered, darker upper edges and a sloped glacis; bolted side armour with seams
    b.set(P1);
    b.loft([
        [-4.4, hsec(0.55, 1.1, 1.8, 2.05, 2.3, 2.0, 0.22)],
        [-3.95, hsec(0.35, 1.1, 1.85, 2.2, 2.45, 2.1, 0.28)],
        [3.5, hsec(0.35, 1.05, 1.82, 2.2, 2.45, 2.05, 0.28)],
        [4.65, hsec(0.75, 0.98, 1.15, 1.7, 1.95, 1.6, 0.08)],
    ], [2]);
    b.set(PANEL);
    b.quad([3.8, 1.72, -1.7], [3.9, 1.69, -1.7], [3.9, 1.69, 1.7], [3.8, 1.72, 1.7], [3.8, 0, 0]); // glacis seam
    b.quad([-1.5, 1.855, -1.8], [-1.42, 1.855, -1.8], [-1.42, 1.855, 1.8], [-1.5, 1.855, 1.8], [-1.5, 0, 0]); // deck seam
    b.mirrored((s) => {
        b.set(P2);
        b.hull([[-3.8, 0.35], [3.4, 0.35], [3.9, 0.9], [3.4, 1.45], [-3.6, 1.45], [-4.0, 0.9]], 0.28, 0.22, s * 2.55); // side armour plates
        const z = s * 2.84;
        b.set(PANEL);
        for (const x of [-1.6, 0.8])
            b.quad([x, 0.45, z], [x + 0.08, 0.45, z], [x + 0.08, 1.38, z], [x, 1.38, z], [x, 0.9, 0]); // plate seams
        b.set(DARK, 0);
        for (let i = 0; i < 5; i++) {
            const x = -2.8 + i * 1.4;
            b.quad([x - 0.08, 1.2, z + s * 0.005], [x + 0.08, 1.2, z + s * 0.005], [x + 0.08, 1.33, z + s * 0.005], [x - 0.08, 1.33, z + s * 0.005], [x, 1.25, 0]);
        } // bolts
        nacelle(b, -4.1, 3.6, s * 2.0, 0.14, 0.7, 0.5, [-2.6, 0, 2.4]);
        glowStripe(b, -2.6, 2.8, 1.62, s * 2.18, 0.14);
        b.set(STEEL, 0);
        b.cyl(-4.75, 1.12, s * 1.2, 0.28, 0.3, 0.4, 6, "x", false);
        b.set([1, 1, 1], 3);
        b.disc(-4.75, 1.12, s * 1.2, 0.23, 6, "x", -1);
        b.set([1, 1, 1], 2);
        b.disc(4.52, 1.02, s * 1.35, 0.12, 4, "x", 1);
        b.set(GUN, 0);
        b.box(4.5, 0.62, s * 1.0, 0.18, 0.1, 0.1); // tow hooks
        b.set(DARK, 0);
        b.cyl(-3.6, 1.85, s * 1.5, 0.035, 0.025, 1.2, 4, "y", false); // antennae
    });
    // raised engine deck with louvres; stowage
    b.set(P2);
    b.loft([[-4.15, [[1.84, 1.65], [2.05, 1.52], [2.1, 1.4]]], [-2.0, [[1.86, 1.65], [2.05, 1.52], [2.1, 1.4]]]], [1]);
    b.set(DARK, 0);
    for (let i = 0; i < 5; i++)
        b.quad([-3.85 + i * 0.38, 2.105, -1.2], [-3.68 + i * 0.38, 2.105, -1.2], [-3.68 + i * 0.38, 2.105, 1.2], [-3.85 + i * 0.38, 2.105, 1.2], [-3.75 + i * 0.38, 0, 0]);
    b.set(OLIVE, 0);
    b.box(1.6, 1.97, 1.75, 0.9, 0.13, 0.3);
    b.set(CANVAS, 0);
    b.box(1.6, 1.97, -1.75, 0.8, 0.12, 0.22);
    tankTurret(b, 0.0, 1.85, 1.75, 0.95, 4.6, 0.24);
    // gunner's top turret: a small autocannon behind a shield, with an ammo box (muzzle at x 1.2, y 3.02, z 0.7)
    b.part = 1;
    b.set(P3, 1, 1);
    b.cyl(-0.6, 2.8, 0.7, 0.45, 0.4, 0.4, 6, "y", false);
    b.disc(-0.6, 3.2, 0.7, 0.4, 6, "y", 1);
    b.set(P2, 1, 1);
    b.box(-0.15, 3.0, 0.7, 0.05, 0.2, 0.3); // gun shield
    gunAutocannon(b, 1.2, 3.02, 0.7, 1.6, 1.0); // designer 20 Nov: a real autocannon (receiver, jacket, pepperpot brake)
    b.set(OLIVE, 0, 1);
    b.box(-0.75, 3.05, 1.08, 0.18, 0.1, 0.08);
    b.part = 0;
    G2(() => g2Bastion(b));
    return b.build([0.0, 1.85, 0], 1.0, 0.1, 0.6);
}
/** W2: dark gunmetal of the Strider's hull core (material 1: tinted by the team's hull colour, darker than the armour). */
const DKH = [0.4, 0.42, 0.43];
/** W2: a box turned about the vertical (heading a, rad, from +x toward +z): half length along the heading, half height,
 *  half width; the far end (+l) scaled by tip (a tapered toe, a claw). */
function yawBox(b, cx, cy, cz, a, hl, hy, hw, tip = 1, drop = 0) {
    const c = Math.cos(a), s = Math.sin(a);
    const P = (l, y, w) => { const k = l > 0 ? tip : 1, yy = l > 0 ? y * k - drop : y; return [cx + c * l - s * w * k, cy + yy, cz + s * l + c * w * k]; };
    const v = [P(-hl, -hy, -hw), P(hl, -hy, -hw), P(hl, hy, -hw), P(-hl, hy, -hw), P(-hl, -hy, hw), P(hl, -hy, hw), P(hl, hy, hw), P(-hl, hy, hw)];
    const ins = [cx, cy, cz];
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5], [3, 2, 6, 7], [0, 1, 5, 4]])
        b.poly(f.map((i) => v[i]), ins);
}
/** W2: the siege gun turret on the Strider's roof deck (pivot x, deck height y, radius, height, barrel). */
const SG = { px: 0, py: 9.3, r: 2.3, h: 1.45, L: 8.6, R: 0.5 };
/** W2: the chin guns under the head module (barrel tips, model space: from the ground). */
const CHIN = [[10.35, 4.3, 0.55], [10.35, 4.3, -0.55]];
/** Designer 30 Nov: the artillery battery on the turret roof, where the AA mount was (before the rise): the trunnion
 *  (x, y), the elevation, the tubes' centre lines (+-z), a tube's length from the trunnion to its muzzle, the bore radius. */
const ARTY = { tx: -1.2, ty: 12.25, el: (50 * Math.PI) / 180, z: 0.55, len: 2.6, r: 0.42 };
/** The two artillery tube tips (MUZZLES, third entry of siege / titan / objtitan; before the rise, like SG and CHIN). */
const ARTY_TIPS = [1, -1].map((s) => [ARTY.tx + Math.cos(ARTY.el) * ARTY.len, ARTY.ty + Math.sin(ARTY.el) * ARTY.len, s * ARTY.z]);
/**
 * Designer 30 Nov: the Strider's main gun as a heavy tank cannon (tankTurret's `gun`): a mantlet and a collar on the
 * turret face (part 1), then the recoiling barrel (part 2): root sleeve, banded thermal sleeve, a thick bore evacuator,
 * the tapering tube and a big double-baffle muzzle brake. Axis and tip as before (TT: the brake's front face).
 */
function striderCannon(b, x0, gy) {
    const tip = SG.px + SG.r * 1.3 + SG.L * 1.12, r = SG.R * 1.05, rot = Math.PI / 10;
    b.part = 1;
    b.set(P1, 1, 1);
    b.hull([[x0 - 0.15, gy - 0.72], [x0 + 0.7, gy - 0.6], [x0 + 1.0, gy - 0.3], [x0 + 1.0, gy + 0.3], [x0 + 0.7, gy + 0.55], [x0 - 0.15, gy + 0.6]], 1.0, 0.9); // mantlet
    b.set(DARK, 0, 1);
    b.cyl(x0 + 1.0, gy, 0, r * 1.52, r * 1.4, 0.3, 10, "x", true, rot); // collar
    G2(() => {
        gunMG(b, x0 + 1.75, gy + 0.18, 0.86, 1.4, 0.8, false); // coaxial MG through the mantlet
    });
    b.part = 2;
    b.set(GUN, 0, 2);
    b.cyl(x0 + 0.8, gy, 0, r * 1.3, r * 1.2, 1.0, 10, "x", true, rot); // root sleeve (slides into the collar on recoil)
    b.set(STEEL, 0, 2);
    b.cyl(x0 + 1.8, gy, 0, r * 1.2, r * 1.12, 8.0 - x0 - 1.8, 10, "x", false, rot); // thermal sleeve
    G2(() => {
        b.set(DARK, 0, 2);
        for (const x of [4.7, 5.9, 7.1])
            b.cyl(x, gy, 0, r * 1.26, r * 1.26, 0.14, 10, "x", false, rot); // sleeve bands
    });
    // bore evacuator: a fat sleeve with tapered ends and clamp bands
    b.set(GUN, 0, 2);
    b.cyl(8.0, gy, 0, r * 1.12, r * 1.86, 0.3, 10, "x", false, rot);
    b.cyl(9.5, gy, 0, r * 1.86, r * 1.06, 0.3, 10, "x", false, rot);
    b.set(P2, 1, 2);
    b.cyl(8.3, gy, 0, r * 1.86, r * 1.86, 1.2, 10, "x", false, rot);
    b.set(DARK, 0, 2);
    for (const x of [8.4, 9.26])
        b.cyl(x, gy, 0, r * 1.92, r * 1.92, 0.14, 10, "x", false, rot);
    b.set(STEEL, 0, 2);
    b.cyl(9.8, gy, 0, r * 1.06, r * 0.95, tip - 1.3 - 9.8, 10, "x", false, rot); // the tube to the brake
    // muzzle brake: a collar, a core block and three wide baffle plates (the last one's front face is the tip)
    b.set(DARK, 0, 2);
    b.cyl(tip - 1.32, gy, 0, r * 1.26, r * 1.26, 0.22, 10, "x", true, rot);
    b.set(GUN, 0, 2);
    b.box(tip - 0.6, gy, 0, 0.575, r * 0.98, r * 1.18);
    b.set(DARK, 0, 2);
    for (const d of [1.06, 0.58, 0.11])
        b.box(tip - d, gy, 0, 0.11, r * 1.42, r * 2.0);
    b.set(GBLK, 0, 2);
    b.mirrored((m) => {
        for (const d of [0.82, 0.345])
            decal(b, qz(m * r * 1.18, tip - d - 0.1, tip - d + 0.1, gy - r * 0.68, gy + r * 0.68, m), 0.006); // side ports
    });
    b.disc(tip + 0.002, gy, 0, r * 0.72, 8, "x", 1); // bore
    b.part = 1;
}
/**
 * Designer 30 Nov: the Strider's twin-tube artillery battery on the turret roof (part 1: turns with the turret), where
 * the AA mount was: a turntable platform on the rear of the roof, two trunnion cheeks, and between them the elevated
 * mass (built along +x, then pitched ARTY.el about the trunnion): cradle, two thick short tubes with breech blocks,
 * recoil cylinders on top, an ammunition hopper over the breeches. Written in siege()'s coordinates before the rise.
 */
function striderArtillery(b) {
    const A = ARTY, X = A.tx, Y = A.ty, top = SG.py + SG.h, COPPER_ = [0.7, 0.44, 0.2];
    b.part = 1;
    b.set(P3, 1, 1);
    b.hull([[X - 1.05, top - 0.25], [X + 0.45, top - 0.25], [X + 0.4, top + 0.2], [X - 0.95, top + 0.2]], 1.05, 1.25); // platform
    b.mirrored((s) => {
        b.set(P2, 1, 1);
        b.hull([[X - 0.95, top + 0.15], [X + 0.38, top + 0.15], [X + 0.3, Y + 0.1], [X, Y + 0.34], [X - 0.3, Y + 0.1]], 0.1, 0.1, s * 1.13); // trunnion cheek
        G2(() => {
            chevrons(b, qz(s * 1.23, X - 0.68, X + 0.3, top + 0.28, top + 0.56, s), 3);
            b.set(GUN, 0, 1);
            bolts(b, [X - 0.8, top + 0.22, s * 1.23], [X + 0.32, top + 0.22, s * 1.23], 5, [0, 0, s], 0.05);
        });
    });
    b.set(STEEL, 0, 1);
    b.cyl(X, Y, -1.31, 0.27, 0.27, 2.62, 8, "z", true, Math.PI / 8); // trunnion pin
    const m = b.mark();
    b.set(P3, 1, 1);
    b.box(X + 0.15, Y - 0.33, 0, 0.75, 0.2, 1.0); // cradle
    b.set(OLIVE, 0, 1);
    b.box(X - 0.75, Y + 0.78, 0, 0.4, 0.3, 0.5); // ammunition hopper over the breeches
    b.set(DARK, 0, 1);
    decal(b, qy(Y + 1.08, X - 1.07, X - 0.43, -0.42, 0.42, 1), 0.006); // its open top
    b.mirrored((s) => {
        const z = s * A.z, r = A.r;
        b.set(GUN, 0, 1);
        b.box(X - 0.85, Y, z, 0.35, 0.5, 0.47); // breech block
        b.set(DARK, 0, 1);
        b.box(X - 0.75, Y + 0.6, s * 0.64, 0.25, 0.14, 0.14); // feed chute from the hopper
        b.cyl(X - 0.5, Y, z, r * 1.32, r * 1.32, 0.3, 10, "x", true, Math.PI / 10); // breech ring
        b.set(GUN, 0, 1);
        b.cyl(X - 0.2, Y, z, r * 1.22, r * 1.16, 1.1, 10, "x", true, Math.PI / 10); // reinforce (in the cradle)
        b.set(STEEL, 0, 1);
        b.cyl(X + 0.9, Y, z, r, r * 0.96, A.len - 0.5 - 0.9, 10, "x", false, Math.PI / 10); // tube
        b.set(HAZARD, 0, 1);
        b.cyl(X + A.len - 0.78, Y, z, r * 1.04, r * 1.04, 0.16, 10, "x", false, Math.PI / 10); // hazard band behind the muzzle
        b.set(DARK, 0, 1);
        b.cyl(X + A.len - 0.5, Y, z, r * 1.24, r * 1.24, 0.5, 10, "x", true, Math.PI / 10); // muzzle collar (its front face: ARTY_TIPS)
        b.set(GBLK, 0, 1);
        b.disc(X + A.len + 0.002, Y, z, r * 0.74, 8, "x", 1); // bore
        // recoil cylinder on top of the tube: the buffer, its rod, the yoke on the tube
        b.set(STEEL, 0, 1);
        b.cyl(X - 0.45, Y + 0.6, z, 0.14, 0.14, 1.45, 6, "x", true);
        b.set(P1, 0, 1);
        b.cyl(X + 1.0, Y + 0.6, z, 0.06, 0.06, 0.7, 5, "x", false);
        b.set(DARK, 0, 1);
        b.box(X + 1.72, Y + 0.5, z, 0.08, 0.22, 0.15);
        G2(() => {
            b.set(STEEL, 0, 1);
            b.disc(X - 1.202, Y, z, 0.3, 8, "x", -1); // breech screw
            b.set(DARK, 0, 1);
            b.box(X - 1.24, Y + 0.05, z + s * 0.3, 0.05, 0.3, 0.05); // breech lever
            chevrons(b, qz(s * 0.5, X - 1.1, X - 0.4, Y + 0.84, Y + 1.02, s), 3); // hazard stripes on the hopper
        });
    });
    G2(() => {
        b.set(COPPER_, 0, 1);
        for (const z of [-0.26, 0, 0.26])
            b.cyl(X - 0.6, Y + 1.0, z, 0.11, 0.03, 0.26, 6, "y", false); // shells standing in the hopper
        b.set([1, 1, 1], 2, 1);
        decal(b, qy(Y + 1.08, X - 1.05, X - 0.85, -0.38, 0.38, 1), 0.012); // team marker (the roof's is under the platform)
    });
    b.rotZ(m, A.el, X, Y);
    b.part = 1;
}
/**
 * Frontline: the bipedal mech (player-only call-down). A blocky torso on two Strider legs (w1-walker MECH_WALKER hips at
 * 6.4 m), a cockpit slit, missile pods on both shoulders, a twin autocannon on the right arm and an arc lance on the left.
 * Built from the ground up (stance 0): model y = the sim's up; +x forward, +z right. The driver muzzle: the right-arm guns.
 */
/** Frontline: a hexahedron between two quads with corresponding corners (wings, fins, canted plates, fork tines). */
function prism(b, A, B) {
    const c = [0, 0, 0];
    for (const p of [...A, ...B]) {
        c[0] += p[0] / 8;
        c[1] += p[1] / 8;
        c[2] += p[2] / 8;
    }
    b.poly(A, c);
    b.poly(B, c);
    for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        b.poly([A[i], A[j], B[j], B[i]], c);
    }
}
/** Frontline: the arc lance's glow (the coils, the emitter). */
const ARC = [0.27, 0.88, 1.0];
// [mech redesign: bodies begin]
/** Frontline (designer 30 Nov, the mech redesign): the visor / sensor glows, the two jump-jet bells on a mech's back
 *  (main.js burns its jet flames from (-2.05, 6.95, +-0.68)) and a recessed missile bay face (2 x 3 tubes, tips at x 1.05). */
const VISOR = [1.0, 0.42, 0.12];
function mechJets(b) {
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-2.05, 7.0, s * 0.68, 0.36, 0.24, 0.7, 8, "y", false);
        b.set(AMBER, 4);
        b.disc(-2.05, 7.0, s * 0.68, 0.3, 8, "y", -1);
    });
}
function mechCells(b, pz) {
    b.set(DARK, 0);
    b.box(1.0, 10.3, pz, 0.035, 0.5, 0.56);
    for (const ty of [10.05, 10.55])
        for (const tz of [-0.35, 0, 0.35]) {
            b.set(GUN, 0);
            b.cyl(0.97, ty, pz + tz, 0.16, 0.15, 0.08, 6, "x", false);
            b.set(BLACK, 0);
            b.disc(1.048, ty, pz + tz, 0.15, 6, "x", 1);
        }
}
/** The arc lance's emitter along x at (y 7.45, z): a conductor from x0 with two glowing coils and a two-tine fork to x 3.1. */
function mechLance(b, x0, z) {
    b.set(STEEL, 0);
    b.cyl(x0, 7.45, z, 0.12, 0.09, 2.72 - x0, 6, "x", false);
    b.set(ARC, 4);
    for (const tx of [x0 + 0.18, x0 + 0.5])
        b.cyl(tx, 7.45, z, 0.23, 0.23, 0.12, 8, "x");
    b.ball(2.8, 7.45, z, 0.13, 0);
    for (const u of [1, -1]) {
        const Y = (y) => 7.45 + u * (y - 7.45);
        b.set(DARK, 0);
        prism(b, [[x0 - 0.1, Y(7.6), z - 0.09], [x0 - 0.1, Y(7.78), z - 0.09], [x0 - 0.1, Y(7.78), z + 0.09], [x0 - 0.1, Y(7.6), z + 0.09]], [[3.1, Y(7.58), z - 0.04], [3.1, Y(7.66), z - 0.04], [3.1, Y(7.66), z + 0.04], [3.1, Y(7.58), z + 0.04]]);
        b.set(ARC, 4);
        b.box(3.08, Y(7.62), z, 0.06, 0.03, 0.055);
    }
}
/** Designer 30 Nov (second pass): the orange accent stripes; a mech's pelvis (the keel between the MECH_WALKER hips, tassets, the
 *  bearing bosses, the waist ring); a forearm weapon pod's armoured body along x on the axis z (the muzzle block's face at x 2.15). */
const MORANGE = [0.92, 0.4, 0.1];
function mechPelvis(b, heavy) {
    const HX = 0.2, HY = 6.3;
    b.set(DKH);
    b.loft([
        [-1.05, hsec(5.95, 6.4, 6.95, 0.6, 0.85, 0.7, 0.15)],
        [-0.55, hsec(5.55, 6.3, 7.15, 0.8, 1.02, 0.86, 0.2)],
        [0.95, hsec(5.55, 6.3, 7.15, 0.8, 1.02, 0.86, 0.2)],
        [1.4, hsec(5.95, 6.4, 6.95, 0.6, 0.8, 0.65, 0.15)],
    ], [2]);
    b.set(P2);
    if (heavy)
        b.hull([[0.9, 5.45], [1.45, 5.75], [1.75, 6.6], [1.5, 7.05], [0.9, 7.1]], 0.42, 0.7); // groin wedge
    else
        b.hull([[0.9, 5.0], [1.2, 5.0], [1.7, 6.5], [1.5, 7.05], [0.9, 7.1]], 0.16, 0.62); // a long pointed tasset
    b.hull([[-0.6, 5.7], [-1.15, 6.05], [-1.2, 6.9], [-0.6, 7.1]], 0.5, 0.66); // rear plate
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(HX, HY, s > 0 ? 0.96 : -1.2, 0.76, 0.76, 0.24, 10, "z"); // bearing boss against the leg's hip drum
        b.set(P1);
        if (heavy)
            b.hull([[-1.1, 6.98], [1.2, 6.98], [1.6, 7.22], [1.2, 7.56], [-0.9, 7.56], [-1.35, 7.22]], 0.46, 0.36, s * 1.5); // hip guard
        else
            b.hull([[-0.7, 7.0], [1.0, 7.0], [1.3, 7.2], [1.0, 7.44], [-0.7, 7.44]], 0.4, 0.3, s * 1.45);
    });
    b.set(STEEL, 0);
    b.cyl(0.05, 7.05, 0, heavy ? 1.15 : 0.98, heavy ? 1.05 : 0.9, 0.5, 10, "y", false); // waist ring
}
function mechPod(b, z, s) {
    const zc = z + s * 0.1; // the body sits a little outboard of the weapon's axis
    b.set(DKH);
    b.loft([
        [-1.75, hsec(7.12, 7.55, 8.1, 0.46, 0.56, 0.46, 0.12)],
        [-1.4, hsec(6.95, 7.55, 8.3, 0.58, 0.68, 0.6, 0.16)],
        [1.6, hsec(6.95, 7.55, 8.3, 0.58, 0.68, 0.6, 0.16)],
        [1.85, hsec(7.03, 7.55, 8.2, 0.52, 0.62, 0.52, 0.12)],
    ], [2], zc);
    b.set(P1);
    b.hull([[-1.2, 8.28], [1.4, 8.28], [1.72, 8.34], [1.4, 8.5], [-1.2, 8.5]], 0.56, 0.44, zc); // top cover
    b.hull([[-1.25, 7.08], [1.45, 7.08], [1.74, 7.55], [1.45, 8.14], [-1.25, 8.14], [-1.52, 7.55]], 0.08, 0.08, zc + s * 0.72); // outer armour slab
    b.set(P2);
    b.hull([[1.7, 7.0], [2.15, 7.08], [2.15, 8.04], [1.7, 8.22]], 0.6, 0.58, zc); // muzzle block
    b.set(DARK, 0);
    b.box(2.13, 7.55, zc, 0.03, 0.42, 0.5);
    b.set(GUN, 0);
    b.box(2.14, 7.86, zc + s * 0.28, 0.06, 0.1, 0.16); // sight housing beside the muzzle
}
/**
 * Frontline (designer 30 Nov, second pass): the mech, design A, the heavy assault walker (kind mech, legs mleg). A
 * hunched torso of layered plates (belly lames, two pectoral slabs either side of a lit keel, a collar, a back hump), an
 * armoured head with a glowing visor sunk between the collar halves, oversized pauldron shells with a missile launcher
 * on each shoulder, and two massive forearm pods on exposed elbow drums: the right one the six-barrel rotary cannon
 * (MUZZLES.mech: the barrel ring at x 3.6), the left one the arc lance.
 */
function mech() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    mechPelvis(b, true);
    // torso core, hunched: the chest pushed forward over the waist, the back rising to a hump
    b.set(DKH);
    b.hull([[-1.9, 7.6], [1.3, 7.45], [2.0, 8.4], [2.15, 9.3], [1.2, 10.3], [-1.2, 10.55], [-2.2, 9.6]], 1.35, 1.5);
    // belly lames, the pectoral slabs and the lit keel between them
    b.set(P2);
    b.hull([[1.0, 7.42], [1.7, 7.5], [1.92, 7.98], [1.0, 8.04]], 0.9, 1.02);
    b.set(P3);
    b.hull([[1.1, 7.94], [1.98, 8.0], [2.2, 8.46], [1.1, 8.52]], 1.0, 1.14);
    b.set(DARK, 0);
    b.box(2.05, 9.0, 0, 0.3, 0.5, 0.16);
    b.set(AMBER, 4);
    b.box(2.36, 9.0, 0, 0.02, 0.4, 0.05);
    b.mirrored((s) => {
        b.set(P1);
        b.hull([[1.2, 8.42], [2.3, 8.5], [2.62, 9.0], [2.36, 9.5], [1.2, 9.62]], 0.68, 0.74, s * 0.86); // pectoral
        b.set(P2);
        b.hull([[0.7, 9.5], [2.2, 9.46], [2.3, 9.64], [1.1, 10.5], [0.5, 10.56]], 0.5, 0.36, s * 1.2); // collar half
        b.hull([[-1.5, 7.7], [1.0, 7.62], [1.45, 8.3], [1.0, 9.0], [-1.6, 9.1]], 0.08, 0.08, s * 1.47); // flank rib plate
    });
    // head: a helm on a neck, a visor slit deep between the brow, the cheek guards and the jaw
    b.set(STEEL, 0);
    b.cyl(1.7, 9.3, 0, 0.48, 0.48, 0.3, 8, "y", false);
    b.set(P1);
    b.hull([[1.3, 9.55], [2.4, 9.55], [2.68, 9.8], [2.62, 10.2], [2.1, 10.68], [1.3, 10.72]], 0.52, 0.44);
    b.set(BLACK, 0);
    b.box(2.6, 9.98, 0, 0.06, 0.13, 0.42);
    b.set(VISOR, 4);
    b.box(2.67, 9.98, 0, 0.02, 0.07, 0.38);
    b.set(P2);
    b.hull([[1.8, 10.12], [2.9, 10.12], [2.9, 10.24], [2.05, 10.76], [1.8, 10.76]], 0.56, 0.4); // brow
    b.mirrored((s) => b.hull([[2.0, 9.5], [2.86, 9.58], [2.86, 9.88], [2.0, 9.94]], 0.07, 0.07, s * 0.52)); // cheek guards
    b.set(DKH);
    b.hull([[1.9, 9.4], [2.74, 9.48], [2.8, 9.8], [1.9, 9.82]], 0.4, 0.44); // jaw
    // back: the hump's two plates, the power pack, exhaust stacks, the jump-jet bells
    b.set(P1);
    b.hull([[-2.55, 9.55], [-2.35, 9.4], [-1.0, 10.5], [-1.1, 10.74]], 1.25, 1.1);
    b.set(P2);
    b.hull([[-1.2, 10.45], [0.55, 10.56], [0.55, 10.78], [-1.2, 10.74]], 1.12, 1.02);
    b.set(DKH);
    b.loft([
        [-2.6, hsec(7.95, 8.6, 9.3, 0.75, 0.95, 0.8, 0.15)],
        [-2.25, hsec(7.65, 8.6, 9.5, 1.0, 1.25, 1.05, 0.2)],
        [-1.7, hsec(7.65, 8.6, 9.5, 1.0, 1.25, 1.05, 0.2)],
    ], [2]);
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-1.75, 10.2, s * 0.62, 0.22, 0.18, 0.95, 6, "y", false);
        b.set(DARK, 0);
        b.cyl(-1.75, 11.1, s * 0.62, 0.24, 0.24, 0.2, 6, "y", true);
    });
    b.mirrored((s) => {
        b.set(P2);
        b.hull([[-2.45, 7.9], [-1.5, 7.6], [-1.35, 8.6], [-1.5, 9.3], [-2.35, 9.2]], 0.1, 0.1, s * 1.42); // tail plates beside the pack
        b.set(P3);
        b.hull([[-2.1, 9.5], [-0.3, 9.86], [-0.2, 10.36], [-1.0, 10.5], [-2.2, 9.72]], 0.09, 0.09, s * 1.52); // hump side plates
    });
    mechJets(b);
    // shoulders: a cross beam, a launcher on a pedestal, the pauldron shell with a skirt lame and a front lame, the upper
    // arm and the elbow drum
    b.set(STEEL, 0);
    b.cyl(-0.2, 9.1, -2.3, 0.42, 0.42, 4.6, 8, "z", false);
    for (const s of [1, -1]) {
        const pz = s * 2.3, cz = s * 2.75;
        b.set(DKH);
        b.box(-0.2, 9.68, pz, 0.6, 0.1, 0.4);
        b.set(P1);
        b.loft([
            [-1.5, hsec(9.95, 10.3, 10.6, 0.5, 0.6, 0.5, 0.12)],
            [-0.9, hsec(9.74, 10.3, 10.92, 0.62, 0.72, 0.62, 0.14)],
            [0.96, hsec(9.74, 10.3, 10.92, 0.62, 0.72, 0.62, 0.14)],
        ], [2], pz);
        mechCells(b, pz);
        b.set(P2);
        b.box(1.08, 10.98, pz, 0.2, 0.06, 0.74); // hood lip
        b.box(1.06, 10.3, pz + s * 0.71, 0.16, 0.6, 0.05);
        b.box(1.06, 10.3, pz - s * 0.71, 0.16, 0.6, 0.05);
        b.set(P1);
        b.hull([[-1.25, 8.6], [1.15, 8.6], [1.45, 9.05], [1.0, 9.6], [-1.0, 9.66], [-1.5, 9.1]], 0.76, 0.54, cz); // pauldron shell
        b.set(P2);
        b.hull([[-1.0, 8.1], [0.9, 8.1], [1.1, 8.45], [0.9, 8.78], [-1.0, 8.78], [-1.2, 8.45]], 0.08, 0.08, s * 3.5); // skirt lame
        b.hull([[0.9, 8.74], [1.6, 8.9], [1.62, 9.1], [1.1, 9.56]], 0.6, 0.45, cz); // front lame
        b.set(DKH);
        b.box(-0.2, 8.75, s * 2.7, 0.42, 0.35, 0.36);
        b.set(STEEL, 0);
        b.cyl(-0.2, 8.45, s > 0 ? 2.1 : -3.3, 0.46, 0.46, 1.2, 10, "z");
        b.set(DARK, 0);
        b.cyl(-0.2, 8.45, s > 0 ? 2.04 : -3.36, 0.22, 0.22, 1.32, 6, "z");
        mechPod(b, s * 2.6, s);
    }
    // right pod (+z): the rotary cannon. A shroud out of the muzzle block, six barrels round a spindle, a muzzle ring,
    // the ammunition drum behind
    const GY = 7.4, GZ = 2.6, GR = 0.22;
    b.set(STEEL, 0);
    b.cyl(2.15, GY, GZ, 0.37, 0.35, 0.5, 8, "x", true, Math.PI / 8);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2, y = GY + Math.cos(a) * GR, z = GZ + Math.sin(a) * GR;
        b.set(GUN, 0);
        b.cyl(2.65, y, z, 0.078, 0.078, 0.95, 6, "x", false);
        b.set(GBLK, 0);
        b.disc(3.6, y, z, 0.076, 6, "x", 1);
    }
    b.set(STEEL, 0);
    b.cyl(2.65, GY, GZ, 0.08, 0.08, 0.85, 5, "x", false);
    b.set(DARK, 0);
    b.cyl(3.3, GY, GZ, 0.33, 0.33, 0.16, 8, "x", true);
    b.cyl(-2.35, 7.55, GZ + 0.1, 0.5, 0.56, 0.62, 8, "x");
    // left pod (-z): the arc lance out of the muzzle block, a capacitor bank behind
    mechLance(b, 2.15, -2.6);
    b.set(STEEL, 0);
    b.cyl(-2.25, 7.55, -2.7, 0.42, 0.5, 0.52, 8, "x");
    G2(() => g2Mech(b));
    return b.build([0, 9, 0], 0, 0, 0.9);
}
/** Graphics pass: the assault walker's near detail. */
function g2Mech(b) {
    b.mirrored((s) => {
        const pz = s * 2.3, cz = s * 2.75, gz = s * 2.6;
        // pauldron: a team panel, two orange bars, bolts on its sloped outer face; a stencil plate on the skirt lame
        const po = (y) => cz + s * (0.76 - 0.22 * (y - 8.6) / 1.06);
        const pq = (x0, x1, y0, y1) => [[[x0, y0, po(y0)], [x1, y0, po(y0)], [x1, y1, po(y1)], [x0, y1, po(y1)]], [(x0 + x1) / 2, (y0 + y1) / 2, cz]];
        b.set([1, 1, 1], 2);
        decal(b, pq(-0.9, 0.0, 9.1, 9.5), 0.02);
        b.set(MORANGE, 0);
        decal(b, pq(0.2, 0.85, 9.32, 9.46), 0.02);
        decal(b, pq(0.2, 0.85, 9.1, 9.24), 0.02);
        b.set(GUN, 0);
        bolts(b, [-1.0, 8.78, po(8.78)], [0.95, 8.78, po(8.78)], 5, [0, 0.2, s], 0.05);
        b.set(P3, 1);
        panel(b, qz(s * 3.58, -0.7, 0.2, 8.28, 8.62, s), 0.04, 0.1);
        markings(b, qz(s * 3.62, -0.6, 0.1, 8.36, 8.54, s));
        // launcher: hazard lips, warheads, a lid plate, a rear vent
        b.set(HAZARD, 0);
        b.box(1.0, 9.76, pz, 0.04, 0.035, 0.6);
        b.box(1.285, 10.98, pz, 0.01, 0.05, 0.7);
        b.set([0.7, 0.2, 0.14], 0);
        for (const ty of [10.05, 10.55])
            for (const tz of [-0.35, 0, 0.35])
                b.cyl(0.95, ty, pz + tz, 0.1, 0.03, 0.09, 5, "x", true);
        b.set(P2, 1);
        panel(b, qy(10.92, -0.7, 0.7, pz - 0.4, pz + 0.4, 1), 0.05, 0.1);
        grille(b, qx(-1.5, pz - 0.36, pz + 0.36, 10.05, 10.5, -1), 3);
        // pod: a stencil plate and an orange bar on the outer slab, bolts, vent slots under the cover, a lit status strip, a
        // ram from the upper arm to the pod, a muzzle lamp
        const oz = gz + s * 0.9;
        b.set(P3, 1);
        panel(b, qz(oz, -1.0, -0.1, 7.4, 7.9, s), 0.04, 0.1);
        markings(b, qz(oz + s * 0.04, -0.9, -0.2, 7.5, 7.8, s));
        b.set(MORANGE, 0);
        decal(b, qz(oz, 0.2, 0.42, 7.2, 8.02, s), 0.02);
        decal(b, qz(oz, 0.55, 0.77, 7.2, 8.02, s), 0.02);
        b.set(GUN, 0);
        bolts(b, [-1.15, 8.07, oz], [1.35, 8.07, oz], 6, [0, 0, s], 0.045);
        bolts(b, [0.3, 8.5, gz + s * 0.1], [1.3, 8.5, gz + s * 0.1], 3, [0, 1, 0], 0.045);
        b.set(STEEL, 0);
        rod(b, [0.1, 9.0, gz + s * 0.1], [0.75, 8.7, gz + s * 0.1], 0.12, 5);
        b.set(GLASS, 0);
        rod(b, [0.75, 8.7, gz + s * 0.1], [1.15, 8.5, gz + s * 0.1], 0.06, 4);
        b.set(s > 0 ? AMBER : ARC, 4);
        b.box(2.205, 7.86, gz + s * 0.38, 0.012, 0.05, 0.1);
        b.set(DARK, 0);
        b.cyl(-0.2, 8.45, s > 0 ? 3.3 : -3.38, 0.3, 0.3, 0.08, 6, "z");
        // flank ribs: a vent, a seam; hip guards: bolts, a hazard edge; pelvis hoses; collar bolts; a chest lamp
        grille(b, qz(s * 1.55, -1.2, -0.3, 8.0, 8.7, s), 4);
        b.set(PANEL, 1);
        seam(b, [0.1, 7.75, s * 1.55], [0.1, 8.95, s * 1.55], [0, 0, s], 0.05);
        b.set(GUN, 0);
        bolts(b, [0.3, 7.85, s * 1.55], [1.0, 7.85, s * 1.55], 3, [0, 0, s], 0.045);
        bolts(b, [-0.75, 7.58, s * 1.5], [1.05, 7.58, s * 1.5], 5, [0, 1, 0], 0.05);
        b.set(HAZARD, 0);
        b.box(0.05, 7.0, s * 1.93, 0.95, 0.035, 0.03);
        b.set(DARK, 0);
        rod(b, [0.75, 6.55, s * 0.94], [0.6, 7.3, s * 0.9], 0.06, 4);
        rod(b, [-0.45, 6.55, s * 0.94], [-0.4, 7.3, s * 0.94], 0.06, 4);
        lampX(b, 2.24, 8.2, s * 0.8, 0.09);
        b.set(MORANGE, 0);
        b.box(2.0, 9.56, s * 0.9, 0.3, 0.02, 0.3); // orange flash on the pectoral's top edge
        b.set(RED, 4);
        decal(b, qx(-2.6, s > 0 ? 0.62 : -0.84, s > 0 ? 0.84 : -0.62, 8.3, 8.42, -1), 0.02);
        b.set(AMBER, 4);
        b.disc(-1.75, 11.31, s * 0.62, 0.16, 6, "y", 1);
    });
    // head: visor bars, an aerial; hazard chevrons on the groin wedge; a hatch on the hump, a stencil plate on its rear slope
    b.set(GUN, 0);
    for (const z of [-0.19, 0.19])
        b.box(2.7, 9.98, z, 0.012, 0.11, 0.02);
    whip(b, 1.5, 10.72, -0.35, 1.2, null);
    chevrons(b, [[[1.474, 5.818, -0.44], [1.474, 5.818, 0.44], [1.726, 6.532, 0.56], [1.726, 6.532, -0.56]], [0, 6.3, 0]], 5);
    hatch(b, -0.4, 10.78, 0, 0.36);
    const hq = (t0, t1, z0, z1) => { const P = (t, z) => [-2.35 + 1.35 * t, 9.4 + 1.1 * t, z]; return [[P(t0, z0), P(t0, z1), P(t1, z1), P(t1, z0)], [-1.2, 9.2, (z0 + z1) / 2]]; }; // the hump's rear slope
    b.set(P3, 1);
    panel(b, hq(0.25, 0.6, -1.0, -0.2), 0.04, 0.1);
    b.set(MORANGE, 0);
    decal(b, hq(0.3, 0.42, 0.3, 1.0), 0.02);
    decal(b, hq(0.5, 0.62, 0.3, 1.0), 0.02);
    b.set(GUN, 0);
    bolts(b, [0.35, 10.78, -0.9], [0.35, 10.78, 0.9], 5, [0, 1, 0], 0.045);
    // rotary cannon: shroud ports, a hazard band on the drum; the lance: copper windings, glowing capacitor slits
    b.set(BLACK, 0);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(2.42, 7.4 + Math.cos(a) * 0.335, 2.6 + Math.sin(a) * 0.335, 0.14, 0.035, 0.035);
    }
    b.set(HAZARD, 0);
    b.cyl(-2.15, 7.55, 2.7, 0.545, 0.55, 0.12, 8, "x", false);
    b.set(COPPER, 0);
    b.cyl(2.46, 7.45, -2.6, 0.15, 0.15, 0.16, 6, "x", false);
    b.set(ARC, 4);
    b.cyl(-2.1, 7.55, -2.7, 0.465, 0.48, 0.06, 8, "x", false);
    // back: pack grille over warm light
    b.set(AMBER, 4);
    decal(b, qx(-2.6, -0.5, 0.5, 8.2, 9.05, -1), 0.006);
    grille(b, qx(-2.6, -0.55, 0.55, 8.15, 9.1, -1), 5);
}
/**
 * Frontline (designer 30 Nov, second pass): the mech, design B, the Hegemony's walker (kind mechb, legs mlegb). Tall and
 * upright: a narrow waist under a chest that widens to the shoulders (a keel plate between three rib lames a side), a
 * large helm with a slanted two-eye visor and a crest, slab shoulders with a missile bay in each front and a fin
 * above, long forearm housings with a ram blade under the muzzle (right: the twin autocannon, left: the arc lance; the
 * same muzzle points as MUZZLES.mech), a sensor mast on the back.
 */
function mechB() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    mechPelvis(b, false);
    b.set(DARK, 0);
    b.cyl(0.05, 7.5, 0, 0.8, 0.86, 0.45, 8, "y", false); // a narrow waist
    // torso core: narrow at the waist, wide at the shoulders
    b.set(DKH);
    b.hull([[-1.3, 7.8], [1.0, 7.8], [1.55, 8.6], [1.5, 10.4], [0.9, 11.1], [-1.3, 11.1], [-1.75, 10.0], [-1.75, 8.5]], 0.95, 1.75);
    // chest: a keel plate, three rib lames a side
    b.set(P1);
    b.hull([[1.0, 7.82], [1.78, 8.5], [1.92, 9.6], [1.62, 10.62], [1.0, 10.95]], 0.3, 0.5);
    b.mirrored((s) => {
        for (let i = 0; i < 3; i++) {
            b.set(i === 1 ? P3 : P2);
            b.hull([[0.9, 8.2 + i * 0.76], [1.6, 8.3 + i * 0.76], [1.7, 8.74 + i * 0.76], [0.9, 8.9 + i * 0.76]], 0.4 + i * 0.1, 0.44 + i * 0.1, s * (0.98 + i * 0.13));
        }
    });
    // head: a tall helm on a neck, the two slanted eyes, a crest, cheek plates
    b.set(STEEL, 0);
    b.cyl(0.7, 11.0, 0, 0.42, 0.38, 0.2, 8, "y", false);
    b.set(P1);
    b.hull([[0.0, 11.12], [1.4, 11.12], [1.7, 11.55], [1.56, 12.15], [0.9, 12.7], [0.0, 12.55]], 0.68, 0.48);
    const hx = (y) => 1.7 - (y - 11.55) * (0.14 / 0.6) + 0.02; // the helm's face
    b.set(BLACK, 0);
    b.quad([hx(11.62), 11.62, -0.6], [hx(11.62), 11.62, 0.6], [hx(12.08), 12.08, 0.54], [hx(12.08), 12.08, -0.54], [0, 11.8, 0]);
    b.mirrored((s) => {
        b.set(RED, 4);
        b.quad([hx(11.7) + 0.02, 11.7, 0], [hx(11.82) + 0.02, 11.82, 0], [hx(12.02) + 0.02, 12.02, s * 0.52], [hx(11.9) + 0.02, 11.9, s * 0.52], [0, 11.8, 0]);
        b.set(P2);
        b.hull([[0.9, 11.2], [1.84, 11.26], [1.84, 11.58], [0.9, 11.68]], 0.07, 0.07, s * 0.72); // cheek plates
    });
    b.set(P1);
    b.hull([[-1.0, 11.1], [-0.1, 11.1], [-0.1, 11.9], [-0.5, 12.1], [-1.0, 11.6]], 0.6, 0.4); // neck guard behind the helm
    b.mirrored((s) => {
        b.set(P2);
        b.hull([[-1.2, 11.08], [0.6, 11.08], [0.85, 11.2], [0.6, 11.34], [-1.2, 11.34]], 0.46, 0.4, s * 1.22); // deck plates beside the helm
        b.hull([[-2.4, 7.9], [-1.55, 7.75], [-1.45, 9.0], [-1.55, 10.3], [-2.3, 10.0]], 0.1, 0.1, s * 1.47); // back plates beside the pack
    });
    b.set(P2);
    prism(b, [[0.1, 12.5, -0.08], [1.5, 12.15, -0.08], [1.5, 12.15, 0.08], [0.1, 12.5, 0.08]], [[-0.4, 13.2, -0.03], [1.0, 12.85, -0.03], [1.0, 12.85, 0.03], [-0.4, 13.2, 0.03]]); // crest
    b.hull([[1.3, 12.1], [1.9, 12.1], [1.9, 12.2], [1.4, 12.4]], 0.6, 0.5); // brow
    // shoulders: a slab with the missile bay in its front, a fin above, a skirt plate over the upper arm; the arm
    b.set(STEEL, 0);
    b.cyl(-0.1, 9.3, -2.3, 0.4, 0.4, 4.6, 8, "z", false);
    for (const s of [1, -1]) {
        const pz = s * 2.3, sz = s * 2.36, gz = s * 2.6;
        b.set(P1);
        b.loft([
            [-1.35, hsec(9.9, 10.3, 10.7, 0.6, 0.72, 0.62, 0.14)],
            [-0.9, hsec(9.62, 10.3, 11.02, 0.78, 0.9, 0.8, 0.2)],
            [0.96, hsec(9.62, 10.3, 11.02, 0.78, 0.9, 0.8, 0.2)],
        ], [2], sz);
        mechCells(b, pz);
        b.set(P2);
        b.box(1.1, 11.06, pz, 0.24, 0.06, 0.72);
        b.box(1.06, 9.66, pz, 0.2, 0.06, 0.72);
        prism(b, [[-1.0, 10.9, s * 2.5], [0.7, 10.9, s * 2.5], [0.7, 10.9, s * 3.15], [-1.0, 10.9, s * 3.15]], [[-1.3, 11.95, s * 3.3], [-0.5, 11.95, s * 3.3], [-0.5, 11.95, s * 3.42], [-1.3, 11.95, s * 3.42]]); // shoulder fin
        b.hull([[-0.9, 9.66], [0.9, 9.66], [0.7, 8.85], [0, 8.4], [-0.7, 8.85]], 0.08, 0.08, s * 3.2); // skirt plate
        b.set(DKH);
        b.box(-0.1, 8.75, gz, 0.34, 0.6, 0.3);
        b.set(STEEL, 0);
        b.cyl(-0.1, 8.1, s > 0 ? 2.14 : -3.06, 0.44, 0.44, 0.92, 10, "z");
        b.set(DARK, 0);
        b.cyl(-0.1, 8.1, s > 0 ? 2.08 : -3.12, 0.2, 0.2, 1.04, 6, "z");
        // forearm housing: a long six-sided body, a dorsal plate swept back to a spike, a ram blade under the muzzle
        b.set(DKH);
        b.loft([
            [-1.6, hsec(7.12, 7.5, 7.9, 0.34, 0.44, 0.36, 0.1)],
            [-1.2, hsec(6.95, 7.5, 8.12, 0.44, 0.56, 0.46, 0.14)],
            [1.3, hsec(6.95, 7.5, 8.12, 0.44, 0.56, 0.46, 0.14)],
            [1.62, hsec(7.06, 7.5, 7.98, 0.4, 0.48, 0.4, 0.1)],
        ], [2], gz);
        b.set(P1);
        prism(b, [[1.2, 8.1, gz - 0.4], [1.2, 8.32, gz - 0.3], [1.2, 8.32, gz + 0.3], [1.2, 8.1, gz + 0.4]], [[-2.3, 8.42, gz - 0.05], [-2.3, 8.54, gz - 0.04], [-2.3, 8.54, gz + 0.04], [-2.3, 8.42, gz + 0.05]]);
        b.hull([[-1.0, 7.1], [1.2, 7.1], [1.44, 7.5], [1.2, 7.96], [-1.0, 7.96]], 0.06, 0.06, gz + s * 0.6); // outer plate
        b.set(GUN, 0);
        prism(b, [[0.6, 6.72, gz - 0.14], [0.6, 7.02, gz - 0.2], [0.6, 7.02, gz + 0.2], [0.6, 6.72, gz + 0.14]], [[2.75, 6.9, gz - 0.02], [2.75, 6.98, gz - 0.03], [2.75, 6.98, gz + 0.03], [2.75, 6.9, gz + 0.02]]); // ram blade
    }
    for (const tz of [2.45, 2.75])
        gunCannon(b, 1.6, 3.6, 7.4, tz, 0.078);
    b.set(STEEL, 0);
    b.box(2.8, 7.4, 2.6, 0.06, 0.13, 0.3); // barrel clamp
    mechLance(b, 1.62, -2.6);
    // back: the power pack, two tall exhaust stacks, the sensor mast, the jump-jet bells
    b.set(DKH);
    b.loft([
        [-2.55, hsec(7.95, 8.9, 9.9, 0.8, 1.0, 0.85, 0.15)],
        [-2.2, hsec(7.65, 8.9, 10.2, 1.05, 1.3, 1.1, 0.2)],
        [-1.6, hsec(7.65, 8.9, 10.2, 1.05, 1.3, 1.1, 0.2)],
    ], [2]);
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-2.0, 10.1, s * 0.75, 0.2, 0.17, 1.5, 6, "y", false);
        b.set(DARK, 0);
        b.cyl(-2.0, 11.5, s * 0.75, 0.23, 0.23, 0.22, 6, "y", true);
    });
    b.set(STEEL, 0);
    b.cyl(-1.2, 11.0, -1.0, 0.1, 0.07, 1.9, 5, "y", false);
    b.set(DARK, 0);
    b.box(-1.2, 13.0, -1.0, 0.07, 0.26, 0.7);
    mechJets(b);
    G2(() => g2MechB(b));
    return b.build([0, 9, 0], 0, 0, 0.9);
}
/** Graphics pass: the Hegemony walker's near detail. */
function g2MechB(b) {
    b.mirrored((s) => {
        const pz = s * 2.3, sz = s * 2.36, gz = s * 2.6;
        // shoulder slab: hazard sill, warheads, a lid plate, a rear vent; skirt plate: a team panel, an orange bar, a stencil plate
        b.set(HAZARD, 0);
        b.box(1.265, 9.66, pz, 0.01, 0.05, 0.68);
        b.set([0.7, 0.2, 0.14], 0);
        for (const ty of [10.05, 10.55])
            for (const z of [-0.35, 0, 0.35])
                b.cyl(0.95, ty, pz + z, 0.1, 0.03, 0.09, 5, "x", true);
        b.set(P2, 1);
        panel(b, qy(11.02, -0.7, 0.75, sz - 0.5, sz + 0.5, 1), 0.05, 0.1);
        grille(b, qx(-1.35, sz - 0.4, sz + 0.4, 10.02, 10.56, -1), 3);
        const kz = s * 3.28;
        b.set([1, 1, 1], 2);
        decal(b, qz(kz, -0.7, 0.7, 9.3, 9.54, s), 0.02);
        b.set(MORANGE, 0);
        decal(b, qz(kz, -0.6, 0.6, 9.08, 9.2, s), 0.02);
        b.set(P3, 1);
        panel(b, qz(kz, -0.36, 0.36, 8.72, 8.98, s), 0.03, 0.1);
        markings(b, qz(kz + s * 0.03, -0.28, 0.28, 8.78, 8.92, s));
        b.set(GUN, 0);
        bolts(b, [-0.8, 9.6, kz], [0.8, 9.6, kz], 4, [0, 0, s], 0.045);
        // forearm housing: an orange bar and bolts on the outer plate, a ram from the upper arm, a lit strip, the elbow cap
        const oz = gz + s * 0.66;
        b.set(MORANGE, 0);
        decal(b, qz(oz, -0.8, -0.55, 7.2, 7.78, s), 0.02);
        decal(b, qz(oz, -0.42, -0.17, 7.2, 7.78, s), 0.02);
        b.set(P3, 1);
        panel(b, qz(oz, 0.15, 0.95, 7.3, 7.68, s), 0.03, 0.1);
        markings(b, qz(oz + s * 0.03, 0.25, 0.85, 7.38, 7.6, s));
        b.set(GUN, 0);
        bolts(b, [-0.9, 7.88, oz], [1.1, 7.88, oz], 5, [0, 0, s], 0.045);
        b.set(STEEL, 0);
        rod(b, [0.15, 9.1, gz - s * 0.15], [0.6, 8.55, gz - s * 0.15], 0.1, 5);
        b.set(GLASS, 0);
        rod(b, [0.6, 8.55, gz - s * 0.15], [0.95, 8.12, gz - s * 0.15], 0.05, 4);
        b.set(DARK, 0);
        b.cyl(-0.1, 8.1, s > 0 ? 3.06 : -3.14, 0.28, 0.28, 0.08, 6, "z");
        // chest flanks: a cooling vent bank over warm light, hoses to the waist, tail lamps, stack glow
        grille(b, [[[-1.2, 8.7, s * 1.2], [0.4, 8.7, s * 1.2], [0.4, 9.7, s * 1.48], [-1.2, 9.7, s * 1.48]], [-0.4, 9.2, 0]], 5);
        b.set(DARK, 0);
        rod(b, [0.6, 6.6, s * 0.9], [0.5, 7.6, s * 0.8], 0.06, 4);
        rod(b, [-0.4, 6.6, s * 0.9], [-0.4, 7.6, s * 0.8], 0.06, 4);
        b.set(RED, 4);
        decal(b, qx(-2.55, s > 0 ? 0.64 : -0.86, s > 0 ? 0.86 : -0.64, 8.3, 8.42, -1), 0.02);
        b.disc(-2.0, 11.73, s * 0.75, 0.15, 6, "y", 1);
        // helm: sensor blisters on the temples
        b.set(DARK, 0);
        b.box(0.7, 12.1, s * 0.58, 0.2, 0.1, 0.05);
    });
    // keel plate: a seam, a lit port, hazard chevrons at its foot, bolts; mast: a beacon, a stay, a glass face
    const kx = (y) => (y < 9.6 ? 1.78 + (y - 8.5) * (0.14 / 1.1) : 1.92 - (y - 9.6) * (0.3 / 1.02));
    const kq = (y0, y1, hw) => [[[kx(y0), y0, -hw], [kx(y0), y0, hw], [kx(y1), y1, hw], [kx(y1), y1, -hw]], [0, (y0 + y1) / 2, 0]];
    b.set(RED, 4);
    decal(b, kq(9.9, 10.1, 0.2), 0.02);
    chevrons(b, kq(8.6, 8.8, 0.3), 3);
    b.set(GUN, 0);
    bolts(b, [kx(9.3), 9.3, -0.3], [kx(9.3), 9.3, 0.3], 3, [1, -0.12, 0], 0.045);
    beacon(b, -1.2, 13.26, -1.0, RED, 0.1);
    b.set(GUN, 0);
    rod(b, [-1.2, 12.1, -1.0], [-0.7, 11.1, -1.0], 0.03, 3);
    b.set(GLASS, 0);
    b.box(-1.125, 13.0, -1.0, 0.008, 0.2, 0.62);
    whip(b, 0.2, 12.52, 0.35, 0.9, null);
    b.set(COPPER, 0);
    b.cyl(1.93, 7.45, -2.6, 0.15, 0.15, 0.16, 6, "x", false);
    b.set(AMBER, 4);
    decal(b, qx(-2.55, -0.55, 0.55, 8.25, 9.55, -1), 0.006);
    grille(b, qx(-2.55, -0.6, 0.6, 8.2, 9.6, -1), 6);
}
// [mech redesign: bodies end]
function siege() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // W2 (designer 16 Nov 14:36, "massive, off the ground"): a heavy armoured box hull carried high on four thick legs
    // (belly 5 m up), big hip housings at its corners, a head module slung under the nose with the chin guns, the siege gun
    // turret on a raised roof deck and the artillery battery on the turret roof. Dark gunmetal core (team-tinted), armour plates in
    // the team colour, warm vent strips. Built from the ground up (stance 0): model y = the sim's up.
    b.set(DKH);
    b.loft([
        [-7.0, hsec(5.4, 6.3, 8.25, 2.85, 3.2, 3.0, 0.35)],
        [-6.5, hsec(5.0, 6.2, 8.6, 3.05, 3.45, 3.25, 0.45)],
        [5.3, hsec(5.0, 6.2, 8.6, 3.05, 3.45, 3.25, 0.45)],
        [6.7, hsec(5.5, 6.3, 7.9, 2.7, 3.15, 2.8, 0.3)],
    ], [2]);
    // raised roof deck the turret sits on
    b.set(P2);
    b.loft([
        [-5.5, hsec(8.5, 8.9, 9.3, 2.45, 2.6, 2.45, 0.2)],
        [3.3, hsec(8.5, 8.9, 9.3, 2.45, 2.6, 2.45, 0.2)],
        [4.1, hsec(8.5, 8.7, 8.95, 2.2, 2.3, 2.1, 0.12)],
    ], [2]);
    // side armour: a thick team-coloured slab on each flank between the hip housings, a vent strip along its top
    b.mirrored((s) => {
        b.set(P1);
        b.hull([[-3.7, 5.35], [3.0, 5.35], [3.35, 5.9], [3.2, 8.05], [-3.5, 8.05], [-3.9, 5.9]], 0.2, 0.2, s * 3.55);
        b.set(AMBER, 4);
        b.box(-0.25, 7.62, s * 3.76, 2.6, 0.07, 0.02);
        b.set(DARK, 0);
        b.box(-0.25, 5.15, s * 3.3, 3.6, 0.18, 0.12); // belly rail
    });
    // hip housings at the four corners (WALKER.hips): armoured towers over the leg bearings
    for (const [x, y0, z] of w1_walker_ts_1.WALKER.hips) {
        const y = y0 - w1_walker_ts_1.WALKER.rise; // built at W2's height, lifted at the end
        const sz = Math.sign(z), cz = sz * 3.15;
        b.set(P1);
        b.loft([
            [x - 1.55, [[5.6, 0.75], [6.2, 1.05], [8.0, 0.95], [8.5, 0.55]]],
            [x - 1.25, [[5.25, 0.95], [6.0, 1.3], [8.2, 1.2], [8.85, 0.75]]],
            [x + 1.25, [[5.25, 0.95], [6.0, 1.3], [8.2, 1.2], [8.85, 0.75]]],
            [x + 1.55, [[5.6, 0.75], [6.2, 1.05], [8.0, 0.95], [8.5, 0.55]]],
        ], [2], cz);
        b.set(STEEL, 0);
        b.cyl(x, y, sz > 0 ? 4.25 : -4.6, 1.0, 1.0, 0.35, 10, "z"); // bearing boss
        b.set(DARK, 0);
        b.cyl(x, y, sz > 0 ? 4.55 : -4.75, 0.55, 0.55, 0.2, 8, "z");
    }
    // head module slung under the nose: the driver's station and the chin guns
    b.set(DARK, 0);
    b.box(5.6, 5.3, 0, 0.9, 0.55, 1.3); // neck yoke
    b.set(P2);
    b.loft([
        [5.0, hsec(4.3, 5.0, 6.9, 1.55, 1.95, 1.8, 0.25)],
        [7.6, hsec(4.0, 4.9, 6.8, 1.65, 2.05, 1.85, 0.3)],
        [8.5, hsec(4.5, 5.1, 6.25, 1.3, 1.6, 1.4, 0.25)],
    ], [2]);
    b.set(GLASS, 0);
    b.quad([8.52, 5.55, -1.05], [8.52, 5.55, 1.05], [8.52, 5.95, 1.05], [8.52, 5.95, -1.05], [8, 5.7, 0]); // vision slit
    b.set(AMBER, 4);
    b.mirrored((s) => b.box(7.2, 6.4, s * 1.88, 0.7, 0.06, 0.02));
    // chin guns: a mount under the head, twin barrels (CHIN: the data's driver muzzle between them)
    b.set(DARK, 0);
    b.box(7.9, 4.3, 0, 0.6, 0.42, 0.95);
    for (const [tx, ty, tz] of CHIN)
        gunAutocannon(b, tx, ty, tz, tx - 7.7, 2.0); // designer 20 Nov: twin autocannon
    // gun turret on the roof deck (designer 30 Nov: a heavy tank cannon), and the artillery battery on its roof
    // (part 1: turns with the aim; it replaces the AA mount)
    tankTurret(b, SG.px, SG.py, SG.r, SG.h, SG.L, SG.R, striderCannon);
    striderArtillery(b);
    b.part = 0;
    // rear: engine block with a lit vent
    b.set(DKH);
    b.box(-7.2, 6.8, 0, 0.3, 1.0, 2.2);
    G2(() => g2Strider(b));
    const RISE = w1_walker_ts_1.WALKER.rise; // designer 20 Nov: twice as tall (the hull lifted RISE m onto longer legs)
    for (let i = 1; i < b.d.length; i += exports.VERTEX_FLOATS)
        b.d[i] += RISE;
    return b.build([SG.px, SG.py + RISE, 0], w1_walker_ts_1.WALKER.stance, 0, 0.9); // W1: the stance height on the legs (no hover bob)
}
/**
 * W1 (designer 16 Nov): one Strider leg (kind sleg), built in its plane: +x out along the leg's yaw, +y up, from the
 * hip joint at the origin. Parts: 0 the hip yoke (turns with the leg's yaw only), 7 the thigh (hip to knee, WALKER.L1,
 * pitched by the IK), 8 the shin (knee to sole, WALKER.L2), 9 the sole (moved to the foot, kept level; W2: turned to the
 * foot's own heading, +x forward, so it is left-right symmetric). render.ts walkerLeg solves the two bones from the
 * instance's reach and drop. W2: thick plated legs, a big thigh block, an armoured shin and a wide clawed foot;
 * armour in the team colour, steel joints, rams; the far mesh keeps the plates, joints and the foot.
 */
/**
 * Frontline: one leg of the bipedal mech (kind mleg). Same parts and bone lengths as the Strider leg (the shader's IK),
 * drawn at MECH_LEG_SCALE: a slim armoured thigh, a piston-backed shin with a forward knee cap, a flat two-toe foot.
 */
/** Frontline: a call-down drop pod (resupply and weapon pods, also drawn falling): an armoured capsule, four fins, a lit band. */
function flPod() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // an orbital drop capsule in the call-down family: scorched heat shield, 12-sided team-tinted body, nose cone with a
    // parachute canister and beacon, four retro-thruster fairings on the axes, four swept fins on the diagonals
    const N = 12, R0 = 1.12, R1 = 0.94, Y0 = 0.4, H = 1.9, bodyR = (y) => R0 + (R1 - R0) * ((y - Y0) / H);
    b.set(SCORCH, 0);
    b.disc(0, 0, 0, 0.95, N, "y", -1, R12);
    b.cyl(0, 0, 0, 0.95, 1.27, 0.14, N, "y", false, R12); // heat shield: dished underside, rim
    b.cyl(0, 0.14, 0, 1.27, 1.22, 0.18, N, "y", false, R12);
    b.set(ABLATE, 0);
    b.cyl(0, 0.32, 0, 1.22, R0, 0.08, N, "y", false, R12); // ablative lip
    b.set(P2);
    b.cyl(0, Y0, 0, R0, R1, H, N, "y", false, R12); // body
    b.set(P1);
    b.cyl(0, 2.3, 0, R1, 0.46, 0.7, N, "y", false, R12); // nose cone
    b.set(GUN, 0);
    b.cyl(0, 3.0, 0, 0.46, 0.42, 0.18, N, "y", false, R12); // parachute canister
    b.disc(0, 3.18, 0, 0.42, N, "y", 1, R12);
    b.set(STEEL, 0);
    b.cyl(0, 3.18, 0, 0.13, 0.08, 0.3, 6, "y", false); // beacon mast
    b.set(AMBER, 5);
    b.box(0, 3.56, 0, 0.075, 0.085, 0.075);
    b.set(AMBER, 4);
    b.cyl(0, 2.3, 0, R1 + 0.015, R1 - 0.03, 0.07, N, "y", false, R12); // lit shoulder ring
    b.set([1, 1, 1], 2);
    b.cyl(0, 1.92, 0, bodyR(1.92) + 0.02, bodyR(2.08) + 0.02, 0.16, N, "y", false, R12); // team band
    for (let k = 0; k < 4; k++) {
        // on the axes: a retro-thruster fairing with its bell, throat and burn glow
        let m = b.mark();
        b.set(GUN, 0);
        b.hull([[0.96, 0.74], [1.46, 0.74], [1.46, 1.0], [1.12, 1.52], [0.92, 1.52]], 0.2, 0.15);
        b.set(STEEL, 0);
        b.cyl(1.3, 0.42, 0, 0.2, 0.12, 0.33, 6, "y", false);
        b.set(BLACK, 0);
        b.disc(1.3, 0.47, 0, 0.18, 6, "y", -1);
        b.set([1, 0.55, 0.25], 3);
        b.disc(1.3, 0.455, 0, 0.11, 6, "y", -1);
        b.rotY(m, k * Math.PI / 2);
        // on the diagonals: a swept stabiliser fin
        m = b.mark();
        b.set(GUN, 0);
        b.hull([[0.97, 1.2], [1.5, 0.95], [1.5, 1.42], [0.88, 2.34]], 0.07, 0.04);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
    }
    G2(() => {
        // near detail: re-entry streaks, hatches with a lit port, vents, armour panels, fin tips, attitude jets, a stencil
        const F = (i, u0, u1, v0, v1) => fq(N, R12, R0, R1, Y0, H, i, u0, u1, v0, v1);
        b.set(SCORCH2, 0);
        for (let i = 0; i < N; i++)
            decal(b, F(i, 0, 1, 0, 0.1 + 0.16 * (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1)), 0.012);
        for (const i of [0, 6]) { // the hatch: a door plate with a lit port, a grab bar and a warning strip
            b.set(P3, 1);
            panel(b, F(i, 0.14, 0.86, 0.2, 0.72), 0.05, 0.08);
            const D = F(i, 0.14, 0.86, 0.2, 0.72), n = qn(D), o = vmul(n, 0.05);
            b.set(COOLWIN, 4);
            decal(b, [qsub(D, 0.36, 0.64, 0.58, 0.8)[0].map((p) => vadd(p, o)), D[1]], 0.012);
            b.set(DARK, 0);
            rod(b, vadd(qp(D[0], 0.24, 0.42), vmul(n, 0.08)), vadd(qp(D[0], 0.76, 0.42), vmul(n, 0.08)), 0.03, 3);
            for (const u of [0.24, 0.76])
                rod(b, vadd(qp(D[0], u, 0.42), vmul(n, 0.02)), vadd(qp(D[0], u, 0.42), vmul(n, 0.09)), 0.022, 3);
            chevrons(b, F(i, 0.1, 0.9, 0.06, 0.15), 4);
        }
        for (const i of [3, 9])
            grille(b, F(i, 0.2, 0.8, 0.3, 0.62), 3);
        for (const i of [1, 4, 7, 10]) {
            b.set(P1, 1);
            panel(b, F(i, 0.16, 0.84, 0.36, 0.7), 0.04, 0.12);
        }
        markings(b, F(3, 0.2, 0.8, 0.84, 0.94));
        b.set(DARK, 0);
        for (const i of [1, 4, 7, 10])
            bolts(b, F(i, 0, 1, 0.26, 0.26)[0][0], F(i, 0, 1, 0.26, 0.26)[0][1], 3, qn(F(i, 0, 1, 0, 1)), 0.035);
        for (let k = 0; k < 4; k++) {
            let m = b.mark();
            b.set(HAZARD, 0);
            b.box(1.525, 1.185, 0, 0.025, 0.235, 0.07); // fin tip cap
            b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
            m = b.mark();
            b.set(DARK, 0);
            b.box(0.7, 2.62, 0, 0.1, 0.08, 0.11); // attitude jet block on the cone
            b.set(AMBER, 4);
            b.quad([1.462, 0.8, -0.1], [1.462, 0.8, 0.1], [1.462, 0.92, 0.1], [1.462, 0.92, -0.1], [1, 0.86, 0]); // fairing marker lamp
            b.rotY(m, k * Math.PI / 2);
        }
    });
    return b.build([0, 0, 0], 0, 0);
}
/** Frontline: one resupply container: an ammo crate with a team band and a lit handle. */
/**
 * Frontline: the vehicle drop crate (unit size: 1 m wide; scaled to the vehicle it carries). Closed while it falls on four
 * corner thrusters; on the ground its four walls fall outward (fldropwall: part 23, hinged at the bottom outer edge, the
 * angle in iC.y) and the floor with its thrusters stays a moment (fldropbase).
 */
const DROP_W = 0.5, DROP_H = 0.78, DROP_T = 0.035;
const DROP_DECK = 0.05, DROP_R = 0.014; // the floor's thickness (the walls stand on it); the depth of the walls' outer relief
const DROP_SOOT = [0.1, 0.085, 0.075], DROP_ABL = [0.3, 0.22, 0.16], DROP_PLATE = [0.4, 0.42, 0.41], DROP_MARK = [0.82, 0.82, 0.76];
/**
 * A box from its bounds, drawing only the listed faces (x/y/z: the low face on that axis, X/Y/Z: the high one). The crate
 * is modelled at 1 m and drawn 5 to 15 times that, so deFight's fixed 3 cm separation would throw any flush detail far
 * off its surface: every surface here is tiled instead (markings are cells in the plane of the face they are painted on,
 * raised parts stand in a gap of it) and no face is drawn under another.
 */
function dropBox(b, x0, x1, y0, y1, z0, z1, faces = "xXyYzZ") {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    if (faces.includes("x"))
        b.poly([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], c);
    if (faces.includes("X"))
        b.poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c);
    if (faces.includes("y"))
        b.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c);
    if (faces.includes("Y"))
        b.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c);
    if (faces.includes("z"))
        b.poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c);
    if (faces.includes("Z"))
        b.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c);
}
/** A flat ring between two n-gons in the plane y, facing down, and the n-gon inside it in its own colour. */
function dropRing(b, x, y, z, r0, r1, n, rot, colRing, colIn, matIn) {
    const p = (r, i) => [x + Math.cos((i / n) * Math.PI * 2 + rot) * r, y, z + Math.sin((i / n) * Math.PI * 2 + rot) * r], up = [x, y + 1, z];
    b.set(colRing, 0);
    for (let i = 0; i < n; i++)
        b.poly([p(r0, i), p(r0, i + 1), p(r1, i + 1), p(r1, i)], up);
    b.set(colIn, matIn);
    b.disc(x, y, z, r0, n, "y", -1, rot);
}
/**
 * The crate's floor: a slab the size of the footprint (y 0 .. DROP_DECK), under it an ablative heat shield burnt black in
 * the middle and a retro thruster at each corner (bell mouths at y = -0.105: main.ts flDropThrusters lights them at
 * +-0.43, -0.11). `deck`: the load deck (the seat the walls stand on, a hazard border, the plate with the team's drive-off
 * chevrons, two tie-down rails with cleats), left out of the closed crate, where the lid hides it.
 */
function dropBase(b, deck) {
    const W = DROP_W, D = DROP_DECK, R8 = Math.PI / 8, hi = !LO;
    b.set(GUN, 0);
    dropBox(b, -W, W, 0, D, -W, W, "xXyzZ");
    b.set(DROP_ABL, 0);
    b.cyl(0, -0.035, 0, 0.35, 0.42, 0.035, 8, "y", false, R8); // heat shield
    dropRing(b, 0, -0.035, 0, hi ? 0.2 : 0.35, 0.35, 8, R8, DROP_SOOT, hi ? [0.05, 0.045, 0.04] : DROP_SOOT, 0);
    for (const sx of [1, -1])
        for (const sz of [1, -1]) {
            const x = sx * 0.43, z = sz * 0.43;
            b.set(STEEL, 0);
            dropBox(b, x - 0.065, x + 0.065, -0.045, 0, z - 0.065, z + 0.065, "xXyzZ"); // thruster housing
            b.set(DROP_SOOT, 0);
            b.cyl(x, -0.105, z, 0.062, 0.042, 0.06, 6, "y", false); // bell
            dropRing(b, x, -0.105, z, 0.044, 0.062, 6, 0, DROP_SOOT, [1, 0.72, 0.35], 4); // rim, hot throat
        }
    if (!deck)
        return;
    const up = [0, -9, 0], q = (pts) => b.poly(pts.map(([x, z]) => [x, D, z]), up);
    for (let k = 0; k < 4; k++) { // the walls' seat and the hazard border inside it
        const m = b.mark();
        b.set(GUN, 0);
        q([[W, -W], [W, W], [0.465, 0.465], [0.465, -0.465]]);
        b.set(HAZARD, 0);
        q([[0.465, -0.465], [0.465, 0.465], [0.44, 0.44], [0.44, -0.44]]);
        b.rotY(m, k * Math.PI / 2);
    }
    const RZ0 = 0.234, RZ1 = 0.266, cleats = hi ? [-0.3, 0, 0.3] : [];
    b.mirrored((s) => {
        b.set(DROP_PLATE, 0);
        q([[-0.44, s * RZ1], [0.44, s * RZ1], [0.44, s * 0.44], [-0.44, s * 0.44]]);
        q([[-0.44, s * 0.12], [0.44, s * 0.12], [0.44, s * RZ0], [-0.44, s * RZ0]]);
        for (const e of [1, -1])
            q([[e * 0.4, s * RZ0], [e * 0.44, s * RZ0], [e * 0.44, s * RZ1], [e * 0.4, s * RZ1]]);
        // the team's chevrons down the middle: drive off this way (+x)
        const cut = [-0.26, -0.19, -0.04, 0.03, 0.18, 0.25].map((x) => [x, x - 0.1]);
        const bd = [[-0.44, -0.44], ...cut, [0.44, 0.44]];
        for (let i = 0; i + 1 < bd.length; i++) {
            b.set(i % 2 ? [1, 1, 1] : DROP_PLATE, i % 2 ? 2 : 0);
            q([[bd[i][0], 0], [bd[i + 1][0], 0], [bd[i + 1][1], s * 0.12], [bd[i][1], s * 0.12]]);
        }
        // tie-down rail: a low bar with cleats standing through it
        const z0 = Math.min(s * RZ0, s * RZ1), z1 = Math.max(s * RZ0, s * RZ1);
        let x = -0.4;
        b.set(DARK, 0);
        for (const c of [...cleats, 9]) {
            const x1 = Math.min(0.4, c - 0.035);
            dropBox(b, x, x1, D, D + 0.012, z0, z1, (x < -0.39 ? "x" : "") + (x1 > 0.39 ? "X" : "") + "YzZ");
            x = c + 0.035;
        }
        b.set(STEEL, 0);
        for (const c of cleats)
            dropBox(b, c - 0.035, c + 0.035, D, D + 0.03, z0, z1, "xXYzZ");
    });
}
/**
 * One wall, x from ox - DROP_T (inside) to ox (outside: nothing stands proud of it, so it lies flat on the ground when it
 * has fallen), standing on the floor's rim; z from -(DROP_W - DROP_T) to DROP_W, so four of them, each a quarter turn on,
 * close the box with no overlap at the corners. Outside: a frame with corner posts and two ribs over recessed team-tinted
 * panels, three hinge knuckles, a hazard sill with chevrons, the team's lit band, a stencilled arrow and lettering, two
 * latches. `loose` (the hinged wall, not the closed crate): the inside face, a ramp once it is down (cleats, the team's
 * strip at the hinge, a hazard end), and the end that butts on the next wall.
 */
function dropWall(b, ox, part, loose) {
    const T = DROP_T, H = DROP_H, Y0 = DROP_DECK, Z0 = -(DROP_W - DROP_T), Z1 = DROP_W, hi = !LO;
    const xi = ox - T, xp = ox - DROP_R, YS = Y0 + 0.04, YB = Y0 + 0.115, YT = H - 0.055, PZ0 = Z0 + 0.06, PZ1 = Z1 - 0.095;
    const IN = [ox - 9, 0.4, 0];
    /** A row of cells on the outside, [z0, z1, kind]: p panel, g team glow, m stencil paint (all recessed); k knuckle, d latch (flush). */
    const row = (y0, y1, cells) => {
        for (const [z0, z1, k0] of cells) {
            const k = hi || k0 === "g" || k0 === "k" ? k0 : "p";
            if (k === "k" || k === "d") {
                b.set(k === "k" ? GUN : DARK, 0, part);
                dropBox(b, xp, ox, y0, y1, z0, z1, "XyzZ");
                continue;
            }
            if (k === "g")
                b.set([1, 1, 1], 2, part);
            else
                b.set(k === "m" ? DROP_MARK : P2, k === "m" ? 0 : 1, part);
            dropBox(b, xi, xp, y0, y1, z0, z1, "X");
        }
    };
    // the slab's edges
    b.set(STEEL, 0, part);
    dropBox(b, xi, ox, Y0, H, Z0, Z1, "Y");
    dropBox(b, xi, xp, Y0, YS, Z0, Z1, "yZ" + (loose ? "z" : ""));
    dropBox(b, xi, ox, YS, H, Z0, Z1, "Z" + (loose ? "z" : ""));
    // the frame, flush with the outside: top beam, corner posts, ribs
    dropBox(b, xp, ox, YT, H, Z0, Z1, "Xy");
    dropBox(b, xp, ox, YB, YT, Z0, PZ0, "XZ");
    dropBox(b, xp, ox, YB, YT, PZ1, Z1, "Xz");
    b.set(DARK, 0, part);
    for (const z of [-0.14, 0.14])
        dropBox(b, xp, ox, YB, YT, z - 0.02, z + 0.02, "XzZ");
    // hinge knuckles on the bottom edge
    row(Y0, YS, [[Z0, -0.385, "p"], [-0.385, -0.215, "k"], [-0.215, -0.085, "p"], [-0.085, 0.085, "k"], [0.085, 0.215, "p"], [0.215, 0.385, "k"], [0.385, Z1, "p"]]);
    // the hazard sill: chevrons pointing up to the middle
    const cut = hi ? [0.06, 0.115, 0.19, 0.245, 0.32, 0.375].map((z) => [z, z - 0.05]) : [];
    const bd = [...cut.map(([z0, z1]) => [-z0, -z1]).reverse(), ...cut];
    bd.unshift([Z0, Z0]);
    bd.push([Z1, Z1]);
    for (let i = 0; i + 1 < bd.length; i++) {
        b.set(i % 2 ? DARK : HAZARD, 0, part);
        b.poly([[ox, YS, bd[i][0]], [ox, YS, bd[i + 1][0]], [ox, YB, bd[i + 1][1]], [ox, YB, bd[i][1]]], IN);
    }
    b.set(HAZARD, 0, part);
    dropBox(b, xp, ox, YS, YB, Z0, Z1, "yY");
    // the three bays: stencils, the team's band, a latch under the top beam of the outer two
    const L0 = PZ0, L1 = -0.16, C0 = -0.12, C1 = 0.12, R0 = 0.16, R1 = PZ1, G0 = 0.6, G1 = 0.655, YL = YT - 0.05;
    row(YB, 0.36, [[L0, L1, "p"]]);
    row(0.36, 0.4, [[L0, -0.37, "p"], [-0.37, -0.27, "m"], [-0.27, L1, "p"]]);
    row(0.4, 0.44, [[L0, L1, "p"]]);
    row(0.44, 0.5, [[L0, -0.37, "p"], [-0.37, -0.2, "m"], [-0.2, L1, "p"]]);
    row(0.5, G0, [[L0, L1, "p"]]);
    row(YB, 0.24, [[C0, C1, "p"], [R0, R1, "p"]]);
    row(0.24, 0.32, [[R0, 0.2, "p"], [0.2, 0.36, "m"], [0.36, R1, "p"]]);
    row(0.32, G0, [[R0, R1, "p"]]);
    row(0.52, G0, [[C0, C1, "p"]]);
    row(G0, G1, [[L0, L1, "g"], [C0, C1, "g"], [R0, R1, "g"]]);
    row(G1, YL, [[L0, L1, "p"], [R0, R1, "p"]]);
    row(G1, YT, [[C0, C1, "p"]]);
    row(YL, YT, [[L0, -0.315, "p"], [-0.315, -0.245, "d"], [-0.245, L1, "p"], [R0, 0.245, "p"], [0.245, 0.315, "d"], [0.315, R1, "p"]]);
    if (hi) { // "this way up" in the middle bay
        const pq = (pts) => b.poly(pts.map(([y, z]) => [xp, y, z]), IN);
        b.set(P2, 1, part);
        for (const s of [1, -1]) {
            pq([[0.24, s * 0.03], [0.24, s * C1], [0.4, s * C1], [0.4, s * 0.03]]);
            pq([[0.4, s * 0.08], [0.4, s * C1], [0.52, s * C1], [0.52, 0]]);
        }
        b.set(DROP_MARK, 0, part);
        pq([[0.24, -0.03], [0.24, 0.03], [0.4, 0.03], [0.4, -0.03]]);
        pq([[0.4, -0.08], [0.4, 0.08], [0.52, 0]]);
    }
    else
        row(0.24, 0.52, [[C0, C1, "p"]]);
    if (!loose)
        return;
    // the inside
    const A0 = -0.4, A1 = 0.4, inRow = (y0, y1, col, mat, z0 = Z0, z1 = Z1) => { b.set(col, mat, part); dropBox(b, xi, xp, y0, y1, z0, z1, "x"); };
    let y = Y0;
    const band = (y0, y1, col, mat, raised) => {
        inRow(y, y0, DROP_PLATE, 0);
        inRow(y0, y1, DROP_PLATE, 0, Z0, A0);
        inRow(y0, y1, DROP_PLATE, 0, A1, Z1);
        if (raised) {
            b.set(col, mat, part);
            dropBox(b, xi - 0.008, xi, y0, y1, A0, A1, "xyYzZ");
        }
        else
            inRow(y0, y1, col, mat, A0, A1);
        y = y1;
    };
    band(0.1, 0.125, [1, 1, 1], 2, false);
    if (hi)
        for (const c of [0.24, 0.4, 0.56])
            band(c - 0.014, c + 0.014, DARK, 0, true); // ramp cleats
    band(0.69, 0.75, HAZARD, 0, false);
    inRow(y, H, DROP_PLATE, 0);
}
function flDrop() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    dropBase(b, false);
    for (let i = 0; i < 4; i++) { // the four walls closed: the wall on each side, part 0 (only the loose walls hinge)
        const m = b.mark();
        dropWall(b, 0, 0, false); // built where the loose wall is (the same wear on every face), then moved out to its side
        for (let v = m; v < b.d.length; v += exports.VERTEX_FLOATS)
            b.d[v] += DROP_W;
        b.rotY(m, (i * Math.PI) / 2);
    }
    // the lid (blown off when the walls drop): a rim with explosive bolts, a raised cover with the team's bars, a hatch, a beacon
    const W = DROP_W, Y1 = DROP_H + 0.035, Y2 = Y1 + 0.035, Y3 = Y2 + 0.035, A = 0.43, C = 0.37, up = [0, -9, 0];
    const q = (pts, y) => b.poly(pts.map(([x, z]) => [x, y, z]), up);
    b.set(STEEL, 0, 0);
    dropBox(b, -W, W, DROP_H, Y1, -W, W, "xXzZ");
    for (let k = 0; k < 4; k++) {
        const m = b.mark();
        b.set(STEEL, 0);
        q([[W, -W], [W, W], [A, A], [A, -A]], Y1);
        b.set(P2, 1);
        b.poly([[A, Y1, -A], [A, Y1, A], [C, Y2, C], [C, Y2, -C]], [0, Y1, 0]);
        if (!LO) {
            b.set(HAZARD, 0);
            dropBox(b, 0.44, 0.49, Y1, Y2, 0.44, 0.49, "xXYzZ"); // bolt
        }
        b.rotY(m, k * Math.PI / 2);
    }
    b.mirrored((s) => {
        b.set(P2, 1);
        q([[-C, s * 0.29], [C, s * 0.29], [C, s * C], [-C, s * C]], Y2);
        q([[-C, 0], [C, 0], [C, s * 0.23], [-C, s * 0.23]], Y2);
        for (const e of [1, -1])
            q([[e * 0.3, s * 0.23], [e * C, s * 0.23], [e * C, s * 0.29], [e * 0.3, s * 0.29]], Y2);
        b.set([1, 1, 1], 2);
        q([[-0.3, s * 0.23], [0.3, s * 0.23], [0.3, s * 0.29], [-0.3, s * 0.29]], Y2);
    });
    b.set(DARK, 0);
    dropBox(b, -0.15, 0.15, Y2, Y3, -0.15, 0.15, "xXYzZ");
    b.set([1, 0.3, 0.2], 5); // a blinking beacon on the hatch
    dropBox(b, -0.035, 0.035, Y3, Y3 + 0.035, -0.035, 0.035, "xXYzZ");
    return b.build([0, 0, 0], 0, 0);
}
function flDropWall() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    dropWall(b, 0, 23, true);
    return b.build([0, 0, 0], 0, 0);
}
function flDropBase() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    dropBase(b, true);
    return b.build([0, 0, 0], 0, 0);
}
function flCrate() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // an air-drop ammunition container: a tub on two skids with the team band let into it, a chamfered lid, a status lamp
    b.set(DARK, 0);
    b.mirrored((s) => b.box(0, 0.035, s * 0.2, 0.46, 0.035, 0.055)); // skids
    b.set(P2);
    b.box(0, 0.18, 0, 0.5, 0.11, 0.32); // tub, below the band
    b.box(0, 0.455, 0, 0.5, 0.075, 0.32); // and above it
    b.set([1, 1, 1], 2);
    b.box(0, 0.335, 0, 0.5, 0.045, 0.32); // team band
    b.set(P3);
    b.hull([[-0.52, 0.53], [0.52, 0.53], [0.52, 0.62], [0.45, 0.7], [-0.45, 0.7], [-0.52, 0.62]], 0.34, 0.27); // lid
    b.set([0.35, 1, 0.5], 4);
    b.box(0.32, 0.715, 0, 0.06, 0.025, 0.045); // status lamp
    G2(() => {
        // near detail: corner posts, carry rails on the ends, lid straps with latches, a stencil
        b.set(GUN, 0);
        for (const sx of [1, -1])
            for (const sz of [1, -1])
                b.box(sx * 0.495, 0.3, sz * 0.315, 0.035, 0.23, 0.035);
        for (const sx of [1, -1]) {
            b.set(HAZARD, 0);
            b.box(sx * 0.535, 0.45, 0, 0.035, 0.028, 0.28); // carry rail between the posts
            b.set(DARK, 0);
            b.box(sx * 0.14, 0.71, 0, 0.03, 0.025, 0.275); // lid strap
        }
        b.set(STEEL, 0);
        b.mirrored((s) => {
            for (const x of [-0.14, 0.14])
                b.box(x, 0.52, s * 0.34, 0.045, 0.06, 0.022); // latch
        });
        markings(b, qy(0.7, -0.4, -0.22, -0.18, 0.18, 1));
    });
    return b.build([0, 0, 0], 0, 0);
}
// [mech redesign: legs begin]
/**
 * Frontline (designer 30 Nov, the mech redesign): the mechs' mechanical foot (part 9: the sole at y 0 under the ankle, +x
 * forward, kept level by the shader). An industrial walker's foot: a thick treaded sole, a big ankle knuckle in a yoke,
 * hinged toe plates stepping down to a wedge prow, a heel spur; near detail: the hinge pins, rams from the yoke to the
 * toes and the heel, tread lugs. w: the sole's half width.
 */
function mechFoot(b, w) {
    const P = 9;
    b.set(DARK, 0, P);
    b.hull([[-1.0, 0], [1.8, 0], [2.02, 0.1], [1.98, 0.23], [-1.15, 0.25], [-1.15, 0.08]], w, w); // sole
    b.set(P1, 1, P);
    b.hull([[-0.8, 0.2], [0.76, 0.2], [0.76, 0.74], [0.4, 0.96], [-0.5, 0.96], [-0.8, 0.62]], w * 0.84, w * 0.62); // instep block
    b.set(P2, 1, P);
    b.hull([[0.72, 0.21], [1.3, 0.21], [1.3, 0.54], [0.72, 0.7]], w * 0.93, w * 0.86); // first toe plate
    b.mirrored((s) => {
        const z = s * w * 0.5;
        b.set(P1, 1, P);
        b.hull([[1.26, 0.22], [1.8, 0.22], [1.8, 0.38], [1.26, 0.52]], w * 0.42, w * 0.38, z); // toe block
        b.set(GUN, 0, P);
        prism(b, [[1.74, 0.03, z - w * 0.38], [1.74, 0.36, z - w * 0.34], [1.74, 0.36, z + w * 0.34], [1.74, 0.03, z + w * 0.38]], [[2.55, 0.03, z - w * 0.2], [2.55, 0.11, z - w * 0.18], [2.55, 0.11, z + w * 0.18], [2.55, 0.03, z + w * 0.2]]); // claw
    });
    b.set(GUN, 0, P);
    prism(b, [[-1.0, 0.04, -0.26], [-1.0, 0.5, -0.22], [-1.0, 0.5, 0.22], [-1.0, 0.04, 0.26]], [[-1.8, 0.02, -0.09], [-1.8, 0.14, -0.08], [-1.8, 0.14, 0.08], [-1.8, 0.02, 0.09]]); // heel spur
    b.set(P2, 1, P);
    b.hull([[-1.12, 0.2], [-0.76, 0.2], [-0.76, 0.6], [-1.0, 0.6]], w * 0.6, w * 0.5); // heel block
    // ankle knuckle: a drum on a dark axle between two yoke cheeks
    b.set(STEEL, 0, P);
    b.cyl(0.25, 0.92, -w * 0.5, 0.56, 0.56, w, 10, "z", true);
    b.set(DARK, 0, P);
    b.cyl(0.25, 0.92, -w * 0.92, 0.24, 0.24, w * 1.84, 6, "z", true);
    b.set(P2, 1, P);
    b.mirrored((s) => b.hull([[-0.55, 0.3], [1.05, 0.3], [0.66, 1.28], [-0.16, 1.28]], 0.07, 0.07, s * w * 0.62));
    G2(() => {
        b.set(STEEL, 0, P);
        b.cyl(0.74, 0.66, -w * 0.9, 0.1, 0.1, w * 1.8, 6, "z", true); // hinge pins of the toe plates
        b.cyl(1.28, 0.5, -w * 0.86, 0.085, 0.085, w * 1.72, 6, "z", true);
        b.cyl(1.76, 0.36, -w * 0.9, 0.075, 0.075, w * 1.8, 6, "z", true);
        b.mirrored((s) => {
            const z = s * w * 0.82;
            b.set(STEEL, 0, P);
            rod(b, [0.12, 1.14, z], [0.72, 0.86, z], 0.1, 5); // toe ram: barrel, rod, lug
            b.set(GLASS, 0, P);
            rod(b, [0.72, 0.86, z], [1.08, 0.68, z], 0.05, 4);
            b.set(DARK, 0, P);
            b.box(1.1, 0.64, z, 0.09, 0.09, 0.08);
            b.box(0.1, 1.15, z, 0.1, 0.1, 0.09);
            b.set(BLACK, 0, P);
            for (let i = 0; i < 4; i++)
                b.box(-0.75 + i * 0.75, 0.115, s * (w + 0.025), 0.2, 0.1, 0.035); // tread lugs
            b.set(GUN, 0, P);
            bolts(b, [-0.3, 0.42, s * (w * 0.62 + 0.07)], [0.8, 0.42, s * (w * 0.62 + 0.07)], 4, [0, 0, s], 0.045);
        });
        b.set(STEEL, 0, P);
        rod(b, [-0.24, 1.12, 0], [-0.64, 0.8, 0], 0.09, 5); // heel ram
        b.set(GLASS, 0, P);
        rod(b, [-0.64, 0.8, 0], [-0.92, 0.58, 0], 0.05, 4);
        b.set(HAZARD, 0, P);
        b.mirrored((s) => b.box(1.5, 0.455, s * w * 0.5, 0.07, 0.03, w * 0.3)); // hazard bar across the second toe plate
    });
}
/**
 * Frontline (designer 30 Nov): one leg of a bipedal mech. heavy: the Siege brawler's squat, thick leg (kind mleg); else
 * the gun platform's long, slim leg (kind mlegb). Same parts and bone lengths as the Strider leg (the shader's IK), drawn
 * at MECH_WALKER.legScale. In the thigh's and the shin's own frames +x runs down the bone and +y is the front of the leg.
 */
function mechLeg(heavy = true) {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const L1 = w1_walker_ts_1.WALKER.L1, L2 = w1_walker_ts_1.WALKER.L2;
    const tw = heavy ? 0.74 : 0.58, sw = heavy ? 0.68 : 0.52; // thigh / shin half widths
    // hip: a bearing drum across the leg with dark axle caps, yoke cheeks up into the body's hip guard
    b.set(STEEL, 0, 0);
    b.cyl(0, 0, -0.7, heavy ? 0.74 : 0.62, heavy ? 0.74 : 0.62, 1.4, 10, "z", true);
    b.set(DARK, 0, 0);
    b.cyl(0, 0, -0.78, 0.4, 0.4, 1.56, 8, "z", true);
    b.set(DKH, 1, 0);
    b.mirrored((s) => b.box(-0.05, 0.42, s * 0.63, 0.5, 0.3, 0.1));
    if (heavy) {
        // thigh: a deep plated block with a faceted front slab and a side skirt plate
        b.set(P1, 1, 7);
        b.loft([
            [-0.4, hsec(-0.55, 0.0, 0.6, 0.42, 0.56, 0.46, 0.16)],
            [0.8, hsec(-0.85, 0.05, 0.95, tw - 0.16, tw, tw - 0.14, 0.22)],
            [3.0, hsec(-0.8, 0.05, 0.9, tw - 0.18, tw - 0.04, tw - 0.16, 0.2)],
            [L1 - 0.7, hsec(-0.55, 0.0, 0.6, 0.44, 0.56, 0.46, 0.16)],
            [L1 - 0.15, hsec(-0.4, 0.0, 0.45, 0.34, 0.44, 0.34, 0.1)],
        ], [2]);
        b.set(P2, 1, 7);
        b.hull([[0.35, 0.9], [L1 - 1.25, 0.72], [L1 - 0.85, 1.0], [2.2, 1.34], [0.8, 1.3]], 0.62, 0.42);
    }
    else {
        // thigh: a slim box beam, an armour shell over its upper half
        b.set(P2, 1, 7);
        b.loft([
            [-0.3, hsec(-0.42, 0.0, 0.46, 0.3, 0.4, 0.32, 0.12)],
            [0.7, hsec(-0.55, 0.0, 0.58, tw - 0.14, tw - 0.04, tw - 0.14, 0.14)],
            [L1 - 0.8, hsec(-0.4, 0.0, 0.42, 0.3, 0.38, 0.3, 0.1)],
            [L1 - 0.15, hsec(-0.32, 0.0, 0.34, 0.26, 0.34, 0.26, 0.08)],
        ], [2]);
        b.set(P1, 1, 7);
        b.hull([[0.2, 0.5], [2.9, 0.38], [3.3, 0.62], [2.6, 0.9], [0.5, 1.0]], tw, tw - 0.16);
    }
    b.mirrored((s) => { // hip-to-knee rams down the thigh's back corners
        const z = s * (tw - 0.2), y = heavy ? -0.8 : -0.52;
        b.set(STEEL, 0, 7);
        rod(b, [0.7, y, z], [L1 - 2.0, y + 0.16, z], heavy ? 0.15 : 0.12, 5);
        b.set(GLASS, 0, 7);
        rod(b, [L1 - 2.0, y + 0.16, z], [L1 - 0.5, -0.3, z * 0.9], heavy ? 0.08 : 0.065, 4);
    });
    const kr = heavy ? 0.66 : 0.54, kw = heavy ? 0.68 : 0.5;
    b.set(STEEL, 0, 7);
    b.cyl(L1, 0, -kw, kr, kr, kw * 2, 10, "z", true);
    b.set(DARK, 0, 7);
    b.cyl(L1, 0, -kw - 0.12, 0.3, 0.3, kw * 2 + 0.24, 6, "z", true);
    // shin: clevis discs round the knee
    b.set(DARK, 0, 8);
    b.mirrored((s) => b.cyl(0, 0, s > 0 ? kw : -kw - 0.1, kr - 0.12, kr - 0.12, 0.1, 8, "z", true));
    if (heavy) {
        // a thick greave flaring into a cuff over the ankle, an angular knee cap
        b.set(P2, 1, 8);
        b.loft([
            [-0.1, hsec(-0.5, 0.0, 0.55, 0.4, 0.52, 0.42, 0.14)],
            [0.9, hsec(-0.85, 0.0, 0.7, sw - 0.14, sw, sw - 0.14, 0.2)],
            [2.3, hsec(-0.68, 0.0, 0.6, sw - 0.18, sw - 0.06, sw - 0.18, 0.18)],
            [L2 - 1.45, hsec(-0.66, 0.0, 0.62, sw - 0.12, sw + 0.02, sw - 0.12, 0.16)],
            [L2 - 1.2, hsec(-0.42, 0.0, 0.42, 0.34, 0.42, 0.34, 0.1)],
        ], [2]);
        b.set(P1, 1, 8);
        b.hull([[-1.0, 0.45], [1.3, 0.66], [1.75, 1.0], [0.3, 1.4], [-0.9, 1.22]], 0.7, 0.46); // knee guard
        b.hull([[1.75, 0.54], [L2 - 1.5, 0.56], [L2 - 1.65, 0.86], [1.95, 0.94]], 0.5, 0.38); // greave
    }
    else {
        // a slim beam down to a bare strut, a long blade guard reaching above the knee
        b.set(P2, 1, 8);
        b.loft([
            [-0.1, hsec(-0.4, 0.0, 0.44, 0.3, 0.38, 0.3, 0.1)],
            [0.8, hsec(-0.58, 0.0, 0.5, sw - 0.12, sw, sw - 0.12, 0.14)],
            [2.5, hsec(-0.4, 0.0, 0.4, 0.3, 0.38, 0.3, 0.1)],
            [2.75, hsec(-0.28, 0.0, 0.28, 0.2, 0.26, 0.2, 0.06)],
        ], [2]);
        b.set(P1, 1, 8);
        b.hull([[-1.5, 0.52], [2.3, 0.4], [2.75, 0.62], [0.3, 1.2], [-1.5, 0.8]], 0.56, 0.34); // the big shin guard, reaching above the knee
        b.set(P3, 1, 8);
        b.hull([[0.3, -0.5], [2.5, -0.36], [2.1, -0.86], [0.6, -1.08]], 0.4, 0.26); // calf plate
        b.set(STEEL, 0, 8);
        b.cyl(2.7, 0, 0, 0.2, 0.2, L2 - 1.2 - 2.7, 6, "x", false); // strut
    }
    b.set(STEEL, 0, 8);
    b.cyl(L2 - 1.25, 0, 0, heavy ? 0.34 : 0.27, heavy ? 0.3 : 0.25, 0.55, 8, "x", false);
    b.ball(L2 - 0.75, 0, 0, heavy ? 0.44 : 0.38, 0);
    mechFoot(b, heavy ? 0.94 : 0.82);
    G2(() => {
        // thigh: a ram along the back, plate seams, bolts, a warm vent strip, a hazard band above the knee
        const tb = heavy ? -0.95 : -0.66;
        b.set(STEEL, 0, 7);
        rod(b, [0.5, tb, 0], [L1 - 1.9, tb + 0.24, 0], heavy ? 0.17 : 0.13, 6);
        b.set(GLASS, 0, 7);
        rod(b, [L1 - 1.9, tb + 0.24, 0], [L1 - 0.6, -0.42, 0], heavy ? 0.09 : 0.075, 6);
        b.set(DARK, 0, 7);
        b.box(0.5, tb + 0.1, 0, 0.16, 0.14, 0.16);
        b.box(L1 - 0.6, -0.4, 0, 0.13, 0.1, 0.13);
        b.set(HAZARD, 0, 7);
        b.box(L1 - 1.0, 0.03, 0, 0.07, heavy ? 0.6 : 0.44, heavy ? 0.54 : 0.4);
        b.mirrored((s) => {
            b.set(PANEL, 1, 7);
            b.box(1.6, 0.05, s * (tw - 0.015), 0.025, heavy ? 0.6 : 0.36, 0.012);
            b.set(GUN, 0, 7);
            bolts(b, [0.5, 0.5, s * (tw + 0.005)], [2.6, 0.46, s * (tw - 0.03)], 5, [0, 0.2, s], 0.05);
            b.set(AMBER, 4, 7);
            b.box(2.2, -0.3, s * (tw - 0.07), 0.5, 0.045, 0.02);
            b.set(DARK, 0, 7);
            rod(b, [0.3, -0.42, s * (tw - 0.08)], [L1 - 0.6, -0.28, s * 0.42], 0.04, 3);
        });
        b.set(GUN, 0, 7);
        if (heavy) {
            bolts(b, [0.95, 1.31, 0.25], [2.1, 1.345, 0.25], 3, [0, 1, 0], 0.045);
            bolts(b, [0.95, 1.31, -0.25], [2.1, 1.345, -0.25], 3, [0, 1, 0], 0.045);
        }
        // shin: rams down to the ankle (the foot's own rams carry on from the yoke), bolts, a hazard cuff, a lit strip
        b.mirrored((s) => {
            const z = s * (heavy ? 0.5 : 0.36);
            b.set(STEEL, 0, 8);
            rod(b, [heavy ? 1.5 : 1.5, heavy ? -0.72 : -0.5, z], [L2 - 1.5, -0.45, z * 0.9], heavy ? 0.12 : 0.1, 5);
            b.set(GLASS, 0, 8);
            rod(b, [L2 - 1.5, -0.45, z * 0.9], [L2 - 0.75, -0.2, z * 0.7], 0.055, 4);
            b.set(GUN, 0, 8);
            bolts(b, [0.5, -0.3, s * (sw - 0.01)], [2.2, -0.26, s * (sw - 0.07)], 4, [0, -0.2, s], 0.045);
            b.set([1, 1, 1], 2, 8);
            b.box(heavy ? 2.25 : 1.0, heavy ? 0.74 : 0.7, s * (heavy ? 0.36 : 0.3), 0.45, 0.03, 0.02);
            b.set(GUN, 0, 8);
            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
                b.box(Math.cos(a) * (kr - 0.3), Math.sin(a) * (kr - 0.3), s * (kw + 0.1), 0.05, 0.05, 0.02);
            }
        });
        b.set(HAZARD, 0, 8);
        b.cyl(L2 - 1.1, 0, 0, heavy ? 0.36 : 0.3, heavy ? 0.35 : 0.29, 0.12, 8, "x", false);
    });
    return b.build([0, 0, 0], 0, 0, 0.9);
}
// [mech redesign: legs end]
function striderLeg() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const L1 = w1_walker_ts_1.WALKER.L1, L2 = w1_walker_ts_1.WALKER.L2;
    // hip yoke: a bearing drum against the housing, clevis cheeks round the thigh's pin
    b.set(STEEL, 0, 0);
    b.cyl(-0.35, -0.85, 0, 0.8, 0.8, 1.7, 10, "y", true);
    b.set(DARK, 0, 0);
    b.mirrored((s) => b.box(0.15, 0, s * 1.1, 0.75, 0.72, 0.12));
    // thigh: a big plated block, the knee joint at its end
    b.set(P1, 1, 7);
    b.loft([
        [-0.55, hsec(-0.75, 0.0, 0.8, 0.64, 0.9, 0.72, 0.22)],
        [0.6, hsec(-0.98, 0.0, 1.02, 0.72, 1.0, 0.8, 0.28)],
        [L1 - 0.9, hsec(-0.86, 0.0, 0.9, 0.67, 0.92, 0.74, 0.24)],
        [L1 - 0.15, hsec(-0.6, 0.0, 0.65, 0.55, 0.76, 0.6, 0.2)],
    ], [2]);
    b.set(P2, 1, 7);
    b.hull([[0.15, 0.92], [L1 - 1.1, 0.84], [L1 - 0.55, 1.12], [0.55, 1.34]], 0.72, 0.58); // dorsal plate
    b.set(STEEL, 0, 7);
    b.cyl(0, 0, -1.2, 0.58, 0.58, 2.4, 8, "z", true);
    b.cyl(L1, 0, -1.02, 0.85, 0.85, 2.04, 10, "z", true);
    b.set(DARK, 0, 7);
    b.cyl(L1, 0, -1.12, 0.45, 0.45, 2.24, 6, "z", true);
    // shin: a thick armoured strut tapering to the ankle
    b.set(P2, 1, 8);
    b.loft([
        [-0.3, hsec(-0.8, 0.0, 0.8, 0.64, 0.8, 0.64, 0.22)],
        [1.0, hsec(-0.92, 0.0, 0.95, 0.72, 0.86, 0.72, 0.26)],
        [L2 - 1.5, hsec(-0.7, 0.0, 0.72, 0.58, 0.68, 0.58, 0.2)],
        [L2 - 0.8, hsec(-0.52, 0.0, 0.54, 0.46, 0.53, 0.46, 0.16)],
    ], [2]);
    b.set(P1, 1, 8);
    b.hull([[-0.2, 0.78], [1.6, 0.95], [1.9, 1.25], [0.2, 1.35]], 0.76, 0.64); // knee guard
    b.set(STEEL, 0, 8);
    b.ball(L2 - 0.6, 0, 0, 0.58, 0);
    // sole (designer 30 Nov: a mechanical foot to the reference sheets, no claws): an assembly of hard parts, +x the toe,
    // underside at the foot point (y 0). A forefoot block on a thick sole, a hinged wedge toe plate ahead of it, a heel
    // block with a spur behind, an open arch between them bridged by the ankle chassis; the ankle trunnion sits exposed
    // between two clevis cheeks (the shin's ball lands in it)
    b.set(DARK, 0, 9);
    b.hull([[0.35, 0], [2.1, 0], [2.1, 0.3], [0.35, 0.3]], 1.44, 1.5); // forefoot sole
    b.hull([[-2.1, 0], [-0.55, 0], [-0.55, 0.24], [-2.1, 0.24]], 1.26, 1.3); // heel sole
    b.hull([[2.2, 0], [2.72, 0], [2.86, 0.16], [2.2, 0.16]], 1.42, 1.42); // toe sole
    b.box(-0.05, 0.38, 0, 0.9, 0.12, 0.9); // ankle chassis over the arch
    b.set(P1, 1, 9);
    b.hull([[0.62, 0.28], [1.95, 0.28], [1.95, 0.72], [1.55, 1.12], [0.62, 1.3]], 1.42, 1.15); // forefoot block
    b.hull([[-2.2, 0.2], [-0.6, 0.2], [-0.6, 0.72], [-1.1, 1.15], [-1.75, 1.15], [-2.2, 0.6]], 1.26, 1.12); // heel block
    b.set(P2, 1, 9);
    b.hull([[2.22, 0.12], [2.86, 0.12], [2.86, 0.3], [2.4, 0.72], [2.22, 0.66]], 1.38, 1.15); // hinged toe plate
    b.set(STEEL, 0, 9);
    b.cyl(2.08, 0.36, -1.46, 0.2, 0.2, 2.92, 8, "z", true); // toe hinge
    b.hull([[-2.45, 0], [-2.12, 0], [-2.12, 0.56], [-2.28, 0.56]], 0.55, 0.45); // heel spur
    b.cyl(0, 0.85, -0.74, 0.5, 0.5, 1.48, 10, "z", false); // ankle trunnion
    b.mirrored((s) => {
        b.set(P3, 1, 9);
        b.hull([[-0.75, 0.45], [0.72, 0.45], [0.52, 1.42], [-0.52, 1.42]], 0.12, 0.12, s * 0.86); // clevis cheek
        b.set(STEEL, 0, 9);
        b.cyl(0, 0.85, s * 0.9, 0.4, 0.32, s * 0.24, 8, "z", true); // trunnion cap
    });
    G2(() => {
        // thigh: a big ram along its underside, armour plate seams, bolt rows, a warm vent and a hazard band at the knee
        b.set(STEEL, 0, 7);
        rod(b, [0.4, -1.12, 0], [L1 - 1.3, -1.04, 0], 0.18, 6);
        b.set(GLASS, 0, 7);
        rod(b, [L1 - 2.0, -1.04, 0], [L1 - 0.8, -0.9, 0], 0.11, 6);
        b.set(DARK, 0, 7);
        b.box(0.4, -0.98, 0, 0.18, 0.14, 0.18);
        b.box(L1 - 0.75, -0.82, 0, 0.16, 0.12, 0.14);
        b.set(HAZARD, 0, 7);
        b.cyl(L1 - 0.85, 0, 0, 0.8, 0.8, 0.16, 8, "x", false);
        b.mirrored((s) => {
            const z = s * 1.0;
            b.set(PANEL, 1, 7);
            for (const x of [0.9, 1.9, 2.8])
                b.box(x, 0.05, z, 0.025, 0.7, 0.012);
            b.set(GUN, 0, 7);
            bolts(b, [0.3, 0.6, z], [L1 - 1.0, 0.55, z], 6, [0, 0, s], 0.06);
            b.set(AMBER, 4, 7);
            b.box(1.9, -0.35, s * 0.985, 0.7, 0.06, 0.02);
            b.set(DARK, 0, 7);
            grille(b, qz(z + s * 0.01, 0.45, 1.5, -0.6, -0.1, s), 3);
            b.set(DARK, 0, 7);
            rod(b, [0.2, -0.45, s * 0.93], [L1 - 0.5, -0.4, s * 0.84], 0.045, 3); // cable loom
        });
        // shin: a ram on its outer face, plate seams, a hazard band and the ankle cowl
        b.set(STEEL, 0, 8);
        rod(b, [0.6, 1.05, 0], [L2 - 1.9, 0.76, 0], 0.15, 6);
        b.set(GLASS, 0, 8);
        rod(b, [L2 - 2.6, 0.8, 0], [L2 - 1.6, 0.7, 0], 0.1, 6);
        b.set(HAZARD, 0, 8);
        b.cyl(L2 - 1.35, 0, 0, 0.68, 0.66, 0.14, 8, "x", false);
        b.mirrored((s) => {
            const z = s * 0.86;
            b.set(PANEL, 1, 8);
            for (const x of [1.3, 2.3])
                b.box(x, 0.0, z, 0.025, 0.7, 0.012);
            b.set(GUN, 0, 8);
            bolts(b, [0.2, -0.55, z], [L2 - 1.8, -0.4, s * 0.68], 5, [0, 0, s], 0.055);
            b.set(DARK, 0, 8);
            rod(b, [0.4, -0.6, s * 0.75], [L2 - 1.0, -0.35, s * 0.47], 0.04, 3);
        });
        b.set(P3, 1, 8);
        b.cyl(L2 - 1.0, 0, 0, 0.62, 0.7, 0.5, 8, "x", false); // ankle cowl
        // foot: an A-frame of short rams from the forefoot and heel blocks up to the cheeks, hinge and trunnion pins, a
        // layered glacis plate, tread lugs on the sole edges, X-brace panels, bolts and a caution stripe on the toe
        const ram = (x0, y0, x1, y1, z) => {
            const len = Math.hypot(x1 - x0, y1 - y0), from = b.mark();
            b.set(STEEL, 0, 9);
            b.cyl(x0, y0, z, 0.13, 0.13, len * 0.55, 6, "x", true);
            b.set(GLASS, 0, 9);
            b.cyl(x0 + len * 0.55, y0, z, 0.07, 0.07, len * 0.45, 6, "x", false);
            b.rotZ(from, Math.atan2(y1 - y0, x1 - x0), x0, y0);
            b.set(DARK, 0, 9);
            b.box(x0, y0 + 0.04, z, 0.13, 0.1, 0.13);
            b.box(x1, y1 - 0.02, z - Math.sign(z) * 0.02, 0.11, 0.11, 0.14);
        };
        const xBrace = (cx, cz, hx, hz, yf) => {
            b.set(PANEL, 1, 9);
            for (const sx of [-1, 1])
                for (const sz of [-1, 1]) {
                    const l = Math.hypot(hx, hz), px = (-sz * hz / l) * 0.05, pz = (sx * hx / l) * 0.05;
                    const P = (f, k) => { const x = cx + sx * hx * f + k * px; return [x, yf(x) + 0.012, cz + sz * hz * f + k * pz]; };
                    b.quad(P(0.2, -1), P(0.2, 1), P(1, 1), P(1, -1), [cx, yf(cx) - 1, cz]);
                }
            b.set(GUN, 0, 9);
            b.box(cx, yf(cx) + 0.01, cz, 0.07, 0.04, 0.07);
        };
        const instep = (x) => 1.3 - (x - 0.62) * (0.18 / 0.93);
        xBrace(1.085, 0, 0.33, 0.7, instep);
        xBrace(-1.425, 0, 0.24, 0.72, () => 1.15);
        b.set(P2, 1, 9);
        b.hull([[1.5, 1.08], [1.98, 0.6], [2.06, 0.66], [1.6, 1.19]], 1.0, 1.0); // glacis plate over the forefoot block's nose
        b.set(GUN, 0, 9);
        b.cyl(-2.2, 0.64, -0.62, 0.15, 0.15, 1.24, 8, "z", true); // heel spur hinge
        b.set(HAZARD, 0, 9);
        b.box(2.86, 0.22, 0, 0.02, 0.05, 1.0);
        b.mirrored((s) => {
            ram(1.25, 1.13, 0.4, 1.5, s * 1.08);
            ram(-1.25, 1.1, -0.4, 1.5, s * 1.08);
            b.set(GUN, 0, 9);
            b.cyl(0, 0.85, s * 1.1, 0.15, 0.15, s * 0.1, 6, "z", true); // trunnion pin
            b.cyl(2.08, 0.36, s * 1.4, 0.1, 0.1, s * 0.16, 6, "z", true); // toe hinge pin
            bolts(b, [-0.64, 0.56, s * 0.98], [-0.48, 0.56, s * 0.98], 1, [0, 0, s], 0.05);
            bolts(b, [0.46, 0.56, s * 0.98], [0.62, 0.56, s * 0.98], 1, [0, 0, s], 0.05);
            bolts(b, [0.7, instep(0.7), s * 0.98], [1.5, instep(1.5), s * 0.98], 3, [0.19, 1, 0], 0.05);
            bolts(b, [-1.7, 1.15, s * 0.95], [-1.15, 1.15, s * 0.95], 2, [0, 1, 0], 0.05);
            b.set(RUBBER, 0, 9);
            for (const x of [0.58, 1.02, 1.46, 1.9])
                b.box(x, 0.15, s * 1.545, 0.15, 0.15, 0.085); // forefoot tread lugs
            for (const x of [-1.75, -1.3, -0.85])
                b.box(x, 0.13, s * 1.35, 0.15, 0.13, 0.085); // heel tread lugs
        });
    });
    // designer 20 Nov: the leg is drawn WALKER.legScale times larger (twice as tall); pre-shrink its cross-sections (the
    // yoke, thigh and shin across their length, the sole all over) so the drawn leg is long but only ~1.2x as thick
    const k = w1_walker_ts_1.WALKER.legScale ?? 1, t = Math.min(1, 1.2 / k), ts = Math.min(1, 1.3 / k), VF = exports.VERTEX_FLOATS;
    if (k !== 1)
        for (let v = 0; v < b.d.length; v += VF) {
            const part = b.d[v + 9], sx = part > 8.5 ? ts : 1, sy = part > 8.5 ? ts : t, sz = part > 8.5 ? ts : t;
            b.d[v] *= sx;
            b.d[v + 1] *= sy;
            b.d[v + 2] *= sz;
            let nx = b.d[v + 3] / sx, ny = b.d[v + 4] / sy, nz = b.d[v + 5] / sz;
            const l = Math.hypot(nx, ny, nz) || 1;
            b.d[v + 3] = nx / l;
            b.d[v + 4] = ny / l;
            b.d[v + 5] = nz / l;
        }
    return b.build([0, 0, 0], 0, 0);
}
/** A rider (torso, arms, legs, helmet with a lit visor) sitting at x on a bike. */
function rider(b, x, armsForward = true, suit = CANVAS, y = 0) {
    // P3: a chamfered torso leaning into the ride, a dark helmet with a wide lit visor
    b.set(suit, 0);
    b.loft([[x - 0.3, [[0.95 + y, 0.2], [1.5 + y, 0.24], [1.66 + y, 0.16]]], [x + 0.2, [[0.95 + y, 0.2], [1.42 + y, 0.24], [1.56 + y, 0.16]]]]);
    if (armsForward)
        b.mirrored((s) => b.box(x + 0.45, 1.35 + y, s * 0.25, 0.4, 0.07, 0.07));
    else
        b.mirrored((s) => b.box(x + 0.1, 1.3 + y, s * 0.3, 0.22, 0.07, 0.07));
    b.set(DARK, 0);
    b.mirrored((s) => b.box(x - 0.1, 0.85 + y, s * 0.33, 0.35, 0.12, 0.08)); // legs
    b.set(GUN, 0);
    b.ball(x, 1.86 + y, 0, 0.2, 0, 1.05);
    b.set([1, 1, 1], 2);
    b.box(x + 0.16, 1.86 + y, 0, 0.06, 0.05, 0.14); // visor glow
}
function bike(wreck = false) {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // P3: a lofted, chamfered body tapering to a pointed nose (rear 1.75 m, nose 2.05 m: the old length)
    b.set(P1);
    const sec = (yb, ym, yt, wb, wm, wt, c) => [[yb, wb], [ym, wm], [yt - c, wt], [yt, wt - c]];
    b.loft([
        [-1.75, sec(0.38, 0.6, 0.84, 0.24, 0.34, 0.26, 0.08)],
        [0.7, sec(0.25, 0.56, 0.95, 0.34, 0.5, 0.36, 0.12)],
        [1.55, sec(0.3, 0.5, 0.74, 0.22, 0.34, 0.22, 0.08)],
        [2.05, sec(0.42, 0.48, 0.55, 0.05, 0.08, 0.06, 0.02)],
    ], [2]);
    b.set(PANEL);
    b.quad([0.72, 0.955, -0.3], [0.78, 0.955, -0.3], [0.78, 0.955, 0.3], [0.72, 0.955, 0.3], [0.75, 0, 0]); // panel seam across the tank
    // cowl, windscreen and bars
    b.set(P3);
    b.hull([[0.55, 0.9], [1.35, 0.88], [0.95, 1.3], [0.62, 1.26]], 0.38, 0.24);
    b.set(GLASS, 0);
    b.hull([[0.66, 1.26], [0.95, 1.3], [0.74, 1.56], [0.6, 1.52]], 0.21, 0.16);
    b.set(GUN, 0);
    b.box(0.42, 1.3, 0, 0.04, 0.04, 0.52);
    // side vanes, panniers, exhausts, hover plates
    b.set(DARK, 0);
    b.mirrored((s) => b.hull([[-1.55, 0.3], [0.3, 0.3], [0.55, 0.42], [-1.45, 0.52]], 0.05, 0.05, s * 0.5));
    b.set(OLIVE, 0);
    b.mirrored((s) => b.box(-1.15, 0.66, s * 0.5, 0.3, 0.15, 0.09));
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-2.0, 0.62, s * 0.16, 0.12, 0.13, 0.4, 6, "x", false);
        b.set([1, 1, 1], 3);
        b.disc(-2.0, 0.62, s * 0.16, 0.1, 6, "x", -1);
    });
    for (const x of [1.0, -1.0]) {
        b.set(STEEL, 0);
        b.cyl(x, 0.17, 0, 0.3, 0.32, 0.12, 6, "y", false);
        b.set([1, 1, 1], 3);
        b.disc(x, 0.17, 0, 0.27, 6, "y", -1);
    }
    b.mirrored((s) => glowStripe(b, -1.3, 0.6, 0.64, s * 0.47, 0.06));
    b.set([1, 1, 1], 2);
    b.disc(1.83, 0.6, 0, 0.07, 4, "x", 1); // running light on the nose
    // forward guns (muzzles stay at x 2.3)
    b.set(GUN, 0);
    b.mirrored((s) => b.cyl(1.0, 0.45, s * 0.42, 0.06, 0.06, 1.3, 5, "x"));
    if (!wreck)
        rider(b, -0.1);
    return b.build([0, 0, 0], 0.55, 0.15);
}
/** P3: a ducted fan: an open duct with a lip ring on top, a lit fan face inside and a hub (axis y). */
function duct(b, x, y, z, r, h, n) {
    b.set(P2);
    b.cyl(x, y, z, r, r * 0.96, h, n, "y", false);
    b.set(STEEL, 0);
    const ri = r * 0.8;
    for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        b.quad([x + Math.cos(a0) * ri, y + h, z + Math.sin(a0) * ri], [x + Math.cos(a1) * ri, y + h, z + Math.sin(a1) * ri], [x + Math.cos(a1) * r * 0.96, y + h, z + Math.sin(a1) * r * 0.96], [x + Math.cos(a0) * r * 0.96, y + h, z + Math.sin(a0) * r * 0.96], [x, y, z]);
    }
    b.set([1, 1, 1], 3);
    b.disc(x, y + h * 0.5, z, ri, n, "y", 1);
    b.disc(x, y + 0.02, z, r * 0.9, n, "y", -1);
    b.set(DARK, 0);
    b.cyl(x, y + h * 0.5, z, r * 0.18, r * 0.12, h * 0.6, 5, "y", false);
}
function aircraft() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // P3 Wasp: a lofted, chamfered fuselage tapering to a pointed nose and into the tail boom, a glass bubble canopy (on
    // the data's driver zone), airfoil stub wings, ducted fans with lit faces, rocket pods with nose cones, skids
    b.set(P1);
    b.loft([
        [-3.2, hsec(0.5, 0.7, 0.95, 0.3, 0.42, 0.3, 0.1)],
        [-1.5, hsec(0.15, 0.6, 1.3, 0.72, 0.88, 0.6, 0.2)],
        [1.8, hsec(0.05, 0.55, 1.15, 0.72, 0.88, 0.55, 0.2)],
        [3.0, hsec(0.15, 0.45, 0.8, 0.45, 0.55, 0.3, 0.12)],
        [3.7, hsec(0.4, 0.48, 0.58, 0.08, 0.12, 0.06, 0.03)],
    ], [2]);
    b.set(GLASS, 0);
    b.loft([[1.45, [[1.05, 0.48], [1.38, 0.36], [1.52, 0.14]]], [2.25, [[1.0, 0.46], [1.32, 0.34], [1.42, 0.12]]], [2.95, [[0.78, 0.3], [0.86, 0.22], [0.9, 0.08]]]]);
    b.set(PANEL);
    for (const x of [-0.6, 0.9])
        b.quad([x, 1.315, -0.55], [x + 0.08, 1.31, -0.55], [x + 0.08, 1.31, 0.55], [x, 1.315, 0.55], [x, 0, 0]);
    b.set(P2);
    b.loft([[-6.4, [[0.6, 0.12], [0.75, 0.16], [0.86, 0.1]]], [-3.0, [[0.42, 0.26], [0.7, 0.32], [0.92, 0.22]]]]); // tail boom
    b.hull([[-6.4, 0.85], [-5.5, 0.85], [-6.0, 2.3], [-6.5, 2.3]], 0.08, 0.05); // fin
    b.hull([[-6.3, 0.68], [-5.6, 0.68], [-5.7, 0.76], [-6.3, 0.76]], 1.2, 1.2); // tailplane
    b.set(P3);
    b.hull([[-1.1, 0.68], [0.3, 0.66], [0.75, 0.72], [0.3, 0.8], [-1.0, 0.78]], 3.25, 3.25); // stub wings (airfoil section)
    b.mirrored((s) => {
        duct(b, -0.2, 0.2, s * 3.6, 0.85, 1.0, 8);
        // F3: the fan's blur disc (drawn translucent at speed) and, on the far mesh, two simple blades that turn
        const rr = s > 0 ? 0 : 1;
        b.set(STEEL, 0, 14 + rr);
        b.disc(-0.2, 0.97, s * 3.6, 0.66, 12, "y", 1);
        b.disc(-0.2, 0.965, s * 3.6, 0.66, 12, "y", -1);
        if (LO) {
            b.set(GUN, 0, 10 + rr);
            b.box(-0.2, 0.96, s * 3.6, 0.64, 0.02, 0.09);
            b.box(-0.2, 0.96, s * 3.6, 0.09, 0.02, 0.64);
        }
        b.set(GUN, 0, 0);
        b.set(GUN, 0);
        b.cyl(0.2, 0.45, s * 2.3, 0.22, 0.22, 1.3, 8, "x", false, Math.PI / 8); // rocket pods
        b.disc(0.2, 0.45, s * 2.3, 0.22, 8, "x", -1, Math.PI / 8);
        b.set(DARK, 0);
        b.cyl(1.5, 0.45, s * 2.3, 0.22, 0.2, 0.06, 8, "x", true, Math.PI / 8); // front plate
        b.set(GBLK, 0);
        b.disc(1.562, 0.45, s * 2.3, 0.05, 6, "x", 1);
        for (let k = 0; k < 6; k++)
            b.disc(1.562, 0.45 + Math.cos(k * Math.PI / 3) * 0.12, s * 2.3 + Math.sin(k * Math.PI / 3) * 0.12, 0.045, 6, "x", 1); // tube mouths
        b.set(HAZARD, 0);
        b.cyl(1.2, 0.45, s * 2.3, 0.225, 0.225, 0.05, 8, "x", false, Math.PI / 8);
        b.set(DARK, 0);
        b.box(0.4, -0.25, s * 0.55, 1.4, 0.04, 0.05);
        b.box(0.4, -0.08, s * 0.55, 0.04, 0.15, 0.04); // skid
        b.set([1, 1, 1], 2);
        b.disc(-0.2, 0.75, s * 3.26, 0.08, 4, "z", s); // wingtip light
    });
    b.mirrored((s) => glowStripe(b, -2.4, 1.6, 0.85, s * 0.8, 0.08));
    b.set([1, 1, 1], 2);
    b.quad([-2.6, 1.0, -0.12], [-1.6, 1.25, -0.12], [-1.6, 1.25, 0.12], [-2.6, 1.0, 0.12], [-2, 0, 0]); // team spine plate
    b.set([1, 1, 1], 3);
    b.disc(-3.21, 0.72, 0, 0.18, 6, "x", -1);
    b.part = 1;
    b.set(GUN, 0, 1);
    b.ball(3.0, 0.05, 0, 0.32, 0);
    gunMinigun(b, 4.5, 0.0, 0, 1.5, 1.25, 3); // designer 20 Nov: a three-barrel rotary cannon
    b.part = 0;
    G2(() => g2Wasp(b));
    const m = b.build([3.0, 0.05, 0], 0, 0.35);
    m.rotors = [[-0.2, 0.97, 3.6, 1], [-0.2, 0.97, -3.6, -1]]; // F3
    return m;
}
function infantry() {
    // limbs are separate parts so the vertex shader can swing them (walk cycle): legs pivot at the hip (y 0.9),
    // arms at the shoulder (x 0.08, y 1.38); the rifle is carried by the right arm.
    // P3: thighs in the suit colour over dark shins and boots, a chamfered torso, a team-tinted chest plate, pack and
    // shoulder pads (the team colour reads on foot), a belt, the helmet with a lit visor
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.mirrored((s) => {
        const leg = s > 0 ? 4 : 3;
        b.set(CANVAS, 0, leg);
        b.box(0.0, 0.7, s * 0.14, 0.11, 0.21, 0.1); // thigh
        b.set(DARK, 0, leg);
        b.box(0.02, 0.255, s * 0.14, 0.1, 0.225, 0.09);
        b.box(0.08, 0.05, s * 0.14, 0.15, 0.05, 0.1); // shin (top at the knee, y 0.48), boot
        b.ball(0.01, 0.49, s * 0.14, 0.085, 0); // knee joint
    });
    b.part = 0;
    b.set(CANVAS, 0);
    b.loft([[-0.17, [[0.88, 0.25], [1.32, 0.29], [1.48, 0.22]]], [0.17, [[0.88, 0.24], [1.3, 0.28], [1.44, 0.21]]]], [1]); // torso
    b.set(DARK, 0);
    b.box(0.0, 0.92, 0, 0.18, 0.05, 0.26); // belt
    b.set(P2);
    b.box(0.17, 1.22, 0, 0.04, 0.15, 0.18); // chest plate (team)
    b.box(-0.27, 1.25, 0, 0.12, 0.22, 0.2); // pack
    b.mirrored((s) => {
        const arm = s > 0 ? 6 : 5;
        b.set(P3, 1, arm);
        b.box(0.06, 1.42, s * 0.3, 0.1, 0.06, 0.1); // shoulder pad (team)
        b.set(CANVAS, 0, arm);
        b.box(0.12, 1.24, s * 0.3, 0.07, 0.16, 0.07); // upper arm
        b.box(0.28, 1.13, s * 0.27, 0.16, 0.06, 0.06); // forearm, forward to the rifle
        if (s > 0) {
            b.set(GUN, 0, 6);
            b.box(0.45, 1.16, 0.14, 0.45, 0.04, 0.04);
        } // rifle
    });
    b.part = 0;
    b.set(P1);
    b.ball(0.0, 1.68, 0, 0.16, 0, 0.9); // helmet
    b.set([1, 1, 1], 2);
    b.box(0.13, 1.66, 0, 0.04, 0.035, 0.11); // visor
    G2(() => g2Infantry(b));
    return b.build([0, 0, 0], 0, 0);
}
/**
 * P3: the economy vehicles' shared hover body: a lofted hull with darker chamfers and a sloped nose, the raised cab
 * glazed where the data's driver zone is (C8, QA4 bug 10: unchanged), an amber beacon, nacelles with glow plates,
 * skirt plates, team stripes, lamps and hazard chevrons. `rear`: the hull's rear x (the Forward Base Vehicle is longer).
 */
function econBase(b, rear = -3.4) {
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([[rear, hsec(0.4, 0.9, 1.4, 1.6, 1.78, 1.6, 0.15)], [2.4, hsec(0.25, 0.9, 1.45, 1.65, 1.82, 1.6, 0.15)], [3.05, hsec(0.4, 0.7, 0.95, 1.4, 1.6, 1.35, 0.06)]], [2]);
    b.set(P2);
    b.hull([[-0.25, 1.4], [0.85, 1.4], [0.9, 2.0], [0.75, 2.75], [-0.25, 2.75]], 1.3, 1.2);
    b.set(GLASS, 0);
    b.hull([[0.55, 2.02], [0.92, 2.02], [0.8, 2.6], [0.4, 2.6]], 1.24, 1.14);
    b.set([1, 1, 1], 2);
    b.quad([0.905, 2.05, -1.0], [0.905, 2.05, 1.0], [0.905, 2.15, 1.0], [0.905, 2.15, -1.0], [0, 2.1, 0]);
    b.set(HAZARD, 0);
    b.cyl(0.1, 2.75, 0.7, 0.12, 0.1, 0.2, 6, "y", false);
    b.disc(0.1, 2.95, 0.7, 0.1, 6, "y", 1); // beacon
    b.mirrored((s) => {
        nacelle(b, rear + 0.2, 2.6, s * 1.6, 0.12, 0.6, 0.4, [rear + 1.6, 1.4]);
        skirtPlates(b, rear + 0.6, 2.2, s * 2.02, 0.3, 0.82, 3);
        glowStripe(b, rear + 0.6, 1.6, 1.05, s * 1.75);
        b.set([1, 1, 1], 2);
        b.disc(2.96, 0.84, s * 1.15, 0.1, 4, "x", 1);
        b.set(HAZARD, 0);
        b.quad([3.0, 0.5, s * 0.3], [3.0, 0.5, s * 0.75], [2.96, 0.7, s * 0.75], [2.96, 0.7, s * 0.3], [2, 0.6, s * 0.5]);
    });
}
/** Mechanical arm (part 1: turns to the work): a turntable, a hazard-striped boom, a forearm and a claw (or a tool). */
function econArm(b, tool) {
    b.part = 1;
    b.set(GUN, 0, 1);
    b.cyl(1.9, 1.85, 0, 0.35, 0.3, 0.4, 6, "y", false);
    b.disc(1.9, 2.25, 0, 0.3, 6, "y", 1);
    b.set(HAZARD, 0, 1);
    b.hull([[1.9, 2.1], [2.3, 2.1], [3.9, 3.1], [3.6, 3.4]], 0.18, 0.15);
    b.set(GUN, 0, 1);
    b.hull([[3.6, 3.1], [3.95, 3.2], [4.6, 1.2], [4.3, 1.1]], 0.15, 0.12);
    if (tool === "claw") {
        b.box(4.5, 1.05, 0, 0.3, 0.12, 0.45);
        b.set(DARK, 0, 1);
        b.mirrored((s) => b.box(4.7, 0.85, s * 0.35, 0.08, 0.2, 0.05));
    }
    else {
        b.set(DARK, 0, 1);
        b.cyl(4.3, 1.05, 0, 0.16, 0.08, 0.5, 5, "x", false);
        b.set([1, 1, 1], 3, 1);
        b.disc(4.8, 1.05, 0, 0.08, 5, "x", 1);
    }
    b.part = 0;
}
/** Ramming plow (Hauler, Forward Base Vehicle): a dark wedge blade across the nose with hazard bands, on two arms. */
function plow(b, w) {
    b.set(DARK, 0);
    b.hull([[3.0, 0.12], [3.55, 0.12], [3.75, 0.85], [3.45, 1.1], [3.1, 0.95]], w, w * 0.95);
    b.set(HAZARD, 0);
    for (const z of [-0.7, 0.7])
        b.quad([3.72, 0.4, z * w - 0.25], [3.72, 0.4, z * w + 0.25], [3.76, 0.8, z * w + 0.25], [3.76, 0.8, z * w - 0.25], [3.0, 0.5, z * w]);
    b.set(GUN, 0);
    b.mirrored((s) => b.box(2.9, 0.6, s * w * 0.6, 0.35, 0.1, 0.1));
}
function economy() {
    // Harvester: an open hopper of ore behind the cab and the mechanical arm
    const b = new MeshBuilder();
    econBase(b);
    b.set(P3);
    b.loft([[-3.35, [[1.4, 1.5], [2.3, 1.68], [2.5, 1.74]]], [-0.45, [[1.4, 1.5], [2.3, 1.68], [2.5, 1.74]]]], [1]); // open hopper
    b.set(HAZARD, 0);
    b.mirrored((s) => b.quad([-3.2, 2.32, s * 1.69], [-0.6, 2.32, s * 1.69], [-0.6, 2.46, s * 1.73], [-3.2, 2.46, s * 1.73], [-1.9, 2.3, 0])); // rim bands
    b.set([0.36, 0.28, 0.45], 0);
    b.box(-1.9, 2.45, 0, 1.4, 0.08, 1.5); // ore load
    b.set([0.46, 0.34, 0.6], 0);
    b.ball(-2.0, 2.6, 0.2, 0.5, 0, 0.7);
    econArm(b, "claw");
    G2(() => g2Harvester(b));
    return b.build([1.9, 1.85, 0], 0.8, 0.12);
}
function hauler() {
    // Hauler: a ribbed cargo container and strapped crates on the bed, and a ramming plow
    const b = new MeshBuilder();
    econBase(b);
    b.set(P3);
    b.loft([[-3.3, [[1.4, 1.4], [2.55, 1.4], [2.7, 1.25]]], [-0.45, [[1.4, 1.4], [2.55, 1.4], [2.7, 1.25]]]], [1]); // container
    b.set(PANEL);
    b.mirrored((s) => { for (const x of [-2.6, -1.85, -1.1])
        b.quad([x, 1.5, s * 1.405], [x + 0.08, 1.5, s * 1.405], [x + 0.08, 2.5, s * 1.405], [x, 2.5, s * 1.405], [x, 2, 0]); }); // ribs
    b.set(OLIVE, 0);
    b.box(-2.2, 2.92, 0.5, 0.6, 0.22, 0.4);
    b.box(-1.2, 2.88, -0.4, 0.45, 0.18, 0.45);
    b.set(DARK, 0);
    b.quad([-2.0, 3.145, -1.25], [-1.9, 3.145, -1.25], [-1.9, 3.145, 1.25], [-2.0, 3.145, 1.25], [-2, 0, 0]); // strap
    plow(b, 1.6);
    G2(() => g2Hauler(b));
    return b.build([1.9, 1.85, 0], 0.8, 0.12);
}
function constructorVehicle() {
    // Constructor: girders and crates on a flat deck, a stabiliser leg each side, and the arm with a welding head
    const b = new MeshBuilder();
    econBase(b);
    b.set(P3);
    b.loft([[-3.3, [[1.4, 1.5], [1.6, 1.5], [1.7, 1.4]]], [-0.45, [[1.4, 1.5], [1.6, 1.5], [1.7, 1.4]]]], [1]); // deck
    b.set(GUN, 0);
    b.box(-1.9, 1.85, 0.55, 1.35, 0.13, 0.13);
    b.box(-1.9, 1.85, 0.2, 1.35, 0.13, 0.13); // girders
    b.set(OLIVE, 0);
    b.box(-2.4, 2.0, -0.85, 0.5, 0.3, 0.4);
    b.box(-1.35, 1.92, -0.85, 0.4, 0.22, 0.38);
    b.set(HAZARD, 0);
    b.mirrored((s) => b.box(-2.9, 0.9, s * 1.95, 0.12, 0.6, 0.12)); // stabilisers
    econArm(b, "torch");
    G2(() => g2Constructor(b));
    return b.build([1.9, 1.85, 0], 0.8, 0.12);
}
function forwardBase() {
    // Forward Base Vehicle: a longer hull carrying the packed base module (fold seams, a folded dish, a mast), a plow
    const b = new MeshBuilder();
    econBase(b, -4.6);
    b.set(P2);
    b.loft([[-4.5, hsec(1.4, 2.6, 3.3, 1.5, 1.55, 1.4, 0.25)], [-0.45, hsec(1.4, 2.6, 3.3, 1.5, 1.55, 1.4, 0.25)]], [2]); // base module
    b.set(PANEL);
    b.mirrored((s) => { for (const x of [-3.2, -1.8])
        b.quad([x, 1.5, s * 1.535], [x + 0.08, 1.5, s * 1.535], [x + 0.08, 2.9, s * 1.48], [x, 2.9, s * 1.48], [x, 2.2, 0]); }); // fold seams
    b.set([1, 1, 1], 2);
    b.mirrored((s) => b.box(-2.5, 2.75, s * 1.47, 1.6, 0.08, 0.04)); // team band on the module
    b.set(P1);
    b.cyl(-3.4, 3.3, 0, 1.0, 0.25, 0.3, 8, "y", false); // folded dish
    b.set(DARK, 0);
    b.cyl(-1.2, 3.3, 0.8, 0.06, 0.04, 0.9, 4, "y", false);
    b.set([1, 1, 1], 2);
    b.box(-1.2, 4.22, 0.8, 0.07, 0.07, 0.07); // mast and beacon
    b.set(HAZARD, 0);
    b.quad([-4.51, 1.6, -0.9], [-4.51, 1.6, 0.9], [-4.51, 1.8, 0.9], [-4.51, 1.8, -0.9], [0, 2, 0]);
    plow(b, 1.7);
    G2(() => g2Fbv(b));
    return b.build([1.9, 1.85, 0], 0.8, 0.12);
}
/** P3: the gun tower's turret head (also the control node's): a chamfered head with a seam, a dark mantlet, a glass
 * sensor block, twin barrels with muzzle brakes (tips at x 4.8, y 9.3, z ±0.5, as before) and a team plate. */
function towerHead(b, cannon = false) {
    b.part = 1;
    b.set(P2, 1, 1);
    b.hull([[-1.8, 8.3], [1.4, 8.3], [2.0, 9.2], [1.4, 10.3], [-1.6, 10.3], [-2.0, 9.2]], 1.6, 1.3);
    b.set(PANEL, 1, 1);
    b.quad([-0.2, 10.31, -1.25], [-0.1, 10.31, -1.25], [-0.1, 10.31, 1.25], [-0.2, 10.31, 1.25], [0, 0, 0]);
    b.set(DARK, 0, 1);
    b.box(1.85, 9.3, 0, 0.2, 0.42, 0.85); // mantlet
    b.set(GLASS, 0, 1);
    b.box(0.9, 10.42, -0.85, 0.3, 0.14, 0.22); // sensor block
    if (cannon) { // designer 21 Nov: the Gun Tower: a heavy cannon in the middle, a machine gun either side
        b.set(GUN, 0, 2);
        b.cyl(1.8, 9.3, 0, 0.24, 0.2, 3.5, 12, "x", false); // cannon barrel
        b.set(DARK, 0, 2);
        b.cyl(2.3, 9.3, 0, 0.3, 0.3, 0.5, 12, "x", false); // recoil sleeve
        b.box(5.45, 9.3, 0, 0.18, 0.32, 0.32); // muzzle brake
        b.set([0.08, 0.08, 0.08], 0, 2);
        b.mirrored((sd) => b.box(5.45, 9.3, sd * 0.325, 0.1, 0.14, 0.01)); // its ports
        for (const sd of [-1, 1]) {
            b.set(DARK, 0, 2);
            b.box(1.9, 9.0, sd * 1.85, 0.28, 0.16, 0.16); // MG receiver
            b.cyl(2.1, 9.0, sd * 1.85, 0.11, 0.11, 1.1, 8, "x", false); // perforated jacket
            b.set([0.06, 0.06, 0.06], 0, 2);
            for (let i = 0; i < 5; i++)
                b.box(2.25 + i * 0.2, 9.0 + 0.105, sd * 1.85, 0.04, 0.012, 0.05);
            b.set(GUN, 0, 2);
            b.cyl(3.2, 9.0, sd * 1.85, 0.055, 0.055, 0.45, 6, "x", false); // barrel
            b.set(DARK, 0, 2);
            b.cyl(3.6, 9.0, sd * 1.85, 0.08, 0.07, 0.12, 6, "x"); // flash hider
            b.set(OLIVE, 0, 1);
            b.box(1.6, 8.75, sd * 1.85, 0.2, 0.14, 0.12); // ammo box
            b.set(P2, 1, 1);
            b.box(1.2, 8.95, sd * 1.7, 0.45, 0.22, 0.2); // sponson bracket off the head
        }
    }
    else {
        b.set(GUN, 0, 2);
        b.mirrored((s) => { b.cyl(1.8, 9.3, s * 0.5, 0.15, 0.13, 3.0, 6, "x", false); b.set(DARK, 0, 2); b.cyl(4.35, 9.3, s * 0.5, 0.22, 0.22, 0.45, 6, "x"); b.set(GUN, 0, 2); });
    }
    b.set([1, 1, 1], 2, 1);
    b.quad([-1.95, 9.3, -0.9], [-1.95, 9.3, 0.9], [-1.95, 9.9, 0.9], [-1.95, 9.9, -0.9], [0, 9.6, 0]);
    G2(() => g2TowerHead(b, cannon));
    b.part = 0;
}
// C4: structures the S8 construction makes buildable, each with its own silhouette
/** C6: factory hall (Barracks, Foundry, Armoury, Tech Lab, Refinery): a long saw-tooth roof hall with a chimney. */
// ---------------------------------------------------------------- G1: buildings in the concept's language
// Walls are team-tinted concrete (material 1 x WALL: pale sage for the player, rust for the enemy, as the concept's
// two bases), roofs and plinths neutral concrete, steel for frames, pipes and stacks; chamfered edges darker
// (loft EDGE_DARK), faces turned down darker (grit), team glow bands, hazard posts, dark doors.
const WALL = [1.38, 1.27, 1.24], WALL2 = [1.18, 1.1, 1.08];
const CON = [0.6, 0.59, 0.55], CON2 = [0.49, 0.49, 0.46];
const GASG = [0.45, 1.0, 0.62];
/** Chamfered concrete plinth (x half hx, z half hz), its top at y h, sunk 1 m. */
function plinth(b, hx, hz, h = 0.5) {
    b.set(CON2, 0);
    b.loft([[-hx, [[-1, hz], [h - 0.3, hz], [h, hz - 0.3]]], [-hx + 0.3, [[-1, hz], [h, hz], [h, hz - 0.3]]], [hx - 0.3, [[-1, hz], [h, hz], [h, hz - 0.3]]], [hx, [[-1, hz], [h - 0.3, hz], [h, hz - 0.3]]]], [1]);
}
/** Round plinth. */
function plinthR(b, r, n, h = 0.5, rot = 0) {
    b.set(CON2, 0);
    b.cyl(0, -1, 0, r, r, h + 0.7, n, "y", false, rot);
    b.cyl(0, h - 0.3, 0, r, r - 0.35, 0.3, n, "y", false, rot);
    b.disc(0, h, 0, r - 0.35, n, "y", 1, rot);
}
/** Chamfered hall along x (x0..x1), half width hw, from y0 to y1 (chamfer c): walls team-tinted. */
function hall(b, x0, x1, hw, y0, y1, c, col = WALL, cz = 0) {
    b.set(col);
    const sec = hsec(y0, (y0 + y1) / 2, y1, hw, hw, hw - c * 0.3, c);
    b.loft([[x0, sec], [x1, sec]], [2], cz);
}
/** Flat team-glow (or other material) quad on a horizontal or vertical face: [x, y, z] corners a-d, facing away from `in`. */
function plate(b, col, mat, a, c, d, e, inside) { b.set(col, mat); b.quad(a, c, d, e, inside); }
/** A door on the +x face at x: dark opening z0..z1, y0..y1, hazard posts either side, a glow lintel. */
function doorX(b, x, z0, z1, y0, y1, ribs = 0, s = 1) {
    const i = [x - s, (y0 + y1) / 2, (z0 + z1) / 2];
    plate(b, [0.09, 0.1, 0.1], 0, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], i);
    b.set(GUN, 0);
    for (let k = 1; k <= ribs; k++) {
        const y = y0 + ((y1 - y0) * k) / (ribs + 1);
        b.quad([x + s * 0.01, y - 0.06, z0], [x + s * 0.01, y - 0.06, z1], [x + s * 0.01, y + 0.06, z1], [x + s * 0.01, y + 0.06, z0], i);
    }
    b.set(HAZARD, 0);
    b.box(x, (y0 + y1) / 2, z0 - 0.18, 0.12, (y1 - y0) / 2, 0.16);
    b.box(x, (y0 + y1) / 2, z1 + 0.18, 0.12, (y1 - y0) / 2, 0.16);
    b.set(DARK, 0);
    for (const z of [z0 - 0.18, z1 + 0.18])
        for (const f of [0.3, 0.7])
            b.box(x, y0 + (y1 - y0) * f, z, 0.13, 0.12, 0.17);
    b.set([1, 1, 1], 2);
    b.box(x + s * 0.05, y1 + 0.35, (z0 + z1) / 2, 0.05, 0.12, (z1 - z0) / 2 + 0.3);
}
/** Vertical pipe / stack with a dark cap. */
function stack(b, x, y, z, r, h) {
    b.set(STEEL, 0);
    b.cyl(x, y, z, r, r * 0.88, h, 8, "y", false);
    b.set(CON, 0);
    b.cyl(x, y + h, z, r * 1.15, r * 1.15, 0.3, 8, "y", false);
    b.set(DARK, 0);
    b.disc(x, y + h + 0.3, z, r * 1.15, 8, "y", 1);
}
/** Horizontal pipe between two points on a level (x or z run) with collars. */
function pipe(b, x, y, z, len, axis, r = 0.22) {
    b.set(STEEL, 0);
    b.cyl(x, y, z, r, r, len, 6, axis, false);
    b.set(GUN, 0);
    for (const f of [0.1, 0.9])
        axis === "x" ? b.cyl(x + len * f, y, z, r * 1.35, r * 1.35, 0.14, 6, "x", false) : b.cyl(x, y, z + len * f, r * 1.35, r * 1.35, 0.14, 6, "z", false);
}
/** Ladder up a face (x fixed). */
function ladder(b, x, z, y0, y1) { b.set(GUN, 0); b.box(x, (y0 + y1) / 2, z - 0.25, 0.04, (y1 - y0) / 2, 0.04); b.box(x, (y0 + y1) / 2, z + 0.25, 0.04, (y1 - y0) / 2, 0.04); for (let y = y0 + 0.4; y < y1; y += 0.6)
    b.box(x, y, z, 0.03, 0.03, 0.25); }
/** Low crates: olive / canvas, with a dark band. */
function crates(b, x, z, n) { for (let i = 0; i < n; i++) {
    const c = i % 3 === 0 ? OLIVE : i % 3 === 1 ? CANVAS : CON2;
    b.set(c, 0);
    const dx = x + (i % 2) * 1.1, dz = z + Math.floor(i / 2) * 1.1, s = 0.45 + (i % 2) * 0.08;
    b.box(dx, s, dz, s, s, s);
    b.set(DARK, 0);
    b.box(dx, s, dz, s + 0.01, 0.06, s + 0.01);
} }
/** Generic structure (types without their own shape). */
function structure() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 6.5, 5.5);
    hall(b, -5, 5, 4.5, 0.5, 5.5, 0.5);
    hall(b, -3, 3, 3, 5.5, 6.6, 0.3, CON);
    doorX(b, 5.0, -1.6, 1.6, 0.5, 3.6, 3);
    b.mirrored((s) => { b.set([1, 1, 1], 2); b.box(0, 4.6, s * 4.52, 4.2, 0.16, 0.04); });
    stack(b, -3.5, 5.5, 2.5, 0.4, 3);
    G2(() => g2Structure(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Gun Tower (also the chokepoint gun positions): a tapered octagonal concrete column on a plinth, the P3 head. */
function tower() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinthR(b, 4.2, 8, 0.8, Math.PI / 8);
    b.set(WALL);
    b.cyl(0, 0.8, 0, 2.6, 2.0, 7.5, 8, "y", false, Math.PI / 8);
    b.set(CON);
    b.cyl(0, 7.6, 0, 2.06, 1.7, 0.7, 8, "y", false, Math.PI / 8);
    b.disc(0, 8.3, 0, 1.7, 8, "y", 1, Math.PI / 8);
    b.set(DARK, 0);
    b.cyl(0, 4.0, 0, 2.38, 2.32, 0.3, 8, "y", false, Math.PI / 8);
    b.set([1, 1, 1], 2);
    b.cyl(0, 6.6, 0, 2.12, 2.08, 0.3, 8, "y", false, Math.PI / 8);
    b.set(DARK, 0);
    b.quad([2.42, 0.85, -0.5], [2.42, 0.85, 0.5], [2.3, 2.5, 0.5], [2.3, 2.5, -0.5], [0, 1.6, 0]);
    b.set(HAZARD, 0);
    b.mirrored((s) => b.quad([2.44, 0.85, s * 0.5], [2.44, 0.85, s * 0.68], [2.32, 2.5, s * 0.68], [2.32, 2.5, s * 0.5], [0, 1.6, 0]));
    b.set(GUN, 0);
    b.mirrored((s) => b.box(-2.4 + 0.06, 4.2, s * 0.3, 0.04, 3.3, 0.04));
    b.set(CANVAS, 0);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 1.2 - 0.6 + Math.PI;
        b.ball(Math.cos(a) * 3.6, 1.0, Math.sin(a) * 3.6, 0.55, 0, 0.5);
    } // sandbags behind
    towerHead(b, true);
    G2(() => g2Tower(b));
    return b.build([0, 8.3, 0], 0, 0, 0.4);
}
/** Relay Tower: an equipment hut and a three-legged lattice mast tapering to 21 m, rings, two dishes and a beacon. */
function mast() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 3.4, 3.4);
    hall(b, -3.0, -0.6, 1.1, 0.5, 2.7, 0.25, WALL, 2.0);
    b.set(OLIVE, 0);
    b.box(2.2, 1.1, 1.8, 0.7, 0.6, 0.5);
    const legs = [[-1.3, -1.3], [1.3, -1.3], [0, 1.5]];
    b.set(STEEL, 0);
    for (const [x, z] of legs) {
        const top = [x * 0.12, 21, z * 0.12];
        const n = 4;
        const pts = [];
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            pts.push([x + Math.cos(a) * 0.14, 0.5, z + Math.sin(a) * 0.14]);
        }
        for (let i = 0; i < n; i++)
            b.tri(pts[i], pts[(i + 1) % n], top, [x, 5, z]);
    }
    b.set(GUN, 0);
    for (let k = 0; k < 5; k++) {
        const y = 3.5 + k * 3.6, f = 1 - (y - 0.5) / 20.5 * 0.88;
        b.cyl(0, y, 0, 1.5 * f, 1.5 * f, 0.14, 3, "y", false, Math.PI / 2);
    }
    b.set(CON);
    b.cyl(0.4, 16.5, 0, 0.3, 1.8, 0.5, 10, "x");
    b.set(STEEL, 0);
    b.cyl(0.2, 16.5, 0, 0.12, 0.12, 0.5, 4, "x", false);
    b.set(CON);
    b.cyl(-0.2, 12.0, 0.2, 0.25, 1.4, 0.5, 8, "z");
    b.set([1, 1, 1], 2);
    b.box(0, 21.3, 0, 0.28, 0.28, 0.28);
    b.box(0, 8.0, 0, 0.9, 0.08, 0.9);
    G2(() => g2Mast(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Silo (ore storage): a ribbed bin on a plinth with a domed roof, a catwalk, a ladder and a loading chute. */
function silo() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinthR(b, 4.4, 10, 0.6, Math.PI / 10);
    b.set(WALL);
    b.cyl(0, 0.6, 0, 3.2, 3.2, 8.6, 12, "y", false);
    b.set(DARK, 0);
    for (let k = 0; k < 3; k++)
        b.cyl(0, 2.4 + k * 2.4, 0, 3.27, 3.27, 0.16, 12, "y", false);
    b.set(CON);
    b.ball(0, 9.2, 0, 3.2, 1, 0.45);
    b.set(GUN, 0);
    b.cyl(0, 9.1, 0, 3.6, 3.6, 0.12, 12, "y", true); // catwalk
    ladder(b, -3.25, 0, 0.6, 9.1);
    b.set(STEEL, 0);
    b.box(3.6, 4.6, 0, 0.5, 4.0, 0.6); // chute
    b.set(DARK, 0);
    b.box(3.6, 0.9, 0, 0.8, 0.4, 0.9);
    b.set(HAZARD, 0);
    b.box(3.62, 1.45, 0, 0.82, 0.12, 0.92);
    b.set([1, 1, 1], 2);
    b.cyl(0, 10.7, 0, 0.25, 0.25, 0.3, 6);
    b.mirrored((s) => glowStripe(b, -2.0, 2.0, 7.4, s * 3.25, 0.16));
    G2(() => g2Silo(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Gas Extractor: a wellhead over the geyser throat under a steel derrick, a pump house and an outlet pipe; gas-green lamps. */
function extractor() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 4.2, 4.2, 0.4);
    b.set(STEEL, 0);
    b.cyl(0, 0.4, 0, 1.3, 1.1, 2.2, 8, "y", false);
    b.set(HAZARD, 0);
    b.cyl(0, 2.6, 0, 1.15, 1.15, 0.25, 8, "y", false);
    b.set(DARK, 0);
    b.disc(0, 2.85, 0, 1.15, 8, "y", 1);
    b.set(GASG, 4);
    b.cyl(0, 2.85, 0, 0.7, 0.4, 0.4, 8, "y", false);
    b.set(STEEL, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.cyl(x * 1.7, 0.4, z * 1.7, 0.16, 0.1, 10.2, 4, "y", false);
    b.set(GUN, 0);
    for (let k = 0; k < 4; k++) {
        const y = 3.2 + k * 2.2, w = 1.7;
        b.box(0, y, -w, w, 0.07, 0.07);
        b.box(0, y, w, w, 0.07, 0.07);
        b.box(-w, y, 0, 0.07, 0.07, w);
        b.box(w, y, 0, 0.07, 0.07, w);
    }
    b.set(CON, 0);
    b.box(0, 10.6, 0, 1.9, 0.15, 1.9);
    hall(b, -4.0, -1.9, 1.1, 0.4, 2.6, 0.25, WALL, 2.6);
    b.set([1, 1, 1], 2);
    b.box(-2.95, 2.2, 3.72, 0.9, 0.12, 0.04);
    pipe(b, -1.9, 1.0, 2.6, 4.0, "x", 0.3);
    b.set(GASG, 4);
    b.box(0, 10.85, 0, 0.3, 0.3, 0.3);
    b.box(4.2, 1.0, 2.6, 0.12, 0.35, 0.35);
    G2(() => g2Extractor(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Gas Tank: a pressure sphere on four legs with a team band, a catwalk ring, hazard markings and a feed pipe. */
function gastank() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 4.0, 4.0, 0.4);
    b.set(STEEL, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.cyl(x * 2.2, 0.4, z * 2.2, 0.25, 0.25, 4.2, 6, "y", false);
    b.set(WALL);
    b.ball(0, 5.6, 0, 3.4, 1, 0.92);
    b.set([1, 1, 1], 2);
    b.cyl(0, 5.45, 0, 3.42, 3.42, 0.3, 12, "y", false);
    b.set(GUN, 0);
    b.cyl(0, 4.3, 0, 3.4, 3.4, 0.1, 12, "y", true);
    b.set(HAZARD, 0);
    b.mirrored((s) => b.box(s * 3.0, 3.6, 0, 0.06, 0.4, 1.0));
    b.set(DARK, 0);
    b.cyl(0, 8.6, 0, 0.35, 0.3, 0.8, 6, "y", false);
    pipe(b, -4.0, 0.9, 1.2, 3.0, "x");
    b.set(GASG, 4);
    b.box(0, 9.5, 0, 0.18, 0.18, 0.18);
    G2(() => g2Gastank(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Missile Battery: a hexagonal armoured base with sandbags and a turning box launcher with six lit tubes. */
function battery() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinthR(b, 3.8, 6, 0.6, Math.PI / 6);
    b.set(WALL);
    b.cyl(0, 0.6, 0, 2.4, 2.1, 2.6, 6, "y", false, Math.PI / 6);
    b.set(CON);
    b.disc(0, 3.2, 0, 2.1, 6, "y", 1, Math.PI / 6);
    b.set(HAZARD, 0);
    b.mirrored((s) => b.box(0, 1.4, s * 2.25, 0.5, 0.4, 0.06));
    b.set([1, 1, 1], 2);
    b.cyl(0, 2.7, 0, 2.17, 2.14, 0.2, 6, "y", false, Math.PI / 6);
    crates(b, -3.4, 1.6, 3);
    b.part = 1;
    b.set(GUN, 0, 1);
    b.box(0, 3.6, 0, 0.5, 0.4, 0.5);
    b.set(WALL2, 1, 1);
    b.hull([[-1.6, 3.9], [1.6, 4.4], [1.6, 6.0], [-1.6, 5.5]], 1.4, 1.4);
    b.set(PANEL, 1, 1);
    b.quad([-0.2, 5.66, -1.41], [0.0, 5.69, -1.41], [0.0, 4.2, -1.41], [-0.2, 4.15, -1.41], [0, 5, 0]);
    b.set(DARK, 0, 1);
    for (let r = 0; r < 2; r++)
        for (let c = -1; c <= 1; c++)
            b.cyl(1.62, 4.75 + r * 0.75, c * 0.82, 0.28, 0.28, 0.08, 6, "x");
    b.set([1, 1, 1], 3, 1);
    for (let r = 0; r < 2; r++)
        for (let c = -1; c <= 1; c++)
            b.cyl(1.6, 4.75 + r * 0.75, c * 0.82, 0.2, 0.2, 0.06, 6, "x");
    b.part = 0;
    G2(() => g2Battery(b));
    return b.build([0, 3.6, 0], 0, 0);
}
/** Reactor (the concept's): a steel ring base, a fluted drum with a glowing band, a dome, eight fins and two stacks. */
function reactor() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(STEEL, 0);
    b.cyl(0, -0.8, 0, 6.0, 5.4, 1.8, 10, "y", false);
    b.disc(0, 1.0, 0, 5.4, 10, "y", 1);
    b.set(WALL);
    b.cyl(0, 1.0, 0, 4.3, 3.9, 5.4, 10, "y", false);
    b.set([1, 1, 1], 3);
    b.cyl(0, 3.4, 0, 4.25, 4.2, 0.6, 10, "y", false);
    b.set(STEEL, 0);
    b.cyl(0, 6.4, 0, 4.1, 4.0, 0.35, 10, "y", false);
    b.set(CON);
    b.ball(0, 6.7, 0, 3.8, 1, 0.6);
    b.set(STEEL, 0);
    for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
        b.poly([[c * 4.0, 1.0, s * 4.0], [c * 5.1, 1.0, s * 5.1], [c * 4.4, 5.6, s * 4.4], [c * 4.0, 5.6, s * 4.0]]);
        b.poly([[c * 4.0, 1.0, s * 4.0], [c * 4.0, 5.6, s * 4.0], [c * 4.4, 5.6, s * 4.4], [c * 5.1, 1.0, s * 5.1]]);
    }
    b.mirrored((s) => { stack(b, -1.5, 1.0, s * 5.2, 0.8, 9.0); });
    b.set(DARK, 0);
    b.quad([4.25, 1.0, -0.9], [4.25, 1.0, 0.9], [4.0, 3.0, 0.9], [4.0, 3.0, -0.9], [0, 2, 0]);
    G2(() => g2Reactor(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Command Core (the concept's): a stepped octagonal keep on a steel ring, five sloped buttresses with service pipes,
 * a glowing ring band, a glazed upper keep with dark ring bands, a dish, an antenna with a beacon, gate doors. */
function core() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(STEEL, 0);
    b.cyl(0, -0.8, 0, 8.6, 8.2, 1.6, 8, "y", false, Math.PI / 8);
    b.disc(0, 0.8, 0, 8.2, 8, "y", 1, Math.PI / 8);
    b.set(WALL);
    b.cyl(0, 0.8, 0, 6.6, 5.7, 4.6, 8, "y", false, Math.PI / 8);
    b.set([1, 1, 1], 2);
    b.cyl(0, 5.4, 0, 5.72, 5.66, 0.32, 8, "y", false, Math.PI / 8);
    b.set(CON);
    b.cyl(0, 5.72, 0, 5.66, 4.6, 0.6, 8, "y", false, Math.PI / 8);
    b.disc(0, 6.32, 0, 4.6, 8, "y", 1, Math.PI / 8);
    b.set(WALL2);
    b.cyl(0, 6.3, 0, 3.6, 3.0, 4.8, 8, "y", false, Math.PI / 8);
    b.set(DARK, 0);
    for (const y of [7.4, 8.9])
        b.cyl(0, y, 0, 3.47 - (y - 6.3) * 0.12, 3.44 - (y - 6.3) * 0.12, 0.22, 8, "y", false, Math.PI / 8);
    b.set(GLASS, 0);
    b.cyl(0, 9.6, 0, 3.12, 3.06, 0.7, 8, "y", false, Math.PI / 8);
    b.set(STEEL, 0);
    b.cyl(0, 11.1, 0, 3.0, 3.3, 0.5, 8, "y", false, Math.PI / 8);
    b.set(CON);
    b.disc(0, 11.6, 0, 3.3, 8, "y", 1, Math.PI / 8);
    b.set(CON);
    b.cyl(1.3, 11.6, -0.9, 0.3, 1.9, 0.5, 10, "y");
    b.set(STEEL, 0);
    b.cyl(1.3, 11.6, -0.9, 0.12, 0.12, 0.6, 4, "y", false); // dish
    b.set(GUN, 0);
    b.cyl(-1.0, 11.6, 1.0, 0.18, 0.08, 5.5, 5, "y", false);
    b.set([1, 1, 1], 3);
    b.ball(-1.0, 17.2, 1.0, 0.35, 0);
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a), R0 = 6.1, R1 = 8.0;
        const t = [-s, 0, c];
        const P = (r, y, w) => [c * r + t[0] * w, y, s * r + t[2] * w];
        b.set(WALL2);
        b.poly([P(R1, 0.8, -1.1), P(R1, 0.8, 1.1), P(R0, 4.6, 0.8), P(R0, 4.6, -0.8)], [0, 2, 0]);
        b.set(CON2);
        b.poly([P(R1, 0.8, 1.1), P(R0 - 0.3, 0.8, 1.1), P(R0 - 0.3, 4.6, 0.8), P(R0, 4.6, 0.8)], [c * 7, 2, s * 7]);
        b.poly([P(R1, 0.8, -1.1), P(R0, 4.6, -0.8), P(R0 - 0.3, 4.6, -0.8), P(R0 - 0.3, 0.8, -1.1)], [c * 7, 2, s * 7]);
        b.set(STEEL, 0);
        b.cyl(c * 6.0 + t[0] * 1.6, 0.8, s * 6.0 + t[2] * 1.6, 0.28, 0.28, 4.4, 5, "y", false);
    }
    b.mirrored((sg) => {
        const x = sg * 6.3;
        b.set(DARK, 0);
        b.quad([x + sg * 0.02, 0.8, -1.4], [x + sg * 0.02, 0.8, 1.4], [x - sg * 0.18, 3.3, 1.4], [x - sg * 0.18, 3.3, -1.4], [0, 2, 0]);
        b.set(HAZARD, 0);
        for (const z of [-1, 1])
            b.quad([x + sg * 0.03, 0.8, z * 1.4], [x + sg * 0.03, 0.8, z * 1.75], [x - sg * 0.17, 3.3, z * 1.75], [x - sg * 0.17, 3.3, z * 1.4], [0, 2, 0]);
    });
    G2(() => g2Core(b));
    coreSilo(b);
    return b.build([0, 0, 0], 0, 0);
}
/**
 * Designer 21 Nov: the Frontline drop pod's rocket silo on the back of the Command Core (local -x; the sim's fkit.siloAt
 * puts the launch point there: 1.9 x the Core's radius behind it at the drawn 1.2 scale): a concrete pad, a tall ribbed
 * silo tube with an open hatch and the next rocket's nose showing, a service gantry with walkways, and warning lights.
 */
const SILO_X = -11.1;
function coreSilo(b) {
    const X = SILO_X;
    b.set(CON2);
    b.box(X, 0.25, 0, 3.6, 0.5, 3.6); // pad
    b.set(HAZARD, 0);
    b.mirrored((sg) => b.box(X, 0.76, sg * 3.45, 3.5, 0.02, 0.15));
    b.set(CON);
    b.cyl(X, 0.75, 0, 2.7, 2.5, 16.3, 16, "y", false); // silo tube
    b.set(STEEL, 0);
    for (const y of [3, 6.5, 10, 13.5, 16.6])
        b.cyl(X, y, 0, 2.62, 2.58, 0.45, 16, "y", false); // ribs
    b.set(DARK, 0);
    b.disc(X, 17.06, 0, 2.45, 16, "y", 1); // the open mouth
    b.set(STEEL, 0);
    b.quad([X + 2.5, 17.05, -2.1], [X + 2.5, 17.05, 2.1], [X + 4.7, 19.2, 2.1], [X + 4.7, 19.2, -2.1], [X, 16.8, 0]); // hatch, swung open
    // the next rocket's nose in the tube
    b.set([0.86, 0.87, 0.84], 0);
    b.cyl(X, 16.0, 0, 1.5, 1.5, 1.4, 16, "y", false);
    b.cyl(X, 17.4, 0, 1.5, 0.15, 2.4, 16, "y", true);
    b.set([0.8, 0.25, 0.15], 0);
    b.cyl(X, 17.35, 0, 1.52, 1.52, 0.3, 16, "y", false); // red band
    // gantry: two posts, cross bracing, walkways, a crane arm over the mouth
    b.set(GUN, 0);
    for (const z of [-3.2, -1.6])
        b.cyl(X - 3.0, 0.75, z, 0.22, 0.22, 20, 6, "y", false);
    for (let y = 2.2; y < 20; y += 3.1) {
        b.box(X - 3.0, y, -2.4, 0.18, 0.12, 0.95); // rungs
        b.set(STEEL, 0);
        b.box(X - 1.7, y + 0.9, -2.4, 1.2, 0.06, 0.7); // walkway toward the tube
        b.set(GUN, 0);
    }
    b.box(X - 1.4, 20.4, -2.4, 1.8, 0.18, 0.18); // crane arm
    b.box(X - 0.2, 19.8, -2.4, 0.08, 0.6, 0.08);
    b.set([1, 0.3, 0.15], 5);
    b.ball(X - 3.0, 21.0, -2.4, 0.3, 0); // warning beacon
    b.ball(X + 2.4, 1.2, 2.4, 0.22, 0);
    b.set([1, 1, 1], 2);
    b.cyl(X, 9.0, 0, 2.66, 2.66, 0.18, 16, "y", false); // a lit band
}
/**
 * The launch rocket (Frontline drop pod): a slim white body with a black-and-red band, a capsule nose, four fins and an
 * engine bell; drawn rising out of the silo (main.ts flDropFrame).
 */
function flRocket() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT * 0.6;
    const N = 12, R = 1.4, A = R * Math.cos(R12), WHITE = [0.88, 0.89, 0.86], REDP = [0.8, 0.25, 0.15], BLK = [0.16, 0.17, 0.16];
    const ring = (col, mat, y, h, r = R + 0.03) => { b.set(col, mat); b.cyl(0, y, 0, r, r, h, N, "y", false, R12); };
    // engine: the bell with its throat and burn, the boat-tail it hangs from
    b.set(STEEL, 0);
    b.cyl(0, 0, 0, 1.05, 0.5, 1.3, 10, "y", false);
    b.set(BLACK, 0);
    b.disc(0, 0.3, 0, 0.9, 10, "y", -1);
    b.set([1, 0.6, 0.3], 3);
    b.disc(0, 0.26, 0, 0.55, 10, "y", -1);
    b.set(BLK, 0);
    b.disc(0, 1.1, 0, 1.08, N, "y", -1, R12);
    b.cyl(0, 1.1, 0, 1.08, R, 0.6, N, "y", false, R12);
    // first stage
    b.set(WHITE, 0);
    b.cyl(0, 1.7, 0, R, R, 5.7, N, "y", false, R12);
    b.disc(0, 7.4, 0, R, N, "y", 1, R12);
    ring(BLK, 0, 1.7, 0.5);
    ring(REDP, 0, 6.95, 0.3);
    // interstage: a recessed dark drum
    b.set(BLK, 0);
    b.cyl(0, 7.4, 0, 1.16, 1.16, 0.8, N, "y", false, R12);
    // second stage
    b.set(WHITE, 0);
    b.disc(0, 8.2, 0, R, N, "y", -1, R12);
    b.cyl(0, 8.2, 0, R, R, 2.2, N, "y", false, R12);
    ring([1, 1, 1], 2, 9.7, 0.2);
    // the capsule (it comes down as the pod): adapter, heat shield, team-tinted body, cone, parachute canister
    b.set(GUN, 0);
    b.cyl(0, 10.4, 0, R, 1.56, 0.3, N, "y", false, R12);
    b.set(SCORCH, 0);
    b.cyl(0, 10.7, 0, 1.56, 1.52, 0.2, N, "y", false, R12);
    b.set(ABLATE, 0);
    b.cyl(0, 10.9, 0, 1.52, 1.44, 0.08, N, "y", false, R12);
    b.set(P2, 1);
    b.cyl(0, 10.98, 0, 1.44, 1.17, 1.52, N, "y", false, R12);
    b.set(P1, 1);
    b.cyl(0, 12.5, 0, 1.17, 0.52, 0.9, N, "y", false, R12);
    b.set([1, 1, 1], 2);
    b.cyl(0, 12.12, 0, 1.26, 1.225, 0.18, N, "y", false, R12); // team band
    b.set(GUN, 0);
    b.cyl(0, 13.4, 0, 0.52, 0.48, 0.2, 8, "y", false, Math.PI / 8);
    b.disc(0, 13.6, 0, 0.48, 8, "y", 1, Math.PI / 8);
    // launch escape tower: four legs, the motor with its canted nozzles, a red tip
    for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
        b.set(GUN, 0);
        rod(b, [c * 0.4, 13.58, s * 0.4], [c * 0.16, 14.4, s * 0.16], 0.04, 3);
    }
    b.set(WHITE, 0);
    b.disc(0, 14.3, 0, 0.21, 8, "y", -1);
    b.cyl(0, 14.3, 0, 0.21, 0.21, 0.85, 8, "y", false);
    b.set(REDP, 0);
    b.cyl(0, 15.15, 0, 0.21, 0.03, 0.45, 8, "y", true);
    // fins on the axes: thick swept blades, the tips clear of the silo wall
    for (let k = 0; k < 4; k++) {
        const m = b.mark();
        b.set(REDP, 0);
        b.hull([[1.3, 1.75], [2.3, 0.45], [2.3, 1.5], [1.3, 4.3]], 0.1, 0.045);
        b.rotY(m, k * Math.PI / 2);
    }
    G2(() => {
        // near detail: vernier nozzles, the interstage truss, roll pattern, panel lines, a cable raceway, thruster quads,
        // tower bracing and escape nozzles, the capsule's retro fairings
        const F = (i, y0, y1, u0 = 0, u1 = 1) => fq(N, R12, R, R, 0, 1, i, u0, u1, y0, y1);
        for (let k = 0; k < 4; k++) {
            const a = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
            b.set(STEEL, 0);
            b.cyl(c * 0.82, 0.7, s * 0.82, 0.17, 0.09, 0.45, 6, "y", false); // vernier
            b.set(GUN, 0);
            rod(b, [c * 0.28, 14.0, s * 0.28], [-s * 0.28, 14.0, c * 0.28], 0.03, 3); // tower brace
            b.set(BLK, 0);
            b.cyl(c * 0.25, 14.12, s * 0.25, 0.1, 0.05, 0.24, 5, "y", false); // escape nozzle
            let m = b.mark();
            b.set(GUN, 0);
            b.hull([[1.22, 11.2], [1.62, 11.2], [1.62, 11.45], [1.36, 11.95], [1.2, 11.95]], 0.2, 0.15); // retro fairing
            b.set(BLK, 0);
            b.box(1.39, 9.2, 0, 0.07, 0.16, 0.14); // attitude thruster quad
            b.rotY(m, k * Math.PI / 2);
        }
        b.set(STEEL, 0);
        for (let i = 0; i < N; i++) { // interstage truss: a zigzag of struts between the stage rims
            const a0 = (i / N) * Math.PI * 2 + R12, a1 = ((i + 1) / N) * Math.PI * 2 + R12, r = R - 0.06;
            rod(b, [Math.cos(a0) * r, i % 2 ? 8.2 : 7.4, Math.sin(a0) * r], [Math.cos(a1) * r, i % 2 ? 7.4 : 8.2, Math.sin(a1) * r], 0.05, 3);
        }
        b.set(BLK, 0);
        for (const i of [0, 1, 2, 6, 7, 8])
            decal(b, F(i, 5.6, 6.9), 0.012); // roll pattern
        for (const i of [4, 10])
            decal(b, F(i, 2.8, 4.6, 0.25, 0.75), 0.012); // stripe
        b.set([0.6, 0.61, 0.59], 0);
        for (const y of [3.6, 5.5])
            for (let i = 0; i < N; i++)
                decal(b, F(i, y, y + 0.05), 0.02); // panel lines
        b.set(GUN, 0);
        const m = b.mark();
        b.box(A + 0.05, 4.45, 0, 0.05, 2.2, 0.1); // cable raceway
        b.rotY(m, Math.PI * 2 / 3);
        b.set(REDP, 0);
        decal(b, F(11, 8.75, 9.45, 0.2, 0.8), 0.012);
        markings(b, F(5, 8.8, 9.3, 0.15, 0.85));
    });
    return b.build([0, 0, 0], 0, 0);
}
/**
 * Designer 21 Nov: the Repair & Resupply call-down: a drop capsule landed on its pad with its four petals folded open,
 * ammo crates and fuel drums stacked on them, a crane arm with a welding lamp, a lit green cross, and a beacon mast.
 */
function rrStation() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R8 = Math.PI / 8, WHITE = [0.86, 0.87, 0.85], GREEN = [0.35, 1, 0.45], CRANE = [0.85, 0.66, 0.14], DECK = [0.7, 0.72, 0.71];
    b.set(CON2);
    b.cyl(0, 0, 0, 4.2, 4.2, 0.35, 8, "y", true, R8); // pad
    b.set(HAZARD, 0);
    b.cyl(0, 0.2, 0, 4.25, 4.25, 0.17, 8, "y", false, R8);
    // the capsule's core, left standing once the petals have dropped: heat-shield skirt, equipment column, roof
    b.set(DARK, 0);
    b.cyl(0, 0.3, 0, 2.0, 1.85, 0.6, 8, "y", true, R8);
    b.set(STEEL, 0);
    b.cyl(0, 0.6, 0, 1.25, 1.25, 2.45, 8, "y", false, R8);
    b.set(GUN, 0);
    b.cyl(0, 1.25, 0, 1.29, 1.29, 0.14, 8, "y", false, R8);
    b.set([1, 1, 1], 2);
    b.cyl(0, 2.45, 0, 1.3, 1.3, 0.16, 8, "y", false, R8); // team band
    b.set(P2, 1);
    b.cyl(0, 3.0, 0, 1.72, 1.55, 0.32, 8, "y", true, R8); // roof
    // the sign on the roof (read from the game camera): a white disc with a lit green cross
    b.set(WHITE, 0);
    b.cyl(0, 3.3, 0, 1.3, 1.3, 0.07, 12, "y", true, R12);
    b.set(GREEN, 4);
    b.box(0, 3.4, 0, 0.95, 0.05, 0.27);
    b.mirrored((s) => b.box(0, 3.4, s * 0.61, 0.27, 0.05, 0.34));
    // beacon mast on the roof's rim
    b.set(GUN, 0);
    b.cyl(-1.0, 3.3, -1.0, 0.13, 0.1, 0.25, 6, "y", false);
    b.cyl(-1.0, 3.5, -1.0, 0.045, 0.045, 1.75, 5, "y", false);
    b.set(GREEN, 5);
    b.ball(-1.0, 5.33, -1.0, 0.17, 0);
    for (let k = 0; k < 4; k++) {
        // the fixed ribs between the petals (on the axes): white, each with a lit cross; a marker stripe on the pad
        let m = b.mark();
        b.set(WHITE, 0);
        b.box(1.3, 1.8, 0, 0.14, 1.22, 0.42);
        b.set(GREEN, 4);
        b.box(1.45, 1.85, 0, 0.03, 0.33, 0.1);
        b.mirrored((s) => b.box(1.45, 1.85, s * 0.215, 0.03, 0.1, 0.115));
        b.set(HAZARD, 0);
        b.box(3.45, 0.33, 0, 0.14, 0.05, 0.7);
        b.rotY(m, k * Math.PI / 2);
        // the petals (on the diagonals): hinged on the skirt, dropped onto the pad, held by a pair of struts
        m = b.mark();
        const yT = (x) => 0.86 - 0.18 * (x - 1.75), hw = (x) => 1.05 - 0.2 * (x - 1.75);
        const X0 = 1.75, X1 = 3.95, T = (x, s) => [x, yT(x), s * hw(x)], U = (x, s) => [x, yT(x) - 0.13, s * hw(x)], C = [2.85, yT(2.85) - 0.06, 0];
        b.set(DECK, 0);
        b.poly([T(X0, -1), T(X1, -1), T(X1, 1), T(X0, 1)], C); // the inner face, now the deck
        b.set(P2, 1);
        b.poly([U(X0, -1), U(X1, -1), U(X1, 1), U(X0, 1)], C); // the outer skin, face down
        b.mirrored((s) => b.poly([T(X0, s), T(X1, s), U(X1, s), U(X0, s)], C));
        b.poly([T(X1, -1), T(X1, 1), U(X1, 1), U(X1, -1)], C);
        b.set(HAZARD, 0);
        b.box(3.78, yT(3.78), 0, 0.09, 0.03, 0.56); // tip stripe
        b.set(GUN, 0);
        b.mirrored((s) => {
            b.cyl(1.78, 0.84, s * 0.75 - 0.18, 0.11, 0.11, 0.36, 6, "z", true); // hinge knuckle
            rod(b, [0.95, 2.05, s * 0.72], [2.75, yT(2.75) - 0.03, s * 0.8], 0.05, 4); // strut
        });
        if (k === 0) { // ammunition crates
            b.set(OLIVE, 0);
            b.box(2.95, 0.9, 0, 0.5, 0.34, 0.52);
            b.box(2.9, 1.44, 0.06, 0.4, 0.24, 0.4);
            b.set(HAZARD, 0);
            b.box(2.95, 0.9, 0, 0.52, 0.05, 0.54);
            b.set(DARK, 0);
            b.box(2.9, 1.69, 0.06, 0.3, 0.02, 0.07); // lid handle
            b.set(WHITE, 0);
            b.box(3.31, 1.44, 0.06, 0.02, 0.12, 0.2); // stencil plate
        }
        else if (k === 2) { // a rack of shells
            b.set(DARK, 0);
            b.box(2.95, 0.72, 0, 0.42, 0.22, 0.58);
            for (const x of [2.75, 3.15])
                for (const z of [-0.36, 0, 0.36]) {
                    b.set([0.72, 0.56, 0.22], 0);
                    b.cyl(x, 0.9, z, 0.13, 0.13, 0.55, 6, "y", false);
                    b.set([0.75, 0.2, 0.14], 0);
                    b.cyl(x, 1.45, z, 0.13, 0.02, 0.3, 6, "y", false);
                }
        }
        else if (k === 3) { // fuel drums and a hose to the column
            for (const [x, z] of [[2.7, -0.3], [3.2, 0.25]]) {
                b.set([0.7, 0.18, 0.12], 0);
                b.cyl(x, 0.5, z, 0.3, 0.3, 1.0, 8, "y", true);
                b.set(DARK, 0);
                b.cyl(x, 1.0, z, 0.32, 0.32, 0.07, 8, "y", false);
            }
            b.set(BLACK, 0);
            rod(b, [2.7, 1.5, -0.3], [2.1, 1.9, -0.1], 0.05, 4);
            rod(b, [2.1, 1.9, -0.1], [1.1, 1.6, 0], 0.05, 4);
        }
        else { // the repair arm: pedestal, slewing ring, post, a two-part arm reaching out past the pad, a welding head
            b.set(GUN, 0);
            b.box(2.9, 0.76, 0, 0.42, 0.26, 0.42);
            b.set(DARK, 0);
            b.cyl(2.9, 1.0, 0, 0.34, 0.3, 0.2, 8, "y", true);
            b.set(CRANE, 0);
            b.cyl(2.9, 1.18, 0, 0.17, 0.15, 2.0, 6, "y", false);
            const S = [2.9, 3.2, 0], E = [2.3, 4.85, 0.25], Wr = [3.75, 4.05, 1.55];
            rod(b, S, E, 0.13, 5);
            rod(b, E, Wr, 0.1, 5);
            b.set(DARK, 0);
            b.ball(S[0], S[1], S[2], 0.26, 0);
            b.ball(E[0], E[1], E[2], 0.21, 0);
            rod(b, [2.9, 2.0, 0], [2.6, 4.0, 0.12], 0.05, 4); // ram
            b.cyl(Wr[0], Wr[1] - 0.5, Wr[2], 0.04, 0.04, 0.55, 4, "y", false);
            b.box(Wr[0], Wr[1] - 0.62, Wr[2], 0.17, 0.14, 0.17); // welding head
            b.set([1, 0.82, 0.4], 4);
            b.ball(Wr[0], Wr[1] - 0.8, Wr[2], 0.1, 0);
        }
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
    }
    return b.build([0, 0, 0], 0, 0);
}
/** Flak turret: the gun trunnion (x, y) and the muzzle the barrels end on (MUZZLES.aapod, buildings.json: [3.3, 4.9, +-0.32]). */
const AAP = { tx: 0.5, ty: 3.56, mx: 3.3, my: 4.9, gz: 0.32 };
/**
 * Designer 21 Nov: the Flak turret call-down. A small drop capsule standing on its pad (heat-shield skirt, 12-sided
 * team-tinted body with ablative streaks, four legs, four retro bells, a hazard deck) carrying a turning head (part 1):
 * a low slab between two armour cheeks, a twin flak mount on trunnions pitched up at the sky (cradle, mantlet, cooling
 * jackets, recuperator, a tracking dish; the barrels with their brakes and flash hiders are part 2 and recoil), an
 * ammunition drum on each trunnion, and a rear housing with a search-radar panel on a mast.
 */
function aaPod() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R8 = Math.PI / 8, capR = (y) => 1.75 - ((y - 0.8) / 1.8) * 0.35, BRASS = [0.72, 0.56, 0.22], ARRAY = [0.13, 0.17, 0.2];
    b.set(CON2);
    b.cyl(0, 0, 0, 3.2, 3.2, 0.35, 8, "y", true, R8); // pad
    b.set(HAZARD, 0);
    b.cyl(0, 0.2, 0, 3.24, 3.24, 0.15, 8, "y", false, R8);
    // the capsule: scorched heat shield, ablative lip, body, team band, deck with a hazard rim, the turret ring
    b.set(SCORCH, 0);
    b.cyl(0, 0.35, 0, 2.0, 1.9, 0.4, 12, "y", true, R12);
    b.set(ABLATE, 0);
    b.cyl(0, 0.73, 0, 1.9, 1.82, 0.1, 12, "y", false, R12);
    b.set(P2, 1);
    b.cyl(0, 0.8, 0, 1.75, 1.4, 1.8, 12, "y", false, R12);
    b.set(SCORCH2, 0);
    for (let i = 0; i < 12; i++) {
        const h = 0.14 + 0.2 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        decal(b, fq(12, R12, 1.75, 1.4, 0.8, 1.8, i, 0.0, 1.0, 0, h), 0.012);
    }
    b.set([1, 1, 1], 2);
    b.cyl(0, 2.18, 0, capR(2.18) + 0.02, capR(2.32) + 0.02, 0.14, 12, "y", false, R12);
    b.set(GUN, 0);
    b.cyl(0, 2.6, 0, 1.54, 1.48, 0.15, 12, "y", true, R12);
    for (let i = 0; i < 12; i++)
        chevrons(b, fq(12, R12, 1.54, 1.48, 2.6, 0.15, i, 0.03, 0.97, 0.1, 0.9), 2);
    b.set(DARK, 0);
    b.cyl(0, 2.75, 0, 1.22, 1.22, 0.13, 12, "y", false, R12);
    // access panels, vents and hatches on the faces between the thruster housings (face i is centred on 30 (i + 1) degrees)
    for (const i of [0, 3, 6, 9]) {
        b.set(P3, 1);
        panel(b, fq(12, R12, 1.75, 1.4, 0.8, 1.8, i, 0.16, 0.84, 0.36, 0.7), 0.04, 0.12);
    }
    for (const i of [1, 7])
        grille(b, fq(12, R12, 1.75, 1.4, 0.8, 1.8, i, 0.2, 0.8, 0.4, 0.68), 3);
    b.set(BLACK, 0);
    for (const i of [4, 10])
        decal(b, fq(12, R12, 1.75, 1.4, 0.8, 1.8, i, 0.3, 0.7, 0.42, 0.66), 0.014);
    for (let k = 0; k < 4; k++) {
        // on the axes: a retro-thruster housing and bell, a marker stripe on the pad
        let m = b.mark();
        b.set(GUN, 0);
        b.box(1.98, 1.2, 0, 0.42, 0.22, 0.25);
        b.set(STEEL, 0);
        b.cyl(2.3, 0.4, 0, 0.34, 0.2, 0.58, 6, "y", false);
        b.set(HAZARD, 0);
        b.quad([2.69, 0.362, -0.6], [2.87, 0.362, -0.6], [2.87, 0.362, 0.6], [2.69, 0.362, 0.6], [2.78, 0, 0]);
        b.rotY(m, k * Math.PI / 2);
        // on the diagonals: a landing leg, its brace and foot
        m = b.mark();
        b.set(GUN, 0);
        rod(b, [1.5, 1.85, 0], [2.42, 0.5, 0], 0.14, 4);
        rod(b, [1.85, 0.95, 0], [2.36, 0.62, 0], 0.07, 3);
        b.box(1.5, 1.85, 0, 0.2, 0.2, 0.22);
        b.set(DARK, 0);
        b.cyl(2.46, 0.35, 0, 0.42, 0.34, 0.18, 6, "y", true);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
    }
    // ready ammunition on the pad: a crate stack and a rack of shells
    let m = b.mark();
    b.set(OLIVE, 0);
    b.box(2.4, 0.6, 0, 0.3, 0.25, 0.42);
    b.box(2.38, 1.03, 0.05, 0.24, 0.18, 0.3);
    b.rotY(m, Math.PI * 1.125);
    m = b.mark();
    b.set(DARK, 0);
    b.box(2.42, 0.5, 0, 0.2, 0.15, 0.46);
    for (const z of [-0.24, 0.24]) {
        b.set(BRASS, 0);
        b.cyl(2.42, 0.65, z, 0.13, 0.13, 0.42, 5, "y", false);
        b.set([0.75, 0.2, 0.14], 0);
        b.cyl(2.42, 1.07, z, 0.13, 0.02, 0.28, 5, "y", false);
    }
    b.rotY(m, -Math.PI * 0.625);
    // ---- the turning head (part 1)
    b.part = 1;
    b.set(GUN, 0, 1);
    b.cyl(0, 2.88, 0, 1.15, 1.1, 0.17, 12, "y", true, R12);
    b.set(P2, 1, 1);
    b.hull([[-1.3, 3.05], [1.1, 3.05], [1.32, 3.3], [-1.3, 3.3]], 0.8, 0.8); // slab
    b.hull([[-1.3, 3.3], [-0.52, 3.3], [-0.52, 4.2], [-1.0, 4.35], [-1.45, 3.9]], 0.64, 0.54); // rear housing
    b.mirrored((s) => b.hull([[-0.5, 3.3], [1.15, 3.3], [1.05, 3.85], [0.7, 4.15], [0.0, 4.15], [-0.5, 3.85]], 0.07, 0.07, s * 0.74)); // armour cheeks
    chevrons(b, qx(-1.3, -0.6, 0.6, 3.08, 3.27, -1), 5);
    // the ammunition drums on the trunnions, a lit hub on each
    b.mirrored((s) => {
        const z0 = s > 0 ? 0.81 : -1.19;
        b.set(OLIVE, 0, 1);
        b.cyl(AAP.tx, AAP.ty, z0, 0.44, 0.44, 0.38, 8, "z", true);
        b.set(DARK, 0, 1);
        b.cyl(AAP.tx, AAP.ty, z0 + 0.13, 0.47, 0.47, 0.12, 8, "z", false);
        b.cyl(AAP.tx, AAP.ty, s > 0 ? 1.19 : -1.25, 0.2, 0.2, 0.06, 6, "z", true);
        b.set([1, 1, 1], 2, 1);
        b.disc(AAP.tx, AAP.ty, s * 1.262, 0.12, 6, "z", s);
    });
    // the search radar on the housing: pedestal, mast, a tilted array panel with a brace and an IFF bar
    b.set(GUN, 0, 1);
    b.cyl(-0.85, 4.2, 0, 0.2, 0.16, 0.36, 6, "y", true);
    b.cyl(-0.85, 4.5, 0, 0.07, 0.07, 0.7, 6, "y", false);
    m = b.mark();
    b.set(DARK, 0, 1);
    b.box(-0.85, 5.5, 0, 0.07, 0.36, 0.72);
    b.box(-0.96, 5.5, 0, 0.05, 0.2, 0.3);
    b.box(-0.85, 5.92, 0, 0.04, 0.06, 0.5);
    b.set(ARRAY, 0, 1);
    decal(b, qx(-0.78, -0.66, 0.66, 5.2, 5.8), 0.012);
    b.set(STEEL, 0, 1);
    for (const z of [-0.33, 0, 0.33])
        seam(b, [-0.78, 5.2, z], [-0.78, 5.8, z], [1, 0, 0], 0.04, 0.022);
    seam(b, [-0.78, 5.5, -0.66], [-0.78, 5.5, 0.66], [1, 0, 0], 0.04, 0.022);
    b.rotZ(m, 0.3, -0.85, 5.3);
    beacon(b, -1.25, 4.22, 0.38, AMBER, 0.1, 1);
    whip(b, -1.2, 4.2, -0.4, 1.3, RED, 1);
    // the twin flak mount, built level along +x from the trunnion and then pitched up so the barrels end on the muzzles
    const L = Math.hypot(AAP.mx - AAP.tx, AAP.my - AAP.ty), EL = Math.atan2(AAP.my - AAP.ty, AAP.mx - AAP.tx), X = AAP.tx, Y = AAP.ty;
    m = b.mark();
    b.set(STEEL, 0, 1);
    b.box(X + 0.15, Y, 0, 0.6, 0.22, 0.56); // cradle
    b.set(DARK, 0, 1);
    b.box(X + 0.79, Y, 0, 0.04, 0.34, 0.62); // mantlet
    b.cyl(X, Y, -0.67, 0.15, 0.15, 1.34, 8, "z", false); // trunnion
    b.set(GUN, 0, 1);
    b.cyl(X + 0.83, Y + 0.2, 0, 0.09, 0.09, 0.75, 6, "x", true); // recuperator
    b.box(X - 0.05, Y + 0.32, 0, 0.07, 0.1, 0.07);
    b.cyl(X - 0.06, Y + 0.55, 0, 0.08, 0.3, 0.16, 8, "x", false); // tracking dish
    b.set([0.62, 0.64, 0.62], 0, 1);
    b.disc(X + 0.1, Y + 0.55, 0, 0.3, 8, "x", 1);
    b.set(DARK, 0, 1);
    b.cyl(X + 0.1, Y + 0.55, 0, 0.05, 0.03, 0.12, 4, "x", false);
    b.mirrored((s) => {
        const z = s * AAP.gz;
        b.set(DARK, 0, 1);
        b.cyl(X + 0.83, Y, z, 0.17, 0.17, 0.8, 6, "x", true); // cooling jacket
        b.set(STEEL, 0, 1);
        b.cyl(X + 1.2, Y, z, 0.195, 0.195, 0.1, 6, "x", false);
        b.set(GUN, 0, 2);
        b.cyl(X + 1.4, Y, z, 0.1, 0.09, L - 1.7, 6, "x", false); // barrel
        b.set(DARK, 0, 2);
        b.cyl(X + L - 0.74, Y, z, 0.15, 0.15, 0.3, 6, "x", true); // brake
        b.cyl(X + L - 0.3, Y, z, 0.09, 0.18, 0.3, 6, "x", false); // flash hider
        b.set(BLACK, 0, 2);
        b.disc(X + L, Y, z, 0.18, 6, "x", 1);
    });
    b.rotZ(m, EL, X, Y);
    b.part = 0;
    return b.build([0, 0, 0], 0, 0, 0.15);
}
/**
 * Designer 21 Nov: the Shield barrier's projector (the dome itself is drawn by the effects layer, radius 18 m). A squat
 * drop capsule on its pad (heat-shield skirt, team-tinted body, four armoured buttresses with lit slits, four legs, a
 * hazard deck) carrying the emitter: a coil stack of lit rings up a mast to a glowing core, inside a crown of six
 * projector vanes that curl up around it (lit inner edges, team-lit tips).
 */
function shieldPod() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R8 = Math.PI / 8, BLUE = [0.45, 0.85, 1], capR = (y) => 1.42 - ((y - 0.7) / 1.2) * 0.32;
    b.set(CON2);
    b.cyl(0, 0, 0, 2.4, 2.4, 0.3, 8, "y", true, R8); // pad
    b.set(HAZARD, 0);
    b.cyl(0, 0.16, 0, 2.44, 2.44, 0.14, 8, "y", false, R8);
    // the capsule
    b.set(SCORCH, 0);
    b.cyl(0, 0.3, 0, 1.62, 1.54, 0.35, 12, "y", true, R12);
    b.set(ABLATE, 0);
    b.cyl(0, 0.63, 0, 1.54, 1.48, 0.1, 12, "y", false, R12);
    b.set(P2, 1);
    b.cyl(0, 0.7, 0, 1.42, 1.1, 1.2, 12, "y", false, R12);
    b.set(SCORCH2, 0);
    for (let i = 0; i < 12; i++) {
        const h = 0.12 + 0.2 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        decal(b, fq(12, R12, 1.42, 1.1, 0.7, 1.2, i, 0.0, 1.0, 0, h), 0.012);
    }
    b.set([1, 1, 1], 2);
    b.cyl(0, 1.58, 0, capR(1.58) + 0.02, capR(1.7) + 0.02, 0.12, 12, "y", false, R12);
    b.set(GUN, 0);
    b.cyl(0, 1.9, 0, 1.24, 1.18, 0.14, 12, "y", true, R12);
    for (let i = 0; i < 12; i++)
        chevrons(b, fq(12, R12, 1.24, 1.18, 1.9, 0.14, i, 0.03, 0.97, 0.1, 0.9), 2);
    for (const i of [0, 3, 6, 9])
        grille(b, fq(12, R12, 1.42, 1.1, 0.7, 1.2, i, 0.2, 0.8, 0.36, 0.66), 3);
    for (let k = 0; k < 4; k++) {
        // on the axes: an armoured buttress with a lit slit, a power cable to the emitter collar, a pad stripe
        let m = b.mark();
        b.set(P3, 1);
        b.hull([[1.15, 0.65], [1.95, 0.65], [1.95, 0.98], [1.32, 2.04], [1.05, 2.04]], 0.34, 0.26);
        b.set(BLUE, 4);
        seam(b, [1.83, 1.18, 0], [1.44, 1.84, 0], [1.06, 0.63, 0], 0.16, 0.014);
        b.set(BLACK, 0);
        rod(b, [1.2, 2.02, 0], [0.74, 2.2, 0], 0.055, 3);
        b.set(HAZARD, 0);
        b.quad([2.01, 0.312, -0.45], [2.15, 0.312, -0.45], [2.15, 0.312, 0.45], [2.01, 0.312, 0.45], [2.08, 0, 0]);
        b.rotY(m, k * Math.PI / 2);
        // on the diagonals: a short landing leg and foot
        m = b.mark();
        b.set(GUN, 0);
        rod(b, [1.12, 1.5, 0], [1.8, 0.42, 0], 0.12, 4);
        b.set(DARK, 0);
        b.cyl(1.84, 0.3, 0, 0.32, 0.26, 0.15, 6, "y", true);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
    }
    beacon(b, -0.62, 2.04, 0.9, AMBER, 0.09, 0);
    // the emitter: collar, mast with a stack of lit coils, the cup and the core
    b.set(DARK, 0);
    b.cyl(0, 2.04, 0, 0.8, 0.7, 0.22, 8, "y", true, R8);
    b.set(GUN, 0);
    b.cyl(0, 2.26, 0, 0.26, 0.26, 1.3, 6, "y", false);
    for (let j = 0; j < 3; j++) {
        b.set(BLUE, 4);
        b.cyl(0, 2.42 + j * 0.36, 0, 0.46, 0.46, 0.14, 6, "y", true);
        b.set(DARK, 0);
        b.cyl(0, 2.56 + j * 0.36, 0, 0.36, 0.3, 0.1, 6, "y", false);
    }
    b.set(STEEL, 0);
    b.cyl(0, 3.52, 0, 0.3, 0.56, 0.22, 8, "y", true, R8);
    b.set(BLUE, 4);
    b.ball(0, 3.98, 0, 0.44, 0);
    // the crown: six projector vanes curling up around the core, tied by a ring at the elbow
    const E = 1.36, at = (a) => [Math.cos(a) * E, 3.2, Math.sin(a) * E];
    for (let k = 0; k < 6; k++) {
        const m = b.mark(), a = Math.PI / 6 + k * Math.PI / 3;
        b.set(STEEL, 0);
        b.hull([[0.8, 2.1], [1.1, 2.1], [1.48, 3.2], [1.24, 3.2]], 0.13, 0.13);
        b.set(P2, 1);
        b.hull([[1.24, 3.2], [1.48, 3.2], [1.0, 4.52], [0.86, 4.46]], 0.13, 0.09);
        b.set(BLUE, 4);
        seam(b, [1.2, 3.34, 0], [0.9, 4.34, 0], [-1, -0.3, 0], 0.11, 0.014);
        b.set([1, 1, 1], 2);
        b.box(0.93, 4.53, 0, 0.09, 0.05, 0.1);
        b.rotY(m, a);
        b.set(GUN, 0);
        rod(b, at(a), at(a + Math.PI / 3), 0.05, 3);
    }
    return b.build([0, 0, 0], 0, 0);
}
/** Foundry (the concept's): a chamfered hall with a raised upper block, roof vents, a tall chimney, a big shuttered
 * bay door in hazard posts under a glow lintel, pilasters, and a side annex with a drum. */
function factory() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 8.0, 6.0);
    hall(b, -6.6, 6.6, 4.6, 0.5, 6.4, 0.5);
    hall(b, -4.8, 4.2, 3.3, 6.4, 7.6, 0.35, CON);
    b.set(STEEL, 0);
    for (const x of [-3.2, 0, 3.2]) {
        b.box(x, 8.2, 0.8, 0.9, 0.6, 0.9);
        b.set(DARK, 0);
        b.disc(x, 8.81, 0.8, 0.6, 8, "y", 1);
        b.set(STEEL, 0);
    }
    stack(b, -5.2, 6.4, 3.2, 0.7, 6.5);
    doorX(b, 6.6, -2.8, 2.8, 0.5, 5.0, 4);
    b.set(CON2);
    b.mirrored((s) => { for (const x of [-4.6, -1.5, 1.6, 4.7])
        b.box(x, 3.4, s * 4.62, 0.3, 2.9, 0.12); });
    b.mirrored((s) => { b.set([1, 1, 1], 2); b.box(0, 5.5, s * 4.7, 5.8, 0.16, 0.04); });
    hall(b, -6.2, -1.6, 2.0, 0.5, 4.5, 0.35, WALL2, -6.5);
    b.set(CANVAS, 0);
    b.cyl(-3.9, 4.5, -6.5, 1.3, 1.3, 2.2, 8, "y", false);
    b.set(DARK, 0);
    b.disc(-3.9, 6.7, -6.5, 1.3, 8, "y", 1);
    b.set(DARK, 0);
    b.quad([-1.58, 0.5, -7.2], [-1.58, 0.5, -5.8], [-1.58, 2.8, -5.8], [-1.58, 2.8, -7.2], [-3, 2, -6.5]);
    G2(() => g2Foundry(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Barracks: a long ribbed half-round hut (the only arched roof in the base) with a sandbagged porch, a flagpole with a
 * team banner, side windows, a vent and an antenna. */
function barracks() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 7.4, 4.6);
    b.set(WALL);
    b.cyl(-6.2, 0.5, 0, 3.7, 3.7, 12.4, 12, "x", true);
    b.set(DARK, 0);
    for (const x of [-4.4, -1.4, 1.6, 4.6])
        b.cyl(x, 0.5, 0, 3.77, 3.77, 0.2, 12, "x", false);
    b.set([1, 1, 1], 2);
    b.box(0, 4.22, 0, 5.4, 0.06, 0.18);
    b.set(GLASS, 0);
    b.mirrored((s) => { for (const x of [-3.0, 0.1, 3.1])
        b.quad([x - 0.6, 1.9, s * 3.38], [x + 0.6, 1.9, s * 3.38], [x + 0.6, 2.6, s * 3.15], [x - 0.6, 2.6, s * 3.15], [x, 1.5, 0]); });
    b.set(CON2);
    b.box(6.9, 3.2, 0, 0.9, 0.12, 2.0);
    doorX(b, 6.21, -1.1, 1.1, 0.5, 2.9, 0);
    b.set(CANVAS, 0);
    b.mirrored((s) => { for (let i = 0; i < 3; i++)
        b.ball(7.6, 0.75 + (i === 1 ? 0.4 : 0), s * (2.1 + i * 0.75), 0.55, 0, 0.45); });
    b.set(GUN, 0);
    b.cyl(6.6, 0.5, 3.8, 0.07, 0.06, 8.0, 4, "y", false);
    b.set([1, 1, 1], 2);
    b.quad([6.6, 6.7, 3.85], [6.6, 6.7, 5.6], [6.6, 8.2, 5.6], [6.6, 8.2, 3.85], [6.5, 7.4, 4.6]);
    b.quad([6.6, 6.7, 5.6], [6.6, 6.7, 3.85], [6.6, 8.2, 3.85], [6.6, 8.2, 5.6], [6.7, 7.4, 4.6]);
    stack(b, -4.8, 3.0, 1.4, 0.35, 2.0);
    b.set(DARK, 0);
    b.cyl(-5.5, 3.2, -1.2, 0.03, 0.02, 3.2, 4, "y", false);
    G2(() => g2Barracks(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Armoury: a heavy hall with a sloped armoured roof, a gantry crane over its apron, a door and ammunition crates. */
function armoury() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 9.0, 5.6);
    b.set(WALL);
    b.hull([[-6.2, 0.5], [6.0, 0.5], [6.0, 3.8], [4.4, 5.6], [-4.6, 5.6], [-6.2, 3.8]], 4.6, 3.8);
    b.set(PANEL);
    b.mirrored((s) => { for (const x of [-3, 0, 3])
        b.quad([x - 0.08, 3.9, s * 4.45], [x + 0.08, 3.9, s * 4.45], [x + 0.08, 5.5, s * 3.85], [x - 0.08, 5.5, s * 3.85], [x, 2, 0]); });
    doorX(b, 6.0, -2.2, 2.2, 0.5, 3.4, 3);
    b.set(STEEL, 0);
    b.mirrored((s) => { b.box(8.5, 3.6, s * 3.6, 0.2, 3.1, 0.2); b.box(4.0, 6.6, s * 3.6, 4.7, 0.18, 0.2); });
    b.box(8.5, 6.8, 0, 0.25, 0.25, 3.8);
    b.set(HAZARD, 0);
    b.box(6.5, 6.6, 0, 0.35, 0.3, 3.6);
    b.set(DARK, 0);
    b.cyl(6.5, 4.6, 0, 0.04, 0.04, 2.0, 4, "y", false);
    b.box(6.5, 4.5, 0, 0.3, 0.12, 0.3);
    b.mirrored((s) => { b.set([1, 1, 1], 2); b.box(-0.2, 3.5, s * 4.62, 5.6, 0.14, 0.04); });
    crates(b, -8.0, 2.5, 4);
    crates(b, 7.4, -5.0, 2);
    G2(() => g2Armoury(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Tech Lab: a lab block with a glazed observation dome, a side module, a dish antenna and a lit sensor mast. */
function techlab() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 7.0, 5.0);
    hall(b, -5.6, 3.4, 4.0, 0.5, 4.6, 0.4);
    b.set(CON);
    b.cyl(-1.4, 4.6, 0, 3.3, 3.3, 0.6, 12, "y", false);
    b.set(GLASS, 0);
    b.cyl(-1.4, 5.2, 0, 3.25, 3.0, 0.7, 12, "y", false);
    b.set(CON);
    b.ball(-1.4, 5.85, 0, 3.0, 1, 0.55);
    hall(b, 3.4, 6.2, 2.4, 0.5, 3.2, 0.3, WALL2);
    doorX(b, 6.2, -1.0, 1.0, 0.5, 2.6, 0);
    b.set(STEEL, 0);
    b.cyl(-4.6, 4.6, -2.8, 0.15, 0.12, 3.0, 5, "y", false);
    b.set(CON);
    b.cyl(-4.5, 7.4, -2.8, 0.25, 1.6, 0.45, 10, "x");
    b.set(GUN, 0);
    b.cyl(1.6, 4.6, 2.6, 0.06, 0.04, 4.0, 4, "y", false);
    b.set([1, 1, 1], 2);
    b.box(1.6, 8.7, 2.6, 0.15, 0.15, 0.15);
    b.mirrored((s) => { b.set([1, 1, 1], 2); b.box(-1.1, 3.6, s * 4.02, 4.2, 0.14, 0.04); });
    pipe(b, -5.6, 1.2, 4.3, 9.0, "x", 0.18);
    G2(() => g2Techlab(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Refinery: two tall ore tanks with domed tops and team bands, an intake hopper on legs fed by a conveyor, a purple ore
 * heap at the drop-off, a stack and a control hut. */
function refinery() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 7.5, 5.5);
    for (const [x, z] of [[-3.8, -2.2], [-3.8, 2.4]]) {
        b.set(WALL);
        b.cyl(x, 0.5, z, 2.1, 2.1, 7.2, 10, "y", false);
        b.set(CON);
        b.ball(x, 7.7, z, 2.1, 0, 0.45);
        b.set([1, 1, 1], 2);
        b.cyl(x, 5.6, z, 2.14, 2.14, 0.25, 10, "y", false);
        b.set(DARK, 0);
        b.cyl(x, 2.4, z, 2.14, 2.14, 0.16, 10, "y", false);
    }
    b.set(STEEL, 0);
    for (const [x, z] of [[0.8, -1.3], [3.2, -1.3], [0.8, 1.3], [3.2, 1.3]])
        b.cyl(x, 0.5, z, 0.14, 0.12, 4.5, 4, "y", false);
    b.set(STEEL, 0);
    b.cyl(2.0, 4.5, 0, 1.0, 2.4, 2.4, 8, "y", false, Math.PI / 8);
    b.set(HAZARD, 0);
    b.cyl(2.0, 6.85, 0, 2.42, 2.42, 0.2, 8, "y", false, Math.PI / 8);
    b.set([0.09, 0.08, 0.1], 0);
    b.disc(2.0, 6.8, 0, 2.3, 8, "y", 1, Math.PI / 8);
    b.set(ORE_A, 4);
    b.ball(2.0, 6.6, 0, 1.4, 0, 0.35);
    const m = b.mark();
    b.set(GUN, 0);
    b.box(5.95, 3.5, 0, 3.95, 0.15, 0.7);
    b.set(DARK, 0);
    b.box(5.95, 3.68, 0, 3.95, 0.05, 0.6);
    b.rotZ(m, -0.866, 5.95, 3.5); // conveyor
    b.set(STEEL, 0);
    b.cyl(7.0, 0.5, 0, 0.12, 0.1, 1.6, 4, "y", false);
    b.set(ORE_B, 4);
    crystal(b, 7.0, 1.6, 1.6, 0.5, 0.3, -0.2, 0.4, 5, 0.3);
    crystal(b, 7.6, 2.4, 1.1, 0.4, -0.2, 0.3, 1.2, 5, 0.3);
    b.set(ORE_ROCK, 0);
    b.ball(7.2, 0.4, 2.0, 1.3, 0, 0.4);
    stack(b, -6.4, 0.5, 0, 0.55, 9.5);
    pipe(b, -3.8, 3.0, -0.1, 0.2, "z", 0.3);
    pipe(b, -1.7, 3.6, 0, 2.6, "x", 0.25);
    hall(b, 2.0, 5.6, 1.4, 0.5, 2.7, 0.25, WALL2, 4.0);
    b.set(GLASS, 0);
    b.quad([5.61, 1.6, 3.0], [5.61, 1.6, 5.0], [5.61, 2.3, 5.0], [5.61, 2.3, 3.0], [3.5, 1.5, 4.0]);
    G2(() => g2Refinery(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Landing pad base (Air Pad, Launch Pad Uplink): a round raised pad with a lit edge ring and a team ring. */
function padBase(b) {
    b.set(CON2, 0);
    b.cyl(0, -0.5, 0, 8.4, 8.0, 1.0, 12, "y", false);
    b.set([0.26, 0.27, 0.27], 0);
    b.disc(0, 0.5, 0, 8.0, 12, "y", 1);
    b.set([1, 1, 1], 2);
    b.cyl(0, 0.5, 0, 7.3, 7.3, 0.05, 24, "y", false);
    b.cyl(0, 0.5, 0, 7.15, 7.15, 0.05, 24, "y", false);
    b.set([1, 1, 1], 3);
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        b.box(Math.cos(a) * 7.8, 0.58, Math.sin(a) * 7.8, 0.18, 0.08, 0.18);
    }
}
/** Air Pad: the pad with a big H, a control tower with a glazed cab, fuel tanks and a windsock. */
function pad() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    padBase(b);
    b.set(HAZARD, 0);
    b.box(0, 0.52, -1.9, 0.35, 0.03, 0.35 + 1.25);
    b.box(0, 0.52, 1.9, 0.35, 0.03, 1.6);
    b.box(0, 0.52, 0, 2.2, 0.03, 0.35);
    b.box(2.2, 0.52, 0, 0.35, 0.03, 2.6);
    b.box(-2.2, 0.52, 0, 0.35, 0.03, 2.6);
    b.box(0, 0.51, 0, 0.1, 0.02, 0.1);
    b.set(WALL);
    b.cyl(-10.0, -0.5, 4.0, 1.4, 1.1, 7.0, 8, "y", false, Math.PI / 8);
    b.set(STEEL, 0);
    b.cyl(-10.0, 6.5, 4.0, 1.3, 2.0, 0.4, 8, "y", false, Math.PI / 8);
    b.set(GLASS, 0);
    b.cyl(-10.0, 6.9, 4.0, 2.0, 2.1, 1.2, 8, "y", false, Math.PI / 8);
    b.set(CON);
    b.cyl(-10.0, 8.1, 4.0, 2.3, 1.6, 0.5, 8, "y", true, Math.PI / 8);
    b.set([1, 1, 1], 2);
    b.box(-10.0, 8.9, 4.0, 0.2, 0.2, 0.2);
    b.set(OLIVE, 0);
    b.cyl(-10.4, 0.6, -3.6, 0.8, 0.8, 3.8, 8, "x");
    b.cyl(-10.4, 0.6, -5.4, 0.8, 0.8, 3.8, 8, "x");
    b.set(GUN, 0);
    b.cyl(9.6, 0, -4.4, 0.05, 0.05, 5.0, 4, "y", false);
    b.set(HAZARD, 0);
    b.cyl(9.6, 4.6, -4.4, 0.35, 0.12, 1.6, 6, "z");
    G2(() => g2Pad(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Launch Pad Uplink: the pad with an uplink dish on a lattice gantry and a cable run. */
function uplink() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    padBase(b);
    b.set(STEEL, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.cyl(-11 + x * 1.4, -0.3, z * 1.4, 0.15, 0.1, 9.0, 4, "y", false);
    b.set(GUN, 0);
    for (let k = 0; k < 3; k++) {
        const y = 2 + k * 2.6;
        b.box(-11, y, -1.4, 1.4, 0.06, 0.06);
        b.box(-11, y, 1.4, 1.4, 0.06, 0.06);
        b.box(-12.4, y, 0, 0.06, 0.06, 1.4);
        b.box(-9.6, y, 0, 0.06, 0.06, 1.4);
    }
    b.set(CON);
    b.cyl(-10.6, 9.2, 0, 0.5, 4.0, 1.0, 12, "y");
    b.set(STEEL, 0);
    b.cyl(-10.6, 9.5, 0, 0.12, 0.1, 2.6, 4, "y", false);
    b.set([1, 1, 1], 2);
    b.box(-10.6, 12.2, 0, 0.2, 0.2, 0.2);
    pipe(b, -9.6, 0.7, 0.8, 1.8, "x", 0.15);
    G2(() => g2Uplink(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Mass Driver: a long launch ramp rising to the front with glowing accelerator coils along twin rails and a capacitor block. */
function massdriver() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 11.5, 3.6);
    b.set(WALL);
    b.hull([[-11, 0.5], [10.5, 0.5], [10.5, 6.6], [9.6, 7.2], [-11, 1.6]], 2.4, 1.6);
    // rails and coils built level about the slope's middle (-0.7, 4.4), then pitched onto it
    const ang = Math.atan2(7.2 - 1.6, 9.6 + 11), m = b.mark(), cx = -0.7, cy = 4.45;
    b.set(STEEL, 0);
    b.mirrored((s) => b.box(cx, cy + 0.2, s * 0.8, 10.4, 0.18, 0.16));
    b.set([1, 1, 1], 3);
    for (let i = 0; i < 6; i++)
        b.cyl(cx - 8 + i * 3.2, cy + 0.6, 0, 1.25, 1.25, 0.45, 8, "x", false);
    b.set(GUN, 0);
    for (let i = 0; i < 6; i++)
        b.cyl(cx - 8.3 + i * 3.2, cy + 0.6, 0, 1.35, 1.35, 0.25, 8, "x", false);
    b.rotZ(m, ang, cx, cy);
    b.set(CON);
    b.box(-8.5, 2.2, 0, 2.2, 1.7, 2.6);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => b.box(-8.5, 2.6, s * 2.62, 1.8, 0.14, 0.04));
    b.set(STEEL, 0);
    b.mirrored((s) => b.cyl(-8.5, 3.9, s * 1.2, 0.4, 0.4, 1.0, 6, "y", false));
    G2(() => g2MassDriver(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Repair Bay: an open bay under a pitched roof on steel posts, a crane rail with a hook, tool cabinets and floor markings. */
function bay() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 6.8, 5.2, 0.4);
    b.set(HAZARD, 0);
    b.box(0, 0.42, 3.4, 5.0, 0.03, 0.18);
    b.box(0, 0.42, -3.4, 5.0, 0.03, 0.18);
    b.set([1, 1, 1], 2);
    b.box(0, 0.42, 0, 0.18, 0.03, 1.4);
    b.box(0, 0.42, 0, 1.4, 0.03, 0.18); // repair cross
    b.set(STEEL, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        b.box(x * 5.8, 2.8, z * 4.4, 0.22, 2.5, 0.22);
    b.set(WALL);
    b.hull([[-6.4, 5.2], [6.4, 5.2], [6.4, 5.6], [-6.4, 5.6]], 5.0, 5.0);
    b.set(CON);
    b.hull([[-6.2, 5.6], [6.2, 5.6], [6.2, 5.8], [0, 6.9], [-6.2, 5.8]], 4.8, 4.8);
    b.set(GUN, 0);
    b.box(0, 4.85, 0, 5.6, 0.14, 0.2);
    b.box(1.6, 4.55, 0, 0.35, 0.18, 0.5);
    b.set(DARK, 0);
    b.cyl(1.6, 2.8, 0, 0.04, 0.04, 1.6, 4, "y", false);
    b.set(HAZARD, 0);
    b.box(1.6, 2.7, 0, 0.25, 0.12, 0.25);
    b.set(OLIVE, 0);
    b.box(-5.2, 1.2, -4.0, 0.8, 0.8, 0.4);
    b.box(-3.4, 1.0, -4.0, 0.8, 0.6, 0.4);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => b.box(0, 5.4, s * 5.02, 6.0, 0.12, 0.04));
    G2(() => g2Bay(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Field Depot: stacked supply containers, a canvas tent, fuel drums and a radio mast with a team flag. */
function depot() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 6.4, 4.8, 0.3);
    const box = (x, y, z, col, mat = 0) => { b.set(col, mat); b.box(x, y + 1.2, z, 2.9, 1.2, 1.2); b.set(DARK, 0); for (const d of [-2, -1, 0, 1, 2])
        b.box(x + d * 1.15, y + 1.2, z + 1.21, 0.05, 1.1, 0.02); };
    box(-2.8, 0.3, -2.8, OLIVE);
    box(-2.8, 0.3, -0.3, WALL2, 1);
    box(-2.8, 2.7, -1.6, CANVAS);
    b.set(CANVAS, 0);
    b.hull([[0.8, 0.3], [5.4, 0.3], [5.4, 0.6], [3.1, 3.4], [0.8, 0.6]], 2.4, 2.4, 2.0);
    b.set(DARK, 0);
    b.quad([5.42, 0.3, 1.2], [5.42, 0.3, 2.8], [5.42, 1.8, 2.4], [5.42, 1.8, 1.6], [3, 1, 2]);
    b.set([0.48, 0.24, 0.17], 0);
    for (let i = 0; i < 4; i++)
        b.cyl(1.0 + (i % 2) * 0.95, 0.3, -2.4 - Math.floor(i / 2) * 0.95, 0.42, 0.42, 1.2, 8, "y", true);
    b.set(GUN, 0);
    b.cyl(4.8, 0.3, -3.6, 0.06, 0.05, 8.5, 4, "y", false);
    b.set([1, 1, 1], 2);
    b.quad([4.8, 7.2, -3.55], [6.6, 7.2, -3.55], [6.6, 8.6, -3.55], [4.8, 8.6, -3.55], [5.7, 7.9, -3.7]);
    b.quad([6.6, 7.2, -3.65], [4.8, 7.2, -3.65], [4.8, 8.6, -3.65], [6.6, 8.6, -3.65], [5.7, 7.9, -3.4]);
    G2(() => g2Depot(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Shield Projector: a hexagonal drum with a lit ring, six steel fins round a glowing emitter sphere. */
function dome() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinthR(b, 4.6, 6, 0.5, Math.PI / 6);
    b.set(WALL);
    b.cyl(0, 0.5, 0, 3.4, 2.6, 3.5, 6, "y", false, Math.PI / 6);
    b.set(CON);
    b.disc(0, 4.0, 0, 2.6, 6, "y", 1, Math.PI / 6);
    b.set([1, 1, 1], 2);
    b.cyl(0, 2.6, 0, 3.0, 2.95, 0.25, 6, "y", false, Math.PI / 6);
    b.set(STEEL, 0);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        b.poly([[c * 1.8, 4.0, s * 1.8], [c * 2.7, 4.0, s * 2.7], [c * 2.3, 7.0, s * 2.3], [c * 1.7, 7.0, s * 1.7]]);
        b.poly([[c * 1.8, 4.0, s * 1.8], [c * 1.7, 7.0, s * 1.7], [c * 2.3, 7.0, s * 2.3], [c * 2.7, 4.0, s * 2.7]]);
    }
    b.set([1, 1, 1], 3);
    b.ball(0, 5.6, 0, 1.6, 1);
    G2(() => g2Dome(b));
    return b.build([0, 0, 0], 0, 0);
}
/** Control node (fix-qa2): an armoured hexagonal pylon with buttresses, a lit capture ring and the gun tower's head. */
function controlNode() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinthR(b, 4.6, 6, 0.4, Math.PI / 6);
    b.set(WALL);
    b.cyl(0, 0.4, 0, 3.2, 1.9, 7.9, 6, "y", false, Math.PI / 6);
    b.set(CON2);
    b.mirrored((s) => b.hull([[s * 2.4, 0.4], [s * 3.6, 0.4], [s * 2.7, 3.4], [s * 2.2, 3.4]], 0.8, 0.6));
    b.mirrored((s) => b.hull([[-0.8, 0.4], [0.8, 0.4], [0.6, 3.4], [-0.6, 3.4]], 0.6, 0.5, s * 2.9));
    b.set([1, 1, 1], 3);
    b.cyl(0, 3.4, 0, 2.75, 2.65, 0.35, 6, "y", false, Math.PI / 6);
    b.set([1, 1, 1], 2);
    b.cyl(0, 6.2, 0, 2.15, 2.1, 0.3, 6, "y", false, Math.PI / 6);
    b.set(HAZARD, 0);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        b.box(Math.cos(a) * 4.3, 0.42, Math.sin(a) * 4.3, 0.35, 0.05, 0.35);
    }
    towerHead(b);
    b.part = 1;
    b.set(GUN, 0, 1);
    b.cyl(-1.0, 10.3, 0, 0.12, 0.06, 2.6, 4, "y", false);
    b.set([1, 1, 1], 3, 1);
    b.ball(-1.0, 13.0, 0, 0.3, 0);
    b.part = 0;
    G2(() => g2Node(b));
    return b.build([0, 8.3, 0], 0, 0, 0.4);
}
/** Bunker (chokepoint prebuilt, fortification level 2): a sloped concrete pillbox with firing slits, a roof slab in team
 * concrete, sandbags in front, a periscope and a rear door. */
function bunker() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(CON);
    b.hull([[-5.5, -0.6], [5.5, -0.6], [5.0, 1.8], [3.4, 3.4], [-3.4, 3.4], [-5.0, 1.8]], 5.0, 4.2);
    b.set(WALL);
    b.hull([[-3.2, 3.3], [3.2, 3.3], [3.0, 3.75], [-3.0, 3.75]], 3.2, 3.0);
    b.set([0.06, 0.06, 0.06], 0);
    b.box(4.95, 1.9, 0, 0.14, 0.45, 3.8);
    b.mirrored((s) => b.box(0, 1.9, s * 4.45, 3.4, 0.45, 0.14)); // firing slits (the guns are inside)
    b.set(DARK, 0);
    b.box(-5.05, 0.8, 0, 0.1, 1.2, 1.0);
    b.set(HAZARD, 0);
    b.box(-5.1, 2.15, 0, 0.08, 0.15, 1.3);
    b.set(CANVAS, 0);
    for (let i = 0; i < 7; i++)
        b.ball(6.3, 0.35, -3.3 + i * 1.1, 0.6, 0, 0.45);
    for (let i = 0; i < 6; i++)
        b.ball(6.3, 0.8, -2.75 + i * 1.1, 0.58, 0, 0.42);
    b.set(STEEL, 0);
    b.cyl(1.0, 3.75, 1.2, 0.18, 0.18, 0.9, 5, "y", false);
    b.set(GLASS, 0);
    b.box(1.15, 4.6, 1.2, 0.08, 0.12, 0.14);
    b.set([1, 1, 1], 2);
    b.box(0, 3.78, 0, 1.4, 0.04, 1.4);
    G2(() => g2Bunker(b));
    return b.build([0, 0, 0], 0, 0);
}
/**
 * B1: one of a bunker's mounted weapons, in the bunker's model space (drawn at the bunker's position as its own instance).
 * The whole gun is the turret part, turning about the bunker's centre like the sim's muzzle (data buildings.json
 * mounts[].muzzle, which turns with the aim around the hull centre), so the barrel tip is the shot origin. 0: heavy
 * machine gun on a post (front), 1: autocannon in a shielded cradle (right), 2: twin-tube AT launcher (left).
 */
function bunkerGun(m) {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.part = 1;
    if (m === 0) {
        b.set(STEEL, 0, 1);
        b.cyl(2.3, 3.7, 0, 0.12, 0.12, 0.5, 6, "y", true); // post
        b.set(GUN, 0, 1);
        b.box(2.45, 4.3, 0, 0.32, 0.17, 0.2); // receiver
        b.set(DARK, 0, 1);
        b.box(2.55, 4.42, 0, 0.05, 0.3, 0.42); // gun shield
        b.set(OLIVE, 0, 1);
        b.box(2.35, 4.2, 0.28, 0.14, 0.1, 0.09); // ammo box
        b.set(GUN, 0, 2);
        b.cyl(2.75, 4.3, 0, 0.07, 0.06, 1.75, 6, "x", false);
        b.set(DARK, 0, 2);
        b.cyl(4.35, 4.3, 0, 0.1, 0.1, 0.25, 6, "x");
    }
    else if (m === 1) {
        b.set(STEEL, 0, 1);
        b.cyl(1.4, 3.7, 2.2, 0.35, 0.3, 0.4, 8, "y", true); // ring
        b.set(P2, 1, 1);
        b.hull([[1.1, 4.05], [1.85, 4.05], [1.95, 4.45], [1.7, 4.75], [1.1, 4.75]], 0.45, 0.4, 2.2); // cradle (team tint)
        b.set(DARK, 0, 1);
        b.box(1.95, 4.4, 2.2, 0.08, 0.3, 0.4);
        b.set(GUN, 0, 2);
        b.cyl(2.0, 4.4, 2.2, 0.13, 0.11, 1.9, 8, "x", false);
        b.set(DARK, 0, 2);
        b.cyl(3.85, 4.4, 2.2, 0.18, 0.18, 0.35, 8, "x"); // muzzle brake
    }
    else {
        b.set(STEEL, 0, 1);
        b.cyl(1.6, 3.7, -2.2, 0.12, 0.12, 0.75, 6, "y", true); // post
        b.set(OLIVE, 1, 1);
        b.mirrored((sd) => b.cyl(1.3, 4.6 + sd * 0.17, -2.2, 0.15, 0.15, 2.25, 8, "x", true)); // twin tubes
        b.set(DARK, 0, 1);
        b.box(1.7, 4.6, -2.2, 0.14, 0.38, 0.22);
        b.set(HAZARD, 0, 1);
        b.box(3.4, 4.6, -2.2, 0.06, 0.36, 0.17);
    }
    b.part = 0;
    // designer playtest 15 Nov: the guns sit INSIDE the bunker at the firing slit (y 1.9), only the barrel tip
    // poking out at the wall (buildings.json mounts[].muzzle: HMG [5.3, 1.9, 0], autocannon [5.2, 1.9, 1.4], AT [5.2, 1.9, -1.4])
    const md = b.build([0, 0, 0], 0, 0, m === 2 ? 0.1 : 0.25);
    const [dx, dy, dz] = m === 0 ? [0.8, -2.4, 0] : m === 1 ? [1.2, -2.5, -0.8] : [1.65, -2.7, 0.8];
    const v = md.verts;
    let h = -Infinity, lo = Infinity, r = 0;
    for (let i = 0; i < v.length; i += exports.VERTEX_FLOATS) {
        v[i] += dx;
        v[i + 1] += dy;
        v[i + 2] += dz;
        h = Math.max(h, v[i + 1]);
        lo = Math.min(lo, v[i + 1]);
        r = Math.max(r, Math.hypot(v[i], v[i + 2]));
    }
    if (lo < Infinity) {
        md.height = h;
        md.minY = lo;
        md.midY = (lo + h) / 2;
        md.radius = r;
    }
    return md;
}
/** Barricade wall segment (fortification level 1): a 14 m tapered concrete block wall on a footing, block joints,
 * hazard panels, a team stripe, steel tank traps in front. */
function wall() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(CON2);
    b.hull([[-1.4, -0.5], [1.4, -0.5], [1.4, 0.4], [-1.4, 0.4]], 7.0, 7.0);
    b.set(CON);
    b.hull([[-1.0, 0.4], [1.0, 0.4], [0.55, 2.6], [-0.55, 2.6]], 6.9, 6.9);
    b.set(DARK, 0);
    for (const z of [-4.6, -2.3, 0, 2.3, 4.6])
        b.box(0, 1.5, z, 0.9, 1.05, 0.04);
    b.set(HAZARD, 0);
    for (const z of [-3.45, 3.45]) {
        b.quad([0.97, 0.7, z - 0.8], [0.97, 0.7, z + 0.8], [0.6, 1.3, z + 0.8], [0.6, 1.3, z - 0.8], [0, 1, z]);
        b.quad([-0.97, 0.7, z + 0.8], [-0.97, 0.7, z - 0.8], [-0.6, 1.3, z - 0.8], [-0.6, 1.3, z + 0.8], [0, 1, z]);
    }
    b.set([1, 1, 1], 2);
    b.box(0, 2.62, 0, 0.5, 0.04, 6.0);
    b.set(STEEL, 0);
    for (const z of [-5, -1.7, 1.7, 5]) {
        b.box(2.8, 0.5, z, 0.12, 0.12, 0.9);
        b.box(2.8, 0.5, z, 0.9, 0.12, 0.12);
        b.box(2.8, 0.5, z, 0.12, 0.9, 0.12);
    }
    G2(() => g2Wall(b));
    return b.build([0, 0, 0], 0, 0);
}
/** C6: Carrier: a long armoured personnel box (designer 20 Nov: on hover nacelles, no wheels) with a rear ramp and a small roof gun. P3: lofted with a sloped nose, fenders, hubs, doors, vision blocks. */
function carrier() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-3.9, hsec(0.55, 1.4, 2.38, 1.55, 1.72, 1.42, 0.25)],
        [3.0, hsec(0.5, 1.4, 2.38, 1.55, 1.75, 1.42, 0.25)],
        [4.05, hsec(0.7, 1.05, 1.52, 1.28, 1.45, 1.18, 0.1)],
    ], [2]);
    b.set(PANEL);
    b.quad([3.2, 2.25, -1.2], [3.28, 2.21, -1.2], [3.28, 2.21, 1.2], [3.2, 2.25, 1.2], [3.0, 0, 0]);
    b.quad([-1.9, 2.385, -1.2], [-1.82, 2.385, -1.2], [-1.82, 2.385, 1.2], [-1.9, 2.385, 1.2], [-1.9, 0, 0]);
    // designer 20 Nov: a hover APC, no wheels: long hover nacelles under the flanks with skirt plates and glow pads
    b.mirrored((s) => {
        nacelle(b, -3.75, 3.45, s * 1.62, 0.12, 0.92, 0.46, [-2.6, -0.9, 0.9, 2.6]);
        skirtPlates(b, -3.4, 3.1, s * 2.1, 0.28, 0.98, 4);
        glowStripe(b, -2.9, 2.6, 1.02, s * 1.9);
        b.set(STEEL, 0);
        b.cyl(-3.98, 0.95, s * 1.15, 0.22, 0.25, 0.3, 6, "x", false); // rear thrusters
        b.set([1, 1, 1], 3);
        b.disc(-3.98, 0.95, s * 1.15, 0.18, 6, "x", -1);
    });
    b.mirrored((s) => { b.set(P2); b.box(0, 1.25, s * 1.92, 3.6, 0.08, 0.3); }); // sponson ledges over the nacelles
    // rear ramp with a hinge, side doors, vision blocks, lamps, tow hook
    b.set(P3);
    b.box(-3.95, 1.2, 0, 0.08, 0.9, 1.2);
    b.set(DARK, 0);
    b.cyl(-4.0, 0.42, -1.1, 0.07, 0.07, 2.2, 5, "z", false);
    b.box(-4.05, 0.6, 0, 0.08, 0.1, 0.25);
    b.mirrored((s) => {
        b.set(PANEL);
        b.quad([-2.7, 1.47, s * 1.73], [-1.5, 1.47, s * 1.73], [-1.5, 2.0, s * 1.51], [-2.7, 2.0, s * 1.51], [-2.1, 1.7, 0]); // side door
        b.set(GLASS, 0);
        b.quad([3.25, 2.0, s * 0.25], [3.25, 2.0, s * 1.1], [3.55, 1.72, s * 1.1], [3.55, 1.72, s * 0.25], [2.5, 1.0, s * 0.6]); // vision blocks
        b.set([1, 1, 1], 2);
        b.disc(3.98, 1.25, s * 0.95, 0.1, 4, "x", 1);
    });
    b.set(OLIVE, 0);
    b.box(-2.6, 2.48, 0.85, 0.7, 0.1, 0.35); // roof stowage
    b.set(GUN, 0);
    b.disc(-1.2, 2.39, -0.75, 0.32, 6, "y", 1);
    b.disc(-2.4, 2.39, -0.75, 0.32, 6, "y", 1); // roof hatches
    b.set(DARK, 0);
    b.cyl(-3.4, 2.38, -1.2, 0.03, 0.02, 1.0, 4, "y", false); // antenna
    // C8 (QA4 bug 10): the driver sits under a raised cupola on the roof, where the data's driver zone is
    b.set(P2);
    b.cyl(0.15, 2.35, 0, 0.3, 0.28, 0.55, 8, "y", false, Math.PI / 8);
    cupola(b, 0.15, 2.9, 0.28, 0);
    // roof gun: a small chamfered mount with a mantlet and a barrel with a muzzle sleeve (muzzle at x 2.4)
    b.part = 1;
    b.set(P2, 1, 1);
    b.cyl(0.8, 2.38, 0, 0.5, 0.42, 0.42, 8, "y", false, Math.PI / 8);
    b.disc(0.8, 2.8, 0, 0.42, 8, "y", 1, Math.PI / 8);
    b.set(GUN, 0, 1);
    b.box(1.0, 2.6, 0, 0.14, 0.14, 0.18); // mantlet
    gunAutocannon(b, 2.4, 2.6, 0, 1.5, 1.05); // designer 20 Nov: a real autocannon
    b.part = 0;
    // bow machine gun in a ball mount on the glacis, between the vision blocks (carrier-hull-gun)
    b.set(DARK, 0);
    b.ball(3.47, 1.97, 0, 0.17, 0);
    gunMG(b, 4.35, 1.97, 0, 1.05, 1.2, false);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => b.box(1.05, 1.62, s * 1.715, 1.75, 0.08, 0.04));
    G2(() => g2Carrier(b));
    return b.build([0.8, 2.6, 0], 0.85, 0.1);
}
/** C6: Mule dropship: a fat fuselage with a cargo bay, stub wings and two rotor discs. P3: lofted, chamfered fuselage,
 * glass cockpit, door openings, rear ramp, engine pods with lit undersides, rotor hubs, a fixed chin gun, skids. */
/**
 * Frontline: the gunship. The Mule's fuselage, slimmer and lower, with no rotors: two rocket engines on the stub wing tips
 * (nacelles with glowing exhaust bells, the nozzles tilted down for lift), a lift rocket under the tail, twin-linked machine
 * guns under the nose and a minigun (six-barrel cluster) at each open side door.
 */
/** Graphics pass: the gunship's fuselage stations (x, right half-section from the bottom up). */
const GS = [
    [-4.7, hsec(1.0, 1.35, 1.8, 0.3, 0.45, 0.32, 0.1)],
    [-3.3, hsec(0.3, 1.0, 2.0, 0.9, 1.15, 0.85, 0.28)],
    [-1.2, hsec(0.0, 0.9, 2.05, 1.12, 1.35, 1.0, 0.3)],
    [1.1, hsec(0.0, 0.85, 1.95, 1.1, 1.3, 0.95, 0.3)],
    [2.5, hsec(0.12, 0.75, 1.5, 0.8, 0.98, 0.66, 0.2)],
    [3.6, hsec(0.3, 0.62, 1.0, 0.46, 0.6, 0.38, 0.12)],
    [4.15, hsec(0.42, 0.62, 0.84, 0.16, 0.26, 0.16, 0.05)],
];
/** The fuselage's half-section at x (interpolated between the stations). */
function gsSec(x) {
    let i = 0;
    while (i + 2 < GS.length && x > GS[i + 1][0])
        i++;
    const t = Math.max(0, Math.min(1, (x - GS[i][0]) / (GS[i + 1][0] - GS[i][0])));
    return GS[i][1].map((p, k) => [p[0] + (GS[i + 1][1][k][0] - p[0]) * t, p[1] + (GS[i + 1][1][k][1] - p[1]) * t]);
}
/** The fuselage's half-width at (x, y). */
function gsZ(x, y) {
    const S = gsSec(x);
    for (let k = 0; k + 1 < S.length; k++)
        if (y <= S[k + 1][0] || k + 2 === S.length) {
            const t = (y - S[k][0]) / (S[k + 1][0] - S[k][0] || 1);
            return S[k][1] + (S[k + 1][1] - S[k][1]) * t;
        }
    return 0;
}
/** Face quads on the fuselage's side (s: 1 right, -1 left) over x0..x1, y0..y1, split along the waist line where they cross it. */
function gsSide(x0, x1, y0, y1, s) {
    const m0 = gsSec(x0)[1][0], m1 = gsSec(x1)[1][0], out = [];
    const P = (x, y) => [x, y, s * gsZ(x, y)], ins = [(x0 + x1) / 2, (y0 + y1) / 2, 0];
    if (y0 < Math.min(m0, m1) && y1 > Math.max(m0, m1)) {
        out.push([[P(x0, y0), P(x1, y0), P(x1, m1), P(x0, m0)], ins]);
        out.push([[P(x0, m0), P(x1, m1), P(x1, y1), P(x0, y1)], ins]);
    }
    else
        out.push([[P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], ins]);
    return out;
}
const ROCKET = [1.0, 0.58, 0.18], ROCKET_CORE = [1.0, 0.86, 0.55];
const GS_NAC = { x0: -2.9, x1: -0.95, y: 1.3, z: 3.45 };
function gunship() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // Graphics pass: an attack VTOL. A narrow chamfered fuselage with a pointed nose, a long faceted canopy over a tandem
    // cockpit, a dorsal spine with shoulder intakes, swept stub wings behind the open gun doors carrying a rocket engine
    // each (exhaust bell aft, lift nozzle under), a slim tail boom with twin canted fins and a lift rocket under its root.
    b.set(P1);
    b.loft(GS, [2]);
    b.set(P2);
    b.loft([
        [-4.4, [[1.7, 0.3], [1.85, 0.26], [1.95, 0.14]]],
        [-3.0, [[1.9, 0.5], [2.15, 0.44], [2.28, 0.26]]],
        [-0.6, [[1.95, 0.62], [2.3, 0.56], [2.46, 0.32]]],
        [0.95, [[1.8, 0.82], [2.24, 0.63], [2.4, 0.3]]],
    ], [1]);
    b.set(GLASS, 0);
    b.loft([
        [0.9, [[1.75, 0.8], [2.2, 0.6], [2.36, 0.28]]],
        [1.7, [[1.62, 0.78], [2.16, 0.58], [2.32, 0.27]]],
        [2.6, [[1.3, 0.64], [1.78, 0.48], [1.92, 0.22]]],
        [3.5, [[0.95, 0.38], [1.18, 0.28], [1.26, 0.12]]],
    ]);
    b.set(P2);
    b.loft([[1.97, [[1.5, 0.77], [2.07, 0.58], [2.235, 0.27]]], [2.13, [[1.44, 0.745], [2.0, 0.56], [2.165, 0.26]]]]); // the hoop between the two seats
    // tail boom, twin canted fins, a ventral fin with the tail skid
    b.set(P2);
    b.loft([[-4.8, hsec(1.1, 1.4, 1.75, 0.26, 0.38, 0.28, 0.1)], [-6.5, hsec(1.42, 1.56, 1.74, 0.1, 0.16, 0.12, 0.04)]], [2]);
    b.set(P1);
    b.mirrored((s) => prism(b, [[-6.45, 1.68, s * 0.08], [-5.4, 1.68, s * 0.08], [-5.4, 1.68, s * 0.2], [-6.45, 1.68, s * 0.2]], [[-6.9, 2.95, s * 0.95], [-6.35, 2.95, s * 0.95], [-6.35, 2.95, s * 1.02], [-6.9, 2.95, s * 1.02]]));
    b.set(P3);
    prism(b, [[-6.4, 1.45, -0.05], [-5.5, 1.45, -0.05], [-5.5, 1.45, 0.05], [-6.4, 1.45, 0.05]], [[-6.5, 0.8, -0.03], [-6.15, 0.8, -0.03], [-6.15, 0.8, 0.03], [-6.5, 0.8, 0.03]]);
    b.mirrored((s) => {
        const N = GS_NAC, nz = s * N.z;
        // open side door (dark interior) with the minigun on its pintle: a receiver and a six-barrel cluster (muzzle z 1.85)
        b.set([0.08, 0.09, 0.09], 0);
        for (const Q of gsSide(-0.6, 0.95, 0.5, 1.5, s))
            decal(b, Q, 0.012);
        b.set(DARK, 0);
        rod(b, [0.65, 0.5, s * 1.3], [0.65, 0.86, s * 1.44], 0.05, 4);
        b.box(0.65, 0.89, s * 1.44, 0.1, 0.05, 0.1);
        gunTurned(b, () => gunMinigun(b, 0.75, 1.0, 0, 0.8, 1.0, 6), s * Math.PI / 2, 0.65, s * 1.1); // door minigun (tip z 1.85)
        // team stripe along the rear fuselage
        b.set([1, 1, 1], 2);
        for (const Q of gsSide(-3.1, -1.35, 1.2, 1.36, s))
            decal(b, Q, 0.03);
        // swept stub wing (slight anhedral) to the engine
        b.set(P2);
        prism(b, [[-2.75, 1.46, s * 1.05], [-0.75, 1.46, s * 1.05], [-0.75, 1.66, s * 1.05], [-2.75, 1.6, s * 1.05]], [[-2.55, 1.22, s * 3.1], [-1.0, 1.22, s * 3.1], [-1.0, 1.38, s * 3.1], [-2.55, 1.36, s * 3.1]]);
        // rocket engine: body, an armoured team-colour collar, a nose cone, the exhaust bell with its glow, a lift nozzle under
        b.set(STEEL, 0);
        b.cyl(N.x0, N.y, nz, 0.46, 0.44, N.x1 - N.x0, 10, "x", false);
        b.cyl(N.x1, N.y, nz, 0.44, 0.16, 0.6, 10, "x", true);
        b.set(P1);
        b.cyl(-2.45, N.y, nz, 0.52, 0.52, 0.95, 10, "x", true);
        b.set(DARK, 0);
        b.cyl(N.x0 - 0.65, N.y, nz, 0.58, 0.38, 0.65, 10, "x", false);
        b.set(ROCKET, 4);
        b.disc(N.x0 - 0.62, N.y, nz, 0.54, 10, "x", -1);
        b.set(ROCKET_CORE, 4);
        b.disc(N.x0 - 0.635, N.y, nz, 0.3, 8, "x", -1);
        b.set(DARK, 0);
        b.cyl(-1.7, 0.48, nz, 0.32, 0.24, 0.45, 8, "y", false);
        b.set(ROCKET, 4);
        b.disc(-1.7, 0.49, nz, 0.29, 8, "y", -1);
        // underwing rocket pod on a pylon
        b.set(DARK, 0);
        b.box(-1.75, 1.2, s * 2.1, 0.4, 0.12, 0.05);
        b.set(STEEL, 0);
        b.cyl(-2.45, 0.9, s * 2.1, 0.2, 0.27, 0.3, 8, "x", true);
        b.cyl(-2.15, 0.9, s * 2.1, 0.27, 0.27, 1.25, 8, "x", true);
        b.set(BLACK, 0);
        b.disc(-0.895, 0.9, s * 2.1, 0.22, 8, "x", 1);
        b.set(GUN, 0); // Frontline: seven rocket tube mouths on the pod's face
        for (let k = 0; k < 7; k++) {
            const a = k * Math.PI / 3, r = k === 6 ? 0 : 0.14;
            b.disc(-0.885, 0.9 + Math.sin(a) * r, s * 2.1 + Math.cos(a) * r, 0.05, 6, "x", 1);
        }
        // skid
        b.set(DARK, 0);
        b.box(0.15, -0.18, s * 1.0, 1.75, 0.05, 0.06);
        b.box(1.2, -0.02, s * 0.95, 0.05, 0.14, 0.05);
        b.box(-0.9, -0.02, s * 0.95, 0.05, 0.14, 0.05);
        // shoulder intake beside the spine
        b.set(STEEL, 0);
        b.loft([[-1.9, [[1.86, 0.1], [2.05, 0.14], [2.15, 0.08]]], [-0.9, [[1.8, 0.26], [2.1, 0.3], [2.3, 0.2]]], [0.55, [[1.74, 0.28], [2.1, 0.32], [2.32, 0.22]]]], [], s * 1.0);
        b.set(BLACK, 0);
        b.quad([0.556, 1.82, s * 0.78], [0.556, 1.82, s * 1.22], [0.556, 2.26, s * 1.18], [0.556, 2.26, s * 0.82], [0, 2, s]);
    });
    // (no tail lift rocket: the wing engines tilt to hover)
    // chin gun pod: twin-linked machine guns in jackets with flash hiders (MUZZLES.gunship: x 4.55), a sensor ball between
    b.set(GUN, 0);
    b.loft([[2.6, [[0.1, 0.3], [0.26, 0.5], [0.4, 0.4]]], [3.3, [[0.04, 0.44], [0.24, 0.56], [0.44, 0.46]]], [3.8, [[0.1, 0.34], [0.24, 0.46], [0.4, 0.36]]]]);
    for (const z of [0.35, -0.35]) // designer 20 Nov: jacketed machine guns out of the pod (tips x 4.55)
        gunMG(b, 4.55, 0.25, z, 1.1, 1.2, false);
    b.set(STEEL, 0);
    b.cyl(4.0, 0.42, 0, 0.2, 0.2, 0.12, 6, "y", false);
    b.set(GLASS, 0);
    b.ball(4.0, 0.34, 0, 0.2, 0);
    G2(() => g2Gunship(b));
    const m = b.build([0, 0, 0], 0, 0);
    // Frontline: the wing engines tilt (part 22, pitched about the wing spar at x -1.9, y 1.3 by the shader): every triangle
    // wholly in an engine's box (|z| past the wing root, aft of the wing's leading edge)
    const V = exports.VERTEX_FLOATS, inNac = (i) => Math.abs(m.verts[i + 2]) > 2.86 && m.verts[i] < 0.2 && m.verts[i] > -4.4 && m.verts[i + 1] > 0.1 && m.verts[i + 1] < 2.1;
    for (let i = 0; i < m.verts.length; i += 3 * V)
        if (inNac(i) && inNac(i + V) && inNac(i + 2 * V))
            for (let k = 0; k < 3; k++)
                m.verts[i + k * V + 9] = 22;
    return m;
}
/** Graphics pass: the gunship's near detail. */
function g2Gunship(b) {
    b.mirrored((s) => {
        const N = GS_NAC, nz = s * N.z;
        // canopy frame
        b.set(GUN, 0);
        const top = [[0.9, 2.36, 0.28], [1.7, 2.32, 0.27], [2.6, 1.92, 0.22], [3.5, 1.26, 0.12]], mid = [[0.9, 2.2, 0.6], [1.7, 2.16, 0.58], [2.6, 1.78, 0.48], [3.5, 1.18, 0.28]], sill = [[0.9, 1.75, 0.8], [1.7, 1.62, 0.78], [2.6, 1.3, 0.64], [3.5, 0.95, 0.38]];
        for (const L of [top, mid, sill])
            for (let i = 0; i + 1 < L.length; i++)
                rod(b, [L[i][0], L[i][1], s * L[i][2]], [L[i + 1][0], L[i + 1][1], s * L[i + 1][2]], 0.028, 3);
        for (const i of [1, 2])
            rod(b, [sill[i][0], sill[i][1], s * sill[i][2]], [mid[i][0], mid[i][1], s * mid[i][2]], 0.028, 3);
        rod(b, [3.5, 0.95, s * 0.38], [3.5, 1.26, s * 0.12], 0.028, 3);
        // door: frame, the slid-back door leaf with a window, a top rail, sill chevrons, a cabin lamp, the ammunition box
        b.set(GUN, 0);
        const zd = (x, y) => s * (gsZ(x, y) + 0.02);
        rod(b, [-2.2, 1.56, zd(-2.2, 1.56)], [1.0, 1.56, zd(1.0, 1.56)], 0.035, 3);
        rod(b, [-0.6, 0.5, zd(-0.6, 0.5)], [-0.6, 0.88, zd(-0.6, 0.88)], 0.03, 3);
        rod(b, [-0.6, 0.88, zd(-0.6, 0.88)], [-0.6, 1.5, zd(-0.6, 1.5)], 0.03, 3);
        rod(b, [0.95, 0.5, zd(0.95, 0.5)], [0.95, 0.86, zd(0.95, 0.86)], 0.03, 3);
        rod(b, [0.95, 0.86, zd(0.95, 0.86)], [0.95, 1.5, zd(0.95, 1.5)], 0.03, 3);
        b.set(P2, 1);
        for (const Q of gsSide(-2.05, -0.68, 0.55, 1.46, s))
            panel(b, Q, 0.05, 0.04);
        b.set(GLASS, 0);
        for (const Q of gsSide(-1.7, -1.05, 1.02, 1.36, s))
            decal(b, Q, 0.065);
        for (const Q of gsSide(-0.6, 0.95, 0.34, 0.48, s))
            chevrons(b, Q, 6);
        b.set(AMBER, 4);
        for (const Q of gsSide(-0.3, 0.3, 1.38, 1.46, s))
            decal(b, Q, 0.02);
        b.set(OLIVE, 0);
        b.box(0.3, 0.68, s * 1.3, 0.16, 0.14, 0.1);
        b.set(DARK, 0);
        rod(b, [0.36, 0.8, s * 1.32], [0.6, 1.0, s * 1.3], 0.04, 3);
        rod(b, [0.6, 1.08, s * 1.2], [0.7, 1.08, s * 1.2], 0.02, 3); // spade grips
        // cockpit armour, seams, markings, a step
        b.set(P2, 1);
        for (const Q of gsSide(1.3, 2.35, 0.92, 1.3, s))
            panel(b, Q, 0.05, 0.08);
        b.set(GUN, 0);
        bolts(b, [1.4, 1.0, s * (gsZ(1.4, 1.0) + 0.05)], [2.25, 1.0, s * (gsZ(2.25, 1.0) + 0.05)], 4, [0, 0.3, s], 0.04);
        b.set(PANEL, 1);
        for (const x of [-2.5, 1.12, 2.9])
            for (const Q of gsSide(x, x + 0.05, 0.2, x > 2 ? 0.95 : 1.7, s))
                decal(b, Q, 0.014);
        for (const Q of gsSide(-3.0, -2.25, 0.55, 0.86, s))
            markings(b, Q);
        b.set(HAZARD, 0);
        for (const Q of gsSide(2.95, 3.4, 0.7, 0.8, s))
            decal(b, Q, 0.016);
        // intake: lip and grille
        grille(b, [[[0.56, 1.84, s * 0.8], [0.56, 1.84, s * 1.2], [0.56, 2.24, s * 1.16], [0.56, 2.24, s * 0.84]], [0, 2, s]], 3);
        b.set(HAZARD, 0);
        b.loft([[0.38, [[1.735, 0.285], [2.1, 0.325], [2.325, 0.225]]], [0.46, [[1.735, 0.285], [2.1, 0.325], [2.325, 0.225]]]], [], s * 1.0);
        // wing: a team flash on top, a brace, a fence
        b.set([1, 1, 1], 2);
        b.quad([-1.9, 1.565, s * 1.6], [-1.3, 1.585, s * 1.6], [-1.42, 1.48, s * 2.5], [-1.95, 1.465, s * 2.5], [-1.6, 0, s * 2]);
        b.set(DARK, 0);
        rod(b, [-1.7, 0.7, s * 1.25], [-1.7, 1.3, s * 2.1], 0.04, 4);
        // engine: bolt ring and hazard band on the collar, a throat ring, struts on the bell, fuel line, nav beacon
        b.set(HAZARD, 0);
        b.cyl(N.x0 + 0.02, N.y, nz, 0.5, 0.5, 0.14, 10, "x", false);
        b.set(GUN, 0);
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + 0.31;
            b.box(-1.62, N.y + Math.cos(a) * 0.5, nz + Math.sin(a) * 0.5, 0.04, 0.04, 0.04);
        }
        b.set(PANEL, 1);
        b.cyl(-2.0, N.y, nz, 0.525, 0.525, 0.05, 10, "x", false);
        b.set(STEEL, 0);
        b.cyl(N.x0 - 0.68, N.y, nz, 0.6, 0.6, 0.07, 10, "x", false);
        b.set(BLACK, 0);
        b.cyl(N.x1 + 0.6, N.y, nz, 0.16, 0.02, 0.22, 6, "x", false);
        b.set(DARK, 0);
        rod(b, [-2.6, N.y + 0.47, nz], [-1.0, N.y + 0.45, nz], 0.035, 3);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-1.25, N.y, nz + s * 0.46, 0.06, 0.05, 0.03);
        b.set(STEEL, 0);
        b.cyl(-1.7, 0.9, nz, 0.26, 0.3, 0.1, 8, "y", false);
        // rocket pod: tube mouths, bands
        b.set(GUN, 0);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            b.disc(-0.89, 0.9 + Math.cos(a) * 0.13, s * 2.1 + Math.sin(a) * 0.13, 0.05, 5, "x", 1);
        }
        b.disc(-0.89, 0.9, s * 2.1, 0.05, 5, "x", 1);
        b.set(HAZARD, 0);
        b.cyl(-1.15, 0.9, s * 2.1, 0.275, 0.275, 0.08, 8, "x", false);
        // fin: team flash, a tip beacon
        const F = [[[-6.45, 1.68, s * 0.2], [-5.4, 1.68, s * 0.2], [-6.35, 2.95, s * 1.02], [-6.9, 2.95, s * 1.02]], [-6.2, 2.3, 0]];
        b.set([1, 1, 1], 2);
        decal(b, qsub(F, 0.15, 0.85, 0.55, 0.75), 0.012);
        b.set(HAZARD, 0);
        decal(b, qsub(F, 0.0, 1.0, 0.92, 1.0), 0.012);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-6.62, 3.0, s * 0.985, 0.05, 0.05, 0.04);
        // skid: an upturned toe, cross tubes, a step
        b.set(DARK, 0);
        rod(b, [1.9, -0.18, s * 1.0], [2.3, 0.02, s * 1.0], 0.05, 4);
        rod(b, [1.2, 0.1, s * 0.6], [1.2, -0.14, s * 0.95], 0.04, 3);
        rod(b, [-0.9, 0.1, s * 0.6], [-0.9, -0.14, s * 0.95], 0.04, 3);
        // spine: louvres
        b.set(BLACK, 0);
        for (const x of [-2.6, -2.25, -1.9])
            b.quad([x, 2.02, s * 0.5], [x + 0.2, 2.03, s * 0.505], [x + 0.2, 2.2, s * 0.44], [x, 2.19, s * 0.435], [x, 2, 0]);
    });
    // nose: pitot, sensor eye, gun pod bolts; spine: aerials, a beacon; tail: lamp, the skid shoe; belly lamp
    b.set(GUN, 0);
    rod(b, [4.1, 0.78, 0.1], [4.65, 0.78, 0.1], 0.015, 3);
    b.set([1, 1, 1], 2);
    b.box(4.19, 0.33, 0, 0.02, 0.05, 0.07);
    b.set(BLACK, 0);
    for (const z of [0.35, -0.35])
        b.disc(4.555, 0.25, z, 0.04, 5, "x", 1);
    b.set(P3, 1);
    b.hull([[-0.9, 2.44], [-0.2, 2.44], [-0.55, 2.9], [-0.75, 2.9]], 0.025, 0.02);
    whip(b, -3.4, 2.2, 0, 1.2);
    beacon(b, -1.6, 2.4, 0, RED, 0.07);
    b.set(DARK, 0); // Frontline: no lit tail lamp (read as an engine at the tail)
    b.disc(-6.51, 1.6, 0, 0.07, 5, "x", -1);
    b.disc(2.2, 0.09, 0, 0.12, 6, "y", -1);
    b.set(GUN, 0);
    b.box(-6.35, 0.77, 0, 0.2, 0.03, 0.06);
    // lift rocket: a gimbal ring; cockpit: seat backs showing through the glass are left to the glass colour
    b.set(STEEL, 0);
    b.set(HAZARD, 0);
}
function dropship() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-4.0, hsec(0.6, 1.2, 1.9, 0.9, 1.1, 0.9, 0.2)],
        [-3.2, hsec(0.0, 1.0, 2.0, 1.3, 1.45, 1.15, 0.3)],
        [2.4, hsec(0.0, 0.9, 1.85, 1.3, 1.45, 1.1, 0.3)],
        [3.85, hsec(0.4, 0.7, 1.05, 0.6, 0.75, 0.5, 0.12)],
        [4.2, hsec(0.52, 0.68, 0.88, 0.28, 0.36, 0.22, 0.06)],
    ], [2]);
    b.set(GLASS, 0);
    b.loft([[2.35, [[1.2, 1.12], [1.65, 0.95], [1.85, 0.6]]], [3.2, [[0.95, 0.75], [1.2, 0.6], [1.3, 0.3]]]]);
    b.set(PANEL);
    b.quad([-0.3, 2.005, -0.9], [-0.22, 2.005, -0.9], [-0.22, 2.005, 0.9], [-0.3, 2.005, 0.9], [0, 0, 0]);
    b.quad([-4.01, 0.7, -0.7], [-4.01, 0.7, 0.7], [-4.01, 1.75, 0.7], [-4.01, 1.75, -0.7], [0, 1, 0]); // rear ramp outline
    b.mirrored((s) => {
        b.set([0.08, 0.09, 0.09], 0);
        b.quad([-0.7, 0.55, s * 1.46], [0.7, 0.55, s * 1.46], [0.7, 1.55, s * 1.39], [-0.7, 1.55, s * 1.39], [0, 1, 0]); // door opening
        gunTurned(b, () => gunMG(b, 0.55, 1.0, 0, 0.75, 0.85), s * Math.PI / 2, 0.3, s * 1.3); // door gun on its pintle (tip z 1.85)
        b.set(GUN, 0);
        b.box(0.3, 0.86, s * 1.5, 0.03, 0.08, 0.03);
        b.set([1, 1, 1], 2);
        b.box(-1.0, 1.0, s * 1.45, 1.8, 0.12, 0.04); // team stripe
        b.set(DARK, 0);
        b.box(0.2, -0.2, s * 1.0, 1.8, 0.05, 0.06);
        b.box(0.2, -0.05, s * 1.0, 0.05, 0.15, 0.05); // skid
        b.set([1, 1, 1], 2);
        b.disc(3.7, 0.85, s * 0.45, 0.08, 4, "x", 1);
    });
    b.set(P2);
    b.hull([[-1.2, 1.32], [0.2, 1.3], [0.5, 1.38], [0.2, 1.48], [-1.2, 1.46]], 3.3, 3.3); // stub wings (airfoil section)
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-0.4, 1.3, s * 3.4, 0.42, 0.36, 1.0, 8, "y", false);
        b.disc(-0.4, 2.3, s * 3.4, 0.36, 8, "y", 1);
        b.set([1, 1, 1], 3);
        b.disc(-0.4, 1.29, s * 3.4, 0.36, 8, "y", -1);
        // F3: the rotor disc is the blur disc (translucent, by spin) and the hub turns; the far mesh gets three plain blades
        const rr = s > 0 ? 0 : 1;
        b.set(DARK, 0, 14 + rr);
        b.disc(-0.4, 2.45, s * 3.4, 2.4, 14, "y", 1);
        b.disc(-0.4, 2.44, s * 3.4, 2.4, 14, "y", -1); // rotor disc
        b.set(GUN, 0, 10 + rr);
        b.cyl(-0.4, 2.3, s * 3.4, 0.16, 0.12, 0.3, 6, "y", false); // hub
        if (LO)
            for (let i = 0; i < 3; i++) {
                const a = i * 2.094 + (s > 0 ? 0.3 : 1.3);
                b.box(-0.4 + Math.cos(a) * 1.25, 2.47, s * 3.4 + Math.sin(a) * 1.25, Math.abs(Math.cos(a)) * 1.1 + 0.08, 0.025, Math.abs(Math.sin(a)) * 1.1 + 0.08);
            }
        b.set(GUN, 0, 0);
    });
    b.set(GUN, 0);
    b.ball(3.55, 0.25, 0, 0.26, 0);
    gunMinigun(b, 4.5, 0.2, 0, 0.95, 1.0, 3); // chin gun (designer 20 Nov: a rotary gun, not a stick)
    G2(() => g2Mule(b));
    G2(() => g3Mule(b));
    const m = b.build([0, 0, 0], 0, 0);
    m.rotors = [[-0.4, 2.45, 3.4, 1], [-0.4, 2.45, -3.4, -1]]; // F3
    return m;
}
/**
 * Ruling 108 (designer 15 Nov: "transform the bike to a scout"): the Dart Scout, an enclosed low hover scout after
 * Battlezone's Razor. A flat arrowhead hull with chamfered edges, a raised glass canopy over the driver (the light-class
 * driver zone, the long rifle's target), two outboard engine pods with lit thrust nozzles (the boost), team stripes,
 * a twin minigun in the nose and a Shadower missile rail on the spine.
 */
function scout() {
    // designer 20 Nov ("do another pass on the scout, it's pretty rough"): a sleek arrowhead hull lofted through six
    // stations, faired engine nacelles joined by swept strakes, a teardrop canopy, cheek gun housings and the Shadower
    // on a spine rail behind the canopy. Same footprint (x -2.6..3.0, half-width 1.75); minigun muzzles at x 2.95.
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-2.45, hsec(0.42, 0.6, 0.88, 0.62, 0.74, 0.56, 0.12)],
        [-1.9, hsec(0.32, 0.58, 1.0, 0.8, 0.94, 0.72, 0.16)],
        [0.6, hsec(0.3, 0.56, 1.02, 0.8, 0.93, 0.68, 0.18)],
        [1.9, hsec(0.34, 0.56, 0.86, 0.6, 0.7, 0.46, 0.12)],
        [2.7, hsec(0.45, 0.58, 0.7, 0.28, 0.34, 0.2, 0.06)],
        [3.05, hsec(0.54, 0.6, 0.64, 0.05, 0.07, 0.04, 0.02)],
    ], [2]);
    // the canopy collar and a teardrop glass canopy over the driver
    b.set(P2);
    b.hull([[-1.0, 0.98], [1.75, 0.9], [1.3, 1.08], [-0.85, 1.12]], 0.5, 0.42);
    b.set(GLASS, 0);
    b.loft([
        [-0.8, [[1.05, 0.3], [1.2, 0.25], [1.27, 0.09]]],
        [0.15, [[1.05, 0.42], [1.38, 0.35], [1.52, 0.13]]],
        [0.95, [[1.03, 0.4], [1.24, 0.3], [1.34, 0.11]]],
        [1.62, [[0.98, 0.18], [1.03, 0.11], [1.05, 0.04]]],
    ]);
    b.mirrored((s) => {
        // engine nacelles: lofted, an intake at the front, a lit nozzle with a petal ring at the back
        b.set(P3);
        b.loft([
            [-2.62, [[0.42, 0.12], [0.52, 0.26], [0.8, 0.26], [0.9, 0.12]]],
            [-2.3, [[0.34, 0.14], [0.46, 0.33], [0.86, 0.33], [0.98, 0.14]]],
            [0.1, [[0.34, 0.14], [0.46, 0.33], [0.86, 0.33], [0.98, 0.14]]],
            [0.6, [[0.4, 0.12], [0.5, 0.29], [0.82, 0.29], [0.92, 0.12]]],
        ], [1], s * 1.38);
        b.set(BLACK, 0);
        b.disc(0.61, 0.66, s * 1.38, 0.24, 8, "x", 1, Math.PI / 8); // intake
        b.set(STEEL, 0);
        b.cyl(-2.9, 0.66, s * 1.38, 0.2, 0.27, 0.3, 8, "x", false, Math.PI / 8); // nozzle petals
        b.set([1, 1, 1], 3);
        b.disc(-2.86, 0.66, s * 1.38, 0.19, 8, "x", -1, Math.PI / 8); // thrust glow (the boost)
        b.disc(-1.55, 0.33, s * 1.38, 0.2, 6, "y", -1);
        b.disc(-0.25, 0.33, s * 1.38, 0.2, 6, "y", -1); // hover plates
        // swept strakes from the hull to the nacelles (thin plates, both faces)
        b.set(P2);
        const st = [[1.1, 0.63, s * 0.78], [-0.4, 0.68, s * 1.12], [-2.05, 0.68, s * 1.12], [-1.95, 0.6, s * 0.78]];
        b.poly(st, [0, -1, s]);
        b.poly(st.map(([x, y, z]) => [x, y - 0.06, z]), [0, 2, s]);
        b.poly([st[0], st[1], [st[1][0], st[1][1] - 0.06, st[1][2]], [st[0][0], st[0][1] - 0.06, st[0][2]]], [0, 0.6, 0]);
        // canted tail fins on the nacelles
        b.set(P2);
        b.hull([[-2.55, 0.95], [-1.55, 0.95], [-2.15, 1.72], [-2.58, 1.74]], 0.05, 0.03, s * 1.4);
        glowStripe(b, -2.1, 0.3, 0.66, s * 1.73, 0.08); // team stripe on the nacelle's outer side
        // cheek gun housings, the minigun barrels run out to the muzzle at x 2.95
        b.set(P3);
        b.hull([[1.0, 0.84], [2.15, 0.82], [2.3, 0.94], [2.1, 1.07], [1.1, 1.08]], 0.12, 0.1, s * 0.36);
        gunMinigun(b, 2.95, 0.95, s * 0.36, 0.95, 0.85, 3); // designer 20 Nov: rotary guns out of the housings
    });
    // the Shadower on a rail on the hull's right shoulder, beside the canopy and ahead of the strake (designer 20 Nov: on
    // the spine it looked like it fired into the cockpit)
    b.set(DARK, 0);
    b.box(0.3, 0.95, 0.62, 0.55, 0.06, 0.07); // launch rail on the hull's right shoulder
    b.set(OLIVE, 0);
    b.cyl(-0.3, 1.09, 0.62, 0.11, 0.11, 1.3, 6, "x");
    b.set(HAZARD, 0);
    b.cyl(1.0, 1.09, 0.62, 0.11, 0.015, 0.24, 6, "x", false); // seeker head
    b.set([1, 1, 1], 3);
    b.disc(-2.47, 0.65, 0, 0.16, 6, "x", -1); // centre thruster
    b.disc(1.1, 0.29, 0, 0.22, 6, "y", -1); // nose hover plate
    b.set([1, 1, 1], 2);
    b.disc(3.0, 0.6, 0, 0.05, 4, "x", 1); // nose light
    G2(() => g2Scout(b));
    return b.build([0, 0, 0], 0.9, 0.12);
}
// ---------------------------------------------------------------- Frontline: the Skimmer (hover bike) and the Kestrel (interceptor)
const SK_ENG = [0.5, 0.92, 1.0], SK_CORE = [0.88, 1.0, 1.0];
/** Skimmer: the driver's eye inside the canopy (COCKPITS.skimmer) and the twin chin guns' tips (MUZZLES.skimmer). */
const SK_EYE = [-0.15, 1.27, 0];
const SK_GUN = { x: 2.3, y: 0.4, z: 0.16 };
/** A point of the skimmer's flat canopy side pane (x -0.55..0.2; v 0 at the sill, 1 at the shoulder) on side s. */
const skPane = (x, v, s) => [x, 0.9 + 0.43 * v, s * (0.3 - 0.06 * v)];
/** A point of the skimmer's flat upper hull side (x -1.2..0.3; v 0 at the waist, 1 at the deck chamfer) on side s. */
const skSide = (x, v, s) => [x, 0.6 + 0.3 * v, s * (0.4 - 0.08 * v)];
/**
 * Frontline: the Skimmer, a one-seat racing hover bike under a closed canopy. A slim lofted fuselage tapering to a
 * needle nose, a long teardrop canopy the rider sits inside (his silhouette shows through the side panes), a lift pod
 * low on each side (two lit lift nozzles under each, a small thrust nozzle aft), swept anhedral winglets at the nose,
 * a vectored exhaust with two paddles at the tail and twin light guns under the chin (tips at SK_GUN).
 */
function skimmer() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-1.95, hsec(0.5, 0.68, 0.9, 0.14, 0.22, 0.16, 0.05)],
        [-1.2, hsec(0.36, 0.6, 1.0, 0.26, 0.4, 0.32, 0.1)],
        [0.3, hsec(0.3, 0.6, 1.0, 0.28, 0.4, 0.32, 0.1)],
        [1.3, hsec(0.36, 0.58, 0.86, 0.2, 0.3, 0.2, 0.07)],
        [1.95, hsec(0.48, 0.58, 0.68, 0.08, 0.12, 0.07, 0.03)],
        [2.25, hsec(0.55, 0.59, 0.63, 0.02, 0.035, 0.02, 0.01)],
    ], [2]);
    // the teardrop canopy: its middle bay (x -0.55..0.2) is prismatic, so the side panes there are flat
    b.set(GLASS, 0);
    b.loft([
        [-1.25, [[0.94, 0.2], [1.06, 0.15], [1.1, 0.05]]],
        [-0.55, [[0.9, 0.3], [1.33, 0.24], [1.47, 0.09]]],
        [0.2, [[0.9, 0.3], [1.33, 0.24], [1.47, 0.09]]],
        [0.9, [[0.82, 0.25], [1.16, 0.2], [1.25, 0.07]]],
        [1.5, [[0.74, 0.13], [0.85, 0.08], [0.87, 0.03]]],
    ]);
    // dorsal fairing and fin behind the canopy, a chin fairing over the gun breeches
    b.set(P2);
    b.hull([[-1.93, 0.88], [-1.15, 0.98], [-1.2, 1.12], [-1.55, 1.42], [-1.9, 1.45]], 0.04, 0.02);
    b.set(P3);
    b.hull([[1.0, 0.27], [1.72, 0.31], [1.86, 0.4], [1.72, 0.47], [1.0, 0.47]], 0.25, 0.22);
    b.set([1, 1, 1], 2);
    b.box(-1.66, 1.3, 0, 0.13, 0.045, 0.036); // fin flash (through both faces)
    b.mirrored((s) => {
        const pz = s * 0.5;
        // the rider seen through the side pane: torso leaning into the controls, helmet, lit visor
        b.set([0.11, 0.15, 0.18], 0);
        const sil = (pts, lift) => b.poly(pts.map(([x, v]) => { const p = skPane(x, v, s); return [p[0], p[1] + 0.14 * lift, p[2] + s * lift]; }), [0, 1.1, 0]);
        sil([[-0.5, 0.03], [-0.08, 0.03], [0.02, 0.2], [-0.1, 0.5], [-0.3, 0.56], [-0.46, 0.4]], 0.014); // torso
        sil([[-0.02, 0.22], [0.17, 0.3], [0.17, 0.38], [-0.06, 0.4]], 0.014); // forearm to the bars
        sil([[-0.31, 0.6], [-0.2, 0.52], [-0.07, 0.6], [-0.05, 0.8], [-0.14, 0.93], [-0.27, 0.9]], 0.014); // helmet
        b.set([1, 1, 1], 2);
        sil([[-0.1, 0.68], [-0.045, 0.68], [-0.045, 0.79], [-0.1, 0.79]], 0.03); // visor
        // lift pod: lofted, a dark intake, a thrust nozzle aft, two lit lift nozzles underneath
        b.set(P3);
        b.loft([
            [-1.75, [[0.34, 0.05], [0.38, 0.1], [0.52, 0.1], [0.56, 0.05]]],
            [-1.45, [[0.26, 0.08], [0.33, 0.15], [0.52, 0.15], [0.59, 0.08]]],
            [0.35, [[0.26, 0.08], [0.33, 0.15], [0.52, 0.15], [0.59, 0.08]]],
            [0.8, [[0.34, 0.04], [0.38, 0.09], [0.5, 0.09], [0.54, 0.04]]],
        ], [0, 2], pz);
        b.set(BLACK, 0);
        b.disc(0.812, 0.44, pz, 0.075, 6, "x", 1);
        b.set(STEEL, 0);
        b.cyl(-1.95, 0.45, pz, 0.1, 0.075, 0.22, 6, "x", false);
        b.set(SK_ENG, 4);
        b.disc(-1.9, 0.45, pz, 0.085, 6, "x", -1);
        for (const x of [-1.05, -0.05]) {
            b.set(STEEL, 0);
            b.cyl(x, 0.19, pz, 0.1, 0.085, 0.09, 8, "y", false);
            b.set(SK_ENG, 4);
            b.disc(x, 0.215, pz, 0.09, 8, "y", -1);
            b.set(SK_CORE, 4);
            b.disc(x, 0.2, pz, 0.045, 6, "y", -1);
        }
        // pod strake to the hull, a canted fin on the pod's tail, the team stripe on its outer face
        b.set(P2);
        b.hull([[-1.35, 0.5], [0.55, 0.5], [0.2, 0.58], [-1.25, 0.58]], 0.09, 0.09, s * 0.36);
        prism(b, [[-1.7, 0.56, pz - 0.03], [-1.0, 0.56, pz - 0.03], [-1.0, 0.56, pz + 0.03], [-1.7, 0.56, pz + 0.03]], [[-1.85, 1.0, pz + s * 0.1 - 0.012], [-1.5, 1.0, pz + s * 0.1 - 0.012], [-1.5, 1.0, pz + s * 0.1 + 0.012], [-1.85, 1.0, pz + s * 0.1 + 0.012]]);
        b.set([1, 1, 1], 2);
        decal(b, qz(s * 0.65, -1.3, 0.25, 0.39, 0.47, s), 0.012);
        decal(b, [[skSide(-0.55, 0.5, s), skSide(0.25, 0.5, s), skSide(0.25, 0.78, s), skSide(-0.55, 0.78, s)], [0, 0.7, 0]], 0.012); // hull stripe
        // forward winglet: swept, anhedral, a hazard tip plate
        b.set(P2);
        prism(b, [[1.78, 0.57, s * 0.16], [1.05, 0.55, s * 0.16], [1.05, 0.62, s * 0.16], [1.6, 0.63, s * 0.16]], [[1.22, 0.49, s * 0.64], [0.92, 0.49, s * 0.64], [0.92, 0.52, s * 0.64], [1.2, 0.52, s * 0.64]]);
        b.set(HAZARD, 0);
        b.box(1.06, 0.505, s * 0.645, 0.17, 0.04, 0.012);
        // light gun under the chin
        gunMG(b, SK_GUN.x, SK_GUN.y, s * SK_GUN.z, 0.95, 0.8, false);
    });
    // vectored exhaust: a bell, a dark lip, the lit core and two thrust paddles
    b.set(STEEL, 0);
    b.cyl(-2.2, 0.7, 0, 0.2, 0.165, 0.28, 8, "x", false, Math.PI / 8);
    b.set(DARK, 0);
    b.cyl(-2.24, 0.7, 0, 0.215, 0.2, 0.06, 8, "x", false, Math.PI / 8);
    b.set(SK_ENG, 4);
    b.disc(-2.1, 0.7, 0, 0.175, 8, "x", -1, Math.PI / 8);
    b.set(SK_CORE, 4);
    b.disc(-2.12, 0.7, 0, 0.09, 6, "x", -1);
    b.set(GUN, 0);
    b.hull([[-1.97, 0.9], [-2.36, 0.83], [-2.36, 0.86], [-1.97, 0.945]], 0.13, 0.11);
    b.hull([[-1.97, 0.5], [-2.36, 0.57], [-2.36, 0.54], [-1.97, 0.455]], 0.11, 0.13);
    // nose lift nozzle and running light
    b.set(STEEL, 0);
    b.cyl(0.75, 0.25, 0, 0.15, 0.13, 0.1, 8, "y", false);
    b.set(SK_ENG, 4);
    b.disc(0.75, 0.275, 0, 0.135, 8, "y", -1);
    b.set([1, 1, 1], 2);
    b.disc(2.255, 0.59, 0, 0.03, 4, "x", 1);
    G2(() => g2Skimmer(b));
    return b.build([0, 0, 0], 0.6, 0.14);
}
/** The Skimmer's near detail: canopy frame, panel lines, vents, lamps, hazard marks. */
function g2Skimmer(b) {
    b.mirrored((s) => {
        const pz = s * 0.5;
        // canopy sill and the hoop behind the rider (nothing ahead of his eye)
        b.set(DARK, 0);
        const sill = [[-1.25, 0.94, 0.2], [-0.55, 0.9, 0.3], [0.2, 0.9, 0.3], [0.9, 0.82, 0.25], [1.5, 0.74, 0.13]];
        for (let i = 0; i + 1 < sill.length; i++)
            rod(b, [sill[i][0], sill[i][1], s * (sill[i][2] + 0.012)], [sill[i + 1][0], sill[i + 1][1], s * (sill[i + 1][2] + 0.012)], 0.02, 4);
        const hoop = [[0.9, 0.3], [1.33, 0.24], [1.47, 0.09], [1.485, 0]];
        for (let i = 0; i + 1 < hoop.length; i++)
            rod(b, [-0.55, hoop[i][0] + 0.01, s * (hoop[i][1] + 0.01)], [-0.55, hoop[i + 1][0] + 0.01, s * (hoop[i + 1][1] + 0.01)], 0.02, 4);
        // hull side: a cooling grille aft, panel seams, stencil marks under the stripe
        const Q = (x0, x1, v0, v1) => [[skSide(x0, v0, s), skSide(x1, v0, s), skSide(x1, v1, s), skSide(x0, v1, s)], [0, 0.7, 0]];
        grille(b, Q(-1.12, -0.74, 0.2, 0.8), 4);
        b.set(PANEL);
        const nrm = [0, 0.08, s * 0.3];
        seam(b, skSide(-0.64, 0.04, s), skSide(-0.64, 0.96, s), nrm, 0.03);
        seam(b, skSide(0.28, 0.04, s), skSide(0.28, 0.96, s), nrm, 0.03);
        b.set(MARK, 0);
        decal(b, Q(-0.5, -0.28, 0.14, 0.34), 0.012);
        b.set(BLACK, 0);
        decal(b, Q(-0.22, 0.2, 0.2, 0.28), 0.012);
        // pods: hazard chevrons on the top, an access plate, tail lamp on the fin
        chevrons(b, qy(0.59, -0.75, -0.25, pz - 0.07, pz + 0.07, 1), 3);
        b.set(PANEL);
        decal(b, qz(s * 0.65, -1.42, -1.34, 0.34, 0.51, s), 0.012);
        decal(b, qz(s * 0.65, 0.29, 0.34, 0.34, 0.51, s), 0.012);
        b.set(RED, 4);
        b.box(-1.86, 0.93, pz + s * 0.1, 0.02, 0.05, 0.02);
        // gun: hazard collar on the chin fairing
        b.set(HAZARD, 0);
        b.box(1.5, 0.3, s * SK_GUN.z, 0.03, 0.018, 0.07);
    });
    whip(b, -1.05, 1.0, -0.14, 0.42);
    b.set(DARK, 0);
    rod(b, [-1.25, 1.115, 0], [-0.55, 1.485, 0], 0.02, 4); // canopy spine behind the hoop
}
const KS_WHITE = [0.9, 0.9, 0.86], KS_LENS = [1.0, 0.42, 0.12];
/** Kestrel: pilot eye (COCKPITS.kestrel), the outer underwing missiles and the nose cannon tip (MUZZLES.kestrel). */
const KS_EYE = [2.1, 1.46, 0];
const KS_MSL = { x0: -3.0, len: 2.0, tip: -1.0, y: 0.45, z: 2.9 }; // tip = x0 + len
const KS_GUN = [4.7, 0.66, 0.37];
const KS_NZ = 0.62; // engine nacelle centre line
/** An air-to-air missile along +x from x0 (tip at x0 + len): white body, coloured seeker, cruciform fins and canards. */
function ksMissile(b, x0, y, z, len, tip) {
    b.set(KS_WHITE, 0);
    b.cyl(x0, y, z, 0.075, 0.075, len - 0.32, 6, "x", false);
    b.set(tip, 0);
    b.cyl(x0 + len - 0.32, y, z, 0.075, 0.012, 0.32, 6, "x", true);
    b.set(DARK, 0);
    b.disc(x0, y, z, 0.075, 6, "x", -1);
    b.set(P3, 0);
    b.box(x0 + 0.17, y, z, 0.15, 0.2, 0.01);
    b.box(x0 + 0.17, y, z, 0.15, 0.01, 0.2);
    b.set(tip, 0);
    b.box(x0 + len - 0.55, y, z, 0.05, 0.14, 0.008);
    b.box(x0 + len - 0.55, y, z, 0.05, 0.008, 0.14);
}
/** Diamond wing section at span z: leading edge, crest (40 % chord), trailing edge, keel. */
const ksSec = (xle, xte, y, z, th) => { const xm = xle + (xte - xle) * 0.4; return [[xle, y, z], [xm, y + th / 2, z], [xte, y, z], [xm, y - th / 2, z]]; };
/** A face of a Kestrel tail fin (side s; o 1 outer, -1 inner): base on the nacelle's flat top, canted outward. */
const ksFin = (s, o) => { const zb = s * (KS_NZ + 0.18 + o * 0.04), zt = s * (KS_NZ + 0.78 + o * 0.015); return [[-4.15, 1.78, zb], [-2.5, 1.78, zb], [-3.7, 2.75, zt], [-4.55, 2.75, zt]]; };
/** A face of a Kestrel wingtip fin (side s; o 1 outer, -1 inner): from above the tip down to the repulsor pod. */
const ksTip = (s, o) => { const zt = s * (3.98 + o * 0.035), zb = s * (4.1 + o * 0.03); return [[-3.62, 0.02, zb], [-2.98, 0.02, zb], [-3.0, 1.12, zt], [-3.8, 1.12, zt]]; };
/** A hover repulsor pod looking down: a dark housing, the lit plate and its core. */
function ksRepulsor(b, x, y, z, r, h) {
    b.set(DARK, 0);
    b.cyl(x, y, z, r, r * 0.85, h, 8, "y", false);
    b.disc(x, y + h, z, r * 0.85, 8, "y", 1);
    b.set(SK_ENG, 4);
    b.disc(x, y + 0.02, z, r * 0.9, 8, "y", -1);
    b.set(SK_CORE, 4);
    b.disc(x, y + 0.012, z, r * 0.42, 6, "y", -1);
}
/** Kestrel body section: keel flat, the sharp chine (the widest point, on the wing plane), shoulder, deck. */
const ksBody = (yb, wb, wc, ys, ws, yt, wt, yc = 0.84) => [[yb, wb], [yc, wc], [ys, ws], [yt, wt]];
/**
 * Frontline: the Kestrel, an air-superiority and recon VTOL jet (designer 1 Dec: rebuilt as a faceted stealth
 * interceptor). A flat-panelled lifting body with a sharp chine running from a dagger nose into a cranked kite wing
 * (sawtooth trailing edge), a long angular canopy, two boxy engine nacelles set high on the back with flat lit
 * nozzles, canted fins on the nacelles, small canards on the chine, and drooping wingtip fins that end in the hover
 * repulsors (no landing gear; two more repulsors under the hull). Two missiles hang under each wing; the cannon lies
 * under the right chine and the recon sensor is a flush chin fairing.
 */
function kestrel() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-4.5, ksBody(0.68, 0.4, 0.95, 1.0, 0.8, 1.06, 0.3, 0.85)],
        [-3.6, ksBody(0.5, 0.45, 1.15, 1.14, 0.95, 1.2, 0.3)],
        [-1.5, ksBody(0.42, 0.5, 1.25, 1.2, 0.95, 1.34, 0.3)],
        [0.6, ksBody(0.42, 0.42, 1.0, 1.18, 0.9, 1.32, 0.3)],
        [1.6, ksBody(0.44, 0.36, 0.85, 1.18, 0.5, 1.3, 0.26)],
        [2.8, ksBody(0.5, 0.22, 0.62, 1.1, 0.36, 1.18, 0.16)],
        [4.2, ksBody(0.66, 0.14, 0.32, 0.98, 0.16, 1.02, 0.06)],
        [5.85, ksBody(0.83, 0.008, 0.02, 0.86, 0.012, 0.87, 0.005, 0.85)],
    ], [0]);
    // long angular canopy
    b.set(GLASS, 0);
    b.loft([
        [0.9, [[1.22, 0.34], [1.5, 0.3], [1.6, 0.12]]],
        [1.9, [[1.14, 0.4], [1.62, 0.3], [1.74, 0.1]]],
        [3.0, [[1.06, 0.3], [1.4, 0.22], [1.48, 0.07]]],
        [4.3, [[0.96, 0.12], [1.02, 0.07], [1.03, 0.02]]],
    ]);
    b.set(P2);
    b.loft([[-3.0, [[1.2, 0.12], [1.32, 0.09], [1.36, 0.03]]], [0.95, [[1.25, 0.31], [1.52, 0.27], [1.62, 0.11]]]], [1]); // spine between the engines
    b.mirrored((s) => {
        const nz = s * KS_NZ;
        // engine nacelle on the back: a boxy intake with a raked hood, a prismatic bay (x -3.4..-1.2), a flat nozzle
        b.set(P3);
        b.loft([
            [-4.3, [[1.1, 0.3], [1.18, 0.36], [1.5, 0.36], [1.6, 0.26]]],
            [-3.4, [[1.1, 0.36], [1.2, 0.42], [1.66, 0.42], [1.78, 0.3]]],
            [-1.2, [[1.1, 0.36], [1.2, 0.42], [1.66, 0.42], [1.78, 0.3]]],
            [0.5, [[1.12, 0.3], [1.2, 0.36], [1.6, 0.36], [1.7, 0.26]]],
        ], [2], nz);
        b.set(BLACK, 0);
        decal(b, qx(0.5, nz - 0.3, nz + 0.3, 1.22, 1.58, 1), 0.012); // intake mouth
        b.set(P2);
        b.hull([[0.46, 1.6], [0.46, 1.72], [1.15, 1.6], [1.15, 1.56]], 0.37, 0.27, nz); // raked hood
        b.set(STEEL, 0);
        b.loft([[-4.75, [[1.22, 0.24], [1.26, 0.29], [1.44, 0.29], [1.48, 0.24]]], [-4.28, [[1.14, 0.29], [1.19, 0.34], [1.5, 0.34], [1.56, 0.27]]]], [], nz);
        b.set(ROCKET, 4);
        decal(b, qx(-4.75, nz - 0.25, nz + 0.25, 1.25, 1.45, -1), 0.012);
        b.set(ROCKET_CORE, 4);
        decal(b, qx(-4.75, nz - 0.15, nz + 0.15, 1.31, 1.39, -1), 0.024);
        // cranked kite wing faired into the chine (diamond section): the trailing edge runs forward to the crank and back
        b.set(P1);
        const root = ksSec(1.6, -3.6, 0.85, s * 0.9, 0.22), crank = ksSec(-0.2, -2.9, 0.84, s * 2.4, 0.12), tip = ksSec(-2.9, -3.7, 0.82, s * 4.0, 0.05);
        prism(b, root, crank);
        b.set(P2);
        prism(b, crank, tip);
        // drooping wingtip fin ending in a hover repulsor (the hover gear)
        b.set(P1);
        const TO = ksTip(s, 1), TI = ksTip(s, -1), tc = qc([...TO, ...TI]);
        prism(b, [TO[0], TO[1], TI[1], TI[0]], [TO[3], TO[2], TI[2], TI[3]]);
        ksRepulsor(b, -3.3, -0.16, s * 4.1, 0.2, 0.22);
        b.set([1, 1, 1], 2);
        decal(b, qsub([TO, tc], 0.1, 0.9, 0.3, 0.42), 0.012);
        // canted tail fin on the nacelle, a team flash on both faces; the nacelle's side stripe
        b.set(P1);
        const O = ksFin(s, 1), I = ksFin(s, -1), fc = qc([...O, ...I]);
        prism(b, [O[0], O[1], I[1], I[0]], [O[3], O[2], I[2], I[3]]);
        b.set([1, 1, 1], 2);
        decal(b, qsub([O, fc], 0.2, 0.9, 0.5, 0.78), 0.012);
        decal(b, qsub([I, fc], 0.2, 0.9, 0.5, 0.78), 0.012);
        decal(b, qz(s * (KS_NZ + 0.42), -3.2, -1.4, 1.36, 1.48, s), 0.012);
        // canard on the chine
        b.set(P2);
        prism(b, ksSec(3.3, 2.35, 0.87, s * 0.42, 0.07), ksSec(2.5, 2.2, 0.87, s * 1.35, 0.03));
        // underwing pylons and missiles (the outer one's tip: KS_MSL)
        b.set(DARK, 0);
        b.box(-2.3, 0.66, s * KS_MSL.z, 0.45, 0.14, 0.035);
        b.box(-1.7, 0.66, s * 1.9, 0.45, 0.14, 0.035);
        ksMissile(b, KS_MSL.x0, KS_MSL.y, s * KS_MSL.z, KS_MSL.len, RED);
        ksMissile(b, -2.4, 0.45, s * 1.9, KS_MSL.len, RED);
    });
    // recon sensor: a flush chin fairing in the hull colour with a raked dark window, a lens strip and a second eye
    b.set(P1);
    b.hull([[3.3, 0.6], [3.7, 0.5], [4.4, 0.5], [4.75, 0.56], [5.0, 0.72], [3.3, 0.74]], 0.1, 0.16, 0);
    const win = (x0, x1, z0, z1) => { const y = (x) => 0.56 + (x - 4.75) * 0.64; return [[[x0, y(x0), z0], [x0, y(x0), z1], [x1, y(x1), z1], [x1, y(x1), z0]], [4.5, 1.0, 0]]; };
    b.set(DARK, 0);
    decal(b, win(4.77, 4.98, -0.1, 0.1), 0.012);
    b.set(KS_LENS, 4);
    decal(b, win(4.8, 4.88, -0.075, 0.075), 0.024);
    b.set([1.0, 0.8, 0.55], 4);
    decal(b, win(4.91, 4.95, 0.02, 0.07), 0.024);
    // cannon tucked under the right chine in a faceted blister (tip at KS_GUN)
    b.set(P3);
    b.hull([[2.2, 0.7], [2.6, 0.54], [3.5, 0.56], [3.75, 0.66], [3.5, 0.78], [2.5, 0.8]], 0.1, 0.12, KS_GUN[2] - 0.02);
    gunAutocannon(b, KS_GUN[0], KS_GUN[1], KS_GUN[2], 1.75, 0.9);
    // hull repulsors (hover gear): one under the nose, one under the tail
    ksRepulsor(b, 2.6, 0.36, 0, 0.19, 0.16);
    ksRepulsor(b, -2.8, 0.3, 0, 0.27, 0.18);
    b.set([1, 1, 1], 2);
    b.quad([-2.6, 1.375, -0.04], [-0.6, 1.51, -0.06], [-0.6, 1.51, 0.06], [-2.6, 1.375, 0.04], [-2, 0, 0]); // team plate on the spine
    G2(() => g2Kestrel(b));
    return b.build([0, 0, 0], 0, 0.25);
}
/** The Kestrel's near detail: canopy frame, panel lines, vents, hinge lines, lights. */
function g2Kestrel(b) {
    b.mirrored((s) => {
        const nz = s * KS_NZ;
        // canopy frame: the sill and a hoop behind the pilot (nothing ahead of his eye)
        b.set(DARK, 0);
        const sill = [[0.9, 1.22, 0.34], [1.9, 1.14, 0.4], [3.0, 1.06, 0.3], [4.3, 0.96, 0.12]];
        for (let i = 0; i + 1 < sill.length; i++)
            rod(b, [sill[i][0], sill[i][1], s * (sill[i][2] + 0.012)], [sill[i + 1][0], sill[i + 1][1], s * (sill[i + 1][2] + 0.012)], 0.025, 4);
        const hoop = [[1.14, 0.4], [1.62, 0.3], [1.74, 0.1], [1.755, 0]];
        for (let i = 0; i + 1 < hoop.length; i++)
            rod(b, [1.9, hoop[i][0] + 0.012, s * (hoop[i][1] + 0.012)], [1.9, hoop[i + 1][0] + 0.012, s * (hoop[i + 1][1] + 0.012)], 0.025, 4);
        // nacelle: vent grille and hazard chevrons on the flat top, panel seams and an access panel on the side, a splitter
        grille(b, qy(1.78, -2.3, -1.6, nz - 0.22, nz + 0.05, 1), 5);
        chevrons(b, qy(1.78, -1.5, -1.25, nz - 0.22, nz + 0.22, 1), 2);
        b.set(PANEL);
        const zo = s * (KS_NZ + 0.42);
        for (const x of [-3.35, -1.3])
            decal(b, qz(zo, x, x + 0.05, 1.22, 1.64, s), 0.012);
        decal(b, qz(zo, -2.6, -1.9, 1.52, 1.62, s), 0.012);
        b.set(GUN, 0);
        b.box(0.53, 1.4, nz, 0.03, 0.18, 0.012);
        // nozzle side vanes
        b.set(DARK, 0);
        b.box(-4.6, 1.35, nz + s * 0.3, 0.2, 0.13, 0.012);
        // fins: rudder hinge lines, tip lamps; wingtip fins: navigation lights, a hazard band above the repulsor
        const O = ksFin(s, 1), fc = qc([...O, ...ksFin(s, -1)]);
        b.set(PANEL);
        decal(b, qsub([O, fc], 0.0, 1.0, 0.36, 0.39), 0.012);
        decal(b, qsub([O, fc], 0.3, 0.33, 0.0, 0.36), 0.012);
        b.set(RED, 5);
        b.box(-4.5, 2.77, s * (KS_NZ + 0.78), 0.04, 0.03, 0.03);
        const TO = ksTip(s, 1), TI = ksTip(s, -1), tc = qc([...TO, ...TI]);
        b.set(HAZARD, 0);
        decal(b, qsub([TO, tc], 0.0, 1.0, 0.08, 0.16), 0.012);
        decal(b, qsub([TI, tc], 0.0, 1.0, 0.08, 0.16), 0.012);
        b.set(PANEL);
        decal(b, qsub([TO, tc], 0.0, 1.0, 0.66, 0.685), 0.012);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-3.05, 1.13, s * 3.98, 0.04, 0.03, 0.045);
        // wing: flap actuator fairings under the sawtooth trailing edge, missile launch shoes
        b.set(STEEL, 0);
        b.hull([[-3.2, 0.82], [-2.3, 0.79], [-2.45, 0.71], [-3.15, 0.74]], 0.04, 0.03, s * 1.4);
        b.set(GUN, 0);
        b.box(-2.3, 0.535, s * KS_MSL.z, 0.3, 0.02, 0.05);
        b.box(-1.7, 0.535, s * 1.9, 0.3, 0.02, 0.05);
        // formation strips on the nose chine, canard pivot
        b.set(COOLWIN, 4);
        b.box(4.3, 0.845, s * 0.29, 0.2, 0.018, 0.012);
        b.set(GUN, 0);
        b.cyl(2.85, 0.84, s * 0.6, 0.07, 0.06, 0.08, 6, "y", true);
    });
    // canopy spine behind the hoop, a blade antenna and a beacon on the spine, the tail lamp
    b.set(DARK, 0);
    rod(b, [0.9, 1.63, 0], [1.9, 1.765, 0], 0.025, 4);
    b.set(GUN, 0);
    b.hull([[-1.7, 1.42], [-1.3, 1.46], [-1.55, 1.78], [-1.72, 1.78]], 0.015, 0.01);
    b.set(RED, 5);
    b.box(0.2, 1.6, 0, 0.05, 0.035, 0.05);
    b.set(RED, 4);
    b.box(-4.51, 0.94, 0, 0.02, 0.05, 0.16);
    // cannon blister: gas vents and a hazard band
    b.set(BLACK, 0);
    for (let i = 0; i < 3; i++)
        b.box(2.8 + i * 0.16, 0.72, KS_GUN[2] + 0.095, 0.04, 0.03, 0.012);
    b.set(HAZARD, 0);
    b.box(3.35, 0.66, KS_GUN[2] + 0.09, 0.04, 0.09, 0.012);
}
// ---------------------------------------------------------------- Frontline: the Bulwark (super-heavy twin-cannon tank)
/** Bulwark: turret pivot, the twin cannons (axis height, half spacing, tip x, bore radius), the cupola autocannon's tip. */
const BW = { px: -0.8, py: 2.1, top: 3.3, gy: 2.72, gz: 0.78, x0: 1.95, tip: 8.4, r: 0.28 };
const BW_AC = [0.3, 3.66, 1.05];
/** A point of the Bulwark's flat upper hull side (x -5.2..3.2; v 0 at the sponson edge, 1 at the deck chamfer). */
const bwSide = (x, v, s) => [x, 1.35 + 0.5 * v, s * (3.5 - 0.3 * v)];
/** A point of the Bulwark's flat turret cheek (x -3.0..0.2; v 0 at the waist, 1 at the roof chamfer). */
const bwCheek = (x, v, s) => [x, 2.6 + 0.48 * v, s * (2.5 - 0.5 * v)];
const bwQ = (f, x0, x1, v0, v1, s, y) => [[f(x0, v0, s), f(x1, v0, s), f(x1, v1, s), f(x0, v1, s)], [(x0 + x1) / 2, y, 0]];
/**
 * Frontline: the Bulwark, a super-heavy tank a class above the Bastion. A low, wide slab hull riding on four separate
 * hover pods (front and rear on each side, a gap between them; repulsor emitters underneath) under angled skirt plates, a stepped glacis, a raised
 * engine deck with louvres and four exhaust stacks, and a large flat angular turret set back on the hull with two long
 * heavy cannons side by side (part 2: they recoil), a gunner's autocannon cupola on the roof and a sensor mast on the
 * bustle. The driver's cupola stands on the turret pivot (COCKPITS.bulwark).
 */
function bulwark() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-5.75, hsec(0.75, 1.3, 1.9, 2.2, 3.2, 2.9, 0.18)],
        [-5.2, hsec(0.5, 1.35, 2.1, 2.3, 3.5, 3.2, 0.25)],
        [3.2, hsec(0.5, 1.35, 2.1, 2.3, 3.5, 3.2, 0.25)],
        [4.6, hsec(0.6, 1.3, 1.72, 2.3, 3.2, 2.8, 0.15)],
        [5.65, hsec(0.85, 1.12, 1.32, 2.1, 2.5, 2.3, 0.07)],
    ], [2]);
    // stepped glacis slabs and the driver's vision block housing
    b.set(P2);
    b.hull([[3.3, 2.0], [4.5, 1.62], [4.62, 1.72], [3.5, 2.2], [3.3, 2.2]], 2.4, 2.2);
    b.hull([[4.55, 1.6], [5.45, 1.28], [5.52, 1.38], [4.7, 1.74]], 1.9, 1.8);
    b.mirrored((s) => {
        // hover pods (designer 1 Dec: a hover tank): a heavy steel sponson, an angled skirt slab outside it, three
        // repulsor emitters underneath; the rear pods carry a thrust vent
        for (const f of [1, -1]) {
            const X = (x) => f * x, prof = [[0.9, 0.24], [5.0, 0.24], [5.85, 0.8], [5.6, 1.4], [0.8, 1.4], [0.5, 0.78]].map(([x, y]) => [X(x), y]);
            b.set(STEEL, 0);
            b.hull(f > 0 ? prof : prof.slice().reverse(), 0.72, 0.72, s * 3.0);
            b.set(P2);
            const sk = [[0.75, 0.62], [4.9, 0.62], [5.55, 1.05], [5.3, 1.66], [0.75, 1.66]].map(([x, y]) => [X(x), y]);
            b.hull(f > 0 ? sk : sk.slice().reverse(), 0.09, 0.07, s * 3.76);
            for (const x of [1.5, 2.95, 4.4]) {
                b.set(DARK, 0);
                b.cyl(X(x), 0.13, s * 3.0, 0.5, 0.44, 0.12, 8, "y", false, Math.PI / 8);
                b.set(SK_ENG, 4);
                b.disc(X(x), 0.15, s * 3.0, 0.45, 8, "y", -1, Math.PI / 8);
                b.set(SK_CORE, 4);
                b.disc(X(x), 0.14, s * 3.0, 0.2, 6, "y", -1);
            }
            if (f < 0) {
                b.set(DARK, 0);
                b.cyl(-6.02, 0.82, s * 3.0, 0.24, 0.3, 0.32, 6, "x", false);
                b.set(SK_ENG, 4);
                b.disc(-5.98, 0.82, s * 3.0, 0.22, 6, "x", -1);
            }
            // fender over the unit's outer end
            b.set(P3);
            const fd = [[4.6, 1.4], [5.7, 1.4], [6.0, 1.1], [6.02, 1.18], [5.75, 1.5], [4.6, 1.5]].map(([x, y]) => [X(x), y]);
            b.hull(f > 0 ? fd : fd.slice().reverse(), 0.78, 0.78, s * 3.02);
        }
        // slab armour on the upper hull side, the team stripe between the slabs
        b.set(P2);
        for (const [x0, x1] of [[-5.0, -2.9], [-0.2, 3.0]])
            panel(b, bwQ(bwSide, x0, x1, 0.08, 0.92, s, 1.5), 0.1, 0.08);
        b.set([1, 1, 1], 2);
        decal(b, bwQ(bwSide, -2.7, -0.4, 0.35, 0.65, s, 1.5), 0.014);
        // exhaust stacks on the engine deck's corners, tow hooks, lamps
        for (const x of [-5.0, -4.2]) {
            b.set(STEEL, 0);
            b.cyl(x, 2.3, s * 2.55, 0.2, 0.17, 0.62 + (x + 5) * 0.2, 6, "y", false);
            b.set(BLACK, 0);
            b.disc(x, 2.9 + (x + 5) * 0.2, s * 2.55, 0.15, 6, "y", 1);
        }
        b.set(GUN, 0);
        b.box(5.68, 0.95, s * 1.2, 0.14, 0.1, 0.1);
        b.set([1, 1, 1], 2);
        b.disc(5.66, 1.2, s * 1.9, 0.11, 4, "x", 1);
        b.set([1, 1, 1], 3);
        b.disc(-5.76, 1.5, s * 1.3, 0.2, 6, "x", -1); // rear heat vents
    });
    // raised engine deck with louvres
    b.set(P2);
    b.loft([[-5.45, [[2.08, 2.25], [2.34, 2.1], [2.4, 1.95]]], [-3.3, [[2.08, 2.25], [2.34, 2.1], [2.4, 1.95]]]], [1]);
    b.set(DARK, 0);
    for (let i = 0; i < 5; i++)
        b.quad([-5.2 + i * 0.38, 2.412, -1.6], [-5.0 + i * 0.38, 2.412, -1.6], [-5.0 + i * 0.38, 2.412, 1.6], [-5.2 + i * 0.38, 2.412, 1.6], [-5, 0, 0]);
    // ---- turret (part 1): a flat angular slab with a bustle, the mantlet block, the twin cannons (part 2)
    b.part = 1;
    b.set(DARK, 0, 1);
    b.cyl(BW.px, 2.06, 0, 2.0, 2.0, 0.1, 10, "y", false); // turret ring
    b.set(P2, 1, 1);
    b.loft([
        [-3.75, hsec(2.4, 2.7, 3.12, 1.5, 1.8, 1.5, 0.14)],
        [-3.0, hsec(2.14, 2.6, 3.3, 2.1, 2.5, 2.0, 0.22)],
        [0.2, hsec(2.14, 2.6, 3.3, 2.1, 2.5, 2.0, 0.22)],
        [1.7, hsec(2.22, 2.6, 3.02, 1.5, 1.85, 1.45, 0.14)],
    ], [2]);
    b.set(P1, 1, 1);
    b.hull([[1.6, 2.28], [2.15, 2.4], [2.15, 3.0], [1.6, 3.0]], 1.45, 1.35); // mantlet block
    b.set(P3, 1, 1);
    b.mirrored((s) => panel(b, bwQ(bwCheek, -2.7, -0.1, 0.1, 0.9, s, 2.8), 0.1, 0.1)); // cheek slabs
    b.set([1, 1, 1], 2, 1);
    b.quad([-2.9, 3.315, -0.5], [-2.0, 3.315, -0.5], [-2.0, 3.315, 0.5], [-2.9, 3.315, 0.5], [-2.4, 0, 0]); // team plate on the roof
    b.mirrored((s) => decal(b, bwQ(bwCheek, 0.0, 0.18, 0.15, 0.85, s, 2.8), 0.014));
    b.part = 2;
    b.mirrored((s) => gunCannon(b, BW.x0, BW.tip, BW.gy, s * BW.gz, BW.r));
    b.part = 1;
    b.set(DARK, 0, 1);
    b.box(2.2, BW.gy, 0, 0.1, 0.3, 0.3); // sight housing between the guns
    // gunner's cupola: a small autocannon turret on the roof (tip at BW_AC), the driver's cupola on the pivot
    b.set(P3, 1, 1);
    b.cyl(-2.0, BW.top, 1.05, 0.6, 0.52, 0.5, 8, "y", false, Math.PI / 8);
    b.disc(-2.0, BW.top + 0.5, 1.05, 0.52, 8, "y", 1, Math.PI / 8);
    b.set(P2, 1, 1);
    b.hull([[-1.55, 3.36], [-1.4, 3.42], [-1.4, 3.9], [-1.55, 3.9]], 0.42, 0.34, 1.05); // gun shield
    gunAutocannon(b, BW_AC[0], BW_AC[1], BW_AC[2], 2.0, 1.1);
    b.set(OLIVE, 0, 1);
    b.box(-2.1, 3.62, 1.72, 0.22, 0.14, 0.1);
    cupola(b, BW.px, BW.top, 0.36, 1);
    // sensor mast on the bustle: a post, a boxed sensor head with a lit face
    b.set(GUN, 0, 1);
    b.cyl(-3.2, 3.2, -1.2, 0.09, 0.07, 1.0, 5, "y", false);
    b.set(DARK, 0, 1);
    b.box(-3.2, 4.3, -1.2, 0.16, 0.14, 0.26);
    b.set(KS_LENS, 4, 1);
    b.quad([-3.035, 4.22, -1.38], [-3.035, 4.22, -1.02], [-3.035, 4.38, -1.02], [-3.035, 4.38, -1.38], [-3.2, 4.3, -1.2]);
    b.part = 0;
    G2(() => g2Bulwark(b));
    return b.build([BW.px, BW.py, 0], 1.0, 0.08, 0.7);
}
/** The Bulwark's near detail: pod ribs, bolts, seams, grilles, hatches, stowage, lamps, antennae. */
function g2Bulwark(b) {
    b.part = 0;
    b.mirrored((s) => {
        for (const f of [1, -1]) {
            // pod: an armour rib across the end slope, skirt seams and bolts, a hazard edge on the fender
            b.set(DARK, 0);
            b.box(f * 5.45, 0.52, s * 3.0, 0.06, 0.06, 0.74);
            b.set(PANEL);
            const zk = s * 3.85;
            for (const x of [2.1, 3.5])
                decal(b, qz(zk, f * x - 0.03, f * x + 0.03, 0.68, 1.6, s), 0.012);
            b.set(DARK, 0);
            bolts(b, [f * 0.95, 1.5, zk], [f * 4.9, 1.5, zk], 6, [0, 0, s], 0.05);
            b.set(HAZARD, 0);
            b.box(f * 5.85, 1.31, s * 3.02, 0.03, 0.035, 0.79);
        }
        // hull side: seams on the slabs, a grab rail, a stowage box and a rolled tarp on the sponson deck
        b.set(DARK, 0);
        bolts(b, vadd(bwSide(-4.8, 0.85, s), [0, 0.03, s * 0.1]), vadd(bwSide(-3.1, 0.85, s), [0, 0.03, s * 0.1]), 4, [0, 0.3, s * 0.5], 0.05);
        bolts(b, vadd(bwSide(0.0, 0.85, s), [0, 0.03, s * 0.1]), vadd(bwSide(2.8, 0.85, s), [0, 0.03, s * 0.1]), 6, [0, 0.3, s * 0.5], 0.05);
        b.set(s > 0 ? OLIVE : CANVAS, 0);
        b.box(1.6, 2.24, s * 2.75, 0.8, 0.14, 0.26);
        b.set(DARK, 0);
        rod(b, [-2.6, 2.2, s * 2.95], [-0.6, 2.2, s * 2.95], 0.03, 3);
        rod(b, [-2.6, 2.1, s * 2.95], [-2.6, 2.2, s * 2.95], 0.03, 3);
        rod(b, [-0.6, 2.1, s * 2.95], [-0.6, 2.2, s * 2.95], 0.03, 3);
        // headlamp in a guard, a tail lamp, exhaust stack collars
        lampX(b, 5.3, 1.56, s * 2.1, 0.12);
        b.set(RED, 4);
        b.box(-5.77, 1.72, s * 2.5, 0.02, 0.07, 0.16);
        b.set(DARK, 0);
        for (const x of [-5.0, -4.2])
            b.cyl(x, 2.72 + (x + 5) * 0.2, s * 2.55, 0.215, 0.215, 0.07, 6, "y", false);
        // turret: smoke dischargers on the cheek front, a lifting eye, cheek slab bolts, cannon cradle collars
        b.part = 1;
        b.set(DARK, 0, 1);
        for (let i = 0; i < 3; i++)
            b.cyl(0.75 + i * 0.26, 3.0, s * (1.78 - i * 0.12), 0.07, 0.07, 0.3, 5, "x", true);
        bolts(b, vadd(bwCheek(-2.5, 0.82, s), [0, 0.04, s * 0.1]), vadd(bwCheek(-0.3, 0.82, s), [0, 0.04, s * 0.1]), 5, [0, 0.5, s * 0.48], 0.05);
        b.set(GUN, 0, 1);
        b.box(-3.4, 3.2, s * 1.2, 0.08, 0.06, 0.05);
        b.set(P3, 1, 1);
        b.box(2.0, BW.gy, s * BW.gz, 0.16, 0.5, 0.5); // cradle block round each gun
        b.part = 0;
    });
    // deck: glacis seam, vision blocks, a hull hatch, engine deck grilles, chevrons on the tail, a jerrycan rack
    b.set(GLASS, 0);
    for (const z of [-0.5, 0, 0.5])
        b.box(3.62, 2.24, z, 0.06, 0.05, 0.18);
    hatch(b, 2.6, 2.1, -1.4, 0.4);
    grille(b, qy(2.4, -3.25, -3.42, -1.7, 1.7, 1), 1);
    chevrons(b, qx(-5.75, -1.0, 1.0, 1.0, 1.25, -1), 5);
    b.set(OLIVE, 0);
    for (const z of [-0.4, 0, 0.4])
        b.box(-5.6, 2.1, z, 0.12, 0.2, 0.16);
    whip(b, -5.3, 2.4, 1.6, 1.6);
    // turret roof: loader's hatch, a periscope row, a roof seam, a ventilator, an aerial and a rear stowage rack
    b.part = 1;
    hatch(b, -0.2, BW.top, -1.0, 0.42, 1);
    b.set(GLASS, 0, 1);
    for (const z of [-0.3, 0.3])
        b.box(0.1, 3.35, z, 0.06, 0.05, 0.14);
    b.set(PANEL, 1, 1);
    decal(b, qy(BW.top, -1.52, -1.45, -1.7, 0.4, 1), 0.012);
    b.set(GUN, 0, 1);
    b.cyl(-2.9, BW.top, -0.2, 0.2, 0.16, 0.12, 6, "y", true);
    whip(b, -3.3, 3.2, 1.3, 1.5, RED, 1);
    b.set(OLIVE, 0, 1);
    b.box(-3.9, 2.8, 0, 0.16, 0.2, 1.1);
    b.set(DARK, 0, 1);
    rod(b, [-4.08, 3.02, -1.2], [-4.08, 3.02, 1.2], 0.025, 3);
    b.part = 0;
}
// ---------------------------------------------------------------- Frontline: the Factory (tank works; kind "tankworks")
/** Tank works: the hall's centre line (z), its front (door) wall, the test pad's centre in front of the door. */
const TW = { cz: -1.0, hw: 4.2, x0: -7.2, x1: 2.6, top: 5.2, px: 5.3, tooth: 2.45 };
/**
 * Frontline: the Factory (type id "factory"; the kind is "tankworks" because the kind "factory" is the Foundry's
 * mesh). A long assembly hall under a four-bay sawtooth roof with north-light glazing, a big armoured roll-up door on
 * the +x (roll-out) face, a turntable test pad in front of it with a bare hover-tank hull on stands under a gantry
 * crane (a turret casting hangs from the hook), a yard along the +z side with stacked armour plate and turret
 * castings, and a squat heat-exchanger chimney at the back of the yard.
 */
function tankworks() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    plinth(b, 8.0, 6.0);
    hall(b, TW.x0, TW.x1, TW.hw, 0.5, TW.top, 0.4, WALL, TW.cz);
    // sawtooth roof: four bays, the glazed vertical faces look toward the roll-out side
    for (let i = 0; i < 4; i++) {
        const xa = TW.x0 + i * TW.tooth, xb = xa + TW.tooth;
        b.set(CON);
        b.hull([[xa + 0.05, TW.top - 0.05], [xb, TW.top - 0.05], [xb, TW.top + 1.55]], TW.hw - 0.25, TW.hw - 0.25, TW.cz);
        b.set(GLASS, 0);
        decal(b, qx(xb, TW.cz - 3.6, TW.cz + 3.6, TW.top + 0.3, TW.top + 1.35, 1), 0.014);
    }
    doorX(b, TW.x1, TW.cz - 2.9, TW.cz + 2.9, 0.5, 4.3, 5);
    b.mirrored((s) => { b.set([1, 1, 1], 2); b.box(-2.3, 4.45, TW.cz + s * (TW.hw + 0.02), 4.4, 0.16, 0.04); });
    // turntable test pad with a bare hover-tank hull on stands
    b.set(STEEL, 0);
    b.cyl(TW.px, 0.5, TW.cz, 2.45, 2.35, 0.14, 12, "y", false);
    b.set(CON, 0);
    b.disc(TW.px, 0.64, TW.cz, 2.35, 12, "y", 1);
    b.set(GUN, 0);
    b.loft([
        [TW.px - 1.9, hsec(1.0, 1.3, 1.75, 0.85, 1.05, 0.85, 0.12)],
        [TW.px + 1.1, hsec(0.95, 1.3, 1.75, 0.9, 1.05, 0.85, 0.12)],
        [TW.px + 1.95, hsec(1.15, 1.3, 1.42, 0.65, 0.8, 0.6, 0.05)],
    ], [2], TW.cz);
    b.set(DARK, 0);
    b.disc(TW.px - 0.3, 1.757, TW.cz, 0.55, 8, "y", 1); // open turret ring
    for (const x of [-1.2, 1.0])
        b.box(TW.px + x, 0.82, TW.cz, 0.12, 0.18, 0.95); // stands
    // gantry crane over the pad: four posts, two runway beams, the bridge girder with a trolley, a turret casting on the hook
    b.set(STEEL, 0);
    for (const z of [-3.1, 3.1]) {
        for (const x of [-2.0, 2.0])
            b.box(TW.px + x, 3.05, TW.cz + z, 0.14, 2.55, 0.14);
        b.box(TW.px, 5.72, TW.cz + z, 2.3, 0.14, 0.18);
    }
    b.set(HAZARD, 0);
    b.box(TW.px + 0.2, 6.08, TW.cz, 0.22, 0.22, 3.4);
    b.set(DARK, 0);
    b.box(TW.px + 0.2, 5.76, TW.cz - 0.2, 0.3, 0.12, 0.35);
    rod(b, [TW.px + 0.2, 5.65, TW.cz - 0.2], [TW.px + 0.2, 4.2, TW.cz - 0.2], 0.04, 3);
    b.set(GUN, 0);
    b.cyl(TW.px + 0.2, 3.5, TW.cz - 0.2, 0.75, 0.6, 0.55, 8, "y", false, Math.PI / 8);
    b.disc(TW.px + 0.2, 4.05, TW.cz - 0.2, 0.6, 8, "y", 1, Math.PI / 8);
    b.disc(TW.px + 0.2, 3.5, TW.cz - 0.2, 0.75, 8, "y", -1, Math.PI / 8);
    // yard along the +z side: stacked armour plate, turret castings, the squat heat-exchanger chimney
    for (let i = 0; i < 4; i++) {
        b.set(i % 2 ? GUN : STEEL, 0);
        b.box(0.6 + (i % 2) * 0.12, 0.6 + i * 0.2, 4.55 - (i % 2) * 0.08, 1.3, 0.09, 0.8);
    }
    b.set(STEEL, 0);
    b.cyl(-2.2, 0.5, 4.6, 0.8, 0.62, 0.6, 8, "y", false);
    b.disc(-2.2, 1.1, 4.6, 0.62, 8, "y", 1);
    stack(b, -6.1, 0.5, 4.5, 1.1, 3.4);
    b.set(CON2, 0);
    b.box(-4.3, 1.3, 4.5, 0.7, 0.8, 0.9); // exchanger block
    G2(() => g2Tankworks(b));
    return b.build([0, 0, 0], 0, 0);
}
/** The Factory's near detail: glazing bars and lit panes, door frame and sign, windows, pad markings, crane and yard fittings. */
function g2Tankworks(b) {
    // roof: lit panes and glazing bars on each bay, a ridge cap
    for (let i = 0; i < 4; i++) {
        const xb = TW.x0 + (i + 1) * TW.tooth, Q = qx(xb, TW.cz - 3.6, TW.cz + 3.6, TW.top + 0.3, TW.top + 1.35, 1);
        b.set(WARMWIN, 4);
        decal(b, qsub(Q, 0.02 + ((i * 3) % 5) * 0.16, 0.16 + ((i * 3) % 5) * 0.16, 0.08, 0.92), 0.03);
        b.set(GUN, 0);
        for (let k = 1; k < 6; k++)
            decal(b, qsub(Q, k / 6 - 0.008, k / 6 + 0.008, 0, 1), 0.045);
        b.box(xb - 0.06, TW.top + 1.57, TW.cz, 0.1, 0.04, TW.hw - 0.2);
    }
    // front wall: door frame header with a team-lit sign, warning lamps, a personnel door; pilasters on the side walls
    sign(b, qx(TW.x1, TW.cz - 2.2, TW.cz + 2.2, 4.5, 5.05, 1), 5);
    door(b, qx(TW.x1, TW.cz + 3.3, TW.cz + 4.0, 0.5, 2.3, 1));
    beacon(b, TW.x1 + 0.1, 4.3, TW.cz - 3.4, AMBER);
    b.mirrored((s) => {
        const zw = TW.cz + s * TW.hw;
        b.set(CON2);
        for (const x of [-6.9, -4.5, -2.1, 0.3, 2.3])
            b.box(x, 2.75, zw, 0.22, 2.25, 0.1);
        winRow(b, qz(zw, -6.5, -0.1, 2.6, 3.7, s), 5, (k) => ((k + (s > 0 ? 1 : 0)) % 3 === 0 ? WARMWIN : null), 0.6);
    });
    grille(b, qx(TW.x0, TW.cz - 2.0, TW.cz + 2.0, 2.4, 3.6, -1), 5);
    // pad: hazard ring segments, a centre mark, guide lines from the door
    for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2 + 0.1, a1 = a0 + 0.42, P = (a, r) => [TW.px + Math.cos(a) * r, 0.64, TW.cz + Math.sin(a) * r];
        b.set(k % 2 ? BLACK : HAZARD, 0);
        b.poly([P(a0, 1.95), P(a1, 1.95), P(a1, 2.25), P(a0, 2.25)].map((p) => [p[0], p[1] + 0.014, p[2]]), [TW.px, 0, TW.cz]);
    }
    b.set(MARK, 0);
    b.mirrored((s) => decal(b, qy(0.5, TW.x1 + 0.1, TW.px - 2.5, TW.cz + s * 2.6 - 0.07, TW.cz + s * 2.6 + 0.07, 1), 0.014));
    // crane: floodlights on the runway beams, a beacon on the bridge, cross braces on the door-side posts
    for (const z of [-3.1, 3.1]) {
        flood(b, [TW.px - 0.9, 5.5, TW.cz + z * 0.93], [0.2, -1, -Math.sign(z) * 0.5]);
        b.set(GUN, 0);
        rod(b, [TW.px - 2.0, 0.6, TW.cz + z], [TW.px - 0.6, 5.6, TW.cz + z], 0.05, 3);
        rod(b, [TW.px + 2.0, 0.6, TW.cz + z], [TW.px + 0.6, 5.6, TW.cz + z], 0.05, 3);
    }
    beacon(b, TW.px + 0.2, 6.3, TW.cz + 3.0, AMBER);
    b.set(GUN, 0);
    b.cyl(TW.px + 0.9, 3.72, TW.cz - 0.2, 0.11, 0.11, 0.9, 6, "x", true); // the casting's gun stub
    // hull on the pad: a lit weld seam, the nacelle stubs
    b.set(STEEL, 0);
    b.mirrored((s) => b.box(TW.px - 0.3, 1.08, TW.cz + s * 1.02, 1.3, 0.14, 0.12));
    // yard: chains on the plate stack, a second casting, a third upturned, crates, a pipe run from the chimney to the hall
    b.set(DARK, 0);
    for (const x of [-0.2, 1.5])
        b.box(x, 0.93, 4.5, 0.04, 0.44, 0.9);
    b.set(GUN, 0);
    b.cyl(-0.9, 0.5, 5.0, 0.6, 0.48, 0.45, 8, "y", false);
    b.disc(-0.9, 0.95, 5.0, 0.48, 8, "y", 1);
    b.set(BLACK, 0);
    b.disc(-2.2, 1.1, 4.6, 0.36, 6, "y", 1);
    crates(b, 3.3, 4.2, 3);
    pipe(b, -4.3, 2.4, TW.cz + TW.hw, 2.1, "z", 0.2);
    pipe(b, -6.1, 1.6, TW.cz + TW.hw, 1.4, "z", 0.16);
    grille(b, qz(5.4, -4.9, -3.7, 0.7, 1.9, 1), 4);
    b.set([1, 1, 1], 3);
    b.disc(-6.1, 4.18, 4.5, 0.9, 8, "y", 1); // heat glow in the chimney mouth
    ladder(b, TW.x0 - 0.02, TW.cz + 3.4, 0.5, 5.2);
}
// ---------------------------------------------------------------- Frontline: lane capture point props (outpost, outflag)
/** Outpost: the flagpole (model x, z; top of the finial; the highest the flag's hoist corner goes) and the flag's size. */
const OP = { poleX: 0, poleZ: 0, poleTop: 9.0, hoistY: 8.75, hoistDX: 0.1, flagW: 2.4, flagH: 1.5, R: 11.6 };
exports.OUTPOST = OP;
const opP = (deg, r = OP.R) => [Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r];
/** A straight wall from p0 to p1 ([x, z]) with a trapezoid section (half widths hw0 at y0, hw1 at y1); returns its two long faces. */
function opWall(b, p0, p1, hw0, hw1, y0, y1) {
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    const sec = (p) => [[p[0] - nx * hw0, y0, p[1] - nz * hw0], [p[0] + nx * hw0, y0, p[1] + nz * hw0], [p[0] + nx * hw1, y1, p[1] + nz * hw1], [p[0] - nx * hw1, y1, p[1] - nz * hw1]];
    const A = sec(p0), B = sec(p1), c = [(p0[0] + p1[0]) / 2, (y0 + y1) / 2, (p0[1] + p1[1]) / 2];
    prism(b, A, B);
    return [[[A[1], B[1], B[2], A[2]], c], [[A[0], B[0], B[3], A[3]], c]];
}
/** A wall along the ring from angle a0 to a1 (degrees) in n straight runs. */
function opArc(b, a0, a1, n, hw0, hw1, y0, y1, r = OP.R) {
    for (let i = 0; i < n; i++)
        opWall(b, opP(a0 + ((a1 - a0) * i) / n, r), opP(a0 + ((a1 - a0) * (i + 1)) / n, r), hw0, hw1, y0, y1);
}
/** Outpost hub: the command module's centre and radius, the hex's turn (face 0 looks at the plaza), the pylon ring. */
const OPH = { x: -8.7, z: -8.7, r: 4.5, rot: Math.PI / 12, ring: 12.0 };
const OP_LIT = [0.55, 1.0, 0.9], OP_MAST = [0.74, 0.76, 0.78];
/** An emitter pylon pod at [x, z]: a hex footing, a tapered pylon with a team collar and a lit tip. */
function opPod(b, x, z, h = 2.6) {
    b.set(CON2, 0);
    b.cyl(x, -0.4, z, 0.75, 0.6, 0.9, 6, "y", false);
    b.set(STEEL, 0);
    b.cyl(x, 0.5, z, 0.34, 0.16, h - 0.5, 6, "y", false);
    b.set([1, 1, 1], 2);
    b.cyl(x, 0.5, z, 0.42, 0.38, 0.16, 6, "y", false);
    b.disc(x, 0.5, z, 0.6, 6, "y", 1);
    b.set(OP_LIT, 4);
    b.cyl(x, h, z, 0.2, 0.24, 0.16, 6, "y", false);
    b.cyl(x, h + 0.16, z, 0.24, 0.02, 0.3, 6, "y", false);
}
/** A low angular energy-barrier plinth along the ring from a0 to a1 (degrees): a dark wedge, team strips on both faces, a lit crest. */
function opPlinth(b, a0, a1, n) {
    for (let i = 0; i < n; i++) {
        const p0 = opP(a0 + ((a1 - a0) * i) / n, OP.R), p1 = opP(a0 + ((a1 - a0) * (i + 1)) / n, OP.R);
        b.set(CON2, 0);
        const F = opWall(b, p0, p1, 0.55, 0.16, -0.4, 0.62);
        b.set([1, 1, 1], 2);
        for (const Q of F)
            decal(b, qsub(Q, 0.06, 0.94, 0.6, 0.8), 0.015);
        b.set(OP_LIT, 4);
        opWall(b, vlerp([p0[0], p0[1], 0], [p1[0], p1[1], 0], 0.08), vlerp([p0[0], p0[1], 0], [p1[0], p1[1], 0], 0.92), 0.07, 0.04, 0.62, 0.68);
    }
}
/**
 * Frontline: a lane capture point ("outpost"; designer 1 Dec: a futuristic hub, not a sandbagged position). A low
 * hexagonal command module with sloped armour panels, a team-lit window band, a stepped roof and a sensor dome stands
 * off-centre on the -x -z diagonal (OPH); a covered porch reaches from its door toward the plaza and two conduit arms
 * run to flank pylons. Emitter pylons stand round a 12 m ring, joined in the other three quadrants by low
 * energy-barrier plinths. The four gaps on the axes (8 m wide and more) and the plaza stay clear; in the dead centre
 * stands the flag mast (OP: a slim tapered pylon with ring guides and a lit tip at y 9). The flag is the kind "outflag".
 */
function outpost() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const H = OPH, R6 = (y0, h, r0, r1) => b.cyl(H.x, y0, H.z, r0, r1, h, 6, "y", false, H.rot);
    // command module: a plinth, the sloped armour body, a dark eave, the stepped roof, the sensor dome
    b.set(CON2, 0);
    R6(-0.4, 1.0, H.r + 0.3, H.r + 0.3);
    b.disc(H.x, 0.6, H.z, H.r + 0.3, 6, "y", 1, H.rot);
    b.set(WALL);
    R6(0.6, 2.5, H.r, H.r - 0.8);
    b.set(DARK, 0);
    R6(3.1, 0.22, H.r - 0.65, H.r - 0.65);
    b.disc(H.x, 3.1, H.z, H.r - 0.65, 6, "y", -1, H.rot);
    b.set(CON);
    R6(3.32, 0.7, H.r - 0.75, H.r - 2.1);
    b.disc(H.x, 4.02, H.z, H.r - 2.1, 6, "y", 1, H.rot);
    sensorDome(b, H.x, 4.02, H.z, 1.05);
    // window band (team glow) on five faces, the door with a lit lintel on the plaza face
    const face = (i, u0, u1, v0, v1) => fq(6, H.rot, H.r, H.r - 0.8, 0.6, 2.5, i, u0, u1, v0, v1, H.x, H.z);
    b.set([1, 1, 1], 2);
    for (let i = 1; i < 6; i++)
        decal(b, face(i, 0.1, 0.9, 0.56, 0.76), 0.015);
    decal(b, face(0, 0.24, 0.76, 0.8, 0.88), 0.015);
    b.set([0.09, 0.1, 0.1], 0);
    decal(b, face(0, 0.3, 0.7, 0.0, 0.74), 0.015);
    // covered porch from the door toward the plaza (short: it stops clear of the road corridors): struts, an angular canopy, a deck
    const d = Math.SQRT1_2, W = (t, w, y) => [H.x + d * (H.r * 0.82 + t) - d * w, y, H.z + d * (H.r * 0.82 + t) + d * w];
    b.set(CON);
    prism(b, [W(0, -1.1, 2.75), W(0, 1.1, 2.75), W(0, 0.75, 3.05), W(0, -0.75, 3.05)], [W(1.9, -1.0, 2.55), W(1.9, 1.0, 2.55), W(1.9, 0.65, 2.8), W(1.9, -0.65, 2.8)]);
    b.set(STEEL, 0);
    for (const w of [-0.85, 0.85])
        rod(b, W(1.7, w, -0.3), W(1.7, w, 2.6), 0.07, 4);
    b.set(CON2, 0);
    prism(b, [W(0.2, -1.0, -0.4), W(0.2, 1.0, -0.4), W(0.2, 0.9, 0.1), W(0.2, -0.9, 0.1)], [W(1.9, -1.0, -0.4), W(1.9, 1.0, -0.4), W(1.9, 0.9, 0.1), W(1.9, -0.9, 0.1)]); // porch deck
    // flank pylons beside the hub with conduit arms to it, the ring pylons and the barrier plinths between them
    for (const a of [203, 247]) {
        const p = opP(a, OPH.ring + 0.3), q = [H.x + (p[0] - H.x) * 0.72, H.z + (p[1] - H.z) * 0.72];
        opPod(b, p[0], p[1]);
        b.set(STEEL, 0);
        opWall(b, q, p, 0.3, 0.2, -0.4, 0.95);
    }
    for (const q of [0, 90, 270]) {
        for (const a of [26, 64])
            opPod(b, ...opP(q + a, OPH.ring));
        opPlinth(b, q + 31.5, q + 58.5, 2);
    }
    opMast(b);
    G2(() => g2Outpost(b));
    return b.build([0, 0, 0], 0, 0);
}
/** The outpost hub's near detail: panel seams, door frame, roof vents and aerial crown, walkway lights, the mast's halyard track. */
function g2Outpost(b) {
    const H = OPH, face = (i, u0, u1, v0, v1) => fq(6, H.rot, H.r, H.r - 0.8, 0.6, 2.5, i, u0, u1, v0, v1, H.x, H.z);
    for (let i = 0; i < 6; i++) {
        // armour panel seams and a foot vent on each face, mullions across the window band, corner ribs
        b.set(PANEL);
        if (i > 0) {
            decal(b, face(i, 0.495, 0.505, 0.02, 0.5), 0.015);
            decal(b, face(i, 0.04, 0.96, 0.84, 0.86), 0.015);
            b.set(DARK, 0);
            for (const u of [0.3, 0.5, 0.7])
                decal(b, face(i, u - 0.008, u + 0.008, 0.56, 0.76), 0.032);
        }
        if (i % 2 === 1)
            grille(b, face(i, 0.62, 0.86, 0.08, 0.3), 3);
        const a = H.rot + (i / 6) * Math.PI * 2;
        b.set(CON2);
        rod(b, [H.x + Math.cos(a) * (H.r + 0.03), 0.6, H.z + Math.sin(a) * (H.r + 0.03)], [H.x + Math.cos(a) * (H.r - 0.77), 3.1, H.z + Math.sin(a) * (H.r - 0.77)], 0.1, 4);
    }
    // door frame and hazard sill, a lamp either side
    b.set(STEEL, 0);
    decal(b, face(0, 0.26, 0.3, 0.0, 0.78), 0.03);
    decal(b, face(0, 0.7, 0.74, 0.0, 0.78), 0.03);
    b.set(HAZARD, 0);
    decal(b, face(0, 0.3, 0.7, 0.0, 0.04), 0.03);
    b.set(LAMP, 4);
    decal(b, face(0, 0.14, 0.2, 0.5, 0.6), 0.03);
    decal(b, face(0, 0.8, 0.86, 0.5, 0.6), 0.03);
    // roof: an aerial crown round the dome, a vent box, a beacon
    for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.6, x = H.x + Math.cos(a) * 1.75, z = H.z + Math.sin(a) * 1.75;
        whip(b, x, 4.02, z, 1.5 + k * 0.35, k === 0 ? RED : null);
    }
    b.set(STEEL, 0);
    b.box(H.x - 2.2, 3.72, H.z + 0.6, 0.4, 0.22, 0.5);
    // walkway: a lit soffit strip and deck edge lights
    const d = Math.SQRT1_2, W = (t, w, y) => [H.x + d * (H.r * 0.82 + t) - d * w, y, H.z + d * (H.r * 0.82 + t) + d * w];
    b.set(OP_LIT, 4);
    b.poly([W(0.4, -0.12, 2.693), W(0.4, 0.12, 2.693), W(1.7, 0.12, 2.556), W(1.7, -0.12, 2.556)], W(1, 0, 4));
    for (const w of [-0.8, 0.8])
        b.poly([W(0.4, w - 0.05, 0.115), W(0.4, w + 0.05, 0.115), W(1.8, w + 0.05, 0.115), W(1.8, w - 0.05, 0.115)], W(1, w, -1));
    opMastG2(b);
}
/** The capture point's flag mast at (OP.poleX, OP.poleZ), shared by all four outpost variants. */
function opMast(b) {
    // the flag mast: a hex footing with a team ring, three buttress fins, a slim tapered pylon, ring guides, a lit tip
    b.set(CON2, 0);
    b.cyl(OP.poleX, -0.4, OP.poleZ, 1.0, 0.9, 0.75, 6, "y", false);
    b.disc(OP.poleX, 0.35, OP.poleZ, 0.9, 6, "y", 1);
    b.set([1, 1, 1], 2);
    b.cyl(OP.poleX, 0.06, OP.poleZ, 0.985, 0.96, 0.14, 6, "y", false);
    b.set(STEEL, 0);
    for (let k = 0; k < 3; k++) {
        const m = b.mark();
        b.hull([[-0.12, 0.35], [-0.78, 0.35], [-0.78, 0.5], [-0.12, 1.5]], 0.05, 0.05);
        b.rotY(m, (k / 3) * Math.PI * 2 + Math.PI / 3);
    }
    b.set(OP_MAST, 0);
    b.cyl(OP.poleX, 0.35, OP.poleZ, 0.13, 0.05, 8.35, 6, "y", false);
    b.set(DARK, 0);
    for (const y of [3.2, 5.9, 8.45])
        b.cyl(OP.poleX, y, OP.poleZ, 0.17, 0.17, 0.07, 6, "y", true);
    b.set(OP_LIT, 4);
    b.cyl(OP.poleX, 8.7, OP.poleZ, 0.05, 0.11, 0.12, 6, "y", false);
    b.cyl(OP.poleX, 8.82, OP.poleZ, 0.11, 0.01, OP.poleTop - 8.82, 6, "y", false);
}
/** The mast's near detail. */
function opMastG2(b) {
    // mast: the halyard track on the flag side, a service box on the footing
    b.set(DARK, 0);
    rod(b, [OP.poleX + OP.hoistDX + 0.04, 8.4, OP.poleZ], [OP.poleX + OP.hoistDX + 0.07, 1.2, OP.poleZ], 0.012, 3);
    b.set(GUN, 0);
    b.box(OP.poleX + 0.45, 0.5, OP.poleZ - 0.4, 0.16, 0.15, 0.12);
}
/** Moves everything added since mark m by (x, z) after turning it by yaw about the y axis (model +x toward +z). */
function opPlace(b, m, yaw, x, z) {
    b.rotY(m, yaw);
    for (let i = m; i < b.d.length; i += exports.VERTEX_FLOATS) {
        b.d[i] += x;
        b.d[i + 2] += z;
    }
}
/** A cable tray / low wall along the ring from a0 to a1 with a lit crest, an emitter pylon at each end. */
function opTray(b, a0, a1, n) {
    for (const a of [a0 - 5, a1 + 5])
        opPod(b, ...opP(a, OPH.ring));
    for (let i = 0; i < n; i++) {
        const p0 = opP(a0 + ((a1 - a0) * i) / n, OP.R), p1 = opP(a0 + ((a1 - a0) * (i + 1)) / n, OP.R);
        b.set(DARK, 0);
        opWall(b, p0, p1, 0.34, 0.26, -0.4, 0.3);
        b.set(OP_LIT, 4);
        opWall(b, vlerp([p0[0], p0[1], 0], [p1[0], p1[1], 0], 0.06), vlerp([p0[0], p0[1], 0], [p1[0], p1[1], 0], 0.94), 0.06, 0.04, 0.3, 0.35);
    }
}
/** A comm spire at [x, z]: a square tapered lattice-less pylon with a team collar, two antenna yards and a lit tip. */
function opSpire(b, x, z, y0, h) {
    b.set(STEEL, 0);
    b.cyl(x, y0, z, 0.5, 0.36, 0.6, 4, "y", false, Math.PI / 4);
    b.set(OP_MAST, 0);
    b.cyl(x, y0 + 0.6, z, 0.3, 0.07, h - 0.9, 4, "y", false, Math.PI / 4);
    b.set([1, 1, 1], 2);
    b.cyl(x, y0 + 0.6, z, 0.36, 0.33, 0.2, 4, "y", false, Math.PI / 4);
    b.set(DARK, 0);
    for (const [f, w] of [[0.55, 0.9], [0.78, 0.55]]) {
        b.box(x, y0 + h * f, z, 0.04, 0.04, w);
        b.box(x, y0 + h * f + 0.18, z + w, 0.03, 0.2, 0.03);
        b.box(x, y0 + h * f + 0.18, z - w, 0.03, 0.2, 0.03);
    }
    b.set(OP_LIT, 4);
    b.cyl(x, y0 + h - 0.3, z, 0.07, 0.12, 0.1, 4, "y", false, Math.PI / 4);
    b.cyl(x, y0 + h - 0.2, z, 0.12, 0.01, 0.2, 4, "y", false, Math.PI / 4);
}
/**
 * Frontline: capture point variant 2 ("outpost2"), the relay station: a raised deck in the +x +z quadrant carrying two
 * comm spires and a big tilted dish, a generator block in the opposite quadrant, cable trays with emitter pylons in
 * the other two. Same mast, corridors and plaza as "outpost".
 */
function outpost2() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    // the raised deck: a sloped-sided slab with a team edge band, a ramp toward the plaza
    b.set(CON2, 0);
    b.loft([[4.8, hsec(-0.4, 0.4, 0.9, 4.3, 4.3, 4.0, 0.25)], [13.4, hsec(-0.4, 0.4, 0.9, 4.3, 4.3, 4.0, 0.25)]], [2], 9.1);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => decal(b, qz(9.1 + s * 4.3, 5.2, 13.0, 0.25, 0.4, s), 0.015));
    decal(b, qx(4.8, 5.3, 12.9, 0.25, 0.4, -1), 0.015);
    opSpire(b, 6.6, 11.6, 0.9, 7.2);
    opSpire(b, 11.9, 6.3, 0.9, 5.6);
    // the dish: a pedestal and yoke, the bowl (both faces), a feed on three struts
    b.set(STEEL, 0);
    b.cyl(10.2, 0.9, 10.2, 0.75, 0.55, 1.3, 6, "y", false);
    b.set(GUN, 0);
    b.box(10.2, 2.35, 10.2, 0.3, 0.2, 0.9);
    const m = b.mark(), N = 10, RD = 2.3, DD = 0.75;
    for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
        b.set(P2, 0);
        b.poly([P(a0, 0.3, 0), P(a1, 0.3, 0), P(a1, RD, DD), P(a0, RD, DD)], [0, -3, 0]);
        b.set(P3, 0);
        b.poly([P(a0, 0.3, -0.05), P(a1, 0.3, -0.05), P(a1, RD, DD - 0.05), P(a0, RD, DD - 0.05)], [0, 5, 0]);
    }
    b.set(DARK, 0);
    b.disc(0, 0.01, 0, 0.3, N, "y", 1);
    for (let k = 0; k < 3; k++)
        rod(b, [Math.cos(k * 2.094) * 1.6, 0.52, Math.sin(k * 2.094) * 1.6], [0, 1.7, 0], 0.03, 3);
    b.set(OP_LIT, 4);
    b.box(0, 1.72, 0, 0.1, 0.1, 0.1);
    b.rotZ(m, 0.75, 0, 0);
    for (let i = m; i < b.d.length; i += exports.VERTEX_FLOATS)
        b.d[i + 1] += 2.9;
    opPlace(b, m, -Math.PI * 0.25, 10.2, 10.2);
    // generator block in the opposite quadrant: a finned housing with a team band, a lit vent, two short stacks
    const g = b.mark();
    b.set(WALL);
    b.loft([[-2.4, hsec(-0.4, 1.2, 2.4, 1.7, 1.7, 1.5, 0.3)], [2.4, hsec(-0.4, 1.2, 2.4, 1.7, 1.7, 1.5, 0.3)]], [2]);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => decal(b, qz(s * 1.7, -2.1, 2.1, 1.5, 1.75, s), 0.015));
    b.set(DARK, 0);
    b.mirrored((s) => { for (let i = 0; i < 5; i++)
        b.box(-1.6 + i * 0.8, 0.7, s * 1.72, 0.12, 0.55, 0.1); });
    b.set(OP_LIT, 4);
    decal(b, qx(2.4, -0.9, 0.9, 0.5, 1.5, 1), 0.015);
    for (const x of [-1.4, 0]) {
        b.set(STEEL, 0);
        b.cyl(x, 2.4, 0.5, 0.36, 0.3, 0.9, 6, "y", false);
        b.set(BLACK, 0);
        b.disc(x, 3.3, 0.5, 0.3, 6, "y", 1);
    }
    opPlace(b, g, Math.PI * 0.75, -8.6, -8.6);
    opPod(b, -5.6, -9.6);
    opPod(b, -9.6, -5.6);
    opTray(b, 122, 148, 2);
    opTray(b, 302, 328, 2);
    opMast(b);
    G2(() => {
        opMastG2(b);
        railing(b, [[5.1, 0.9, 12.8], [13.1, 0.9, 12.8], [13.1, 0.9, 5.4]], 0.9, false, GUN, false);
        b.set(HAZARD, 0);
        decal(b, qy(0.9, 5.0, 5.3, 6.0, 12.2, 1), 0.015);
        b.set(DARK, 0);
        rod(b, [6.6, 1.2, 11.6], [10.2, 1.0, 10.2], 0.05, 3); // cable runs on the deck
        rod(b, [11.9, 1.2, 6.3], [10.2, 1.0, 10.2], 0.05, 3);
        beacon(b, 13.0, 0.9, 12.7, RED);
        whip(b, -8.6, 2.0, -8.6, 1.6);
    });
    return b.build([0, 0, 0], 0, 0);
}
/** A habitat capsule lying along its own x, centre height y: a faceted tube with tapered ends, a team window strip, a hatch, cradles. */
function opCapsule(b, x, z, yaw, len, r, y, cradle = true) {
    const m = b.mark(), R8 = Math.PI / 8, f = r * Math.cos(R8);
    b.set(WALL);
    b.cyl(-len / 2, y, 0, r, r, len, 8, "x", false, R8);
    b.set(WALL2);
    b.cyl(len / 2, y, 0, r, r * 0.55, 0.7, 8, "x", false, R8);
    b.disc(len / 2 + 0.7, y, 0, r * 0.55, 8, "x", 1, R8);
    b.cyl(-len / 2 - 0.7, y, 0, r * 0.55, r, 0.7, 8, "x", false, R8);
    b.disc(-len / 2 - 0.7, y, 0, r * 0.55, 8, "x", -1, R8);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => decal(b, qz(s * f, -len / 2 + 0.4, len / 2 - 0.4, y - 0.12, y + 0.3, s), 0.015));
    b.set([0.09, 0.1, 0.1], 0);
    decal(b, qx(len / 2 + 0.7, -0.4, 0.4, y - r * 0.4, y + r * 0.3, 1), 0.015);
    b.set(DARK, 0);
    for (const k of [-0.28, 0.28])
        b.cyl(len * k, y, 0, r * 1.03, r * 1.03, 0.16, 8, "x", false, R8); // hoops
    if (cradle) {
        b.set(CON2, 0);
        for (const k of [-0.3, 0.3])
            b.box(len * k, y - r * 0.85 - 0.2, 0, 0.3, r * 0.15 + 0.2, r * 0.75);
    }
    opPlace(b, m, yaw, x, z);
}
/**
 * Frontline: capture point variant 3 ("outpost3"), the barracks pods: three habitat capsules stacked as a pyramid in
 * the -x -z quadrant and two side by side with a connecting tube in the +x +z quadrant, a marked landing pad in the
 * +x -z quadrant, a supply locker row and pylons in the fourth. Same mast, corridors and plaza as "outpost".
 */
function outpost3() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const T = Math.PI * 0.75, d = Math.SQRT1_2;
    // the stack: two capsules on cradles, a third on top between them
    for (const o of [-1.75, 1.75])
        opCapsule(b, -9.4 + o * d, -9.4 + o * d, T, 4.6, 1.6, 1.35);
    opCapsule(b, -9.4, -9.4, T, 4.0, 1.5, 3.95, false);
    // the pair: two shorter capsules side by side, a connecting tube, a porch light pylon
    for (const o of [-1.8, 1.8])
        opCapsule(b, 9.3 + o * d, 9.3 + o * d, T, 3.6, 1.45, 1.2);
    b.set(STEEL, 0);
    const tm = b.mark();
    b.cyl(-1.0, 1.2, 0, 0.6, 0.6, 2.0, 6, "x", false);
    opPlace(b, tm, Math.PI * 0.25, 9.3, 9.3);
    opPod(b, 5.4, 9.2);
    opPod(b, 9.2, 5.4);
    // landing pad: a low octagonal slab, a team ring, approach marks, corner lights
    b.set(CON2, 0);
    b.cyl(9.0, -0.4, -9.0, 4.3, 4.1, 0.55, 8, "y", false, Math.PI / 8);
    b.set(CON, 0);
    b.disc(9.0, 0.15, -9.0, 4.1, 8, "y", 1, Math.PI / 8);
    b.set([1, 1, 1], 2);
    for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2 + 0.12, a1 = ((i + 1) / 8) * Math.PI * 2 - 0.12, P = (a, r) => [9.0 + Math.cos(a) * r, 0.165, -9.0 + Math.sin(a) * r];
        b.poly([P(a0, 2.6), P(a1, 2.6), P(a1, 2.95), P(a0, 2.95)], [9, -1, -9]);
    }
    b.set(MARK, 0);
    b.poly([[8.0, 0.165, -9.0], [9.0, 0.165, -10.0], [10.0, 0.165, -9.0], [9.0, 0.165, -8.0]].map(([x, y, z]) => [x, y, z]), [9, -1, -9]);
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        b.set(AMBER, 5);
        b.box(9.0 + Math.cos(a) * 3.7, 0.2, -9.0 + Math.sin(a) * 3.7, 0.1, 0.06, 0.1);
    }
    // fourth quadrant: a locker row behind a low plinth, two pylons
    opPlinth(b, 121, 149, 2);
    for (const a of [115, 155])
        opPod(b, ...opP(a, OPH.ring));
    const lm = b.mark();
    for (let i = 0; i < 3; i++) {
        b.set(i === 1 ? OLIVE : STEEL, 0);
        b.box(-1.5 + i * 1.5, 0.5, 0, 0.62, 0.9, 0.5);
        b.set([1, 1, 1], 2);
        b.box(-1.5 + i * 1.5, 1.1, 0.5, 0.45, 0.06, 0.02);
    }
    opPlace(b, lm, -Math.PI * 0.25, -6.9, 6.9);
    opMast(b);
    G2(() => {
        opMastG2(b);
        // ladders up the stack, an aerial on the top capsule, a lamp on the pad's edge, a windsock post
        b.set(GUN, 0);
        rod(b, [-7.0, -0.2, -9.0], [-8.0, 2.4, -10.0], 0.04, 3);
        rod(b, [-9.0, -0.2, -7.0], [-10.0, 2.4, -8.0], 0.04, 3);
        whip(b, -9.4, 5.4, -9.4, 1.4);
        whip(b, 9.3 + 1.8 * d, 2.6, 9.3 + 1.8 * d, 1.2, null);
        flood(b, [5.2, 0.4, -9.0], [1, 0.3, 0]);
        b.set(DARK, 0);
        rod(b, [12.6, -0.2, -5.4], [12.6, 2.6, -5.4], 0.04, 3);
        b.set(HAZARD, 0);
        b.hull([[12.6, 2.3], [12.6, 2.6], [11.7, 2.5], [11.7, 2.42]], 0.12, 0.12, -5.4);
    });
    return b.build([0, 0, 0], 0, 0);
}
/** An armour-plate wall along the ring from a0 to a1 in n separate plates (alternating tint), a team strip on each face. */
function opPlates(b, a0, a1, n, r = OP.R) {
    for (let i = 0; i < n; i++) {
        const s0 = a0 + ((a1 - a0) * (i + 0.05)) / n, s1 = a0 + ((a1 - a0) * (i + 0.95)) / n;
        b.set(i % 2 ? WALL2 : WALL);
        const F = opWall(b, opP(s0, r), opP(s1, r), 0.5, 0.2, -0.4, 1.3 + (i % 2) * 0.18);
        b.set([1, 1, 1], 2);
        for (const Q of F)
            decal(b, qsub(Q, 0.1, 0.9, 0.66, 0.8), 0.015);
    }
}
/** A shield-generator emitter at [x, z]: a hex base, a core column with three coil rings, a lit orb under a cap. */
function opShieldGen(b, x, z) {
    b.set(CON2, 0);
    b.cyl(x, -0.4, z, 1.3, 1.1, 1.0, 6, "y", false);
    b.disc(x, 0.6, z, 1.1, 6, "y", 1);
    b.set(STEEL, 0);
    b.cyl(x, 0.6, z, 0.45, 0.32, 2.6, 6, "y", false);
    b.set(COPPER, 0);
    for (const y of [1.1, 1.75, 2.4])
        b.cyl(x, y, z, 0.78 - (y - 1.1) * 0.1, 0.78 - (y - 1.1) * 0.1, 0.2, 8, "y", true);
    b.set([1, 1, 1], 2);
    b.cyl(x, 0.6, z, 0.6, 0.56, 0.18, 6, "y", false);
    b.set(OP_LIT, 4);
    b.ball(x, 3.55, z, 0.42, 0);
    b.set(DARK, 0);
    b.cyl(x, 3.85, z, 0.5, 0.2, 0.25, 6, "y", true);
}
/** Outpost 4's bastion on side s (+z / -z of the +x corridor): half width at height y, and its centre z. */
const OP4 = { x0: 6.3, x1: 12.6, z: 7.9, top: 3.4, hw: (y) => 3.3 - 0.9 * ((y + 0.4) / 3.8) };
/**
 * Frontline: capture point variant 4 ("outpost4"), the fortified gate: two angular armoured bastions with lit gun slits
 * flank the +x corridor like a gatehouse (the corridor itself stays open to the sky), each with a gate pylon on its
 * inner shoulder; two shield-generator emitters with coil rings stand behind segmented armour-plate walls on the -x
 * side. Same mast, corridors and plaza as "outpost".
 */
function outpost4() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.mirrored((s) => {
        const cz = s * OP4.z, zi = (y) => cz - s * OP4.hw(y), zo = (y) => cz + s * OP4.hw(y);
        // bastion: a sloped slab block, a stepped fighting top, team gun slits on the corridor, front and plaza faces
        b.set(WALL);
        b.hull([[OP4.x0, -0.4], [OP4.x1, -0.4], [OP4.x1 - 0.8, OP4.top], [OP4.x0 + 0.8, OP4.top]], OP4.hw(-0.4), OP4.hw(OP4.top), cz);
        b.set(WALL2);
        b.hull([[OP4.x0 + 1.3, OP4.top], [OP4.x1 - 1.3, OP4.top], [OP4.x1 - 1.7, 4.3], [OP4.x0 + 1.7, 4.3]], 1.7, 1.4, cz + s * 0.3);
        b.set(DARK, 0);
        b.box((OP4.x0 + OP4.x1) / 2, 4.36, cz + s * 0.3, 1.2, 0.06, 0.9);
        const X = (x, y) => x + (x < 9 ? 1 : -1) * 0.8 * ((y + 0.4) / 3.8) * (Math.abs(x - 9.45) / 3.15);
        b.set([1, 1, 1], 2);
        for (const [xa, xb] of [[7.6, 8.9], [10.0, 11.3]])
            decal(b, [[[xa, 1.9, zi(1.9)], [xb, 1.9, zi(1.9)], [xb, 2.2, zi(2.2)], [xa, 2.2, zi(2.2)]], [9.4, 1.5, cz]], 0.015);
        decal(b, [[[X(OP4.x1, 1.9), 1.9, cz - 1.6], [X(OP4.x1, 1.9), 1.9, cz + 1.6], [X(OP4.x1, 2.2), 2.2, cz + 1.6], [X(OP4.x1, 2.2), 2.2, cz - 1.6]], [9.4, 1.5, cz]], 0.015);
        decal(b, [[[X(OP4.x0, 1.9), 1.9, cz - 1.6], [X(OP4.x0, 1.9), 1.9, cz + 1.6], [X(OP4.x0, 2.2), 2.2, cz + 1.6], [X(OP4.x0, 2.2), 2.2, cz - 1.6]], [9.4, 1.5, cz]], 0.015);
        decal(b, [[[8.2, 0.9, zo(0.9)], [10.7, 0.9, zo(0.9)], [10.7, 1.15, zo(1.15)], [8.2, 1.15, zo(1.15)]], [9.4, 1.5, cz]], 0.015);
        // gate pylon on the inner shoulder: a tall fin with a lit edge and a beacon head
        b.set(STEEL, 0);
        b.hull([[10.2, OP4.top], [11.4, OP4.top], [11.0, 6.4], [10.6, 6.4]], 0.22, 0.12, cz - s * 1.9);
        b.set(OP_LIT, 4);
        b.box(10.8, 6.5, cz - s * 1.9, 0.22, 0.1, 0.14);
        // behind the gate, on the -x side: a shield emitter inside a segmented plate wall
        opShieldGen(b, -6.6, s * 6.6);
        if (s > 0)
            opPlates(b, 112, 158, 4);
        else
            opPlates(b, 202, 248, 4);
    });
    // a low plate run closing each bastion to the z gaps
    opPlates(b, 58, 68, 1, OP.R + 0.6);
    opPlates(b, 292, 302, 1, OP.R + 0.6);
    opMast(b);
    G2(() => {
        opMastG2(b);
        b.mirrored((s) => {
            const cz = s * OP4.z;
            // hazard chevrons at the bastion's foot on the corridor side, roof hatch, aerial, floodlight, door
            const zi = (y) => cz - s * OP4.hw(y);
            chevrons(b, [[[7.4, 0.05, zi(0.05)], [11.5, 0.05, zi(0.05)], [11.5, 0.45, zi(0.45)], [7.4, 0.45, zi(0.45)]], [9.4, 1.5, cz]], 6);
            hatch(b, 8.6, 4.3, cz + s * 0.3, 0.4);
            whip(b, 10.4, 4.3, cz + s * 1.2, 1.5, s > 0 ? RED : null);
            flood(b, [10.8, 6.1, cz - s * 2.05], [-0.4, -1, -s * 0.8]);
            b.set(PANEL);
            for (const x of [8.4, 10.5])
                decal(b, [[[x, 0.6, cz + s * OP4.hw(0.6)], [x + 0.06, 0.6, cz + s * OP4.hw(0.6)], [x + 0.06, 3.2, cz + s * OP4.hw(3.2)], [x, 3.2, cz + s * OP4.hw(3.2)]], [9.4, 1.5, cz]], 0.015);
            // emitter: a conduit from the base to the wall, bolts on the base
            b.set(DARK, 0);
            rod(b, [-7.4, 0.1, s * 7.4], [-8.2, 0.1, s * 8.2], 0.1, 4);
        });
    });
    return b.build([0, 0, 0], 0, 0);
}
/**
 * Frontline: the capture point's flag cloth ("outflag"): OP.flagW x OP.flagH, its top hoist corner at the origin,
 * flying toward +x and hanging down -y in three folds, drawn on both sides. The whole cloth is the team glow
 * (material 2) with a dimmer emblem patch (material 3), so it takes the drawing team's colour.
 */
function outflag() {
    const b = new MeshBuilder();
    const xs = [0, 0.8, 1.6, OP.flagW], zs = [0, 0.14, -0.1, 0.07], T = 0.012;
    for (const s of [1, -1]) {
        b.set([1, 1, 1], 2);
        for (let i = 0; i < 3; i++) {
            const dy = -0.03 * i;
            b.poly([[xs[i], dy + 0.03 * (i > 0), zs[i] + s * T], [xs[i + 1], dy, zs[i + 1] + s * T], [xs[i + 1], dy - OP.flagH, zs[i + 1] + s * T], [xs[i], dy + 0.03 * (i > 0) - OP.flagH, zs[i] + s * T]], [xs[i] + 0.4, -0.7, zs[i] - s * 3]);
        }
        // emblem: a diamond on the middle fold
        b.set([1, 1, 1], 3);
        const E = (x, y) => [x, y - 0.03, zs[1] + ((zs[2] - zs[1]) * (x - 0.8)) / 0.8 + s * (T + 0.03)];
        b.poly([E(0.9, -0.76), E(1.2, -0.38), E(1.5, -0.76), E(1.2, -1.14)], [1.2, -0.75, -s * 3]);
    }
    return b.build([0, 0, 0], 0, 0);
}
/**
 * Ruling 108: the Salvo rocket tank after Battlezone's Wolverine: a medium hover hull, a low turret carrying two boxed
 * missile pods on its sides (a 2 x 2 grid of lit tube mouths each; the salvo fires one missile from each pod) and a
 * coaxial minigun under the mantlet.
 */
function rocketTank() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(P1);
    b.loft([
        [-3.4, hsec(0.48, 0.9, 1.38, 1.55, 1.78, 1.55, 0.16)],
        [-3.0, hsec(0.3, 0.9, 1.44, 1.68, 1.9, 1.6, 0.2)],
        [2.5, hsec(0.3, 0.86, 1.42, 1.68, 1.9, 1.55, 0.2)],
        [3.6, hsec(0.58, 0.8, 0.95, 1.25, 1.45, 1.2, 0.06)],
    ], [2]);
    b.set(PANEL);
    b.quad([2.85, 1.36, -1.3], [2.93, 1.34, -1.3], [2.93, 1.34, 1.3], [2.85, 1.36, 1.3], [2.8, 0, 0]);
    b.mirrored((s) => {
        nacelle(b, -3.15, 2.7, s * 1.68, 0.12, 0.64, 0.44, [-1.9, 1.6]);
        skirtPlates(b, -2.7, 2.3, s * 2.13, 0.33, 0.86, 3);
        glowStripe(b, -1.8, 2.0, 1.04, s * 1.84);
        b.set(STEEL, 0);
        b.cyl(-3.7, 0.9, s * 0.95, 0.21, 0.23, 0.34, 6, "x", false);
        b.set([1, 1, 1], 3);
        b.disc(-3.7, 0.9, s * 0.95, 0.17, 6, "x", -1);
        b.set([1, 1, 1], 2);
        b.disc(3.48, 0.84, s * 1.08, 0.1, 4, "x", 1);
    });
    b.set(OLIVE, 0);
    b.box(-2.3, 1.55, 0, 0.6, 0.12, 0.9); // rear stowage
    // turret: a low chamfered block with the cupola, the pods on arms either side
    b.part = 1;
    b.set(P2, 1, 1);
    b.hull([[-1.2, 1.42], [1.1, 1.42], [1.4, 1.8], [1.0, 2.45], [-1.1, 2.45]], 0.85, 0.7);
    b.set([1, 1, 1], 2, 1);
    b.quad([-1.0, 2.46, -0.18], [-0.4, 2.46, -0.18], [-0.4, 2.46, 0.18], [-1.0, 2.46, 0.18], [0, 0, 0]);
    cupola(b, 0.2, 2.45, 0.3, 1);
    b.mirrored((s) => {
        b.set(GUN, 0, 1);
        b.box(0.0, 2.3, s * 0.85, 0.35, 0.12, 0.12); // pod arm
        b.set(P3, 1, 1);
        b.box(0.2, 2.75, s * 1.0, 1.5, 0.42, 0.36); // pod box
        b.set(DARK, 0, 1);
        b.box(1.71, 2.75, s * 1.0, 0.03, 0.4, 0.34); // face plate
        b.set([1, 1, 1], 3, 1);
        for (const dy of [-0.18, 0.18])
            for (const dz of [-0.14, 0.14])
                b.disc(1.75, 2.75 + dy, s * 1.0 + dz, 0.1, 6, "x", 1); // tube mouths
        b.set([1, 1, 1], 2, 1);
        b.box(-0.6, 3.18, s * 1.0, 0.6, 0.02, 0.2); // team strip on the pod top
    });
    b.part = 2;
    gunMinigun(b, 2.55, 2.3, 0, 1.45, 1.05, 3); // coaxial minigun (part 2: kicks on the shot)
    b.part = 0;
    G2(() => g2Salvo(b));
    return b.build([0.2, 1.42, 0], 0.95, 0.12, 0.1);
}
// ---------------------------------------------------------------- ruling 130: the drop pod sentry
/** Drop pod sentry dimensions: petal hinge (x from the centre, y), the head's rise, open angle, head pivot height,
 *  gun tips (x, y, z either side), the rocket pod (centre z, tube mouths x). The sim muzzles (buildings.json
 *  drop-pod-sentry muzzles) are the middle of the guns and of the tube pack. */
exports.DP = { hx: 1.42, hy: 4.3, rise: 1.6, ang: 2.6, pivotY: 4.45, gunTip: 2.25, gunY: 5.0, gunZ: 0.3, podZ: -1.08, tubeX: 0.97 };
const DP_TUBES = [[exports.DP.tubeX, 4.88, -0.9], [exports.DP.tubeX, 5.36, -1.26], [exports.DP.tubeX, 4.88, -1.26], [exports.DP.tubeX, 5.36, -0.9]];
const SCORCH = [0.12, 0.1, 0.09], SCORCH2 = [0.24, 0.2, 0.17], ABLATE = [0.33, 0.24, 0.17];
const R12 = Math.PI / 12;
/** Capsule radius at height y (the 12-sided frustum from y 0.7 to 4.0). */
const dpR = (y) => 2.72 - ((y - 0.7) / 3.3) * 0.67;
/**
 * An orbital drop capsule: a scorched heat-shield base, a team-tinted 12-sided capsule with ablative streaks, four
 * retro-thruster bells between four splayed landing legs, four stabiliser fins, a square hatch whose four petals (parts
 * 18-21) fold back, and a weapon head (part 1; guns part 2) that rises out of it: twin rapid guns and a 4-tube rocket
 * pod on its left. Blinking beacons on the head and the shoulder.
 */
function dropPod() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const HX = exports.DP.hx, GY = exports.DP.gunY, GZ = exports.DP.gunZ, CZ = exports.DP.podZ, CY = 5.12;
    // heat shield and capsule
    b.set(SCORCH, 0);
    b.cyl(0, 0, 0, 2.95, 2.82, 0.62, 12, "y", true, R12);
    b.set(ABLATE, 0);
    b.cyl(0, 0.6, 0, 2.86, 2.74, 0.12, 12, "y", false, R12);
    b.set(P2, 1);
    b.cyl(0, 0.7, 0, 2.72, 2.05, 3.3, 12, "y", false, R12);
    b.set(SCORCH2, 0);
    for (let i = 0; i < 12; i++) {
        const h = 0.22 + 0.34 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        decal(b, fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, 0.0, 1.0, 0, h), 0.012);
    }
    b.set([1, 1, 1], 2);
    b.cyl(0, 3.55, 0, dpR(3.55) + 0.02, dpR(3.7) + 0.02, 0.15, 12, "y", false, R12); // team glow band
    // shoulder deck, the hatch collar (its corners carried on gussets out of the shoulder), the rim, the dark well
    b.set(GUN, 0);
    b.disc(0, 4.0, 0, 2.05, 12, "y", 1, R12);
    b.cyl(0, 3.62, 0, 1.34 * Math.SQRT2, (HX + 0.16) * Math.SQRT2, 0.38, 4, "y", false, Math.PI / 4);
    b.mirrored((s) => { b.box(s * (HX + 0.08), 4.15, 0, 0.08, 0.15, HX + 0.16); b.box(0, 4.15, s * (HX + 0.08), HX, 0.15, 0.08); });
    b.set(BLACK, 0);
    b.quad([-HX, 4.012, -HX], [HX, 4.012, -HX], [HX, 4.012, HX], [-HX, 4.012, HX], [0, 3, 0]);
    // on the axes: a retro-thruster fairing, its bell hung clear of the heat shield, a stabiliser fin standing on it;
    // on the diagonals: a splayed landing leg, its brace and foot
    for (let k = 0; k < 4; k++) {
        let m = b.mark();
        b.set(GUN, 0);
        b.hull([[2.45, 1.05], [3.25, 1.05], [3.25, 1.4], [2.62, 2.0], [2.3, 2.0]], 0.32, 0.26);
        b.set(STEEL, 0);
        b.cyl(3.0, 0.76, 0, 0.36, 0.2, 0.34, 8, "y", false);
        b.set(BLACK, 0);
        b.disc(3.0, 0.82, 0, 0.32, 8, "y", -1);
        b.set([1, 0.55, 0.25], 3);
        b.disc(3.0, 0.8, 0, 0.19, 8, "y", -1);
        b.set(P3, 1);
        b.hull([[2.3, 2.0], [3.25, 2.1], [2.95, 3.2], [1.95, 3.8]], 0.07, 0.05);
        b.rotY(m, k * Math.PI / 2);
        m = b.mark();
        b.set(GUN, 0);
        rod(b, [2.4, 1.75, 0], [4.15, 0.22, 0], 0.17, 6);
        rod(b, [2.72, 0.8, 0], [3.95, 0.3, 0], 0.1, 5);
        b.box(2.42, 1.78, 0, 0.24, 0.24, 0.24);
        b.set(DARK, 0);
        b.cyl(4.18, 0.0, 0, 0.52, 0.42, 0.24, 8, "y", true);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
    }
    // the hatch petals: a square pyramid split into four, each hinged on its rim edge
    for (let k = 0; k < 4; k++) {
        const m = b.mark(), B0 = [HX, exports.DP.hy, -HX], B1 = [HX, exports.DP.hy, HX], A = [0.02, 6.05, 0], M = [0.84, 5.2, 0];
        b.part = 18 + k;
        b.set(P1, 1, 18 + k);
        b.tri(B0, B1, M, [0, 4.3, 0]);
        b.tri(B0, M, A, [0, 4.3, 0]);
        b.tri(M, B1, A, [0, 4.3, 0]);
        const inn = (p) => [p[0] - 0.07, p[1] - 0.06, p[2] * 0.97];
        b.set(GUN, 0, 18 + k);
        b.tri(inn(B0), inn(B1), inn(M), [4, 6.5, 0]);
        b.tri(inn(B0), inn(M), inn(A), [4, 6.5, 0]);
        b.tri(inn(M), inn(B1), inn(A), [4, 6.5, 0]);
        G2(() => {
            g2PodPetal(b, B0, B1, A, 18 + k);
            // the inner face (it lies open to the sky once the petal has folded back): a warning strip along the hinge, a lining pad
            const I0 = inn(B0), I1 = inn(B1), IM = inn(M), out = [4, 6.5, 0];
            chevrons(b, [[vlerp(I0, IM, 0.08), vlerp(I1, IM, 0.08), vlerp(I1, IM, 0.26), vlerp(I0, IM, 0.26)], out], 5);
            b.set(CANVAS, 0, 18 + k);
            panel(b, [[vlerp(I0, IM, 0.4), vlerp(I1, IM, 0.4), vlerp(I1, IM, 0.82), vlerp(I0, IM, 0.82)], out], 0.035, 0.1);
        });
        b.rotY(m, k * Math.PI / 2);
        b.part = 0;
    }
    beacon(b, -1.5, 4.3, 1.5, RED, 0.1, 0); // on a rim corner, clear of the petals' swing
    // the weapon head (rises out of the hatch): column, ring, armoured head, gun mantlet
    b.part = 1;
    b.set(STEEL, 0, 1);
    b.cyl(0, 2.7, 0, 0.55, 0.5, 1.8, 8, "y", false);
    b.set(GUN, 0, 1);
    b.cyl(0, 4.35, 0, 0.95, 0.9, 0.15, 10, "y", true);
    b.set(P2, 1, 1);
    b.hull([[-1.0, 4.5], [1.05, 4.5], [1.3, 4.95], [1.05, 5.55], [-0.85, 5.6], [-1.1, 5.1]], 0.75, 0.62);
    b.set(DARK, 0, 1);
    b.box(1.32, GY, 0, 0.12, 0.3, 0.55);
    // the cannon on the left of the head: an armoured sponson let into the head's side, a collar, then (part 2, recoils)
    // the sleeve, the barrel with its fume extractor and a ported muzzle brake ending on the muzzle (x 2.98)
    b.set(STEEL, 0, 1);
    b.hull([[-0.7, 4.8], [0.8, 4.8], [0.98, 4.98], [0.98, 5.26], [0.8, 5.44], [-0.55, 5.44], [-0.7, 5.3]], 0.36, 0.36, -0.98);
    b.set(DARK, 0, 1);
    b.cyl(0.98, CY, CZ, 0.23, 0.18, 0.14, 8, "x", false, Math.PI / 8);
    b.set([1, 1, 1], 2, 1);
    decal(b, qy(5.44, -0.5, 0.45, -1.2, -0.8, 1), 0.012); // team strip on the sponson
    b.set(GUN, 0, 2);
    b.cyl(1.0, CY, CZ, 0.18, 0.16, 0.75, 8, "x", true, Math.PI / 8);
    b.set(STEEL, 0, 2);
    b.cyl(1.75, CY, CZ, 0.12, 0.11, 0.97, 8, "x", false, Math.PI / 8);
    b.set(DARK, 0, 2);
    b.box(2.835, CY, CZ, 0.115, 0.17, 0.19); // the bore (near mesh) sits on the muzzle 3 cm ahead of this face
    // the ready-ammunition bin on the right of the head
    b.set(OLIVE, 0, 1);
    b.box(-0.3, 5.05, 0.84, 0.45, 0.27, 0.2);
    beacon(b, -0.62, 5.58, 0.32, AMBER, 0.11, 1);
    // twin machine guns (part 2): cooling jackets, barrels, flash hiders ending on the muzzles (x DP.gunTip)
    b.mirrored((s) => {
        b.set(DARK, 0, 2);
        b.cyl(1.44, GY, s * GZ, 0.115, 0.1, 0.5, 6, "x", true);
        b.set(GUN, 0, 2);
        b.cyl(1.94, GY, s * GZ, 0.05, 0.05, 0.14, 5, "x", false);
        b.set(DARK, 0, 2);
        b.cyl(exports.DP.gunTip - 0.19, GY, s * GZ, 0.065, 0.1, 0.19, 6, "x", false);
        b.set(GBLK, 0, 2);
        b.disc(exports.DP.gunTip - 0.04, GY, s * GZ, 0.09, 6, "x", 1);
    });
    G2(() => g2DropPod(b));
    b.part = 0;
    const m = b.build([0, exports.DP.pivotY, 0], 0, 0, 0.25);
    m.pod = [exports.DP.hx, exports.DP.hy, exports.DP.rise, exports.DP.ang];
    return m;
}
// ---------------------------------------------------------------- ruling 132 (FB1): forward base defences
/** Forward base turret: petal hinge (half size, height), the head's rise and the petals' open angle, head pivot, gun tip / height / spacing (buildings.json fb-turret muzzle [tip, y, 0]). */
exports.FBT = { hx: 1.45, hy: 2.8, rise: 1.5, ang: 2.5, pivotY: 3.4, gunTip: 2.35, gunY: 3.95, gunZ: 0.3 };
/**
 * A forward base's fold-out turret: a low octagonal armoured casing on a footing with four outrigger feet, hazard
 * bands and a team glow band; a square roof hatch of four petals (parts 18-21) that fold back, and a gun head (part 1,
 * guns part 2) that rises out of it: an armoured head with twin autocannon (the Gun Tower's weapon), a sensor block
 * and a beacon. Uses the drop pod's hatch shader (uPod).
 */
function fbTurret() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R8 = Math.PI / 8;
    b.set(CON2, 0);
    b.cyl(0, -0.6, 0, 3.0, 3.0, 1.0, 8, "y", false, R8);
    b.cyl(0, 0.4, 0, 3.0, 2.7, 0.2, 8, "y", false, R8);
    b.set(P2, 1);
    b.cyl(0, 0.6, 0, 2.6, 2.25, 2.2, 8, "y", false, R8);
    b.set(DARK, 0);
    b.cyl(0, 1.25, 0, 2.53, 2.5, 0.12, 8, "y", false, R8);
    b.set([1, 1, 1], 2);
    b.cyl(0, 2.2, 0, 2.33, 2.3, 0.14, 8, "y", false, R8); // team glow band
    b.set(GUN, 0);
    b.disc(0, 2.8, 0, 2.25, 8, "y", 1, R8);
    b.mirrored((s) => { b.box(s * (exports.FBT.hx + 0.07), 2.9, 0, 0.07, 0.12, exports.FBT.hx + 0.14); b.box(0, 2.9, s * (exports.FBT.hx + 0.07), exports.FBT.hx, 0.12, 0.07); });
    b.set(BLACK, 0);
    b.quad([-exports.FBT.hx, 2.812, -exports.FBT.hx], [exports.FBT.hx, 2.812, -exports.FBT.hx], [exports.FBT.hx, 2.812, exports.FBT.hx], [-exports.FBT.hx, 2.812, exports.FBT.hx], [0, 2, 0]);
    // outrigger feet on the diagonals (folded out with the base), hazard bands between them
    for (let k = 0; k < 4; k++) {
        const m = b.mark();
        b.set(GUN, 0);
        rod(b, [2.2, 1.2, 0], [3.55, 0.2, 0], 0.14, 6);
        b.box(2.25, 1.2, 0, 0.22, 0.22, 0.22);
        b.set(DARK, 0);
        b.cyl(3.6, 0.0, 0, 0.45, 0.38, 0.22, 8, "y", true);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
        const h = b.mark();
        b.set(HAZARD, 0);
        b.box(2.47, 0.95, 0, 0.04, 0.22, 0.55);
        b.rotY(h, k * Math.PI / 2);
    }
    // the roof hatch: a low square pyramid split into four petals, each hinged on its rim edge
    for (let k = 0; k < 4; k++) {
        const m = b.mark(), B0 = [exports.FBT.hx, exports.FBT.hy, -exports.FBT.hx], B1 = [exports.FBT.hx, exports.FBT.hy, exports.FBT.hx], A = [0.02, exports.FBT.hy + 1.2, 0], M = [0.75, exports.FBT.hy + 0.72, 0];
        b.part = 18 + k;
        b.set(P1, 1, 18 + k);
        b.tri(B0, B1, M, [0, exports.FBT.hy, 0]);
        b.tri(B0, M, A, [0, exports.FBT.hy, 0]);
        b.tri(M, B1, A, [0, exports.FBT.hy, 0]);
        const inn = (p) => [p[0] - 0.06, p[1] - 0.05, p[2] * 0.97];
        b.set(GUN, 0, 18 + k);
        b.tri(inn(B0), inn(B1), inn(M), [4, 6, 0]);
        b.tri(inn(B0), inn(M), inn(A), [4, 6, 0]);
        b.tri(inn(M), inn(B1), inn(A), [4, 6, 0]);
        G2(() => { b.set(HAZARD, 0, 18 + k); b.quad([exports.FBT.hx + 0.01, exports.FBT.hy + 0.02, -exports.FBT.hx * 0.9], [exports.FBT.hx + 0.01, exports.FBT.hy + 0.02, exports.FBT.hx * 0.9], [exports.FBT.hx - 0.2, exports.FBT.hy + 0.17, exports.FBT.hx * 0.75], [exports.FBT.hx - 0.2, exports.FBT.hy + 0.17, -exports.FBT.hx * 0.75], [0, exports.FBT.hy - 1, 0]); });
        b.rotY(m, k * Math.PI / 2);
        b.part = 0;
    }
    beacon(b, -1.6, 2.8, 1.05, AMBER, 0.1, 0);
    // the gun head (rises out of the hatch): column, ring, armoured head, twin autocannon
    b.part = 1;
    b.set(STEEL, 0, 1);
    b.cyl(0, 1.5, 0, 0.45, 0.42, 1.6, 8, "y", false);
    b.set(GUN, 0, 1);
    b.cyl(0, 3.05, 0, 0.85, 0.8, 0.14, 10, "y", true);
    b.set(P2, 1, 1);
    b.hull([[-0.95, 3.2], [0.95, 3.2], [1.2, 3.65], [0.95, 4.45], [-0.8, 4.5], [-1.05, 3.85]], 0.72, 0.6);
    b.set(DARK, 0, 1);
    b.box(1.2, exports.FBT.gunY, 0, 0.1, 0.28, 0.5); // mantlet
    b.set(GLASS, 0, 1);
    b.box(0.35, 4.56, -0.38, 0.25, 0.1, 0.16); // sensor block
    b.set([1, 1, 1], 2, 1);
    b.quad([-1.06, 3.65, -0.5], [-1.06, 3.65, 0.5], [-1.06, 4.05, 0.5], [-1.06, 4.05, -0.5], [0, 3.85, 0]); // team plate
    beacon(b, -0.55, 4.5, 0.32, RED, 0.09, 1);
    // designer 21 Nov: a real cannon in the middle (recoil sleeve, banded barrel, ported brake) and a machine gun on a
    // pod either side (receiver, perforated jacket, barrel, flash hider, ammo can), like the Gun Tower
    b.set(DARK, 0, 2);
    b.cyl(1.15, exports.FBT.gunY, 0, 0.24, 0.24, 0.45, 12, "x", false); // recoil sleeve
    b.set(GUN, 0, 2);
    b.cyl(1.55, exports.FBT.gunY, 0, 0.16, 0.13, 2.3, 12, "x", false); // barrel
    b.set(DARK, 0, 2);
    for (const x of [2.3, 3.0])
        b.cyl(x, exports.FBT.gunY, 0, 0.175, 0.175, 0.1, 12, "x", false); // bands
    b.box(3.95, exports.FBT.gunY, 0, 0.14, 0.23, 0.23); // muzzle brake
    b.set([0.08, 0.08, 0.08], 0, 2);
    b.mirrored((sd) => b.box(3.95, exports.FBT.gunY, sd * 0.235, 0.08, 0.1, 0.01));
    for (const sd of [-1, 1]) {
        const z = sd * 0.88, y = exports.FBT.gunY - 0.12;
        b.set(P2, 1, 1);
        b.box(0.55, y, sd * 0.78, 0.35, 0.16, 0.14); // pod off the head
        b.set(DARK, 0, 2);
        b.box(1.0, y, z, 0.22, 0.12, 0.1); // receiver
        b.cyl(1.2, y, z, 0.085, 0.085, 0.8, 8, "x", false); // perforated jacket
        b.set([0.06, 0.06, 0.06], 0, 2);
        for (let i = 0; i < 4; i++)
            b.box(1.32 + i * 0.17, y + 0.08, z, 0.035, 0.01, 0.04);
        b.set(GUN, 0, 2);
        b.cyl(2.0, y, z, 0.045, 0.045, 0.62, 6, "x", false); // barrel
        b.set(DARK, 0, 2);
        b.cyl(2.6, y, z, 0.065, 0.055, 0.12, 6, "x"); // flash hider
        b.set(OLIVE, 0, 1);
        b.box(0.75, y - 0.2, z, 0.14, 0.1, 0.09); // ammo can
    }
    b.part = 0;
    const m = b.build([0, exports.FBT.pivotY, 0], 0, 0, 0.3);
    m.pod = [exports.FBT.hx, exports.FBT.hy, exports.FBT.rise, exports.FBT.ang];
    return m;
}
/** Barricade plate hinge (x, y) and fold angle: the plate (part 18) swings up from lying flat outward. */
exports.FBW = { hx: 0.32, hy: 0.35, ang: Math.PI / 2 };
/**
 * A forward base's fold-up barricade segment (14 m, facing +x outward): a steel sled rail on the ground with hinge
 * knuckles, and one armour plate (part 18, the drop pod's petal shader) that swings up from lying flat in front:
 * chamfered top, vertical ribs and two struts behind, a hazard band, firing slits and a team stripe.
 */
function fbWall() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    b.set(STEEL, 0);
    b.hull([[-0.9, -0.3], [0.55, -0.3], [0.45, 0.32], [-0.8, 0.32]], 6.9, 6.9); // sled rail
    b.set(GUN, 0);
    for (const z of [-6, -3, 0, 3, 6])
        b.cyl(exports.FBW.hx, exports.FBW.hy, z - 0.35, 0.16, 0.16, 0.7, 6, "z", true); // hinge knuckles
    b.set(HAZARD, 0);
    b.mirrored((s) => b.box(-0.6, 0.33, s * 6.7, 0.25, 0.02, 0.2));
    b.part = 18;
    b.set(P2, 1, 18);
    b.hull([[-0.12, 0.35], [0.32, 0.35], [0.32, 2.75], [0.12, 3.05], [-0.12, 2.9]], 6.85, 6.75);
    b.set(DARK, 0, 18);
    for (const z of [-4.6, -2.3, 0, 2.3, 4.6])
        b.box(0.33, 1.7, z, 0.02, 1.25, 0.04); // plate joints
    b.set(BLACK, 0, 18);
    for (const z of [-3.45, 1.15, 5.75])
        b.box(0.33, 2.3, z - 0.6, 0.02, 0.07, 0.4); // firing slits
    b.set(HAZARD, 0, 18);
    b.box(0.33, 0.62, 0, 0.015, 0.14, 6.8);
    b.set([1, 1, 1], 2, 18);
    b.box(0.2, 2.93, 0, 0.1, 0.03, 6.0); // team stripe on the top edge
    b.set(GUN, 0, 18);
    for (const z of [-5.2, -1.7, 1.7, 5.2])
        b.box(-0.2, 1.6, z, 0.1, 1.2, 0.08); // ribs behind
    G2(() => { b.set(GUN, 0, 18); for (const z of [-3.5, 3.5])
        rod(b, [-0.15, 2.4, z], [-1.3, 0.35, z], 0.07, 5); });
    b.part = 0;
    const m = b.build([0, 0, 0], 0, 0);
    m.pod = [exports.FBW.hx, exports.FBW.hy, 0, exports.FBW.ang];
    return m;
}
/** A petal's outer face detail: a hazard band along the hinge, a team panel, bolts along the hinge, an inner rib. */
function g2PodPetal(b, B0, B1, A, part) {
    const T = [[vlerp(B0, A, 0.05), vlerp(B1, A, 0.05), vlerp(B1, A, 0.2), vlerp(B0, A, 0.2)], [0, 4.3, 0]];
    b.part = part;
    chevrons(b, T, 6);
    b.set(P3, 1, part);
    panel(b, [[vlerp(B0, A, 0.32), vlerp(B1, A, 0.32), vlerp(vlerp(B1, A, 0.62), vlerp(B0, A, 0.62), 0.15), vlerp(vlerp(B0, A, 0.62), vlerp(B1, A, 0.62), 0.15)], [0, 4.3, 0]], 0.04, 0.1);
    b.set(DARK, 0, part);
    bolts(b, vlerp(B0, B1, 0.08), vlerp(B1, B0, 0.08), 7, [1, 0.6, 0], 0.05);
    b.set(STEEL, 0, part);
    rod(b, [B0[0] - 0.12, B0[1] + 0.02, 0], [A[0] + 0.1, A[1] - 0.12, 0], 0.05, 3);
}
/** Drop pod near detail: scorch streaks, team panels, warning stripes, bolts, vents, hoses, antenna, rotary barrels. */
function g2DropPod(b) {
    const part = b.part;
    b.part = 0;
    for (let i = 0; i < 12; i++) {
        const u = 0.2 + 0.6 * (((Math.sin(i * 7.31) * 9173.1) % 1 + 1) % 1);
        b.set(SCORCH, 0);
        decal(b, fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, u, u + 0.08, 0, 0.55 + 0.25 * (i % 3) / 2), 0.02);
        if (i % 3 === 2) { } // the faces behind the thruster fairings and fins stay plain
        else if (i % 2 === 0) {
            b.set(P1, 1);
            panel(b, fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, 0.12, 0.88, 0.5, 0.78), 0.05, 0.12);
        }
        else
            grille(b, fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, 0.25, 0.75, 0.55, 0.72), 3);
        b.set(DARK, 0);
        bolts(b, fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, 0, 1, 0.9, 0.9)[0][0], fq(12, R12, 2.72, 2.05, 0.7, 3.3, i, 0, 1, 0.9, 0.9)[0][1], 3, [Math.cos(i * Math.PI / 6 + R12 + Math.PI / 12), 0.25, Math.sin(i * Math.PI / 6 + R12 + Math.PI / 12)], 0.045);
    }
    b.mirrored((s) => { chevrons(b, qx(s * (exports.DP.hx + 0.165), -exports.DP.hx, exports.DP.hx, 4.03, 4.27, s), 8); chevrons(b, qz(s * (exports.DP.hx + 0.165), -exports.DP.hx, exports.DP.hx, 4.03, 4.27, s), 8); });
    for (let k = 0; k < 4; k++) {
        const m = b.mark();
        b.set(HAZARD, 0);
        b.box(2.42, 1.78, 0, 0.25, 0.08, 0.25);
        b.set(STEEL, 0);
        rod(b, [2.6, 1.45, 0.16], [3.5, 0.62, 0.16], 0.05, 4);
        rod(b, [2.6, 1.45, -0.16], [3.5, 0.62, -0.16], 0.05, 4); // leg rams
        b.set(DARK, 0);
        b.cyl(4.18, 0.24, 0, 0.2, 0.16, 0.18, 6, "y", false);
        b.rotY(m, Math.PI / 4 + k * Math.PI / 2);
        const n = b.mark();
        b.set(DARK, 0);
        b.cyl(3.0, 0.97, 0, 0.29, 0.29, 0.08, 8, "y", false); // nozzle collar
        chevrons(b, qx(3.25, -0.28, 0.28, 1.1, 1.36, 1), 3); // warning strip on the fairing
        b.set(MARK, 0);
        b.mirrored((s) => decal(b, [[[2.5, 2.3, s * 0.066], [2.98, 2.36, s * 0.066], [2.84, 2.9, s * 0.059], [2.36, 3.0, s * 0.058]], [2.6, 2.7, 0]], 0.01)); // fin marking
        b.rotY(n, k * Math.PI / 2);
    }
    whip(b, 1.5, 4.3, -1.5, 0.5, RED, 0); // a stub aerial on a rim corner, under the sweep of the barrels
    // head: side armour, a rear vent and team strip (on the rear plates), the ammunition feed, a sensor, a gunner's sight
    b.part = 1;
    lampX(b, 1.2, 5.38, 0.42, 0.1, 1, LAMP, 1); // searchlight beside the guns
    const RL = (t, z) => [-1.0 - 0.1 * t, 4.5 + 0.6 * t, z], RU = (t, z) => [-1.1 + 0.25 * t, 5.1 + 0.5 * t, z];
    grille(b, [[RL(0.2, -0.45), RL(0.2, 0.45), RL(0.85, 0.45), RL(0.85, -0.45)], [0, 4.9, 0]], 3);
    b.set([1, 1, 1], 2, 1);
    decal(b, [[RU(0.3, -0.4), RU(0.3, 0.4), RU(0.62, 0.4), RU(0.62, -0.4)], [0, 5.3, 0]], 0.012);
    b.set(DARK, 0, 1);
    b.box(-0.3, 5.33, 0.84, 0.3, 0.02, 0.06); // bin lid handle
    b.set(RUBBER, 0, 1);
    rod(b, [0.1, 5.05, 0.92], [1.26, 4.95, 0.56], 0.05, 4); // feed chute to the guns
    sensorDome(b, 0.55, 5.55, 0.3, 0.2, 1);
    b.set(DARK, 0, 1);
    b.box(0.82, 5.62, -0.28, 0.13, 0.09, 0.15); // sight housing
    b.set(COOLWIN, 4, 1);
    b.quad([0.952, 5.57, -0.38], [0.952, 5.57, -0.18], [0.952, 5.68, -0.18], [0.952, 5.68, -0.38], [0.8, 5.62, -0.28]);
    hatch(b, -0.2, 5.585, -0.22, 0.26, 1);
    b.part = 2;
    b.mirrored((s) => {
        b.set(STEEL, 0, 2);
        b.cyl(1.6, exports.DP.gunY, s * exports.DP.gunZ, 0.125, 0.125, 0.06, 6, "x", false); // jacket band
        b.set(GBLK, 0, 2);
        b.quad([2.76, 5.02, exports.DP.podZ + s * 0.2], [2.91, 5.02, exports.DP.podZ + s * 0.2], [2.91, 5.22, exports.DP.podZ + s * 0.2], [2.76, 5.22, exports.DP.podZ + s * 0.2], [2.85, 5.12, exports.DP.podZ]); // brake port
    });
    b.disc(2.98, 5.12, exports.DP.podZ, 0.09, 6, "x", 1); // bore, on the muzzle point
    b.set(DARK, 0, 2);
    b.cyl(2.02, 5.12, exports.DP.podZ, 0.165, 0.165, 0.3, 8, "x", true, Math.PI / 8); // fume extractor
    b.part = part;
}
const vadd = (a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]];
const vsub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
const vmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vdot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
const vcross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
const vnorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vlerp = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
const qc = (q) => vmul(q.reduce((s, p) => vadd(s, p), [0, 0, 0]), 1 / q.length);
/** Unit normal of a face quad, pointing away from its inside point. */
function qn(Q) { let n = vnorm(vcross(vsub(Q[0][1], Q[0][0]), vsub(Q[0][3], Q[0][0]))); if (vdot(n, vsub(qc(Q[0]), Q[1])) < 0)
    n = vmul(n, -1); return n; }
/** Point (u, v) of a quad (bilinear). */
const qp = (q, u, v) => vlerp(vlerp(q[0], q[1], u), vlerp(q[3], q[2], u), v);
/** Sub-rectangle of a face quad. */
const qsub = (Q, u0, u1, v0, v1) => [[qp(Q[0], u0, v0), qp(Q[0], u1, v0), qp(Q[0], u1, v1), qp(Q[0], u0, v1)], Q[1]];
/** Axis-aligned face quads: a wall facing ±x at x = k, a wall facing ±z at z = k, a floor / roof facing ±y at y = k. */
const qx = (k, z0, z1, y0, y1, s = 1) => [[[k, y0, z0], [k, y0, z1], [k, y1, z1], [k, y1, z0]], [k - s * 2, (y0 + y1) / 2, (z0 + z1) / 2]];
const qz = (k, x0, x1, y0, y1, s = 1) => [[[x0, y0, k], [x1, y0, k], [x1, y1, k], [x0, y1, k]], [(x0 + x1) / 2, (y0 + y1) / 2, k - s * 2]];
const qy = (k, x0, x1, z0, z1, s = 1) => [[[x0, k, z0], [x1, k, z0], [x1, k, z1], [x0, k, z1]], [(x0 + x1) / 2, k - s * 2, (z0 + z1) / 2]];
/** A rectangle (u0..u1 across, v0..v1 up) on face i of an n-sided frustum built by cyl(cx, y0, cz, r0, r1, h, n, "y", ?, rot). */
function fq(n, rot, r0, r1, y0, h, i, u0, u1, v0, v1, cx = 0, cz = 0) {
    const P = (a, v) => { const r = r0 + (r1 - r0) * v; return [cx + Math.cos(a) * r, y0 + v * h, cz + Math.sin(a) * r]; };
    const a0 = (i / n) * Math.PI * 2 + rot, a1 = ((i + 1) / n) * Math.PI * 2 + rot;
    const F = (u, v) => vlerp(P(a0, v), P(a1, v), u);
    return [[F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], [cx, y0 + h * (v0 + v1) / 2, cz]];
}
const BLACK = [0.07, 0.07, 0.07], MARK = [0.8, 0.8, 0.74], LAMP = [1.0, 0.9, 0.68], RED = [1.0, 0.16, 0.1], AMBER = [1.0, 0.62, 0.12];
const WARMWIN = [1.0, 0.78, 0.42], COOLWIN = [0.55, 0.9, 1.0], SOLAR = [0.1, 0.16, 0.3];
/** A flat decal on a face (lifted a little off it). */
function decal(b, Q, lift = 0.015) { const n = qn(Q), o = vmul(n, lift); b.poly(Q[0].map((p) => vadd(p, o)), vsub(qc(Q[0]), n)); }
/** A raised, bevelled plate on a face (armour block, door, hatch, access panel): 10 triangles. */
function panel(b, Q, th = 0.05, bev = 0.14) {
    const n = qn(Q), c = qc(Q[0]), ins = vsub(c, n);
    const o = Q[0].map((p) => vadd(vadd(c, vmul(vsub(p, c), 1 - bev)), vmul(n, th)));
    b.poly(o, ins);
    for (let i = 0; i < 4; i++)
        b.poly([Q[0][i], Q[0][(i + 1) % 4], o[(i + 1) % 4], o[i]], ins);
}
/** A louvred grille on a face: a black backing and n slats tilted like louvres. */
function grille(b, Q, n, col = [0.34, 0.36, 0.36]) {
    const part = b.part;
    b.set(BLACK, 0, part);
    decal(b, Q, 0.012);
    const nn = qn(Q), ins = vsub(qc(Q[0]), nn);
    b.set(col, 0, part);
    for (let i = 0; i < n; i++) {
        const t0 = (i + 0.12) / n, t1 = (i + 0.62) / n, q = Q[0];
        b.poly([vadd(qp(q, 0.04, t0), vmul(nn, 0.02)), vadd(qp(q, 0.96, t0), vmul(nn, 0.02)), vadd(qp(q, 0.96, t1), vmul(nn, 0.06)), vadd(qp(q, 0.04, t1), vmul(nn, 0.06))], ins);
    }
}
/** Hazard chevrons on a face: a yellow backing with n leaning black bars. */
function chevrons(b, Q, n) {
    const part = b.part;
    b.set(HAZARD, 0, part);
    decal(b, Q, 0.012);
    b.set(BLACK, 0, part);
    for (let i = 0; i < n; i++) {
        const u0 = (i + 0.05) / n, u1 = (i + 0.5) / n, sh = 0.45 / n, q = Q[0];
        decal(b, [[qp(q, u0, 0), qp(q, u1, 0), qp(q, Math.min(1, u1 + sh), 1), qp(q, Math.min(1, u0 + sh), 1)], Q[1]], 0.022);
    }
}
/** A line on a surface from a to c (panel line, strap, marking): width w, the surface normal given. */
function seam(b, a, c, nrm, w = 0.05, lift = 0.014) {
    const n = vnorm(nrm), s = vmul(vnorm(vcross(vsub(c, a), n)), w / 2), o = vmul(n, lift);
    b.poly([vadd(vsub(a, s), o), vadd(vsub(c, s), o), vadd(vadd(c, s), o), vadd(vadd(a, s), o)], vsub(vlerp(a, c, 0.5), n));
}
/** n bolt heads (small diamonds) along a to c on a surface. */
function bolts(b, a, c, n, nrm, s = 0.05) {
    const nn = vnorm(nrm), d = vmul(vnorm(vsub(c, a)), s), e = vmul(vnorm(vcross(vsub(c, a), nn)), s), o = vmul(nn, 0.02);
    for (let i = 0; i < n; i++) {
        const p = vadd(vlerp(a, c, (i + 0.5) / n), o);
        b.poly([vsub(p, d), vsub(p, e), vadd(p, d), vadd(p, e)], vsub(p, nn));
    }
}
/** A thin tube between two points (strut, piston, cable, handrail): n sides, no caps. */
function rod(b, a, c, r = 0.04, n = 3) {
    const d = vsub(c, a), L = Math.hypot(d[0], d[1], d[2]);
    if (L < 1e-6)
        return;
    const ax = vmul(d, 1 / L), up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = vnorm(vcross(ax, up)), v = vcross(ax, u), mid = vlerp(a, c, 0.5);
    const ring = (p) => { const o = []; for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        o.push(vadd(p, vadd(vmul(u, Math.cos(t) * r), vmul(v, Math.sin(t) * r))));
    } return o; };
    const A = ring(a), C = ring(c);
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        b.poly([A[i], A[j], C[j], C[i]], mid);
    }
}
/** A whip antenna on a small base, with a blinking tip beacon (material 5) unless `tip` is null. */
function whip(b, x, y, z, h, tip = RED, part = b.part) {
    b.set(GUN, 0, part);
    b.cyl(x, y, z, 0.07, 0.05, 0.14, 5, "y", false);
    b.set(DARK, 0, part);
    rod(b, [x, y + 0.14, z], [x, y + h, z], 0.018, 3);
    if (tip) {
        b.set(tip, 5, part);
        b.box(x, y + h, z, 0.045, 0.045, 0.045);
    }
}
/** A hatch lid on a deck (facing up): a lid, a hinge and a grab handle. */
function hatch(b, x, y, z, r, part = b.part, col = GUN) {
    b.set(col, col === GUN ? 0 : 1, part);
    b.cyl(x, y, z, r, r * 0.9, 0.05, 6, "y", false);
    b.disc(x, y + 0.05, z, r * 0.9, 6, "y", 1);
    b.set(DARK, 0, part);
    b.box(x - r * 0.85, y + 0.05, z, r * 0.12, 0.04, r * 0.4);
    rod(b, [x + r * 0.35, y + 0.09, z - r * 0.3], [x + r * 0.35, y + 0.09, z + r * 0.3], 0.02, 3);
}
/** A sensor dome: a steel collar, a glass dome and a small lit eye. */
function sensorDome(b, x, y, z, r, part = b.part) {
    b.set(STEEL, 0, part);
    b.cyl(x, y, z, r * 1.1, r, r * 0.35, 6, "y", false);
    b.set(GLASS, 0, part);
    b.ball(x, y + r * 0.35, z, r, 0, 0.8);
    b.set([1, 1, 1], 2, part);
    b.box(x + r * 0.8, y + r * 0.5, z, r * 0.12, r * 0.12, r * 0.2);
}
/** A headlamp looking along +x (dir 1) or -x: a dark housing with a lit lens (material 4). */
function lampX(b, x, y, z, r, dir = 1, col = LAMP, part = b.part) {
    b.set(DARK, 0, part);
    b.box(x - dir * r * 0.6, y, z, r * 0.6, r * 1.15, r * 1.15);
    b.set(col, 4, part);
    b.disc(x + dir * 0.012, y, z, r, 6, "x", dir);
}
/** A rear thruster looking along -x: a steel bell with a dark throat ring and a lit core. */
function thruster(b, x, y, z, r, len, part = b.part) {
    b.set(STEEL, 0, part);
    b.cyl(x - len, y, z, r * 1.15, r * 0.8, len, 8, "x", false);
    b.set(DARK, 0, part);
    b.cyl(x - len - 0.02, y, z, r * 1.22, r * 1.15, 0.1, 8, "x", false);
    b.set(BLACK, 0, part);
    b.cyl(x - len, y, z, r * 1.05, r * 0.5, len * 0.6, 8, "x", false);
    b.set([1, 1, 1], 3, part);
    b.disc(x - len * 0.45, y, z, r * 0.62, 8, "x", -1);
}
/** A rooftop / deck fan: a round housing, a dark well, four blades over a faint glow and a hub. */
function fan(b, x, y, z, r, h = 0.3, part = b.part) {
    b.set(STEEL, 0, part);
    b.cyl(x, y, z, r * 1.08, r, h, 8, "y", false);
    b.set(BLACK, 0, part);
    b.disc(x, y + h * 0.5, z, r, 8, "y", 1);
    b.set([0.9, 0.55, 0.25], 4, part);
    b.disc(x, y + h * 0.52, z, r * 0.45, 6, "y", 1);
    b.set(GUN, 0, part);
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a), w = r * 0.26;
        b.poly([[x + c * r * 0.15 - s * w * 0.4, y + h * 0.8, z + s * r * 0.15 + c * w * 0.4], [x + c * r * 0.92 - s * w, y + h * 0.92, z + s * r * 0.92 + c * w], [x + c * r * 0.92 + s * w, y + h * 0.7, z + s * r * 0.92 - c * w], [x + c * r * 0.15 + s * w * 0.4, y + h * 0.72, z + s * r * 0.15 - c * w * 0.4]], [x, y - 1, z]);
    }
    b.set(DARK, 0, part);
    b.cyl(x, y + h * 0.6, z, r * 0.18, r * 0.12, h * 0.45, 5, "y", true);
}
/** Rooftop machinery: a steel cabinet with a fan on top and a grille on one side. */
function acUnit(b, x, y, z, hx, hz, hy = 0.4) {
    b.set(STEEL, 0);
    b.box(x, y + hy, z, hx, hy, hz);
    fan(b, x, y + hy * 2, z, Math.min(hx, hz) * 0.72, 0.14);
    grille(b, qz(z + hz, x - hx * 0.8, x + hx * 0.8, y + hy * 0.35, y + hy * 1.7, 1), 4);
    b.set(HAZARD, 0);
    b.box(x, y + 0.05, z, hx + 0.03, 0.05, hz + 0.03);
}
/** A window on a wall face: a dark frame with glass, or a lit pane (material 4) when `lit` is given. */
function win(b, Q, lit = null) {
    b.set(GUN, 0);
    panel(b, Q, 0.07, 0.03);
    if (lit)
        b.set(lit, 4);
    else
        b.set(GLASS, 0);
    decal(b, qsub(Q, 0.1, 0.9, 0.12, 0.88), 0.085);
}
/** n windows side by side across a face strip; `lit(i)` gives the lit colour of pane i (or null for dark glass). */
function winRow(b, Q, n, lit = () => null, fill = 0.7) {
    for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, w = (fill / n) / 2;
        win(b, qsub(Q, u - w, u + w, 0, 1), lit(i));
    }
}
/** A sign board on a wall face: a dark board, a team-lit plate and dark glyph bars (lettering at a distance). */
function sign(b, Q, glyphs = 4) {
    b.set(DARK, 0);
    panel(b, Q, 0.1, 0.02);
    b.set([1, 1, 1], 2);
    decal(b, qsub(Q, 0.06, 0.94, 0.14, 0.86), 0.115);
    b.set(BLACK, 0);
    for (let i = 0; i < glyphs; i++) {
        const u = 0.14 + (i / glyphs) * 0.74, w = (0.74 / glyphs) * (i % 3 === 1 ? 0.35 : 0.62);
        decal(b, qsub(Q, u, u + w, 0.3, i % 2 ? 0.7 : 0.58), 0.125);
    }
}
/** A personnel door on a wall face: a dark leaf in a steel frame with a lit lamp over it and a handle. */
function door(b, Q) {
    b.set(STEEL, 0);
    panel(b, Q, 0.08, 0.02);
    b.set([0.1, 0.11, 0.11], 0);
    decal(b, qsub(Q, 0.12, 0.88, 0.0, 0.92), 0.095);
    b.set(GUN, 0);
    decal(b, qsub(Q, 0.7, 0.8, 0.42, 0.5), 0.105);
    b.set(HAZARD, 0);
    decal(b, qsub(Q, 0.12, 0.88, 0.0, 0.06), 0.105);
    b.set(LAMP, 4);
    decal(b, qsub(Q, 0.3, 0.7, 1.04, 1.14), 0.06);
}
/** A handrail along a polyline: posts at each point and a top and a mid rail. */
function railing(b, pts, h = 1.0, closed = false, col = GUN, mid = true) {
    b.set(col, 0);
    for (const p of pts)
        rod(b, p, [p[0], p[1] + h, p[2]], 0.035, 3);
    for (let i = 0; i + 1 < pts.length || (closed && i < pts.length); i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        rod(b, [p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], 0.035, 3);
        if (mid)
            rod(b, [p[0], p[1] + h * 0.5, p[2]], [q[0], q[1] + h * 0.5, q[2]], 0.025, 3);
    }
}
const ringPts = (r, y, n, rot = 0, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2 + rot) * r, y, cz + Math.sin((i / n) * Math.PI * 2 + rot) * r]);
/** A ladder from a to c: two stringers `w` apart along the direction `side`, and rungs. */
function ladderAt(b, a, c, side, w = 0.5, step = 0.55) {
    const s = vmul(vnorm(side), w / 2), L = Math.hypot(...vsub(c, a)), n = Math.max(2, Math.floor(L / step));
    b.set(GUN, 0);
    rod(b, vsub(a, s), vsub(c, s), 0.03, 3);
    rod(b, vadd(a, s), vadd(c, s), 0.03, 3);
    for (let i = 1; i < n; i++) {
        const p = vlerp(a, c, i / n);
        rod(b, vsub(p, s), vadd(p, s), 0.022, 3);
    }
}
/** A floodlight on a short arm: a housing and a lit lens (material 4) facing `dir`. */
function flood(b, p, dir) {
    const d = vnorm(dir), c = vadd(p, vmul(d, 0.12));
    b.set(DARK, 0);
    b.box(p[0], p[1], p[2], 0.2, 0.16, 0.2);
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = vmul(vnorm(vcross(d, up)), 0.17), v = vmul(vnorm(vcross(d, u)), 0.13), f = vadd(c, vmul(d, 0.1));
    b.set(LAMP, 4);
    b.poly([vsub(vsub(f, u), v), vadd(vsub(f, u), v), vadd(vadd(f, u), v), vsub(vadd(f, u), v)], p);
}
/** A blinking beacon (material 5) on a small dark base. */
function beacon(b, x, y, z, col = RED, s = 0.12, part = b.part) {
    b.set(DARK, 0, part);
    b.box(x, y + s * 0.4, z, s * 0.8, s * 0.4, s * 0.8);
    b.set(col, 5, part);
    b.box(x, y + s * 1.6, z, s * 0.62, s * 0.8, s * 0.62);
}
/** Unit markings on a face: two off-white bars and a block (a tactical number at a distance). */
function markings(b, Q) {
    const part = b.part;
    b.set(MARK, 0, part);
    decal(b, qsub(Q, 0, 0.16, 0, 1), 0.02);
    decal(b, qsub(Q, 0.26, 0.42, 0, 1), 0.02);
    decal(b, qsub(Q, 0.6, 1, 0.25, 1), 0.02);
}
/** A valve handwheel on a short stem (axis y). */
function valve(b, x, y, z, r = 0.22) {
    b.set(GUN, 0);
    rod(b, [x, y, z], [x, y + 0.3, z], 0.04, 4);
    b.set(RED, 0);
    b.cyl(x, y + 0.3, z, r, r, 0.05, 6, "y", true);
}
/** A standing gas bottle / small tank with a domed top and a band. */
function bottle(b, x, y, z, r, h, col = OLIVE) {
    b.set(col, 0);
    b.cyl(x, y, z, r, r, h, 6, "y", false);
    b.cyl(x, y + h, z, r, r * 0.4, r * 0.6, 6, "y", true);
    b.set(DARK, 0);
    b.cyl(x, y + h * 0.6, z, r * 1.04, r * 1.04, h * 0.08, 6, "y", false);
}
/** Detail shared by the hover tanks: glacis armour blocks, tow shackles, lamp housings and guards, deck hatches and
 * stowage, the rear plate (grille, chevrons, tail lamps, exhaust collars), hover rings, skirt trim and markings. */
function tankDetail(b, o) {
    const G = [[[o.xf, o.yd, -o.wd], [o.xf, o.yd, o.wd], [o.xn, o.yn, o.wn], [o.xn, o.yn, -o.wn]], [(o.xf + o.xn) / 2 - 0.5, (o.yd + o.yn) / 2 - 3, 0]];
    for (let j = 0; j < o.rows; j++)
        for (let i = 0; i < o.cols; i++) {
            b.set((i + j) % 2 ? P2 : P3, 1);
            panel(b, qsub(G, 0.06 + (i * 0.88) / o.cols + 0.012, 0.06 + ((i + 1) * 0.88) / o.cols - 0.012, 0.38 + (j * 0.58) / o.rows + 0.015, 0.38 + ((j + 1) * 0.58) / o.rows - 0.015), 0.06, 0.12);
        }
    b.mirrored((s) => {
        b.set(GUN, 0);
        b.box(o.xn + 0.05, o.yn - 0.2, s * o.wn * 0.5, 0.09, 0.07, 0.05); // tow shackles
        b.set(DARK, 0);
        b.box(o.lamp[0] - o.lr * 0.9, o.lamp[1], s * o.lamp[2], o.lr * 0.85, o.lr * 1.35, o.lr * 1.35); // lamp housing
        b.set(GUN, 0);
        rod(b, [o.lamp[0] + 0.05, o.lamp[1] - o.lr * 1.4, s * o.lamp[2]], [o.lamp[0] + 0.05, o.lamp[1] + o.lr * 1.4, s * o.lamp[2]], 0.015, 3); // guard bars
        rod(b, [o.lamp[0] + 0.05, o.lamp[1], s * o.lamp[2] - o.lr * 1.4], [o.lamp[0] + 0.05, o.lamp[1], s * o.lamp[2] + o.lr * 1.4], 0.015, 3);
        // exhaust collar; hover rings under the glow plates
        b.set(DARK, 0);
        b.cyl(o.ex[0] - 0.04, o.ex[1], s * o.ex[2], o.er * 1.3, o.er * 1.22, 0.12, 6, "x", false);
        b.set(STEEL, 0);
        for (const x of o.plates)
            b.cyl(x, o.ny0 - 0.1, s * o.nz, o.nhw * 0.95, o.nhw * 0.82, 0.1, 6, "y", false);
        if (o.sk) {
            const [z, y0, y1, x0, x1] = o.sk, zz = s * (z + 0.005);
            b.set(DARK, 0);
            b.box((x0 + x1) / 2, y0 - 0.03, s * z, (x1 - x0) / 2, 0.04, 0.03); // skirt lip
            b.set(GUN, 0);
            bolts(b, [x0 + 0.1, y1 - 0.07, zz], [x1 - 0.1, y1 - 0.07, zz], 9, [0, 0, s], 0.035);
            markings(b, qz(zz, -0.55, 0.35, y0 + 0.1, y1 - 0.18, s));
            chevrons(b, qz(zz, x1 - 0.6, x1 - 0.12, y0 + 0.04, y0 + 0.22, s), 2);
        }
    });
    // front deck: hatches, a rivet row, a tow cable and a shovel along the deck edges
    if (o.xf - o.tf > 0.75) {
        const x = (o.tf + o.xf) / 2 + 0.05, r = Math.min(0.3, (o.xf - o.tf) * 0.3);
        b.mirrored((s) => hatch(b, x, o.yd, s * o.wd * 0.55, r));
    }
    b.set(GUN, 0);
    bolts(b, [o.xf - 0.1, o.yd, -o.wd * 0.9], [o.xf - 0.1, o.yd, o.wd * 0.9], 8, [0, 1, 0], 0.035);
    b.set(STEEL, 0);
    rod(b, [-1.3, o.yd + 0.07, o.wd * 0.93], [o.xf - 0.3, o.yd + 0.05, o.wd * 0.93], 0.035, 3);
    b.set(GUN, 0);
    b.box(-1.3, o.yd + 0.07, o.wd * 0.93, 0.07, 0.05, 0.07);
    b.box(o.xf - 0.3, o.yd + 0.05, o.wd * 0.93, 0.07, 0.05, 0.07);
    b.set([0.4, 0.3, 0.2], 0);
    rod(b, [-1.0, o.yd + 0.06, -o.wd * 0.93], [0.5, o.yd + 0.06, -o.wd * 0.93], 0.025, 3);
    b.set(GUN, 0);
    b.box(0.65, o.yd + 0.06, -o.wd * 0.93, 0.16, 0.02, 0.1);
    // rear plate
    const Qr = qx(o.xr, -o.wr, o.wr, o.ry0, o.ry1, -1), gz = o.ex[2] - o.er - 0.14, u0 = 0.5 + (o.ex[2] + o.er + 0.1) / (2 * o.wr);
    if (gz > 0.15)
        grille(b, qsub(Qr, 0.5 - gz / (2 * o.wr), 0.5 + gz / (2 * o.wr), 0.18, 0.86), 5);
    if (0.97 - u0 > 0.05) {
        chevrons(b, qsub(Qr, u0, 0.97, 0.1, 0.5), 2);
        chevrons(b, qsub(Qr, 0.03, 1 - u0, 0.1, 0.5), 2);
        b.set(RED, 4);
        decal(b, qsub(Qr, u0, 0.97, 0.64, 0.86), 0.02);
        decal(b, qsub(Qr, 0.03, 1 - u0, 0.64, 0.86), 0.02);
    }
    if (o.ant) {
        b.set(GUN, 0);
        b.cyl(o.ant[0], o.ant[1] - 1.0, o.ant[2], 0.07, 0.05, 0.14, 5, "y", false);
        b.set(RED, 5);
        b.box(o.ant[0], o.ant[1], o.ant[2], 0.045, 0.045, 0.045);
    }
}
/** Detail on the shared tank turret: side plates, smoke tubes, a gunner's sight, periscopes, bustle rails, an aerial,
 * lifting eyes; on the plain gun, barrel bands and a fume extractor. */
function turretDetail(b, px, py, r, h, L, R, plain) {
    const P = (deg, f) => { const a = (deg * Math.PI) / 180, rr = r * (1 - 0.18 * f); return [px + Math.cos(a) * rr, py + f * h, Math.sin(a) * rr]; };
    for (const deg of [90, 270]) {
        const F = (u, f) => vlerp(P(deg - 22.5, f), P(deg + 22.5, f), u);
        b.set(P1, 1, 1);
        panel(b, [[F(0.1, 0.14), F(0.9, 0.14), F(0.9, 0.86), F(0.1, 0.86)], [px, py + h / 2, 0]], 0.04 + r * 0.02, 0.1);
        b.set(GUN, 0, 1);
        bolts(b, F(0.16, 0.5), F(0.84, 0.5), 4, vsub(F(0.5, 0.5), [px, py + h / 2, 0]), 0.03 + r * 0.01);
    }
    const tr = 0.035 + r * 0.018;
    b.mirrored((s) => {
        for (let i = 0; i < 3; i++) {
            b.set(GUN, 0, 1);
            b.cyl(px + r * 0.28, py + h * (0.55 + i * 0.16), s * r * (0.99 - i * 0.02), tr, tr, r * 0.3, 5, "x", false);
            b.set(BLACK, 0, 1);
            b.disc(px + r * 0.58, py + h * (0.55 + i * 0.16), s * r * (0.99 - i * 0.02), tr * 0.8, 5, "x", 1);
        } // smoke tubes
        b.set(GUN, 0, 1);
        b.box(px + r * 0.55, py + h + 0.03, s * r * 0.3, 0.05, 0.04, 0.03); // lifting eyes
        rod(b, [px - r * 1.28, py + h * 0.86, s * r * 0.4], [px - r * 1.28, py + h * 1.12, s * r * 0.4], 0.02, 3); // bustle rail posts
        rod(b, [px - r * 1.28, py + h * 1.12, s * r * 0.4], [px - r * 0.7, py + h * 1.12, s * r * 0.52], 0.02, 3);
    });
    b.set(GUN, 0, 1);
    rod(b, [px - r * 1.28, py + h * 1.12, -r * 0.4], [px - r * 1.28, py + h * 1.12, r * 0.4], 0.02, 3);
    // gunner's sight, periscopes round the cupola, an aerial on the bustle
    b.set(GUN, 0, 1);
    b.box(px + r * 0.5, py + h + 0.1, r * 0.52, 0.06 + r * 0.08, 0.1, 0.05 + r * 0.06);
    b.set(GLASS, 0, 1);
    decal(b, qx(px + r * 0.58 + 0.06, r * 0.52 - 0.03 - r * 0.05, r * 0.52 + 0.03 + r * 0.05, py + h + 0.05, py + h + 0.17, 1), 0.006);
    const cr = Math.min(0.36, r * 0.3) + 0.11;
    for (const a of [-0.75, 0, 0.75]) {
        b.set(GLASS, 0, 1);
        b.box(px + Math.cos(a) * cr, py + h + 0.05, Math.sin(a) * cr, 0.035, 0.05, 0.06);
    }
    whip(b, px - r * 1.1, py + h * 1.1, -r * 0.28, 0.9 + r * 0.35, RED, 1);
    if (plain) { // designer 20 Nov: the coaxial MG beside the mantlet (the cannon carries its own sleeve and extractor)
        const gy = py + h * 0.55;
        b.part = 1;
        gunMG(b, px + r * 1.5, gy + R * 0.4, r * 0.34, r * 0.6, 0.8, false);
    }
    b.part = 1;
}
function g2Lancer(b) {
    tankDetail(b, { xr: -3.3, ry0: 0.5, ry1: 1.08, wr: 1.4, ex: [-3.55, 0.85, 0.8], er: 0.2, xf: 2.3, yd: 1.28, wd: 1.25, xn: 3.35, yn: 0.88, wn: 1.06, lamp: [3.26, 0.78, 0.95], lr: 0.09, nz: 1.55, ny0: 0.12, nhw: 0.42, plates: [-1.8, 1.4], sk: [1.99, 0.32, 0.82, -2.6, 2.2], tf: 1.2, rows: 2, cols: 3, ant: [-2.9, 2.3, -1.1] });
    // laser: capacitor cooling fins, power cables, focusing prongs at the lens; heat-sink grilles on the engine deck
    const x = 0.1 + 1.05 * 0.9, y = 1.28 + 0.62 * 0.55;
    b.set(COPPER, 0, 1);
    for (let i = 0; i < 4; i++)
        b.box(x + 0.1 + i * 0.15, y + 0.27, 0, 0.022, 0.08, 0.2);
    b.mirrored((s) => {
        b.part = 0;
        grille(b, [[[-3.1, 1.25, s * 1.15], [-1.65, 1.27, s * 1.15], [-1.65, 1.42, s * 1.05], [-3.1, 1.42, s * 1.05]], [-2.4, 1.2, 0]], 3, COPPER);
        b.set(STEEL, 0, 1);
        rod(b, [0.55, 1.92, s * 0.32], [x + 0.2, y + 0.12, s * 0.24], 0.035, 4);
        b.set(GUN, 0, 2);
        rod(b, [x + 3.2, y, s * 0.2], [x + 3.52, y, s * 0.12], 0.025, 3);
    });
    b.set(GUN, 0, 2);
    rod(b, [x + 3.2, y + 0.2, 0], [x + 3.52, y + 0.12, 0], 0.025, 3);
    rod(b, [x + 3.2, y - 0.2, 0], [x + 3.52, y - 0.12, 0], 0.025, 3);
    b.part = 0;
}
function g2Medium(b, tf) {
    tankDetail(b, { xr: -3.65, ry0: 0.55, ry1: 1.26, wr: 1.6, ex: [-3.95, 0.92, 1.0], er: 0.22, xf: 2.75, yd: 1.48, wd: 1.38, xn: 3.85, yn: 0.98, wn: 1.19, lamp: [3.73, 0.86, 1.12], lr: 0.1, nz: 1.75, ny0: 0.12, nhw: 0.45, plates: [-2.0, 1.8], sk: [2.22, 0.34, 0.88, -2.9, 2.5], tf, rows: 2, cols: 3, ant: [-3.1, 2.76, -1.2] });
}
function g2Hammer(b) {
    g2Medium(b, 1.45);
    // a recoil spade folded at the rear
    b.mirrored((s) => { b.set(GUN, 0); rod(b, [-3.6, 1.3, s * 0.45], [-4.25, 0.8, s * 0.45], 0.07, 4); });
    b.set(DARK, 0);
    b.hull([[-4.5, 0.32], [-4.22, 0.32], [-4.12, 1.0], [-4.36, 1.06]], 0.62, 0.55);
    chevrons(b, qx(-4.47, -0.5, 0.5, 0.45, 0.7, -1), 4);
    b.part = 1;
    // shells in the ready racks, a sight, a loader's rail, an aerial
    b.mirrored((s) => { for (let i = 0; i < 3; i++) {
        b.set(OLIVE, 0, 1);
        b.cyl(-1.1 + i * 0.15, 2.3, s * (0.62 + i * 0.12), 0.065, 0.065, 0.24, 5, "y", false);
        b.set(COPPER, 0, 1);
        b.cyl(-1.1 + i * 0.15, 2.54, s * (0.62 + i * 0.12), 0.065, 0.01, 0.12, 5, "y", false);
    } });
    b.set(GUN, 0, 1);
    b.box(0.5, 2.9, 0.82, 0.14, 0.1, 0.08);
    b.set(GLASS, 0, 1);
    decal(b, qx(0.64, 0.76, 0.88, 2.84, 2.96, 1), 0.006);
    railing(b, [[-1.15, 1.95, -0.45], [-1.28, 1.95, 0], [-1.15, 1.95, 0.45]], 0.5);
    whip(b, -0.55, 1.95, -1.0, 1.5, RED, 1);
    b.mirrored((s) => { b.set(STEEL, 0, 1); rod(b, [1.0, 1.95, s * 0.4], [1.14, 3.3, s * 0.32], 0.06, 4); }); // elevation rams
    // tube: reinforcing bands and a recoil sleeve (pitched with the tube)
    const m = b.mark();
    b.set(DARK, 0, 1);
    for (const x of [1.3, 2.3])
        b.cyl(x, 2.25, 0, 0.44, 0.43, 0.12, 12, "x", false, Math.PI / 12);
    b.rotZ(m, 0.95, 0.2, 2.25);
    b.part = 0;
}
function g2Flak(b) {
    g2Medium(b, 1.35);
    b.part = 1;
    // barrels: cooling jackets, bands and receivers (pitched with the guns); feed chutes from the drums
    const m = b.mark();
    b.set(GUN, 0, 1);
    b.cyl(1.2, 2.55, 0, 0.16, 0.16, 0.03, 8, "x", true);
    rod(b, [1.2, 2.2, 0], [1.2, 2.4, 0], 0.02, 3); // ring sight
    b.rotZ(m, 0.6, 0.6, 2.1);
    b.mirrored((s) => { b.set(GUN, 0, 1); rod(b, [-0.25, 2.35, s * 0.95], [0.7, 2.3, s * 0.7], 0.07, 4); b.set(P3, 1, 1); panel(b, [[[0.0, 2.15, s * 0.909], [0.75, 2.15, s * 0.909], [0.75, 2.5, s * 0.863], [0.0, 2.5, s * 0.863]], [0.4, 2.3, 0]], 0.04, 0.12); });
    // a tracking radar panel on an arm, a feed horn on the dish, an aerial
    b.set(STEEL, 0, 1);
    rod(b, [-0.3, 2.6, -0.8], [-0.3, 3.2, -1.15], 0.05, 4);
    b.set(CON, 0, 1);
    b.box(-0.3, 3.3, -1.2, 0.32, 0.3, 0.04);
    b.set(GUN, 0, 1);
    b.box(-0.3, 3.3, -1.15, 0.2, 0.2, 0.04);
    b.set(GUN, 0, 1);
    rod(b, [-0.9, 3.4, 0], [-0.9, 3.75, 0], 0.03, 3);
    b.box(-0.9, 3.75, 0, 0.05, 0.05, 0.05);
    whip(b, -1.0, 2.6, 0.62, 1.3, RED, 1);
    b.part = 0;
}
function g2Bastion(b) {
    tankDetail(b, { xr: -4.4, ry0: 0.6, ry1: 1.56, wr: 1.95, ex: [-4.75, 1.12, 1.2], er: 0.28, xf: 3.5, yd: 1.82, wd: 1.77, xn: 4.65, yn: 1.15, wn: 1.52, lamp: [4.52, 1.02, 1.35], lr: 0.12, nz: 2.0, ny0: 0.14, nhw: 0.5, plates: [-2.6, 0, 2.4], tf: 1.95, rows: 2, cols: 4 });
    b.mirrored((s) => {
        b.part = 0;
        // side armour: add-on blocks on the bolted plates, markings, a strip of hover glow under them
        const z = s * 2.845;
        for (const [x0, x1] of [[-3.3, -1.75], [-1.42, 0.65], [0.98, 3.2]]) {
            b.set(P3, 1);
            panel(b, qz(z, x0, x1, 0.5, 1.12, s), 0.07, 0.08);
        }
        markings(b, qz(s * 2.92, -0.75, 0.2, 0.64, 0.98, s));
        b.set([1, 1, 1], 3);
        b.box(-0.2, 0.31, s * 2.55, 3.3, 0.025, 0.2);
        // exhaust stacks with heat shields, jerry cans, antenna beacons
        b.set(STEEL, 0);
        b.cyl(-4.02, 2.06, s * 1.3, 0.14, 0.12, 0.8, 6, "y", false);
        b.set(DARK, 0);
        b.cyl(-4.02, 2.25, s * 1.3, 0.19, 0.19, 0.42, 6, "y", false);
        b.set([1, 1, 1], 3);
        b.disc(-4.02, 2.85, s * 1.3, 0.1, 6, "y", 1);
        b.set(OLIVE, 0);
        b.box(-2.3, 2.02, s * 1.66, 0.12, 0.2, 0.09);
        b.box(-2.6, 2.02, s * 1.66, 0.12, 0.2, 0.09);
        b.set(RED, 5);
        b.box(-3.6, 3.05, s * 1.5, 0.045, 0.045, 0.045);
        // turret: wedge armour on the cheeks
        b.set(P1, 1, 1);
        b.hull([[0.95, 1.95], [1.8, 1.95], [2.02, 2.32], [1.75, 2.72], [0.95, 2.72]], 0.26, 0.2, s * 1.38);
        b.set(PANEL, 1, 1);
        seam(b, [1.35, 2.0, s * 1.645], [1.35, 2.7, s * 1.585], [0, 0.08, s], 0.06);
    });
    // gunner's turret: side shields, a sight, an ammunition belt box
    b.set(P2, 1, 1);
    b.mirrored((s) => b.box(-0.3, 3.0, 0.7 + s * 0.38, 0.2, 0.18, 0.03));
    b.set(GLASS, 0, 1);
    b.box(-0.55, 3.26, 0.7, 0.07, 0.06, 0.09);
    b.set(DARK, 0, 1);
    b.cyl(0.3, 3.02, 0.7, 0.085, 0.085, 0.3, 5, "x", false);
    b.part = 0;
}
function g2Strider(b) {
    // W2: detail on the big walker hull
    b.mirrored((s) => {
        const z = s * 3.75;
        // side armour: plate seams, bolt rows, a raised access plate, the unit markings, a team glow stripe, chevrons
        b.set(PANEL, 1);
        for (const x of [-1.6, 0.9])
            seam(b, [x, 5.45, z], [x, 7.45, z], [0, 0, s], 0.06);
        seam(b, [-3.6, 6.7, z], [3.1, 6.7, z], [0, 0, s], 0.05);
        b.set(GUN, 0);
        bolts(b, [-3.5, 7.9, z], [3.0, 7.9, z], 12, [0, 0, s], 0.06);
        bolts(b, [-3.5, 5.5, z], [3.0, 5.5, z], 12, [0, 0, s], 0.06);
        b.set(P2, 1);
        panel(b, qz(z, -3.3, -1.85, 5.6, 6.55, s), 0.07, 0.1);
        markings(b, qz(z, 1.2, 2.8, 6.9, 7.4, s));
        b.set([1, 1, 1], 2);
        decal(b, qz(z, -3.4, 2.9, 5.72, 5.84, s), 0.03);
        chevrons(b, qz(z, -0.95, 0.65, 5.9, 6.35, s), 4);
        // hull flank above the slab: vent grilles over warm light
        grille(b, qz(s * 3.42, -5.9, -4.2, 7.0, 7.9, s), 4);
        grille(b, qz(s * 3.42, 3.6, 5.0, 7.0, 7.9, s), 4);
        // deck: walkway railing along each edge, vent grilles, an exhaust stack at the rear corner
        railing(b, [[-6.3, 8.6, s * 2.95], [-4.4, 8.6, s * 2.95], [-2.4, 8.6, s * 2.95], [-0.4, 8.6, s * 2.95], [1.6, 8.6, s * 2.95], [3.6, 8.6, s * 2.95], [5.2, 8.6, s * 2.9]], 0.7);
        b.set(STEEL, 0);
        b.cyl(-6.3, 8.6, s * 1.9, 0.38, 0.32, 1.9, 6, "y", false);
        b.set(DARK, 0);
        b.cyl(-6.3, 9.1, s * 1.9, 0.45, 0.45, 0.9, 6, "y", false);
        b.cyl(-6.3, 10.5, s * 1.9, 0.36, 0.36, 0.12, 6, "y", false);
        b.set([1, 1, 1], 3);
        b.disc(-6.3, 10.55, s * 1.9, 0.26, 6, "y", 1);
        // roof deck: armour plates either side of the turret ring, smoke dischargers at the front corners
        b.set(P1, 1);
        panel(b, qy(9.3, -5.1, -3.0, s * 0.6, s * 2.2, 1), 0.08, 0.12);
        panel(b, qy(9.3, 2.4, 3.2, s * 0.6, s * 2.2, 1), 0.06, 0.12);
        b.set(DARK, 0);
        for (let i = 0; i < 3; i++)
            b.cyl(3.6, 9.05, s * (1.3 + i * 0.32), 0.12, 0.12, 0.5, 5, "x", false);
        // head module: an armoured vision block each side under the vision slit (designer 30 Nov: window slots, were round
        // lamps), side plates and glow, an aerial. The slot: a lit pane set back in a chamfered frame (sill, end posts, two
        // mullions), a visor hood over it
        {
            const zc = s * 0.88;
            b.set(LAMP, 4);
            b.quad([8.54, 5.17, zc - 0.43], [8.54, 5.17, zc + 0.43], [8.54, 5.33, zc + 0.43], [8.54, 5.33, zc - 0.43], [8, 5.25, zc]);
            b.set(GUN, 0);
            b.hull([[8.48, 5.08], [8.57, 5.1], [8.61, 5.15], [8.61, 5.18], [8.48, 5.18]], 0.5, 0.5, zc); // sill
            for (const o of [-0.455, 0.455])
                b.box(8.55, 5.25, zc + o, 0.05, 0.08, 0.035); // end posts
            for (const o of [-0.14, 0.14])
                b.box(8.545, 5.25, zc + o, 0.035, 0.08, 0.025); // mullions
            b.set(P3, 1);
            b.hull([[8.48, 5.32], [8.6, 5.32], [8.74, 5.36], [8.74, 5.4], [8.48, 5.48]], 0.54, 0.5, zc); // visor hood
        }
        b.set(P1, 1);
        panel(b, qz(s * 2.03, 5.6, 7.3, 4.6, 5.6, s), 0.07, 0.12);
        b.set([1, 1, 1], 2);
        decal(b, qz(s * 1.98, 5.4, 7.5, 5.95, 6.05, s), 0.08);
        b.set(GUN, 0);
        bolts(b, [5.5, 6.45, s * 1.9], [7.5, 6.45, s * 1.92], 5, [0, 0, s], 0.05);
        // hip housings, front and rear on this side: vent grilles, a hazard band and bolts on the bearing boss, a lamp
        for (const [x, y] of [[w1_walker_ts_1.WALKER.hips[0][0], w1_walker_ts_1.WALKER.hips[0][1] - w1_walker_ts_1.WALKER.rise], [w1_walker_ts_1.WALKER.hips[2][0], w1_walker_ts_1.WALKER.hips[2][1] - w1_walker_ts_1.WALKER.rise]]) {
            const zo = s * 4.45;
            grille(b, qz(zo, x - 0.9, x + 0.9, 7.2, 8.1, s), 3);
            b.set(HAZARD, 0);
            b.cyl(x, y, s > 0 ? 4.6 : -4.62, 1.02, 1.02, 0.02, 10, "z", false);
            b.set(GUN, 0);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                b.box(x + Math.cos(a) * 0.78, y + Math.sin(a) * 0.78, s * 4.61, 0.06, 0.06, 0.03);
            }
            b.set(P2, 1);
            panel(b, qy(8.85, x - 0.9, x + 0.9, s * 2.5, s * 3.8, 1), 0.06, 0.12);
            b.set(LAMP, 4);
            b.disc(x + Math.sign(x) * 1.56, 6.9, s * 3.6, 0.13, 5, "x", Math.sign(x));
            b.set(AMBER, 4);
            b.box(x, 5.45, zo, 1.0, 0.05, 0.03);
        }
        // rear: tail lamps, engine grilles
        b.set(RED, 4);
        decal(b, qx(-7.0, s > 0 ? 2.2 : -2.75, s > 0 ? 2.75 : -2.2, 7.5, 7.75, -1), 0.02);
        grille(b, qx(-7.5, s > 0 ? 0.3 : -1.9, s > 0 ? 1.9 : -0.3, 6.0, 7.6, -1), 5);
    });
    // nose: armour blocks on the sloped front
    const G = [[[5.3, 8.6 - 0.02, -2.75], [5.3, 8.6 - 0.02, 2.75], [6.7, 7.9, 2.45], [6.7, 7.9, -2.45]], [5, 6, 0]];
    for (let i = 0; i < 4; i++) {
        b.set(i % 2 ? P2 : P1, 1);
        panel(b, qsub(G, 0.04 + i * 0.24, 0.24 + i * 0.24, 0.1, 0.9), 0.1, 0.12);
    }
    b.set(AMBER, 4);
    b.box(6.72, 6.9, 0, 0.02, 0.07, 2.2); // a warm strip across the nose
    // head: a sensor dome on top, a sensor ball and a camera on the chin mount
    sensorDome(b, 6.6, 6.85, 0, 0.42);
    b.set(STEEL, 0);
    b.ball(8.4, 4.0, 0, 0.22, 0);
    // roof: hatches, a vent grille over warm light, the radar mast with a beacon
    hatch(b, -3.9, 9.3, 0, 0.55);
    hatch(b, 2.7, 9.3, 0, 0.45);
    b.set(AMBER, 4);
    b.box(-4.7, 9.31, 0, 0.6, 0.01, 0.9);
    grille(b, qy(9.33, -5.3, -4.1, -0.9, 0.9, 1), 5);
    b.set(STEEL, 0);
    rod(b, [-5.3, 9.3, 1.2], [-5.3, 12.0, 1.2], 0.08, 4);
    b.set(CON, 0);
    b.box(-5.3, 12.1, 1.2, 0.1, 0.22, 1.0);
    b.set(GUN, 0);
    b.box(-5.42, 12.1, 1.2, 0.05, 0.14, 0.7);
    beacon(b, -5.3, 12.3, 1.2, RED, 0.12);
    whip(b, 7.4, 6.85, -1.2, 1.4);
    // belly (seen from below, 5 m up): armour plates, a hatch, downlights, pipe runs
    for (let i = 0; i < 4; i++) {
        b.set(i % 2 ? P3 : P2, 1);
        panel(b, qy(5.0, -5.8 + i * 2.6, -3.6 + i * 2.6, -2.4, 2.4, -1), 0.08, 0.1);
    }
    b.set(LAMP, 4);
    for (const x of [-4.7, 2.9])
        b.mirrored((s) => b.disc(x, 4.9, s * 2.6, 0.18, 6, "y", -1));
    b.set(STEEL, 0);
    b.mirrored((s) => rod(b, [-6.2, 4.85, s * 2.85], [5.0, 4.85, s * 2.85], 0.09, 5));
    b.set(GUN, 0);
    b.disc(-0.4, 4.9, 0, 0.6, 8, "y", -1);
    // rear: a ladder down the engine block
    ladderAt(b, [-7.55, 5.2, 0], [-7.55, 8.5, 0], [0, 0, 1], 0.6);
}
function g2Scout(b) {
    b.mirrored((s) => {
        // canopy frame: bows and the sill
        b.set(DARK, 0);
        // (designer 20 Nov: the bands bled into the glass; they now run on the canopy's own edges, just proud of it)
        const bow = (x, pts) => { for (let i = 0; i + 1 < pts.length; i++) rod(b, [x, pts[i][0] + 0.012, s * (pts[i][1] + 0.012)], [x, pts[i + 1][0] + 0.012, s * (pts[i + 1][1] + 0.012)], 0.02, 4); };
        bow(0.15, [[1.05, 0.42], [1.38, 0.35], [1.52, 0.13], [1.53, 0]]);
        bow(0.95, [[1.03, 0.4], [1.24, 0.3], [1.34, 0.11], [1.35, 0]]);
        const sill = [[-0.8, 1.05, 0.3], [0.15, 1.05, 0.42], [0.95, 1.03, 0.4], [1.62, 0.98, 0.18]];
        for (let i = 0; i + 1 < sill.length; i++)
            rod(b, [sill[i][0], sill[i][1], s * (sill[i][2] + 0.015)], [sill[i + 1][0], sill[i + 1][1], s * (sill[i + 1][2] + 0.015)], 0.022, 4);
        // nacelles: intake lip and splitter, cowling bands, a vent row, exhaust heat streaks, tail flashes
        b.set(GUN, 0);
        b.box(0.62, 0.66, s * 1.38, 0.02, 0.24, 0.015); // intake splitter
        for (let i = 0; i < 4; i++) {
            b.set(BLACK, 0);
            b.box(-1.6 + i * 0.22, 0.99, s * 1.38, 0.07, 0.008, 0.11);
        }
        b.set([1, 1, 1], 2);
        decal(b, qz(s * 1.425, -2.3, -1.95, 1.2, 1.38, s), 0.012);
        b.set(RED, 4);
        decal(b, qx(-2.47, s * 0.3, s * 0.52, 0.66, 0.8, -1), 0.02); // tail lamps
        // skids under the nacelles
        b.set(DARK, 0);
        b.box(-1.0, 0.3, s * 1.38, 0.9, 0.025, 0.05);
        rod(b, [-0.3, 0.31, s * 1.38], [-0.3, 0.4, s * 1.38], 0.025, 3);
        rod(b, [-1.7, 0.31, s * 1.38], [-1.7, 0.4, s * 1.38], 0.025, 3);
    });
    whip(b, -1.9, 1.0, -0.42, 1.0);
    // chin sensor, the missile's fins and rail clamps
    b.set(STEEL, 0);
    b.cyl(2.1, 0.35, 0, 0.12, 0.1, 0.1, 6, "y", false);
    b.set(GLASS, 0);
    b.ball(2.1, 0.33, 0, 0.1, 0);
    b.set(DARK, 0);
    b.box(-0.15, 1.09, 0.62, 0.1, 0.2, 0.012);
    b.box(-0.15, 1.09, 0.62, 0.1, 0.012, 0.2); // missile fins
}
function g2Salvo(b) {
    tankDetail(b, { xr: -3.4, ry0: 0.52, ry1: 1.2, wr: 1.5, ex: [-3.7, 0.9, 0.95], er: 0.21, xf: 2.5, yd: 1.42, wd: 1.35, xn: 3.6, yn: 0.95, wn: 1.14, lamp: [3.48, 0.84, 1.08], lr: 0.1, nz: 1.68, ny0: 0.12, nhw: 0.44, plates: [-1.9, 1.6], sk: [2.13, 0.33, 0.86, -2.7, 2.3], tf: 1.45, rows: 2, cols: 3 });
    b.part = 1;
    b.mirrored((s) => {
        // pods: armoured ribs, rear blast vents, backblast chevrons, tube rims, an elevation ram
        b.set(P2, 1, 1);
        for (const x of [-0.9, 0.2, 1.3])
            b.box(x, 2.75, s * 1.0, 0.06, 0.455, 0.395);
        grille(b, qx(-1.3, s * 1.0 - 0.3, s * 1.0 + 0.3, 2.42, 3.08, -1), 4);
        chevrons(b, qz(s * 1.36, -1.26, -0.98, 2.4, 3.1, s), 2);
        b.set(GUN, 0, 1);
        for (const dy of [-0.18, 0.18])
            for (const dz of [-0.14, 0.14])
                b.cyl(1.72, 2.75 + dy, s * 1.0 + dz, 0.125, 0.125, 0.05, 6, "x", false);
        b.set(STEEL, 0, 1);
        rod(b, [-0.6, 2.0, s * 0.78], [0.7, 2.38, s * 0.98], 0.05, 4);
        b.set(P3, 1, 1);
        panel(b, [[[-0.9, 1.6, s * 0.824], [0.7, 1.6, s * 0.824], [0.7, 2.1, s * 0.751], [-0.9, 2.1, s * 0.751]], [0, 1.9, 0]], 0.04, 0.1);
    });
    // turret: a target designator, a tracking dish, an aerial; minigun barrels
    b.set(GUN, 0, 1);
    b.box(0.85, 2.57, -0.4, 0.2, 0.11, 0.14);
    b.set(GLASS, 0, 1);
    decal(b, qx(1.05, -0.5, -0.3, 2.5, 2.64, 1), 0.006);
    b.set(STEEL, 0, 1);
    rod(b, [-0.85, 2.45, 0.42], [-0.85, 3.3, 0.42], 0.04, 4);
    b.set(CON, 0, 1);
    b.cyl(-0.93, 3.3, 0.42, 0.1, 0.42, 0.16, 8, "x", true);
    whip(b, -1.0, 2.45, -0.5, 1.3, RED, 1);
    b.part = 0;
    hatch(b, -2.3, 1.67, 0.45, 0.24); // on the rear stowage
}
function g2Wasp(b) {
    b.mirrored((s) => {
        // rotor blades, spinner and a band on the ducts
        const dx = -0.2, dy = 0.2, dz = s * 3.6, rp = s > 0 ? 10 : 11; // F3: the fan turns (rotor part)
        b.set(GUN, 0, rp);
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.3, c = Math.cos(a), n = Math.sin(a), w = 0.13;
            b.poly([[dx + c * 0.14 - n * w * 0.5, dy + 0.78, dz + n * 0.14 + c * w * 0.5], [dx + c * 0.64 - n * w, dy + 0.8, dz + n * 0.64 + c * w], [dx + c * 0.64 + n * w, dy + 0.72, dz + n * 0.64 - c * w], [dx + c * 0.14 + n * w * 0.5, dy + 0.73, dz + n * 0.14 - c * w * 0.5]], [dx, dy - 1, dz]);
        }
        b.set(DARK, 0, rp);
        b.cyl(dx, dy + 0.62, dz, 0.16, 0.06, 0.28, 5, "y", true);
        b.set(GUN, 0, 0);
        b.cyl(dx, dy + 0.4, dz, 0.88, 0.88, 0.1, 8, "y", false);
        // rocket pods: bands, tail fins, pylons
        b.set(DARK, 0);
        for (const x of [0.5, 1.2])
            b.cyl(x, 0.45, s * 2.3, 0.225, 0.222, 0.07, 6, "x", false);
        b.set(STEEL, 0);
        b.box(0.85, 0.6, s * 2.3, 0.3, 0.07, 0.05);
        b.set(P3);
        b.box(0.28, 0.45, s * 2.3, 0.1, 0.3, 0.012);
        b.box(0.28, 0.45, s * 2.3, 0.1, 0.012, 0.3);
        // engine scoops on the shoulders with dark intakes and lit exhausts
        b.set(STEEL, 0);
        b.hull([[-1.5, 1.0], [-0.1, 1.0], [-0.25, 1.36], [-1.4, 1.3]], 0.22, 0.17, s * 0.52);
        b.set(BLACK, 0);
        decal(b, qsub([[[-0.1, 1.0, s * 0.52 - 0.21], [-0.1, 1.0, s * 0.52 + 0.21], [-0.25, 1.36, s * 0.52 + 0.17], [-0.25, 1.36, s * 0.52 - 0.17]], [-1, 1.1, s * 0.52]], 0.12, 0.88, 0.15, 0.85), 0.012);
        b.set([1, 1, 1], 3);
        decal(b, qx(-1.48, s * 0.52 - 0.14, s * 0.52 + 0.14, 1.06, 1.24, -1), 0.02);
        // skid struts and toes, tailplane endplates, walkway chevrons, markings on the boom, a fuselage seam
        b.set(DARK, 0);
        rod(b, [1.3, 0.12, s * 0.5], [1.3, -0.22, s * 0.55], 0.03, 3);
        rod(b, [-0.5, 0.12, s * 0.5], [-0.5, -0.22, s * 0.55], 0.03, 3);
        rod(b, [1.8, -0.25, s * 0.55], [2.05, -0.08, s * 0.55], 0.03, 3);
        b.set(P2);
        b.hull([[-6.35, 0.5], [-5.6, 0.5], [-5.75, 1.05], [-6.4, 1.05]], 0.03, 0.03, s * 1.2);
        chevrons(b, qy(0.8, -0.9, 0.2, s > 0 ? 1.0 : -1.5, s > 0 ? 1.5 : -1.0, 1), 3);
        markings(b, [[[-4.4, 0.5, s * 0.25], [-3.6, 0.48, s * 0.27], [-3.6, 0.7, s * 0.31], [-4.4, 0.71, s * 0.29]], [-4, 0.6, 0]]);
        b.set(PANEL);
        seam(b, [0.2, 0.6, s * 0.88], [0.2, 1.0, s * 0.6], [0, 0.57, s * 0.82], 0.05);
        // canopy frame
        b.set(DARK, 0);
        rod(b, [2.25, 1.0, s * 0.47], [2.25, 1.32, s * 0.35], 0.025, 3);
        rod(b, [2.25, 1.32, s * 0.35], [2.25, 1.43, s * 0.12], 0.025, 3);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-0.2, 0.75, s * 4.5, 0.04, 0.04, 0.03); // navigation lights
    });
    b.set(DARK, 0);
    rod(b, [1.45, 1.53, 0], [2.25, 1.44, 0], 0.03, 3);
    rod(b, [2.25, 1.44, 0], [2.95, 0.92, 0], 0.03, 3);
    b.set(GUN, 0);
    rod(b, [3.65, 0.5, 0], [4.25, 0.5, 0], 0.015, 3); // pitot
    b.set(STEEL, 0);
    b.cyl(2.2, 0.0, 0.3, 0.13, 0.15, 0.1, 6, "y", false);
    b.set(GLASS, 0);
    b.ball(2.2, -0.02, 0.3, 0.12, 0); // chin sensor
    beacon(b, -6.25, 2.3, 0, RED, 0.07);
    b.set(DARK, 0);
    rod(b, [-5.9, 0.62, 0], [-6.2, 0.3, 0], 0.025, 3);
    whip(b, -4.5, 0.9, 0, 0.7, null);
    // chin gun's ammunition box
    b.set(OLIVE, 0, 1);
    b.box(2.78, -0.02, 0.3, 0.14, 0.12, 0.1);
    b.part = 0;
}
function g2Infantry(b) {
    b.mirrored((s) => {
        const leg = s > 0 ? 4 : 3, arm = s > 0 ? 6 : 5;
        b.set(P3, 1, leg);
        b.box(0.12, 0.42, s * 0.14, 0.035, 0.06, 0.085); // knee pad (team, rides the shin)
        b.set(RUBBER, 0, leg);
        b.box(0.09, 0.012, s * 0.14, 0.165, 0.014, 0.105); // sole
        b.set(OLIVE, 0, leg);
        b.box(-0.02, 0.72, s * 0.255, 0.07, 0.09, 0.03); // thigh pouch
        b.set(DARK, 0, arm);
        b.box(0.13, 1.1, s * 0.31, 0.06, 0.04, 0.065);
        b.box(0.43, 1.13, s * 0.255, 0.05, 0.05, 0.05); // elbow pad, glove
    });
    b.part = 0;
    b.set(OLIVE, 0, 0);
    b.box(0.2, 1.0, 0.1, 0.035, 0.07, 0.07);
    b.box(0.2, 1.0, -0.1, 0.035, 0.07, 0.07);
    b.box(-0.2, 0.98, -0.23, 0.05, 0.08, 0.04); // belt pouches, canteen
    b.set(DARK, 0);
    b.box(0.215, 1.3, 0, 0.012, 0.03, 0.15);
    b.box(0.0, 1.5, 0, 0.1, 0.03, 0.13); // chest strap, collar
    b.set([1, 1, 1], 2);
    b.box(0.218, 1.37, 0.1, 0.008, 0.02, 0.03); // chest lamp
    b.set(CANVAS, 0);
    b.cyl(-0.3, 1.53, -0.2, 0.07, 0.07, 0.4, 6, "z", true); // bedroll
    b.set(GUN, 0);
    b.box(-0.4, 1.3, 0, 0.03, 0.14, 0.14); // radio
    b.set(DARK, 0);
    rod(b, [-0.38, 1.44, 0.15], [-0.44, 2.05, 0.15], 0.01, 3);
    b.set(P2, 1);
    b.cyl(0.0, 1.6, 0, 0.178, 0.165, 0.04, 8, "y", false); // helmet brim
    b.set(DARK, 0);
    b.box(0.0, 1.66, 0.165, 0.05, 0.045, 0.02);
    b.box(0.1, 1.57, 0, 0.05, 0.035, 0.09); // comms box, chin guard
    b.set(DARK, 0, 6);
    b.box(0.42, 1.09, 0.14, 0.035, 0.07, 0.025);
    b.box(0.35, 1.225, 0.14, 0.09, 0.022, 0.022);
    b.box(-0.03, 1.15, 0.14, 0.08, 0.05, 0.03);
    b.box(0.87, 1.16, 0.14, 0.03, 0.052, 0.052); // magazine, optic, stock, muzzle
    b.set([1, 1, 1], 2, 6);
    b.box(0.445, 1.225, 0.14, 0.004, 0.016, 0.016);
    b.part = 0;
}
/** Detail shared by the economy vehicles (rear x and whether a plow covers the nose). */
function g2Econ(b, rear, plowed) {
    // cab: light bar, doors with handles and steps, mirrors, a roof hatch, an aerial, a blinking beacon, an exhaust stack
    b.set(DARK, 0);
    b.box(0.55, 2.82, 0, 0.1, 0.07, 0.95);
    b.set(LAMP, 4);
    for (const z of [-0.7, -0.25, 0.25, 0.7])
        decal(b, qx(0.65, z - 0.15, z + 0.15, 2.77, 2.87, 1), 0.006);
    b.mirrored((s) => {
        b.set(P3);
        panel(b, [[[-0.18, 1.5, s * 1.293], [0.36, 1.5, s * 1.293], [0.36, 2.6, s * 1.211], [-0.18, 2.6, s * 1.211]], [0.1, 2, 0]], 0.03, 0.06);
        b.set(GUN, 0);
        decal(b, [[[0.2, 2.0, s * 1.256], [0.3, 2.0, s * 1.256], [0.3, 2.06, s * 1.252], [0.2, 2.06, s * 1.252]], [0.1, 2, 0]], 0.04);
        b.box(0.1, 1.22, s * 1.74, 0.3, 0.03, 0.1);
        rod(b, [0.8, 2.3, s * 1.2], [0.95, 2.35, s * 1.55], 0.02, 3);
        b.set(DARK, 0);
        b.box(0.95, 2.35, s * 1.6, 0.02, 0.14, 0.08);
        // hover rings, skirt trim, markings; rear lamps and mud flaps
        b.set(STEEL, 0);
        for (const x of [rear + 1.6, 1.4])
            b.cyl(x, 0.02, s * 1.6, 0.38, 0.33, 0.1, 6, "y", false);
        b.set(DARK, 0);
        b.box((rear + 0.6 + 2.2) / 2, 0.27, s * 2.02, (2.2 - rear - 0.6) / 2, 0.04, 0.03);
        b.set(GUN, 0);
        bolts(b, [rear + 0.7, 0.75, s * 2.025], [2.1, 0.75, s * 2.025], 8, [0, 0, s], 0.035);
        markings(b, qz(s * 2.025, -0.6, 0.3, 0.4, 0.64, s));
        b.set(RED, 4);
        decal(b, qx(rear, s > 0 ? 1.1 : -1.45, s > 0 ? 1.45 : -1.1, 0.95, 1.15, -1), 0.02);
        b.set(DARK, 0);
        b.box(rear - 0.02, 0.3, s * 1.2, 0.02, 0.16, 0.3);
        b.set(DARK, 0);
        b.box(2.87, 0.84, s * 1.15, 0.09, 0.14, 0.14); // lamp housing
    });
    hatch(b, 0.2, 2.75, -0.5, 0.28);
    whip(b, -0.12, 2.75, -1.0, 1.2, null);
    b.set(AMBER, 5);
    b.box(0.1, 2.92, 0.7, 0.085, 0.07, 0.085);
    b.set(STEEL, 0);
    b.cyl(-0.35, 1.4, 1.12, 0.09, 0.08, 1.75, 6, "y", false);
    b.set(DARK, 0);
    b.cyl(-0.35, 2.7, 1.12, 0.12, 0.12, 0.35, 6, "y", false);
    // nose: a radiator grille between raised plates; a bumper where there is no plow
    const N = [[[2.4, 1.45, -1.45], [2.4, 1.45, 1.45], [3.05, 0.95, 1.29], [3.05, 0.95, -1.29]], [2, -2, 0]];
    grille(b, qsub(N, 0.28, 0.72, 0.2, 0.88), 5);
    b.set(P2);
    panel(b, qsub(N, 0.05, 0.25, 0.2, 0.88), 0.04, 0.1);
    panel(b, qsub(N, 0.75, 0.95, 0.2, 0.88), 0.04, 0.1);
    if (!plowed) {
        b.set(GUN, 0);
        b.box(3.14, 0.52, 0, 0.07, 0.1, 1.45);
        b.set(HAZARD, 0);
        b.mirrored((s) => b.box(3.15, 0.52, s * 1.2, 0.075, 0.105, 0.2));
    }
    // rear: full-width chevrons and a tow hitch
    chevrons(b, qx(rear, -1.45, 1.45, 0.5, 0.82, -1), 9);
    b.set(GUN, 0);
    b.box(rear - 0.1, 0.45, 0, 0.12, 0.06, 0.1);
}
/** Detail on the shared work arm: hydraulic rams, joint pins, a work lamp. */
function g2Arm(b) {
    b.part = 1;
    b.mirrored((s) => { b.set(STEEL, 0, 1); rod(b, [2.0, 2.3, s * 0.24], [3.3, 3.05, s * 0.24], 0.05, 4); rod(b, [3.78, 3.3, s * 0.2], [4.36, 1.8, s * 0.2], 0.04, 4); });
    b.set(GUN, 0, 1);
    b.cyl(3.75, 3.2, -0.25, 0.17, 0.17, 0.5, 6, "z", true);
    b.cyl(2.05, 2.2, -0.26, 0.15, 0.15, 0.52, 6, "z", true);
    b.set(DARK, 0, 1);
    b.box(3.2, 3.2, 0, 0.12, 0.08, 0.12);
    b.set(LAMP, 4, 1);
    decal(b, qx(3.32, -0.09, 0.09, 3.14, 3.26, 1), 0.006);
    beacon(b, 1.9, 2.25, 0.2, AMBER, 0.07, 1);
    b.part = 0;
}
function g2Harvester(b) {
    g2Econ(b, -3.4, false);
    g2Arm(b);
    // hopper: ribs, a rear chute, more ore
    b.mirrored((s) => { b.set(P2); for (const x of [-2.85, -2.1, -1.35, -0.75])
        rod(b, [x, 1.45, s * 1.53], [x, 2.3, s * 1.7], 0.05, 4); });
    b.set(STEEL, 0);
    b.box(-3.5, 1.9, 0, 0.12, 0.42, 0.8);
    chevrons(b, qx(-3.62, -0.7, 0.7, 1.58, 1.84, -1), 5);
    b.set(ORE_A, 4);
    crystal(b, -1.2, -0.6, 1.0, 0.28, 0.3, -0.2, 1.0, 5, 2.4);
    b.set(ORE_C, 4);
    crystal(b, -2.6, 0.7, 0.8, 0.24, -0.3, 0.3, 2.0, 5, 2.4);
    b.set(ORE_B, 4);
    crystal(b, -2.9, -0.6, 0.6, 0.22, 0.2, 0.3, 0.4, 5, 2.4);
    b.set(ORE_ROCK, 0);
    b.ball(-0.9, 2.5, 0.6, 0.35, 0, 0.6);
    b.ball(-1.9, 2.5, -0.9, 0.3, 0, 0.6);
    b.set(DARK, 0, 1);
    for (const z of [-0.35, 0, 0.35])
        b.box(4.82, 0.74, z, 0.04, 0.11, 0.04); // claw teeth
    b.part = 0;
}
function g2Hauler(b) {
    g2Econ(b, -3.4, true);
    // container: raised ribs, a top rail, rear doors with lock rods and handles
    b.mirrored((s) => { b.set(P2); for (const x of [-3.0, -2.25, -1.5, -0.75])
        b.box(x, 2.0, s * 1.41, 0.05, 0.5, 0.03); b.set(GUN, 0); b.box(-1.9, 2.56, s * 1.42, 1.4, 0.035, 0.03); });
    b.set(DARK, 0);
    seam(b, [-3.3, 1.5, 0], [-3.3, 2.5, 0], [-1, 0, 0], 0.05);
    b.set(GUN, 0);
    for (const z of [-0.95, -0.35, 0.35, 0.95])
        rod(b, [-3.36, 1.48, z], [-3.36, 2.52, z], 0.03, 3);
    b.mirrored((s) => { b.set(STEEL, 0); b.box(-3.36, 2.0, s * 0.65, 0.03, 0.04, 0.2); });
    b.set(HAZARD, 0);
    decal(b, qx(-3.3, -1.3, 1.3, 1.42, 1.52, -1), 0.016);
    // roof: a rolled tarpaulin, jerry cans, a second strap; a second exhaust stack; plow: wear edge, rams, lamps
    b.set(CANVAS, 0);
    b.cyl(-0.8, 2.85, -0.8, 0.15, 0.15, 1.6, 6, "z", true);
    b.set(OLIVE, 0);
    for (let i = 0; i < 3; i++)
        b.box(-3.0, 2.9, -0.6 + i * 0.28, 0.1, 0.2, 0.1);
    b.set(DARK, 0);
    seam(b, [-1.3, 3.07, -0.85], [-1.3, 3.07, 0.05], [0, 1, 0], 0.08);
    b.set(STEEL, 0);
    b.cyl(-0.35, 1.4, -1.12, 0.09, 0.08, 1.75, 6, "y", false);
    b.set(DARK, 0);
    b.cyl(-0.35, 2.7, -1.12, 0.12, 0.12, 0.35, 6, "y", false);
    g2Plow(b, 1.6);
}
function g2Plow(b, w) {
    b.set(STEEL, 0);
    b.box(3.6, 0.1, 0, 0.1, 0.05, w);
    b.set(GUN, 0);
    for (const z of [-0.33, 0.33])
        b.box(3.35, 0.7, z * w * 2, 0.22, 0.38, 0.05);
    b.mirrored((s) => { b.set(STEEL, 0); rod(b, [2.6, 0.95, s * w * 0.6], [3.25, 0.75, s * w * 0.6], 0.05, 4); lampX(b, 3.42, 1.2, s * w * 0.62, 0.11); });
}
function g2Constructor(b) {
    g2Econ(b, -3.4, false);
    g2Arm(b);
    // deck: gas bottles in a rack, a cable reel, a generator; stabiliser feet and rams
    bottle(b, -2.9, 1.7, 1.08, 0.14, 0.7, OLIVE);
    bottle(b, -2.55, 1.7, 1.08, 0.14, 0.7, [0.5, 0.2, 0.15]);
    bottle(b, -2.2, 1.7, 1.08, 0.14, 0.7, STEEL);
    b.set(GUN, 0);
    rod(b, [-3.1, 2.2, 1.25], [-2.0, 2.2, 1.25], 0.02, 3);
    b.set(CANVAS, 0);
    b.cyl(-0.95, 2.08, 0.85, 0.3, 0.3, 0.36, 8, "z", true);
    b.set(DARK, 0);
    b.cyl(-0.95, 2.08, 0.82, 0.38, 0.38, 0.03, 8, "z", true);
    b.cyl(-0.95, 2.08, 1.21, 0.38, 0.38, 0.03, 8, "z", true);
    b.set(OLIVE, 0);
    b.box(-0.82, 1.98, -0.16, 0.3, 0.28, 0.24);
    grille(b, qy(2.26, -1.05, -0.6, -0.34, 0.02), 3);
    b.mirrored((s) => { b.set(DARK, 0); b.box(-2.9, 0.28, s * 1.95, 0.26, 0.04, 0.26); b.set(STEEL, 0); rod(b, [-2.9, 1.4, s * 1.5], [-2.9, 1.2, s * 1.9], 0.05, 4); chevrons(b, qz(s * 2.07, -3.02, -2.78, 0.5, 1.4, s), 1); });
}
function g2Fbv(b) {
    g2Econ(b, -4.6, true);
    g2Plow(b, 1.7);
    b.mirrored((s) => {
        // module: a door, windows, corner jacks, aerials
        b.set(P3);
        panel(b, qz(s * 1.545, -2.9, -2.1, 1.5, 2.5, s), 0.04, 0.06);
        b.set(GUN, 0);
        decal(b, qz(s * 1.59, -2.3, -2.2, 1.95, 2.02, s), 0.006);
        win(b, qz(s * 1.55, -1.5, -0.9, 1.95, 2.4, s), WARMWIN);
        win(b, qz(s * 1.55, -4.1, -3.5, 1.95, 2.4, s), null);
        for (const x of [-4.3, -0.7]) {
            b.set(HAZARD, 0);
            b.box(x, 1.9, s * 1.62, 0.09, 0.45, 0.07);
            b.set(DARK, 0);
            b.box(x, 1.42, s * 1.62, 0.15, 0.04, 0.12);
        }
        whip(b, -4.3, 3.3, s * 1.0, 1.6, null);
    });
    // roof: machinery, a hatch, the folded dish's arm; rear: a door and a ladder; a beacon on the mast
    acUnit(b, -1.9, 3.3, -0.45, 0.45, 0.4, 0.25);
    hatch(b, -0.85, 3.3, -0.4, 0.3);
    b.set(GUN, 0);
    rod(b, [-3.4, 3.62, 0], [-2.5, 3.42, 0.5], 0.04, 4);
    b.box(-3.4, 3.64, 0, 0.14, 0.06, 0.14);
    door(b, qx(-4.5, -0.4, 0.4, 1.9, 2.95, -1));
    ladderAt(b, [-4.57, 1.5, 1.0], [-4.57, 3.3, 0.98], [0, 0, 1], 0.4);
    b.set(RED, 5);
    b.box(-1.2, 4.36, 0.8, 0.05, 0.05, 0.05);
}
function g2Carrier(b) {
    const Z = (y) => 1.72 - (y - 1.4) * 0.411;
    const US = (x0, x1, y0, y1, s) => [[[x0, y0, s * Z(y0)], [x1, y0, s * Z(y0)], [x1, y1, s * Z(y1)], [x0, y1, s * Z(y1)]], [(x0 + x1) / 2, (y0 + y1) / 2, 0]];
    b.mirrored((s) => {
        // firing ports, door handle, markings
        for (const x of [-0.95, -0.05, 0.85, 1.75]) {
            b.set(P3);
            panel(b, US(x - 0.2, x + 0.2, 1.8, 2.04, s), 0.035, 0.1);
            b.set(BLACK, 0);
            decal(b, qsub(US(x - 0.2, x + 0.2, 1.8, 2.04, s), 0.28, 0.72, 0.3, 0.7), 0.045);
        }
        b.set(GUN, 0);
        decal(b, US(-1.72, -1.6, 1.7, 1.78, s), 0.05);
        markings(b, US(-3.6, -2.95, 1.62, 1.98, s));
        // hover nacelles: intake grilles at the front, vents along the top
        b.set(DARK, 0);
        b.box(3.42, 0.55, s * 1.62, 0.03, 0.22, 0.3);
        for (const x of [-2.2, -1.4, -0.6, 0.2, 1.0, 1.8])
            b.box(x, 0.93, s * 1.62, 0.18, 0.015, 0.22);
        b.set(OLIVE, 0);
        b.box(1.3, 1.43, s * 1.98, 0.5, 0.1, 0.2); // fender boxes
        // roof: stowage rails, smoke tubes
        railing(b, [[-3.7, 2.38, s * 1.1], [-2.5, 2.38, s * 1.1], [-1.3, 2.38, s * 1.1]], 0.2, false, GUN, false);
        b.set(GUN, 0);
        for (let i = 0; i < 3; i++)
            b.cyl(2.45, 2.46, s * (0.75 + i * 0.13), 0.05, 0.05, 0.3, 5, "x", false);
        // rear: ramp rams, tail lamps; front: lamp housings
        b.set(STEEL, 0);
        rod(b, [-3.9, 2.2, s * 1.27], [-4.05, 1.0, s * 1.27], 0.04, 4);
        b.set(RED, 4);
        decal(b, qx(-3.9, s > 0 ? 1.26 : -1.5, s > 0 ? 1.5 : -1.26, 1.6, 1.82, -1), 0.02);
        b.set(DARK, 0);
        b.box(3.88, 1.25, s * 0.95, 0.1, 0.14, 0.14);
        // roof gun: split shield
        b.set(P2, 1, 1);
        b.box(1.42, 2.66, s * 0.3, 0.03, 0.2, 0.17);
        b.part = 0;
    });
    b.set(OLIVE, 0, 1);
    b.box(0.8, 2.9, 0.42, 0.14, 0.09, 0.1);
    b.set(GLASS, 0, 1);
    b.box(1.0, 2.86, -0.3, 0.06, 0.05, 0.06);
    b.part = 0;
    // glacis: windscreens with wipers, armour plates, an intake grille; a bull bar and a winch
    const G = [[[3.0, 2.38, -1.17], [3.0, 2.38, 1.17], [4.05, 1.52, 1.08], [4.05, 1.52, -1.08]], [3, -1, 0]];
    win(b, qsub(G, 0.07, 0.46, 0.16, 0.48), null);
    win(b, qsub(G, 0.54, 0.93, 0.16, 0.48), null);
    grille(b, qsub(G, 0.32, 0.68, 0.6, 0.9), 4);
    b.set(P2);
    panel(b, qsub(G, 0.05, 0.28, 0.58, 0.92), 0.04, 0.1);
    panel(b, qsub(G, 0.72, 0.95, 0.58, 0.92), 0.04, 0.1);
    b.set(GUN, 0);
    for (const y of [0.85, 1.4])
        rod(b, [4.25, y, -1.25], [4.25, y, 1.25], 0.04, 4);
    for (const z of [-1.25, 0, 1.25])
        rod(b, [4.25, 0.85, z], [4.25, 1.4, z], 0.04, 4);
    b.mirrored((s) => rod(b, [4.25, 0.9, s * 1.2], [3.85, 0.9, s * 1.2], 0.04, 4));
    b.set(STEEL, 0);
    b.cyl(4.12, 0.78, -0.3, 0.12, 0.12, 0.6, 6, "z", true);
    // roof: jerry cans, a rolled tarpaulin; a muffler on the left side; a stowage box and chevrons on the ramp
    b.set(OLIVE, 0);
    for (let i = 0; i < 3; i++)
        b.box(-3.55, 2.56, -0.25 + i * 0.27, 0.1, 0.18, 0.11);
    b.set(CANVAS, 0);
    b.cyl(-1.9, 2.5, 0.0, 0.13, 0.13, 1.5, 6, "x", true);
    b.set(STEEL, 0);
    b.cyl(-3.7, 2.15, -1.53, 0.12, 0.12, 0.8, 6, "x", true);
    b.set(DARK, 0);
    rod(b, [-3.7, 2.15, -1.53], [-4.0, 2.4, -1.53], 0.04, 4);
    b.set(OLIVE, 0);
    b.box(-4.05, 1.5, 0.55, 0.08, 0.32, 0.4); // ramp stowage box (was the spare wheel: a hover APC has none)
    chevrons(b, qx(-4.03, -1.1, 1.1, 0.42, 0.68, -1), 7);
    b.set(RED, 5);
    b.box(-3.4, 3.4, -1.2, 0.04, 0.04, 0.04);
}
/**
 * Designer 20 Nov ("the Mule, add detail there, it's the least detailed flyer"; then "looks a little garbled": the
 * pieces that overlapped g2Mule's are gone): a dorsal engine housing with exhausts, belly sponsons with gear doors, rocket
 * pods and drop tanks on wing pylons, wing fences, cowled wing-tip nacelles with nav lights, a ventral fin, ramp hinges,
 * tail lights and a searchlight.
 */
function g3Mule(b) {
    // dorsal engine / gearbox housing on the roof (between the exhaust grille and the blade aerial): a chamfered hump with
    // a vent on top, twin exhausts out of its back, an access hatch and the anti-collision beacon
    b.set(P2);
    b.hull([[-1.5, 1.84], [0.2, 1.84], [0.05, 2.2], [-0.4, 2.4], [-1.35, 2.36]], 0.6, 0.42);
    b.set(BLACK, 0);
    b.box(-0.85, 2.41, 0, 0.3, 0.012, 0.22);
    b.set(GUN, 0);
    for (let i = 0; i < 4; i++)
        b.box(-1.06 + i * 0.14, 2.425, 0, 0.025, 0.015, 0.2);
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.cyl(-1.95, 2.12, s * 0.28, 0.12, 0.14, 0.45, 6, "x", false);
        b.set(BLACK, 0);
        b.disc(-1.96, 2.12, s * 0.28, 0.1, 6, "x", -1);
    });
    b.set(RED, 5);
    b.box(-1.25, 2.4, 0, 0.06, 0.04, 0.06); // anti-collision beacon
    // IR jammer on the spine behind the grille
    b.set(DARK, 0);
    b.cyl(-3.0, 1.95, 0, 0.14, 0.11, 0.2, 6, "y", true);
    b.set(GLASS, 0);
    b.ball(-3.0, 2.2, 0, 0.1, 0);
    b.mirrored((s) => {
        // belly sponsons (fuel and the main gear) between the panel seams, with a gear door
        b.set(P3);
        b.hull([[-1.75, 0.08], [0.85, 0.08], [1.05, 0.3], [0.85, 0.5], [-1.75, 0.5], [-1.95, 0.3]], 0.2, 0.16, s * 1.5);
        b.set(DARK, 0);
        decal(b, qz(s * 1.705, 0.2, 0.75, 0.14, 0.42, s), 0.01);
        // wing pylons: a rocket pod outboard, a drop tank inboard
        b.set(GUN, 0);
        b.box(-0.45, 1.18, s * 2.55, 0.32, 0.12, 0.05);
        b.box(-0.45, 1.18, s * 1.95, 0.25, 0.12, 0.05);
        b.set(P3);
        b.cyl(-1.3, 0.92, s * 2.55, 0.22, 0.22, 1.5, 8, "x", true);
        b.set(DARK, 0);
        b.disc(0.21, 0.92, s * 2.55, 0.2, 8, "x", 1);
        b.set(BLACK, 0);
        for (const [dy, dz] of [[0, 0], [0.11, 0.06], [-0.11, 0.06], [0, -0.12], [0.11, -0.06], [-0.11, -0.06]])
            b.disc(0.215, 0.92 + dy, s * 2.55 + dz, 0.04, 5, "x", 1);
        b.set(HAZARD, 0);
        b.cyl(-1.32, 0.92, s * 2.55, 0.225, 0.225, 0.08, 8, "x", false);
        b.set(OLIVE, 0);
        b.cyl(-1.2, 0.95, s * 1.95, 0.05, 0.17, 0.35, 8, "x", false);
        b.cyl(-0.85, 0.95, s * 1.95, 0.17, 0.17, 0.75, 8, "x", false);
        b.cyl(-0.1, 0.95, s * 1.95, 0.17, 0.03, 0.4, 8, "x", false);
        // a wing fence, wing-tip nav lights on the nacelles, cowling bands and the rotor mast fairing
        b.set(P3);
        b.hull([[-1.15, 1.46], [0.4, 1.4], [0.3, 1.62], [-1.0, 1.62]], 0.02, 0.02, s * 2.35);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-0.4, 1.75, s * 3.84, 0.04, 0.05, 0.03);
        b.set(GUN, 0);
        for (const y of [1.55, 2.0])
            b.cyl(-0.4, y, s * 3.4, 0.43, 0.43, 0.06, 8, "y", false);
        b.set(P2);
        b.cyl(-0.4, 2.3, s * 3.4, 0.36, 0.2, 0.12, 8, "y", false);
        // ramp hinge knuckles, tail lights
        b.set(STEEL, 0);
        b.cyl(-4.03, 0.62, s * 0.55, 0.06, 0.06, s * 0.2, 6, "z", true);
        b.set(RED, 4);
        b.box(-4.02, 1.6, s * 0.75, 0.02, 0.06, 0.06);
    });
    // designer 20 Nov ("the mule is missing a front central window"): the windscreen on the nose slope (the old glass loft
    // sits under the hull): two centre panes either side of a post on the top face, a side pane on each chamfer
    {
        const A = { x: 2.4, yt: 1.85, zt: 0.8, yc: 1.55, zc: 1.1 }, B = { x: 3.85, yt: 1.05, zt: 0.38, yc: 0.93, zc: 0.5 };
        const at = (x, f) => { const t = (x - A.x) / (B.x - A.x), L = (a, b) => a + (b - a) * t; return { y: L(A.yt, B.yt) + (L(A.yc, B.yc) - L(A.yt, B.yt)) * f, z: L(A.zt, B.zt) + (L(A.zc, B.zc) - L(A.zt, B.zt)) * f }; };
        const top = (x, u) => { const t = (x - A.x) / (B.x - A.x); return [x, A.yt + (B.yt - A.yt) * t, u * (A.zt + (B.zt - A.zt) * t)]; };
        const ch = (x, f, s) => { const q = at(x, f); return [x, q.y, s * q.z]; };
        b.set(GLASS, 0);
        b.mirrored((s) => {
            decal(b, [[top(2.55, s * 0.06), top(3.3, s * 0.06), top(3.3, s * 0.88), top(2.55, s * 0.88)], [2.9, 0.5, 0]], 0.012);
            decal(b, [[ch(2.6, 0.15, s), ch(3.25, 0.15, s), ch(3.25, 0.85, s), ch(2.6, 0.85, s)], [2.9, 0.5, 0]], 0.012);
        });
        b.set(DARK, 0);
        decal(b, [[top(2.5, -0.06), top(3.35, -0.06), top(3.35, 0.06), top(2.5, 0.06)], [2.9, 0.5, 0]], 0.02); // centre post
    }
    // ventral fin under the tail, a searchlight beside the chin gun
    b.set(P2);
    b.hull([[-4.0, 0.62], [-3.3, 0.35], [-3.4, 0.2], [-3.9, 0.3]], 0.04, 0.04);
    b.set(STEEL, 0);
    b.cyl(3.3, 0.18, -0.42, 0.11, 0.13, 0.16, 6, "y", true);
    b.set([1, 0.95, 0.8], 2);
    b.disc(3.3, 0.17, -0.42, 0.1, 6, "y", -1);
}
function g2Mule(b) {
    const blade = (cx, cy, cz, a, len, w) => {
        const c = Math.cos(a), n = Math.sin(a), q = [[cx + c * 0.2 - n * w, cy, cz + n * 0.2 + c * w], [cx + c * len - n * w * 0.7, cy, cz + n * len + c * w * 0.7], [cx + c * len + n * w * 0.7, cy, cz + n * len - c * w * 0.7], [cx + c * 0.2 + n * w, cy, cz + n * 0.2 - c * w]];
        b.poly(q, [cx, cy - 1, cz]);
        b.poly(q, [cx, cy + 1, cz]);
    };
    const Zu = (y) => 1.45 - (y - 1.0) * 0.4286;
    b.mirrored((s) => {
        // rotors: blades over the blur disc, hub caps
        const rp = s > 0 ? 10 : 11; // F3: the blades and hub cap turn (rotor part)
        b.set(GUN, 0, rp);
        for (let i = 0; i < 3; i++)
            blade(-0.4, 2.47, s * 3.4, i * 2.094 + (s > 0 ? 0.3 : 1.3), 2.35, 0.1);
        b.set(DARK, 0, rp);
        b.cyl(-0.4, 2.47, s * 3.4, 0.22, 0.08, 0.2, 6, "y", true);
        b.set(STEEL, 0, 0);
        // engines: intake, exhaust trunk with a lit nozzle, braces to the fuselage
        b.set(STEEL, 0);
        b.cyl(-1.6, 1.75, s * 3.4, 0.2, 0.34, 1.1, 6, "x", true);
        b.cyl(-0.1, 1.75, s * 3.4, 0.34, 0.26, 0.42, 6, "x", true);
        b.set(BLACK, 0);
        b.disc(0.33, 1.75, s * 3.4, 0.2, 6, "x", 1);
        b.set([1, 1, 1], 3);
        b.disc(-1.61, 1.75, s * 3.4, 0.15, 6, "x", -1);
        b.set(STEEL, 0);
        rod(b, [-0.4, 1.95, s * 1.1], [-0.4, 1.95, s * 3.0], 0.05, 4);
        rod(b, [0.1, 0.5, s * 1.4], [0.1, 1.3, s * 2.6], 0.05, 4);
        // twin tail fins with team flashes and navigation beacons
        b.set(P2);
        b.hull([[-4.3, 1.5], [-3.2, 1.5], [-3.9, 3.0], [-4.45, 3.0]], 0.06, 0.04, s * 0.95);
        b.set([1, 1, 1], 2);
        decal(b, qz(s * 1.0, -4.15, -3.75, 2.2, 2.45, s), 0.012);
        b.set(s > 0 ? [0.2, 1, 0.3] : RED, 5);
        b.box(-4.2, 3.05, s * 0.95, 0.05, 0.05, 0.05);
        // sides: door rail, windows, stringers, door sill chevrons, gun ammunition, markings
        b.set(GUN, 0);
        b.box(0, 1.66, s * 1.2, 1.1, 0.04, 0.05);
        for (const x of [-2.6, -1.7])
            win(b, [[[x, 1.15, s * Zu(1.15)], [x + 0.6, 1.15, s * Zu(1.15)], [x + 0.6, 1.5, s * Zu(1.5)], [x, 1.5, s * Zu(1.5)]], [x, 1.3, 0]], null);
        b.set(PANEL);
        for (const x of [-2.9, 1.2, 1.9])
            seam(b, [x, 0.15, s * 1.32], [x, 0.95, s * 1.44], [0, -0.15, s], 0.05);
        chevrons(b, [[[-0.7, 0.36, s * 1.354], [0.7, 0.36, s * 1.354], [0.7, 0.52, s * 1.378], [-0.7, 0.52, s * 1.378]], [0, 0.4, 0]], 5);
        b.set(OLIVE, 0);
        b.box(0.1, 0.8, s * 1.42, 0.12, 0.1, 0.08);
        markings(b, [[[-3.0, 0.3, s * 1.345], [-2.2, 0.3, s * 1.345], [-2.2, 0.7, s * 1.405], [-3.0, 0.7, s * 1.405]], [-2.6, 0.5, 0]]);
        // landing gear struts and pads; cockpit frame
        b.set(DARK, 0);
        rod(b, [1.4, 0.05, s * 1.1], [1.4, -0.18, s * 1.0], 0.035, 3);
        rod(b, [-1.0, 0.05, s * 1.1], [-1.0, -0.18, s * 1.0], 0.035, 3);
        b.box(1.95, -0.22, s * 1.0, 0.12, 0.03, 0.12);
        b.box(-1.55, -0.22, s * 1.0, 0.12, 0.03, 0.12);
        rod(b, [2.35, 1.65, s * 0.95], [3.2, 1.2, s * 0.6], 0.03, 3);
        rod(b, [2.78, 1.43, s * 0.775], [2.78, 1.585, 0], 0.03, 3);
    });
    b.set(P3);
    b.hull([[-4.35, 2.85], [-3.75, 2.85], [-3.85, 2.95], [-4.35, 2.95]], 1.0, 1.0); // tailplane between the fins
    b.set(DARK, 0);
    rod(b, [2.35, 1.86, 0], [3.2, 1.31, 0], 0.03, 3);
    // nose sensor and pitot; roof vents, a blade aerial, a winch boom over the right door
    b.set(GLASS, 0);
    b.ball(3.75, 0.5, 0, 0.14, 0);
    b.set(GUN, 0);
    rod(b, [3.8, 0.9, 0.2], [4.3, 0.9, 0.2], 0.015, 3);
    grille(b, qy(2.0, -2.6, -1.6, -0.5, 0.5), 4);
    b.set(P3);
    b.hull([[0.4, 2.0], [1.0, 2.0], [0.6, 2.42], [0.45, 2.42]], 0.02, 0.02);
    b.set(GUN, 0);
    rod(b, [0.0, 2.0, 0.7], [0.0, 2.12, 1.75], 0.05, 4);
    b.set(DARK, 0);
    rod(b, [0.0, 2.12, 1.7], [0.0, 1.75, 1.7], 0.015, 3);
    b.box(0.0, 1.72, 1.7, 0.04, 0.05, 0.04);
    // rear ramp: chevrons and rams; belly: cargo hook and thrust plates
    chevrons(b, qx(-4.02, -0.65, 0.65, 0.72, 0.95, -1), 5);
    b.mirrored((s) => { b.set(STEEL, 0); rod(b, [-3.9, 1.8, s * 0.8], [-4.05, 0.9, s * 0.78], 0.035, 4); });
    b.set(GUN, 0);
    b.box(0, -0.06, 0, 0.12, 0.06, 0.12);
    b.set([1, 1, 1], 3);
    b.disc(-1.8, -0.012, 0, 0.5, 6, "y", -1);
    b.disc(1.2, -0.012, 0, 0.45, 6, "y", -1);
}
// ---------------------------------------------------------------- G2: building detail
const R8 = Math.PI / 8, R6 = Math.PI / 6;
/** Detail on the gun tower's / control node's turning head (parts 1 and 2). */
function g2TowerHead(b, cannon = false) {
    b.part = 1;
    if (cannon) { // the cannon's sleeve bands
        b.set(STEEL, 0, 1);
        b.cyl(1.9, 9.3, 0, 0.34, 0.3, 0.4, 12, "x", false);
        b.set(DARK, 0, 2);
        for (const x of [3.3, 4.3])
            b.cyl(x, 9.3, 0, 0.235, 0.235, 0.12, 12, "x", false);
    }
    b.mirrored((s) => {
        if (cannon) {
            b.set(P3, 1, 1);
            panel(b, [[[-0.5, 8.6, s * 1.555], [1.1, 8.6, s * 1.555], [1.1, 10.0, s * 1.345], [-0.5, 10.0, s * 1.345]], [0, 9.3, 0]], 0.07, 0.1);
            b.set(OLIVE, 0, 1);
            b.cyl(-1.2, 9.0, s * 1.5, 0.4, 0.4, s * 0.35, 6, "z", true);
            return;
        }
        b.set(P3, 1, 1);
        panel(b, [[[-0.5, 8.6, s * 1.555], [1.1, 8.6, s * 1.555], [1.1, 10.0, s * 1.345], [-0.5, 10.0, s * 1.345]], [0, 9.3, 0]], 0.07, 0.1);
        b.set(OLIVE, 0, 1);
        b.cyl(-1.2, 9.0, s * 1.5, 0.4, 0.4, s * 0.35, 6, "z", true); // ammunition drums
        b.set(STEEL, 0, 1);
        b.cyl(1.9, 9.3, s * 0.5, 0.24, 0.2, 0.5, 6, "x", false); // barrel sleeves
        b.set(DARK, 0, 2);
        b.cyl(2.7, 9.3, s * 0.5, 0.185, 0.185, 0.12, 6, "x", false);
        b.cyl(3.5, 9.3, s * 0.5, 0.175, 0.175, 0.1, 6, "x", false); // barrel bands
    });
    sensorDome(b, -0.6, 10.3, 0.6, 0.32, 1);
    whip(b, -1.4, 10.3, -0.9, 1.6, RED, 1);
    hatch(b, 0.2, 10.3, -0.3, 0.3, 1);
    b.set(DARK, 0, 1);
    b.cyl(0.9, 10.5, 0.75, 0.2, 0.2, 0.35, 6, "x", true);
    b.set(LAMP, 4, 1);
    b.disc(1.26, 10.5, 0.75, 0.17, 6, "x", 1); // searchlight
    b.part = 0;
}
function g2Structure(b) {
    b.mirrored((s) => winRow(b, qz(s * 4.5, -4.4, 4.4, 2.2, 3.4, s), 4, (i) => (i % 2 ? WARMWIN : null)));
    acUnit(b, -1.2, 6.6, 0, 0.7, 0.6);
    sign(b, qx(5.0, -1.4, 1.4, 4.1, 4.7, 1));
    door(b, qx(-5.0, -0.5, 0.5, 0.5, 2.5, -1));
    whip(b, 2.4, 6.6, -2.2, 2.4);
}
function g2Tower(b) {
    const R = (y) => 2.6 - (y - 0.8) * 0.08;
    const F = (i, u0, u1, v0, v1) => fq(8, R8, 2.6, 2.0, 0.8, 7.5, i, u0, u1, v0, v1);
    // catwalk under the head with a rail and braces; ladder rungs; a conduit; door lamp, sign; lit slits; floodlights
    b.set(GUN, 0);
    b.cyl(0, 7.35, 0, 3.0, 3.0, 0.12, 8, "y", true, R8);
    railing(b, ringPts(2.9, 7.47, 8, R8), 0.85, true);
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        b.set(STEEL, 0);
        rod(b, [Math.cos(a) * R(6.2) * 0.95, 6.2, Math.sin(a) * R(6.2) * 0.95], [Math.cos(a) * 2.85, 7.35, Math.sin(a) * 2.85], 0.06, 3);
    }
    b.set(GUN, 0);
    for (let y = 1.3; y < 7.3; y += 0.7)
        rod(b, [-2.36, y, -0.3], [-2.36, y, 0.3], 0.022, 3);
    b.set(STEEL, 0);
    rod(b, [0, 0.9, R(0.9) * 0.94], [0, 7.3, R(7.3) * 0.94], 0.07, 4);
    b.set(OLIVE, 0);
    b.box(0, 1.6, R(1.6) * 0.95, 0.3, 0.4, 0.15);
    sign(b, F(7, 0.28, 0.72, 0.28, 0.36));
    b.set(LAMP, 4);
    decal(b, F(7, 0.4, 0.6, 0.235, 0.255));
    for (const i of [0, 2, 4, 6]) {
        b.set(LAMP, 4);
        decal(b, F(i, 0.43, 0.57, 0.3, 0.4));
        decal(b, F(i, 0.43, 0.57, 0.6, 0.7));
        b.set(CON2, 0);
        panel(b, F(i, 0.2, 0.8, 0.03, 0.12), 0.1, 0.1);
    }
    flood(b, [2.7, 7.2, 1.3], [1, -0.6, 0.4]);
    flood(b, [2.7, 7.2, -1.3], [1, -0.6, -0.4]);
}
function g2Mast(b) {
    const legs = [[-1.3, -1.3], [1.3, -1.3], [0, 1.5]];
    const L = (i, y) => { const f = 1 - ((y - 0.5) / 20.5) * 0.88; return [legs[i][0] * f, y, legs[i][1] * f]; };
    // zigzag bracing between the legs, sector antennas, a drum, a platform rail, a ladder, a cable, beacons
    b.set(GUN, 0);
    for (let k = 0; k < 5; k++)
        for (let i = 0; i < 3; i++)
            rod(b, L(i, k === 0 ? 0.6 : 3.5 + (k - 1) * 3.6), L((i + 1) % 3, 3.5 + k * 3.6), 0.045, 3);
    for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + 0.5;
        b.set(CON, 0);
        b.box(Math.cos(a) * 0.72, 18.6, Math.sin(a) * 0.72, 0.1, 0.7, 0.1);
        b.set(GUN, 0);
        rod(b, [0, 18.6, 0], [Math.cos(a) * 0.72, 18.6, Math.sin(a) * 0.72], 0.03, 3);
    }
    b.set(CON, 0);
    b.cyl(-0.95, 14.2, -0.5, 0.45, 0.45, 0.3, 8, "x", true);
    railing(b, ringPts(1.2, 8.08, 6), 0.8, true);
    ladderAt(b, vadd(L(2, 0.7), [0, 0, 0.14]), vadd(L(2, 7.9), [0, 0, 0.14]), [1, 0, 0], 0.4, 0.8);
    b.set(STEEL, 0);
    rod(b, [-1.8, 2.7, 2.0], L(2, 5.2), 0.05, 3);
    beacon(b, 0, 21.58, 0, RED, 0.14);
    b.set(RED, 5);
    b.box(L(0, 12)[0], 12, L(0, 12)[2], 0.09, 0.09, 0.09);
    // equipment hut: door, window, machinery; generator: grille and exhaust
    door(b, qx(-0.6, 1.6, 2.4, 0.5, 2.15, 1));
    win(b, qz(3.1, -2.4, -1.6, 1.4, 2.0, 1), WARMWIN);
    acUnit(b, -1.9, 2.7, 2.0, 0.5, 0.4, 0.22);
    grille(b, qx(2.9, 1.45, 2.15, 0.75, 1.5, 1), 3);
    b.set(STEEL, 0);
    rod(b, [2.2, 1.7, 1.5], [2.2, 2.4, 1.5], 0.05, 4);
}
function g2Silo(b) {
    const F = (i, u0, u1, v0, v1) => fq(12, 0, 3.2, 3.2, 0.6, 8.6, i, u0, u1, v0, v1);
    railing(b, ringPts(3.5, 9.22, 12), 0.85, true);
    b.set(WALL2, 1);
    for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2, c = Math.cos(a) * 3.14, s = Math.sin(a) * 3.14;
        if (i === 5 || i === 6 || i === 11 || i === 0)
            continue;
        rod(b, [c, 0.7, s], [c, 9.0, s], 0.09, 3);
    }
    // ladder cage, roof vent and beacon, level gauge, feed pipe, chute chevrons, control box, door, sign, floodlights
    b.set(GUN, 0);
    for (const y of [3, 5, 7, 8.8]) {
        rod(b, [-3.25, y, -0.35], [-3.8, y, -0.35], 0.025, 3);
        rod(b, [-3.8, y, -0.35], [-3.8, y, 0.35], 0.025, 3);
        rod(b, [-3.8, y, 0.35], [-3.25, y, 0.35], 0.025, 3);
    }
    rod(b, [-3.8, 3, -0.35], [-3.8, 8.8, -0.35], 0.025, 3);
    rod(b, [-3.8, 3, 0.35], [-3.8, 8.8, 0.35], 0.025, 3);
    b.set(STEEL, 0);
    b.cyl(1.2, 10.1, 0.8, 0.25, 0.25, 0.55, 6, "y", false);
    b.set(DARK, 0);
    b.cyl(1.2, 10.65, 0.8, 0.38, 0.3, 0.14, 6, "y", true);
    beacon(b, 0, 11.0, 0, RED, 0.12);
    b.set(DARK, 0);
    panel(b, F(1, 0.3, 0.7, 0.15, 0.85), 0.08, 0.05);
    b.set(ORE_A, 4);
    decal(b, F(1, 0.42, 0.58, 0.18, 0.6), 0.095);
    b.set(STEEL, 0);
    rod(b, [1.6, 10.2, 0], [3.6, 8.7, 0], 0.2, 6);
    chevrons(b, qx(4.1, -0.55, 0.55, 1.7, 2.3, 1), 4);
    b.set(OLIVE, 0);
    b.box(1.6, 1.4, -3.15, 0.4, 0.55, 0.2);
    b.set(COOLWIN, 4);
    decal(b, qz(-3.35, 1.35, 1.85, 1.5, 1.8, -1));
    door(b, F(8, 0.2, 0.8, 0, 0.25));
    sign(b, F(8, 0.12, 0.88, 0.31, 0.39));
    flood(b, [0, 9.0, 3.55], [0, -0.7, 0.7]);
    flood(b, [0, 9.0, -3.55], [0, -0.7, -0.7]);
}
function g2Extractor(b) {
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    // derrick bracing, crown block and sheave, travelling block and drill string, beacon, ladder
    b.set(GUN, 0);
    for (let f = 0; f < 4; f++)
        for (let k = 0; k < 4; k++) {
            const [x0, z0] = C[f], [x1, z1] = C[(f + 1) % 4], ya = k === 0 ? 0.6 : 3.2 + (k - 1) * 2.2, yb = 3.2 + k * 2.2, fl = k % 2 === 0;
            rod(b, [(fl ? x0 : x1) * 1.7, ya, (fl ? z0 : z1) * 1.7], [(fl ? x1 : x0) * 1.7, yb, (fl ? z1 : z0) * 1.7], 0.05, 3);
        }
    b.set(STEEL, 0);
    b.box(0, 10.95, 0, 0.5, 0.2, 0.35);
    b.set(GUN, 0);
    b.cyl(0, 11.25, -0.1, 0.35, 0.35, 0.2, 8, "z", true);
    b.set(DARK, 0);
    rod(b, [0, 10.75, 0], [0, 7.2, 0], 0.03, 3);
    b.set(HAZARD, 0);
    b.box(0, 6.9, 0, 0.25, 0.3, 0.2);
    b.set(STEEL, 0);
    rod(b, [0, 6.6, 0], [0, 3.2, 0], 0.09, 5);
    beacon(b, 1.5, 10.75, 1.5, [0.3, 1, 0.5], 0.12);
    ladderAt(b, [1.82, 0.5, 0.9], [1.82, 10.6, 0.9], [0, 0, 1], 0.45, 0.9);
    // wellhead valves and a feed to the outlet pipe; a flare stack; the pump hut and its flywheel; plinth chevrons
    valve(b, 0.2, 1.3, 2.6, 0.25);
    valve(b, 1.3, 1.3, 2.6, 0.2);
    b.set(STEEL, 0);
    rod(b, [0.6, 1.3, 1.0], [0.6, 1.0, 2.6], 0.2, 6);
    b.set(STEEL, 0);
    rod(b, [3.6, 0.4, -3.6], [3.6, 8.5, -3.6], 0.1, 5);
    b.set(DARK, 0);
    b.cyl(3.6, 8.5, -3.6, 0.18, 0.14, 0.4, 6, "y", false);
    b.set(GASG, 4);
    b.cyl(3.6, 8.9, -3.6, 0.16, 0, 0.9, 5, "y", false);
    b.set(GUN, 0);
    rod(b, [3.6, 6.0, -3.6], [1.9, 0.4, -3.6], 0.02, 3);
    rod(b, [3.6, 6.0, -3.6], [3.6, 0.4, -1.9], 0.02, 3);
    door(b, qx(-4.0, 2.2, 3.0, 0.4, 2.05, -1));
    grille(b, qz(1.5, -3.6, -2.4, 1.4, 2.1, -1), 4);
    fan(b, -2.95, 2.6, 2.6, 0.45, 0.2);
    b.set(OLIVE, 0);
    b.box(-3.0, 0.9, 0.6, 0.5, 0.5, 0.4);
    b.set(HAZARD, 0);
    b.cyl(-3.0, 1.2, -0.02, 0.6, 0.6, 0.12, 8, "z", true);
    b.set(GUN, 0);
    b.cyl(-3.0, 1.2, -0.06, 0.15, 0.15, 0.2, 6, "z", true);
    chevrons(b, qy(0.4, -3.9, 3.9, 3.6, 3.95), 12);
    chevrons(b, qy(0.4, -3.9, 3.9, -3.95, -3.6), 12);
}
function g2Gastank(b) {
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    b.set(GUN, 0);
    for (let f = 0; f < 4; f++) {
        const [x0, z0] = C[f], [x1, z1] = C[(f + 1) % 4];
        rod(b, [x0 * 2.2, 0.6, z0 * 2.2], [x1 * 2.2, 3.8, z1 * 2.2], 0.06, 3);
        rod(b, [x1 * 2.2, 0.6, z1 * 2.2], [x0 * 2.2, 3.8, z0 * 2.2], 0.06, 3);
    }
    // catwalk rail, a ladder to it and on over the sphere, top valves and relief pipe, a beacon
    railing(b, ringPts(3.38, 4.4, 8, R8), 0.8, true);
    ladderAt(b, [3.55, 0.4, 0], [3.55, 4.4, 0], [0, 0, 1], 0.45, 0.7);
    const P = (deg) => { const t = (deg * Math.PI) / 180; return [3.47 * Math.cos(t), 5.6 + 3.47 * 0.92 * Math.sin(t), 0]; };
    for (const [d0, d1] of [[-20, 10], [10, 40], [40, 68], [68, 88]])
        ladderAt(b, P(d0), P(d1), [0, 0, 1], 0.45, 0.75);
    valve(b, 0.75, 8.5, 0, 0.22);
    valve(b, -0.2, 8.5, 0.7, 0.18);
    b.set(STEEL, 0);
    rod(b, [-0.5, 8.5, -0.5], [-0.5, 9.4, -0.5], 0.07, 4);
    rod(b, [-0.5, 9.4, -0.5], [-1.1, 9.4, -0.5], 0.07, 4);
    beacon(b, 0.5, 8.72, -0.6, [0.3, 1, 0.5], 0.1);
    // base: riser and valves, a gauge panel with a lit screen, bottles, a hazard diamond, plinth chevrons
    valve(b, -3.0, 1.12, 1.2, 0.25);
    valve(b, -1.8, 1.12, 1.2, 0.2);
    b.set(STEEL, 0);
    rod(b, [-1.0, 0.9, 1.2], [0, 2.6, 0], 0.2, 6);
    b.set(OLIVE, 0);
    b.box(2.6, 1.3, -3.4, 0.6, 0.9, 0.2);
    b.set([0.4, 1, 0.6], 4);
    decal(b, qz(-3.6, 2.2, 3.0, 1.5, 2.0, -1));
    b.set(DARK, 0);
    decal(b, qz(-3.6, 2.25, 2.5, 0.9, 1.15, -1));
    decal(b, qz(-3.6, 2.7, 2.95, 0.9, 1.15, -1));
    bottle(b, -3.2, 0.4, -3.2, 0.3, 1.5, [0.5, 0.2, 0.15]);
    bottle(b, -2.5, 0.4, -3.3, 0.3, 1.5, OLIVE);
    bottle(b, -3.3, 0.4, -2.5, 0.3, 1.3, STEEL);
    b.set(GUN, 0);
    rod(b, [3.6, 0.4, 3.0], [3.6, 1.7, 3.0], 0.04, 3);
    b.set(HAZARD, 0);
    b.cyl(3.6, 2.0, 2.98, 0.42, 0.42, 0.04, 4, "z", true);
    b.set(BLACK, 0);
    b.cyl(3.6, 2.0, 2.97, 0.2, 0.2, 0.06, 4, "z", true);
    chevrons(b, qy(0.4, -3.7, 3.7, 3.4, 3.75), 12);
    chevrons(b, qy(0.4, -3.7, 3.7, -3.75, -3.4), 12);
}
function g2Battery(b) {
    const F = (i, u0, u1, v0, v1) => fq(6, R6, 2.4, 2.1, 0.6, 2.6, i, u0, u1, v0, v1);
    door(b, F(2, 0.3, 0.7, 0, 0.7));
    grille(b, F(0, 0.25, 0.75, 0.25, 0.6), 4);
    grille(b, F(4, 0.25, 0.75, 0.25, 0.6), 4);
    sign(b, F(5, 0.2, 0.8, 0.3, 0.58));
    b.set(STEEL, 0);
    rod(b, vlerp(F(1, 0.5, 0.5, 0, 0)[0][0], [0, 0.6, 0], -0.03), vlerp(F(1, 0.5, 0.5, 1, 1)[0][0], [0, 3.2, 0], -0.03), 0.07, 4);
    // launcher: yoke arms, rams, side seams and chevrons, a rear blast grille, reload hatches, a tracker dish, an aerial
    b.part = 1;
    b.mirrored((s) => {
        b.set(GUN, 0, 1);
        b.hull([[-0.5, 3.3], [0.5, 3.3], [0.3, 4.6], [-0.3, 4.6]], 0.12, 0.12, s * 1.52);
        b.set(STEEL, 0, 1);
        rod(b, [-0.4, 3.5, s * 1.5], [-1.2, 4.6, s * 1.5], 0.07, 4);
        b.set(PANEL, 1, 1);
        for (const x of [-0.85, 0.95])
            seam(b, [x, 4.05 + (x + 1.6) * 0.156, s * 1.4], [x, 5.4 + (x + 1.6) * 0.156, s * 1.4], [0, 0, s], 0.1, 0.02);
        chevrons(b, qz(s * 1.4, -1.5, -1.0, 4.15, 4.4, s), 3);
        b.set(P3, 1, 1);
        panel(b, [[[-0.2, 5.72, s > 0 ? 0.15 : -1.1], [-0.2, 5.72, s > 0 ? 1.1 : -0.15], [1.3, 5.953, s > 0 ? 1.1 : -0.15], [1.3, 5.953, s > 0 ? 0.15 : -1.1]], [0.5, 4, 0]], 0.05, 0.1);
    });
    grille(b, qx(-1.6, -1.1, 1.1, 4.1, 5.3, -1), 5);
    b.set(STEEL, 0, 1);
    rod(b, [-0.9, 5.6, 0.6], [-0.9, 6.35, 0.6], 0.05, 4);
    b.set(CON, 0, 1);
    b.cyl(-0.97, 6.35, 0.6, 0.08, 0.4, 0.15, 8, "x", true);
    whip(b, -1.2, 5.56, -0.8, 1.2, RED, 1);
    b.part = 0;
}
function g2Reactor(b) {
    // coolant ring main with risers, lit slits in the drum, a dome vent with a hot glow
    const ring = ringPts(4.3, 4.6, 16, Math.PI / 16);
    b.set(STEEL, 0);
    for (let i = 0; i < 16; i++)
        rod(b, ring[i], ring[(i + 1) % 16], 0.14, 4);
    for (let k = 0; k < 8; k += 2) {
        const a = Math.PI / 8 + (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
        b.set(STEEL, 0);
        rod(b, [c * 4.55, 1.0, s * 4.55], [c * 4.3, 4.6, s * 4.3], 0.12, 4);
        valve(b, c * 4.9, 1.0, s * 4.9, 0.22);
    }
    for (let i = 1; i < 10; i += 2) {
        b.set(COOLWIN, 4);
        decal(b, fq(10, 0, 4.3, 3.9, 1.0, 5.4, i, 0.35, 0.65, 0.74, 0.84));
    }
    b.set(STEEL, 0);
    b.cyl(0, 8.75, 0, 0.7, 0.55, 0.85, 8, "y", false);
    b.set(DARK, 0);
    b.cyl(0, 9.5, 0, 0.62, 0.62, 0.14, 8, "y", false);
    b.set([0.6, 1, 0.9], 4);
    b.disc(0, 9.58, 0, 0.5, 8, "y", 1);
    // stacks: bands, hazard collars, ladders, beacons
    b.mirrored((s) => {
        b.set(GUN, 0);
        for (const y of [4, 7]) {
            const r = 0.8 - ((y - 1) / 9) * 0.096 + 0.05;
            b.cyl(-1.5, y, s * 5.2, r, r, 0.18, 8, "y", false);
        }
        b.set(HAZARD, 0);
        b.cyl(-1.5, 9.2, s * 5.2, 0.76, 0.75, 0.4, 8, "y", false);
        ladderAt(b, [-1.5, 1.2, s * 6.04], [-1.5, 10.0, s * 5.95], [1, 0, 0], 0.45, 0.9);
        beacon(b, -1.5, 10.32, s * 5.2, RED, 0.14);
        flood(b, [3.2, 6.2, s * 3.0], [0.6, -0.6, s * 0.5]);
    });
    // door frame, lamp and sign, threshold chevrons; a transformer bank with insulators and cables
    b.set(STEEL, 0);
    b.box(4.25, 3.15, 0, 0.18, 0.14, 1.15);
    b.mirrored((s) => b.box(4.3, 2.0, s * 1.02, 0.14, 1.05, 0.12));
    b.set(LAMP, 4);
    b.box(4.45, 3.15, 0, 0.03, 0.06, 0.5);
    sign(b, qx(4.1, -1.0, 1.0, 4.25, 4.85, 1));
    chevrons(b, [[[4.5, 1.0, -1.0], [4.5, 1.0, 1.0], [5.3, 1.0, 1.0], [5.3, 1.0, -1.0]], [4.9, -1, 0]], 5);
    for (const z of [-1.3, 0, 1.3]) {
        b.set(OLIVE, 0);
        b.box(-4.9, 1.45, z, 0.3, 0.45, 0.45);
        grille(b, qx(-5.2, z - 0.36, z + 0.36, 1.12, 1.78, -1), 4);
        b.set(CON, 0);
        b.cyl(-4.9, 1.9, z, 0.09, 0.05, 0.3, 5, "y", false);
        b.set(DARK, 0);
        rod(b, [-4.9, 2.2, z], [-4.15, 3.0, z * 0.8], 0.02, 3);
    }
}
function g2Core(b) {
    const LK = (i, u0, u1, v0, v1) => fq(8, R8, 6.6, 5.7, 0.8, 4.6, i, u0, u1, v0, v1);
    const UK = (i, u0, u1, v0, v1) => fq(8, R8, 3.6, 3.0, 6.3, 4.8, i, u0, u1, v0, v1);
    // lower keep: windows; upper keep: lit window bands, team banners, mullions on the glazed ring, a ladder
    for (let i = 0; i < 8; i++) {
        win(b, LK(i, 0.2, 0.42, 0.6, 0.78), i % 3 === 0 ? null : WARMWIN);
        win(b, LK(i, 0.58, 0.8, 0.6, 0.78), i % 3 === 1 ? null : WARMWIN);
        if (i % 2 === 0) {
            b.set(WARMWIN, 4);
            decal(b, UK(i, 0.18, 0.82, 0.3, 0.44));
            b.set(GUN, 0);
            decal(b, UK(i, 0.48, 0.52, 0.3, 0.44), 0.03);
        }
        else {
            b.set([1, 1, 1], 2);
            decal(b, UK(i, 0.4, 0.6, 0.04, 0.5));
        }
        const a = R8 + (i * Math.PI) / 4;
        b.set(GUN, 0);
        rod(b, [Math.cos(a) * 3.15, 9.6, Math.sin(a) * 3.15], [Math.cos(a) * 3.09, 10.3, Math.sin(a) * 3.09], 0.07, 3);
    }
    ladderAt(b, [-3.4, 6.35, 0], [-2.86, 11.5, 0], [0, 0, 1], 0.5, 0.8);
    // terrace on the lower roof: a rail, machinery, a dish, searchlights
    railing(b, ringPts(4.45, 6.32, 8, R8), 0.9, true);
    acUnit(b, 0, 6.32, 4.0, 0.6, 0.38, 0.3);
    fan(b, 0, 6.32, -4.0, 0.42, 0.25);
    b.set(STEEL, 0);
    rod(b, [-4.0, 6.32, 0.9], [-4.0, 7.2, 0.9], 0.06, 4);
    b.set(CON, 0);
    b.cyl(-4.12, 7.3, 0.9, 0.1, 0.6, 0.2, 8, "x", true);
    b.mirrored((s) => { b.set(STEEL, 0); rod(b, [4.05, 6.32, s * 1.6], [4.05, 6.9, s * 1.6], 0.05, 4); flood(b, [4.05, 7.0, s * 1.6], [1, -0.35, s * 0.4]); });
    // roof: a rail, a radar bar, a fan, a beacon above the aerial
    railing(b, ringPts(3.15, 11.6, 8, R8), 0.7, true, GUN, false);
    b.set(STEEL, 0);
    rod(b, [-1.6, 11.6, -1.4], [-1.6, 12.8, -1.4], 0.07, 4);
    b.set(CON, 0);
    b.box(-1.6, 12.9, -1.4, 0.9, 0.16, 0.1);
    b.set(GUN, 0);
    b.box(-1.6, 12.9, -1.5, 0.6, 0.1, 0.05);
    fan(b, 0.6, 11.6, 1.9, 0.4, 0.25);
    beacon(b, -1.0, 17.55, 1.0, RED, 0.14);
    // gates: portal posts, lintel, sign, lamps, chevrons on the steel ring; team lamps on the buttresses
    b.mirrored((sg) => {
        b.set(STEEL, 0);
        b.box(sg * 6.0, 3.52, 0, 0.42, 0.2, 2.15);
        for (const z of [-1.95, 1.95]) {
            b.set(STEEL, 0);
            b.box(sg * 6.05, 2.05, z, 0.36, 1.25, 0.2);
            b.set(LAMP, 4);
            b.box(sg * 6.43, 3.0, z, 0.04, 0.12, 0.1);
        }
        sign(b, qx(sg * 5.5, -1.5, 1.5, 3.95, 4.5, sg));
        chevrons(b, [[[sg * 6.7, 0.8, -1.4], [sg * 6.7, 0.8, 1.4], [sg * 7.9, 0.8, 1.4], [sg * 7.9, 0.8, -1.4]], [sg * 7.3, -1, 0]], 6);
    });
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        b.set([1, 1, 1], 2);
        b.box(Math.cos(a) * 7.15, 2.6, Math.sin(a) * 7.15, 0.12, 0.12, 0.12);
    }
}
function g2Foundry(b) {
    const FURN = [1, 0.6, 0.25];
    // furnace-lit clerestory, hall windows between the pilasters, a pipe run
    b.mirrored((s) => winRow(b, qz(s * 3.3, -4.4, 3.8, 6.62, 7.12, s), 7, (i) => (i % 4 === 3 ? null : FURN)));
    for (const [x, lit] of [[-3.05, 0], [0.05, 1], [3.15, 0]])
        win(b, qz(4.6, x - 0.9, x + 0.9, 2.6, 3.8, 1), lit ? WARMWIN : null);
    for (const x of [0.05, 3.15])
        win(b, qz(-4.6, x - 0.9, x + 0.9, 2.6, 3.8, -1), x > 1 ? WARMWIN : null);
    b.set(STEEL, 0);
    rod(b, [-6.2, 4.7, 4.95], [4.6, 4.7, 4.95], 0.14, 5);
    rod(b, [4.6, 4.7, 4.95], [4.6, 0.5, 4.95], 0.14, 5);
    b.set(GUN, 0);
    for (const x of [-4.6, -1.5, 1.6])
        b.box(x, 4.7, 4.85, 0.06, 0.2, 0.14);
    // roof: fans in the vent housings, machinery, skylights, a rail
    for (const x of [-3.2, 0, 3.2])
        fan(b, x, 8.8, 0.8, 0.62, 0.12);
    acUnit(b, 2.6, 7.6, -1.8, 0.7, 0.5, 0.3);
    win(b, qy(7.6, -4.0, -2.2, -2.6, -1.4), null);
    win(b, qy(7.6, -1.6, 0.2, -2.6, -1.4), FURN);
    railing(b, [[-6.3, 6.4, 4.3], [-3.1, 6.4, 4.3], [0.1, 6.4, 4.3], [3.3, 6.4, 4.3], [6.3, 6.4, 4.3]], 0.8);
    // stack: bands, a ladder, a hot rim, a beacon; a second flue
    b.set(GUN, 0);
    for (const y of [8.5, 10.8]) {
        const r = 0.7 - ((y - 6.4) / 6.5) * 0.084 + 0.04;
        b.cyl(-5.2, y, 3.2, r, r, 0.18, 8, "y", false);
    }
    ladderAt(b, [-5.2, 6.4, 3.97], [-5.2, 12.8, 3.89], [1, 0, 0], 0.45, 0.9);
    b.set([1, 0.5, 0.15], 4);
    b.disc(-5.2, 13.22, 3.2, 0.5, 8, "y", 1);
    beacon(b, -5.2, 13.2, 2.5, RED, 0.12);
    stack(b, -5.7, 6.4, 1.6, 0.32, 3.0);
    // bay door: a bay sign, warning beacons, threshold chevrons
    sign(b, qx(6.6, -1.6, 1.6, 5.62, 6.22, 1));
    b.mirrored((s) => beacon(b, 6.6, 5.0, s * 2.98, AMBER, 0.12));
    chevrons(b, [[[6.75, 0.5, -2.8], [6.75, 0.5, 2.8], [7.6, 0.5, 2.8], [7.6, 0.5, -2.8]], [7, -1, 0]], 8);
    // back wall: grilles and a door; annex: windows and machinery; drum: a band and a hatch
    grille(b, qx(-6.6, -3.4, -1.4, 3.2, 4.6, -1), 5);
    grille(b, qx(-6.6, 1.2, 3.2, 3.2, 4.6, -1), 5);
    door(b, qx(-6.6, -0.5, 0.5, 0.5, 2.5, -1));
    winRow(b, qz(-8.5, -5.8, -2.0, 2.2, 3.2, -1), 3, (i) => (i === 1 ? WARMWIN : null));
    acUnit(b, -2.2, 4.5, -7.6, 0.45, 0.4, 0.28);
    b.set(GUN, 0);
    b.cyl(-3.9, 5.5, -6.5, 1.33, 1.33, 0.14, 8, "y", false);
    hatch(b, -3.9, 6.7, -6.5, 0.4);
}
function g2Barracks(b) {
    const A = (deg, r = 3.7) => [0.5 + r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180)];
    // front wall: lit windows, a sign, porch posts, a step; rear wall: a vent, a door, machinery
    win(b, qx(6.2, 1.7, 2.7, 1.4, 2.3, 1), WARMWIN);
    win(b, qx(6.2, -2.7, -1.7, 1.4, 2.3, 1), WARMWIN);
    sign(b, qx(6.2, -1.3, 1.3, 3.4, 3.9, 1));
    b.mirrored((s) => { b.set(GUN, 0); rod(b, [7.65, 0.5, s * 1.85], [7.65, 3.1, s * 1.85], 0.06, 4); });
    b.set(CON2, 0);
    b.box(7.0, 0.56, 0, 0.7, 0.06, 1.3);
    b.set(STEEL, 0);
    panel(b, qx(-6.2, -0.65, 0.65, 2.35, 3.45, -1), 0.06, 0.06);
    grille(b, qx(-6.26, -0.55, 0.55, 2.45, 3.35, -1), 4);
    door(b, qx(-6.2, 1.2, 2.0, 0.5, 2.3, -1));
    b.set(STEEL, 0);
    b.box(-6.7, 1.0, -1.6, 0.4, 0.5, 0.6);
    grille(b, qx(-7.1, -2.1, -1.1, 0.7, 1.35, -1), 3);
    // roof: ridge vents, skylights, lamps along the base, a dish
    const [y0, z0] = A(55), [y1, z1] = A(68);
    for (const x of [-2.9, 0.1, 3.1]) {
        b.set(STEEL, 0);
        b.box(x, 4.3, 0.9, 0.5, 0.18, 0.35);
        grille(b, qz(1.25, x - 0.4, x + 0.4, 4.16, 4.44, 1), 2);
        b.mirrored((s) => { win(b, [[[x - 0.6, y0 + 0.03, s * (z0 + 0.03)], [x + 0.6, y0 + 0.03, s * (z0 + 0.03)], [x + 0.6, y1 + 0.03, s * (z1 + 0.03)], [x - 0.6, y1 + 0.03, s * (z1 + 0.03)]], [x, 0.5, 0]], x === 0.1 ? WARMWIN : null); });
    }
    b.mirrored((s) => { b.set(LAMP, 4); for (const x of [-4.5, -1.5, 1.5, 4.5])
        decal(b, qz(s * 3.71, x - 0.5, x + 0.5, 0.8, 0.9, s), 0.02); });
    b.set(CON, 0);
    b.cyl(-5.4, 4.7, -1.2, 0.08, 0.45, 0.18, 8, "x", true);
    beacon(b, 6.6, 8.5, 3.8, RED, 0.08);
}
function g2Armoury(b) {
    const Z = (y) => 4.6 - (y - 0.5) * 0.1569;
    const S = (x0, x1, y0, y1, s) => [[[x0, y0, s * Z(y0)], [x1, y0, s * Z(y0)], [x1, y1, s * Z(y1)], [x0, y1, s * Z(y1)]], [(x0 + x1) / 2, (y0 + y1) / 2, 0]];
    b.mirrored((s) => {
        // blast shutters, a hazard band along the base, a vent; gantry: beacons, floodlights, braces
        for (const x0 of [-5.4, -2.6, 0.2, 3.0]) {
            b.set(WALL2, 1);
            panel(b, S(x0, x0 + 2.2, 1.0, 3.0, s), 0.1, 0.06);
            b.set(GUN, 0);
            decal(b, qsub(S(x0, x0 + 2.2, 1.0, 3.0, s), 0.47, 0.53, 0.12, 0.88), 0.11);
        }
        chevrons(b, S(-5.8, 5.6, 0.55, 0.85, s), 16);
        grille(b, S(1.0, 2.0, 4.1, 4.7, s), 3);
        beacon(b, 8.5, 6.7, s * 3.6, AMBER, 0.12);
        flood(b, [7.6, 6.3, s * 3.3], [-0.2, -1, -s * 0.3]);
        b.set(STEEL, 0);
        rod(b, [8.5, 5.0, s * 3.6], [7.2, 6.5, s * 3.6], 0.07, 4);
    });
    // roof: armoured hatches, machinery, an aerial; trolley on the gantry
    b.set(CON2, 0);
    panel(b, qy(5.6, -3.6, -1.6, -1.4, 1.4), 0.12, 0.08);
    panel(b, qy(5.6, 1.0, 3.0, -1.4, 1.4), 0.12, 0.08);
    acUnit(b, -0.3, 5.6, 2.4, 0.6, 0.5, 0.3);
    whip(b, -4.0, 5.6, -3.0, 2.2);
    b.set(GUN, 0);
    b.box(6.5, 6.98, 0, 0.4, 0.14, 0.5);
    b.cyl(6.5, 7.05, -0.4, 0.22, 0.22, 0.8, 6, "z", true);
    // a sign on the front slope; rear: a door and grilles; a rack of shells
    sign(b, [[[5.75, 4.08, -1.6], [5.75, 4.08, 1.6], [5.05, 4.87, 1.6], [5.05, 4.87, -1.6]], [0, 3, 0]]);
    door(b, qx(-6.2, -0.5, 0.5, 0.5, 2.4, -1));
    grille(b, qx(-6.2, 1.5, 3.3, 2.2, 3.2, -1), 4);
    grille(b, qx(-6.2, -3.3, -1.5, 2.2, 3.2, -1), 4);
    for (let i = 0; i < 4; i++) {
        const y = 0.72 + Math.floor(i / 2) * 0.42, z = -3.0 + (i % 2) * 0.45;
        b.set(OLIVE, 0);
        b.cyl(-8.4, y, z, 0.18, 0.18, 1.1, 6, "x", true);
        b.set(HAZARD, 0);
        b.cyl(-7.3, y, z, 0.18, 0.03, 0.3, 6, "x", false);
    }
}
function g2Techlab(b) {
    // dome: meridian ribs, mullions on the glazed ring, an apex sensor, a ring of light
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.26, P = (t) => [-1.4 + Math.cos(a) * 3.04 * Math.cos(t), 5.85 + 3.04 * 0.55 * Math.sin(t), Math.sin(a) * 3.04 * Math.cos(t)];
        b.set(STEEL, 0);
        rod(b, P(0.08), P(0.5), 0.06, 3);
        rod(b, P(0.5), P(0.95), 0.06, 3);
        rod(b, P(0.95), P(1.4), 0.06, 3);
    }
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        b.set(GUN, 0);
        rod(b, [-1.4 + Math.cos(a) * 3.28, 5.2, Math.sin(a) * 3.28], [-1.4 + Math.cos(a) * 3.03, 5.9, Math.sin(a) * 3.03], 0.05, 3);
    }
    sensorDome(b, -1.4, 7.46, 0, 0.35);
    b.set([0.5, 0.9, 1.0], 4);
    b.cyl(-1.4, 4.98, 0, 3.36, 3.36, 0.1, 12, "y", false);
    // hall: cool-lit windows; gas tanks at the back; fume stacks, machinery and aerials on the roof; a solar array on the side module
    b.mirrored((s) => winRow(b, qz(s * 4.0, -5.0, 2.8, 2.0, 3.0, s), 5, (i) => ((i + (s > 0 ? 0 : 1)) % 2 ? COOLWIN : null)));
    bottle(b, -6.3, 0.5, -1.6, 0.5, 2.6, CON);
    bottle(b, -6.3, 0.5, -0.3, 0.5, 2.6, CON);
    b.set(STEEL, 0);
    rod(b, [-6.3, 2.2, -1.6], [-5.6, 2.2, -1.6], 0.1, 4);
    rod(b, [-6.3, 2.2, -0.3], [-5.6, 2.2, -0.3], 0.1, 4);
    valve(b, -6.3, 3.4, -1.6, 0.2);
    door(b, qx(-5.6, 1.4, 2.3, 0.5, 2.4, -1));
    stack(b, 2.6, 4.6, -2.9, 0.2, 1.5);
    stack(b, 2.6, 4.6, -2.1, 0.2, 1.1);
    acUnit(b, 2.6, 4.6, 0.6, 0.55, 0.5, 0.28);
    whip(b, -4.9, 4.6, 3.2, 2.5, null);
    whip(b, -4.3, 4.6, 3.3, 1.8, null);
    beacon(b, 1.6, 8.85, 2.6, RED, 0.1);
    const m = b.mark();
    for (const z of [-1.4, 0, 1.4]) {
        b.set(SOLAR, 0);
        b.box(4.8, 3.8, z, 1.0, 0.03, 0.62);
        b.set(GUN, 0);
        seam(b, [3.8, 3.83, z], [5.8, 3.83, z], [0, 1, 0], 0.04, 0.004);
        seam(b, [4.8, 3.83, z - 0.62], [4.8, 3.83, z + 0.62], [0, 1, 0], 0.04, 0.004);
    }
    b.rotZ(m, 0.3, 4.8, 3.8);
    b.set(GUN, 0);
    for (const z of [-2.0, 2.0]) {
        rod(b, [4.1, 3.2, z], [4.1, 3.6, z], 0.04, 3);
        rod(b, [5.5, 3.2, z], [5.5, 4.0, z], 0.04, 3);
    }
}
function g2Refinery(b) {
    for (const [x, z] of [[-3.8, -2.2], [-3.8, 2.4]]) {
        // tanks: top rail, a level gauge, a ladder, a hatch, a band
        railing(b, ringPts(2.02, 7.7, 6, 0.3, x, z), 0.7, true, GUN, false);
        const Q = fq(10, 0, 2.1, 2.1, 0.5, 7.2, 0, 0.3, 0.7, 0.1, 0.7, x, z);
        b.set(DARK, 0);
        panel(b, Q, 0.08, 0.05);
        b.set(ORE_A, 4);
        decal(b, qsub(Q, 0.3, 0.7, 0.05, z > 0 ? 0.7 : 0.45), 0.095);
        ladderAt(b, [x - 2.18, 0.5, z], [x - 2.18, 7.9, z], [0, 0, 1], 0.45, 0.9);
        hatch(b, x, 8.62, z, 0.4);
        b.set(GUN, 0);
        b.cyl(x, 4.0, z, 2.14, 2.14, 0.12, 10, "y", false);
    }
    // a pipe bridge over the tank tops with a valve; the stack: bands, hot rim, beacon
    b.set(STEEL, 0);
    rod(b, [-3.8, 8.6, -2.2], [-3.8, 9.25, -2.2], 0.14, 5);
    rod(b, [-3.8, 9.25, -2.2], [-3.8, 9.25, 2.4], 0.14, 5);
    rod(b, [-3.8, 9.25, 2.4], [-3.8, 8.6, 2.4], 0.14, 5);
    valve(b, -3.8, 9.3, 0.1, 0.25);
    b.set(GUN, 0);
    for (const y of [4, 7]) {
        const r = 0.55 - ((y - 0.5) / 9.5) * 0.066 + 0.04;
        b.cyl(-6.4, y, 0, r, r, 0.16, 8, "y", false);
    }
    b.set([1, 0.5, 0.15], 4);
    b.disc(-6.4, 10.32, 0, 0.42, 8, "y", 1);
    beacon(b, -6.4, 10.3, 0.55, RED, 0.12);
    // hopper: chevrons, leg braces, a vibrator motor, a downspout
    for (const i of [0, 2, 4, 6])
        chevrons(b, fq(8, R8, 1.0, 2.4, 4.5, 2.4, i, 0.1, 0.9, 0.55, 0.82, 2.0, 0), 3);
    b.set(GUN, 0);
    for (const z of [-1.3, 1.3]) {
        rod(b, [0.8, 0.6, z], [3.2, 3.6, z], 0.05, 3);
        rod(b, [3.2, 0.6, z], [0.8, 3.6, z], 0.05, 3);
    }
    b.set(OLIVE, 0);
    b.box(2.0, 4.2, -1.25, 0.3, 0.25, 0.25);
    b.set(STEEL, 0);
    b.cyl(2.0, 3.3, 0, 0.35, 0.55, 1.2, 6, "y", false);
    // conveyor: side rails and rollers (pitched with the belt), trestle legs
    const m = b.mark();
    b.mirrored((s) => { b.set(HAZARD, 0); b.box(5.95, 3.78, s * 0.72, 3.95, 0.1, 0.03); });
    b.set(GUN, 0);
    for (let i = 0; i < 6; i++)
        b.cyl(2.6 + i * 1.3, 3.36, -0.75, 0.09, 0.09, 1.5, 5, "z", false);
    b.rotZ(m, -0.866, 5.95, 3.5);
    b.set(STEEL, 0);
    b.mirrored((s) => { rod(b, [5.6, 0.5, s * 0.8], [5.95, 3.4, s * 0.7], 0.06, 4); rod(b, [4.6, 0.5, s * 0.8], [4.95, 4.6, s * 0.7], 0.06, 4); });
    // control hut: door, fan, sign; a floodlight; drums
    door(b, qx(2.0, 3.6, 4.4, 0.5, 2.15, -1));
    fan(b, 3.8, 2.7, 4.0, 0.45, 0.2);
    sign(b, qz(5.4, 2.6, 5.0, 1.5, 2.1, 1));
    flood(b, [-1.7, 7.0, 0.1], [1, -0.6, 0]);
    for (let i = 0; i < 3; i++) {
        b.set([0.48, 0.24, 0.17], 0);
        b.cyl(5.6 + i * 0.85, 0.5, -4.5, 0.38, 0.38, 1.1, 6, "y", true);
        b.set(DARK, 0);
        b.cyl(5.6 + i * 0.85, 1.0, -4.5, 0.395, 0.395, 0.08, 6, "y", false);
    }
}
/** Pad surface markings shared by the Air Pad and the Launch Pad Uplink: blinking edge lights and lit radial strips. */
function g2PadBase(b) {
    for (let i = 0; i < 12; i += 2) {
        const a = (i / 12) * Math.PI * 2;
        b.set([0.3, 1, 0.45], 5);
        b.box(Math.cos(a) * 7.8, 0.7, Math.sin(a) * 7.8, 0.1, 0.05, 0.1);
    }
    for (let i = 0; i < 8; i++) {
        const a = R8 + (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
        b.set(LAMP, 4);
        seam(b, [c * 6.2, 0.5, s * 6.2], [c * 7.0, 0.5, s * 7.0], [0, 1, 0], 0.14, 0.02);
    }
}
function g2Pad(b) {
    g2PadBase(b);
    // pad markings: a dashed circle, approach chevrons, a pad number
    const P = (r, a) => [Math.cos(a) * r, 0.5, Math.sin(a) * r];
    b.set(MARK, 0);
    for (let i = 0; i < 12; i++) {
        const a0 = ((i + 0.15) / 12) * Math.PI * 2, a1 = ((i + 0.85) / 12) * Math.PI * 2;
        decal(b, [[P(5.3, a0), P(5.3, a1), P(5.6, a1), P(5.6, a0)], [0, -1, 0]], 0.02);
    }
    chevrons(b, [[[6.0, 0.5, -1.2], [6.0, 0.5, 1.2], [6.9, 0.5, 1.2], [6.9, 0.5, -1.2]], [6.4, -1, 0]], 4);
    chevrons(b, qy(0.5, -1.2, 1.2, 6.0, 6.9), 4);
    chevrons(b, qy(0.5, -1.2, 1.2, -6.9, -6.0), 4);
    markings(b, qy(0.5, -4.4, -3.2, 3.0, 3.7));
    // control tower: gallery with a rail, cab mullions, lit slits, a door, a ladder, floodlights; radar and aerials on the roof
    const T = (i, u0, u1, v0, v1) => fq(8, R8, 1.4, 1.1, -0.5, 7.0, i, u0, u1, v0, v1, -10, 4);
    b.set(GUN, 0);
    b.cyl(-10, 6.82, 4, 2.55, 2.55, 0.08, 8, "y", true, R8);
    railing(b, ringPts(2.45, 6.9, 8, R8, -10, 4), 0.8, true);
    for (let i = 0; i < 8; i++) {
        const a = R8 + (i * Math.PI) / 4;
        b.set(GUN, 0);
        rod(b, [-10 + Math.cos(a) * 2.02, 6.9, 4 + Math.sin(a) * 2.02], [-10 + Math.cos(a) * 2.12, 8.1, 4 + Math.sin(a) * 2.12], 0.06, 3);
    }
    door(b, T(7, 0.22, 0.78, 0.145, 0.42));
    for (const i of [5, 3, 1]) {
        b.set(LAMP, 4);
        decal(b, T(i, 0.4, 0.6, 0.5, 0.6));
        decal(b, T(i, 0.4, 0.6, 0.72, 0.82));
    }
    ladderAt(b, [-10, 0.5, 5.38], [-10, 6.8, 5.14], [1, 0, 0], 0.45, 0.9);
    flood(b, [-8.1, 6.6, 3.2], [1, -0.55, -0.3]);
    flood(b, [-8.1, 6.6, 4.8], [1, -0.55, 0.05]);
    b.set(STEEL, 0);
    rod(b, [-10.6, 8.6, 3.4], [-10.6, 9.4, 3.4], 0.05, 4);
    b.set(CON, 0);
    b.box(-10.6, 9.5, 3.4, 0.7, 0.12, 0.08);
    whip(b, -9.3, 8.6, 4.8, 1.7, RED);
    whip(b, -9.5, 8.6, 3.3, 1.0, null);
    // fuel farm: bands, a valve, a pump with a lit gauge, a hazard diamond; a ground power cart; blast fences; windsock beacon
    for (const z of [-3.6, -5.4]) {
        b.set(DARK, 0);
        for (const x of [-9.6, -7.6])
            b.cyl(x, 0.6, z, 0.83, 0.83, 0.15, 8, "x", false);
    }
    valve(b, -8.5, 1.4, -3.6, 0.22);
    b.set(OLIVE, 0);
    b.box(-10.9, 0.6, -2.0, 0.3, 0.6, 0.4);
    b.set([0.4, 1, 0.6], 4);
    decal(b, qx(-10.6, -2.2, -1.8, 0.7, 1.0, 1));
    b.set(DARK, 0);
    rod(b, [-10.6, 0.5, -2.0], [-8.4, 0.56, -1.6], 0.04, 3);
    b.set(HAZARD, 0);
    b.cyl(-11.0, 1.9, -4.5, 0.45, 0.45, 0.04, 4, "x", true);
    b.set(GUN, 0);
    rod(b, [-11.0, 0, -4.5], [-11.0, 1.5, -4.5], 0.04, 3);
    b.set(OLIVE, 0);
    b.box(3.5, 0.9, -5.4, 0.7, 0.32, 0.45);
    b.set(HAZARD, 0);
    b.box(3.5, 0.75, -5.4, 0.71, 0.05, 0.46);
    b.set(RUBBER, 0);
    for (const x of [3.0, 4.0])
        b.box(x, 0.62, -5.4, 0.16, 0.12, 0.5);
    b.set(DARK, 0);
    rod(b, [2.8, 0.9, -5.2], [1.6, 0.53, -3.6], 0.03, 3);
    for (const z of [-1.5, 1.5]) {
        const m = b.mark();
        b.set(CON2, 0);
        b.box(-8.25, 1.25, z, 0.08, 0.8, 1.3);
        chevrons(b, qx(-8.17, z - 1.2, z + 1.2, 1.5, 1.9, 1), 5);
        b.rotZ(m, -0.3, -8.25, 0.5);
    }
    beacon(b, 9.6, 5.0, -4.4, RED, 0.08);
}
function g2Uplink(b) {
    g2PadBase(b);
    // pad: a ring of light, cross-hairs, four emitter pylons
    const P = (r, a) => [Math.cos(a) * r, 0.5, Math.sin(a) * r];
    b.set([1, 1, 1], 3);
    for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2;
        decal(b, [[P(2.8, a0), P(2.8, a1), P(3.05, a1), P(3.05, a0)], [0, -1, 0]], 0.02);
    }
    b.set(MARK, 0);
    seam(b, [-2.4, 0.5, 0], [2.4, 0.5, 0], [0, 1, 0], 0.16, 0.02);
    seam(b, [0, 0.5, -2.4], [0, 0.5, 2.4], [0, 1, 0], 0.16, 0.02);
    for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2, x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2;
        b.set(STEEL, 0);
        b.cyl(x, 0.5, z, 0.3, 0.18, 1.6, 5, "y", false);
        b.set(DARK, 0);
        b.cyl(x, 1.9, z, 0.24, 0.24, 0.2, 5, "y", false);
        b.set(COOLWIN, 4);
        b.cyl(x, 2.1, z, 0.2, 0.04, 0.5, 5, "y", true);
    }
    // gantry: bracing, a ladder, top beacons, equipment cabinets; dish: ribs, a rim, a shaded bowl, a feed tripod
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ys = [0.6, 2.0, 4.6, 7.2];
    b.set(GUN, 0);
    for (let f = 0; f < 4; f++)
        for (let k = 0; k < 3; k++) {
            const [x0, z0] = C[f], [x1, z1] = C[(f + 1) % 4], fl = k % 2 === 0;
            rod(b, [-11 + (fl ? x0 : x1) * 1.4, ys[k], (fl ? z0 : z1) * 1.4], [-11 + (fl ? x1 : x0) * 1.4, ys[k + 1], (fl ? z1 : z0) * 1.4], 0.05, 3);
        }
    ladderAt(b, [-9.52, 0.5, 0], [-9.52, 8.6, 0], [0, 0, 1], 0.45, 0.9);
    b.mirrored((s) => beacon(b, -12.4, 8.7, s * 1.4, RED, 0.12));
    b.set(STEEL, 0);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rod(b, [-10.6 + Math.cos(a) * 0.5, 9.2, Math.sin(a) * 0.5], [-10.6 + Math.cos(a) * 3.98, 10.18, Math.sin(a) * 3.98], 0.06, 3);
    }
    b.set(GUN, 0);
    b.cyl(-10.6, 10.14, 0, 4.03, 4.03, 0.12, 12, "y", false);
    b.set(CON2, 0);
    b.disc(-10.6, 10.215, 0, 3.3, 12, "y", 1);
    b.set([0.42, 0.42, 0.4], 0);
    b.disc(-10.6, 10.23, 0, 1.7, 12, "y", 1);
    b.set(GUN, 0);
    for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + 0.4;
        rod(b, [-10.6 + Math.cos(a) * 3.8, 10.2, Math.sin(a) * 3.8], [-10.6, 12.0, 0], 0.035, 3);
    }
    b.set(OLIVE, 0);
    b.box(-11, 0.8, 2.4, 0.7, 0.9, 0.4);
    b.set(COOLWIN, 4);
    decal(b, qz(2.8, -11.5, -10.9, 1.0, 1.4, 1));
    b.set(STEEL, 0);
    b.box(-11, 0.7, -2.4, 0.6, 0.8, 0.4);
    grille(b, qz(-2.8, -11.45, -10.55, 0.5, 1.3, -1), 4);
}
function g2MassDriver(b) {
    const top = (x) => 1.6 + (x + 11) * (5.6 / 20.6), Z = (y) => 2.4 - (y - 0.5) * (0.8 / 6.7);
    b.mirrored((s) => {
        // side frames: ribs, braces, a strip of light under the rails
        for (const x of [-5, -2, 1, 4, 7, 10]) {
            b.set(CON2, 0);
            const t = top(x) - 0.1;
            panel(b, [[[x - 0.15, 0.5, s * Z(0.5)], [x + 0.15, 0.5, s * Z(0.5)], [x + 0.15, t, s * Z(t)], [x - 0.15, t, s * Z(t)]], [x, 1, 0]], 0.14, 0);
        }
        b.set(GUN, 0);
        for (const x of [-5, -2, 1, 4, 7]) {
            const t = top(x + 3) - 0.35;
            rod(b, [x, 0.65, s * (Z(0.65) + 0.1)], [x + 3, t, s * (Z(t) + 0.1)], 0.05, 3);
        }
        b.set([1, 1, 1], 3);
        {
            const ya = top(-6) - 0.25, yb = top(9.4) - 0.25;
            seam(b, [-6, ya, s * Z(ya)], [9.4, yb, s * Z(yb)], [0, 0.12, s], 0.12, 0.02);
        }
        // capacitor block: lit screens, chevrons; muzzle beacons
        b.set(COOLWIN, 4);
        decal(b, qz(s * 2.6, -9.8, -9.0, 1.5, 2.1, s), 0.02);
        chevrons(b, qz(s * 2.6, -8.2, -6.6, 0.6, 0.9, s), 5);
        beacon(b, 9.9, 7.1, s * 1.3, AMBER, 0.12);
        b.set(STEEL, 0);
        rod(b, [-8.5, 4.9, s * 1.2], [-7.4, 3.6, s * 0.85], 0.09, 4);
    });
    // front: chevrons, a ladder, a sign; capacitor: cooling fins, a door, a grille; a floodlight
    chevrons(b, [[[10.5, 0.6, -2.2], [10.5, 0.6, 2.2], [10.5, 1.4, 2.1], [10.5, 1.4, -2.1]], [9, 1, 0]], 7);
    ladderAt(b, [10.57, 0.5, 1.2], [10.57, 6.9, 1.2], [0, 0, 1], 0.5, 0.9);
    sign(b, qx(10.5, -1.2, 0.6, 4.4, 5.1, 1));
    b.set(STEEL, 0);
    for (let i = 0; i < 5; i++)
        b.box(-10.2 + i * 0.32, 4.2, 0, 0.05, 0.3, 0.65);
    door(b, qx(-10.7, -0.5, 0.5, 0.5, 2.4, -1));
    grille(b, qx(-10.7, 1.0, 2.2, 2.6, 3.5, -1), 4);
    flood(b, [-6.2, 3.9, 2.4], [0.5, -0.7, 0.5]);
    // muzzle guide ring and a payload slug at the breech (pitched with the rails)
    const ang = Math.atan2(7.2 - 1.6, 9.6 + 11), m = b.mark(), cx = -0.7, cy = 4.45;
    b.set(GUN, 0);
    b.cyl(cx + 9.6, cy + 0.6, 0, 1.42, 1.62, 0.5, 8, "x", false);
    b.set(OLIVE, 0);
    b.box(cx - 9.6, cy + 0.6, 0, 0.7, 0.3, 0.45);
    b.set(HAZARD, 0);
    b.box(cx - 9.6, cy + 0.6, 0, 0.12, 0.31, 0.46);
    b.rotZ(m, ang, cx, cy);
}
function g2Bay(b) {
    const Y = (x) => 6.9 - Math.abs(x) * (1.1 / 6.2);
    // roof: skylights, ridge vents, fascia signs, beacons; knee braces on the posts
    for (const sx of [-1, 1])
        for (const [z0, z1] of [[-3.6, -1.0], [1.0, 3.6]])
            win(b, [[[sx * 1.0, Y(1), z0], [sx * 1.0, Y(1), z1], [sx * 4.2, Y(4.2), z1], [sx * 4.2, Y(4.2), z0]], [sx * 2.5, 0, 0]], null);
    b.set(STEEL, 0);
    for (const z of [-2.5, 0, 2.5])
        b.box(0, 7.0, z, 0.35, 0.16, 0.6);
    sign(b, qx(6.4, -1.8, 1.8, 5.22, 5.58, 1));
    sign(b, qx(-6.4, -1.8, 1.8, 5.22, 5.58, -1));
    beacon(b, 6.1, 5.85, 4.5, AMBER, 0.12);
    beacon(b, -6.1, 5.85, -4.5, AMBER, 0.12);
    b.set(GUN, 0);
    for (const x of [-1, 1])
        for (const z of [-1, 1]) {
            rod(b, [x * 5.8, 3.8, z * 4.4], [x * 5.8, 5.15, z * 3.2], 0.07, 4);
            rod(b, [x * 5.8, 3.8, z * 4.4], [x * 4.6, 5.15, z * 4.4], 0.07, 4);
            b.set(HAZARD, 0);
            b.box(x * 5.8, 0.75, z * 4.4, 0.3, 0.35, 0.3);
            b.set(BLACK, 0);
            b.box(x * 5.8, 0.75, z * 4.4, 0.31, 0.08, 0.31);
            b.set(GUN, 0);
        }
    // hanging work lights
    for (const [x, z] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) {
        b.set(DARK, 0);
        rod(b, [x, 5.2, z], [x, 4.5, z], 0.02, 3);
        b.cyl(x, 4.3, z, 0.3, 0.12, 0.2, 6, "y", false);
        b.set(LAMP, 4);
        b.disc(x, 4.3, z, 0.26, 6, "y", -1);
    }
    // floor: wheel ramps, threshold chevrons
    b.mirrored((s) => { b.set(GUN, 0); b.hull([[-2.6, 0.4], [2.6, 0.4], [2.2, 0.62], [-2.2, 0.62]], 0.35, 0.35, s * 1.3); });
    for (const sx of [-1, 1])
        chevrons(b, [[[sx * 5.6, 0.4, -3.2], [sx * 5.6, 0.4, 3.2], [sx * 6.5, 0.4, 3.2], [sx * 6.5, 0.4, -3.2]], [sx * 6, -1, 0]], 8);
    // tool board, compressor, bottles, a stack of spares, a diagnostic arm with a lit head
    b.set(STEEL, 0);
    b.box(-1.0, 1.8, -4.3, 1.4, 1.0, 0.05);
    for (const [x, c] of [[-2.0, RED], [-1.4, DARK], [-0.8, HAZARD], [-0.2, DARK], [0.1, RED]]) {
        b.set(c, 0);
        decal(b, qz(-4.25, x - 0.08, x + 0.08, 1.4, 2.4 - (x + 2) * 0.2, 1));
    }
    b.set([0.5, 0.2, 0.15], 0);
    b.cyl(2.2, 0.95, -4.1, 0.4, 0.4, 1.4, 8, "x", true);
    b.set(GUN, 0);
    b.box(2.9, 1.5, -4.1, 0.3, 0.2, 0.25);
    bottle(b, 4.6, 0.4, -4.2, 0.2, 1.3, OLIVE);
    bottle(b, 5.0, 0.4, -4.2, 0.2, 1.3, [0.5, 0.2, 0.15]);
    for (let i = 0; i < 3; i++) {
        b.set(RUBBER, 0);
        b.cyl(4.8, 0.4 + i * 0.32, 4.0, 0.55, 0.55, 0.3, 8, "y", true);
    }
    b.set(STEEL, 0);
    rod(b, [-5.6, 2.6, 4.2], [-4.6, 3.6, 3.2], 0.08, 4);
    rod(b, [-4.6, 3.6, 3.2], [-3.6, 2.8, 2.4], 0.07, 4);
    b.set(GUN, 0);
    b.ball(-4.6, 3.6, 3.2, 0.15, 0);
    b.set([0.6, 0.9, 1], 4);
    b.box(-3.55, 2.75, 2.36, 0.08, 0.08, 0.08);
}
function g2Depot(b) {
    // containers: door seams, lock rods, a hazard sill
    for (const [y0, z] of [[0.3, -2.8], [0.3, -0.3], [2.7, -1.6]]) {
        b.set(DARK, 0);
        seam(b, [0.1, y0 + 0.1, z], [0.1, y0 + 2.3, z], [1, 0, 0], 0.05, 0.02);
        b.set(GUN, 0);
        for (const dz of [-0.6, -0.25, 0.25, 0.6])
            rod(b, [0.16, y0 + 0.15, z + dz], [0.16, y0 + 2.25, z + dz], 0.03, 3);
        b.set(HAZARD, 0);
        decal(b, qx(0.1, z - 1.1, z + 1.1, y0 + 0.05, y0 + 0.2, 1), 0.02);
    }
    // tent: poles and guy ropes, a lantern; stores: jerry cans, crates, a field table with a lit slate, a sign board; mast beacon
    b.set(GUN, 0);
    rod(b, [3.1, 0.3, 4.42], [3.1, 3.6, 4.42], 0.04, 3);
    rod(b, [3.1, 0.3, -0.42], [3.1, 3.6, -0.42], 0.04, 3);
    b.set(CANVAS, 0);
    rod(b, [3.1, 3.4, 4.4], [3.1, 0.3, 4.75], 0.015, 3);
    for (const z of [0.4, 3.6]) {
        rod(b, [0.8, 0.6, z], [0.3, 0.3, z], 0.015, 3);
        rod(b, [5.4, 0.6, z], [5.9, 0.3, z], 0.015, 3);
    }
    b.set(GUN, 0);
    rod(b, [5.7, 0.3, 3.2], [5.7, 2.4, 3.2], 0.035, 3);
    b.set(LAMP, 4);
    b.box(5.7, 2.5, 3.2, 0.1, 0.12, 0.1);
    for (let i = 0; i < 5; i++) {
        b.set(i % 2 ? OLIVE : [0.48, 0.24, 0.17], 0);
        b.box(3.4 + i * 0.32, 0.52, -1.2, 0.12, 0.22, 0.09);
    }
    crates(b, 2.9, -4.3, 2);
    b.set(GUN, 0);
    b.box(5.6, 1.0, -1.6, 0.5, 0.04, 0.35);
    for (const [x, z] of [[5.15, -1.9], [6.05, -1.9], [5.15, -1.3], [6.05, -1.3]])
        rod(b, [x, 0.3, z], [x, 1.0, z], 0.025, 3);
    b.set(COOLWIN, 4);
    decal(b, qy(1.04, 5.3, 5.8, -1.8, -1.45), 0.006);
    b.set(GUN, 0);
    rod(b, [6.25, 0.3, -4.3], [6.25, 1.9, -4.3], 0.04, 3);
    rod(b, [6.25, 0.3, -2.9], [6.25, 1.9, -2.9], 0.04, 3);
    sign(b, qx(6.3, -4.4, -2.8, 1.2, 1.9, 1));
    beacon(b, 4.8, 8.8, -3.6, RED, 0.1);
}
function g2Dome(b) {
    const F = (i, u0, u1, v0, v1) => fq(6, R6, 3.4, 2.6, 0.5, 3.5, i, u0, u1, v0, v1);
    // drum faces: a door and sign, vents, capacitor banks with lit cells
    for (let i = 0; i < 6; i++) {
        if (i === 5) {
            door(b, F(5, 0.36, 0.64, 0, 0.55));
            sign(b, F(5, 0.25, 0.75, 0.74, 0.9));
        }
        else if (i % 2 === 0)
            grille(b, F(i, 0.2, 0.8, 0.12, 0.5), 5);
        else {
            const Q = F(i, 0.15, 0.85, 0.1, 0.52);
            b.set(DARK, 0);
            panel(b, Q, 0.14, 0.05);
            b.set([1, 1, 1], 3);
            for (let k = 0; k < 3; k++)
                decal(b, qsub(Q, 0.1 + k * 0.3, 0.3 + k * 0.3, 0.2, 0.8), 0.155);
        }
    }
    // fins: tip emitters joined by a conductor ring, cables up from the drum; a ring of light round the emitter
    const ring = ringPts(2.0, 7.0, 6);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, a2 = a + R6;
        b.set([1, 1, 1], 3);
        b.box(ring[i][0], 7.1, ring[i][2], 0.14, 0.14, 0.14);
        b.set(STEEL, 0);
        rod(b, ring[i], ring[(i + 1) % 6], 0.05, 3);
        b.set(DARK, 0);
        rod(b, [Math.cos(a2) * 2.5, 4.0, Math.sin(a2) * 2.5], [Math.cos(a) * 2.45, 5.6, Math.sin(a) * 2.45], 0.04, 3);
    }
    b.set([1, 1, 1], 3);
    b.cyl(0, 5.52, 0, 2.15, 2.15, 0.14, 12, "y", false);
    beacon(b, 2.0, 7.24, 0, RED, 0.09);
    b.set(OLIVE, 0);
    b.box(3.9, 0.95, 1.5, 0.3, 0.45, 0.4);
    b.set(COOLWIN, 4);
    decal(b, qx(4.2, 1.25, 1.75, 1.0, 1.3, 1));
}
function g2Node(b) {
    const F = (i, u0, u1, v0, v1) => fq(6, R6, 3.2, 1.9, 0.4, 7.9, i, u0, u1, v0, v1);
    // the terminal: a console with a lit screen; face plates with lit slits and cable runs on the diagonal faces
    b.set(STEEL, 0);
    b.hull([[3.5, 0.4], [4.3, 0.4], [4.3, 1.1], [3.9, 1.5], [3.5, 1.5]], 0.6, 0.6);
    b.set(COOLWIN, 4);
    decal(b, [[[4.3, 1.1, -0.5], [4.3, 1.1, 0.5], [3.9, 1.5, 0.5], [3.9, 1.5, -0.5]], [3.8, 1.0, 0]], 0.02);
    b.set([1, 1, 1], 2);
    decal(b, qx(4.3, -0.5, 0.5, 0.8, 0.9, 1), 0.01);
    for (const i of [0, 1, 3, 4]) {
        b.set(WALL2, 1);
        panel(b, F(i, 0.2, 0.8, 0.5, 0.72), 0.08, 0.08);
        b.set([1, 1, 1], 2);
        decal(b, F(i, 0.42, 0.58, 0.8, 0.9));
        const q = F(i, 0.1, 0.1, 0.02, 0.76)[0];
        b.set(STEEL, 0);
        rod(b, q[0], q[3], 0.06, 3);
    }
    flood(b, [1.9, 6.3, 1.2], [0.7, -0.6, 0.5]);
    flood(b, [-1.9, 6.3, -1.2], [-0.7, -0.6, -0.5]);
}
function g2Bunker(b) {
    const Z = (y) => 5.0 - (y + 0.6) * 0.2, X = (y) => 5.5 - (y + 0.6) * 0.2083;
    // armoured lintels, sills and mullions round the firing slits (the guns stay inside, at the slit)
    b.set(STEEL, 0);
    b.box(4.75, 2.48, 0, 0.3, 0.1, 4.0);
    b.set(CON2, 0);
    b.box(5.1, 1.38, 0, 0.12, 0.08, 4.0);
    b.set(CON, 0);
    for (const z of [-2.4, -0.7, 0.7, 2.4])
        b.box(4.98, 1.9, z, 0.14, 0.45, 0.18);
    b.mirrored((s) => {
        b.set(STEEL, 0);
        b.box(0, 2.48, s * 4.42, 3.6, 0.08, 0.2);
        b.set(CON, 0);
        for (const x of [-1.2, 1.2])
            b.box(x, 1.9, s * 4.47, 0.18, 0.45, 0.14);
        // pour lines, buttress ribs
        b.set(CON2, 0);
        for (const y of [0.7, 2.9])
            seam(b, [-4.9, y, s * Z(y)], [4.9, y, s * Z(y)], [0, 0.2, s], 0.07);
        for (const x of [-3.6, 3.6])
            b.hull([[x - 0.3, -0.6], [x + 0.3, -0.6], [x + 0.3, 1.2], [x - 0.3, 1.2]], 0.4, 0.12, s * 4.9);
        b.set(STEEL, 0);
        b.box(-5.15, 0.9, s * 1.15, 0.12, 1.2, 0.12);
    });
    b.set(CON2, 0);
    seam(b, [X(0.7), 0.7, -4.6], [X(0.7), 0.7, 4.6], [1, 0.2, 0], 0.07);
    // roof: a hatch, vent cowls, an aerial, sandbags
    hatch(b, -1.9, 3.75, -1.8, 0.45);
    for (const [x, z] of [[-2.2, 1.9], [2.2, -2.2]]) {
        b.set(STEEL, 0);
        b.cyl(x, 3.75, z, 0.2, 0.2, 0.45, 6, "y", false);
        b.cyl(x, 4.2, z, 0.36, 0.3, 0.16, 6, "y", true);
    }
    whip(b, -2.6, 3.75, 0, 1.8);
    b.set(CANVAS, 0);
    for (const z of [-2.0, -1.0, 2.0])
        b.ball(2.7, 3.95, z, 0.5, 0, 0.42);
    // rear: a lamp over the door, a step, a blast wall
    b.set(LAMP, 4);
    b.box(-5.2, 2.45, 0, 0.05, 0.08, 0.3);
    b.set(CON2, 0);
    b.box(-5.8, -0.02, 0, 0.5, 0.1, 1.0);
    b.set(CON, 0);
    b.hull([[-7.4, -0.3], [-6.6, -0.3], [-6.75, 2.0], [-7.25, 2.0]], 1.9, 1.8);
    chevrons(b, qx(-7.4, -1.6, 1.6, 0.2, 0.5, -1), 6);
    // wire obstacle and dragon's teeth beyond the sandbags
    const zs = [-4, -2, 0, 2, 4];
    for (let i = 0; i < 5; i++) {
        b.set(GUN, 0);
        rod(b, [7.6, -0.2, zs[i]], [7.6, 1.1, zs[i]], 0.04, 3);
        if (i < 4) {
            b.set(DARK, 0);
            rod(b, [7.6, 1.0, zs[i]], [7.6, 0.45, zs[i + 1]], 0.015, 3);
            rod(b, [7.6, 0.45, zs[i]], [7.6, 1.0, zs[i + 1]], 0.015, 3);
        }
    }
    b.set(CON2, 0);
    for (const z of [-3, -1, 1, 3])
        b.cyl(8.9, -0.2, z, 0.5, 0.15, 0.95, 4, "y", true, Math.PI / 4);
}
function g2Wall(b) {
    const X = (y) => 1.0 - (y - 0.4) * 0.2045;
    // wire on angled pickets along the top, piers and a firing step behind, bolts on the joints, a lamp, sandbags, a sign
    const zs = [-6.4, -3.2, 0, 3.2, 6.4];
    for (let i = 0; i < 5; i++) {
        b.set(GUN, 0);
        rod(b, [0.3, 2.6, zs[i]], [0.55, 3.25, zs[i]], 0.035, 3);
        if (i < 4) {
            b.set(DARK, 0);
            rod(b, [0.43, 2.95, zs[i]], [0.53, 3.2, zs[i + 1]], 0.012, 3);
            rod(b, [0.53, 3.2, zs[i]], [0.43, 2.95, zs[i + 1]], 0.012, 3);
            rod(b, [0.53, 3.2, zs[i]], [0.53, 3.2, zs[i + 1]], 0.012, 3);
        }
    }
    b.set(CON2, 0);
    for (const z of [-4.6, 0, 4.6])
        b.hull([[-2.1, -0.5], [-0.9, -0.5], [-0.6, 2.0], [-0.9, 2.0]], 0.45, 0.4, z);
    b.box(-1.15, 0.6, 0, 0.25, 0.2, 6.6);
    b.set(GUN, 0);
    for (const z of [-4.6, -2.3, 0, 2.3, 4.6])
        bolts(b, [X(0.8), 0.8, z + 0.14], [X(2.3), 2.3, z + 0.14], 4, [1, 0.2, 0], 0.045);
    b.set(GUN, 0);
    rod(b, [-0.3, 2.6, 0], [-0.3, 3.5, 0], 0.04, 3);
    flood(b, [-0.1, 3.5, 0], [1, -0.5, 0]);
    b.set(CANVAS, 0);
    for (const z of [-6.2, -5.3, 5.3, 6.2])
        b.ball(0, 2.78, z, 0.5, 0, 0.4);
    sign(b, [[[X(1.55), 1.55, 0.5], [X(1.55), 1.55, 1.8], [X(2.2), 2.2, 1.8], [X(2.2), 2.2, 0.5]], [0, 1.9, 1.15]], 3);
    b.set(DARK, 0);
    for (const [z0, z1] of [[-5, -1.7], [-1.7, 1.7], [1.7, 5]])
        rod(b, [2.8, 0.9, z0], [2.8, 0.9, z1], 0.015, 3);
}
// ---------------------------------------------------------------- vehicle upgrade kits (grades 2 to 5)
// A team can upgrade each vehicle type from grade 1 to grade 5 during a match. The kit of a grade is a SEPARATE add-on
// mesh, drawn with the vehicle's own instance data in the same pass, so it is built in the vehicle's local frame with the
// vehicle's parts (0 hull, 1 turret, 2 gun) and the vehicle's own build() values (pivot, hover, bob, recoil: taken from
// the base mesh itself, so they cannot drift apart). Cumulative: grade 2 bolt-on armour (applique plates, welded patches,
// rivets); grade 3 side skirts / pod fairings, a sensor mast, stowage; grade 4 reactive armour bricks, smoke launchers, a
// slat cage on the rear; grade 5 the elite finish (team-glow trim on the armour, a self-lit rank chevron on each flank,
// a gun shield on the main weapon, a pennant).
// Every part is seated on the vehicle by casting rays at the finished base mesh (UpKit): a plate takes the surface it
// lands on (and that surface's part, so a plate on the turret turns with it), is refused on glass, on lit surfaces and on
// animated parts (rotors, tilting engines), and is refused where the surface under it is not flat. The finished add-on is
// then moved clear of any base face it would z-fight with (upClear: the add-on's own deFight against the base).
const UPGRADE_KINDS = ["scout", "light", "heavy", "artillery", "flak", "rockettank", "siege", "air", "carrier", "dropship", "mech", "gunship"];
exports.UPGRADE_KINDS = UPGRADE_KINDS;
/** Elements a kit left out because the hull under them was not fit (no surface, glass, uneven): empty when all is well. */
exports.upgradeSkips = [];
const UP_PLATE = [0.7, 0.71, 0.67], UP_PLATE2 = [0.6, 0.61, 0.58], UP_PATCH = [0.52, 0.5, 0.44], UP_ERA = [0.56, 0.58, 0.5], UP_ERA2 = [0.46, 0.48, 0.41];
const UP_GOLD = [1.0, 0.8, 0.28], UP_WELD = [0.2, 0.2, 0.19];
/** The fliers' armour: darker than the hull, so that it reads from the ground. */
const UP_DARKPL = [0.42, 0.44, 0.41], UP_DARKPL2 = [0.33, 0.35, 0.33];
const upShade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
class UpKit {
    b = new MeshBuilder();
    T = [];
    /** The plates laid so far, by name: the grade 5 trim and emblems go on them. */
    P = {};
    /** The weapons the kit mounts: { weapon, grade, part, turret, pts (muzzle points, model space, turret forward) }. */
    W = [];
    constructor(kind, base, s) {
        this.kind = kind;
        this.s = s;
        this.b.grit = exports.GRIT;
        const d = base.verts, VF = exports.VERTEX_FLOATS;
        let R = 1;
        for (let i = 0; i + 3 * VF <= d.length; i += 3 * VF) {
            const a = [d[i], d[i + 1], d[i + 2]], e1 = [d[i + VF] - a[0], d[i + VF + 1] - a[1], d[i + VF + 2] - a[2]], e2 = [d[i + 2 * VF] - a[0], d[i + 2 * VF + 1] - a[1], d[i + 2 * VF + 2] - a[2]];
            const n = vcross(e1, e2), l = Math.hypot(n[0], n[1], n[2]);
            if (l < 1e-10)
                continue;
            const m = [a[0] + (e1[0] + e2[0]) / 3, a[1] + (e1[1] + e2[1]) / 3, a[2] + (e1[2] + e2[2]) / 3];
            let r2 = 0;
            for (const p of [a, vadd(a, e1), vadd(a, e2)]) {
                r2 = Math.max(r2, (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2);
                R = Math.max(R, Math.hypot(p[0], p[1], p[2]));
            }
            this.T.push({ a, e1, e2, n: vmul(n, 1 / l), m, r: Math.sqrt(r2), r2, part: d[i + 9], mat: d[i + 10], col: [d[i + 6], d[i + 7], d[i + 8]] });
        }
        this.R = R + 2;
    }
    skip(what, why) { exports.upgradeSkips.push(`${this.kind}: ${what}: ${why}`); return null; }
    /** The first outward face of the base met from o along d (unit): { t, p, n, part, mat, col } or null. */
    ray(o, d, tmax = 1e9) {
        let hit = null;
        for (const t of this.T) {
            const mx = t.m[0] - o[0], my = t.m[1] - o[1], mz = t.m[2] - o[2], tc = mx * d[0] + my * d[1] + mz * d[2];
            if (tc < -t.r || tc - t.r > tmax || mx * mx + my * my + mz * mz - tc * tc > t.r2)
                continue;
            if (d[0] * t.n[0] + d[1] * t.n[1] + d[2] * t.n[2] > -1e-5)
                continue;
            const p = vcross(d, t.e2), det = vdot(t.e1, p);
            if (Math.abs(det) < 1e-12)
                continue;
            const s = vsub(o, t.a), u = vdot(s, p) / det;
            if (u < -1e-6 || u > 1 + 1e-6)
                continue;
            const q = vcross(s, t.e1), v = vdot(d, q) / det;
            if (v < -1e-6 || u + v > 1 + 1e-6)
                continue;
            const tt = vdot(t.e2, q) / det;
            if (tt <= 1e-6 || tt >= tmax)
                continue;
            tmax = tt;
            hit = t;
        }
        return hit ? { t: tmax, p: vadd(o, vmul(d, tmax)), n: hit.n, part: hit.part, mat: hit.mat, col: hit.col } : null;
    }
    /** The base surface seen looking along d through the point c (from outside the vehicle, or from `from` before c). */
    cast(c, d, from = this.R * 2) { return this.ray(vsub(c, vmul(d, from)), d); }
    /** Not to be built on: glass (the crew's view), lit surfaces (team glow, engine glow, lamps), animated parts. */
    noGo(h) { return h.part > 2.5 || h.mat > 1.5 || (h.mat < 0.5 && h.col[2] > h.col[0] * 1.3 && h.col[1] > h.col[0] * 1.2); }
    /** The deck under (x, z): the first surface met looking down from the height `top` (default: from above everything). */
    deck(x, z, top = this.R * 2) { return this.ray([x, top, z], [0, -1, 0]); }
    /**
     * A bevelled armour plate conformed to the hull: looking along d at the point c, a w (across) by h (up; along x on a
     * deck) rectangle is dropped on the surface behind it and raised th proud. Refused (null) off the hull, on a noGo
     * surface, across two parts or where the surface is not flat to within tol. o: th, bev, tol, col, mat, side (the
     * bevel's colour), rot (turn in its plane), u (the across axis), from, name. Returns the plate { F, N, part }.
     */
    plate(c, d, w, h, o = {}) {
        const b = this.b, s = this.s;
        d = vnorm(d);
        let u = vnorm(o.u ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : vcross([0, 1, 0], d))), v = vcross(d, u);
        if (o.rot) {
            const c0 = Math.cos(o.rot), s0 = Math.sin(o.rot), u2 = vadd(vmul(u, c0), vmul(v, s0));
            v = vsub(vmul(v, c0), vmul(u, s0));
            u = u2;
        }
        const tol = o.tol ?? 0.06 * s, cover = o.cover ?? 0.05 * s, what = o.name ?? `plate ${c.map((x) => x.toFixed(2))}`;
        const H = [], G = [];
        for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++) {
                const hit = this.cast(vadd(c, vadd(vmul(u, i * w / 4), vmul(v, j * h / 4))), d, o.from);
                if (!hit)
                    return this.skip(what, "off the hull");
                if (this.noGo(hit))
                    return this.skip(what, "glass, light or moving part");
                if (G.length && hit.part !== G[0].part)
                    return this.skip(what, "across two parts");
                G.push(hit);
            }
        H.push(G[0], G[4], G[24], G[20]);
        // the plate lies on its four corners; what stands proud of that plane under it (bolts, panel lines, small fittings)
        // is covered if it is no higher than `cover`, and the surface may fall away under it by no more than `tol`
        let proud = 0, recess = 0;
        for (let j = 0; j < 5; j++)
            for (let i = 0; i < 5; i++) {
                const a = i / 4, e = j / 4, plane = (H[0].t * (1 - a) + H[1].t * a) * (1 - e) + (H[3].t * (1 - a) + H[2].t * a) * e, dv = plane - G[j * 5 + i].t;
                proud = Math.max(proud, dv);
                recess = Math.max(recess, -dv);
            }
        if (proud > cover)
            return this.skip(what, `something ${proud.toFixed(2)} proud under it`);
        if (recess > tol)
            return this.skip(what, `the hull falls away ${recess.toFixed(2)} under it`);
        const th = (o.th ?? 0.06 * s) + proud;
        const Q = [H[0].p, H[1].p, H[2].p, H[3].p], cen = qc(Q);
        let N = vnorm(vcross(vsub(Q[2], Q[0]), vsub(Q[3], Q[1])));
        if (vdot(N, d) > 0)
            N = vmul(N, -1);
        const P = this.slab(Q, N, th, o.bev ?? Math.min(w, h) * 0.12, o.col ?? UP_PLATE, o.mat ?? 1, o.side, G[0].part);
        if (o.name)
            this.P[o.name] = P;
        return P;
    }
    /** A bevelled block on the quad Q (on a surface with the normal N), th proud: 10 triangles. Returns the plate { F, N, part, c }. */
    slab(Q, N, th, bev, col, mat, side, part) {
        const b = this.b, cen = qc(Q), U = vnorm(vsub(Q[1], Q[0])), V = vnorm(vsub(Q[3], Q[0])), sg = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
        let F = Q.map((p, i) => vadd(vadd(p, vmul(N, th)), vadd(vmul(U, sg[i][0] * bev), vmul(V, sg[i][1] * bev))));
        const fc = qc(F);
        F = F.map((p) => vsub(p, vmul(N, vdot(vsub(p, fc), N)))); // a flat face, whatever the twist of the surface under it
        const B = Q.map((p) => vsub(p, vmul(N, 0.012 * this.s))), ins = vsub(cen, N);
        b.set(col, mat, part);
        b.poly(F, ins);
        b.set(side ?? upShade(col, exports.EDGE_DARK), side ? 0 : mat, part);
        for (let i = 0; i < 4; i++)
            b.poly([B[i], B[(i + 1) % 4], F[(i + 1) % 4], F[i]], ins);
        return { F, N, part, c: qc(F) };
    }
    /** nu x nv reactive armour bricks on a plate already laid (an applique plate, a skirt), over its (u0..u1, v0..v1) area. */
    blocks(P, nu, nv, u0 = 0.04, u1 = 0.96, v0 = 0.08, v1 = 0.92, th = 0.1 * this.s, col = null) {
        const out = [];
        if (!P)
            return out;
        for (let j = 0; j < nv; j++)
            for (let i = 0; i < nu; i++) {
                const a = u0 + (u1 - u0) * (i + 0.07) / nu, c = u0 + (u1 - u0) * (i + 0.93) / nu, e = v0 + (v1 - v0) * (j + 0.07) / nv, f = v0 + (v1 - v0) * (j + 0.93) / nv;
                const Q = [qp(P.F, a, e), qp(P.F, c, e), qp(P.F, c, f), qp(P.F, a, f)];
                out.push(this.slab(Q.map((p) => vadd(p, vmul(P.N, 0.012 * this.s))), P.N, th, Math.min(Math.hypot(...vsub(Q[1], Q[0])), Math.hypot(...vsub(Q[3], Q[0]))) * 0.1, col ?? ((i + j) % 2 ? UP_ERA : UP_ERA2), 1, undefined, P.part));
            }
        return out;
    }
    /** Rivet heads on a plate at the given (u, v) spots (0..1 across and up its face). */
    rivets(P, spots, r = 0.045 * this.s) {
        if (!P)
            return;
        const b = this.b, U = vmul(vnorm(vsub(P.F[1], P.F[0])), r), V = vmul(vnorm(vsub(P.F[3], P.F[0])), r), o = vmul(P.N, 0.03);
        b.set(DARK, 0, P.part);
        for (const [u, v] of spots) {
            const p = vadd(qp(P.F, u, v), o);
            b.poly([vsub(p, U), vsub(p, V), vadd(p, U), vadd(p, V)], vsub(p, P.N));
        }
    }
    /** A welded repair patch: a thin plate set a little askew, a dark weld bead round it, a rivet in each corner. */
    patch(c, d, w, h, rot = 0.12, o = {}) {
        const P = this.plate(c, d, w, h, { th: 0.035 * this.s, bev: 0.03 * this.s, col: UP_PATCH, side: UP_WELD, rot, ...o });
        this.rivets(P, [[0.12, 0.14], [0.88, 0.14], [0.88, 0.86], [0.12, 0.86]], 0.035 * this.s);
        return P;
    }
    /** nu x nv reactive armour bricks over a w x h field (each its own conformed block; a brick is left out where the hull will not take it). */
    era(c, d, w, h, nu, nv, o = {}) {
        d = vnorm(d);
        const u = vnorm(o.u ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : vcross([0, 1, 0], d))), v = vcross(d, u), bw = w / nu, bh = h / nv, out = [];
        for (let j = 0; j < nv; j++)
            for (let i = 0; i < nu; i++) {
                const cc = vadd(c, vadd(vmul(u, (i + 0.5 - nu / 2) * bw), vmul(v, (j + 0.5 - nv / 2) * bh)));
                const P = this.plate(cc, d, bw * 0.86, bh * 0.86, { th: 0.11 * this.s, bev: Math.min(bw, bh) * 0.1, col: (i + j) % 2 ? UP_ERA : UP_ERA2, tol: 0.04 * this.s, ...o, u, name: undefined });
                if (P)
                    out.push(P);
            }
        if (o.name && out.length)
            this.P[o.name] = out[0];
        return out;
    }
    /** A box along the axes X, Y, Z (unit) about c; `omit` names faces left out ("y" the -Y face, "Y" the +Y face...). */
    obox(c, X, Y, Z, hx, hy, hz, omit = "") {
        const b = this.b, p = (i, j, k) => vadd(c, vadd(vmul(X, i * hx), vadd(vmul(Y, j * hy), vmul(Z, k * hz))));
        if (!omit.includes("z"))
            b.poly([p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1)], c);
        if (!omit.includes("Z"))
            b.poly([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], c);
        if (!omit.includes("x"))
            b.poly([p(-1, -1, -1), p(-1, 1, -1), p(-1, 1, 1), p(-1, -1, 1)], c);
        if (!omit.includes("X"))
            b.poly([p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1)], c);
        if (!omit.includes("Y"))
            b.poly([p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], c);
        if (!omit.includes("y"))
            b.poly([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], c);
    }
    /** A closed tube from a to c with a dark mouth at c (launcher tubes). */
    tube(a, c, r, n, col = GUN) {
        const b = this.b, part = b.part;
        b.set(col, 0, part);
        rod(b, a, c, r, n);
        const ax = vnorm(vsub(c, a)), up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = vnorm(vcross(ax, up)), v = vcross(ax, u), ring = [];
        for (let i = 0; i < n; i++) {
            const t = (i / n) * Math.PI * 2;
            ring.push(vadd(c, vadd(vmul(u, Math.cos(t) * r), vmul(v, Math.sin(t) * r))));
        }
        b.set(GBLK, 0, part);
        b.poly(ring, a);
    }
    /** Where a load of half sizes hx, hz (turned by yaw) can stand at (x, z): its floor height and the part it rides on, or null. */
    seat(x, z, hx, hz, yaw, what, o = {}) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        let lo = Infinity, hi = -Infinity, part = 0;
        for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const h = this.deck(x + i * hx * c - j * hz * s, z + i * hx * s + j * hz * c, o.top);
            if (!h)
                return this.skip(what, "no deck under it");
            if (this.noGo(h))
                return this.skip(what, "glass, light or moving part");
            if (!i && !j)
                part = h.part;
            lo = Math.min(lo, h.p[1]);
            hi = Math.max(hi, h.p[1]);
        }
        if (hi - lo > (o.tol ?? 0.12 * this.s))
            return this.skip(what, `uneven deck (${(hi - lo).toFixed(2)})`);
        return { y: lo - 0.015, part: o.part ?? part };
    }
    /** A stowage crate lashed to the deck at (x, z): a box with a lid (half sizes; yaw about the vertical). */
    crate(x, z, hx, hy, hz, yaw = 0, col = OLIVE, o = {}) {
        const S = this.seat(x, z, hx, hz, yaw, `crate ${x},${z}`, o);
        if (!S)
            return null;
        const b = this.b, X = [Math.cos(yaw), 0, Math.sin(yaw)], Z = [-Math.sin(yaw), 0, Math.cos(yaw)], Y = [0, 1, 0];
        b.set(col, 0, S.part);
        this.obox([x, S.y + hy, z], X, Y, Z, hx, hy, hz, "y");
        b.set(upShade(col, 0.72), 0, S.part);
        this.obox([x, S.y + hy * 2 + 0.03 * this.s, z], X, Y, Z, hx * 1.06, 0.03 * this.s, hz * 1.06);
        return S;
    }
    /** n jerrycans in a row along the heading yaw from (x, z): a can, a cap and a pressed band each. */
    jerry(x, z, n = 2, yaw = 0, o = {}) {
        const b = this.b, s = this.s, hx = 0.08 * s, hy = 0.2 * s, hz = 0.15 * s, X = [Math.cos(yaw), 0, Math.sin(yaw)], Z = [-Math.sin(yaw), 0, Math.cos(yaw)], Y = [0, 1, 0];
        for (let i = 0; i < n; i++) {
            const cx = x + X[0] * i * hx * 2.5, cz = z + X[2] * i * hx * 2.5, S = this.seat(cx, cz, hx, hz, yaw, `jerrycan ${x},${z}`, o);
            if (!S)
                continue;
            b.set(i % 2 ? [0.3, 0.36, 0.24] : [0.42, 0.2, 0.14], 0, S.part);
            this.obox([cx, S.y + hy, cz], X, Y, Z, hx, hy, hz, "y");
            b.set(DARK, 0, S.part);
            this.obox(vadd([cx, S.y + hy * 2 + 0.03 * s, cz], vmul(Z, hz * 0.5)), X, Y, Z, hx * 0.5, 0.03 * s, hz * 0.3, "y");
        }
    }
    /** A cable reel standing on the deck at (x, z), its axle along `axis` ("x" or "z"): two flanges and a wound drum. */
    reel(x, z, r, wd, axis = "z", o = {}) {
        const ax = axis === "x", S = this.seat(x, z, ax ? wd : r * 0.5, ax ? r * 0.5 : wd, 0, `reel ${x},${z}`, o);
        if (!S)
            return;
        const b = this.b, y = S.y + r, ft = wd * 0.16;
        b.set(CANVAS, 0, S.part);
        for (const k of [-1, 1])
            b.cyl(ax ? x + k * wd - (k > 0 ? ft : 0) : x, y, ax ? z : z + k * wd - (k > 0 ? ft : 0), r, r, ft, 6, axis, true, Math.PI / 6);
        b.set([0.13, 0.13, 0.14], 0, S.part);
        b.cyl(ax ? x - wd + ft : x, y, ax ? z : z - wd + ft, r * 0.68, r * 0.68, (wd - ft) * 2, 6, axis, false, Math.PI / 6);
    }
    /** A sensor mast on the deck at (x, z): a foot, a pole, a boxed sensor head with a lit eye looking forward and a yard. */
    mast(x, z, h, o = {}) {
        const hit = this.deck(x, z, o.top);
        if (!hit || this.noGo(hit))
            return this.skip(`mast ${x},${z}`, "no deck under it");
        const b = this.b, s = this.s, y = hit.p[1] - 0.02, part = o.part ?? hit.part;
        b.set(GUN, 0, part);
        b.cyl(x, y, z, 0.1 * s, 0.07 * s, 0.16 * s, 5, "y", false);
        b.set(DARK, 0, part);
        rod(b, [x, y + 0.14 * s, z], [x, y + h, z], 0.03 * s, 3);
        rod(b, [x, y + h * 0.72, z - 0.22 * s], [x, y + h * 0.72, z + 0.22 * s], 0.018 * s, 3); // yard
        b.set(STEEL, 0, part);
        this.obox([x, y + h + 0.08 * s, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.11 * s, 0.09 * s, 0.13 * s);
        b.set([1, 1, 1], 2, part);
        b.quad([x + 0.11 * s + 0.03, y + h + 0.03 * s, z - 0.08 * s], [x + 0.11 * s + 0.03, y + h + 0.03 * s, z + 0.08 * s], [x + 0.11 * s + 0.03, y + h + 0.13 * s, z + 0.08 * s], [x + 0.11 * s + 0.03, y + h + 0.13 * s, z - 0.08 * s], [x, y + h, z]);
    }
    /**
     * A smoke-grenade launcher cluster where the ray along d through c meets the hull (a turret cheek): a bracket on the
     * surface and n tubes fanned from forward (fwd) round to the surface normal, raised by `up` rad.
     */
    smoke(c, d, n = 3, o = {}) {
        const hit = this.cast(c, vnorm(d), o.from);
        if (!hit || this.noGo(hit))
            return this.skip(`smoke launcher ${c.map((x) => x.toFixed(2))}`, hit ? "glass, light or moving part" : "off the hull");
        const b = this.b, s = this.s, N = hit.n, part = hit.part, f0 = o.fwd ?? [1, 0, 0];
        let F = vsub(f0, vmul(N, vdot(f0, N)));
        F = vnorm(F);
        const Y = vcross(N, F), k = o.size ?? 1, up = o.up ?? 0.42, sides = o.sides ?? 5;
        b.set(DARK, 0, part);
        this.obox(vadd(hit.p, vmul(N, 0.05 * s * k)), F, Y, N, 0.19 * s * k, 0.1 * s * k, 0.07 * s * k, "z");
        const Yu = Y[1] < 0 ? vmul(Y, -1) : Y;
        for (let i = 0; i < n; i++) {
            const a = 0.25 + (n > 1 ? i / (n - 1) : 0.5) * 0.75;
            let dir = vadd(vmul(F, Math.cos(a)), vmul(N, Math.sin(a)));
            dir = vnorm(vadd(vmul(dir, Math.cos(up)), vmul([0, 1, 0], Math.sin(up))));
            const p0 = vadd(vadd(hit.p, vmul(N, 0.07 * s * k)), vadd(vmul(F, (0.12 - i * 0.12) * s * k), vmul(Yu, 0.02 * s * k)));
            b.part = part;
            this.tube(p0, vadd(p0, vmul(dir, 0.3 * s * k)), 0.055 * s * k, sides);
        }
        return hit;
    }
    /**
     * A spaced armour plate: looking along d at c, a w x h slab held `so` clear of the nearest surface behind it on
     * stand-off bolts that reach the hull (for turrets and flanks too cluttered to take a plate flat). Refused over glass
     * or lights, or with fewer than two bolts on the part it rides on. Returns the plate { F, N, part }.
     */
    spaced(c, d, w, h, o = {}) {
        const b = this.b, s = this.s, what = o.name ?? `spaced plate ${c.map((x) => x.toFixed(2))}`;
        d = vnorm(d);
        const u = vnorm(o.u ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : vcross([0, 1, 0], d))), v = vcross(d, u), so = o.so ?? 0.07 * s, th = o.th ?? 0.07 * s, from = o.from ?? this.R * 2, reach = o.reach ?? 0.6 * s;
        const at = (i, j) => vadd(c, vadd(vmul(u, i * w / 2), vmul(v, j * h / 2)));
        let tmin = Infinity, mid = null;
        const hits = [];
        for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++) {
                const hit = this.cast(at(i / 2, j / 2), d, from);
                if (!hit)
                    continue;
                hits.push(hit);
                if (hit.part < 2.5)
                    tmin = Math.min(tmin, hit.t);
                if (!i && !j)
                    mid = hit;
            }
        if (!(tmin < Infinity))
            return this.skip(what, "off the hull");
        if (hits.some((x) => x.t - tmin < reach && this.noGo(x)))
            return this.skip(what, "glass, light or moving part");
        const part = o.part ?? (mid && mid.t - tmin < reach ? mid.part : hits.find((x) => x.t === tmin).part), legs = [];
        for (const [i, j] of o.legs ?? [[-0.7, -0.6], [0.7, -0.6], [0.7, 0.6], [-0.7, 0.6]]) {
            const hit = this.cast(at(i, j), d, from);
            if (hit && hit.part === part && hit.t - tmin < reach)
                legs.push([i, j, hit]);
        }
        if (legs.length < 2)
            return this.skip(what, "nothing to bolt it to");
        const O = vadd(vsub(c, vmul(d, from)), vmul(d, tmin - so)), pt = (i, j) => vadd(O, vadd(vmul(u, i * w / 2), vmul(v, j * h / 2)));
        const Q = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], N = vmul(d, -1);
        const P = this.slab(Q.map((p) => vadd(p, vmul(N, 0.012 * s))), N, th, o.bev ?? Math.min(w, h) * 0.1, o.col ?? UP_PLATE, 1, undefined, part);
        b.set(upShade(o.col ?? UP_PLATE, 0.7), 1, part);
        b.poly(Q, vadd(O, N)); // the back
        b.set(DARK, 0, part);
        for (const [i, j, hit] of legs)
            rod(b, vadd(hit.p, vmul(d, 0.03)), pt(i, j), 0.03 * s, 3);
        if (o.name)
            this.P[o.name] = P;
        return P;
    }
    /**
     * A slat-armour cage standing off the hull: looking along d at c, a w x h frame of n slats held `so` clear of the
     * nearest surface behind it on stand-off brackets that reach the hull.
     */
    cage(c, d, w, h, n = 5, o = {}) {
        const b = this.b, s = this.s;
        d = vnorm(d);
        const u = vnorm(o.u ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : vcross([0, 1, 0], d))), v = vcross(d, u), so = o.so ?? 0.26 * s, bar = o.bar ?? 0.035 * s, from = o.from ?? this.R * 2;
        const at = (i, j) => vadd(c, vadd(vmul(u, i * w / 2), vmul(v, j * h / 2)));
        let tmin = Infinity, part = 0;
        const legs = [];
        for (const [i, j] of o.legs ?? [[-0.8, -0.7], [0.8, -0.7], [0.8, 0.7], [-0.8, 0.7]]) {
            const hit = this.cast(at(i, j), d, from);
            if (hit && hit.part < 2.5)
                legs.push([i, j, hit]);
        }
        for (let i = -1; i <= 1; i += 0.25)
            for (let j = -1; j <= 1; j += 0.25) {
                const hit = this.cast(at(i, j), d, from);
                if (hit)
                    tmin = Math.min(tmin, hit.t);
            }
        const near = legs.filter((l) => l[2].t - tmin < (o.reach ?? 1.2 * s));
        if (near.length < 2)
            return this.skip(`cage ${c.map((x) => x.toFixed(2))}`, "nothing to stand it on");
        part = o.part ?? near[0][2].part;
        const C = vadd(vsub(c, vmul(d, from)), vmul(d, tmin - so)), pt = (i, j) => vadd(C, vadd(vmul(u, i * w / 2), vmul(v, j * h / 2)));
        b.set(GUN, 0, part);
        for (const i of [-1, 1])
            this.obox(pt(i, 0), u, v, d, bar, h / 2 + bar, bar, "");
        if (o.mid)
            this.obox(pt(0, 0), u, v, d, bar * 0.8, h / 2, bar * 0.8, "yY");
        b.set(STEEL, 0, part);
        for (let k = 0; k < n; k++)
            this.obox(vadd(pt(0, n > 1 ? -1 + (2 * k) / (n - 1) : 0), vmul(d, -bar * 0.2)), u, v, d, w / 2, bar * 0.55, bar * 1.5, "xX");
        b.set(DARK, 0, part);
        for (const [i, j, hit] of near)
            rod(b, vadd(hit.p, vmul(d, 0.03)), vadd(pt(i, j), vmul(d, -bar)), bar * 0.7, 3);
        return { C, u, v, part };
    }
    /**
     * A side skirt (track guard) of n plates along x0..x1 on the flank `side` (+1 right, -1 left): each plate hangs from
     * a flange bolted to the hull at yTop and drops to yBot clear of whatever is behind it (nacelles, the old skirts).
     */
    skirt(side, x0, x1, yTop, yBot, n, o = {}) {
        const b = this.b, s = this.s, d = [0, 0, -side], th = o.th ?? 0.05 * s, gap = o.gap ?? 0.05 * s, fl = o.flange ?? 0.14 * s, seg = (x1 - x0) / n, out = [];
        for (let k = 0; k < n; k++) {
            const a = x0 + k * seg + 0.035 * s, c = x0 + (k + 1) * seg - 0.035 * s, what = `skirt ${side > 0 ? "right" : "left"} ${k}`;
            const hA = this.cast([a, yTop, 0], d), hC = this.cast([c, yTop, 0], d), hM = this.cast([(a + c) / 2, yTop, 0], d);
            if (!hA || !hC || !hM) {
                this.skip(what, "no hull to hang it on");
                continue;
            }
            if (hA.part || hC.part || this.noGo(hA) || this.noGo(hC) || this.noGo(hM)) {
                this.skip(what, "glass, light or moving part");
                continue;
            }
            let zo = 0; // the outermost |z| behind the plate
            for (let i = 0; i <= 4; i++)
                for (let j = 0; j <= 4; j++) {
                    const hit = this.cast([a + (c - a) * i / 4, yTop + (yBot - yTop) * j / 4, 0], d);
                    if (hit && hit.part < 0.5)
                        zo = Math.max(zo, side * hit.p[2]);
                }
            const zt = Math.min(side * hA.p[2], side * hC.p[2], side * hM.p[2]) - 0.02 * s, z1 = zo + gap;
            if (z1 - zt > (o.reach ?? 0.7 * s)) {
                this.skip(what, "too far off the hull");
                continue;
            }
            const yF = yTop - fl, P = (x, y, z) => [x, y, side * z], ins = [(a + c) / 2, (yTop + yBot) / 2, side * (zt - 1)];
            b.set(GUN, 0, 0);
            b.poly([P(a, yTop, zt), P(c, yTop, zt), P(c, yF + th * 0.6, z1 + th), P(a, yF + th * 0.6, z1 + th)], ins); // flange top
            b.poly([P(a, yTop - th * 1.6, zt), P(c, yTop - th * 1.6, zt), P(c, yF - th, z1), P(a, yF - th, z1)], [(a + c) / 2, yTop + 1, side * z1]); // flange underside
            b.set(k % 2 ? UP_PLATE2 : UP_PLATE, 1, 0);
            const cut = o.cut ?? 0.1 * s; // the lower corners are cut
            b.poly([P(a, yF + th * 0.6, z1 + th), P(c, yF + th * 0.6, z1 + th), P(c, yBot + cut, z1 + th), P(c - cut, yBot, z1 + th), P(a + cut, yBot, z1 + th), P(a, yBot + cut, z1 + th)], ins);
            b.set(upShade(UP_PLATE2, exports.EDGE_DARK), 1, 0);
            for (const x of [a, c]) {
                b.poly([P(x, yTop, zt), P(x, yF + th * 0.6, z1 + th), P(x, yF - th, z1), P(x, yTop - th * 1.6, zt)], [(a + c) / 2, yF, side * z1]);
                b.poly([P(x, yF + th * 0.6, z1 + th), P(x, yBot + cut, z1 + th), P(x, yBot + cut, z1), P(x, yF - th, z1)], [(a + c) / 2, yF, side * z1]);
            }
            b.poly([P(a + cut, yBot, z1 + th), P(c - cut, yBot, z1 + th), P(c - cut, yBot, z1), P(a + cut, yBot, z1)], [(a + c) / 2, yBot + 1, side * z1]);
            const F = [P(a, yBot, z1 + th), P(c, yBot, z1 + th), P(c, yF, z1 + th), P(a, yF, z1 + th)], N = [0, 0, side], Pl = { F: side > 0 ? F : [F[1], F[0], F[3], F[2]], N, part: 0, c: qc(F) };
            if (o.name)
                this.P[`${o.name}${side > 0 ? "R" : "L"}${k}`] = Pl;
            out.push(Pl);
        }
        return out;
    }
    /** The (u0..u1, v0..v1) part of a plate as a plate of its own (to set an emblem or bricks on part of a face). */
    sub(P, u0, u1, v0, v1) { return P && { F: [qp(P.F, u0, v0), qp(P.F, u1, v0), qp(P.F, u1, v1), qp(P.F, u0, v1)], N: P.N, part: P.part, c: qp(P.F, (u0 + u1) / 2, (v0 + v1) / 2) }; }
    /** The middle of a plate cut square (side: `k` of its height): where an emblem goes. */
    square(P, k = 1) {
        if (!P)
            return null;
        const w = Math.hypot(...vsub(P.F[1], P.F[0])), h = Math.hypot(...vsub(P.F[3], P.F[0])), a = Math.min(1, (h * k) / w) / 2, e = Math.min(1, w / h, k) / 2;
        return this.sub(P, 0.5 - a, 0.5 + a, 0.5 - e, 0.5 + e);
    }
    /** Team-glow trim along an edge of a plate (0 bottom, 1 right, 2 top, 3 left): a lit line wd wide, set in from the edge. */
    trim(P, edge = 2, wd = 0.07 * this.s, a = 0.06, c = 0.94, inset = 0.5) {
        if (!P)
            return;
        const b = this.b, F = P.F, L = edge % 2 ? Math.hypot(...vsub(F[1], F[0])) : Math.hypot(...vsub(F[3], F[0])), k0 = (wd * inset) / L, k1 = k0 + wd / L, o = vmul(P.N, 0.062); // clear of the rivets
        const q = edge === 0 ? [[a, k0], [c, k0], [c, k1], [a, k1]] : edge === 2 ? [[a, 1 - k1], [c, 1 - k1], [c, 1 - k0], [a, 1 - k0]] : edge === 3 ? [[k0, a], [k1, a], [k1, c], [k0, c]] : [[1 - k1, a], [1 - k0, a], [1 - k0, c], [1 - k1, c]];
        b.set([1, 1, 1], 2, P.part);
        b.poly(q.map(([u, v]) => vadd(qp(F, u, v), o)), vsub(P.c, P.N));
    }
    /** The rank emblem: n self-lit chevrons (material 4) on a dark badge plate where the ray along d through c meets the hull. */
    chevron(c, d, size, n = 2, o = {}) {
        const P = "on" in o ? o.on : this.plate(c, d, size * 1.5, size * 1.5, { th: 0.035 * this.s, bev: size * 0.12, col: [0.17, 0.18, 0.18], mat: 0, name: undefined, ...o });
        if (!P)
            return null;
        const b = this.b, F = P.F, lift = vmul(P.N, 0.03), t = 0.11, rise = 0.22, w = 0.3, step = n > 1 ? Math.min(0.24, 0.5 / (n - 1)) : 0;
        b.set(UP_GOLD, 4, P.part);
        for (let k = 0; k < n; k++) {
            const y0 = 0.5 - ((n - 1) * step + rise + t) / 2 + k * step, Y = (y) => y;
            for (const m of [-1, 1])
                b.poly([[0.5, Y(y0 + rise)], [0.5 + m * w, Y(y0)], [0.5 + m * w, Y(y0 + t)], [0.5, Y(y0 + rise + t)]].map(([x, y]) => vadd(qp(F, x, y), lift)), vsub(P.c, P.N));
        }
        return P;
    }
    /**
     * A gun shield on the main weapon: a raked slab with cut corners standing across the barrel at (x, y, z), half height
     * hy and half width hz, with a lit trim line on its upper edge. `pitch` (rad, about the z axis through (px, py))
     * lays it across a raised barrel.
     */
    shield(x, y, z, hy, hz, part, o = {}) {
        const b = this.b, s = this.s, th = o.th ?? 0.05 * s, rake = o.rake ?? 0.12, m = b.mark(), k = 0.55;
        const ring = [[-hy, -hz * k], [-hy * k, -hz], [hy * k, -hz], [hy, -hz * k], [hy, hz * k], [hy * k, hz], [-hy * k, hz], [-hy, hz * k]];
        const fr = ring.map(([yy, zz]) => [x + th - rake * yy, y + yy, z + zz]), bk = ring.map(([yy, zz]) => [x - th - rake * yy, y + yy, z + zz]), ins = [x, y, z];
        b.set(UP_PLATE, 1, part);
        b.poly(fr, ins);
        b.set(UP_PLATE2, 1, part);
        b.poly(bk, ins);
        b.set(upShade(UP_PLATE2, exports.EDGE_DARK), 1, part);
        for (let i = 0; i < 8; i++)
            b.poly([bk[i], bk[(i + 1) % 8], fr[(i + 1) % 8], fr[i]], ins);
        b.set([1, 1, 1], 2, part);
        const ty = hy * 0.78, tw = 0.035 * s;
        b.poly([[x + th + 0.03 - rake * (ty - tw), y + ty - tw, z - hz * 0.62], [x + th + 0.03 - rake * (ty - tw), y + ty - tw, z + hz * 0.62], [x + th + 0.03 - rake * (ty + tw), y + ty + tw, z + hz * 0.62], [x + th + 0.03 - rake * (ty + tw), y + ty + tw, z - hz * 0.62]], ins);
        if (o.pitch)
            b.rotZ(m, o.pitch, o.px ?? x, o.py ?? y);
    }
    /** A pennant pole on the deck at (x, z): a thin pole and a team-lit pennant streaming aft. */
    pennant(x, z, h, o = {}) {
        const hit = this.deck(x, z, o.top);
        if (!hit || this.noGo(hit))
            return this.skip(`pennant ${x},${z}`, "no deck under it");
        const b = this.b, s = this.s, y = hit.p[1] - 0.02, part = o.part ?? hit.part, L = o.len ?? 0.95 * s, fh = o.fh ?? 0.4 * s;
        b.set(GUN, 0, part);
        rod(b, [x, y, z], [x, y + h, z], 0.028 * s, 3);
        b.set(UP_GOLD, 4, part);
        this.obox([x, y + h + 0.03 * s, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.04 * s, 0.04 * s, 0.04 * s, "y");
        b.set([1, 1, 1], 2, part);
        const A = [x - 0.03 * s, y + h - 0.02 * s, z], B = [x - 0.03 * s, y + h - 0.02 * s - fh, z], C = [x - L, y + h - 0.02 * s - fh * 0.62, z];
        b.tri(A, B, C, [x, y, z + 1]);
        b.tri(A, B, C, [x, y, z - 1]);
    }
    /** A body of revolution along +x from x0 on the axis (y, z): prof is [dx, radius] stations, cols one colour ([col, mat]) per segment; both ends capped. */
    lathe(x0, y, z, prof, n, cols, part = 0) {
        const b = this.b, R = prof.map(([dx, r]) => { const o = []; for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.PI / n;
            o.push([x0 + dx, y + Math.cos(a) * r, z + Math.sin(a) * r]);
        } return o; });
        for (let k = 0; k + 1 < R.length; k++) {
            const c = cols[Math.min(k, cols.length - 1)], ins = [x0 + (prof[k][0] + prof[k + 1][0]) / 2, y, z];
            b.set(c[0], c[1], part);
            for (let i = 0; i < n; i++)
                b.poly([R[k][i], R[k][(i + 1) % n], R[k + 1][(i + 1) % n], R[k + 1][i]], ins);
            if (!k)
                b.poly(R[0], [x0 + prof[0][0] + 1, y, z]);
        }
        b.poly(R[R.length - 1], [x0 + prof[prof.length - 1][0] - 1, y, z]);
    }
    /**
     * An underwing store on a pylon at (x, z): the pylon is fixed to the first hull surface met going up from below
     * (o.from: the height to look up from, to pass under pods already there). o.pod: a rocket pod (a drum with a dark
     * face) instead of a drop tank; o.shift: the store carried that far forward of its pylon (out from under the wing,
     * where it shows from above); o.glow: a team-lit band (the elite finish) beside the hazard band.
     */
    store(x, z, o = {}) {
        const hit = this.ray([x, o.from ?? -this.R, z], [0, 1, 0]);
        if (!hit || this.noGo(hit) || hit.part)
            return this.skip(`store ${x},${z}`, hit ? "glass, light or moving part" : "nothing over it");
        const b = this.b, s = this.s, r = o.r ?? 0.16 * s, L = o.len ?? 1.4 * s, drop = o.drop ?? 0.12 * s, py = hit.p[1], cy = py - drop - r, n = o.n ?? 6, x0 = x + (o.shift ?? 0) - L / 2;
        b.set(GUN, 0, 0);
        this.obox([x, (py + 0.04 + cy) / 2, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], L * 0.2, (py + 0.04 - cy) / 2, r * 0.36, "y");
        if (o.pod)
            this.lathe(x0, cy, z, [[0, r * 0.8], [L * 0.1, r], [L, r]], n, [[STEEL, 0], [o.col ?? UP_PLATE2, 1]]);
        else
            this.lathe(x0, cy, z, [[0, r * 0.3], [L * 0.2, r], [L * 0.7, r], [L, r * 0.2]], n, [[o.col ?? UP_PLATE2, 1], [o.col ?? UP_PLATE, 1], [o.col ?? UP_PLATE2, 1]]);
        if (o.pod) {
            b.set(GBLK, 0, 0);
            b.disc(x0 + L + 0.03, cy, z, r * 0.78, n, "x", 1, Math.PI / n);
        }
        this.lathe(x0 + L * 0.52, cy, z, [[0, r * 1.07], [L * 0.1, r * 1.07]], n, [[HAZARD, 0]]);
        if (o.glow)
            this.lathe(x0 + L * 0.3, cy, z, [[0, r * 1.07], [L * 0.1, r * 1.07]], n, [[[1, 1, 1], 2]]);
        return hit;
    }
    /**
     * A fin or strake: the convex outline pts (in order; the first edge is the root) made t thick. o.anchor [point, dir]:
     * it is only built if the hull is there (looking along dir at the point, within reach), so it never hangs in the
     * air. o.glow: a team-lit stripe [from, to] (0 root .. 1 tip) on both faces. Returns the outer face as a plate.
     */
    fin(pts, t, o = {}) {
        const b = this.b, s = this.s;
        if (o.anchor) {
            const d = vnorm(o.anchor[1]), hit = this.cast(o.anchor[0], d, o.reach ?? 0.5 * s);
            if (!hit || this.noGo(hit) || hit.part || hit.t > (o.reach ?? 0.5 * s) * 2)
                return this.skip(`fin ${pts[0].map((x) => x.toFixed(2))}`, "nothing to fix it to");
        }
        const h = vmul(t, 0.5), A = pts.map((p) => vadd(p, h)), C = pts.map((p) => vsub(p, h)), cen = qc(pts), N = vnorm(t);
        b.set(o.col ?? UP_PLATE, 1, 0);
        b.poly(A, cen);
        b.poly(C, cen);
        b.set(upShade(o.col ?? UP_PLATE, exports.EDGE_DARK), 1, 0);
        for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            b.poly([A[i], A[j], C[j], C[i]], cen);
        }
        if (o.glow) {
            const [g0, g1] = o.glow, L = pts.length, q = (k) => [vlerp(pts[0], pts[L - 1], k), vlerp(pts[1], pts[2], k)];
            const [a0, c0] = q(g0), [a1, c1] = q(g1);
            b.set([1, 1, 1], 2, 0);
            for (const k of [1, -1]) {
                const off = vadd(vmul(h, k), vmul(N, k * 0.03));
                b.poly([a0, c0, c1, a1].map((p) => vadd(p, off)), cen);
            }
        }
        const F = (o.face ?? [0, 1, 2, 3]).map((i) => vadd(pts[i], h));
        return { F, N, part: 0, c: qc(F) };
    }
    /** A sensor pod slung under the hull at (x, z): a fairing fixed to the first surface met going up, a sensor ball and a lit eye looking forward. */
    chinPod(x, z, o = {}) {
        const hit = this.ray([x, o.from ?? -this.R, z], [0, 1, 0]);
        if (!hit || this.noGo(hit) || hit.part)
            return this.skip(`chin pod ${x},${z}`, hit ? "glass, light or moving part" : "nothing over it");
        const b = this.b, s = this.s, y = hit.p[1], r = o.r ?? 0.2 * s;
        b.set(UP_PLATE2, 1, 0);
        this.obox([x, y - r * 0.45 + 0.04, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], r * 1.7, r * 0.5, r * 1.1, "Y");
        b.set(GUN, 0, 0);
        b.ball(x + r * 0.3, y - r * 1.2, z, r, 0);
        b.set([1, 1, 1], 2, 0);
        b.disc(x + r * 1.3 + 0.03, y - r * 1.2, z, r * 0.4, 5, "x", 1);
        return hit;
    }
    /** An overwing missile on a launch rail at (x, z), standing on the deck there: a rail, the missile (a lit band at o.glow) and its fins. */
    rail(x, z, o = {}) {
        const hit = this.deck(x, z, o.top);
        if (!hit || this.noGo(hit) || hit.part)
            return this.skip(`rail ${x},${z}`, hit ? "glass, light or moving part" : "no deck under it");
        const b = this.b, s = this.s, y = hit.p[1], r = o.r ?? 0.085 * s, L = o.len ?? 1.4 * s, cy = y + 0.1 * s + r, x0 = x - L * 0.45;
        b.set(GUN, 0, 0);
        this.obox([x, y + 0.05 * s, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], L * 0.3, 0.06 * s, r * 0.5, "y");
        this.lathe(x0, cy, z, [[0, r * 0.7], [L * 0.08, r], [L * 0.78, r], [L, r * 0.1]], 5, [[DARK, 0], [P2, 0], [o.tip ?? RED, 0]]);
        if (o.glow)
            this.lathe(x0 + L * 0.4, cy, z, [[0, r * 1.1], [L * 0.1, r * 1.1]], 5, [[[1, 1, 1], 2]]);
        b.set(DARK, 0, 0);
        this.obox([x0 + L * 0.1, cy, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], L * 0.07, r * 2.1, 0.012 * s, "xX");
        return { tip: [x0 + L, cy, z] };
    }
    /** Notes a weapon the kit mounts from `grade` on, with its muzzle points (see upgradeMuzzles). */
    arm(weapon, grade, part, pts) { this.W.push({ weapon, grade, part, turret: part > 0.5, pts: pts.map((p) => p.map((v) => Math.round(v * 1000) / 1000)) }); }
    /** Whether the hull (the given part) is within `reach` of the point p looking along d: what a weapon is fixed to. */
    fixed(p, d, reach, part = 0) { const h = this.cast(p, vnorm(d), reach); return !!h && h.t < reach * 2 && h.part === part && !this.noGo(h); }
    /**
     * A chunky gun pointing +x with its muzzle at (tx, y, z): a receiver with an ammunition box, a jacketed barrel and a
     * muzzle brake, r the barrel radius. o.pitch (rad) tips it about its mount (negative: aimed low). Returns the muzzle.
     */
    gun(tx, y, z, len, r, part, o = {}) {
        const b = this.b, x0 = tx - len, m = b.mark(), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
        b.set(GUN, 0, part);
        this.obox([x0 + len * 0.2, y, z], X, Y, Z, len * 0.2, r * 2.3, r * 2.0);
        b.set(OLIVE, 0, part);
        this.obox([x0 + len * 0.2, y - r * 0.6, z + (o.side ?? 1) * r * 3.1], X, Y, Z, len * 0.13, r * 1.9, r * 1.2, o.side < 0 ? "Z" : "z");
        b.set(STEEL, 0, part);
        b.cyl(x0 + len * 0.4, y, z, r * 1.5, r * 1.4, len * 0.26, 6, "x", false, Math.PI / 6);
        b.set(GUN, 0, part);
        b.cyl(x0 + len * 0.66, y, z, r, r * 0.92, len * 0.24, 6, "x", false, Math.PI / 6);
        b.set(DARK, 0, part);
        b.cyl(tx - len * 0.1, y, z, r * 1.55, r * 1.55, len * 0.1, 6, "x", true, Math.PI / 6);
        b.set(GBLK, 0, part);
        b.disc(tx + 0.03, y, z, r * 0.8, 6, "x", 1);
        const px = x0 + len * 0.2, a = o.pitch ?? 0;
        if (a)
            b.rotZ(m, a, px, y);
        return [px + Math.cos(a) * (tx - px), y + Math.sin(a) * (tx - px), z];
    }
    /**
     * A box launcher on a pedestal standing on the deck at (x, z), raised a (rad): n tubes across by 2 rows with missile
     * noses in their mouths. o.at: an anti-armour rocket pod (two fat tubes, a steel drum box with a hazard band) instead
     * of the four-tube anti-air rack. Rides on the part it stands on. Returns the muzzle (the middle of its face).
     */
    launcher(x, z, o = {}) {
        const hit = this.deck(x, z, o.top);
        if (!hit || this.noGo(hit) || hit.part > 1.5)
            return this.skip(`launcher ${x},${z}`, hit ? "glass, light or moving part" : "no deck under it");
        const b = this.b, s = this.s, part = hit.part, at = !!o.at, y0 = hit.p[1] - 0.02, ph = o.ph ?? (at ? 0.14 : 0.3) * s, py = y0 + ph + 0.06 * s;
        const hx = (at ? 0.5 : 0.46) * s, hy = (at ? 0.15 : 0.23) * s, hz = (at ? 0.3 : 0.27) * s, a = o.pitch ?? (at ? 0.1 : 0.38), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], cx = x + 0.1 * s;
        b.set(GUN, 0, part);
        b.cyl(x, y0, z, 0.13 * s, 0.1 * s, ph, 5, "y", false);
        this.obox([x, py - 0.02 * s, z], X, Y, Z, 0.16 * s, 0.07 * s, hz * 0.8, "");
        const m = b.mark();
        b.set(at ? STEEL : UP_PLATE, at ? 0 : 1, part);
        this.obox([cx, py + hy * 0.6, z], X, Y, Z, hx, hy, hz, "");
        b.set(at ? HAZARD : UP_DARKPL2, at ? 0 : 1, part);
        this.obox([cx - hx * 0.35, py + hy * 0.6, z], X, Y, Z, hx * 0.14, hy * 1.06, hz * 1.06, "xX"); // a band round the box
        b.set(GBLK, 0, part);
        b.quad([cx + hx + 0.03, py - hy * 0.3, z - hz * 0.9], [cx + hx + 0.03, py - hy * 0.3, z + hz * 0.9], [cx + hx + 0.03, py + hy * 1.5, z + hz * 0.9], [cx + hx + 0.03, py + hy * 1.5, z - hz * 0.9], [cx, py, z]);
        b.set(at ? HAZARD : [0.92, 0.92, 0.88], 0, part);
        for (const dz of [-0.5, 0.5])
            for (const dy of at ? [0.6] : [0.15, 1.05]) {
                const r = (at ? 0.62 : 0.36) * hy * (at ? 1 : 1);
                b.cyl(cx + hx + 0.03, py + hy * dy, z + dz * hz, r, 0.001, r * 1.5, at ? 6 : 4, "x", false, Math.PI / 4);
            }
        b.rotZ(m, a, x, py);
        const fx = cx + hx - x, fy = hy * 0.6;
        return { tip: [x + Math.cos(a) * fx - Math.sin(a) * fy, py + Math.sin(a) * fx + Math.cos(a) * fy, z], part };
    }
    /** A gun on a pintle standing on the deck at (x, z), behind a small shield: a point-defence mount. Returns the muzzle. */
    pintle(x, z, h, len, r, o = {}) {
        const hit = this.deck(x, z, o.top);
        if (!hit || this.noGo(hit) || hit.part > 1.5)
            return this.skip(`pintle ${x},${z}`, hit ? "glass, light or moving part" : "no deck under it");
        const b = this.b, s = this.s, part = hit.part, y0 = hit.p[1] - 0.02, y = y0 + h;
        b.set(GUN, 0, part);
        b.cyl(x, y0, z, 0.12 * s, 0.07 * s, h - r * 2, 5, "y", false);
        const tip = this.gun(x + len * 0.8, y, z, len, r, part, o);
        b.set(UP_PLATE, 1, part);
        this.obox([x + len * 0.24, y + r * 0.6, z], [0.97, 0.26, 0], [-0.26, 0.97, 0], [0, 0, 1], 0.025 * s, r * 4.2, r * 5.5, "");
        return { tip, part };
    }
    /** A hazard band across a plate between u0 and u1 (0..1 across its face). */
    hazard(P, u0, u1) {
        if (!P)
            return;
        const b = this.b, o = vmul(P.N, 0.03), ins = vsub(P.c, P.N);
        b.set(HAZARD, 0, P.part);
        b.poly([[u0, 0.04], [u1, 0.04], [u1, 0.96], [u0, 0.96]].map(([u, v]) => vadd(qp(P.F, u, v), o)), ins);
    }
    mir(fn) { fn(1); fn(-1); }
}
/**
 * Moves the add-on's faces clear of the base faces they would z-fight with: the add-on is a separate mesh, so the
 * file's deFight pass (which only sees one mesh) cannot do it. Same rule: same facing, overlapping, less than DF_OFF
 * apart and differently coloured: the add-on face goes out to DF_OFF in front of the base face.
 */
function upClear(mesh, T) {
    const d = mesh.verts, VF = exports.VERTEX_FLOATS, n = Math.floor(d.length / (3 * VF));
    let moved = 0;
    const ov = (A, B) => {
        for (const S of [A, B])
            for (let i = 0; i < 3; i++) {
                const p = S[i], q = S[(i + 1) % 3], ex = q[1] - p[1], ey = p[0] - q[0], tol = Math.hypot(ex, ey) * 0.003;
                let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
                for (const w of A) { const s = w[0] * ex + w[1] * ey; a0 = Math.min(a0, s); a1 = Math.max(a1, s); }
                for (const w of B) { const s = w[0] * ex + w[1] * ey; b0 = Math.min(b0, s); b1 = Math.max(b1, s); }
                if (a1 <= b0 + tol || b1 <= a0 + tol)
                    return false;
            }
        return true;
    };
    for (let pass = 0; pass < 3; pass++) {
        let any = 0;
        for (let t = 0; t < n; t++) {
            const o = t * 3 * VF, A = [0, 1, 2].map((k) => [d[o + k * VF], d[o + k * VF + 1], d[o + k * VF + 2]]);
            let N = vcross(vsub(A[1], A[0]), vsub(A[2], A[0]));
            const l = Math.hypot(N[0], N[1], N[2]);
            if (l < 1e-9)
                continue;
            N = vmul(N, 1 / l);
            const ab = [Math.abs(N[0]), Math.abs(N[1]), Math.abs(N[2])], ax = ab[0] > ab[1] && ab[0] > ab[2] ? 0 : ab[1] > ab[2] ? 1 : 2;
            const pr = (p) => (ax === 0 ? [p[1], p[2]] : ax === 1 ? [p[0], p[2]] : [p[0], p[1]]);
            const m = vmul(vadd(vadd(A[0], A[1]), A[2]), 1 / 3), r = Math.max(...A.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2])));
            let push = 0;
            for (const B of T) {
                if (N[0] * B.n[0] + N[1] * B.n[1] + N[2] * B.n[2] < 0.9985)
                    continue;
                // the distance between the two planes, and deFight's own measure of it (the difference of the plane
                // constants, when both fall in one of its facing buckets): clear by both, so a merged preview is left alone
                let gap = vdot(B.n, vsub(m, B.m));
                if (Math.round(N[0] * 40) === Math.round(B.n[0] * 40) && Math.round(N[1] * 40) === Math.round(B.n[1] * 40) && Math.round(N[2] * 40) === Math.round(B.n[2] * 40)) {
                    const g2 = vdot(N, A[0]) - vdot(B.n, B.a);
                    if (Math.abs(g2) < Math.abs(gap))
                        gap = g2;
                }
                if (Math.abs(gap) >= DF_OFF - 1e-4 || Math.hypot(m[0] - B.m[0], m[1] - B.m[1], m[2] - B.m[2]) > r + B.r)
                    continue;
                if (Math.abs(d[o + 6] - B.col[0]) + Math.abs(d[o + 7] - B.col[1]) + Math.abs(d[o + 8] - B.col[2]) < 0.015 && d[o + 10] === B.mat)
                    continue;
                if (!ov(A.map(pr), [B.a, vadd(B.a, B.e1), vadd(B.a, B.e2)].map(pr)))
                    continue;
                push = Math.max(push, DF_OFF + 0.002 - gap);
            }
            if (push > 0) {
                for (let v = 0; v < 3; v++)
                    for (let c = 0; c < 3; c++)
                        d[o + v * VF + c] += N[c] * push;
                moved++;
                any++;
            }
        }
        if (!any)
            break;
    }
    return moved;
}
/**
 * Shared by the hover vehicles with skirt plates: the flank plates, laid on the old skirt plates at grade 2 and riding on
 * the new, deeper skirts from grade 3; reactive bricks on the front skirts (4); the lit trim and the rank chevron on the
 * middle skirt (5). K: lite (a small vehicle: fewer rivets and bricks, for its triangle budget), sx0, sx1, sT, sB the skirts; px the two flank plates' x at grade 2, py, pw, ph their height and size.
 */
function upFlanks(U, g, K) {
    const SK = (m, k) => U.P[`skirt${m > 0 ? "R" : "L"}${k}`];
    if (g >= 3)
        U.mir((m) => U.skirt(m, K.sx0, K.sx1, K.sT, K.sB, 3, { name: "skirt" }));
    U.mir((m) => {
        for (const k of [0, 2]) {
            const p = g >= 3 ? U.blocks(SK(m, k), 1, 1, 0.06, 0.94, 0.5, 0.94, 0.05 * U.s, UP_PLATE)[0] : U.plate([K.px[k / 2], K.py, m * 4], [0, 0, -m], K.pw, K.ph);
            U.rivets(p, K.lite ? [[0.06, 0.5], [0.94, 0.5]] : [[0.06, 0.2], [0.94, 0.2], [0.06, 0.8], [0.94, 0.8]]);
            U.P[`side${m}${k}`] = p;
        }
        if (g >= 4)
            U.blocks(SK(m, 2), 2, 1, 0.06, 0.94, 0.06, 0.46);
        if (g >= 5) {
            for (const k of [0, 2])
                U.trim(U.P[`side${m}${k}`], 2, 0.05 * U.s);
            U.chevron(null, null, 0, 2, { on: U.square(SK(m, 1), 1.25) });
        }
    });
}
/**
 * Shared by the hover tanks: the glacis plate (grade 2) and the row of reactive bricks ahead of it (4), a strip on the
 * upper flank aft of the team stripe (2) and a brick forward of it (4), then upFlanks. K: gx, gw, gz the glacis plate's
 * centre x, length and width, gy a height above the glacis and under the gun; ex, ew the brick row; fn the upper
 * flank's inward normal (y, z), fc its centre (y, z), fa / ff the x of the strip and of the brick (fa left out: no strip);
 * and upFlanks' values.
 */
function upTankHull(U, g, K) {
    const gl = U.plate([K.gx, K.gy, 0], [0, -1, 0], K.gw, K.gz, { name: "glacis", from: 0, cover: 0.08 * U.s });
    U.rivets(gl, K.lite ? [[0.1, 0.06], [0.9, 0.06], [0.1, 0.94], [0.9, 0.94]] : [[0.1, 0.06], [0.9, 0.06], [0.1, 0.94], [0.9, 0.94], [0.5, 0.06], [0.5, 0.94]]);
    if (K.fa !== undefined)
        U.mir((m) => {
            const f = U.plate([K.fa, K.fc[0], m * K.fc[1]], [0, -K.fn[0], -K.fn[1] * m], K.fw ?? 0.95, K.fh ?? 0.26, { name: "flank" + m, col: UP_PLATE2 });
            U.rivets(f, [[0.08, 0.5], [0.92, 0.5]]);
        });
    upFlanks(U, g, K);
    if (g >= 4) {
        U.era([K.ex, K.gy, 0], [0, -1, 0], K.ew, K.gz, 1, K.en ?? 5, { from: 0, cover: 0.08 * U.s, tol: 0.1 * U.s });
        if (!K.lite)
            U.mir((m) => U.era([K.ff, K.fc[0], m * K.fc[1]], [0, -K.fn[0], -K.fn[1] * m], 0.4, K.fh ?? 0.26, 1, 1));
    }
    if (g >= 5) {
        U.trim(gl, 3);
        U.trim(gl, 1);
        U.mir((m) => U.trim(U.P["flank" + m], 2, 0.05 * U.s));
    }
}
/** Lancer (light hover tank). */
function upLancer(U, g) {
    upTankHull(U, g, { gx: 2.64, gy: 1.3, gw: 0.56, gz: 1.9, ex: 3.1, ew: 0.3, sx0: -2.95, sx1: 2.4, sT: 0.86, sB: 0.16, px: [-1.8, 1.4], py: 0.58, pw: 1.3, ph: 0.36, fn: [0.66, 0.75], fc: [0.975, 1.61], fa: -2.3, ff: 2.05, fh: 0.24 });
    U.mir((m) => U.spaced([0.1, 1.6, m * 3], [0, 0, -m], 0.95, 0.38, { name: "cheek" + m }));
    U.patch([1.25, 1.4, -1.0], [0, -1, 0], 0.45, 0.35, 0.2, { from: 0 });
    U.patch([-3.5, 0.75, 0.2], [1, 0, 0], 0.6, 0.3, -0.1);
    if (g < 3)
        return;
    U.mast(-2.6, 0.95, 1.5);
    U.crate(-2.2, -0.4, 0.4, 0.2, 0.3, 0.1);
    const aa = U.launcher(-2.15, 0.48);
    if (aa)
        U.arm("AA missile rack", 3, aa.part, [aa.tip]);
    if (g < 4)
        return;
    U.mir((m) => {
        U.blocks(U.P["cheek" + m], 2, 1, m > 0 ? 0.04 : 0.48, m > 0 ? 0.52 : 0.96, 0.1, 0.9);
        U.smoke([-0.5, 1.72, m * 3], [0, 0, -m], 3);
    });
    U.cage([-5, 0.85, 0], [1, 0, 0], 2.6, 0.75, 4);
    if (g < 5)
        return;
    U.mir((m) => U.trim(U.P["cheek" + m], 2, 0.05));
    U.shield(1.86, 1.6, 0, 0.3, 0.48, 2);
    U.pennant(-1.0, 0, 1.3);
}
/** Hammer (mortar carrier) and Flak: the medium hover hull. */
function upMediumHull(U, g, lite) {
    upTankHull(U, g, { lite, gx: 3.08, gy: 1.6, gw: 0.56, gz: 2.2, ex: 3.56, ew: 0.3, sx0: -3.3, sx1: 2.85, sT: 0.92, sB: 0.16, px: [-2.0, 1.6], py: 0.62, pw: 1.45, ph: 0.38, fn: [0.707, 0.707], fc: [1.115, 1.815], fa: -2.65, ff: 2.5, fh: 0.3 });
}
function upHammer(U, g) {
    upMediumHull(U, g, true);
    U.mir((m) => {
        const t = U.plate([0.25, 2.3, m * 3], [0, 0, -m], 0.9, 0.5, { name: "ring" + m, cover: 0.08, tol: 0.18 });
        U.rivets(t, [[0.08, 0.12], [0.92, 0.12], [0.08, 0.88], [0.92, 0.88]]);
    });
    U.patch([1.7, 1.7, 0.25], [0, -1, 0], 0.5, 0.4, -0.25, { from: 0 });
    if (g < 3)
        return;
    U.mast(-3.1, 1.15, 1.7);
    U.crate(-2.5, -0.5, 0.45, 0.22, 0.34, -0.1);
    const pd = U.pintle(-2.9, 0.62, 0.75, 1.25, 0.065);
    if (pd)
        U.arm("point-defence autocannon", 3, pd.part, [pd.tip]);
    if (g < 4)
        return;
    U.era([3, 1.76, 0], [-1, 0, 0], 0.8, 0.24, 2, 1);
    U.mir((m) => {
        U.era([0.85, 1.83, m * 0.85], [-0.7, 0, -0.7 * m], 0.8, 0.18, 2, 1, { tol: 0.12 });
        U.blocks(U.P["ring" + m], 2, 1, m > 0 ? 0.04 : 0.4, m > 0 ? 0.6 : 0.96, 0.1, 0.9);
        U.smoke([-0.3, 2.3, m * 3], [0, 0, -m], 2, { sides: 4 });
        U.cage([-5, 0.95, m * 1.15], [1, 0, 0], 1.0, 0.8, 3);
    });
    if (g < 5)
        return;
    U.mir((m) => U.trim(U.P["ring" + m], 2, 0.05));
    U.shield(1.0, 2.25, 0, 0.6, 0.72, 1, { pitch: 0.95, px: 0.2, py: 2.25 });
    const aa = U.launcher(-1.95, 0.5);
    if (aa)
        U.arm("AA missile rack", 5, aa.part, [aa.tip]);
    U.pennant(-3.1, -0.9, 1.5);
}
function upFlak(U, g) {
    upMediumHull(U, g);
    U.mir((m) => U.plate([0.5, 2.36, m * 3], [0, 0, -m], 0.8, 0.32, { name: "cab" + m, cover: 0.08 }));
    U.plate([-3, 2.2, 0], [1, 0, 0], 1.2, 0.56, { name: "cabrear", cover: 0.08 });
    U.patch([1.7, 1.7, 0.25], [0, -1, 0], 0.5, 0.4, -0.25, { from: 0 });
    U.patch([-2.6, 1.3, -3], [0, 0, 1], 0.6, 0.3, 0.1);
    if (g < 2)
        return;
    // designer 1 Dec: grade II adds ground-to-air missiles: a SAM box each side of the rear deck, raised steep
    const sam = [];
    U.mir((m) => { const r = U.launcher(-2.3, m * 1.05, { pitch: 0.7 }); if (r) sam.push(r); });
    if (sam.length)
        U.arm("SAM launcher", 2, sam[0].part, sam.map((r) => r.tip));
    if (g < 3)
        return;
    U.mast(-3.1, 1.15, 1.7);
    U.crate(-2.5, -0.5, 0.45, 0.22, 0.34, -0.1);
    U.jerry(-1.9, 0.5, 2, Math.PI / 2);
    U.reel(1.7, -1.1, 0.3, 0.2, "z");
    const at = U.launcher(-0.15, 0.52, { at: true });
    if (at)
        U.arm("anti-armour rocket pod", 3, at.part, [vadd(at.tip, [0, 0, -0.165]), vadd(at.tip, [0, 0, 0.165])]);
    if (g < 4)
        return;
    U.era([1.1, 2.35, 0], [-0.83, -0.55, 0], 0.66, 0.4, 2, 1);
    U.mir((m) => U.smoke([-0.85, 2.4, m * 3], [0, 0, -m], 3));
    U.cage([-5, 0.95, 0], [1, 0, 0], 3.0, 0.8, 4);
    if (g < 5)
        return;
    U.mir((m) => {
        U.trim(U.P["cab" + m], 2, 0.05);
        U.shield(1.45, 2.1, m * 0.625, 0.28, 0.32, 1, { pitch: 0.6, px: 0.6, py: 2.1 });
    });
    U.trim(U.P.cabrear, 2, 0.06);
    U.pennant(-3.1, -0.9, 1.5);
}
/** Salvo (rocket tank). */
function upSalvo(U, g) {
    upTankHull(U, g, { gx: 2.82, gy: 1.6, gw: 0.56, gz: 2.1, ex: 3.3, ew: 0.3, sx0: -3.1, sx1: 2.65, sT: 0.88, sB: 0.16, px: [-1.87, 1.47], py: 0.6, pw: 1.35, ph: 0.38, fn: [0.66, 0.75], fc: [1.07, 1.75], lite: true, en: 4 });
    U.mir((m) => {
        U.plate([0.2, 2.75, m * 3], [0, 0, -m], 2.3, 0.56, { name: "pod" + m, cover: 0.08 });
    });
    U.patch([1.7, 1.7, 0.25], [0, -1, 0], 0.5, 0.4, -0.25, { from: 0 });
    if (g < 3)
        return;
    U.mast(-3.0, 1.2, 1.7);
    U.crate(-2.3, 0.35, 0.36, 0.2, 0.3, 0.1);
    if (g < 4)
        return;
    const aa = U.launcher(-2.35, -0.5);
    if (aa)
        U.arm("AA missile rack", 4, aa.part, [aa.tip]);
    U.mir((m) => {
        U.era([1.2, 2.12, m * 0.4], [-0.85, -0.52, 0], 0.4, 0.4, 1, 1, { tol: 0.3, cover: 0.1 });
        U.blocks(U.P["pod" + m], 2, 1, m > 0 ? 0.03 : 0.5, m > 0 ? 0.5 : 0.97, 0.12, 0.88);
        U.smoke([-0.75, 1.95, m * 3], [0, 0, -m], 2, { sides: 4 });
    });
    U.cage([-5, 0.9, 0], [1, 0, 0], 2.9, 0.78, 3);
    if (g < 5)
        return;
    U.mir((m) => U.trim(U.P["pod" + m], 2, 0.05));
    U.shield(1.5, 2.26, 0, 0.17, 0.42, 2);
    U.pennant(-0.95, 0.45, 1.5);
}
/** Bastion (heavy hover tank): the flank plates go on the bolted side armour, the skirts hang under them. */
function upBastion(U, g) {
    const SK = (m, k) => U.P[`skirt${m > 0 ? "R" : "L"}${k}`];
    const gl = U.plate([3.86, 2.0, 0], [0, -1, 0], 0.62, 2.9, { name: "glacis", from: 0, cover: 0.1 });
    U.rivets(gl, [[0.1, 0.05], [0.9, 0.05], [0.1, 0.95], [0.9, 0.95], [0.5, 0.05], [0.5, 0.95], [0.1, 0.5], [0.9, 0.5]]);
    U.mir((m) => {
        [[-2.62, 1.1], [-0.38, 1.6], [2.12, 1.6]].forEach(([x, w], k) => {
            const p = U.plate([x, 0.85, m * 4], [0, 0, -m], w, 0.44, { name: `side${m}${k}`, cover: 0.06, col: k % 2 ? UP_PLATE2 : UP_PLATE });
            U.rivets(p, [[0.04, 0.15], [0.96, 0.15], [0.04, 0.85], [0.96, 0.85]]);
        });
        U.spaced([-0.1, 2.34, m * 3], [0, 0, -m], 1.2, 0.56, { name: "cheek" + m });
    });
    U.patch([2.6, 2.0, -1.2], [0, -1, 0], 0.6, 0.45, 0.2, { from: 0 });
    U.patch([-3.3, 1.28, 4], [0, 0, -1], 0.5, 0.2, 0.08, { cover: 0.1 });
    if (g < 3)
        return;
    U.mir((m) => U.skirt(m, -3.7, 3.3, 0.56, 0.1, 4, { name: "skirt" }));
    U.arm("coaxial machine gun", 3, 1, [U.gun(3.4, 2.5, 0.95, 2.3, 0.08, 1)]);
    U.mast(-4.0, 0, 2.0);
    U.crate(-3.1, 0.75, 0.5, 0.25, 0.4, 0.1);
    U.jerry(-3.5, -0.2, 2, Math.PI / 2);
    U.reel(-2.9, -1.0, 0.34, 0.22, "x");
    if (g < 4)
        return;
    U.era([4.36, 2.0, 0], [0, -1, 0], 0.34, 3.0, 1, 6, { from: 0, cover: 0.1, tol: 0.12 });
    U.mir((m) => {
        U.blocks(U.P[`side${m}2`], 4, 1, 0.03, 0.97, 0.1, 0.9);
        U.blocks(U.spaced([1.22, 2.3, m * 3], [0, 0, -m], 0.86, 0.5, { name: "brow" + m, col: UP_PLATE2 }), 2, 2, 0.04, 0.96, 0.06, 0.94);
        U.blocks(SK(m, 3), 2, 1, 0.06, 0.94, 0.1, 0.9, 0.08 * U.s);
        U.smoke([-0.9, 2.5, m * 3], [0, 0, -m], 3);
    });
    U.cage([-6, 1.1, 0], [1, 0, 0], 3.4, 0.95, 5);
    if (g < 5)
        return;
    U.trim(gl, 3);
    U.trim(gl, 1);
    U.mir((m) => {
        for (let k = 0; k < 3; k++)
            U.trim(U.P[`side${m}${k}`], 2, 0.06);
        U.trim(U.P["cheek" + m], 2, 0.06);
        U.chevron(null, null, 0, 3, { on: U.square(U.P[`side${m}1`], 1.3) });
    });
    U.shield(2.0, 2.3, 0, 0.36, 0.8, 2);
    const aa = U.launcher(-1.75, 0);
    if (aa)
        U.arm("AA missile rack", 5, aa.part, [aa.tip]);
    U.pennant(-1.5, -0.72, 1.6);
}
/** Dart (scout): no turret; the kit goes on the hull, the nacelles and the tail fins. */
function upDart(U, g) {
    const SK = (m, k) => U.P[`skirt${m > 0 ? "R" : "L"}${k}`];
    const dk = U.plate([-1.62, 1.3, 0], [0, -1, 0], 1.1, 0.8, { name: "deck", from: 0, cover: 0.08 });
    U.rivets(dk, [[0.08, 0.1], [0.92, 0.1], [0.08, 0.9], [0.92, 0.9]]);
    U.mir((m) => {
        U.plate([-1.0, 0.92, m * 1.615], [0, -0.845, -0.535 * m], 2.0, 0.16, { name: "pod" + m, cover: 0.06 });
        const n = U.plate([1.35, 0.62, m * 3], [0, 0, -m], 0.8, 0.26, { name: "nose" + m, col: UP_PLATE2, cover: 0.1 });
        U.rivets(n, [[0.1, 0.5], [0.9, 0.5]]);
    });
    if (g < 3)
        return;
    U.mir((m) => U.skirt(m, -2.3, 0.1, 0.5, 0.2, 2, { name: "skirt" }));
    U.mast(-2.15, -0.3, 0.9);
    U.crate(-1.5, 0.12, 0.26, 0.11, 0.2, 0.15);
    if (g < 4)
        return;
    U.mir((m) => {
        U.blocks(U.P["nose" + m], 2, 1, 0.04, 0.96, 0.08, 0.92, 0.08);
        U.blocks(U.P["pod" + m], 2, 1, m > 0 ? 0.6 : 0.02, m > 0 ? 0.98 : 0.4, 0.08, 0.92, 0.07);
        U.blocks(SK(m, 1), 2, 1, 0.06, 0.94, 0.12, 0.8, 0.07);
        U.smoke([-1.25, 1.4, m * 0.36], [0, -1, 0], 2, { from: 0, fwd: [0.4, 0, m], sides: 4, size: 0.9 });
    });
    const at = U.launcher(0.3, -0.7, { at: true, top: 1.6 });
    if (at)
        U.arm("anti-armour rocket pod", 4, at.part, [vadd(at.tip, [0, 0, -0.128]), vadd(at.tip, [0, 0, 0.128])]);
    U.cage([-5, 0.62, 0], [1, 0, 0], 1.5, 0.42, 3);
    if (g < 5)
        return;
    U.trim(dk, 3, 0.05);
    U.trim(dk, 1, 0.05);
    U.mir((m) => {
        U.trim(U.P["pod" + m], 2, 0.04, 0.03, 0.97, 0.8);
        U.trim(SK(m, 0), 0, 0.05);
        U.chevron([-2.22, 1.24, m * 3], [0, 0, -m], 0.3, 2);
        U.shield(2.22, 0.95, m * 0.36, 0.17, 0.2, 0);
    });
    U.pennant(-2.3, 0.3, 0.9);
}
/** Carrier (hover APC). */
function upCarrier(U, g) {
    upFlanks(U, g, { sx0: -3.6, sx1: 3.3, sT: 1.2, sB: 0.2, px: [-2.6, 2.3], py: 0.63, pw: 1.4, ph: 0.5 });
    U.mir((m) => {
        const bow = U.plate([5, 1.12, m * 0.66], [-1, 0, 0], 0.86, 0.6, { name: "bow" + m, tol: 0.25 });
        U.rivets(bow, [[0.1, 0.12], [0.9, 0.12], [0.1, 0.88], [0.9, 0.88]]);
        [-1.85, 1.25].forEach((x, k) => U.plate([x, 2.02, m * 1.43], [0, -0.5, -0.866 * m], k ? 2.2 : 1.9, 0.36, { name: `top${m}${k}`, cover: 0.09, col: UP_PLATE2 }));
    });
    U.patch([2.0, 2.6, -0.6], [0, -1, 0], 0.5, 0.4, 0.2, { from: 0 });
    const ac = U.pintle(-1.45, -0.42, 0.95, 1.5, 0.08);
    if (ac)
        U.arm("roof autocannon", 2, ac.part, [ac.tip]);
    if (g < 3)
        return;
    U.mast(-3.7, 1.05, 1.7);
    U.crate(-1.2, 0.72, 0.42, 0.2, 0.3, 0.08);
    U.jerry(-0.4, 0.95, 1, 0);
    if (g < 4)
        return;
    U.mir((m) => {
        U.blocks(U.P["bow" + m], 2, 1, 0.04, 0.96, 0.06, 0.94);
        U.blocks(U.P[`top${m}1`], 4, 1, 0.5, 0.98, 0.1, 0.9, 0.09);
        U.smoke([0.8, 2.62, m * 3], [0, 0, -m], 2, { size: 0.8, sides: 4 });
    });
    U.cage([-6, 1.3, 0], [1, 0, 0], 2.5, 1.3, 5);
    const aa = U.launcher(-3.0, 0.05);
    if (aa)
        U.arm("AA missile rack", 4, aa.part, [aa.tip]);
    if (g < 5)
        return;
    U.mir((m) => {
        U.trim(U.P["bow" + m], 2, 0.05);
        for (const k of [0, 1])
            U.trim(U.P[`top${m}${k}`], 2, 0.05);
    });
    U.shield(1.32, 2.6, 0, 0.22, 0.36, 1);
    U.pennant(-3.7, -1.05, 1.5);
}
/**
 * Wasp (attack aircraft): dark cheek, spine and wing armour; overwing missiles, fairings on the rocket pods and
 * endplate fins on the tailplane (the silhouette from the ground); slat panels along the tail boom; lit bands and fins.
 */
function upWasp(U, g) {
    const D = UP_DARKPL, D2 = UP_DARKPL2, th = 0.09;
    const sp = U.plate([0.6, 1.6, 0], [0, -1, 0], 1.0, 0.36, { name: "spine", from: 0, cover: 0.06, col: D, th });
    U.mir((m) => {
        const c = U.plate([2.2, 0.39, m * 3], [0, 0, -m], 1.0, 0.27, { name: "cheek" + m, tol: 0.08, cover: 0.08, col: D, th });
        U.plate([-0.25, 1.2, m * 2.48], [0, -1, 0], 1.2, 0.36, { name: "wing" + m, cover: 0.08, tol: 0.1, col: D, th });
    });
    if (g < 3)
        return;
    const aam = [];
    U.mir((m) => {
        U.spaced([1.1, 0.45, m * 6], [0, 0, -m], 0.8, 0.42, { name: "pod" + m, so: 0.03, th: 0.05, legs: [[-0.6, 0], [0.6, 0]], col: D });
        const r = U.rail(-0.2, m * 2.48, { top: 1.2, glow: g >= 5 });
        if (r)
            aam.push(r.tip);
        U.P["fin" + m] = U.fin([[-6.42, 0.74, m * 1.2], [-5.5, 0.74, m * 1.2], [-5.85, 1.3, m * 1.2], [-6.5, 1.36, m * 1.2]], [0, 0, m * 0.07], { anchor: [[-5.95, 0.72, m * 1.5], [0, 0, -m]], glow: g >= 5 ? [0.62, 0.8] : null, col: D });
    });
    U.arm("air-to-air missiles", 3, 0, aam);
    U.mast(-4.4, 0, 0.8);
    if (g < 4)
        return;
    U.mir((m) => {
        U.blocks(U.P["cheek" + m], 2, 1, 0.03, 0.97, 0.08, 0.92, 0.07);
        U.smoke([-3.5, 0.72, m * 3], [0, 0, -m], 2, { fwd: [-1, 0, 0], sides: 4, size: 0.9 });
        U.cage([-4.7, 0.72, m * 3], [0, 0, -m], 1.4, 0.4, 2, { so: 0.14, legs: [[-0.8, 0], [0.8, 0]] });
    });
    if (g < 5)
        return;
    U.trim(sp, 3, 0.07);
    U.trim(sp, 1, 0.07);
    U.mir((m) => {
        U.trim(U.P["wing" + m], m > 0 ? 2 : 0, 0.06);
        U.chevron(null, null, 0, 2, { on: U.sub(U.P["fin" + m], 0.22, 0.78, 0.08, 0.58) });
    });
    U.shield(3.62, 0.0, 0, 0.2, 0.28, 1);
    U.pennant(-6.05, 0, 0.55, { len: 0.7, fh: 0.3 });
}
/**
 * Mule (dropship): dark roof, flank, brow and nose armour; stand-off belly slabs, rocket pods on wing pylons, fairings
 * on the lift engines; bricks, missiles on roof rails, flare launchers and a slat cage over the ramp; lit tail fins and bands.
 */
function upMule(U, g) {
    const D = UP_DARKPL, D2 = UP_DARKPL2, th = 0.1;
    const roof = U.plate([1.75, 2.3, 0], [0, -1, 0], 1.1, 1.4, { name: "roof", from: 0, cover: 0.08, tol: 0.1, col: D, th });
    U.rivets(roof, [[0.06, 0.08], [0.94, 0.08], [0.06, 0.92], [0.94, 0.92], [0.5, 0.08], [0.5, 0.92]]);
    U.mir((m) => {
        const a = U.plate([-2.6, 0.55, m * 3], [0, 0, -m], 1.0, 0.5, { name: "aft" + m, cover: 0.1, tol: 0.1, col: D, th });
        const f = U.plate([1.8, 0.5, m * 3], [0, 0, -m], 1.1, 0.56, { name: "fore" + m, cover: 0.08, tol: 0.1, col: D, th });
        for (const p of [a, f])
            U.rivets(p, [[0.07, 0.12], [0.93, 0.12], [0.07, 0.88], [0.93, 0.88]]);
        U.plate([1.6, 1.65, m * 1.05], [0, -0.707, -0.707 * m], 1.2, 0.26, { name: "brow" + m, col: D2, cover: 0.08, tol: 0.16, from: 0.5, th });
        U.plate([3.25, 0.7, m * 3], [0, 0, -m], 0.8, 0.3, { name: "nose" + m, cover: 0.12, tol: 0.12, col: D2, th });
    });
    U.mir((m) => {
        U.plate([-3.0, 2.4, m * 0.5], [0, -1, 0], 0.7, 0.46, { name: "roofaft" + m, from: 0, cover: 0.1, tol: 0.1, col: D, th });
        U.plate([0.72, 2.3, m * 0.47], [0, -1, 0], 0.8, 0.6, { name: "roofmid" + m, from: 0, cover: 0.08, tol: 0.1, col: D2, th });
    });
    if (g < 3)
        return;
    U.mir((m) => {
        U.spaced([3, 1.72, m * 3.4], [-1, 0, 0], 0.62, 0.5, { name: "pod" + m, so: 0.04, legs: [[0, -0.7], [0, 0.7]], reach: 0.3, col: D });
        U.spaced([-0.4, 0.3, m * 6], [0, 0, -m], 2.3, 0.36, { name: "belly" + m, so: 0.06, th: 0.09, col: D2 });
        U.store(-0.45, m * 2.92, { pod: true, r: 0.13, len: 1.2, shift: 0.5, n: 5, from: 0.6, glow: g >= 5 });
    });
    U.mast(-2.9, 0.55, 1.1);
    U.crate(0.7, -0.4, 0.3, 0.15, 0.24, 0.1, OLIVE, { top: 2.6 });
    if (U.fixed([3.1, 0.42, 1.3], [0, 0, -1], 0.5))
        U.arm("nose autocannon", 3, 0, [U.gun(4.55, 0.42, 0.97, 1.7, 0.07, 0)]);
    else
        U.skip("nose autocannon", "nothing to fix it to");
    if (g < 4)
        return;
    const aam = [];
    U.mir((m) => {
        U.blocks(U.P["fore" + m], 3, 1, 0.03, 0.97, 0.08, 0.92, 0.09);
        const r = U.rail(-2.1, m * 0.68, { top: 2.6, glow: g >= 5 });
        if (r)
            aam.push(r.tip);
        U.blocks(U.P["brow" + m], 4, 1, 0.03, 0.97, 0.1, 0.9, 0.08);
        U.blocks(U.P["belly" + m], 3, 1, m > 0 ? 0.03 : 0.5, m > 0 ? 0.5 : 0.97, 0.1, 0.9, 0.08);
        U.hazard(U.P["belly" + m], m > 0 ? 0.86 : 0.04, m > 0 ? 0.96 : 0.14);
        U.smoke([-3.5, 1.5, m * 3], [0, 0, -m], 2, { fwd: [-1, 0, 0], size: 0.9, sides: 4 });
        U.hazard(U.P["roofaft" + m], 0.06, 0.3);
    });
    U.arm("AA missile rack", 4, 0, aam);
    U.blocks(roof, 1, 4, 0.6, 0.98, 0.04, 0.96, 0.09);
    U.cage([-7, 1.2, 0], [1, 0, 0], 1.5, 1.1, 4);
    if (g < 5)
        return;
    U.trim(roof, 0, 0.08);
    U.trim(roof, 2, 0.08);
    U.mir((m) => {
        U.trim(U.P["aft" + m], 2, 0.07);
        U.trim(U.P["roofmid" + m], m > 0 ? 2 : 0, 0.07);
        U.trim(U.P["belly" + m], 2, 0.07);
        U.trim(U.P["nose" + m], 2, 0.06);
        U.trim(U.P["pod" + m], 2, 0.06);
        U.chevron(null, null, 0, 2, { on: U.square(U.P["aft" + m], 0.9) });
    });
    U.shield(3.95, 0.2, 0, 0.2, 0.26, 0);
    U.pennant(-4.0, 0.6, 0.7);
}
/**
 * Gunship: dark cheek, tail, spine, wing and pod armour; overwing missiles, drop tanks and rocket pods on wing pylons (the tilting engines are
 * left alone), wing-root fairings, a chin sensor pod and a dorsal fin; bricks, flare launchers, slat panels on the
 * tail; lit bands on the stores and the fin.
 */
function upGunship(U, g) {
    const D = UP_DARKPL, D2 = UP_DARKPL2, th = 0.1;
    const spine = U.plate([-2.55, 2.7, 0], [0, -1, 0], 1.0, 0.44, { name: "spine", from: 0, cover: 0.08, tol: 0.12, col: D, th });
    U.rivets(spine, [[0.08, 0.15], [0.92, 0.15], [0.08, 0.85], [0.92, 0.85]]);
    const neck = U.plate([0.3, 2.9, 0], [0, -1, 0], 1.0, 0.56, { name: "neck", from: 0, cover: 0.08, tol: 0.12, col: D2, th });
    U.mir((m) => {
        const w = U.plate([-1.7, 2.2, m * 2.72], [0, -1, 0], 1.3, 0.38, { name: "wing" + m, from: 0, cover: 0.08, tol: 0.12, col: D, th });
        U.hazard(w, 0.4, 0.6);
        const c = U.plate([2.2, 0.6, m * 3], [0, 0, -m], 1.2, 0.44, { name: "cheek" + m, cover: 0.12, tol: 0.1, col: D, th });
        U.rivets(c, [[0.07, 0.14], [0.93, 0.14], [0.07, 0.86], [0.93, 0.86]]);
        U.plate([-4.0, 1.45, m * 3], [0, 0, -m], 0.8, 0.5, { name: "aft" + m, cover: 0.08, tol: 0.12, col: D, th });
        U.plate([-0.5, 2.8, m * 1.0], [0, -1, 0], 1.5, 0.34, { name: "pod" + m, from: 0, col: D2, cover: 0.08, tol: 0.12, th });
    });
    U.patch([-0.3, 0.42, 3], [0, 0, -1], 0.5, 0.2, 0.1, { cover: 0.1, tol: 0.15 });
    if (g < 3)
        return;
    U.mir((m) => {
        U.plate([-1.8, 2.0, m * 1.42], [0, -1, 0], 1.3, 0.28, { name: "root" + m, from: 0, th: 0.12, cover: 0.08, tol: 0.12, col: D });
        U.store(-1.5, m * 1.6, { len: 2.0, r: 0.17, shift: 0.65, glow: g >= 5 });
        U.spaced([1.5, 1.2, m * 6], [0, 0, -m], 0.8, 0.4, { name: "collar" + m, so: 0.06, th: 0.09, col: D2 });
    });
    U.chinPod(3.0, 0);
    U.P.fin = U.fin([[-4.45, 1.85, 0], [-3.55, 2.1, 0], [-3.9, 2.95, 0], [-4.5, 2.9, 0]], [0, 0, 0.09], { anchor: [[-4.0, 2.4, 0], [0, -1, 0]], glow: g >= 5 ? [0.55, 0.78] : null, col: D });
    U.mast(-3.0, 0.3, 1.0);
    U.crate(-2.5, 0, 0.3, 0.13, 0.24, 0, OLIVE, { tol: 0.2, top: 3.2 });
    if (g < 4)
        return;
    const aam = [];
    U.mir((m) => {
        U.store(-1.5, m * 2.65, { pod: true, len: 1.5, r: 0.15, shift: 0.6, glow: g >= 5 });
        for (const z of [2.6, 2.84]) {
            const r = U.rail(-1.6, m * z, { top: 2.2, glow: g >= 5 });
            if (r)
                aam.push(r.tip);
        }
        U.blocks(U.P["cheek" + m], 3, 1, 0.03, 0.97, 0.08, 0.92, 0.09);
        U.blocks(U.P["pod" + m], 3, 1, m > 0 ? 0.03 : 0.5, m > 0 ? 0.5 : 0.97, 0.1, 0.9, 0.08);
        U.hazard(U.P["root" + m], 0.42, 0.58);
        U.smoke([-4.2, 1.9, m * 3], [0, 0, -m], 3, { fwd: [-1, 0, 0], size: 0.9 });
        U.cage([-5.5, 1.62, m * 3], [0, 0, -m], 1.0, 0.5, 3, { so: 0.16, legs: [[-0.8, 0], [0.8, 0]] });
    });
    U.arm("air-to-air missiles", 4, 0, aam);
    if (g < 5)
        return;
    U.mir((m) => {
        U.trim(U.P["cheek" + m], 2, 0.07);
        U.trim(spine, m > 0 ? 2 : 0, 0.07);
        U.trim(neck, m > 0 ? 2 : 0, 0.07, 0.06, 0.45);
        U.trim(U.P["collar" + m], 2, 0.06);
        U.trim(U.P["pod" + m], m > 0 ? 3 : 1, 0.06);
        U.trim(U.P["root" + m], m > 0 ? 3 : 1, 0.06);
        U.chevron(null, null, 0, 2, { on: U.square(U.P["aft" + m], 0.95) });
        U.shield(4.15, 0.25, m * 0.35, 0.17, 0.17, 0);
    });
    U.pennant(-2.9, -0.3, 0.9);
}
/** Mech: the kit is on the hull (torso, shoulders, missile pods, arms); the legs are a kind of their own and stay bare. */
function upMech(U, g) {
    const chest = U.spaced([5, 7.76, 0], [-1, 0, 0], 1.5, 0.3, { name: "chest", so: 0.05 }), brow = U.spaced([5, 9.63, 0], [-1, 0, 0], 1.6, 0.34, { name: "brow", so: 0.05, col: UP_PLATE2 });
    const pelvis = U.plate([5, 6.35, 0], [-1, 0, 0], 0.9, 0.7, { name: "pelvis", cover: 0.1, tol: 0.2, col: UP_PLATE2 });
    U.rivets(pelvis, [[0.12, 0.1], [0.88, 0.1], [0.12, 0.9], [0.88, 0.9]], 0.06);
    U.mir((m) => {
        const p = U.plate([0, 10.25, m * 6], [0, 0, -m], 1.6, 0.7, { name: "pod" + m, cover: 0.14, tol: 0.2 });
        U.rivets(p, [[0.06, 0.1], [0.94, 0.1], [0.06, 0.9], [0.94, 0.9]], 0.06);
    });
    U.patch([-0.3, 10.5, -0.6], [0, -1, 0], 0.7, 0.5, 0.2, { from: 0 });
    if (g < 3)
        return;
    U.mir((m) => U.spaced([0.4, 7.55, m * 6], [0, 0, -m], 1.8, 0.8, { name: "arm" + m, so: 0.06 }));
    U.mast(-0.8, 0.85, 1.6, { top: 10.6 });
    U.crate(-0.5, -0.6, 0.42, 0.2, 0.32, 0.1, OLIVE, { top: 10.6 });
    U.jerry(-0.75, 0.2, 2, Math.PI / 2, { top: 10.6 });
    if (g < 4)
        return;
    U.blocks(chest, 3, 1, 0.03, 0.97, 0.06, 0.94, 0.12);
    U.blocks(pelvis, 2, 2, 0.05, 0.95, 0.05, 0.95, 0.12);
    U.mir((m) => {
        U.blocks(U.P["pod" + m], 2, 2, m > 0 ? 0.03 : 0.47, m > 0 ? 0.53 : 0.97, 0.06, 0.94, 0.12);
        U.blocks(U.P["arm" + m], 3, 1, 0.04, 0.96, 0.5, 0.94, 0.12);
        U.smoke([0.45, 10.6, m * 0.95], [0, -1, 0], 3, { from: 0, fwd: [1, 0, m * 0.5], size: 0.75 });
    });
    U.cage([-6, 8.6, 0], [1, 0, 0], 1.8, 1.4, 5, { bar: 0.05 });
    if (U.fixed([1.2, 7.5, 0.45], [-1, 0, 0], 0.5))
        U.arm("chest machine gun", 4, 0, [U.gun(2.9, 7.5, 0.45, 2.0, 0.1, 0)]);
    else
        U.skip("chest gun", "nothing to fix it to");
    if (g < 5)
        return;
    U.trim(chest, 2, 0.06);
    U.trim(brow, 0, 0.06);
    U.trim(pelvis, 2, 0.07);
    U.mir((m) => {
        U.trim(U.P["pod" + m], 2, 0.07);
        U.trim(U.P["arm" + m], 0, 0.07);
        U.chevron(null, null, 0, 3, { on: U.sub(U.P["pod" + m], m > 0 ? 0.56 : 0.06, m > 0 ? 0.94 : 0.44, 0.06, 0.94) });
        U.shield(2.2, 7.42, m * 2.6, 0.5, 0.52, 0);
    });
    U.pennant(-0.8, -2.4, 1.6, { top: 11.6 });
}
/** Strider (siege walker): the kit is on the hull and the turret; the legs are a kind of their own and stay bare. */
function upStrider(U, g) {
    const SK = (m, k) => U.P[`skirt${m > 0 ? "R" : "L"}${k}`];
    const bow = U.plate([12, 12.25, 0], [-1, 0, 0], 4.0, 0.5, { name: "bow", cover: 0.15, tol: 0.2 });
    U.rivets(bow, [[0.03, 0.15], [0.97, 0.15], [0.03, 0.85], [0.97, 0.85], [0.35, 0.15], [0.65, 0.15], [0.35, 0.85], [0.65, 0.85]], 0.08);
    U.mir((m) => {
        for (const k of [0, 1]) {
            const p = U.plate([k ? 1.45 : -1.45, 11.3, m * 9], [0, 0, -m], 2.6, 1.3, { name: `side${m}${k}`, cover: 0.15, tol: 0.2, col: k ? UP_PLATE : UP_PLATE2 });
            U.rivets(p, [[0.05, 0.06], [0.95, 0.06], [0.05, 0.94], [0.95, 0.94], [0.5, 0.06], [0.5, 0.94]], 0.08);
        }
        U.spaced([0.4, 14.6, m * 9], [0, 0, -m], 2.6, 0.9, { name: "cheek" + m, so: 0.1, reach: 1.2 });
        for (const k of [0, 1])
            U.spaced([k ? 4.9 : -5.3, 11.75, m * 9], [0, 0, -m], 1.7, 1.4, { name: `hip${m}${k}`, so: 0.1, reach: 0.8, col: UP_PLATE2 });
    });
    U.patch([-12, 12.65, 1.4], [1, 0, 0], 1.2, 0.4, -0.08);
    U.patch([-2.2, 10.15, 9], [0, 0, -1], 0.9, 0.22, 0.05);
    if (g < 3)
        return;
    U.mir((m) => U.skirt(m, -2.9, 2.9, 10.2, 9.0, 3, { name: "skirt", cut: 0.2 }));
    U.mast(-3.4, -1.8, 3.0);
    U.crate(-4.3, -0.5, 0.9, 0.42, 0.7, 0.1);
    U.jerry(-4.4, 0.8, 3, Math.PI / 2);
    U.reel(-3.5, 1.2, 0.6, 0.4, "x");
    if (g < 4)
        return;
    U.blocks(bow, 6, 1, 0.02, 0.98, 0.08, 0.92, 0.22);
    U.mir((m) => {
        U.blocks(U.P[`side${m}1`], 3, 2, 0.04, 0.96, 0.05, 0.95, 0.22);
        U.blocks(U.P[`hip${m}1`], 2, 2, 0.06, 0.94, 0.06, 0.94, 0.2);
        U.blocks(U.P["cheek" + m], 3, 1, m > 0 ? 0.03 : 0.4, m > 0 ? 0.6 : 0.97, 0.1, 0.9, 0.2);
        U.smoke([-1.3, 14.75, m * 9], [0, 0, -m], 3, { size: 0.8 });
    });
    U.cage([-12, 11.4, 0], [1, 0, 0], 4.6, 2.4, 6, { mid: true });
    const lg = [];
    U.mir((m) => {
        if (U.fixed([6.7, 10.4, m * 2.4], [-1, 0, 0], 0.6))
            lg.push(U.gun(8.7, 10.4, m * 2.4, 2.5, 0.16, 0, { pitch: -0.35, side: m }));
        else
            U.skip("leg-guard gun " + m, "nothing to fix it to");
    });
    if (lg.length)
        U.arm("leg-guard machine guns", 4, 0, lg);
    if (g < 5)
        return;
    U.trim(bow, 2, 0.1);
    U.mir((m) => {
        for (const k of [0, 1])
            U.trim(U.P[`side${m}${k}`], 2, 0.12);
        U.trim(U.P["cheek" + m], 2, 0.1);
        U.trim(U.P[`hip${m}0`], 2, 0.1);
        for (let k = 0; k < 3; k++)
            U.trim(SK(m, k), 0, 0.1);
        U.chevron(null, null, 0, 3, { on: U.square(U.P[`side${m}0`], 0.8) });
    });
    U.shield(3.3, 14.72, 0, 0.95, 1.45, 2, { th: 0.12 });
    U.pennant(-2.2, 0, 2.6);
}
const UP_KITS = {
    light: [1.0, upLancer], heavy: [1.3, upBastion], artillery: [1.1, upHammer], flak: [1.1, upFlak], rockettank: [1.1, upSalvo],
    scout: [0.85, upDart], carrier: [1.1, upCarrier], air: [0.85, upWasp], dropship: [1.0, upMule], gunship: [1.0, upGunship],
    mech: [1.8, upMech], siege: [2.6, upStrider],
};
const upBase = new Map(), upCache = new Map(), upArms = new Map();
/**
 * The add-on mesh of a vehicle kind's upgrade kit at a grade (2 to 5, cumulative; null at grade 1 and for kinds without
 * a kit). Draw it with the vehicle's own instance data: it carries the base mesh's pivot, hover, bob, recoil and sizes.
 */
function vehicleUpgrade(kind, grade) {
    const g = Math.min(5, Math.floor(grade)), kit = UP_KITS[kind];
    if (!kit || !(g >= 2))
        return null;
    const key = `${kind}~G${g}`;
    let m = upCache.get(key);
    if (m)
        return m;
    let base = upBase.get(kind);
    if (!base) {
        const lo = LO;
        try {
            base = buildKind(kind);
        }
        finally {
            LO = lo;
        }
        upBase.set(kind, base);
    }
    const U = new UpKit(kind, base, kit[0]);
    kit[1](U, g);
    m = U.b.build(base.pivot, base.hover, base.bob, base.recoil);
    for (let i = 0; i < 4; i++) { // clear of the base, then of itself, until both hold
        const a = upClear(m, U.T), n0 = exports.deFightStats.moved;
        deFight(m);
        if (!a && exports.deFightStats.moved === n0 && i)
            break;
    }
    m = { ...m, height: base.height, radius: base.radius, minY: base.minY, midY: base.midY };
    if (base.rotors)
        m.rotors = base.rotors;
    upCache.set(key, m);
    upArms.set(key, U.W.filter((w) => w.grade <= g));
    return m;
}
exports.vehicleUpgrade = vehicleUpgrade;
/**
 * The weapons a kind's kit mounts at a grade (cumulative): [{ weapon, grade (from which it is there), part, turret, pts }],
 * pts the muzzle points in the base mesh's model space (a turret weapon's with the turret facing forward), as in MUZZLES.
 */
function upgradeMuzzles(kind, grade = 5) {
    const g = Math.min(5, Math.floor(grade));
    return vehicleUpgrade(kind, g) ? upArms.get(`${kind}~G${g}`) : [];
}
exports.upgradeMuzzles = upgradeMuzzles;
/** Preview kinds "<kind>~G<g>" (g 2..5): the base mesh with its grade g kit merged in (tools/render_kind.js heavy~G5 ...). */
function upPreview(k) {
    const m = /^(.+)~G([2-5])$/.exec(k);
    if (!m || !UP_KITS[m[1]])
        return undefined;
    const base = buildKindRaw(m[1]), up = vehicleUpgrade(m[1], +m[2]);
    const verts = new Float32Array(base.verts.length + up.verts.length);
    verts.set(base.verts);
    verts.set(up.verts, base.verts.length);
    return { ...base, verts, count: verts.length / exports.VERTEX_FLOATS };
}
// ---------------------------------------------------------------- end of the vehicle upgrade kits
/** The near (detailed) mesh of a kind, with the base mesh's measured sizes (the detail never changes a footprint, a
 * height or a pivot); `lo`: the base mesh itself (far level of detail, outlines). */
function buildKind(k, lo = false) {
    LO = true;
    let base;
    try {
        base = buildKindRaw(k);
    }
    finally {
        LO = false;
    }
    if (lo)
        return deFight(base);
    const hi = deFight(buildKindRaw(k));
    return { ...hi, height: base.height, radius: base.radius, minY: base.minY, midY: base.midY };
}
/**
 * Designer 20 Nov ("some of the textures on the buildings are flickering"): z-fighting. A detail drawn flush on a
 * surface (a panel, a stripe, a box face on a wall) shares its plane with the surface and the two flicker in the depth
 * test, worse with distance. Where two differently coloured triangles with the same facing overlap less than DF_OFF
 * apart, the front one (when flush: the later one, as details are drawn after what they sit on) is moved out along its
 * normal until they are DF_OFF apart; repeated so stacked layers separate too. stats in deFightStats.
 */
const DF_OFF = 0.03; // depth resolution near 0.12 m: ~2 cm at 200 m
exports.deFightStats = { meshes: 0, moved: 0 };
function deFight(mesh) {
    const d = mesh.verts, VF = exports.VERTEX_FLOATS, n = Math.floor(d.length / (3 * VF));
    if (!n)
        return mesh;
    const N = new Float64Array(n * 3), D = new Float64Array(n), key = new Array(n), col = new Array(n), ax = new Uint8Array(n);
    const buckets = new Map();
    for (let t = 0; t < n; t++) {
        const o = t * 3 * VF, ux = d[o + VF] - d[o], uy = d[o + VF + 1] - d[o + 1], uz = d[o + VF + 2] - d[o + 2];
        const wx = d[o + 2 * VF] - d[o], wy = d[o + 2 * VF + 1] - d[o + 1], wz = d[o + 2 * VF + 2] - d[o + 2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-9) { key[t] = null; continue; }
        nx /= l; ny /= l; nz /= l;
        N[t * 3] = nx; N[t * 3 + 1] = ny; N[t * 3 + 2] = nz;
        D[t] = nx * d[o] + ny * d[o + 1] + nz * d[o + 2];
        col[t] = `${d[o + 6].toFixed(2)},${d[o + 7].toFixed(2)},${d[o + 8].toFixed(2)},${d[o + 9]},${d[o + 10]}`;
        const ab = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
        ax[t] = ab[0] > ab[1] && ab[0] > ab[2] ? 0 : ab[1] > ab[2] ? 1 : 2;
        const k = `${Math.round(nx * 40)},${Math.round(ny * 40)},${Math.round(nz * 40)}`;
        key[t] = k;
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(t);
    }
    const P = (t, i, a) => { const o = t * 3 * VF + i * VF; return a === 0 ? [d[o + 1], d[o + 2]] : a === 1 ? [d[o], d[o + 2]] : [d[o], d[o + 1]]; };
    const overlap = (a, b, x) => {
        const A = [P(a, 0, x), P(a, 1, x), P(a, 2, x)], B = [P(b, 0, x), P(b, 1, x), P(b, 2, x)];
        for (const T of [A, B])
            for (let i = 0; i < 3; i++) {
                const p = T[i], q = T[(i + 1) % 3], ex = q[1] - p[1], ey = p[0] - q[0], tol = Math.hypot(ex, ey) * 0.003;
                let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
                for (const v of A) { const s = v[0] * ex + v[1] * ey; a0 = Math.min(a0, s); a1 = Math.max(a1, s); }
                for (const v of B) { const s = v[0] * ex + v[1] * ey; b0 = Math.min(b0, s); b1 = Math.max(b1, s); }
                if (a1 <= b0 + tol || b1 <= a0 + tol)
                    return false;
            }
        return true;
    };
    let moved = 0;
    for (let pass = 0; pass < 3; pass++) {
        let any = 0;
        for (const list of buckets.values()) {
            if (list.length < 2)
                continue;
            for (let j = 1; j < list.length; j++) {
                const b = list[j];
                for (let i = 0; i < j; i++) {
                    const a = list[i];
                    const gap = D[b] - D[a];
                    if (Math.abs(gap) >= DF_OFF - 1e-4 || col[a] === col[b] || !overlap(a, b, ax[b]))
                        continue;
                    // the one in front (flush: the later one) is the detail: move it out to DF_OFF clear of the other
                    const f = gap > 0.002 || Math.abs(gap) <= 0.002 ? b : a, by = DF_OFF - Math.abs(gap), o = f * 3 * VF;
                    for (let v = 0; v < 3; v++)
                        for (let c = 0; c < 3; c++)
                            d[o + v * VF + c] += N[f * 3 + c] * by;
                    D[f] += by;
                    moved++;
                    any++;
                    break;
                }
            }
        }
        if (!any)
            break;
    }
    exports.deFightStats.meshes++;
    exports.deFightStats.moved += moved;
    return mesh;
}
function buildKindRaw(k) {
    switch (k) {
        case "bike": return bike();
        case "bikewreck": return bike(true);
        case "scout": return scout();
        case "skimmer": return skimmer(); // Frontline: the canopied hover bike
        case "kestrel": return kestrel(); // Frontline: the interceptor / recon jet
        case "outpost2": return outpost2(); // the relay station
        case "outpost3": return outpost3(); // the barracks pods
        case "outpost4": return outpost4(); // the fortified gate
        case "outpost": return outpost(); // Frontline: a lane capture point (with its flagpole)
        case "outflag": return outflag(); // Frontline: the capture point's flag cloth
        case "bulwark": return bulwark(); // Frontline: the super-heavy twin-cannon tank
        case "rockettank": return rocketTank();
        case "light": return lightTank();
        case "medium": return mediumTank();
        case "artillery": return mediumTank("artillery");
        case "flak": return mediumTank("flak");
        case "heavy": return heavyTank();
        case "siege": return siege();
        case "air": return aircraft();
        case "infantry": return infantry();
        case "economy": return economy();
        case "hauler": return hauler();
        case "constructor": return constructorVehicle();
        case "fbv": return forwardBase();
        case "structure": return structure();
        case "tower": return tower();
        case "mast": return mast();
        case "silo": return silo();
        case "extractor": return extractor();
        case "gastank": return gastank();
        case "battery": return battery();
        case "reactor": return reactor();
        case "core": return core();
        case "factory": return factory();
        case "tankworks": return tankworks(); // Frontline: the Factory (type id "factory"; the kind "factory" is the Foundry)
        case "pad": return pad();
        case "dome": return dome();
        case "bay": return bay();
        case "carrier": return carrier();
        case "dropship": return dropship();
        case "node": return controlNode();
        case "bunker": return bunker();
        case "wall": return wall();
        case "bgun0": return bunkerGun(0);
        case "bgun1": return bunkerGun(1);
        case "bgun2": return bunkerGun(2);
        case "sleg": return striderLeg();
        case "mleg": return mechLeg();
        case "mlegb": return mechLeg(false); // designer 30 Nov: the gun platform mech's leg
        case "flpod": return flPod();
        case "flrocket": return flRocket();
        case "flcrate": return flCrate();
        case "fldrop": return flDrop();
        case "fldropwall": return flDropWall();
        case "fldropbase": return flDropBase();
        case "mech": return mech();
        case "mechb": return mechB(); // designer 30 Nov: the mech's second design (the walking gun platform)
        case "gunship": return gunship();
        case "barracks": return barracks();
        case "armoury": return armoury();
        case "techlab": return techlab();
        case "refinery": return refinery();
        case "uplink": return uplink();
        case "massdriver": return massdriver();
        case "depot": return depot();
        case "droppod": return dropPod();
        case "rrstation": return rrStation();
        case "aapod": return aaPod();
        case "shieldpod": return shieldPod();
        case "fbturret": return fbTurret();
        case "fbwall": return fbWall();
        case "objlaser": return objLaser(); // map objectives
        case "objcloak": return objCloak();
        case "objmortar": return objMortar();
        case "objboost": return objBoost();
        case "objtitan":
        case "titan": return titanHull();
        default: return upPreview(k); // "<kind>~G<g>": a vehicle with its upgrade kit (preview)
    }
}
// ==== OBJ-BEGIN (map objectives: objlaser, objcloak, objmortar, objboost, objtitan)
// Neutral map objectives the two teams fight over between the lanes. All built from the ground up, centred on the
// origin; material 2 (team glow) carries the owner's colour (the game tints it grey while the objective is neutral),
// material 4 is self-lit. Shared helpers first.
/** A solid ring about the y axis: outer and inner walls, top and (optionally) bottom faces. roT: the outer radius at the top. */
function objRing(b, x, y, z, ro, ri, h, n, rot = 0, bottom = true, roT = ro) {
    const P = (r, i, yy) => { const a = (i / n) * Math.PI * 2 + rot; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) {
        const j = i + 1, am = ((i + 0.5) / n) * Math.PI * 2 + rot, rm = (ro + ri) / 2, c = [x + Math.cos(am) * rm, y + h / 2, z + Math.sin(am) * rm];
        b.poly([P(ro, i, y), P(ro, j, y), P(roT, j, y + h), P(roT, i, y + h)], c);
        b.poly([P(ri, i, y), P(ri, j, y), P(ri, j, y + h), P(ri, i, y + h)], c);
        b.poly([P(ri, i, y + h), P(ri, j, y + h), P(roT, j, y + h), P(roT, i, y + h)], c);
        if (bottom)
            b.poly([P(ri, i, y), P(ri, j, y), P(ro, j, y), P(ro, i, y)], c);
    }
}
/** Moves the vertices added since `from`. */
function objShift(b, from, dx, dy, dz) {
    for (let i = from; i < b.d.length; i += exports.VERTEX_FLOATS) {
        b.d[i] += dx;
        b.d[i + 1] += dy;
        b.d[i + 2] += dz;
    }
}
/** A flat-topped prism on a deck: the convex outline `pts` (x, z) from y0 up to y1 (top and sides, no bottom). */
function objPrism(b, pts, y0, y1) {
    let cx = 0, cz = 0;
    for (const p of pts) {
        cx += p[0] / pts.length;
        cz += p[1] / pts.length;
    }
    const c = [cx, (y0 + y1) / 2, cz];
    b.poly(pts.map((p) => [p[0], y1, p[1]]), c);
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        b.poly([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], c);
    }
}
/** Orbital Uplink: the dish's turning mount (the pivot of part 1) and its trunnion height. */
const OBJ_LASER = { pz: -4.2, py: 2.9, ty: 4.85, elev: 40 * Math.PI / 180 };
/**
 * Map objective "objlaser", the Orbital Uplink: an octagonal concrete plinth (stairs on +x, a vehicle ramp on -x,
 * the team capture band round its edge), a central emitter mast (drum, column, four prongs round a lance with three
 * lit focusing rings and a lit tip, 16 m), a tilted parabolic dish on a turning mount beside it (part 1, turning about
 * the mesh pivot at (0, OBJ_LASER.pz)), two aerial masts, cabinets, cable runs and a handrail.
 */
function objLaser() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R8 = Math.PI / 8, HOT = [1.0, 0.45, 0.2], HOT2 = [1.0, 0.82, 0.5], DISH = [0.8, 0.82, 0.8];
    const pr = (y) => 7.0 - 0.25 * (y - 0.5) / 1.1;
    // plinth: a footing and the battered block, deck at 1.6
    b.set(CON2);
    b.cyl(0, 0, 0, 7.5, 7.3, 0.5, 8, "y", false, R8);
    b.disc(0, 0.5, 0, 7.3, 8, "y", 1, R8);
    b.set(CON);
    b.cyl(0, 0.5, 0, 7.0, 6.75, 1.1, 8, "y", false, R8);
    b.disc(0, 1.6, 0, 6.75, 8, "y", 1, R8);
    b.set([1, 1, 1], 2);
    b.cyl(0, 1.08, 0, pr(1.08) + 0.05, pr(1.36) + 0.05, 0.28, 8, "y", false, R8); // the capture band
    b.set(CON2);
    b.cyl(0, 1.6, 0, 5.3, 5.2, 0.07, 8, "y", false, R8); // a raised deck slab
    b.disc(0, 1.67, 0, 5.2, 8, "y", 1, R8);
    for (const i of [0, 1, 2, 4, 5, 6])
        chevrons(b, fq(8, R8, 7.0, 6.75, 0.5, 1.1, i, 0.2, 0.8, 0.06, 0.36), 5);
    for (const [u0, u1] of [[0.02, 0.22], [0.78, 0.98]]) {
        chevrons(b, fq(8, R8, 7.0, 6.75, 0.5, 1.1, 7, u0, u1, 0.06, 0.36), 2);
        chevrons(b, fq(8, R8, 7.0, 6.75, 0.5, 1.1, 3, u0, u1, 0.06, 0.36), 2);
    }
    // stairs up the +x face: four treads between two cheek walls
    for (let i = 0; i < 4; i++) {
        const h = 0.32 * (i + 1), x0 = 6.2 + (3 - i) * 0.5;
        b.set(i % 2 ? CON : CON2);
        b.box(x0 + 0.25, h / 2, 0, 0.25, h / 2, 1.3);
    }
    b.set(CON);
    b.mirrored((s) => b.hull([[6.2, 0], [8.5, 0], [8.5, 0.4], [6.2, 1.9]], 0.14, 0.14, s * 1.44));
    // the ramp on the -x face, with kerbs and hazard bars
    b.set(CON2);
    b.hull([[-10.6, 0], [-6.2, 0], [-6.2, 1.58]], 1.5, 1.5);
    b.set(CON);
    b.mirrored((s) => b.hull([[-10.6, 0], [-6.2, 0], [-6.2, 1.9], [-10.6, 0.3]], 0.12, 0.12, s * 1.62));
    b.set(HAZARD, 0);
    for (const t of [0.2, 0.5, 0.8]) {
        const x = -10.6 + 4.4 * t, y = 1.58 * t;
        seam(b, [x, y, -1.4], [x, y, 1.4], [-1.58, 4.4, 0], 0.26, 0.02);
    }
    // the emitter: an armoured drum, the column, the head, four prongs round the lance, three focusing rings
    b.set(DARK, 0);
    b.cyl(0, 1.67, 0, 2.3, 2.0, 1.13, 8, "y", false, R8);
    b.disc(0, 2.8, 0, 2.0, 8, "y", 1, R8);
    b.set(HAZARD, 0);
    b.cyl(0, 1.69, 0, 2.34, 2.3, 0.16, 8, "y", false, R8);
    door(b, fq(8, R8, 2.3, 2.0, 1.67, 1.13, 7, 0.3, 0.7, 0.05, 0.82));
    for (const i of [1, 3, 5])
        grille(b, fq(8, R8, 2.3, 2.0, 1.67, 1.13, i, 0.2, 0.8, 0.35, 0.8), 3);
    b.set(STEEL, 0);
    b.cyl(0, 2.8, 0, 1.15, 0.95, 5.2, 8, "y", false, R8);
    b.set(GUN, 0);
    for (const y of [4.1, 6.3])
        b.cyl(0, y, 0, 1.17, 1.15, 0.3, 8, "y", false, R8);
    b.set(HOT, 4);
    for (const i of [1, 3, 5, 7])
        decal(b, fq(8, R8, 1.15, 0.95, 2.8, 5.2, i, 0.36, 0.64, 0.34, 0.62), 0.02);
    b.set([1, 1, 1], 2);
    b.cyl(0, 7.35, 0, 1.03, 1.02, 0.3, 8, "y", false, R8);
    b.set(DARK, 0);
    b.cyl(0, 8.0, 0, 1.5, 1.5, 0.5, 8, "y", true, R8);
    b.set(GUN, 0);
    b.cyl(0, 8.5, 0, 0.42, 0.24, 6.3, 6, "y", false);
    b.set(HOT2, 4);
    b.cyl(0, 14.8, 0, 0.32, 0.05, 1.2, 6, "y", true);
    for (let k = 0; k < 4; k++) {
        const m = b.mark();
        b.set(P2, 1);
        b.hull([[0.95, 8.5], [1.45, 8.5], [0.78, 14.5], [0.5, 14.5]], 0.17, 0.1);
        b.set(HOT, 4);
        seam(b, [1.36, 9.0, 0], [0.84, 13.7, 0], [6.0, 0.67, 0], 0.1, 0.014);
        b.rotY(m, k * Math.PI / 2);
    }
    b.set(HOT, 4);
    objRing(b, 0, 9.8, 0, 1.75, 1.3, 0.24, 8, R8);
    objRing(b, 0, 11.6, 0, 1.5, 1.08, 0.22, 8, R8);
    b.set(HOT2, 4);
    objRing(b, 0, 13.3, 0, 1.25, 0.85, 0.2, 8, R8);
    // the dish (part 1): fixed pedestal, turning mount and yoke, the bowl on its trunnion, the feed on three struts
    const PZ = OBJ_LASER.pz, TY = OBJ_LASER.ty;
    b.set(GUN, 0);
    b.cyl(0, 1.67, PZ, 1.15, 0.95, OBJ_LASER.py - 1.67, 8, "y", false, R8);
    b.set(HAZARD, 0);
    b.cyl(0, 1.69, PZ, 1.19, 1.16, 0.14, 8, "y", false, R8);
    b.part = 1;
    b.set(DARK, 0, 1);
    b.cyl(0, OBJ_LASER.py, PZ, 1.05, 1.05, 0.35, 8, "y", true, R8);
    b.set(P2, 1, 1);
    b.mirrored((s) => b.hull([[-0.75, 3.25], [0.75, 3.25], [0.3, TY + 0.4], [-0.3, TY + 0.4]], 0.14, 0.14, PZ + s * 0.85));
    b.set(STEEL, 0, 1);
    b.cyl(0, TY, PZ - 1.08, 0.2, 0.2, 2.16, 6, "z", true);
    {
        const m = b.mark(), Rd = 2.6, D = 0.72, n = 12, TH = 0.14;
        // local frame: the dish axis is +x, the bowl's vertex at x 0.5 (the trunnion at the origin)
        const P = (r, i, dx = 0) => { const a = (i / n) * Math.PI * 2; return [0.5 + D * (r / Rd) * (r / Rd) + dx, Math.cos(a) * r, Math.sin(a) * r]; };
        for (let i = 0; i < n; i++) {
            const j = i + 1;
            b.set(i % 2 ? DISH : [0.72, 0.74, 0.73], 0, 1);
            b.tri(P(0, 0), P(1.3, i), P(1.3, j), [-20, 0, 0]);
            b.poly([P(1.3, i), P(Rd, i), P(Rd, j), P(1.3, j)], [-20, 0, 0]);
            b.set(P2, 1, 1);
            b.tri(P(0, 0, -TH), P(1.3, i, -TH), P(1.3, j, -TH), [20, 0, 0]);
            b.poly([P(1.3, i, -TH), P(Rd, i, -TH), P(Rd, j, -TH), P(1.3, j, -TH)], [20, 0, 0]);
            b.set(GUN, 0, 1);
            b.poly([P(Rd, i), P(Rd, j), P(Rd, j, -TH), P(Rd, i, -TH)], [0.5 + D, 0, 0]);
        }
        b.set(GUN, 0, 1);
        b.cyl(-0.55, 0, 0, 0.55, 0.85, 1.0, 8, "x", true); // hub behind the bowl
        b.set(STEEL, 0, 1);
        for (let k = 0; k < 4; k++) { // back ribs
            const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
            rod(b, [0.2, c * 0.7, s * 0.7], [0.5 + D * 0.72 - TH, c * 2.2, s * 2.2], 0.07, 3);
        }
        const F = [3.0, 0, 0];
        for (let k = 0; k < 3; k++) {
            const a = k * Math.PI * 2 / 3 + Math.PI / 2, r = 2.45;
            rod(b, [0.5 + D * 0.88, Math.cos(a) * r, Math.sin(a) * r], F, 0.05, 3);
        }
        b.set(DARK, 0, 1);
        b.cyl(2.7, 0, 0, 0.3, 0.2, 0.5, 6, "x", true);
        b.set(HOT2, 4, 1);
        b.disc(2.69, 0, 0, 0.2, 6, "x", -1);
        b.set([1, 1, 1], 2, 1);
        b.cyl(-0.3, 0, 0, 0.8, 0.86, 0.2, 8, "x", false); // team band on the hub
        b.rotZ(m, OBJ_LASER.elev, 0, 0);
        objShift(b, m, 0, TY, PZ);
    }
    b.part = 0;
    // two aerial masts on the +z side
    for (const [x, z, h, k] of [[2.9, 4.5, 6.4, 0], [-2.9, 4.5, 4.6, 1]]) {
        b.set(GUN, 0);
        b.box(x, 1.85, z, 0.4, 0.25, 0.4);
        b.set(STEEL, 0);
        b.cyl(x, 2.1, z, 0.14, 0.07, h, 5, "y", false);
        b.set(GUN, 0);
        for (let i = 0; i < 3; i++)
            b.box(x, 2.1 + h * (0.55 + i * 0.15), z, 0.035, 0.035, 0.8 - i * 0.2);
        if (k) {
            b.set(DISH, 0);
            b.box(x - 0.2, 2.1 + h * 0.4, z, 0.08, 0.5, 0.3); // panel aerial
        }
        beacon(b, x, 2.1 + h, z, RED, 0.11);
        b.set(BLACK, 0);
        rod(b, [x, 1.72, z - 0.35], [Math.sign(x) * 1.3, 1.72, 1.75], 0.09, 4); // cable to the drum
    }
    b.set(BLACK, 0);
    for (const x of [-0.3, 0.3])
        rod(b, [x, 1.72, -2.1], [x, 1.72, PZ + 1.0], 0.09, 4);
    b.set(STEEL, 0);
    b.box(0, 1.76, -2.7, 0.55, 0.1, 0.18); // cable clamp
    // power cabinets on the -z diagonals (under the dish's sweep), a floodlight on each
    for (const a of [-Math.PI / 4, -3 * Math.PI / 4]) {
        const m = b.mark();
        b.set(STEEL, 0);
        b.box(5.0, 2.3, 0, 0.55, 0.63, 0.95);
        b.set(HAZARD, 0);
        b.box(5.0, 1.72, 0, 0.58, 0.06, 0.98);
        grille(b, qx(5.55, -0.75, 0.75, 1.95, 2.75, 1), 4);
        grille(b, qy(2.93, 4.6, 5.4, -0.75, 0.75, 1), 3);
        b.set(HOT2, 4);
        b.box(4.44, 2.6, 0.55, 0.02, 0.08, 0.14);
        b.set(BLACK, 0);
        rod(b, [4.5, 1.72, 0], [2.2, 1.72, 0], 0.09, 4);
        b.rotY(m, a);
    }
    // handrail round the deck, open at the stairs and the ramp
    const C = ringPts(6.5, 1.6, 8, R8);
    railing(b, [C[0], C[1], C[2], C[3]], 1.0);
    railing(b, [C[4], C[5], C[6], C[7]], 1.0);
    return b.build([0, OBJ_LASER.py, OBJ_LASER.pz], 0, 0);
}
/**
 * Map objective "objcloak", the Cloaking Field Generator: a hex platform with the team capture band, a housing, a
 * self-lit core column (cyan below, violet above) inside four copper coil rings, three tall fins leaning in to a
 * cap with a lit emitter, a vent unit between each pair of fins. 12 m.
 */
function objCloak() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const R6 = Math.PI / 6, CYAN = [0.45, 0.88, 1.0], VIO = [0.7, 0.52, 1.0], COIL = [0.66, 0.42, 0.2];
    b.set(CON2);
    b.cyl(0, 0, 0, 3.75, 3.5, 0.5, 6, "y", false, R6);
    b.disc(0, 0.5, 0, 3.5, 6, "y", 1, R6);
    b.set([1, 1, 1], 2);
    b.cyl(0, 0.14, 0, 3.75 - 0.5 * 0.14 + 0.05, 3.75 - 0.5 * 0.4 + 0.05, 0.26, 6, "y", false, R6); // the capture band
    b.set(DARK, 0);
    b.cyl(0, 0.5, 0, 2.05, 1.5, 1.3, 6, "y", false, R6);
    b.disc(0, 1.8, 0, 1.5, 6, "y", 1, R6);
    b.set(HAZARD, 0);
    b.cyl(0, 0.52, 0, 2.09, 2.03, 0.14, 6, "y", false, R6);
    b.set(P3, 1);
    b.cyl(0, 1.8, 0, 1.1, 0.85, 0.5, 6, "y", true);
    // the core column and its cap
    b.set(CYAN, 4);
    b.cyl(0, 2.3, 0, 0.5, 0.5, 4.0, 6, "y", false);
    b.set(VIO, 4);
    b.cyl(0, 6.3, 0, 0.5, 0.5, 3.9, 6, "y", false);
    b.set(STEEL, 0);
    b.cyl(0, 10.2, 0, 1.0, 0.72, 0.45, 6, "y", true);
    b.set(GUN, 0);
    b.cyl(0, 10.65, 0, 0.3, 0.22, 0.3, 6, "y", false);
    b.set(VIO, 4);
    b.ball(0, 11.25, 0, 0.5, 0);
    // coil rings, each with three lit taps
    for (let j = 0; j < 4; j++) {
        const y = 3.2 + j * 1.75, ro = 1.38 - j * 0.09;
        b.set(COIL, 0);
        objRing(b, 0, y, 0, ro, ro - 0.36, 0.32, 6, 0);
        b.set(j < 2 ? CYAN : VIO, 4);
        for (let k = 0; k < 3; k++) {
            const a = Math.PI / 3 + k * Math.PI * 2 / 3, r = ro * 0.866 + 0.02;
            const m = b.mark();
            b.box(r, y + 0.16, 0, 0.05, 0.1, 0.3);
            b.rotY(m, a);
        }
    }
    for (let k = 0; k < 3; k++) {
        // a fin: a tall leaning blade with a lit leading edge, a team block through its root, a brace to the housing
        let m = b.mark();
        b.set(P2, 1);
        b.hull([[1.25, 0.5], [2.8, 0.5], [2.95, 2.0], [1.55, 11.0], [1.0, 11.9], [0.85, 10.6]], 0.17, 0.1);
        b.set(VIO, 4);
        seam(b, [2.86, 2.6, 0], [1.66, 10.3, 0], [9, 1.4, 0], 0.12, 0.016);
        b.set([1, 1, 1], 2);
        b.box(2.2, 1.3, 0, 0.36, 0.3, 0.2);
        b.set(PANEL, 1);
        b.mirrored((s) => {
            seam(b, [1.3, 4.0, s * 0.145], [2.55, 4.0, s * 0.145], [0, 0, s], 0.06, 0.012);
            seam(b, [1.1, 7.6, s * 0.125], [2.0, 7.6, s * 0.125], [0, 0, s], 0.06, 0.012);
        });
        b.set(GUN, 0);
        b.box(1.75, 0.62, 0, 1.2, 0.12, 0.3); // foot
        b.set(VIO, 4);
        b.cyl(1.0, 11.85, 0, 0.09, 0.01, 0.5, 4, "y", false); // tip spike
        b.rotY(m, k * Math.PI * 2 / 3);
        // a vent unit between the fins, ducted into the housing
        m = b.mark();
        b.set(STEEL, 0);
        b.box(2.45, 0.95, 0, 0.5, 0.45, 0.75);
        b.set(HAZARD, 0);
        b.box(2.45, 0.55, 0, 0.53, 0.05, 0.78);
        b.set(DARK, 0);
        b.box(1.75, 0.9, 0, 0.3, 0.28, 0.4);
        grille(b, qx(2.95, -0.6, 0.6, 0.72, 1.3, 1), 3);
        grille(b, qy(1.4, 2.05, 2.85, -0.6, 0.6, 1), 3);
        b.set(CYAN, 4);
        b.mirrored((s) => b.box(2.6, 1.1, s * 0.76, 0.2, 0.06, 0.02));
        b.set(BLACK, 0);
        rod(b, [2.2, 1.4, 0.45], [1.25, 2.0, 0.3], 0.07, 4);
        b.rotY(m, Math.PI / 3 + k * Math.PI * 2 / 3);
    }
    beacon(b, 0.55, 10.65, 0.55, RED, 0.09);
    return b.build([0, 0, 0], 0, 0);
}
/** Mortar emplacement: the trunnion (x, y), the elevation, the tubes' z and the length from the trunnion to the muzzle. */
const OBJ_MORTAR = { tx: 0.2, ty: 2.8, elev: 55 * Math.PI / 180, gz: 0.72, len: 6.4 };
/** The two muzzle tips (MUZZLES.objmortar): the ends of the elevated tubes with the turntable facing +x. */
const OBJ_MORTAR_TIPS = [1, -1].map((s) => [
    +(OBJ_MORTAR.tx + OBJ_MORTAR.len * Math.cos(OBJ_MORTAR.elev)).toFixed(2), +(OBJ_MORTAR.ty + OBJ_MORTAR.len * Math.sin(OBJ_MORTAR.elev)).toFixed(2), s * OBJ_MORTAR.gz,
]);
/**
 * Map objective "objmortar", the Reinforced Mortar Emplacement: a 12-sided battered concrete revetment round a pit
 * (firing slits under hoods, a lit team coping on the wall top, sandbag courses, rebar out of an unfinished stretch, a
 * bunker with a door built into the -x side), ammunition racks and crates inside, and a twin-tube heavy mortar on a
 * turntable in the middle (turntable, cradle and tubes are part 1; the tubes stand at 55 degrees).
 */
function objMortar() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const N = 12, RO = 8.3, ROT = 7.9, RI = 6.7, H = 2.5, RUST = [0.45, 0.25, 0.16], BAG = [0.5, 0.45, 0.32], BAG2 = [0.43, 0.39, 0.28], BRASS = [0.72, 0.56, 0.22];
    const fa = (i) => (i + 1) * Math.PI / 6; // the heading of wall face i
    // apron and pit floor in one slab
    b.set(CON2);
    b.cyl(0, 0, 0, 9.0, 8.8, 0.18, N, "y", false, R12);
    b.disc(0, 0.18, 0, 8.8, N, "y", 1, R12);
    // the wall
    b.set(CON);
    objRing(b, 0, 0.18, 0, RO, RI, H - 0.18, N, R12, false, ROT);
    b.set([1, 1, 1], 2);
    objRing(b, 0, H, 0, 7.02, 6.74, 0.12, N, R12, false); // the team coping on the wall top
    for (let i = 0; i < N; i++)
        decal(b, fq(N, R12, RO, ROT, 0, H, i, 0, 1, 0.86, 0.94), 0.03); // and a band round the outside
    for (let i = 0; i < N; i++) {
        if (i === 5)
            continue;
        const m = b.mark();
        if (i % 2 === 1) { // a firing slit: dark openings outside and inside, a concrete hood and sill
            b.set(BLACK, 0);
            b.quad([8.02, 1.45, -0.8], [8.02, 1.45, 0.8], [7.98, 1.75, 0.8], [7.98, 1.75, -0.8], [0, 1.6, 0]);
            b.quad([6.46, 1.45, -0.6], [6.46, 1.45, 0.6], [6.46, 1.75, 0.6], [6.46, 1.75, -0.6], [20, 1.6, 0]);
            b.set(CON2);
            b.box(8.0, 1.86, 0, 0.26, 0.09, 1.0);
        }
        else if (i % 4 === 0) { // a buttress
            b.set(CON2);
            b.hull([[7.6, 0.18], [8.9, 0.18], [8.9, 0.5], [8.1, 2.1], [7.6, 2.1]], 0.4, 0.3);
            chevrons(b, qx(8.9, -0.36, 0.36, 0.2, 0.5, 1), 2);
        }
        b.rotY(m, fa(i));
    }
    // sandbag courses on four stretches of the wall top
    for (const i of [0, 1, 7, 8, 10]) {
        const m = b.mark();
        for (const [z, y, x] of [[-1.3, 0, 7.5], [0, 0, 7.52], [1.3, 0, 7.48], [-0.65, 1, 7.5], [0.65, 1, 7.53]]) {
            if (i === 10 && y)
                continue;
            b.set((z * 3 + y + i) % 2 ? BAG : BAG2, 0);
            objPrism(b, [[x - 0.34, z - 0.6], [x + 0.34, z - 0.6], [x + 0.34, z + 0.6], [x - 0.34, z + 0.6]], H + y * 0.29, H + 0.3 + y * 0.29);
        }
        b.rotY(m, fa(i));
    }
    // rebar out of the unfinished stretch
    {
        const m = b.mark();
        b.set(RUST, 0);
        for (const [z, h, lean] of [[-1.4, 0.9, 0.1], [-0.8, 0.7, -0.12], [-0.2, 1.0, 0.05], [0.4, 0.6, 0.18], [1.0, 0.85, -0.08], [1.5, 0.5, 0.1]]) {
            rod(b, [7.5, H - 0.05, z], [7.5 + lean, H + h, z + lean * 0.6], 0.04, 3);
        }
        rod(b, [7.5, H + 0.4, -1.5], [7.52, H + 0.42, 1.55], 0.035, 3);
        b.rotY(m, fa(3));
    }
    // the bunker on the -x side: a block through the wall under a roof slab, doors outside and inside
    b.set(CON);
    b.box(-7.6, 1.6, 0, 1.5, 1.6, 1.95);
    b.set(CON2);
    b.box(-7.6, 3.32, 0, 1.75, 0.12, 2.2);
    door(b, qx(-9.1, -0.75, 0.75, 0.18, 2.3, -1));
    door(b, qx(-6.1, -0.7, 0.7, 0.18, 2.2, 1));
    chevrons(b, qx(-9.1, -1.9, -1.0, 0.2, 0.6, -1), 2);
    chevrons(b, qx(-9.1, 1.0, 1.9, 0.2, 0.6, -1), 2);
    b.set([1, 1, 1], 2);
    b.box(-7.6, 3.2, 0, 1.53, 0.06, 1.98); // lit line under the roof slab
    b.set(RUST, 0);
    for (const z of [-1.6, -0.9])
        rod(b, [-8.4, 3.4, z], [-8.3, 4.0, z + 0.1], 0.04, 3);
    b.set(STEEL, 0);
    b.cyl(-7.2, 3.44, 1.2, 0.3, 0.26, 0.5, 6, "y", true); // vent cowl
    flood(b, [-6.3, 3.6, -1.5], [1, -0.5, 0.3]);
    b.set(GUN, 0);
    b.box(-6.3, 3.5, -1.5, 0.08, 0.1, 0.08);
    // inside: two racks of mortar bombs, a stack of crates
    for (const a of [Math.PI / 3, -Math.PI / 3]) {
        const m = b.mark();
        b.set(DARK, 0);
        b.box(5.85, 0.5, 0, 0.45, 0.32, 1.15);
        for (const z of [-0.72, 0, 0.72]) {
            b.set(BRASS, 0);
            b.cyl(5.85, 0.82, z, 0.25, 0.25, 0.75, 6, "y", false);
            b.set([0.75, 0.2, 0.14], 0);
            b.cyl(5.85, 1.57, z, 0.25, 0.04, 0.5, 6, "y", false);
        }
        b.set(HAZARD, 0);
        b.box(5.85, 0.24, 0, 0.48, 0.06, 1.18);
        b.rotY(m, a);
    }
    {
        const m = b.mark();
        b.set(OLIVE, 0);
        b.box(5.7, 0.58, -0.5, 0.55, 0.4, 0.6);
        b.box(5.75, 0.52, 0.8, 0.5, 0.34, 0.55);
        b.box(5.72, 1.26, -0.4, 0.45, 0.28, 0.45);
        b.set(HAZARD, 0);
        b.box(5.7, 0.58, -0.5, 0.57, 0.06, 0.62);
        b.rotY(m, Math.PI * 0.72);
    }
    // the mortar: a fixed base ring, then (part 1) the turntable, the cradle cheeks and the twin tubes
    const T = OBJ_MORTAR;
    b.set(HAZARD, 0);
    objRing(b, 0, 0.18, 0, 3.75, 3.45, 0.03, N, R12, false);
    b.set(DARK, 0);
    b.cyl(0, 0.18, 0, 3.25, 3.05, 0.32, N, "y", false, R12);
    b.disc(0, 0.5, 0, 3.05, N, "y", 1, R12);
    b.part = 1;
    b.set(P2, 1, 1);
    b.cyl(0, 0.5, 0, 2.75, 2.65, 0.35, N, "y", false);
    b.disc(0, 0.85, 0, 2.65, N, "y", 1);
    b.set(HAZARD, 0, 1);
    b.box(2.3, 0.87, 0, 0.18, 0.03, 0.9); // heading mark
    b.set(P1, 1, 1);
    b.mirrored((s) => b.hull([[-1.7, 0.85], [2.0, 0.85], [1.1, T.ty + 0.55], [-0.3, T.ty + 0.75], [-1.45, T.ty - 0.4]], 0.17, 0.17, s * 1.6));
    b.set([1, 1, 1], 2, 1);
    b.mirrored((s) => b.box(0.15, 1.35, s * 1.78, 1.2, 0.1, 0.03));
    b.set(STEEL, 0, 1);
    b.cyl(T.tx, T.ty, -1.9, 0.34, 0.34, 3.8, 8, "z", true); // trunnion pin
    b.set(GUN, 0, 1);
    b.box(-1.9, 1.02, 0, 0.5, 0.17, 1.1); // loader's step
    b.set(OLIVE, 0, 1);
    b.box(-1.9, 1.41, -0.5, 0.3, 0.22, 0.4);
    {
        const m = b.mark(), x0 = T.tx, y0 = T.ty;
        b.set(GUN, 0, 1);
        b.box(x0 - 1.3, y0, 0, 0.55, 0.64, 1.4); // breech block
        b.set(P2, 1, 1);
        b.box(x0 + 0.75, y0, 0, 1.0, 0.62, 1.34); // cradle sleeve
        b.set(STEEL, 0, 1);
        b.cyl(x0 - 0.6, y0 + 0.84, 0, 0.24, 0.24, 3.2, 6, "x", true); // recuperator
        b.set(DARK, 0, 1);
        b.box(x0 + 3.9, y0, 0, 0.14, 0.2, 0.8); // tie bracket
        b.box(x0 + 2.2, y0 + 0.62, 0, 0.14, 0.24, 0.3);
        b.mirrored((s) => {
            const z = s * T.gz;
            b.set(STEEL, 0, 1);
            b.cyl(x0 + 1.7, y0, z, 0.5, 0.46, T.len - 1.7 - 0.45, 8, "x", false, Math.PI / 8);
            b.set(DARK, 0, 1);
            b.cyl(x0 + 2.6, y0, z, 0.56, 0.56, 0.3, 8, "x", true, Math.PI / 8);
            b.cyl(x0 + 3.75, y0, z, 0.55, 0.55, 0.3, 8, "x", true, Math.PI / 8);
            b.set(GUN, 0, 1);
            b.cyl(x0 + T.len - 0.5, y0, z, 0.5, 0.58, 0.15, 8, "x", false, Math.PI / 8);
            b.cyl(x0 + T.len - 0.35, y0, z, 0.58, 0.58, 0.35, 8, "x", false, Math.PI / 8);
            b.disc(x0 + T.len, y0, z, 0.58, 8, "x", 1, Math.PI / 8);
            b.set(BLACK, 0, 1);
            b.disc(x0 + T.len + 0.004, y0, z, 0.4, 8, "x", 1, Math.PI / 8); // bore
            b.set(HAZARD, 0, 1);
            b.cyl(x0 + 4.9, y0, z, 0.5, 0.5, 0.22, 8, "x", false, Math.PI / 8);
            b.set(GUN, 0, 1);
            b.cyl(x0 - 2.1, y0, z, 0.42, 0.5, 0.25, 8, "x", true); // breech cap
        });
        b.rotZ(m, T.elev, x0, y0);
    }
    b.set(STEEL, 0, 1);
    rod(b, [2.1, 0.85, 0], [1.42, 3.3, 0], 0.15, 5); // elevating ram
    b.set(DARK, 0, 1);
    b.box(2.1, 0.97, 0, 0.3, 0.12, 0.3);
    b.set(GLASS, 0, 1);
    b.box(0.3, T.ty + 0.95, 1.6, 0.2, 0.14, 0.12); // sight
    b.set(GUN, 0, 1);
    b.box(0.3, T.ty + 0.7, 1.6, 0.06, 0.14, 0.06);
    b.part = 0;
    return b.build([0, 0.5, 0], 0, 0);
}
/**
 * Map objective "objboost", the Lane Speed Boost Pad: a low armoured slab ramped on all four sides (10 x 6 m, 0.6 m
 * at its highest), three raised team-glow chevrons pointing +x on a tread plate, an emitter rail along each side with
 * a lit strip and a team line, a low bollard with a blinking cap at each corner, hazard bars on the end ramps.
 */
function objBoost() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const PLATE = [0.3, 0.32, 0.33], TREAD = [0.2, 0.21, 0.22], LIT = [0.55, 1.0, 0.9], DY = 0.28;
    b.set(PLATE, 0);
    b.hull([[-5, 0], [5, 0], [4.3, DY], [-4.3, DY]], 3.0, 2.45);
    b.set(TREAD, 0);
    objPrism(b, [[-3.9, -1.7], [3.9, -1.7], [3.9, 1.7], [-3.9, 1.7]], DY, DY + 0.035);
    // the chevrons: two raised arms each, tips toward +x
    b.set([1, 1, 1], 2);
    for (const cx of [-2.35, 0.25, 2.85])
        b.mirrored((s) => objPrism(b, [[cx + 0.9, 0], [cx - 0.35, s * 1.5], [cx - 1.15, s * 1.5], [cx + 0.1, 0]], DY + 0.035, DY + 0.085));
    b.set(HAZARD, 0);
    for (const x of [-3.75, 3.75])
        b.box(x, DY + 0.045, 0, 0.09, 0.012, 1.6);
    b.mirrored((s) => {
        // emitter rail: a low sloped housing, three lit strips on top, a team line along its inner face
        b.set(DARK, 0);
        b.hull([[-3.7, DY], [3.7, DY], [3.45, 0.52], [-3.45, 0.52]], 0.24, 0.15, s * 2.1);
        b.set(LIT, 4);
        for (const x of [-2.3, 0, 2.3])
            b.box(x, 0.535, s * 2.1, 0.95, 0.015, 0.06);
        b.set([1, 1, 1], 2);
        b.box(0, 0.38, s * 1.895, 3.3, 0.04, 0.025);
        // corner bollards
        for (const x of [-4.0, 4.0]) {
            b.set(HAZARD, 0);
            b.cyl(x, DY, s * 2.1, 0.3, 0.26, 0.26, 6, "y", false);
            b.set(BLACK, 0);
            b.disc(x, 0.54, s * 2.1, 0.26, 6, "y", 1);
            b.set(AMBER, 5);
            b.cyl(x, 0.54, s * 2.1, 0.15, 0.12, 0.05, 6, "y", true);
        }
    });
    for (const s of [1, -1])
        chevrons(b, qsub([[[s * 5, 0, -3], [s * 5, 0, 3], [s * 4.3, DY, 2.45], [s * 4.3, DY, -2.45]], [0, -2, 0]], 0.04, 0.96, 0.2, 0.85), 8);
    return b.build([0, 0, 0], 0, 0);
}
/** Titan shoulder cannon (on the turret, part 1), before the rise: the pod's centre line and the muzzle x. */
const TITAN_POD = { y: 10.4, z: 3.55, tip: 5.6 };
/** Model-space muzzle of the Titan's shoulder cannon (MUZZLES.objtitan). */
const TITAN_POD_TIP = [TITAN_POD.tip, TITAN_POD.y + w1_walker_ts_1.WALKER.rise, TITAN_POD.z];
exports.TITAN_POD_TIP = TITAN_POD_TIP;
/**
 * Map objective "objtitan" / "titan", the dormant Titan: siege() at the Strider's own scale, pivot, hips and muzzles
 * (parts as there: 0 hull, 1 turret, 2 the siege gun's barrel; legs: the sleg kind), its team-tinted paint darkened,
 * with gold-trimmed applique armour on the flanks, pauldrons over the four hip housings, a brow plate, a belly keel,
 * a cannon pod on the turret's right shoulder, an armoured cheek on its left and a pair of crest fins on the turret
 * roof (all part 1), and a big self-lit reactor on the back. The extras are written in siege()'s pre-rise coordinates.
 */
function titanHull() {
    const VF = exports.VERTEX_FLOATS, RISE = w1_walker_ts_1.WALKER.rise, src = siege();
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    const CORE = [0.5, 0.95, 1.0], CORE2 = [0.8, 1.0, 1.0], GOLD = [0.86, 0.66, 0.2], TDARK = 0.6, TP1 = [0.66, 0.66, 0.65], TP3 = [0.5, 0.5, 0.49];
    b.mirrored((s) => {
        // applique plates over the flank slab
        b.set(TP3, 1);
        b.hull([[-3.3, 5.6], [-0.5, 5.6], [-0.3, 6.2], [-0.5, 7.75], [-3.1, 7.75], [-3.5, 6.2]], 0.16, 0.16, s * 3.9);
        b.hull([[0.1, 5.6], [2.7, 5.6], [2.95, 6.2], [2.8, 7.75], [0.3, 7.75], [-0.1, 6.2]], 0.16, 0.16, s * 3.9);
        b.set(GOLD, 0);
        b.box(-1.8, 7.82, s * 3.9, 1.3, 0.07, 0.19);
        b.box(1.55, 7.82, s * 3.9, 1.25, 0.07, 0.19);
        G2(() => {
            const z = s * 4.06;
            b.set(GUN, 0);
            for (const [x0, x1] of [[-3.1, -0.6], [0.3, 2.7]]) {
                bolts(b, [x0, 7.55, z], [x1, 7.55, z], 5, [0, 0, s], 0.07);
                bolts(b, [x0, 5.8, z], [x1, 5.8, z], 5, [0, 0, s], 0.07);
            }
            chevrons(b, qz(z, -2.9, -0.9, 6.1, 6.45, s), 4);
            b.set([1, 1, 1], 2);
            decal(b, qz(z, 0.5, 2.5, 6.6, 6.78, s), 0.02);
            markings(b, qz(z, -2.7, -1.5, 6.9, 7.35, s));
        });
    });
    // pauldrons over the hip housings
    for (const [x, , hz] of w1_walker_ts_1.WALKER.hips) {
        const sz = Math.sign(hz);
        b.set(TP1);
        b.hull([[x - 1.75, 8.3], [x + 1.75, 8.3], [x + 1.4, 9.4], [x - 1.4, 9.4]], 0.95, 0.55, sz * 3.55);
        b.set(GOLD, 0);
        b.box(x, 9.43, sz * 4.0, 1.4, 0.06, 0.12);
        G2(() => {
            b.set(AMBER, 4);
            b.box(x, 8.42, sz * 4.5, 1.2, 0.05, 0.02);
            b.set(TP3, 1);
            panel(b, qy(9.4, x - 1.1, x + 1.1, sz * 3.15, sz * 3.95, 1), 0.06, 0.12);
        });
    }
    // brow plate over the nose, keel under the belly
    b.set(TP1);
    b.hull([[6.6, 7.4], [7.15, 7.25], [7.3, 7.5], [6.9, 8.1], [6.6, 8.15]], 2.75, 2.5);
    b.set(GOLD, 0);
    b.box(7.24, 7.4, 0, 0.07, 0.1, 2.55);
    b.set(DKH);
    b.hull([[-4.8, 4.5], [3.8, 4.5], [4.5, 5.02], [-5.5, 5.02]], 1.5, 2.45);
    G2(() => {
        b.set(HAZARD, 0);
        b.mirrored((s) => seam(b, [-4.6, 4.6, s * 1.68], [3.7, 4.6, s * 1.68], [0, -0.88, s * 0.48], 0.14, 0.02));
    });
    // shoulder cannon pod on the turret (part 1): a pylon off the turret's right cheek, the pod, the cannon
    {
        const P = TITAN_POD;
        b.part = 1;
        b.set(DARK, 0, 1);
        b.box(-0.2, 10.15, 2.35, 0.75, 0.32, 0.6);
        b.set(TP1, 1, 1);
        b.hull([[-1.9, P.y - 0.72], [1.7, P.y - 0.72], [2.1, P.y - 0.4], [2.1, P.y + 0.42], [1.7, P.y + 0.7], [-1.9, P.y + 0.7]], 0.8, 0.72, P.z);
        b.set(TP3, 1, 1);
        b.box(-1.2, P.y + 0.82, P.z, 0.55, 0.14, 0.5); // ammunition feed cover
        gunCannon(b, 2.1, P.tip, P.y, P.z, 0.3);
        b.set(GOLD, 0, 1);
        b.box(-0.1, P.y + 0.72, P.z + 0.7, 1.7, 0.05, 0.08);
        // left cheek: a spaced armour slab on stand-offs
        b.set(TP3, 1, 1);
        b.hull([[-1.5, 9.5], [1.3, 9.5], [1.6, 9.9], [1.2, 10.7], [-1.5, 10.7]], 0.14, 0.14, -2.5);
        b.set(DARK, 0, 1);
        b.box(-0.2, 10.1, -2.2, 0.6, 0.25, 0.25);
        b.set(GOLD, 0, 1);
        b.box(-0.15, 10.74, -2.5, 1.3, 0.05, 0.17);
        // crest: twin swept fins on the turret roof, a sensor bar between them
        b.mirrored((s) => {
            b.set(TP1, 1, 1);
            b.hull([[-2.9, 10.3], [-1.0, 10.7], [-1.9, 12.3], [-3.3, 13.0]], 0.13, 0.08, s * 1.4); // designer 30 Nov: moved out (z 1.1) to flank the artillery battery
            b.set(GOLD, 0, 1);
            b.hull([[-3.36, 13.1], [-3.2, 12.6], [-1.95, 12.2], [-1.8, 12.42]], 0.11, 0.11, s * 1.4);
        });
        b.set(DARK, 0, 1);
        b.box(-3.05, 12.5, 0, 0.12, 0.12, 1.35); // designer 30 Nov: behind and above the battery's hopper (was x -2.5, y 11.6)
        b.set(CORE, 4, 1);
        b.box(-3.05, 12.5, 0, 0.14, 0.06, 0.8);
        G2(() => {
            b.set([1, 1, 1], 2, 1);
            decal(b, qz(P.z + 0.78, -1.6, 1.3, P.y + 0.2, P.y + 0.36, 1), 0.03);
            grille(b, qx(-1.9, P.z - 0.55, P.z + 0.55, P.y - 0.45, P.y + 0.45, -1), 4);
            b.set(GUN, 0, 1);
            bolts(b, [-1.7, P.y - 0.4, P.z + 0.8], [1.5, P.y - 0.4, P.z + 0.8], 6, [0, 0, 1], 0.06);
            b.set(GLASS, 0, 1);
            b.box(1.2, P.y + 0.8, P.z, 0.25, 0.12, 0.2); // gunner's sight
        });
        b.part = 0;
    }
    // the reactor on the back: a mounting plate, a caged self-lit core between two armoured caps, radiators
    {
        const X = -9.4, Y0 = 5.35, Y1 = 8.45;
        b.set(DARK, 0);
        b.box(-7.72, 6.85, 0, 0.24, 1.3, 2.4);
        b.mirrored((s) => b.box(-8.3, 6.9, s * 0.9, 0.5, 1.2, 0.16)); // web plates
        b.set(GUN, 0);
        b.box(-8.4, Y0 + 0.28, 0, 0.6, 0.24, 1.2);
        b.box(-8.4, Y1 - 0.28, 0, 0.6, 0.24, 1.2);
        b.set(TP1);
        b.cyl(X, Y0, 0, 1.15, 1.6, 0.55, 8, "y", true, Math.PI / 8);
        b.cyl(X, Y1 - 0.55, 0, 1.6, 1.15, 0.55, 8, "y", true, Math.PI / 8);
        b.set(CORE, 4);
        b.cyl(X, Y0 + 0.55, 0, 1.2, 1.2, Y1 - Y0 - 1.1, 8, "y", false, Math.PI / 8);
        b.set(STEEL, 0);
        objRing(b, X, (Y0 + Y1) / 2 - 0.14, 0, 1.56, 1.2, 0.28, 8, Math.PI / 8);
        for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s2 = Math.sin(a);
            b.set(DKH);
            b.box(X + c * 1.38, (Y0 + Y1) / 2, s2 * 1.38, 0.17, (Y1 - Y0) / 2 - 0.5, 0.17); // cage ribs
        }
        b.set(STEEL, 0);
        b.cyl(X, Y1, 0, 0.6, 0.5, 0.3, 8, "y", false, Math.PI / 8);
        b.set(CORE2, 4);
        b.disc(X, Y1 + 0.3, 0, 0.5, 8, "y", 1, Math.PI / 8);
        b.mirrored((s) => {
            b.set(STEEL, 0);
            b.box(X + 0.1, 6.9, s * 2.15, 0.8, 1.0, 0.14); // radiator
            b.box(X + 0.1, 6.9, s * 1.8, 0.22, 0.22, 0.3);
            rod(b, [X + 0.3, Y1 - 0.2, s * 0.9], [-7.0, 8.75, s * 1.3], 0.13, 5); // coolant line to the hull
            G2(() => {
                b.set(CORE, 4);
                for (const y of [6.3, 6.9, 7.5])
                    b.box(X + 0.1, y, s * 2.3, 0.62, 0.07, 0.015);
            });
        });
        G2(() => {
            b.set(HAZARD, 0);
            b.cyl(X, Y1 - 0.2, 0, 1.36, 1.27, 0.12, 8, "y", false, Math.PI / 8);
        });
    }
    for (let i = 1; i < b.d.length; i += VF)
        b.d[i] += RISE;
    for (let i = 0; i < src.verts.length; i += VF) { // the Strider's hull, its team-tinted paint (material 1) darkened
        const k = src.verts[i + 10] > 0.5 && src.verts[i + 10] < 1.5 ? TDARK : 1;
        for (let j = 0; j < VF; j++)
            b.d.push(j >= 6 && j <= 8 ? src.verts[i + j] * k : src.verts[i + j]);
    }
    return b.build([SG.px, SG.py + RISE, 0], w1_walker_ts_1.WALKER.stance, 0, 0.9);
}
// ==== OBJ-END
/** Which mesh a data type uses: a few named ids, then the armour class. */
function kindFor(typeId, armourClass, structure) {
    const named = new Map([
        ["dart", "scout"], ["salvo", "rockettank"], ["hammer", "artillery"], ["flak", "flak"], ["strider", "siege"], ["harvester", "economy"], ["hauler", "hauler"], ["constructor", "constructor"], ["forward-base-vehicle", "fbv"], // P3: own shapes
        ["gun-tower", "tower"], ["missile-battery", "battery"], ["relay-tower", "mast"],
        ["silo", "silo"], ["gas-extractor", "extractor"], ["gas-tank", "gastank"], ["reactor", "reactor"],
        // C6 item 7
        ["command-core", "core"], ["barracks", "barracks"], ["foundry", "factory"], ["armoury", "armoury"], ["tech-lab", "techlab"], ["refinery", "refinery"],
        ["air-pad", "pad"], ["launch-pad-uplink", "uplink"], ["mass-driver", "massdriver"], ["shield-projector", "dome"], ["repair-bay", "bay"], ["field-depot", "depot"],
        ["carrier", "carrier"], ["mule", "dropship"],
        // C9: fix-qa2 point structures
        ["control-node", "node"], ["bunker", "bunker"], ["barricade", "wall"],
        ["drop-pod-sentry", "droppod"], // ruling 130
        ["resupply-station", "rrstation"], // designer 21 Nov: Repair & Resupply call-down
        ["flak-turret-pod", "aapod"], ["shield-pod", "shieldpod"], // designer 21 Nov: Flak turret, Shield barrier projector
        ["fb-turret", "fbturret"], ["fb-barricade", "fbwall"], // ruling 132
        ["mech", "mech"], // Frontline: the bipedal mech
        ["gunship", "gunship"], // Frontline: the rocket gunship
        ["factory", "tankworks"], // Frontline: the Factory (tank works); NOT the kind "factory", which is the Foundry's mesh
        ["bulwark", "bulwark"], // Frontline: the super-heavy twin-cannon tank
        ["skimmer", "skimmer"], ["kestrel", "kestrel"], // Frontline: the canopied hover bike, the interceptor / recon jet
    ]);
    const n = named.get(typeId);
    if (n)
        return n;
    if (structure)
        return "structure";
    switch (armourClass) {
        case "bike": return "bike";
        case "light": return "light";
        case "medium": return "medium";
        case "heavy": return "heavy";
        case "air": return "air";
        case "infantry": return "infantry";
        default: return "medium";
    }
}
// ---------------------------------------------------------------- props and effects
// ---------------------------------------------------------------- edges (command view wireframe)
/**
 * Edge geometry for the tactical display: every edge is expanded into a quad
 * of 6 vertices, each carrying both endpoints so the vertex shader can build a
 * constant-pixel-width line in screen space.
 * Vertex layout (EDGE_FLOATS): A xyz, B xyz, t (0 at A, 1 at B), side (-1/+1), part, bright.
 */
exports.EDGE_FLOATS = 10;
/**
 * Real mesh edges, deduplicated: triangles are welded by quantised position
 * (and part, so turret edges rotate with the turret); an edge is kept if it
 * borders one triangle (open edge) or if its triangles are not coplanar.
 * Fan diagonals of flat polygons (chamfered hull sides, box faces, cylinder
 * caps) have two coplanar neighbours and are dropped. `crease` is the cosine
 * above which two face normals count as coplanar.
 */
function buildEdges(mesh, crease = 0.996) {
    const v = mesh.verts, F = exports.VERTEX_FLOATS;
    const q = (x) => Math.round(x * 2000);
    const key = (i) => `${q(v[i * F])},${q(v[i * F + 1])},${q(v[i * F + 2])},${v[i * F + 9]}`;
    const edges = new Map();
    for (let t = 0; t + 2 < mesh.count; t += 3) {
        const ks = [key(t), key(t + 1), key(t + 2)];
        const nx = v[t * F + 3], ny = v[t * F + 4], nz = v[t * F + 5], mat = v[t * F + 10];
        const bright = mat > 2.5 ? 0.5 : mat > 1.5 ? 1 : 0;
        for (let e = 0; e < 3; e++) {
            const i = t + e, j = t + ((e + 1) % 3);
            const ki = ks[e], kj = ks[(e + 1) % 3];
            if (ki === kj)
                continue;
            const k = ki < kj ? `${ki}|${kj}` : `${kj}|${ki}`;
            let r = edges.get(k);
            if (!r) {
                r = { a: i, b: j, n: [], bright: 0 };
                edges.set(k, r);
            }
            r.n.push(nx, ny, nz);
            r.bright = Math.max(r.bright, bright);
        }
    }
    const out = [];
    let n = 0;
    for (const r of edges.values()) {
        let keep = r.n.length === 3; // one face: open edge
        for (let f = 3; f < r.n.length && !keep; f += 3)
            if (r.n[0] * r.n[f] + r.n[1] * r.n[f + 1] + r.n[2] * r.n[f + 2] < crease)
                keep = true;
        if (!keep)
            continue;
        const A = [v[r.a * F], v[r.a * F + 1], v[r.a * F + 2]], B = [v[r.b * F], v[r.b * F + 1], v[r.b * F + 2]], part = v[r.a * F + 9];
        for (const [t, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]])
            out.push(A[0], A[1], A[2], B[0], B[1], B[2], t, s, part, r.bright);
        n++;
    }
    return { verts: new Float32Array(out), count: out.length / exports.EDGE_FLOATS, edges: n };
}
/** Unit circle in the xz plane as edges (explosion rings). */
function circleEdges(segments = 40) {
    const out = [];
    for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2, a1 = ((i + 1) / segments) * Math.PI * 2;
        const A = [Math.cos(a0), 0, Math.sin(a0)], B = [Math.cos(a1), 0, Math.sin(a1)];
        for (const [t, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]])
            out.push(A[0], A[1], A[2], B[0], B[1], B[2], t, s, 0, 0);
    }
    return { verts: new Float32Array(out), count: out.length / exports.EDGE_FLOATS, edges: segments };
}
function puffMesh() { const b = new MeshBuilder(); b.set([1, 1, 1], 0); b.ball(0, 0, 0, 1, 1); return b.build([0, 0, 0], 0, 0); }
function ringMesh() {
    const b = new MeshBuilder();
    b.set([1, 1, 1], 2);
    const n = 32;
    for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const p = (r, a) => [Math.cos(a) * r, 0, Math.sin(a) * r];
        b.poly([p(0.86, a0), p(0.86, a1), p(1, a1), p(1, a0)], [0, -1, 0]);
    }
    return b.build([0, 0, 0], 0, 0);
}
const TT = (px, py, r, h, L) => [px + r * 1.3 + L * 1.12, py + h * 0.55, 0]; // tankTurret barrel tip
exports.MUZZLES = {
    fbturret: [{ pts: [[2.72, exports.FBT.gunY - 0.12, 0.88], [2.72, exports.FBT.gunY - 0.12, -0.88]], turret: true }, { pts: [[4.1, exports.FBT.gunY, 0]], turret: true }], fbwall: [], // ruling 132; designer 21 Nov: machine guns, cannon
    rrstation: [], shieldpod: [],
    objlaser: [{ pts: [[0, 16, 0]], turret: false }], objcloak: [], objboost: [], outpost: [], outflag: [], outpost2: [], outpost3: [], outpost4: [], // map objectives: the uplink's emitter tip
    objmortar: [{ pts: OBJ_MORTAR_TIPS, turret: true }], // the twin tubes' ends (the turntable facing +x)
    objtitan: [{ pts: [TT(SG.px, SG.py, SG.r, SG.h, SG.L)], turret: true }, { pts: CHIN, turret: false }, { pts: ARTY_TIPS, turret: true }], // the Titan: the Strider's own muzzles (the shoulder cannon's tip: TITAN_POD_TIP)
    titan: [{ pts: [TT(SG.px, SG.py, SG.r, SG.h, SG.L)], turret: true }, { pts: CHIN, turret: false }, { pts: ARTY_TIPS, turret: true }],
    aapod: [{ pts: [[3.3, 4.9, 0.32], [3.3, 4.9, -0.32]], turret: true }], // designer 21 Nov: twin flak barrels (keep in step with buildings.json flak-turret-pod muzzles)
    droppod: [{ pts: [[exports.DP.gunTip, exports.DP.gunY, exports.DP.gunZ], [exports.DP.gunTip, exports.DP.gunY, -exports.DP.gunZ]], turret: true }, { pts: [[2.98, 5.12, exports.DP.podZ]], turret: true }], // ruling 130: twin guns; designer 21 Nov: a cannon (was 4 rocket tubes)
    bike: [{ pts: [[2.3, 0.45, 0.42], [2.3, 0.45, -0.42]], turret: false }, { pts: [[0.45, 1.4, 0]], turret: false }],
    bikewreck: [], // wrecks: never fire
    mech: [{ pts: [[3.6, 7.4, 2.45], [3.6, 7.4, 2.75]], turret: false }, { pts: [[1.05, 10.05, 2.3], [1.05, 10.55, -2.3], [1.05, 10.05, -1.95], [1.05, 10.55, 2.65]], turret: false }, { pts: [[3.1, 7.45, -2.6]], turret: false }], // Frontline: autocannon, shoulder missile pods
    gunship: [{ pts: [[4.55, 0.25, 0.35], [4.55, 0.25, -0.35]], turret: false }, { pts: [[-0.85, 0.9, 2.1], [-0.85, 0.9, -2.1]], turret: false }, { pts: [[0.65, 1.0, 1.85]], turret: false }, { pts: [[0.65, 1.0, -1.85]], turret: false }], // Frontline: twin MGs, door miniguns
    scout: [{ pts: [[2.95, 0.95, 0.32], [2.95, 0.95, -0.32]], turret: false }, { pts: [[1.55, 1.55, 0]], turret: false }], // ruling 108: twin minigun, Shadower rail
    skimmer: [{ pts: [[SK_GUN.x, SK_GUN.y, SK_GUN.z], [SK_GUN.x, SK_GUN.y, -SK_GUN.z]], turret: false }], // Frontline: the twin chin guns
    bulwark: [{ pts: [[BW.tip, BW.gy, BW.gz], [BW.tip, BW.gy, -BW.gz]], turret: true }, { pts: [BW_AC], turret: true }], // Frontline: the twin cannons (left / right barrel tips), the gunner's cupola autocannon
    kestrel: [{ pts: [[KS_MSL.tip, KS_MSL.y, KS_MSL.z], [KS_MSL.tip, KS_MSL.y, -KS_MSL.z]], turret: false }, { pts: [KS_GUN], turret: false }], // Frontline: the outer underwing missiles, the nose cannon
    rockettank: [{ pts: [[1.75, 2.75, 1.0], [1.75, 2.75, -1.0]], turret: true }, { pts: [[2.55, 2.3, 0]], turret: true }], // ruling 108: twin missile pods, coaxial minigun
    light: [{ pts: [TT(0.1, 1.28, 1.05, 0.62, 2.8)], turret: true }, { pts: [[4.44, 1.41, 0]], turret: true }], // F2: Lancer laser cannon, rapid laser (coaxial)
    medium: [{ pts: [TT(0.3, 1.45, 1.3, 0.72, 3.2)], turret: true }, { pts: [[0.2, 2.35, 0]], turret: true }],
    artillery: [{ pts: [[1.4, 2.0, 0]], turret: true }, { pts: [[2.29, 5.19, 0]], turret: true }],
    flak: [{ pts: [[3.24, 3.91, 0.62], [3.24, 3.91, -0.62]], turret: true }],
    heavy: [{ pts: [TT(0, 1.85, 1.75, 0.95, 4.6)], turret: true }, { pts: [[1.2, 3.02, 0.7]], turret: true }, { pts: [[1.2, 3.02, 0.7]], turret: true }],
    siege: [{ pts: [TT(SG.px, SG.py, SG.r, SG.h, SG.L)], turret: true }, { pts: CHIN, turret: false }, { pts: ARTY_TIPS, turret: true }], // designer 30 Nov: heavy cannon (the big barrel), chin guns, artillery (where the AA was)
    air: [{ pts: [[1.8, 0.45, 2.3], [1.8, 0.45, -2.3]], turret: false }, { pts: [[4.5, 0.0, 0]], turret: true }, { pts: [[0.0, 0.6, 0.95], [0.0, 0.6, -0.95]], turret: false }],
    infantry: [{ pts: [[0.9, 1.16, 0.14]], turret: false }],
    economy: [{ pts: [[4.5, 1.05, 0]], turret: true }],
    hauler: [{ pts: [[3.7, 0.6, 0]], turret: false }], constructor: [{ pts: [[4.5, 1.05, 0]], turret: true }], fbv: [{ pts: [[3.7, 0.6, 0]], turret: false }],
    structure: [{ pts: [[0, 6.2, 0]], turret: false }],
    tower: [{ pts: [[3.72, 9.0, 1.85], [3.72, 9.0, -1.85]], turret: true }, { pts: [[5.63, 9.3, 0]], turret: true }], // designer 21 Nov: twin machine guns (LMB when manned), cannon (RMB)
    mast: [{ pts: [[0, 13, 0]], turret: false }],
    silo: [{ pts: [[0, 9, 0]], turret: false }], extractor: [{ pts: [[0, 10, 0]], turret: false }], gastank: [{ pts: [[0, 8, 0]], turret: false }],
    battery: [{ pts: [[1.7, 4.75, -0.82], [1.7, 4.75, 0.82], [1.7, 5.5, -0.82], [1.7, 5.5, 0.82], [1.7, 4.75, 0], [1.7, 5.5, 0]], turret: true }],
    reactor: [{ pts: [[-1.5, 8, 0]], turret: false }],
    core: [{ pts: [[0, 9, 0]], turret: false }], factory: [{ pts: [[0, 6.5, 0]], turret: false }], tankworks: [{ pts: [[0, 6.5, 0]], turret: false }], pad: [{ pts: [[0, 2, 0]], turret: false }],
    dome: [{ pts: [[0, 5.6, 0]], turret: false }], bay: [{ pts: [[0, 6, 0]], turret: false }],
    carrier: [{ pts: [[2.4, 2.6, 0]], turret: true }], dropship: [{ pts: [[3.8, 0.6, 0]], turret: false }],
    barracks: [{ pts: [[0, 4.5, 0]], turret: false }], armoury: [{ pts: [[0, 5.6, 0]], turret: false }], techlab: [{ pts: [[0, 6, 0]], turret: false }], refinery: [{ pts: [[0, 8, 0]], turret: false }],
    uplink: [{ pts: [[-10.6, 10, 0]], turret: false }], massdriver: [{ pts: [[9.6, 7.4, 0]], turret: false }], depot: [{ pts: [[0, 4, 0]], turret: false }],
    sleg: [], // W1: a Strider leg (never fires)
    mleg: [], // Frontline: a mech leg
    mechb: [{ pts: [[3.6, 7.4, 2.45], [3.6, 7.4, 2.75]], turret: false }, { pts: [[1.05, 10.05, 2.3], [1.05, 10.55, -2.3], [1.05, 10.05, -1.95], [1.05, 10.55, 2.65]], turret: false }, { pts: [[3.1, 7.45, -2.6]], turret: false }], mlegb: [], // designer 30 Nov: the gun platform mech (the same points as mech)
    flpod: [], flcrate: [], fldrop: [], fldropwall: [], fldropbase: [], flrocket: [], // Frontline: the call-down pod, its containers, the vehicle drop crate
    bgun0: [{ pts: [[4.6, 4.3, 0]], turret: true }], bgun1: [{ pts: [[4.2, 4.4, 2.2]], turret: true }], bgun2: [{ pts: [[3.6, 4.6, -2.2]], turret: true }],
    node: [{ pts: [[4.8, 9.3, 0.5], [4.8, 9.3, -0.5]], turret: true }], bunker: [{ pts: [[4.6, 4.3, 0]], turret: true }, { pts: [[4.2, 4.4, 2.2]], turret: true }, { pts: [[3.6, 4.77, -2.2], [3.6, 4.43, -2.2]], turret: true }], wall: [{ pts: [[0, 2.6, 0]], turret: false }],
};
/** Mule (air kind, dropship): chin gun on the nose turret, then the two door guns. */
exports.MULE_MUZZLES = [{ pts: [[4.5, 0.0, 0]], turret: true }, { pts: [[0.0, 0.6, 0.95]], turret: false }, { pts: [[0.0, 0.6, -0.95]], turret: false }];
// ---------------------------------------------------------------- decorative props (client slice 2): no collision in the sim
/** Faceted dome for shield flashes (icosahedron, subdivided once). */
function shieldMesh() { const b = new MeshBuilder(); b.set([1, 1, 1], 0); b.ball(0, 0, 0, 1, 1); return b.build([0, 0, 0], 0, 0); }
/**
 * Where each kind's driver (and a gunner where it has one) is DRAWN, model space (x forward, y up from the model
 * origin, before the kind's hover): the centre of the cupola / canopy / rider. Slice 3b: the sim's driver hit zones
 * (constants.crew.pilotHitZone) were placed on these points; the debug overlay (O) draws both and the smoke test
 * reports the gap per type.
 */
exports.COCKPITS = {
    bike: { driver: [-0.1, 1.45, 0] },
    bikewreck: { driver: null },
    scout: { driver: [0.1, 2.0, 0] }, // ruling 108: the canopy, on the light-class driver zone
    bulwark: { driver: [BW.px, BW.top + CUPOLA_H / 2, 0] }, // Frontline: the cupola on the turret pivot (as the Bastion)
    skimmer: { driver: SK_EYE }, kestrel: { driver: KS_EYE }, // Frontline: the eye inside the canopy
    rockettank: { driver: [0.2, 2.45 + CUPOLA_H / 2, 0] },
    light: { driver: [0.1, 1.28 + 0.62 + CUPOLA_H / 2, 0] },
    medium: { driver: [0.3, 1.45 + 0.72 + CUPOLA_H / 2, 0] },
    artillery: { driver: [0.3, 1.95 + CUPOLA_H / 2, 0] },
    flak: { driver: [0.3, 1.9, 0] },
    heavy: { driver: [0.0, 1.85 + 0.95 + CUPOLA_H / 2, 0] },
    siege: { driver: [6.9, 5.6, 0] }, titan: { driver: [6.9, 5.6, 0] }, objtitan: { driver: [6.9, 5.6, 0] }, // the Titan: the Strider's seat // W2: in the head module behind its vision slit, on the data's driver zone
    air: { driver: [2.2, 1.22, 0] },
    infantry: { driver: null },
    economy: { driver: [0.3, 2.3, 0] }, // C8: raised cab at the data's driver zone
    hauler: { driver: [0.3, 2.3, 0] }, constructor: { driver: [0.3, 2.3, 0] }, fbv: { driver: [0.3, 2.3, 0] }, // P3: the same cab
    structure: { driver: null }, tower: { driver: null }, mast: { driver: null },
    silo: { driver: null }, extractor: { driver: null }, gastank: { driver: null }, battery: { driver: null }, reactor: { driver: null },
    core: { driver: null }, factory: { driver: null }, tankworks: { driver: null }, pad: { driver: null }, dome: { driver: null }, bay: { driver: null },
    node: { driver: null }, bunker: { driver: null }, wall: { driver: null }, bgun0: { driver: null }, bgun1: { driver: null }, bgun2: { driver: null }, sleg: { driver: null }, mleg: { driver: null }, mlegb: { driver: null }, flpod: { driver: null }, flrocket: { driver: null }, flcrate: { driver: null },
    barracks: { driver: null }, armoury: { driver: null }, techlab: { driver: null }, refinery: { driver: null }, uplink: { driver: null }, massdriver: { driver: null }, depot: { driver: null },
    carrier: { driver: [0.15, 2.9 + CUPOLA_H / 2, 0] }, // C8: roof cupola at the data's driver zone
    dropship: { driver: [2.8, 1.7, 0] },
    droppod: { driver: null }, rrstation: { driver: null }, aapod: { driver: null }, shieldpod: { driver: null }, fbturret: { driver: null }, fbwall: { driver: null },
};
// ---------------------------------------------------------------- first-person viewmodels (slice 3b, item 13)
/**
 * Weapons held in first person, in camera space metres: +x along the barrel, +y up, +z right; origin at the rear of
 * the receiver. Drawn by Renderer.drawViewModel with their own projection and depth range. VIEWMODEL_AXIS gives the
 * rear and muzzle x of each (the on-screen share of the weapon is measured along it).
 */
const VM_DARK = [0.36, 0.37, 0.36], VM_STEEL = [0.68, 0.7, 0.7], VM_OLIVE = [0.66, 0.7, 0.5], VM_TAN = [0.86, 0.76, 0.55];
exports.VIEWMODEL_AXIS = { "vm-carbine": [-0.3, 0.5], "vm-rifle": [-0.36, 0.76], "vm-torch": [-0.25, 0.36], "vm-build": [-0.17, 0.23], "vm-beacon": [-0.02, 0.02], "vm-beacon-supply": [-0.02, 0.02], "vm-beacon-defensive": [-0.02, 0.02], "vm-beacon-recon": [-0.02, 0.02], "vm-beacon-orbital": [-0.02, 0.02], "vm-beacon-air": [-0.02, 0.02], "vm-tube": [-0.42, 0.62], "vm-lance": [-0.3, 0.6], "vm-amr": [-0.4, 0.86], "vm-lcannon": [-0.27, 0.23] };
function vmCarbine() {
    const b = new MeshBuilder();
    b.set(VM_DARK, 0);
    b.hull([[-0.3, -0.07], [-0.08, -0.03], [-0.08, 0.04], [-0.3, 0.03]], 0.022, 0.02); // stock
    b.set(VM_OLIVE, 0);
    b.box(0.07, 0.01, 0, 0.15, 0.042, 0.03); // receiver
    b.set(VM_DARK, 0);
    b.box(0.06, 0.056, 0, 0.13, 0.006, 0.012); // top rail
    b.set(VM_DARK, 0);
    b.box(0.05, 0.075, 0, 0.03, 0.016, 0.018); // red-dot housing
    b.set([1, 1, 1], 2);
    b.box(0.081, 0.077, 0, 0.002, 0.009, 0.011); // lit lens
    b.set(VM_DARK, 0);
    b.hull([[0.04, -0.03], [0.1, -0.03], [0.085, -0.13], [0.035, -0.12]], 0.016, 0.014); // box magazine
    b.set(VM_OLIVE, 0);
    b.cyl(0.22, 0.012, 0, 0.026, 0.024, 0.2, 8, "x"); // handguard
    b.set(VM_DARK, 0);
    b.box(0.32, 0.037, 0, 0.1, 0.004, 0.008); // top rail on the handguard
    b.set(VM_DARK, 0);
    b.box(0.32, -0.04, 0, 0.018, 0.035, 0.014); // fore-grip
    b.set(VM_STEEL, 0);
    b.cyl(0.42, 0.012, 0, 0.01, 0.01, 0.06, 6, "x"); // barrel
    b.set(VM_DARK, 0);
    b.cyl(0.48, 0.012, 0, 0.016, 0.016, 0.02, 6, "x"); // flash hider
    return b.build([0, 0, 0], 0, 0);
}
function vmRifle() {
    const b = new MeshBuilder();
    b.set(VM_TAN, 0);
    b.hull([[-0.36, -0.08], [-0.06, -0.04], [-0.06, 0.03], [-0.36, 0.035]], 0.022, 0.02); // stock
    b.set(VM_TAN, 0);
    b.box(0.07, 0.0, 0, 0.13, 0.038, 0.028); // receiver
    b.set(VM_DARK, 0);
    b.cyl(-0.06, 0.07, 0, 0.016, 0.016, 0.21, 10, "x"); // scope tube
    b.set(VM_DARK, 0);
    b.cyl(0.15, 0.07, 0, 0.016, 0.022, 0.04, 10, "x"); // objective bell
    b.set([1, 1, 1], 2);
    b.cyl(0.19, 0.07, 0, 0.019, 0.019, 0.003, 10, "x"); // lit lens
    b.mirrored((s) => { b.set(VM_DARK, 0); b.box(0.0 + (s > 0 ? 0.1 : 0), 0.048, 0, 0.01, 0.012, 0.012); }); // scope rings
    b.set(VM_TAN, 0);
    b.hull([[0.2, -0.035], [0.46, -0.02], [0.46, 0.022], [0.2, 0.03]], 0.022, 0.018); // slim fore-end
    b.set(VM_STEEL, 0);
    b.cyl(0.2, 0.006, 0, 0.013, 0.011, 0.52, 8, "x"); // long barrel
    b.set(VM_DARK, 0);
    b.cyl(0.72, 0.006, 0, 0.02, 0.02, 0.045, 8, "x"); // muzzle brake
    b.set(VM_DARK, 0);
    b.box(0.06, -0.05, 0, 0.02, 0.025, 0.012); // bolt-action magazine (small)
    return b.build([0, 0, 0], 0, 0);
}
function vmTorch() {
    const b = new MeshBuilder();
    b.set([0.8, 0.64, 0.17], 0);
    b.cyl(-0.25, 0, 0, 0.045, 0.045, 0.38, 10, "x"); // body
    b.set(VM_DARK, 0);
    b.box(-0.05, -0.065, 0, 0.06, 0.03, 0.03); // fuel cell
    b.set(VM_STEEL, 0);
    b.cyl(0.13, 0, 0, 0.03, 0.014, 0.23, 8, "x"); // nozzle
    return b.build([0, 0, 0], 0, 0);
}
/** C4 build tool (BACKLOG 36): a grip, a slate with a glowing screen and a short projector emitter with a lit tip. */
function vmBuild() {
    const b = new MeshBuilder();
    b.set(VM_DARK, 0);
    b.box(-0.12, -0.045, 0, 0.05, 0.03, 0.022); // grip
    b.set(VM_OLIVE, 0);
    b.box(0.0, 0.0, 0, 0.11, 0.026, 0.05); // slate body
    b.set([0.45, 1, 0.9], 2);
    b.box(-0.01, 0.028, 0, 0.08, 0.002, 0.038); // screen
    b.set(VM_DARK, 0);
    b.mirrored((s) => b.box(0.0, 0.03, s * 0.044, 0.09, 0.004, 0.004)); // screen bezel
    b.set(VM_STEEL, 0);
    b.cyl(0.11, 0.0, 0, 0.02, 0.012, 0.1, 8, "x"); // projector emitter
    b.set([1, 1, 1], 2);
    b.cyl(0.21, 0.0, 0, 0.013, 0.013, 0.006, 8, "x"); // lit tip
    return b.build([0, 0, 0], 0, 0);
}
/** C5 call beacon held in the hand: a dark cylinder with a ribbed amber band and a glowing tip (the light pillar's source). */
function vmBeacon(col = [1, 0.7, 0.2]) {
    // ruling 128: the call beacon held upright in the hand: a dark grip cylinder, two lit bands in the call's colour
    // (material 4, pulsing) and a blinking lamp on top (material 5)
    const b = new MeshBuilder(), hi = [Math.min(1, col[0] * 0.6 + 0.4), Math.min(1, col[1] * 0.6 + 0.4), Math.min(1, col[2] * 0.6 + 0.4)];
    b.set(VM_DARK, 0);
    b.cyl(0, -0.07, 0, 0.022, 0.022, 0.12, 14, "y"); // body
    b.set(VM_STEEL, 0);
    b.cyl(0, -0.075, 0, 0.024, 0.024, 0.012, 14, "y"); // base ring
    b.set(col, 4);
    b.cyl(0, -0.03, 0, 0.0235, 0.0235, 0.012, 14, "y"); // lit band
    b.set(col, 4);
    b.cyl(0, 0.0, 0, 0.0235, 0.0235, 0.006, 14, "y"); // second band
    b.set(VM_STEEL, 0);
    b.cyl(0, 0.05, 0, 0.02, 0.016, 0.02, 12, "y"); // cap
    b.set(hi, 5);
    b.cyl(0, 0.07, 0, 0.014, 0.006, 0.025, 12, "y"); // lamp
    return b.build([0, 0, 0], 0, 0);
}
/** Muzzle flash / torch flame: glowing cones at the muzzle (drawn for a moment after a shot, or while repairing). */
function vmFlash() {
    const b = new MeshBuilder();
    b.set([1, 0.85, 0.5], 2);
    b.cyl(0.005, 0, 0, 0.011, 0.001, 0.07, 5, "x", true, 0.3);
    b.set([1, 1, 1], 2);
    b.mirrored((s) => b.box(0.012, 0, s * 0.008, 0.008, 0.002, 0.006)); // side vents of the flash
    return b.build([0, 0, 0], 0, 0);
}
/** F3: the heavy weapon pod's weapons in the hand. Rocket tube: a fat olive launch tube on the shoulder with a sight box,
 * grip and a dark muzzle ring with a lit warhead tip inside. */
function vmTube() {
    const b = new MeshBuilder();
    b.set(VM_OLIVE, 0);
    b.cyl(-0.42, 0.02, 0, 0.055, 0.055, 1.0, 12, "x"); // launch tube
    b.set(VM_DARK, 0);
    b.cyl(-0.44, 0.02, 0, 0.065, 0.06, 0.06, 12, "x");
    b.cyl(0.54, 0.02, 0, 0.062, 0.066, 0.08, 12, "x"); // venturi and muzzle ring
    b.set(VM_DARK, 0);
    b.cyl(-0.1, 0.02, 0, 0.06, 0.06, 0.04, 12, "x");
    b.cyl(0.25, 0.02, 0, 0.06, 0.06, 0.04, 12, "x"); // bands
    b.set([1, 0.55, 0.2], 2);
    b.disc(0.6, 0.02, 0, 0.03, 8, "x", 1); // the warhead inside, lit
    b.set(VM_DARK, 0);
    b.box(0.1, 0.1, -0.045, 0.06, 0.025, 0.02); // sight box
    b.set([1, 1, 1], 2);
    b.box(0.161, 0.1, -0.045, 0.002, 0.012, 0.012); // sight lens
    b.set(VM_DARK, 0);
    b.box(0.05, -0.06, 0, 0.02, 0.045, 0.015);
    b.box(0.22, -0.055, 0, 0.018, 0.04, 0.014); // grip, fore-grip
    b.set([1, 0.8, 0.1], 0);
    b.box(-0.25, 0.02, 0.0, 0.01, 0.0565, 0.0565); // hazard band
    return b.build([0, 0, 0], 0, 0);
}
/**
 * Frontline: the shoulder laser cannon. A big barrel housing carried on the right shoulder: a power cell pack behind with a
 * lit charge strip, cooling fins along the barrel, a wide emitter ring with a glowing lens at the front, a side grip.
 */
function vmLaserCannon() {
    const b = new MeshBuilder();
    b.set(VM_DARK, 0);
    b.box(-0.42, 0.0, 0, 0.13, 0.1, 0.1); // power cell pack
    b.set([0.35, 0.9, 1], 2);
    b.box(-0.42, 0.101, 0, 0.1, 0.004, 0.03); // charge strip
    b.set(VM_STEEL, 0);
    b.cyl(-0.3, 0.0, 0, 0.11, 0.1, 0.62, 12, "x"); // barrel housing
    b.set(VM_DARK, 0);
    for (const x of [-0.18, -0.08, 0.02, 0.12, 0.22])
        b.cyl(x, 0.0, 0, 0.122, 0.122, 0.018, 12, "x"); // cooling fins
    b.set(VM_STEEL, 0);
    b.cyl(0.32, 0.0, 0, 0.1, 0.13, 0.08, 12, "x"); // flared emitter
    b.set(VM_DARK, 0);
    b.cyl(0.4, 0.0, 0, 0.135, 0.13, 0.04, 12, "x"); // emitter ring
    b.set([0.55, 0.95, 1], 2);
    b.disc(0.441, 0.0, 0, 0.085, 12, "x", 1); // lens
    b.set(VM_OLIVE, 0);
    b.box(-0.1, 0.12, 0, 0.16, 0.025, 0.05); // top rail and sight
    b.set([1, 1, 1], 2);
    b.box(0.06, 0.128, 0, 0.002, 0.01, 0.01);
    b.set(VM_DARK, 0);
    b.box(-0.05, -0.12, -0.03, 0.025, 0.06, 0.018); // grip
    b.box(-0.3, -0.1, 0.06, 0.12, 0.02, 0.05); // shoulder pad
    const m = b.build([0, 0, 0], 0, 0);
    for (let i = 0; i < m.verts.length; i += exports.VERTEX_FLOATS) { // drawn at 0.5 of the modelled size
        m.verts[i] *= 0.5;
        m.verts[i + 1] *= 0.5;
        m.verts[i + 2] *= 0.5;
    }
    return m;
}
/** Arc lance: a squat capacitor body, three glowing coils along a fork of two prongs with a lit arc between them. */
function vmLance() {
    const b = new MeshBuilder();
    b.set(VM_DARK, 0);
    b.hull([[-0.3, -0.06], [-0.05, -0.04], [-0.05, 0.05], [-0.3, 0.04]], 0.03, 0.028); // stock / cell
    b.set(VM_STEEL, 0);
    b.box(0.08, 0.0, 0, 0.14, 0.05, 0.04); // body
    b.set([0.45, 0.85, 1], 2);
    for (const x of [0.0, 0.09, 0.18])
        b.cyl(x, 0.0, 0, 0.052, 0.052, 0.018, 10, "x"); // coils
    b.set(VM_DARK, 0);
    b.mirrored((s) => b.box(0.42, 0.0, s * 0.03, 0.18, 0.012, 0.01)); // prongs
    b.set([0.6, 0.9, 1], 2);
    b.box(0.58, 0.0, 0, 0.012, 0.006, 0.03); // the arc between the tips
    b.set(VM_DARK, 0);
    b.box(0.06, -0.07, 0, 0.02, 0.035, 0.014); // grip
    return b.build([0, 0, 0], 0, 0);
}
/** Anti-materiel rifle (HD): chassis stock with a thick recoil pad and padded cheek rest, a tube action with a bolt handle,
 * a big box magazine, a large scope, a long fluted barrel with a two-port muzzle brake and a bipod folded under the handguard.
 * Bore at y 0.004, muzzle tip at x 0.86. */
function vmAmr() {
    const b = new MeshBuilder(), Y = 0.004;
    // chassis stock, recoil pad, cheek rest on posts, monopod
    b.set(VM_DARK, 0);
    b.hull([[-0.385, -0.085], [-0.24, -0.06], [-0.1, -0.045], [-0.1, 0.03], [-0.385, 0.036]], 0.025, 0.022);
    b.set(VM_GRIP, 0);
    vmBox(b, -0.391, -0.024, 0, 0.009, 0.062, 0.027); // thick recoil pad
    vmBox(b, -0.25, 0.047, 0, 0.075, 0.009, 0.016); // padded cheek rest
    b.set(VM_BLK, 0);
    for (const y of [-0.05, -0.024, 0.002])
        vmBox(b, -0.391, y, 0, 0.0095, 0.003, 0.0275); // pad ribs
    b.mirrored((sd) => vmBox(b, -0.25, 0.032, sd * 0.017, 0.005, 0.01, 0.002)); // cheek rest posts
    b.mirrored((sd) => vmBox(b, -0.22, -0.016, sd * 0.0232, 0.06, 0.012, 0.001)); // lightening cut
    b.cyl(-0.33, -0.112, 0, 0.006, 0.006, 0.04, 12, "y"); // monopod
    b.cyl(-0.33, -0.118, 0, 0.011, 0.011, 0.006, 12, "y");
    // lower chassis and the tube action over it, coaxial with the bore
    b.set(VM_GUN, 0);
    vmBox(b, 0.07, -0.018, 0, 0.17, 0.022, 0.027);
    b.set(VM_DARK, 0);
    b.cyl(-0.12, Y, 0, 0.03, 0.03, 0.37, 16, "x");
    b.set(VM_STEEL, 0);
    b.cyl(-0.145, Y, 0, 0.018, 0.025, 0.025, 16, "x"); // bolt shroud
    rod(b, [-0.03, 0.008, 0.026], [-0.046, -0.02, 0.06], 0.005, 6); // bolt handle
    b.ball(-0.047, -0.022, 0.064, 0.012, 0); // bolt knob
    b.set(VM_BLK, 0);
    vmBox(b, 0.09, 0.012, 0.0292, 0.045, 0.009, 0.001); // ejection port
    vmBox(b, 0.0, -0.014, -0.0275, 0.007, 0.007, 0.001); // safety
    b.mirrored((sd) => vmBox(b, 0.19, -0.018, sd * 0.0275, 0.03, 0.01, 0.001)); // chassis panel
    vmGrip(b, -0.05, -0.04, 0.09, 0.035);
    // box magazine: well, body with side grooves, a hazard stripe, base plate
    b.set(VM_BLK, 0);
    vmBox(b, 0.085, -0.046, 0, 0.05, 0.008, 0.024);
    b.set(VM_DARK, 0);
    vmBox(b, 0.085, -0.09, 0, 0.045, 0.04, 0.02);
    b.set(VM_BLK, 0);
    for (const y of [-0.07, -0.085, -0.1])
        b.mirrored((sd) => vmBox(b, 0.085, y, sd * 0.0203, 0.036, 0.003, 0.001));
    vmBox(b, 0.085, -0.133, 0, 0.048, 0.004, 0.022);
    b.set([1, 0.8, 0.1], 0);
    b.mirrored((sd) => vmBox(b, 0.085, -0.118, sd * 0.0204, 0.04, 0.004, 0.0008));
    // scope rail, rings, and a large scope: eyecup, eyepiece, tube, turrets, objective bell, sunshade
    vmRail(b, -0.09, 0.27, 0.04, 0.011);
    b.set(VM_BLK, 0);
    for (const x of [0.0, 0.125]) {
        vmBox(b, x, 0.062, 0, 0.008, 0.016, 0.015);
        b.cyl(x - 0.008, 0.092, 0, 0.0215, 0.0215, 0.016, 16, "x", false);
    }
    b.cyl(-0.105, 0.092, 0, 0.024, 0.024, 0.015, 16, "x"); // eyecup
    b.set(VM_DARK, 0);
    b.cyl(-0.09, 0.092, 0, 0.022, 0.018, 0.065, 16, "x"); // eyepiece
    b.cyl(-0.025, 0.092, 0, 0.018, 0.018, 0.2, 16, "x"); // main tube
    b.cyl(0.175, 0.092, 0, 0.018, 0.031, 0.055, 16, "x"); // objective bell
    b.cyl(0.23, 0.092, 0, 0.031, 0.031, 0.055, 16, "x"); // objective and sunshade
    b.set(VM_BLK, 0);
    b.cyl(0.062, 0.106, 0, 0.011, 0.011, 0.02, 12, "y"); // elevation turret
    b.cyl(0.062, 0.092, 0.014, 0.011, 0.011, 0.018, 12, "z"); // windage turret
    b.cyl(0.062, 0.092, -0.032, 0.012, 0.012, 0.018, 12, "z"); // parallax wheel
    b.cyl(0.228, 0.092, 0, 0.0325, 0.0325, 0.006, 16, "x"); // objective ring
    b.set(VM_WHITE, 0);
    b.cyl(0.062, 0.1262, 0, 0.004, 0.004, 0.0006, 8, "y"); // turret cap mark
    b.set([0.6, 0.85, 1], 4);
    b.disc(0.2852, 0.092, 0, 0.027, 16, "x", 1); // objective lens
    b.set([0.1, 0.14, 0.18], 0);
    b.disc(-0.1052, 0.092, 0, 0.018, 16, "x", -1); // eyepiece glass
    // handguard with vent slots, barrel nut
    b.set(VM_DARK, 0);
    b.cyl(0.25, Y, 0, 0.03, 0.028, 0.25, 16, "x", true, Math.PI / 16);
    b.set(VM_BLK, 0);
    for (let i = 0; i < 5; i++)
        b.mirrored((sd) => vmBox(b, 0.29 + i * 0.045, Y, sd * 0.0282, 0.014, 0.005, 0.002));
    vmBox(b, 0.38, 0.034, 0, 0.1, 0.004, 0.008); // top strip
    b.cyl(0.495, Y, 0, 0.024, 0.024, 0.02, 16, "x");
    // long fluted barrel
    b.set(VM_STEEL, 0);
    b.cyl(0.5, Y, 0, 0.0175, 0.0175, 0.275, 16, "x");
    b.set([0.36, 0.38, 0.38], 0);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.box(0.645, Y + Math.sin(a) * 0.0158, Math.cos(a) * 0.0158, 0.105, 0.0026, 0.0026); // flutes
    }
    // two-port muzzle brake: collar, three baffles, top and bottom straps, the bore tube showing through the ports
    b.set(VM_BLK, 0);
    b.cyl(0.768, Y, 0, 0.022, 0.022, 0.016, 16, "x");
    for (const x of [0.789, 0.822, 0.855])
        vmBox(b, x, Y, 0, 0.005, 0.024, 0.038);
    b.mirrored((sd) => vmBox(b, 0.822, Y + sd * 0.018, 0, 0.038, 0.006, 0.02));
    b.set([0.1, 0.1, 0.1], 0);
    b.cyl(0.784, Y, 0, 0.011, 0.011, 0.076, 12, "x");
    b.set([0.03, 0.03, 0.03], 0);
    b.disc(0.8602, Y, 0, 0.0075, 12, "x", 1); // bore
    // bipod folded back under the handguard
    b.set(VM_BLK, 0);
    vmBox(b, 0.46, -0.031, 0, 0.014, 0.007, 0.018);
    b.mirrored((sd) => {
        rod(b, [0.46, -0.037, sd * 0.014], [0.275, -0.041, sd * 0.021], 0.0055, 6);
        b.cyl(0.33, -0.04, sd * 0.0195, 0.0075, 0.0075, 0.03, 8, "x"); // leg extension collar
        vmBox(b, 0.268, -0.041, sd * 0.021, 0.01, 0.008, 0.008); // foot
    });
    return b.build([0, 0, 0], 0, 0);
}


/**
 * Designer 21 Nov ("smooth out the guns up close, that's where we see them"): a box whose four long edges along x are
 * chamfered (an octagonal section) when it is big enough to show it; tiny parts stay plain boxes.
 */
function vmBox(b, cx, cy, cz, hx, hy, hz) {
    const m = Math.min(hy, hz);
    if (m < 0.006) {
        b.box(cx, cy, cz, hx, hy, hz);
        return;
    }
    const c = m * 0.32, sec = [[-hy + c, -hz], [hy - c, -hz], [hy, -hz + c], [hy, hz - c], [hy - c, hz], [-hy + c, hz], [-hy, hz - c], [-hy, -hz + c]];
    const P = (x, [y, z]) => [x, cy + y, cz + z], ctr = [cx, cy, cz], x0 = cx - hx, x1 = cx + hx;
    for (let k = 0; k < 8; k++) {
        const a = sec[k], d = sec[(k + 1) % 8];
        b.poly([P(x0, a), P(x1, a), P(x1, d), P(x0, d)], ctr);
    }
    b.poly(sec.map((q) => P(x0, q)), ctr);
    b.poly(sec.map((q) => P(x1, q)), ctr);
}
/** Smooth shading for a viewmodel: normals averaged over faces that meet at a vertex within the crease angle. */
function vmSmooth(m, creaseDeg = 38) {
    const V = m.verts, F = exports.VERTEX_FLOATS, cos = Math.cos(creaseDeg * Math.PI / 180), q = (x) => Math.round(x * 20000);
    const at = new Map();
    for (let i = 0; i < V.length; i += F) {
        const k = `${q(V[i])},${q(V[i + 1])},${q(V[i + 2])}`;
        let a = at.get(k);
        if (!a)
            at.set(k, a = []);
        a.push(i);
    }
    const out = new Float32Array(V.length);
    for (const list of at.values())
        for (const i of list) {
            let nx = 0, ny = 0, nz = 0;
            for (const j of list)
                if (V[i + 3] * V[j + 3] + V[i + 4] * V[j + 4] + V[i + 5] * V[j + 5] >= cos) {
                    nx += V[j + 3];
                    ny += V[j + 4];
                    nz += V[j + 5];
                }
            const l = Math.hypot(nx, ny, nz) || 1;
            out[i] = nx / l;
            out[i + 1] = ny / l;
            out[i + 2] = nz / l;
        }
    for (let i = 0; i < V.length; i += F) {
        V[i + 3] = out[i];
        V[i + 4] = out[i + 1];
        V[i + 5] = out[i + 2];
    }
    return m;
}
// ---- designer 21 Nov: "all the player guns need more details": one detailed model per Frontline gun (slot 1 x kinetic /
// laser, slot 2), built from the same kit of parts so they read as one family. Same conventions as above: +x along the
// barrel, origin at the rear of the receiver, barrel axis at y 0.012 (slot 1) / 0.006 (slot 2, main.ts vmMuzzleVm).
const VM_BLK = [0.22, 0.23, 0.23], VM_GUN = [0.44, 0.46, 0.46], VM_GRIP = [0.28, 0.27, 0.25], VM_WHITE = [0.86, 0.87, 0.85];
const VM_LASER = [0.35, 0.9, 1], VM_HOT = [1, 0.62, 0.22];
/** A picatinny rail: a strip with n cross slots, from x0 over len at height y. */
function vmRail(b, x0, len, y, hw = 0.009) {
    b.set(VM_BLK, 0);
    vmBox(b, x0 + len / 2, y, 0, len / 2, 0.004, hw);
    const n = Math.max(2, Math.round(len / 0.014));
    for (let i = 0; i < n; i++)
        vmBox(b, x0 + (i + 0.5) * (len / n), y + 0.005, 0, len / n * 0.28, 0.002, hw * 0.95);
}
/** A pistol grip with finger grooves and a trigger guard + trigger, grip top at (x, y). */
function vmGrip(b, x, y, h = 0.085, rake = 0.03) {
    b.set(VM_GRIP, 0);
    b.hull([[x - 0.018, y], [x + 0.016, y], [x + 0.006 - rake, y - h], [x - 0.03 - rake, y - h + 0.006]], 0.015, 0.014);
    b.set(VM_BLK, 0);
    for (let i = 1; i <= 3; i++)
        vmBox(b, x + 0.012 - rake * i / 4, y - h * i / 4, 0, 0.004, 0.003, 0.0155); // finger grooves
    vmBox(b, x + 0.046, y - 0.026, 0, 0.026, 0.003, 0.012); // trigger guard bottom
    vmBox(b, x + 0.071, y - 0.014, 0, 0.003, 0.013, 0.012); // front of the guard
    b.set(VM_GUN, 0);
    b.hull([[x + 0.03, y - 0.002], [x + 0.038, y - 0.002], [x + 0.034, y - 0.02], [x + 0.028, y - 0.018]], 0.003, 0.003); // trigger
}
/** Laser guns: glowing heat-cell windows along the body and a lit emitter ring at the muzzle. */
function vmLaserBits(b, x0, x1, y, muzzleX, r) {
    b.set(VM_LASER, 2);
    const n = Math.max(2, Math.round((x1 - x0) / 0.04));
    for (let i = 0; i < n; i++)
        b.mirrored((sd) => vmBox(b, x0 + (i + 0.5) * (x1 - x0) / n, y, sd * 0.0215, (x1 - x0) / n * 0.32, 0.007, 0.0008));
    b.cyl(muzzleX, y, 0, r * 1.05, r * 1.05, 0.006, 20, "x");
}
function vmCarbineHD(laser = false) {
    const b = new MeshBuilder();
    const BODY = laser ? [0.78, 0.8, 0.82] : VM_OLIVE;
    // stock: buffer tube, adjustable stock with butt pad and cheek riser, sling loop
    b.set(VM_BLK, 0);
    b.cyl(-0.2, 0.012, 0, 0.012, 0.012, 0.13, 16, "x"); // buffer tube
    b.set(BODY, 0);
    b.hull([[-0.3, -0.055], [-0.2, -0.03], [-0.17, 0.0], [-0.17, 0.026], [-0.3, 0.03]], 0.02, 0.018); // stock body
    b.set(VM_BLK, 0);
    vmBox(b, -0.302, -0.012, 0, 0.004, 0.044, 0.021); // butt pad
    vmBox(b, -0.235, 0.034, 0, 0.05, 0.006, 0.012); // cheek riser
    vmBox(b, -0.24, -0.046, 0, 0.012, 0.003, 0.016); // sling loop
    // lower and upper receiver (two tones), magazine well, ejection port, forward assist, charging handle
    b.set(BODY, 0);
    vmBox(b, 0.04, -0.008, 0, 0.12, 0.02, 0.022); // lower
    b.set(laser ? VM_GUN : VM_DARK, 0);
    vmBox(b, 0.05, 0.03, 0, 0.13, 0.019, 0.021); // upper
    b.set(VM_BLK, 0);
    vmBox(b, 0.07, 0.033, 0.0215, 0.035, 0.008, 0.001); // ejection port
    vmBox(b, 0.13, 0.03, 0.022, 0.008, 0.006, 0.004); // forward assist
    vmBox(b, -0.075, 0.046, 0, 0.012, 0.004, 0.014); // charging handle
    vmBox(b, 0.0, -0.002, -0.0225, 0.006, 0.006, 0.001); // safety selector
    vmGrip(b, -0.035, -0.028);
    // curved magazine with ribs and a base plate
    b.set(VM_BLK, 0);
    vmBox(b, 0.07, -0.034, 0, 0.026, 0.008, 0.019); // magazine well
    b.set(laser ? VM_GUN : VM_DARK, 0);
    b.hull([[0.048, -0.04], [0.092, -0.04], [0.108, -0.135], [0.066, -0.142]], 0.015, 0.015);
    b.set(VM_BLK, 0);
    for (const t of [0.3, 0.55, 0.8])
        vmBox(b, 0.07 + t * 0.03, -0.04 - t * 0.1, 0, 0.022, 0.002, 0.0158); // ribs
    vmBox(b, 0.088, -0.143, 0, 0.026, 0.004, 0.017); // base plate
    // handguard: an octagonal tube with vent slots, a full-length top rail, side rail stubs and an angled fore-grip
    b.set(BODY, 0);
    b.cyl(0.18, 0.012, 0, 0.026, 0.026, 0.23, 16, "x", true, Math.PI / 8);
    b.set(VM_BLK, 0);
    for (let i = 0; i < 6; i++)
        b.mirrored((sd) => vmBox(b, 0.21 + i * 0.033, 0.012, sd * 0.0245, 0.009, 0.0045, 0.002)); // vent slots
    vmRail(b, -0.07, 0.48, 0.052);
    b.mirrored((sd) => vmBox(b, 0.36, 0.012, sd * 0.027, 0.03, 0.004, 0.003)); // side rail stubs
    b.set(VM_GRIP, 0);
    b.hull([[0.3, -0.014], [0.34, -0.014], [0.33, -0.06], [0.305, -0.06]], 0.012, 0.011); // fore-grip
    // optic: a holographic sight with a hood, a lit reticle window and a brightness dial
    b.set(VM_BLK, 0);
    vmBox(b, 0.03, 0.061, 0, 0.03, 0.005, 0.013); // base
    b.mirrored((sd) => vmBox(b, 0.03, 0.074, sd * 0.013, 0.026, 0.009, 0.0015)); // hood sides
    vmBox(b, 0.03, 0.0835, 0, 0.026, 0.0015, 0.0145); // hood top
    b.set([1, 0.3, 0.2], 4);
    vmBox(b, 0.056, 0.074, 0, 0.001, 0.003, 0.003); // reticle
    b.set(VM_GUN, 0);
    b.cyl(0.01, 0.07, 0.0145, 0.005, 0.005, 0.005, 16, "z"); // dial
    // folding front sight, barrel with gas block, flash hider with slots
    b.set(VM_BLK, 0);
    vmBox(b, 0.43, 0.066, 0, 0.006, 0.012, 0.007);
    b.set(VM_STEEL, 0);
    b.cyl(0.41, 0.012, 0, 0.0095, 0.0095, 0.07, 16, "x"); // barrel
    b.set(VM_BLK, 0);
    vmBox(b, 0.425, 0.012, 0, 0.008, 0.013, 0.012); // gas block
    b.cyl(0.475, 0.012, 0, 0.014, 0.014, 0.03, 16, "x"); // flash hider
    b.set([0.08, 0.08, 0.08], 0);
    b.mirrored((sd) => vmBox(b, 0.49, 0.012, sd * 0.0135, 0.008, 0.003, 0.0012)); // its slots
    if (laser)
        vmLaserBits(b, 0.2, 0.4, 0.012, 0.5, 0.014);
    return b.build([0, 0, 0], 0, 0);
}
/** Machine pistol (one of the dual pair, held in each hand): slide with serrations, frame, extended magazine, compensator. */
function vmPistol(laser = false) {
    const b = new MeshBuilder();
    const BODY = laser ? [0.78, 0.8, 0.82] : VM_STEEL;
    b.set(BODY, 0);
    vmBox(b, 0.09, 0.024, 0, 0.13, 0.017, 0.014); // slide
    b.set(VM_BLK, 0);
    for (let i = 0; i < 6; i++)
        b.mirrored((sd) => vmBox(b, -0.025 + i * 0.008, 0.026, sd * 0.0142, 0.0018, 0.012, 0.0008)); // rear serrations
    vmBox(b, 0.07, 0.024, 0.0143, 0.03, 0.007, 0.0008); // ejection port
    vmBox(b, -0.03, 0.044, 0, 0.006, 0.004, 0.008); // rear sight
    vmBox(b, 0.2, 0.043, 0, 0.004, 0.004, 0.003); // front sight
    b.set(VM_GRIP, 0);
    vmBox(b, 0.08, -0.002, 0, 0.11, 0.01, 0.013); // frame
    vmRail(b, 0.11, 0.07, -0.016, 0.008);
    vmGrip(b, 0.0, -0.01, 0.075, 0.02);
    // extended magazine sticking out of the grip, with a grip sleeve
    b.set(VM_BLK, 0);
    // designer 21 Nov: the magazine runs down the grip's own rake (it sat forward of it), seated inside the grip
    b.hull([[-0.0337, -0.06], [-0.0097, -0.06], [-0.055, -0.17], [-0.079, -0.17]], 0.011, 0.011);
    vmBox(b, -0.067, -0.173, 0, 0.016, 0.004, 0.0125);
    // threaded barrel with a ported compensator
    b.set(VM_STEEL, 0);
    b.cyl(0.215, 0.024, 0, 0.0065, 0.0065, 0.012, 16, "x");
    b.set(VM_BLK, 0);
    vmBox(b, 0.245, 0.026, 0, 0.018, 0.013, 0.0125);
    b.set([0.08, 0.08, 0.08], 0);
    for (const x of [0.236, 0.25])
        vmBox(b, x, 0.039, 0, 0.003, 0.0015, 0.007); // ports on top
    if (laser) {
        b.set(VM_LASER, 2);
        b.mirrored((sd) => vmBox(b, 0.11, 0.024, sd * 0.0145, 0.05, 0.004, 0.0008));
        b.cyl(0.262, 0.026, 0, 0.0085, 0.0085, 0.004, 16, "x");
    }
    return b.build([0, 0, 0], 0, 0);
}
/** Pump shotgun: stock, receiver with a side shell carrier, pump with grooves, tube magazine under the barrel, bead sight. */
function vmShotgun(laser = false) {
    const b = new MeshBuilder();
    const BODY = laser ? [0.78, 0.8, 0.82] : VM_DARK, WOOD = laser ? VM_GUN : [0.48, 0.32, 0.2];
    b.set(WOOD, 0);
    b.hull([[-0.32, -0.07], [-0.07, -0.03], [-0.07, 0.022], [-0.32, 0.03]], 0.022, 0.02); // stock
    b.set(VM_BLK, 0);
    vmBox(b, -0.322, -0.02, 0, 0.004, 0.05, 0.023); // recoil pad
    b.set(BODY, 0);
    vmBox(b, 0.03, 0.01, 0, 0.1, 0.03, 0.024); // receiver
    b.set(VM_BLK, 0);
    vmBox(b, 0.03, -0.021, 0, 0.05, 0.004, 0.016); // loading port
    vmBox(b, 0.03, 0.042, 0, 0.09, 0.003, 0.008); // top rib
    vmGrip(b, -0.05, -0.016, 0.07, 0.025);
    // side saddle with four shells
    b.set(VM_BLK, 0);
    vmBox(b, 0.03, 0.01, -0.027, 0.045, 0.022, 0.003);
    b.set(laser ? VM_LASER : [0.75, 0.12, 0.1], laser ? 2 : 0);
    for (let i = 0; i < 4; i++)
        b.cyl(0.0 + i * 0.02, -0.012, -0.033, 0.0075, 0.0075, 0.044, 16, "y");
    b.set([0.82, 0.66, 0.3], 0);
    for (let i = 0; i < 4; i++)
        b.cyl(0.0 + i * 0.02, -0.016, -0.033, 0.008, 0.008, 0.006, 16, "y"); // brass bases
    // tube magazine and barrel
    b.set(VM_STEEL, 0);
    b.cyl(0.13, 0.022, 0, 0.013, 0.013, 0.48, 20, "x"); // barrel
    b.set(BODY, 0);
    b.cyl(0.13, -0.008, 0, 0.011, 0.011, 0.42, 20, "x"); // magazine tube
    vmBox(b, 0.55, 0.006, 0, 0.012, 0.022, 0.012); // barrel clamp
    // pump with grooves
    b.set(WOOD, 0);
    b.cyl(0.2, -0.004, 0, 0.022, 0.022, 0.14, 20, "x");
    b.set(VM_BLK, 0);
    for (let i = 0; i < 6; i++)
        b.cyl(0.21 + i * 0.022, -0.004, 0, 0.0232, 0.0232, 0.004, 20, "x");
    b.set([0.9, 0.85, 0.6], 0);
    vmBox(b, 0.6, 0.037, 0, 0.003, 0.003, 0.003); // bead
    if (laser)
        vmLaserBits(b, 0.15, 0.55, 0.022, 0.61, 0.014);
    const m = b.build([0, 0, 0], 0, 0);
    for (let i = 0; i < m.verts.length; i += exports.VERTEX_FLOATS)
        m.verts[i + 1] -= 0.01; // barrel axis at 0.012
    return m;
}
/** Marksman rifle: tan furniture, long free-float handguard, variable scope with turrets, folded bipod, 20-round magazine. */
function vmMarksman(laser = false) {
    const b = new MeshBuilder();
    const BODY = laser ? [0.78, 0.8, 0.82] : VM_TAN;
    b.set(BODY, 0);
    b.hull([[-0.36, -0.07], [-0.2, -0.045], [-0.08, -0.03], [-0.08, 0.03], [-0.36, 0.036]], 0.022, 0.019); // stock
    b.set(VM_BLK, 0);
    vmBox(b, -0.362, -0.016, 0, 0.004, 0.052, 0.023);
    vmBox(b, -0.25, 0.042, 0, 0.06, 0.007, 0.013); // cheek piece
    b.set(laser ? VM_GUN : VM_DARK, 0);
    vmBox(b, 0.05, 0.01, 0, 0.13, 0.03, 0.022); // receiver
    b.set(VM_BLK, 0);
    vmBox(b, 0.07, 0.02, 0.0222, 0.035, 0.009, 0.001); // ejection port
    vmGrip(b, -0.045, -0.02);
    b.set(laser ? VM_GUN : VM_DARK, 0);
    vmBox(b, 0.08, -0.07, 0, 0.022, 0.05, 0.016); // straight magazine
    b.set(VM_BLK, 0);
    vmBox(b, 0.08, -0.121, 0, 0.024, 0.004, 0.017);
    // handguard and barrel
    b.set(BODY, 0);
    b.cyl(0.18, 0.012, 0, 0.024, 0.024, 0.34, 16, "x", true, Math.PI / 8);
    b.set(VM_BLK, 0);
    for (let i = 0; i < 7; i++)
        b.mirrored((sd) => vmBox(b, 0.21 + i * 0.042, 0.012, sd * 0.0225, 0.012, 0.004, 0.002));
    vmRail(b, -0.06, 0.26, 0.044);
    b.set(VM_STEEL, 0);
    b.cyl(0.52, 0.012, 0, 0.0095, 0.009, 0.14, 16, "x");
    b.set(VM_BLK, 0);
    vmBox(b, 0.675, 0.012, 0, 0.022, 0.014, 0.014); // muzzle brake
    b.set([0.08, 0.08, 0.08], 0);
    b.mirrored((sd) => vmBox(b, 0.675, 0.012, sd * 0.0142, 0.012, 0.006, 0.0008));
    // scope: tube, eyepiece, objective, elevation / windage turrets, rings
    b.set(VM_BLK, 0);
    b.cyl(-0.05, 0.08, 0, 0.017, 0.015, 0.06, 20, "x"); // eyepiece
    b.cyl(0.01, 0.08, 0, 0.013, 0.013, 0.14, 20, "x");
    b.cyl(0.15, 0.08, 0, 0.014, 0.022, 0.05, 20, "x"); // objective bell
    b.cyl(0.06, 0.093, 0, 0.009, 0.009, 0.016, 16, "y"); // elevation turret
    b.cyl(0.06, 0.08, 0.012, 0.009, 0.009, 0.014, 16, "z"); // windage turret
    b.mirrored((sd) => vmBox(b, 0.06 + sd * 0.05, 0.06, 0, 0.007, 0.016, 0.014)); // rings
    b.set([0.6, 0.85, 1], 4);
    b.disc(0.2, 0.08, 0, 0.019, 20, "x", 1);
    // bipod folded under the handguard
    b.set(VM_BLK, 0);
    vmBox(b, 0.44, -0.016, 0, 0.012, 0.006, 0.012);
    b.mirrored((sd) => rod(b, [0.44, -0.02, sd * 0.01], [0.3, -0.03, sd * 0.016], 0.004, 4));
    if (laser)
        vmLaserBits(b, 0.2, 0.5, 0.012, 0.695, 0.015);
    return b.build([0, 0, 0], 0, 0);
}
/** Revolver grenade launcher: folding stock, a six-chamber cylinder with its spring housing, a fat short barrel, leaf sight. */
function vmLauncher(laser = false) {
    const b = new MeshBuilder();
    const BODY = laser ? [0.78, 0.8, 0.82] : VM_OLIVE;
    b.set(VM_BLK, 0);
    b.hull([[-0.3, -0.06], [-0.27, -0.06], [-0.12, -0.012], [-0.12, 0.012], [-0.3, 0.02]], 0.016, 0.016); // skeleton stock
    vmBox(b, -0.302, -0.02, 0, 0.004, 0.042, 0.02);
    b.set(BODY, 0);
    vmBox(b, -0.06, 0.006, 0, 0.07, 0.03, 0.026); // frame
    vmGrip(b, -0.07, -0.024, 0.075);
    // cylinder with chambers, flutes and the spring housing at the front
    b.set(laser ? VM_GUN : VM_DARK, 0);
    b.cyl(0.01, 0.0, 0, 0.055, 0.055, 0.14, 24, "x");
    b.set(VM_BLK, 0);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        vmBox(b, 0.08, Math.sin(a) * 0.056, Math.cos(a) * 0.056, 0.06, 0.004, 0.004); // flutes
    }
    b.set(laser ? VM_LASER : VM_HOT, laser ? 2 : 4);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.disc(0.009, Math.sin(a) * 0.033, Math.cos(a) * 0.033, 0.014, 16, "x", -1); // rounds in the chambers (rear face)
    }
    b.set(BODY, 0);
    b.cyl(0.15, 0.0, 0, 0.03, 0.03, 0.04, 20, "x"); // spring housing
    // barrel with the rail over it and a vertical fore-grip
    b.set(VM_DARK, 0);
    b.cyl(0.15, 0.012, 0, 0.027, 0.027, 0.26, 24, "x");
    b.set(VM_BLK, 0);
    b.cyl(0.4, 0.012, 0, 0.031, 0.031, 0.018, 24, "x"); // muzzle ring
    b.set([0.06, 0.06, 0.06], 0);
    b.disc(0.419, 0.012, 0, 0.021, 20, "x", 1); // bore
    vmRail(b, -0.1, 0.48, 0.062, 0.008);
    b.mirrored((sd) => vmBox(b, 0.0, 0.05, sd * 0.008, 0.004, 0.012, 0.0015)); // rail risers
    b.set(VM_BLK, 0);
    vmBox(b, 0.16, 0.085, 0, 0.004, 0.02, 0.012); // leaf sight
    b.set([1, 0.82, 0.3], 4);
    vmBox(b, 0.164, 0.098, 0, 0.0012, 0.0025, 0.0025);
    b.set(VM_GRIP, 0);
    b.hull([[0.28, -0.015], [0.31, -0.015], [0.305, -0.075], [0.282, -0.075]], 0.012, 0.012);
    if (laser)
        vmLaserBits(b, 0.17, 0.39, 0.012, 0.42, 0.03);
    return b.build([0, 0, 0], 0, 0);
}
/** Long rifle (slot 2): bolt action, chassis stock with an adjustable cheek and monopod, big thermal scope, fluted barrel, brake. */
function vmLongRifle() {
    const b = new MeshBuilder();
    b.set(VM_TAN, 0);
    b.hull([[-0.38, -0.08], [-0.22, -0.05], [-0.06, -0.04], [-0.06, 0.03], [-0.38, 0.035]], 0.023, 0.02); // chassis stock
    b.set(VM_BLK, 0);
    vmBox(b, -0.382, -0.022, 0, 0.004, 0.058, 0.024); // butt pad
    vmBox(b, -0.26, 0.044, 0, 0.07, 0.007, 0.014); // cheek piece
    b.mirrored((sd) => vmBox(b, -0.26, 0.026, sd * 0.016, 0.004, 0.012, 0.002)); // its posts
    b.cyl(-0.31, -0.07, 0, 0.005, 0.005, 0.04, 16, "y"); // monopod
    b.set(VM_TAN, 0);
    vmBox(b, 0.07, 0.0, 0, 0.13, 0.034, 0.026); // receiver chassis
    b.set(VM_DARK, 0);
    b.cyl(-0.05, 0.03, 0, 0.016, 0.016, 0.2, 20, "x"); // action / bolt body
    b.set(VM_STEEL, 0);
    rod(b, [-0.02, 0.03, 0.016], [-0.02, 0.012, 0.05], 0.004, 5); // bolt handle
    b.cyl(-0.02, 0.012, 0.05, 0.009, 0.009, 0.012, 16, "z"); // bolt knob
    vmGrip(b, -0.045, -0.028, 0.085, 0.035);
    b.set(VM_DARK, 0);
    vmBox(b, 0.07, -0.048, 0, 0.022, 0.018, 0.016); // detachable magazine
    // thermal scope: housing, display eyepiece, lens and a lit battery cap
    b.set(VM_DARK, 0);
    b.cyl(-0.07, 0.072, 0, 0.018, 0.016, 0.06, 20, "x");
    vmBox(b, 0.04, 0.072, 0, 0.08, 0.02, 0.02);
    b.cyl(0.12, 0.072, 0, 0.02, 0.026, 0.05, 20, "x");
    b.set(VM_BLK, 0);
    b.cyl(0.03, 0.096, 0, 0.008, 0.008, 0.01, 16, "y"); // focus knob
    b.mirrored((sd) => vmBox(b, 0.04 + sd * 0.055, 0.05, 0, 0.008, 0.012, 0.014)); // rings
    b.set([1, 0.55, 0.25], 4);
    b.disc(0.171, 0.072, 0, 0.022, 20, "x", 1);
    b.set([0.35, 1, 0.45], 4);
    vmBox(b, 0.0, 0.072, 0.0205, 0.006, 0.004, 0.0008); // status LED
    // fore-end and a fluted barrel
    b.set(VM_TAN, 0);
    b.hull([[0.2, -0.034], [0.48, -0.022], [0.48, 0.022], [0.2, 0.034]], 0.022, 0.018);
    b.set(VM_BLK, 0);
    for (let i = 0; i < 5; i++)
        b.mirrored((sd) => vmBox(b, 0.24 + i * 0.05, 0.0, sd * 0.021, 0.014, 0.006, 0.001));
    b.set(VM_STEEL, 0);
    b.cyl(0.2, 0.006, 0, 0.014, 0.011, 0.53, 16, "x");
    b.set([0.4, 0.42, 0.42], 0);
    for (let i = 0; i < 4; i++)
        vmBox(b, 0.52 + i * 0.045, 0.006, 0, 0.018, 0.0122, 0.0122); // flutes (darker bands)
    b.set(VM_BLK, 0);
    vmBox(b, 0.745, 0.006, 0, 0.03, 0.02, 0.02); // brake
    b.set([0.08, 0.08, 0.08], 0);
    for (const x of [0.73, 0.75, 0.77])
        b.mirrored((sd) => vmBox(b, x, 0.006, sd * 0.0202, 0.005, 0.01, 0.0008));
    return b.build([0, 0, 0], 0, 0);
}
/** Heavy machine gun (slot 2): perforated barrel shroud, top cover with a carry handle, belt feed from a side box, bipod. */
function vmHmg() {
    const b = new MeshBuilder();
    b.set(VM_DARK, 0);
    b.hull([[-0.34, -0.07], [-0.12, -0.04], [-0.12, 0.03], [-0.34, 0.035]], 0.024, 0.022); // stock
    b.set(VM_BLK, 0);
    vmBox(b, -0.342, -0.018, 0, 0.004, 0.054, 0.025);
    b.set(VM_GUN, 0);
    vmBox(b, 0.03, 0.006, 0, 0.15, 0.04, 0.032); // receiver
    b.set(VM_DARK, 0);
    vmBox(b, 0.03, 0.05, 0, 0.13, 0.006, 0.03); // feed cover
    b.set(VM_BLK, 0);
    vmBox(b, -0.06, 0.06, 0, 0.012, 0.006, 0.012); // cover latch
    for (let i = 0; i < 5; i++)
        b.mirrored((sd) => vmBox(b, -0.08 + i * 0.03, 0.006, sd * 0.0325, 0.008, 0.026, 0.001)); // side panel ribs
    vmGrip(b, -0.07, -0.034, 0.085);
    // carry handle
    b.set(VM_BLK, 0);
    rod(b, [0.06, 0.056, 0], [0.09, 0.1, 0], 0.006, 5);
    rod(b, [0.2, 0.056, 0], [0.17, 0.1, 0], 0.006, 5);
    vmBox(b, 0.13, 0.102, 0, 0.045, 0.007, 0.01);
    // belt box on the left with a belt of rounds into the feed tray
    b.set(VM_OLIVE, 0);
    vmBox(b, 0.04, -0.07, -0.03, 0.06, 0.045, 0.03);
    b.set(VM_BLK, 0);
    vmBox(b, 0.04, -0.07, -0.061, 0.05, 0.035, 0.001); // lid
    b.set([0.82, 0.66, 0.3], 0);
    for (let i = 0; i < 6; i++)
        b.cyl(-0.02 + i * 0.016, -0.02 + i * 0.006, -0.036 + i * 0.004, 0.0045, 0.0045, 0.03, 16, "z"); // rounds
    // shroud with holes, the barrel inside and a big flash hider
    b.set(VM_DARK, 0);
    b.cyl(0.18, 0.006, 0, 0.03, 0.03, 0.42, 24, "x");
    b.set([0.14, 0.14, 0.14], 0);
    for (let i = 0; i < 8; i++)
        for (const a of [0.6, 1.57, 2.55, -0.6, -1.57, -2.55])
            vmBox(b, 0.2 + i * 0.05, 0.006 + Math.sin(a) * 0.0302, Math.cos(a) * 0.0302, 0.0055, 0.0032, 0.0032); // cooling holes
    b.set(VM_STEEL, 0);
    b.cyl(0.6, 0.006, 0, 0.014, 0.014, 0.12, 16, "x");
    b.set(VM_BLK, 0);
    b.cyl(0.72, 0.006, 0, 0.022, 0.02, 0.05, 16, "x"); // flash hider
    vmBox(b, 0.6, 0.046, 0, 0.005, 0.012, 0.006); // front sight post
    vmBox(b, 0.0, 0.07, 0, 0.012, 0.008, 0.012); // rear sight
    // bipod folded forward
    b.set(VM_BLK, 0);
    vmBox(b, 0.55, -0.026, 0, 0.012, 0.006, 0.016);
    b.mirrored((sd) => rod(b, [0.55, -0.03, sd * 0.012], [0.7, -0.03, sd * 0.02], 0.005, 4));
    return b.build([0, 0, 0], 0, 0);
}
/** Medic gun (slot 2): white body, a glass canister of glowing medi-gel, a hose, a cross, and a ring emitter. */
function vmMedic() {
    const b = new MeshBuilder();
    b.set(VM_WHITE, 0);
    b.hull([[-0.25, -0.05], [-0.06, -0.03], [-0.06, 0.035], [-0.25, 0.03]], 0.022, 0.02); // stock
    vmBox(b, 0.06, 0.006, 0, 0.12, 0.035, 0.028); // body
    b.set([0.85, 0.15, 0.15], 0);
    vmBox(b, 0.06, 0.006, 0.0285, 0.018, 0.006, 0.001);
    vmBox(b, 0.06, 0.006, 0.0285, 0.006, 0.018, 0.001); // red cross
    b.set(VM_BLK, 0);
    vmBox(b, 0.06, 0.042, 0, 0.1, 0.004, 0.02); // top strip
    vmGrip(b, -0.04, -0.028);
    // canister on top: metal caps, glowing gel
    b.set(VM_GUN, 0);
    b.cyl(-0.02, 0.07, 0, 0.022, 0.022, 0.012, 20, "x");
    b.cyl(0.13, 0.07, 0, 0.022, 0.022, 0.012, 20, "x");
    b.set([0.35, 1, 0.55], 4);
    b.cyl(-0.008, 0.07, 0, 0.018, 0.018, 0.138, 20, "x");
    b.set(VM_BLK, 0);
    b.mirrored((sd) => vmBox(b, 0.06, 0.05, sd * 0.012, 0.07, 0.004, 0.002)); // cage bars
    rod(b, [0.14, 0.06, 0.012], [0.2, 0.02, 0.026], 0.005, 5); // hose
    // nozzle with emitter rings
    b.set(VM_WHITE, 0);
    b.cyl(0.18, 0.006, 0, 0.02, 0.016, 0.14, 20, "x");
    b.set(VM_GUN, 0);
    for (const x of [0.25, 0.29])
        b.cyl(x, 0.006, 0, 0.022, 0.022, 0.008, 20, "x");
    b.set([0.35, 1, 0.55], 4);
    b.cyl(0.32, 0.006, 0, 0.018, 0.018, 0.006, 20, "x");
    return b.build([0, 0, 0], 0, 0);
}
/** A ring (annulus) along x from x over len: outer and inner wall and both faces, so what it surrounds stays open. */
function vmRing(b, x, y, z, ro, ri, len, n) {
    const P = (r, a, h) => [x + h, y + Math.cos(a) * r, z + Math.sin(a) * r];
    for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, mid = P((ro + ri) / 2, (a0 + a1) / 2, len / 2);
        b.poly([P(ro, a0, 0), P(ro, a1, 0), P(ro, a1, len), P(ro, a0, len)], mid);
        b.poly([P(ri, a0, 0), P(ri, a1, 0), P(ri, a1, len), P(ri, a0, len)], mid);
        b.poly([P(ri, a0, 0), P(ri, a1, 0), P(ro, a1, 0), P(ro, a0, 0)], mid);
        b.poly([P(ri, a0, len), P(ri, a1, len), P(ro, a1, len), P(ro, a0, len)], mid);
    }
}
/** Trooper rifle: a conventional battle rifle. Blued steel receiver (taller and longer than the carbine's), brown furniture,
 * a tube red-dot sight, a curved magazine, a boxy handguard with a vertical fore-grip. Bore at y 0.012, muzzle tip at x 0.56. */
function vmTrooperRifle() {
    const b = new MeshBuilder(), Y = 0.012, BODY = [0.42, 0.47, 0.5], FURN = [0.52, 0.4, 0.26];
    // fixed stock with a butt pad and cheek riser
    b.set(FURN, 0);
    b.hull([[-0.32, -0.07], [-0.2, -0.05], [-0.09, -0.03], [-0.09, 0.03], [-0.32, 0.034]], 0.022, 0.02);
    b.set(VM_BLK, 0);
    vmBox(b, -0.322, -0.018, 0, 0.004, 0.054, 0.023); // butt pad
    vmBox(b, -0.22, 0.04, 0, 0.06, 0.007, 0.013); // cheek riser
    b.mirrored((sd) => vmBox(b, -0.21, -0.012, sd * 0.0212, 0.05, 0.01, 0.001)); // stock cut
    vmBox(b, -0.28, -0.058, 0, 0.012, 0.003, 0.016); // sling loop
    // heavy two-piece receiver, dust cover, controls on the left, ejection port on the right
    b.set(BODY, 0);
    vmBox(b, 0.04, -0.014, 0, 0.13, 0.024, 0.025); // lower
    vmBox(b, 0.06, 0.03, 0, 0.15, 0.022, 0.026); // upper
    b.set(VM_DARK, 0);
    vmBox(b, 0.05, 0.054, 0, 0.13, 0.004, 0.02); // dust cover
    b.set(VM_BLK, 0);
    vmBox(b, 0.09, 0.034, -0.0262, 0.075, 0.003, 0.0008); // charging slot
    vmBox(b, 0.13, 0.034, -0.029, 0.01, 0.005, 0.004); // charging handle
    vmBox(b, 0.05, -0.006, -0.0255, 0.008, 0.01, 0.001); // bolt release
    b.cyl(-0.035, -0.006, -0.028, 0.006, 0.006, 0.003, 12, "z"); // selector
    vmBox(b, -0.027, -0.004, -0.0285, 0.008, 0.002, 0.001);
    vmBox(b, 0.07, 0.032, 0.0262, 0.035, 0.009, 0.001); // ejection port
    vmBox(b, 0.115, 0.03, 0.028, 0.006, 0.008, 0.003); // case deflector
    b.set(VM_STEEL, 0);
    for (const x of [-0.06, 0.15])
        b.mirrored((sd) => b.cyl(x, -0.02, sd * 0.0252 - (sd > 0 ? 0 : 0.001), 0.004, 0.004, 0.001, 10, "z")); // receiver pins
    vmGrip(b, -0.04, -0.036);
    // curved magazine in two sections, ribs, base plate
    b.set(VM_BLK, 0);
    vmBox(b, 0.085, -0.042, 0, 0.032, 0.008, 0.02); // magazine well
    b.set(VM_DARK, 0);
    b.hull([[0.058, -0.045], [0.112, -0.045], [0.124, -0.097], [0.07, -0.102]], 0.016, 0.016);
    b.hull([[0.07, -0.102], [0.124, -0.097], [0.152, -0.146], [0.1, -0.158]], 0.016, 0.016);
    b.set(VM_BLK, 0);
    b.hull([[0.097, -0.158], [0.154, -0.145], [0.157, -0.153], [0.099, -0.167]], 0.0178, 0.0178); // base plate
    for (const [x, y] of [[0.09, -0.065], [0.094, -0.083], [0.1, -0.101], [0.11, -0.119], [0.121, -0.136]])
        vmBox(b, x, y, 0, 0.024, 0.002, 0.0168); // ribs
    // boxy handguard with vent slots, heat shield and rail, vertical fore-grip
    b.set(FURN, 0);
    vmBox(b, 0.305, Y, 0, 0.095, 0.027, 0.025);
    b.set(VM_BLK, 0);
    for (let i = 0; i < 5; i++)
        b.mirrored((sd) => vmBox(b, 0.235 + i * 0.035, 0.022, sd * 0.0252, 0.011, 0.005, 0.0015));
    b.mirrored((sd) => vmBox(b, 0.305, -0.004, sd * 0.0252, 0.085, 0.002, 0.001)); // grip line
    b.set(VM_DARK, 0);
    vmBox(b, 0.305, 0.043, 0, 0.095, 0.006, 0.018); // heat shield
    vmRail(b, -0.08, 0.28, 0.061);
    vmRail(b, 0.22, 0.17, 0.053, 0.008);
    b.set(VM_BLK, 0);
    vmBox(b, 0.31, -0.019, 0, 0.022, 0.005, 0.014); // fore-grip clamp
    b.set(VM_GRIP, 0);
    b.cyl(0.31, -0.102, 0, 0.0115, 0.0135, 0.08, 12, "y"); // vertical fore-grip
    b.set(VM_BLK, 0);
    b.cyl(0.31, -0.107, 0, 0.0135, 0.0135, 0.006, 12, "y"); // its cap
    for (const y of [-0.085, -0.066, -0.047])
        b.cyl(0.31, y, 0, 0.0142, 0.0142, 0.004, 12, "y", false); // grip rings
    // red-dot sight: mount, tube with end rings, brightness turret, battery cap, lit dot on the rear glass
    b.set(VM_BLK, 0);
    vmBox(b, 0.035, 0.073, 0, 0.03, 0.007, 0.012);
    b.cyl(0.0, 0.098, 0, 0.0185, 0.0185, 0.075, 16, "x");
    b.cyl(-0.004, 0.098, 0, 0.0205, 0.0205, 0.01, 16, "x");
    b.cyl(0.069, 0.098, 0, 0.0205, 0.0205, 0.01, 16, "x");
    b.set(VM_GUN, 0);
    b.cyl(0.036, 0.114, 0, 0.008, 0.008, 0.01, 12, "y"); // brightness turret
    b.cyl(0.036, 0.098, 0.016, 0.008, 0.008, 0.009, 12, "z"); // battery cap
    b.set([0.13, 0.1, 0.1], 0);
    b.disc(-0.0042, 0.098, 0, 0.016, 16, "x", -1); // rear glass
    b.set([1, 0.25, 0.15], 4);
    b.disc(-0.0048, 0.098, 0, 0.003, 8, "x", -1); // the dot
    b.set([0.8, 0.32, 0.25], 4);
    b.disc(0.0792, 0.098, 0, 0.016, 16, "x", 1); // coated front lens
    // barrel, gas block with a hooded front sight, gas tube, bayonet lug, slotted muzzle device
    b.set(VM_STEEL, 0);
    b.cyl(0.4, Y, 0, 0.011, 0.0105, 0.12, 16, "x");
    b.cyl(0.4, 0.034, 0, 0.006, 0.006, 0.04, 10, "x"); // gas tube
    b.set(VM_BLK, 0);
    vmBox(b, 0.44, 0.021, 0, 0.012, 0.021, 0.012); // gas block
    b.mirrored((sd) => vmBox(b, 0.44, 0.052, sd * 0.009, 0.007, 0.012, 0.0015)); // sight wings
    vmBox(b, 0.44, 0.05, 0, 0.002, 0.009, 0.002); // post
    vmBox(b, 0.485, -0.003, 0, 0.01, 0.004, 0.004); // bayonet lug
    b.cyl(0.512, Y, 0, 0.015, 0.015, 0.048, 16, "x"); // muzzle device
    b.set([0.08, 0.08, 0.08], 0);
    b.mirrored((sd) => vmBox(b, 0.537, Y, sd * 0.0146, 0.013, 0.004, 0.001));
    vmBox(b, 0.537, Y + 0.0146, 0, 0.013, 0.001, 0.004);
    b.set([0.03, 0.03, 0.03], 0);
    b.disc(0.5602, Y, 0, 0.006, 12, "x", 1); // bore
    return b.build([0, 0, 0], 0, 0);
}
/** Rail driver (slot 3 heavy, carried like the rocket tube): a capacitor pack with three lit capacitor cans behind, a breech
 * body, two parallel rails (upper and lower) with glowing coil rings between them, a top carry handle, a side sight.
 * Bore at y 0.02 between the rails, muzzle between the rail ends at x 0.62. */
function vmRailDriver() {
    const b = new MeshBuilder(), Y = 0.02, COPPER = [0.85, 0.52, 0.25];
    // capacitor pack: body, end frames, three cans on top with lit bands, charge gauge on the left, shoulder pad
    b.set(VM_DARK, 0);
    vmBox(b, -0.29, Y, 0, 0.125, 0.056, 0.05);
    b.set(VM_BLK, 0);
    vmBox(b, -0.412, Y, 0, 0.008, 0.06, 0.054);
    vmBox(b, -0.168, Y, 0, 0.008, 0.06, 0.054);
    for (let i = 0; i < 4; i++)
        b.mirrored((sd) => vmBox(b, -0.37 + i * 0.03, -0.012, sd * 0.0505, 0.008, 0.02, 0.0012)); // cooling slots
    for (const z of [-0.031, 0, 0.031]) {
        b.set(VM_GUN, 0);
        b.cyl(-0.4, 0.09, z, 0.0145, 0.0145, 0.22, 12, "x");
        b.set(VM_LASER, 2);
        for (const x of [-0.35, -0.24])
            b.cyl(x, 0.09, z, 0.0152, 0.0152, 0.01, 12, "x", false);
        b.disc(-0.4004, 0.09, z, 0.008, 10, "x", -1); // lit end cap, facing the player
    }
    b.set(VM_LASER, 2);
    for (let i = 0; i < 5; i++)
        vmBox(b, -0.37 + i * 0.036, 0.046, -0.0508, 0.013, 0.007, 0.0008); // charge gauge
    b.set([1, 0.8, 0.1], 0);
    b.mirrored((sd) => vmBox(b, -0.23, -0.012, sd * 0.0506, 0.03, 0.02, 0.0008)); // hazard plate
    b.set(VM_GRIP, 0);
    vmBox(b, -0.3, -0.046, 0, 0.1, 0.01, 0.04); // shoulder pad
    // breech body with olive side panels
    b.set(VM_GUN, 0);
    vmBox(b, -0.06, Y, 0, 0.1, 0.052, 0.042);
    b.set(VM_OLIVE, 0);
    b.mirrored((sd) => vmBox(b, -0.06, Y, sd * 0.043, 0.075, 0.032, 0.002));
    b.set(VM_BLK, 0);
    for (const x of [-0.12, 0.0])
        for (const y of [-0.004, 0.044])
            b.mirrored((sd) => vmBox(b, x, y, sd * 0.0452, 0.004, 0.004, 0.001)); // panel bolts
    b.set(VM_LASER, 2);
    b.disc(0.0403, Y, 0, 0.016, 14, "x", 1); // breech emitter, glowing down the bore
    // the two rails with copper liners on their inner faces, tips
    b.set(VM_STEEL, 0);
    b.mirrored((sd) => vmBox(b, 0.315, Y + sd * 0.04, 0, 0.275, 0.012, 0.022));
    b.set(COPPER, 0);
    b.mirrored((sd) => b.box(0.32, Y + sd * 0.0272, 0, 0.27, 0.0012, 0.013));
    b.set(VM_BLK, 0);
    b.mirrored((sd) => vmBox(b, 0.605, Y + sd * 0.041, 0, 0.015, 0.015, 0.025)); // rail tips, ending at the muzzle
    b.set(VM_LASER, 2);
    b.mirrored((sd) => b.box(0.606, Y + sd * 0.0252, 0, 0.012, 0.0012, 0.014)); // lit emitter pads at the muzzle
    // clamps tying the rails together, and the glowing coil rings between them around the bore
    b.set(VM_DARK, 0);
    for (const x of [0.12, 0.24, 0.38, 0.52]) {
        b.mirrored((sd) => b.box(x, Y, sd * 0.0245, 0.009, 0.054, 0.003));
        b.mirrored((sd) => b.box(x, Y + sd * 0.0535, 0, 0.009, 0.003, 0.0275));
    }
    b.set(VM_LASER, 2);
    for (const x of [0.065, 0.18, 0.31, 0.45, 0.565])
        vmRing(b, x - 0.007, Y, 0, 0.0272, 0.017, 0.014, 14);
    // top carry handle
    b.set(VM_BLK, 0);
    rod(b, [-0.12, 0.07, 0], [-0.09, 0.126, 0], 0.007, 6);
    rod(b, [0.12, 0.07, 0], [0.09, 0.126, 0], 0.007, 6);
    vmBox(b, 0.0, 0.127, 0, 0.1, 0.008, 0.011);
    b.set(VM_GRIP, 0);
    b.cyl(-0.055, 0.127, 0, 0.0125, 0.0125, 0.11, 12, "x");
    // sight on the left: bracket, box, lit reticle towards the player, lens
    b.set(VM_BLK, 0);
    vmBox(b, 0.2, 0.068, -0.03, 0.015, 0.006, 0.014);
    vmBox(b, 0.2, 0.088, -0.04, 0.04, 0.014, 0.013);
    b.set([0.1, 0.12, 0.14], 0);
    b.box(0.1596, 0.088, -0.04, 0.0004, 0.01, 0.009);
    b.set([1, 0.3, 0.2], 4);
    b.box(0.159, 0.088, -0.04, 0.0004, 0.003, 0.003);
    b.set([0.6, 0.85, 1], 4);
    b.box(0.2404, 0.088, -0.04, 0.0004, 0.01, 0.009);
    // grip and trigger under the breech, fore-grip under the lower rail, power cable on the left
    vmGrip(b, -0.06, -0.032, 0.085);
    b.set(VM_BLK, 0);
    vmBox(b, 0.26, -0.037, 0, 0.022, 0.005, 0.014);
    b.set(VM_GRIP, 0);
    b.hull([[0.243, -0.04], [0.277, -0.04], [0.272, -0.105], [0.247, -0.105]], 0.012, 0.012);
    b.set(VM_BLK, 0);
    rod(b, [-0.17, -0.02, -0.05], [-0.02, -0.034, -0.05], 0.006, 6);
    rod(b, [-0.02, -0.034, -0.05], [0.07, -0.02, -0.026], 0.006, 6);
    b.set(VM_HOT, 4);
    b.cyl(0.062, -0.02, -0.027, 0.0075, 0.0075, 0.012, 8, "x"); // lit cable connector
    return b.build([0, 0, 0], 0, 0);
}
/** Man-portable mortar (slot 3 heavy, carried like the rocket tube): a short fat tube with a flared muzzle, a breech cap,
 * the base plate folded up against the underside, a sight with an elevation quadrant on the left, a trigger housing with
 * grip and a fore-grip. Bore at y 0.02, muzzle at x 0.42. */
function vmMortar() {
    const b = new MeshBuilder(), Y = 0.02, R = 0.07, BRASS = [0.82, 0.66, 0.3], B = Y - R; // B: the underside of the tube
    // tube, flare and lip, reinforcing bands, hazard band, aiming stripe
    b.set(VM_OLIVE, 0);
    b.cyl(-0.28, Y, 0, R, R, 0.61, 20, "x");
    b.cyl(0.33, Y, 0, R, 0.094, 0.08, 20, "x", false);
    b.set(VM_DARK, 0);
    vmRing(b, 0.406, Y, 0, 0.099, 0.08, 0.014, 20); // muzzle lip
    for (const [x, l] of [[-0.12, 0.03], [0.085, 0.03], [0.21, 0.03], [0.318, 0.016]])
        b.cyl(x, Y, 0, R + 0.004, R + 0.004, l, 20, "x");
    b.set([0.04, 0.04, 0.04], 0);
    b.disc(0.408, Y, 0, 0.081, 20, "x", 1); // bore
    b.set([1, 0.8, 0.1], 0);
    b.cyl(-0.235, Y, 0, R + 0.001, R + 0.001, 0.02, 20, "x", false);
    b.set(VM_WHITE, 0);
    b.box(0.28, Y + R + 0.0003, 0, 0.035, 0.0006, 0.003); // aiming stripe
    // breech: rounded stepped cap and the firing knob
    b.set(VM_DARK, 0);
    b.cyl(-0.3, Y, 0, 0.064, R + 0.004, 0.025, 20, "x");
    b.cyl(-0.325, Y, 0, 0.048, 0.064, 0.025, 20, "x");
    b.cyl(-0.34, Y, 0, 0.03, 0.048, 0.015, 20, "x");
    b.set(VM_STEEL, 0);
    b.cyl(-0.37, Y, 0, 0.017, 0.017, 0.03, 12, "x");
    // base plate folded against the underside: plate with rim rails, ribs below, hinge yoke, retaining strap
    b.set(VM_DARK, 0);
    b.cyl(-0.155, B - 0.022, 0, 0.108, 0.114, 0.014, 8, "y", true, Math.PI / 8);
    b.set(VM_BLK, 0);
    b.mirrored((sd) => vmBox(b, -0.155, B - 0.004, sd * 0.094, 0.05, 0.004, 0.007)); // raised rim rails
    b.mirrored((sd) => b.box(-0.155, B - 0.0075, sd * 0.08, 0.022, 0.0006, 0.005)); // carry cut-outs
    for (const a of [0, 1])
        b.box(-0.155, B - 0.028, 0, a ? 0.006 : 0.098, 0.008, a ? 0.098 : 0.006); // ribs below
    vmBox(b, -0.272, B - 0.008, 0, 0.012, 0.014, 0.03); // hinge yoke
    b.mirrored((sd) => b.box(-0.155, B + 0.03, sd * (R + 0.004), 0.009, 0.036, 0.002)); // strap sides
    b.cyl(-0.164, Y, 0, R + 0.003, R + 0.003, 0.018, 20, "x", false); // strap
    b.set(VM_HOT, 0);
    b.box(-0.155, 0.0, -(R + 0.0065), 0.007, 0.007, 0.001); // strap buckle
    // sight on the left: post off the band, sight body with an eyepiece, a brass elevation quadrant with ticks, a level
    const sz = -(R - 0.004), qz = -(R + 0.012);
    b.set(VM_BLK, 0);
    vmBox(b, 0.1, 0.08, sz + 0.006, 0.012, 0.022, 0.008);
    vmBox(b, 0.1, 0.114, sz, 0.03, 0.013, 0.013);
    b.cyl(0.055, 0.114, sz, 0.009, 0.009, 0.016, 12, "x");
    b.cyl(0.1, 0.093, qz - 0.003, 0.007, 0.007, 0.016, 10, "z"); // quadrant pivot
    b.set([0.6, 0.85, 1], 4);
    b.disc(0.0548, 0.114, sz, 0.0065, 12, "x", -1);
    b.disc(0.1302, 0.114, sz, 0.009, 12, "x", 1);
    b.set([0.35, 1, 0.45], 4);
    b.cyl(0.085, 0.1285, sz, 0.0035, 0.0035, 0.03, 8, "x"); // bubble level
    const qx = 0.1, qy = 0.093, qr = 0.066, arc = [];
    for (let i = 0; i <= 6; i++) {
        const a = (195 + i * 15) * Math.PI / 180;
        arc.push([qx + Math.cos(a) * qr, qy + Math.sin(a) * qr]);
    }
    b.set(BRASS, 0);
    b.hull([[qx, qy + 0.006], ...arc, [qx + 0.008, qy]], 0.0015, 0.0015, qz); // elevation quadrant
    b.set(VM_BLK, 0);
    for (let i = 0; i <= 12; i++) {
        const a = (198 + i * 7) * Math.PI / 180, r = qr - (i % 3 ? 0.005 : 0.008), h = i % 3 ? 0.0025 : 0.005;
        b.box(qx + Math.cos(a) * r, qy + Math.sin(a) * r, qz - 0.0017, 0.0009, h, 0.0004); // scale ticks
    }
    b.set([0.85, 0.15, 0.15], 0);
    rod(b, [qx, qy, qz - 0.0024], [qx + Math.cos(4.2) * 0.056, qy + Math.sin(4.2) * 0.056, qz - 0.0024], 0.0018, 4); // pointer
    // trigger housing with grip, safety and a firing-link rod to the breech; fore-grip on a clamp
    b.set(VM_GUN, 0);
    vmBox(b, 0.03, B - 0.014, 0, 0.08, 0.016, 0.022);
    vmGrip(b, -0.01, B - 0.028, 0.08);
    b.set(VM_BLK, 0);
    b.cyl(0.07, B - 0.014, -0.025, 0.006, 0.006, 0.003, 10, "z"); // safety
    b.set(VM_STEEL, 0);
    rod(b, [-0.05, B - 0.008, -0.024], [-0.29, Y - 0.03, -(R + 0.002)], 0.003, 5); // firing link
    b.set(VM_BLK, 0);
    vmBox(b, 0.21, B - 0.008, 0, 0.022, 0.008, 0.016);
    b.set(VM_GRIP, 0);
    b.hull([[0.193, B - 0.014], [0.227, B - 0.014], [0.222, B - 0.08], [0.197, B - 0.08]], 0.012, 0.012);
    return b.build([0, 0, 0], 0, 0);
}
function flViewModels() {
    const o = {};
    for (const [k, f] of [["carbine", vmCarbineHD], ["pistol", vmPistol], ["shotgun", vmShotgun], ["marksman", vmMarksman], ["launcher", vmLauncher]]) {
        o[`vm-${k}-k`] = vmSmooth(f(false));
        o[`vm-${k}-l`] = vmSmooth(f(true));
    }
    o["vm-longrifle"] = vmSmooth(vmLongRifle());
    o["vm-hmg"] = vmSmooth(vmHmg());
    o["vm-medic"] = vmSmooth(vmMedic());
    return o;
}
Object.assign(exports.VIEWMODEL_AXIS, { "vm-carbine-k": [-0.3, 0.505], "vm-carbine-l": [-0.3, 0.505], "vm-pistol-k": [-0.04, 0.263], "vm-pistol-l": [-0.04, 0.266],
    "vm-shotgun-k": [-0.32, 0.61], "vm-shotgun-l": [-0.32, 0.615], "vm-marksman-k": [-0.36, 0.697], "vm-marksman-l": [-0.36, 0.7], "vm-launcher-k": [-0.3, 0.42], "vm-launcher-l": [-0.3, 0.42],
    "vm-longrifle": [-0.38, 0.775], "vm-hmg": [-0.34, 0.77], "vm-medic": [-0.25, 0.326] ,
    "vm-trooper": [-0.32, 0.56], "vm-rail": [-0.42, 0.62], "vm-mortar": [-0.37, 0.42] });
function viewModelMeshes() {
    return { ...flViewModels(), "vm-carbine": vmSmooth(vmCarbine()), "vm-rifle": vmSmooth(vmRifle()), "vm-torch": vmTorch(), "vm-build": vmBuild(), "vm-beacon": vmBeacon(),
        "vm-beacon-supply": vmBeacon([0.35, 1, 0.45]), "vm-beacon-defensive": vmBeacon([0.3, 0.75, 1]), "vm-beacon-recon": vmBeacon([1, 0.9, 0.3]), "vm-beacon-orbital": vmBeacon([1, 0.32, 0.18]), "vm-beacon-air": vmBeacon([1, 0.6, 0.15]), "vm-flash": vmFlash(), "vm-tube": vmSmooth(vmTube()), "vm-lance": vmSmooth(vmLance()), "vm-amr": vmSmooth(vmAmr()), "vm-trooper": vmSmooth(vmTrooperRifle()), "vm-rail": vmSmooth(vmRailDriver()), "vm-mortar": vmSmooth(vmMortar()), "vm-lcannon": vmSmooth(vmLaserCannon()) };
}
// ---------------------------------------------------------------- G1: resource fields (ore deposits, gas geysers)
/** A rotated crystal: an n-sided prism from the ground with a pointed tip, tilted by (tx, tz) and turned by yaw. */
function crystal(b, x, z, h, r, tx, tz, yaw, n = 5, y0 = -0.4) {
    const ct = Math.cos(tx), st = Math.sin(tx), cz = Math.cos(tz), sz = Math.sin(tz), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const P = (u, v, w) => {
        // local: v up the crystal axis; tilt about x then z, then yaw, then translate
        let X = u, Y = v * ct - w * st, Z = v * st + w * ct;
        const X2 = X * cz - Y * sz;
        Y = X * sz + Y * cz;
        X = X2;
        return [x + X * cy - Z * sy, y0 + Y, z + X * sy + Z * cy];
    };
    const bot = [], mid = [];
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        bot.push(P(Math.cos(a) * r, 0, Math.sin(a) * r));
        mid.push(P(Math.cos(a) * r * 0.86, h * 0.72, Math.sin(a) * r * 0.86));
    }
    const tip = P(0, h, 0), c = P(0, h * 0.4, 0), base = b.col;
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        b.col = [base[0] * (i % 2 ? 0.86 : 1), base[1] * (i % 2 ? 0.86 : 1), base[2] * (i % 2 ? 0.86 : 1)];
        b.poly([bot[i], bot[j], mid[j], mid[i]], c);
        b.col = [Math.min(1, base[0] * 1.25), Math.min(1, base[1] * 1.25), Math.min(1, base[2] * 1.25)];
        b.tri(mid[i], mid[j], tip, c);
    }
    b.col = base;
}
const ORE_A = [0.62, 0.34, 0.86], ORE_B = [0.5, 0.28, 0.78], ORE_C = [0.74, 0.46, 0.95], ORE_ROCK = [0.36, 0.33, 0.36];
/** G1: one ore outcrop (about 3 m across, crystals to 5.5 m): purple crystals in a cracked rock bed, faintly self-lit
 * (material 4). Several are placed over each deposit; they shrink and thin out as its ore runs down. */
function oreMesh(spent = false) {
    const b = new MeshBuilder();
    b.grit = exports.GRIT * 1.5;
    b.set(spent ? [0.3, 0.3, 0.3] : ORE_ROCK, 0);
    b.ball(0, -0.1, 0, 2.4, 0, 0.32);
    b.ball(1.4, -0.1, 0.9, 1.3, 0, 0.45);
    b.ball(-1.2, -0.1, -1.0, 1.1, 0, 0.5);
    const C = [
        [0, 0, 5.4, 0.62, 0.05, -0.08, ORE_A], [0.9, 0.5, 3.6, 0.46, 0.35, -0.3, ORE_C], [-0.8, 0.6, 3.0, 0.42, 0.3, 0.35, ORE_B],
        [0.3, -1.0, 2.6, 0.4, -0.45, -0.1, ORE_C], [-0.9, -0.6, 4.0, 0.5, -0.25, 0.3, ORE_A], [1.6, -0.3, 1.8, 0.32, -0.1, -0.6, ORE_B], [-1.7, 0.2, 1.5, 0.3, 0.2, 0.6, ORE_C],
    ];
    for (const [x, z, h, r, tx, tz, col] of C) {
        if (spent) {
            b.set([0.36, 0.35, 0.37], 0);
            crystal(b, x, z, h * 0.28, r * 1.05, tx * 0.6, tz * 0.6, x * 3 + z);
            continue;
        }
        b.set(col, 4);
        crystal(b, x, z, h, r, tx, tz, x * 3 + z);
    }
    if (!spent) {
        b.set([0.86, 0.66, 1.0], 4);
        b.ball(0.5, 0.15, 0.2, 0.35, 0, 0.6);
        b.ball(-0.4, 0.15, -0.3, 0.3, 0, 0.6);
    } // loose shards
    return b.build([0, 0, 0], 0, 0);
}
/** G1: a gas geyser vent: a mineral-crusted mound with a glowing throat (material 4, pulsing), fumaroles and four
 * survey stakes with green lamps. The Gas Extractor, when built, sits over the throat. Radius about 6 m. */
function geyserMesh() {
    const b = new MeshBuilder();
    b.grit = exports.GRIT * 1.6;
    const CRUST = [0.66, 0.64, 0.55], CRUST2 = [0.56, 0.58, 0.5], SINTER = [0.78, 0.76, 0.66], GAS = [0.45, 1.0, 0.62];
    b.set(CRUST2, 0);
    b.cyl(0, -0.6, 0, 6.4, 4.4, 1.3, 9, "y", false, 0.2);
    b.set(CRUST, 0);
    b.cyl(0, 0.7, 0, 4.4, 2.2, 1.5, 9, "y", false, 0.55);
    b.set(SINTER, 0);
    b.cyl(0, 2.2, 0, 2.2, 1.7, 0.35, 9, "y", false, 0.9); // rim
    b.set([0.12, 0.13, 0.12], 0);
    b.disc(0, 2.56, 0, 1.7, 9, "y", 1, 0.9); // throat
    b.set(GAS, 4);
    b.disc(0, 2.58, 0, 1.1, 9, "y", 1, 0.9); // glowing gas in the throat
    for (const [x, z, s] of [[4.2, 2.6, 1], [-3.6, 3.4, 0.8], [-1.4, -4.6, 0.9]]) {
        b.set(CRUST, 0);
        b.cyl(x, -0.3, z, 1.3 * s, 0.4 * s, 1.6 * s, 6);
        b.set(GAS, 4);
        b.disc(x, -0.3 + 1.62 * s, z, 0.32 * s, 6, "y", 1);
    }
    b.set([0.42, 0.4, 0.36], 0);
    b.ball(5.0, 0, -2.2, 0.9, 0, 0.6);
    b.ball(-5.2, 0, -0.8, 0.7, 0, 0.6);
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4, x = Math.cos(a) * 7.2, z = Math.sin(a) * 7.2;
        b.set(GUN, 0);
        b.cyl(x, -0.3, z, 0.09, 0.07, 2.6, 4, "y", false);
        b.set(HAZARD, 0);
        b.box(x, 1.6, z, 0.11, 0.3, 0.11);
        b.set(GAS, 4);
        b.box(x, 2.4, z, 0.16, 0.16, 0.16);
    }
    return b.build([0, 0, 0], 0, 0);
}
function propPalette(planet) {
    switch (planet) {
        case "rust": return { rock: [0.56, 0.36, 0.25], rock2: [0.44, 0.27, 0.19], g: [[0.42, 0.36, 0.2], [0.48, 0.4, 0.22], [0.38, 0.3, 0.18], [0.52, 0.44, 0.26]], trunk: [0.3, 0.22, 0.16], tuft: [[0.62, 0.48, 0.3], [0.7, 0.55, 0.34], [0.55, 0.4, 0.26]] };
        case "pale": return { rock: [0.55, 0.56, 0.58], rock2: [0.4, 0.41, 0.44], g: [[0.5, 0.52, 0.55], [0.58, 0.6, 0.63], [0.45, 0.46, 0.5], [0.62, 0.66, 0.7]], trunk: [0.3, 0.3, 0.32], tuft: [[0.6, 0.64, 0.68], [0.7, 0.74, 0.78], [0.5, 0.52, 0.56]] };
        case "brume": return { rock: [0.36, 0.42, 0.41], rock2: [0.27, 0.32, 0.32], g: [[0.2, 0.34, 0.3], [0.24, 0.4, 0.34], [0.17, 0.29, 0.27], [0.28, 0.44, 0.37]], trunk: [0.22, 0.2, 0.18], tuft: [[0.32, 0.46, 0.4], [0.4, 0.52, 0.44], [0.26, 0.38, 0.34]] };
        case "cinder": return { rock: [0.25, 0.23, 0.23], rock2: [0.16, 0.15, 0.15], g: [[0.2, 0.18, 0.17], [0.24, 0.2, 0.18], [0.18, 0.16, 0.15], [0.3, 0.24, 0.2]], trunk: [0.12, 0.1, 0.09], tuft: [[0.32, 0.28, 0.25], [0.38, 0.3, 0.25], [0.28, 0.25, 0.23]] };
    }
    return { rock: [0.48, 0.47, 0.43], rock2: [0.4, 0.39, 0.36], g: [[0.18, 0.35, 0.24], [0.2, 0.4, 0.25], [0.24, 0.45, 0.27], [0.28, 0.5, 0.3]], trunk: [0.31, 0.23, 0.16], tuft: [[0.5, 0.56, 0.28], [0.62, 0.62, 0.34], [0.42, 0.52, 0.24]] };
}
/** A jittered, squashed icosahedron (fixed jitter from a seed). */
function boulder(b, x, y, z, r, sq, seed) {
    const m = b.mark();
    b.ball(x, y, z, r, 0, 1);
    const d = b.d;
    const off = new Map();
    for (let i = m; i < d.length; i += exports.VERTEX_FLOATS) {
        const k = `${d[i].toFixed(3)},${d[i + 1].toFixed(3)},${d[i + 2].toFixed(3)}`;
        let j = off.get(k);
        if (j === undefined) {
            j = 1 + 0.22 * (Math.abs(Math.sin(off.size * 12.9 + seed * 7.3) * 43758.5) % 1 - 0.5);
            off.set(k, j);
        }
        d[i] = x + (d[i] - x) * j * sq[0];
        d[i + 1] = y + (d[i + 1] - y) * j * sq[1];
        d[i + 2] = z + (d[i + 2] - z) * j * sq[2];
    }
    // re-derive the face normals after the jitter
    for (let i = m; i < d.length; i += exports.VERTEX_FLOATS * 3) {
        const a = [d[i], d[i + 1], d[i + 2]], bb = [d[i + 11], d[i + 12], d[i + 13]], c = [d[i + 22], d[i + 23], d[i + 24]];
        const ux = bb[0] - a[0], uy = bb[1] - a[1], uz = bb[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        const sh = ny < -0.35 ? exports.UNDER_DARK : 1 + 0.1 * ((Math.abs(Math.sin((a[0] + bb[0]) * 9.1 + c[2] * 5.3) * 437.5) % 1) - 0.5) + 0.08 * ny;
        for (let k = 0; k < 3; k++) {
            const o = i + k * exports.VERTEX_FLOATS;
            d[o + 3] = nx;
            d[o + 4] = ny;
            d[o + 5] = nz;
            d[o + 6] *= sh;
            d[o + 7] *= sh;
            d[o + 8] *= sh;
        }
    }
}
/** Rock: a main faceted boulder and a smaller one leaning on it (the concept's grey rocks). */
function rockMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.rock, 0);
    boulder(b, 0, 0.25, 0, 1.0, [1.25, 0.68, 1.0], 1);
    b.set(P.rock2, 0);
    boulder(b, 0.85, 0.1, 0.45, 0.55, [1.1, 0.75, 1.0], 2);
    return b.build([0, 0, 0], 0, 0);
}
/** Conifer (the concept's): a trunk and four stacked cones in alternating greens, each slightly offset. Off Halcyon the
 * same shape is a dead, bare snag in the planet's colours. */
function treeMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.trunk, 0);
    b.cyl(0, -0.3, 0, 0.3, 0.2, 2.4, 6, "y", false);
    let r = 2.1, y = 1.2;
    for (let i = 0; i < 4; i++) {
        b.set(P.g[i], 0);
        b.cyl(Math.sin(i * 2.1) * 0.1, y, Math.cos(i * 1.7) * 0.1, r, 0, 2.1, 7, "y", true, i * 0.7);
        r *= 0.76;
        y += 1.2;
    }
    return b.build([0, 0, 0], 0, 0);
}
/** Perf (22 Nov): the far tree (drawn once it spans under ~18 px): the same tiers and colours, 5-sided, no caps or trunk base. */
function treeMeshLo(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.trunk, 0);
    b.cyl(0, -0.3, 0, 0.42, 0.28, 2.4, 3, "y", false); // (radii widened so the fewer sides cover the same width)
    let r = 2.1, y = 1.2;
    for (let i = 0; i < 4; i++) {
        b.set(P.g[i], 0);
        b.cyl(Math.sin(i * 2.1) * 0.1, y, Math.cos(i * 1.7) * 0.1, r * 1.11, 0, 2.1, 5, "y", false, i * 0.7);
        r *= 0.76;
        y += 1.2;
    }
    return b.build([0, 0, 0], 0, 0);
}
/** Perf (22 Nov): the farthest tree (a few pixels tall): one five-sided cone in the canopy's middle shade. */
function treeMeshFar(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.g[1], 0);
    b.cyl(0, 0.6, 0, 2.35, 0, 6.6, 5, "y", false, 0.4);
    return b.build([0, 0, 0], 0, 0);
}
/** Perf: the farthest broadleaf: one eight-faced blob on the canopy (trunk dropped). */
function broadleafMeshFar(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.g[2], 0);
    blobLo(b, 0, 3.7, 0, 2.0, [1.1, 0.95, 1.1]);
    return b.build([0, 0, 0], 0, 0);
}
/** Perf: an eight-faced blob standing in for a small boulder() at a distance (same centre and squash, a little larger). */
function blobLo(b, x, y, z, r, sq) {
    const X = r * sq[0] * 1.3, Y = r * sq[1] * 1.2, Z = r * sq[2] * 1.3;
    const top = [x, y + Y, z], bot = [x, y - Y, z], ring = [[x + X, y, z], [x, y, z + Z], [x - X, y, z], [x, y, z - Z]];
    for (let k = 0; k < 4; k++) {
        const a = ring[k], c = ring[(k + 1) % 4];
        b.tri(a, c, top);
        b.tri(c, a, bot);
    }
}
/** Perf: the far broadleaf (the main canopy boulder as is, blobs for the two small ones, a 3-sided trunk). */
function broadleafMeshLo(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.trunk, 0);
    b.cyl(0, -0.3, 0, 0.24, 0.15, 3.4, 3, "y", false);
    b.set(P.g[2], 0);
    boulder(b, 0, 3.9, 0, 1.9, [1, 0.8, 1], 6);
    b.set(P.g[3], 0);
    blobLo(b, 0.8, 3.3, 0.5, 1.2, [1, 0.8, 1]);
    b.set(P.g[1], 0);
    blobLo(b, -0.7, 3.4, -0.6, 1.1, [1, 0.85, 1]);
    return b.build([0, 0, 0], 0, 0);
}
function stumpMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set([P.trunk[0] * 0.85, P.trunk[1] * 0.85, P.trunk[2] * 0.85], 0);
    b.cyl(0, -0.2, 0, 0.38, 0.26, 1.6, 5, "y", false);
    b.set([0.14, 0.12, 0.1], 0);
    b.cyl(0, 1.4, 0, 0.26, 0.06, 0.6, 5, "y", false);
    b.set(P.trunk, 0);
    b.cyl(0.2, 0.9, 0, 0.08, 0.04, 0.9, 4, "x", false);
    return b.build([0, 0, 0], 0, 0);
}
function grassTuftMesh(planet = "halcyon") {
    // a clump of broad leaning blades, both faces; 20 triangles
    const b = new MeshBuilder(), P = propPalette(planet);
    const blade = (a, lean, h, w, col) => {
        b.set(col, 0);
        const c = Math.cos(a), s = Math.sin(a), px = -s * w, pz = c * w;
        const tip = [c * lean, h, s * lean];
        b.tri([px, 0, pz], [-px, 0, -pz], tip);
        b.tri([-px, 0, -pz], [px, 0, pz], tip);
    };
    const [G1, G2, G3] = P.tuft;
    blade(0.2, 0.35, 0.7, 0.16, G1);
    blade(1.4, 0.4, 0.55, 0.15, G2);
    blade(2.5, 0.3, 0.8, 0.16, G3);
    blade(3.6, 0.45, 0.5, 0.15, G2);
    blade(4.6, 0.38, 0.65, 0.15, G1);
    blade(5.5, 0.25, 0.6, 0.16, G2);
    blade(0.9, 0.15, 0.85, 0.12, G3);
    blade(3.0, 0.2, 0.8, 0.12, G1);
    blade(2.0, 0.5, 0.45, 0.14, G2);
    blade(5.0, 0.5, 0.5, 0.14, G3);
    return b.build([0, 0, 0], 0, 0);
}
function bushMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.g[2], 0);
    boulder(b, 0, 0.45, 0, 0.85, [1.2, 0.72, 1.0], 3);
    b.set(P.g[3], 0);
    boulder(b, 0.5, 0.4, 0.3, 0.55, [1.1, 0.8, 1.0], 4);
    b.set(P.g[1], 0);
    boulder(b, -0.4, 0.35, -0.35, 0.5, [1.1, 0.75, 1.0], 5);
    return b.build([0, 0, 0], 0, 0);
}
function broadleafMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    b.set(P.trunk, 0);
    b.cyl(0, -0.3, 0, 0.24, 0.15, 3.4, 5, "y", false);
    b.set(P.g[2], 0);
    boulder(b, 0, 3.9, 0, 1.9, [1, 0.8, 1], 6);
    b.set(P.g[3], 0);
    boulder(b, 0.8, 3.3, 0.5, 1.2, [1, 0.8, 1], 7);
    b.set(P.g[1], 0);
    boulder(b, -0.7, 3.4, -0.6, 1.1, [1, 0.85, 1], 8);
    return b.build([0, 0, 0], 0, 0);
}
function pebbleMesh(planet = "halcyon") { const b = new MeshBuilder(), P = propPalette(planet); b.set(P.rock, 0); boulder(b, 0, 0.1, 0, 1, [1, 0.45, 1], 9); return b.build([0, 0, 0], 0, 0); }
/** Rock spire for the rock-forest / ruins cells off Halcyon: rust sandstone stacks, pale glass shards, brume ruined
 * pillars, cinder basalt columns. */
function spireMesh(planet = "halcyon") {
    const b = new MeshBuilder(), P = propPalette(planet);
    if (planet === "cinder") {
        for (const [x, z, h] of [[0, 0, 7], [1.3, 0.4, 5], [-0.9, 1.0, 4], [0.4, -1.3, 3.2], [-1.2, -0.6, 2.2]]) {
            b.set(h > 4 ? P.rock : P.rock2, 0);
            b.cyl(x, -0.5, z, 0.75, 0.7, h, 6, "y", true, x);
        }
        return b.build([0, 0, 0], 0, 0);
    }
    if (planet === "pale") {
        b.set(GLASS, 0);
        crystal(b, 0, 0, 6, 0.9, 0.12, -0.1, 0.3, 5);
        crystal(b, 1.1, 0.6, 3.5, 0.6, 0.4, -0.3, 1.0, 5);
        crystal(b, -0.8, -0.6, 3, 0.5, -0.3, 0.35, 2.0, 5);
        b.set(P.rock2, 0);
        boulder(b, 0, 0, 0, 1.6, [1.2, 0.4, 1], 10);
        return b.build([0, 0, 0], 0, 0);
    }
    if (planet === "brume") {
        b.set(CON2, 0);
        b.cyl(0, -0.5, 0, 0.8, 0.7, 6, 6, "y", false);
        b.set(P.rock, 0);
        b.box(0.2, 5.6, 0, 1.2, 0.3, 0.9);
        b.set(CON2, 0);
        b.cyl(2.6, -0.5, 0.4, 0.8, 0.75, 2.6, 6, "y", true, 0.4);
        b.set(P.rock2, 0);
        boulder(b, 1.4, 0.1, -1.0, 0.9, [1.3, 0.5, 1], 11);
        return b.build([0, 0, 0], 0, 0);
    }
    b.set(P.rock, 0);
    b.cyl(0, -0.5, 0, 1.8, 1.2, 4.0, 7, "y", false);
    b.set(P.rock2, 0);
    b.cyl(0, 3.5, 0, 1.3, 1.5, 1.2, 7, "y", false, 0.3);
    b.set(P.rock, 0);
    b.cyl(0, 4.7, 0, 1.5, 1.0, 1.4, 7, "y", true, 0.6);
    b.set(P.rock2, 0);
    boulder(b, 1.8, 0.1, 0.6, 0.9, [1.2, 0.6, 1], 12);
    return b.build([0, 0, 0], 0, 0);
}
/** Base dressing (placed round structures): crate stacks with a barrel, a sandbag line, a lamp post, a pipe run. */
function dressingMesh(kind) {
    const b = new MeshBuilder();
    b.grit = exports.GRIT;
    if (kind === "crates") {
        crates(b, 0, 0, 3);
        b.set(OLIVE, 0);
        b.box(0.55, 1.35, 0, 0.42, 0.42, 0.42);
        b.set([0.48, 0.24, 0.17], 0);
        b.cyl(-1.0, 0, -0.3, 0.4, 0.4, 1.1, 8);
        b.cyl(-1.1, 0, 0.6, 0.4, 0.4, 1.1, 8);
        b.set(STEEL, 0);
        b.cyl(-1.0, 0.5, -0.3, 0.42, 0.42, 0.08, 8, "y", false);
    }
    else if (kind === "sandbags") {
        const C = [[0.6, 0.55, 0.42], [0.55, 0.5, 0.38], [0.64, 0.58, 0.45]];
        for (let i = 0; i < 6; i++) {
            b.set(C[i % 3], 0);
            b.ball(-2.6 + i * 1.05, 0.22, 0, 0.58, 0, 0.42);
        }
        for (let i = 0; i < 5; i++) {
            b.set(C[(i + 1) % 3], 0);
            b.ball(-2.1 + i * 1.05, 0.6, 0, 0.56, 0, 0.4);
        }
    }
    else if (kind === "lamp") {
        b.set(STEEL, 0);
        b.cyl(0, -0.2, 0, 0.12, 0.09, 5.6, 5, "y", false);
        b.box(0.35, 5.4, 0, 0.45, 0.08, 0.15);
        b.set([1.0, 0.92, 0.7], 4);
        b.box(0.6, 5.28, 0, 0.25, 0.05, 0.12);
        b.set(CON2, 0);
        b.box(0, 0.1, 0, 0.35, 0.3, 0.35);
    }
    else {
        b.set(DARK, 0);
        b.hull([[-1.4, 0], [1.2, 0], [1.6, 0.3], [-0.6, 0.6]], 0.8, 0.5);
        b.set(GUN, 0);
        b.box(0.4, 0.2, 1.2, 1.0, 0.08, 0.3);
        b.set([0.32, 0.2, 0.14], 0);
        b.cyl(-1.2, 0.1, -1.0, 0.25, 0.25, 1.4, 6, "x", false);
        b.set(DARK, 0);
        boulder(b, 1.6, 0, -0.8, 0.4, [1.3, 0.5, 1], 13);
    }
    return b.build([0, 0, 0], 0, 0);
}
