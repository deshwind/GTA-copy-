'use strict';
// Shared maths, seeded randomness, geometry batching and static collision.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
{ const c = THREE.Color.prototype.clone; THREE.Color.prototype.clone = function () { const q = c.call(this); q.lay = this.lay; return q; }; }
// lay names the photo surface (see gfx.js) used wherever this colour is painted.
const col = (h, lay) => { const c = new THREE.Color(h).convertSRGBToLinear(); if (lay) c.lay = LAY[lay]; return c; };

function RNG(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + f() * (b - a);
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(h(xi, zi), h(xi + 1, zi), u), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v);
}

// Collects many shapes into one vertex-coloured mesh, so the whole city is a handful of draw calls.
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; }
  geo(g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g.clone();
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    g.applyMatrix4(m);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); }
    for (let i = 0; i < P.length / 3; i++) { this.c.push(color.r, color.g, color.b); this.u.push(0, 0); this.l.push(color.lay || 0); }
    return this;
  }
  box(w, h, d, color, x, y, z, ry = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); }
  cyl(r0, r1, h, seg, color, x, y, z) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y + h / 2, z); }
  // a,b,c,d counter-clockwise from outside
  quad(a, b, c, d, color, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    for (const [v, k] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]);
      this.u.push(uv[k * 2], uv[k * 2 + 1]); this.c.push(color.r, color.g, color.b); this.l.push(color.lay || 0);
    }
    return this;
  }
  flat(x0, z0, x1, z1, y, color) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(this.l), 1)); return g;
  }
  // Same triangles as several meshes, one per map cell, so whatever is off screen is skipped.
  chunks(mat, cast = true, receive = true, cell = 118) {
    const M = new Map(), g = new THREE.Group(); for (let i = 0; i < this.p.length; i += 9) { const k = Math.floor((this.p[i] + this.p[i + 3] + this.p[i + 6]) / 3 / cell) + ',' + Math.floor((this.p[i + 2] + this.p[i + 5] + this.p[i + 8]) / 3 / cell); let b = M.get(k); if (!b) M.set(k, b = new Batch()); const v = i / 3; for (let j = 0; j < 9; j++) { b.p.push(this.p[i + j]); b.n.push(this.n[i + j]); b.c.push(this.c[i + j]); } for (let j = 0; j < 6; j++) b.u.push(this.u[v * 2 + j]); for (let j = 0; j < 3; j++) b.l.push(this.l[v + j]); }
    for (const b of M.values()) g.add(b.mesh(mat, cast, receive)); return g;
  }
  mesh(mat, cast = true, receive = true) {
    const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; return m;
  }
}

// Static colliders: axis-aligned boxes and vertical cylinders in a spatial hash.
const Solid = {
  cell: 20, map: new Map(), all: [],
  key(i, j) { return i * 4096 + j; },
  insert(o, x0, x1, z0, z1) {
    const c = this.cell; this.all.push(o);
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = this.key(i, j); if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(o);
    }
  },
  box(x, z, w, d, y0, y1) { const o = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 }; this.insert(o, o.x0, o.x1, o.z0, o.z1); return o; },
  post(x, z, r, y0, y1) { const o = { round: true, x, z, r, y0, y1 }; this.insert(o, x - r, x + r, z - r, z + r); return o; },
  near(x, z) { return this.map.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || []; },
  // Pushes a circle out of anything solid. hit(nx,nz,depth) is called for every contact.
  push(pos, r, y, h, hit) {
    const seen = new Set(), c = this.cell;
    for (let i = Math.floor((pos.x - r) / c); i <= Math.floor((pos.x + r) / c); i++) for (let j = Math.floor((pos.z - r) / c); j <= Math.floor((pos.z + r) / c); j++) {
      const L = this.map.get(this.key(i, j)); if (!L) continue;
      for (const o of L) {
        if (seen.has(o)) continue; seen.add(o);
        if (y > o.y1 - 0.55 || y + h < o.y0) continue;
        let nx, nz, pen;
        if (o.round) {
          const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz) || 1e-4;
          if (d >= r + o.r) continue; nx = dx / d; nz = dz / d; pen = r + o.r - d;
        } else {
          const cx = clamp(pos.x, o.x0, o.x1), cz = clamp(pos.z, o.z0, o.z1), dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
          if (d > r) continue;
          if (d > 1e-4) { nx = dx / d; nz = dz / d; pen = r - d; }
          else {
            const a = [pos.x - o.x0, o.x1 - pos.x, pos.z - o.z0, o.z1 - pos.z], m = Math.min(...a), k = a.indexOf(m);
            nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; pen = m + r;
          }
        }
        pos.x += nx * pen; pos.z += nz * pen; if (hit) hit(nx, nz, pen);
      }
    }
  },
  // Distance along a ray to the first solid or the ground, or max.
  ray(o, d, max, ground = true) {
    const c = this.cell, seen = new Set(); let best = max;
    let i = Math.floor(o.x / c), j = Math.floor(o.z / c);
    const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    let tx = ((i + (si > 0 ? 1 : 0)) * c - o.x) * ix, tz = ((j + (sj > 0 ? 1 : 0)) * c - o.z) * iz, t = 0;
    while (t < best) {
      const L = this.map.get(this.key(i, j));
      if (L) for (const b of L) {
        if (seen.has(b)) continue; seen.add(b);
        const x0 = b.round ? b.x - b.r : b.x0, x1 = b.round ? b.x + b.r : b.x1, z0 = b.round ? b.z - b.r : b.z0, z1 = b.round ? b.z + b.r : b.z1;
        let a = (x0 - o.x) * ix, e = (x1 - o.x) * ix, lo = Math.min(a, e), hi = Math.max(a, e);
        a = (b.y0 - o.y) * iy; e = (b.y1 - o.y) * iy; lo = Math.max(lo, Math.min(a, e)); hi = Math.min(hi, Math.max(a, e));
        a = (z0 - o.z) * iz; e = (z1 - o.z) * iz; lo = Math.max(lo, Math.min(a, e)); hi = Math.min(hi, Math.max(a, e));
        if (hi >= Math.max(lo, 0) && lo < best && hi > 0) best = Math.max(lo, 0);
      }
      if (tx < tz) { t = tx; tx += c * Math.abs(ix); i += si; } else { t = tz; tz += c * Math.abs(iz); j += sj; }
    }
    if (ground) for (let s = 1; s < best; s += Math.max(1, s * 0.04)) if (o.y + d.y * s < terrainH(o.x + d.x * s, o.z + d.z * s) - 0.05) { best = Math.max(0, s - 1); break; }
    return best;
  }
};
