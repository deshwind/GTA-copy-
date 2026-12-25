'use strict';
// The island: height field, road graph, districts, buildings, props, sky and sea.
const X0 = -700, X1 = 500, Z0 = -450, Z1 = 450, CELL = 5, NX = (X1 - X0) / CELL + 1, NZ = (Z1 - Z0) / CELL + 1;
const GX = 8, GZ = 7, PITCH = 70, GRID0 = -210, CITY_Y = 3, KERB = 0.15;
const LAYOUT = ['HHHSSSY', 'HPHSTTS', 'SPSTTTS', 'HSQTTSW', 'HHSCSKW', 'HHSSRWF'];
const PLACE = {
  cannery: { x: 175, z: 124 }, yard: { x: 245, z: -156 }, police: { x: -35, z: 54 }, clinic: { x: 35, z: 124 }, respray: { x: 105, z: 194 },
  shop: { x: -46.4, z: -17.2 }, pier: { x: 70, z: 300 }, race: { x: -210, z: 196 }, quay: { x: 345, z: 135 }, summit: { x: -402, z: -78 }, light: { x: 318, z: -218 }, start: { x: 18, z: 226 }
};
const heights = new Float32Array(NX * NZ), roadDist = new Float32Array(NX * NZ).fill(999);
const nodes = [], edges = [], platforms = [], ramps = [], mapRects = [];
const W = { group: new THREE.Group(), night: 0, hour: 16.4, lampPools: null, kerb: new Set() };

const inCity = (x, z) => x > -217 && x < 287 && z > -217 && z < 217;
function rawHeight(x, z) {
  const r = Math.pow(Math.pow(Math.abs(x + 90) / 500, 4) + Math.pow(Math.abs(z) / 330, 4), 0.25) + (vnoise(x / 70, z / 70) - 0.5) * 0.05;
  const t = (1 - r) * 330;
  let h = t < 0 ? Math.max(-12, t * 0.28) : Math.min(3, t * 0.1);
  const m = smooth(-236, -300, x) * smooth(0, 45, t);
  if (m > 0) {
    const d = Math.hypot(x + 400, z + 90), e = Math.hypot(x + 452, z - 150);
    h += m * (Math.min(76, 88 * Math.exp(-d * d / 9000)) + 34 * Math.exp(-e * e / 3200) + 5 * vnoise(x / 40 + 9, z / 40));
  }
  const q = Math.max(290 - x, x - 400, 40 - z, z - 230); // quay
  if (q < 0) h = 3; else if (q < 5 && x > 290) h = Math.min(h, 3);
  const c = Math.max(-225 - x, x - 295, -225 - z, z - 225);
  return c <= 0 ? CITY_Y : c < 25 ? lerp(CITY_Y, h, c / 25) : h;
}
function terrainH(x, z) {
  const fx = (x - X0) / CELL, fz = (z - Z0) / CELL, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return -12;
  const u = fx - i, v = fz - j, k = j * NX + i, a = heights[k], d = heights[k + 1], b = heights[k + NX], c = heights[k + NX + 1];
  return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c);
}
function onRoad(x, z) {
  if (inCity(x, z)) { const a = ((x - GRID0) % PITCH + PITCH) % PITCH, b = ((z - GRID0) % PITCH + PITCH) % PITCH; return Math.min(a, PITCH - a) < 7 || Math.min(b, PITCH - b) < 7; }
  const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL); return i >= 0 && j >= 0 && i < NX && j < NZ && roadDist[j * NX + i] < 7;
}
// Decks and stunt ramps, filed by place.
const Decks = { n: -1, map: new Map(), sort() { this.n = platforms.length + ramps.length; this.map.clear(); const put = (k, o, x0, x1, z0, z1) => { for (let i = Math.floor(x0 / 20); i <= Math.floor(x1 / 20); i++) for (let j = Math.floor(z0 / 20); j <= Math.floor(z1 / 20); j++) { const q = Solid.key(i, j); if (!this.map.has(q)) this.map.set(q, { p: [], r: [] }); this.map.get(q)[k].push(o); } }; for (const p of platforms) put('p', p, p.x0, p.x1, p.z0, p.z1); for (const r of ramps) put('r', r, r.x - r.len, r.x + r.len, r.z - r.len, r.z + r.len); } };
// Walkable / drivable height below y, including roofs, piers and ramps.
function groundAt(x, z, y = 1e9) {
  let g = inCity(x, z) ? CITY_Y + (onRoad(x, z) ? 0 : KERB) : terrainH(x, z);
  if (W.wells) for (const w of W.wells) if (x > w.x0 && x < w.x1 && z > w.z1 && z < w.z0 && (z > w.lid || y < w.y0 - .9)) return z > w.f ? lerp(w.y1, w.y0, (z - w.f) / (w.z0 - w.f)) : w.y1;
  if (Decks.n !== platforms.length + ramps.length) Decks.sort(); const D = Decks.map.get(Solid.key(Math.floor(x / 20), Math.floor(z / 20)));
  if (D) for (const p of D.p) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && y > p.y - 1 && p.y > g) g = p.y;
  for (const o of Solid.near(x, z)) if (!o.round && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && y >= o.y1 - 0.55 && o.y1 > g) g = o.y1;
  if (D) for (const r of D.r) {
    const dx = x - r.x, dz = z - r.z, f = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), s = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
    if (Math.abs(f) < r.len / 2 && Math.abs(s) < r.w / 2) { const h = r.y + r.h * (f / r.len + 0.5); if (h > g && y > h - 1.1) g = h; }
  }
  return g;
}

/* ---------- roads ---------- */
function buildRoadData() {
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) nodes.push({ x: GRID0 + i * PITCH, z: GRID0 + j * PITCH, e: [], city: true });
  const N = (i, j) => j * GX + i;
  const link = (a, b, pts, half, city) => {
    let len = 0; for (let i = 1; i < pts.length; i++) len += dist2(pts[i].x, pts[i].z, pts[i - 1].x, pts[i - 1].z);
    const e = { id: edges.length, a, b, pts, half, city, len, lanes: [] }; edges.push(e); nodes[a].e.push(e); nodes[b].e.push(e); return e;
  };
  const straight = (a, b) => { const A = nodes[a], B = nodes[b], p = []; for (let k = 0; k <= 7; k++) p.push({ x: lerp(A.x, B.x, k / 7), z: lerp(A.z, B.z, k / 7) }); link(a, b, p, 7, true); };
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { if (i < GX - 1) straight(N(i, j), N(i + 1, j)); if (j < GZ - 1) straight(N(i, j), N(i, j + 1)); }
  const curve = P => {
    const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
    return c.getSpacedPoints(Math.round(c.getLength() / 4)).map(v => ({ x: v.x, z: v.z, y: rawHeight(v.x, v.z) }));
  };
  const relax = (p, y0, y1, pin) => {
    p[0].y = y0; if (y1 !== undefined) p[p.length - 1].y = y1;
    for (let k = 0; k < 60; k++) for (let i = 1; i < p.length - 1; i++) p[i].y = pin && pin(p[i]) || Math.max(1.8, (p[i - 1].y + p[i].y * 2 + p[i + 1].y) / 4);
    return p;
  };
  const nearest = (p, x, z) => p.reduce((b, q, i) => dist2(q.x, q.z, x, z) < dist2(p[b].x, p[b].z, x, z) ? i : b, 0);
  const node = p => { nodes.push({ x: p.x, z: p.z, e: [], city: false }); return nodes.length - 1; };
  const A = relax(curve([[-210, -210], [-270, -235], [-360, -245], [-460, -225], [-530, -150], [-550, -40], [-545, 70], [-510, 170], [-430, 235], [-330, 245], [-260, 225], [-210, 210]]), 3, 3);
  const ka = nearest(A, -545, 70), nA = node(A[ka]);
  const B = relax(curve([[-210, 0], [-270, 5], [-330, 25], [-400, 45], [-470, 55], [A[ka].x, A[ka].z]]), 3, A[ka].y, q => q.x > -288 && q.x < -234 ? 5.2 : 0);
  const kb = nearest(B, -330, 25), nB = node(B[kb]);
  const C = relax(curve([[B[kb].x, B[kb].z], [-310, -30], [-320, -95], [-360, -140], [-415, -150], [-455, -120], [-460, -75], [-430, -45], [-390, -50], [-368, -78], [-388, -92], [-402, -80]]), B[kb].y);
  const nC = node(C[C.length - 1]);
  link(N(0, 0), nA, A.slice(0, ka + 1), 5.5); link(nA, N(0, 6), A.slice(ka), 5.5);
  link(N(0, 3), nB, B.slice(0, kb + 1), 5.5); link(nB, nA, B.slice(kb), 5.5); link(nB, nC, C, 5.5);
  return [A, B, C];
}
// Right-hand lane points for an edge, driven from node `from`.
function lane(e, from) {
  const k = e.a === from ? 0 : 1; if (e.lanes[k]) return e.lanes[k];
  const p = k ? e.pts.slice().reverse() : e.pts, out = [], off = e.half * 0.5; let s = 0;
  const step = e.city ? 1 : 2;
  for (let i = 0; i < p.length; i += step) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = dist2(a.x, a.z, b.x, b.z), fx = (b.x - a.x) / l, fz = (b.z - a.z) / l;
    s = i / (p.length - 1) * e.len; if (s < 9 || s > e.len - 9) continue;
    out.push({ x: p[i].x - fz * off, z: p[i].z + fx * off });
  }
  const to = k ? e.a : e.b, A = p[0], Z = p[p.length - 1];
  if (e.city) out[out.length - 1].stop = Math.abs(Z.x - A.x) > Math.abs(Z.z - A.z) ? 1 : 2;
  out[out.length - 1].node = to; return e.lanes[k] = out;
}
function nearestEdge(x, z) {
  let best = null, bd = 1e9;
  for (const e of edges) for (let i = 0; i < e.pts.length; i++) { const d = dist2(e.pts[i].x, e.pts[i].z, x, z); if (d < bd) { bd = d; best = { e, i, d }; } }
  return best;
}
// Shortest route along roads. Returns centre-line points, plus the node list in .nodes.
function route(ax, az, bx, bz) {
  const s = nearestEdge(ax, az), t = nearestEdge(bx, bz);
  const seg = (e, i, j) => i <= j ? e.pts.slice(i, j + 1) : e.pts.slice(j, i + 1).reverse();
  if (s.e === t.e) { const r = seg(s.e, s.i, t.i); r.nodes = []; r.edges = [s.e]; return r; }
  const D = nodes.map(() => 1e9), prev = [], done = [], frac = (q, n) => (n === q.e.a ? q.i : q.e.pts.length - 1 - q.i) / (q.e.pts.length - 1) * q.e.len;
  D[s.e.a] = frac(s, s.e.a); D[s.e.b] = frac(s, s.e.b);
  for (;;) {
    let u = -1; for (let i = 0; i < nodes.length; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i;
    if (u < 0) break; done[u] = true;
    for (const e of nodes[u].e) { const v = e.a === u ? e.b : e.a; if (D[u] + e.len < D[v]) { D[v] = D[u] + e.len; prev[v] = { u, e }; } }
  }
  let n = D[t.e.a] + frac(t, t.e.a) < D[t.e.b] + frac(t, t.e.b) ? t.e.a : t.e.b;
  let pts = seg(t.e, n === t.e.a ? 0 : t.e.pts.length - 1, t.i); const ns = [n], es = [t.e];
  while (prev[n]) { const { u, e } = prev[n]; es.unshift(e); pts = seg(e, e.a === u ? 0 : e.pts.length - 1, e.a === u ? e.pts.length - 1 : 0).concat(pts); n = u; ns.unshift(n); }
  pts = seg(s.e, s.i, n === s.e.a ? 0 : s.e.pts.length - 1).concat(pts); es.unshift(s.e); pts.nodes = ns; pts.edges = es; return pts;
}

/* ---------- textures ---------- */
function canvasTex(w, h, draw, repeat = true, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
function facadeMaterials() {
  const m = {}; for (const f of FACADES) m[f] = GFX.facade(f);
  m.shop = new THREE.MeshPhysicalMaterial({ map: tex('shops.c', true, true), emissiveMap: tex('shops.c', true, true), color: 0x8a8a8a, emissive: 0xffffff, emissiveIntensity: .2, roughness: .35, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, vertexColors: true, envMapIntensity: 1.3 });
  m.win = new THREE.MeshPhysicalMaterial({ color: 0x0c1114, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, vertexColors: true, envMapIntensity: 1.5 });
  m.winlit = new THREE.MeshPhysicalMaterial({ color: 0x3a332a, emissive: col('#ffcf8a'), emissiveIntensity: 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .02, vertexColors: true, envMapIntensity: 1.5 }); return m;
}

/* ---------- builder ---------- */
const mats = {};
function buildWorld(scene) {
  const country = buildRoadData(), R = RNG(20240), B = new Batch(), glow = [], pools = new Batch(), props = [], trees = { palm: [], round: [], pine: [] };
  scene.add(W.group);

  // Height field, with country roads graded into the hills and a level yard for the petrol station on the hill road.
  const PAD = { x0: -284, x1: -236, z0: -46, z1: -1.6, y: 0 }; { let n = 0; for (const p of country[1]) if (p.x > PAD.x0 && p.x < PAD.x1) { PAD.y += p.y; n++; } PAD.y = PAD.y / n + .06; }
  const segs = []; for (const P of country) for (let i = 1; i < P.length; i++) segs.push([P[i - 1], P[i]]);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i; let h = rawHeight(x, z);
    if (x < -180) {
      let bd = 1e9, by = 0;
      for (const [a, b] of segs) {
        if (Math.abs(a.x - x) > 34 || Math.abs(a.z - z) > 34) continue;
        const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), d = dist2(x, z, a.x + dx * t, a.z + dz * t);
        if (d < bd) { bd = d; by = lerp(a.y, b.y, t); }
      }
      roadDist[k] = bd; if (bd < 26 && !inCity(x, z)) h = lerp(by, h, smooth(11, 26, bd));
      const q = Math.hypot(Math.max(PAD.x0 - x, x - PAD.x1, 0), Math.max(PAD.z0 - z, z - PAD.z1, 0)); if (q < 16 && bd > 7) { h = lerp(PAD.y - .3, h, smooth(3, 16, q)); roadDist[k] = Math.min(roadDist[k], q); }
    }
    heights[k] = h;
  }
  const tg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX - 1, NZ - 1); tg.rotateX(-Math.PI / 2); tg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const tp = tg.attributes.position, tc = new Float32Array(tp.count * 3);
  const cs = { grass: col('#3c4c30'), dry: col('#5f6042'), wheat: col('#b8964a'), crop: col('#55702f'), sand: col('#dcc79c'), wet: col('#94805c'), deep: col('#3a5f58'), rock: col('#8b8274') }, tw = new Float32Array(tp.count * 3);
  const c = new THREE.Color();
  for (let k = 0; k < tp.count; k++) {
    const x = tp.getX(k), z = tp.getZ(k), h = heights[k], slope = Math.hypot(terrainH(x + 4, z) - terrainH(x - 4, z), terrainH(x, z + 4) - terrainH(x, z - 4)) / 8, n = vnoise(x / 28, z / 28);
    const rk = smooth(.45, .75, slope + (vnoise(x / 9, z / 9) - .5) * .25), sd = Math.max(1 - smooth(1.9, 2.95, h), x > -215 && x < 292 ? smooth(236, 247, z + (vnoise(x / 14, z / 14) - .5) * 12) : 0);
    c.copy(cs.grass).lerp(cs.dry, smooth(.25, .85, n) * .85); if (x < -245 && x > -325 && z > 92 && z < 200) c.copy(Math.floor((z + 1000) / 20) % 2 ? cs.wheat : cs.crop);
    c.lerp(cs.rock, rk); c.lerp(cs.sand, sd); c.lerp(cs.wet, 1 - smooth(.1, .75, h)); c.lerp(cs.deep, 1 - smooth(-7, -.5, h)); tw[k * 3] = Math.max(.001, 1 - rk - sd); tw[k * 3 + 1] = sd; tw[k * 3 + 2] = rk * (1 - sd);
    tc[k * 3] = c.r; tc[k * 3 + 1] = c.g; tc[k * 3 + 2] = c.b; // Under the city the land drops away; its first row outside is pulled in to meet the edge of the road.
    const inX = x > -217 && x < 287, inZ = z > -217 && z < 217; if (inX && inZ) { const ex = x === -215 ? -217 : x === 285 ? 287 : 0, ez = Math.abs(z) === 215 ? Math.sign(z) * 217 : 0; if (ex) tp.setX(k, ex); if (ez) tp.setZ(k, ez); tp.setY(k, ex || ez ? CITY_Y - .03 : Square.under(x, z) ? -5 : h - .6); } else tp.setY(k, h);
  }
  tg.setAttribute('mixw', new THREE.BufferAttribute(tw, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const land = new THREE.Mesh(tg, GFX.surface({ roughness: 1 }, true)); land.receiveShadow = true; land.renderOrder = 1; W.group.add(land);

  // Asphalt and markings.
  const road = new Batch(), mark = new Batch(), asphalt = col('#4e4c49', 'asphalt'), asphalt2 = col('#565450', 'asphalt'), white = col('#d6d3c9', 'asphalt'), yellow = col('#a98435', 'asphalt');
  const town = new Batch(); for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) for (const [a, b, e, f] of Square.cut(-217 + i * 63, -217 + j * 62, -217 + (i + 1) * 63, -217 + (j + 1) * 62)) town.flat(a, b, e, f, CITY_Y, asphalt); W.group.add(town.chunks(GFX.surface({ roughness: .92 }), false));
  for (const e of edges) {
    if (e.city) {
      const a = e.pts[0], b = e.pts[7], ns = a.x === b.x, q = (s, o, l, w, cc) => ns ? mark.flat(a.x + o - w / 2, a.z + s, a.x + o + w / 2, a.z + s + l, 3.03, cc) : mark.flat(a.x + s, a.z + o - w / 2, a.x + s + l, a.z + o + w / 2, 3.03, cc);
      for (let s = 13; s < 56; s += 6) q(s, 0, 3, 0.18, yellow);
      for (const s of [8, 59.4]) for (let o = -6; o <= 6; o += 1.5) q(s, o, 2.6, 0.7, white);
      q(11.6, 3.5, 0.4, 6.4, white); q(58, -3.5, 0.4, 6.4, white);
    } else {
      const P = e.pts, off = [-5.5, -2.7, 0, 2.7, 5.5]; let prev = null;
      for (let i = 0; i < P.length - 1; i++) for (let s = 0; s < 2; s++) {
        const a = P[i], b = P[i + 1], t = s / 2, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), p0 = P[Math.max(0, i - 1)], p1 = P[Math.min(P.length - 1, i + 2)], l = dist2(p0.x, p0.z, p1.x, p1.z), fx = (p1.x - p0.x) / l, fz = (p1.z - p0.z) / l;
        const at = (o, y) => { const X = x - fz * o, Z = z + fx * o; return [X, terrainH(X, Z) + y, Z]; };
        const row = off.map(o => at(o, 0.08)), ln = [-5.2, -5, -0.1, 0.1, 5, 5.2].map(o => at(o, 0.12));
        if (prev) { for (let k = 0; k < 4; k++) road.quad(prev.row[k], prev.row[k + 1], row[k + 1], row[k], asphalt2); mark.quad(prev.ln[0], prev.ln[1], ln[1], ln[0], white); mark.quad(prev.ln[4], prev.ln[5], ln[5], ln[4], white); if (i % 3) mark.quad(prev.ln[2], prev.ln[3], ln[3], ln[2], yellow); }
        prev = { row, ln };
      }
    }
  }
  // Ribbon winding depends on direction, so draw both sides.
  for (const b of [road, mark]) for (let i = 0; i < b.n.length; i++) b.n[i] = i % 3 === 1 ? 1 : 0;
  W.group.add(road.chunks(GFX.surface({ userUp: true, roughness: 0.92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), false));
  W.group.add(mark.chunks(GFX.surface({ userUp: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false));

  // Buildings.
  const F = facadeMaterials(), FB = {}; for (const k in F) FB[k] = new Batch(); Object.assign(mats, F); 
  const roofC = ['#77746f', '#837b71', '#686d70'].map(h => col(h, 'concrete')), concrete = col('#b9b5ab', 'concrete'), dark = col('#26292c'), steel = col('#868d91', 'steel');
  Build.B = B; Build.dark = col('#1c1e20'); Build.tar = col('#5a5752', 'asphalt'); Kit.load(); const FT = {};
  const walls = (style, x, z, w, d, y, h, tint) => {
    if (!FT[style]) { for (const [a, b, c, e] of [[x - w / 2, z + d / 2, x + w / 2, z + d / 2], [x + w / 2, z + d / 2, x + w / 2, z - d / 2], [x + w / 2, z - d / 2, x - w / 2, z - d / 2], [x - w / 2, z - d / 2, x - w / 2, z + d / 2]]) B.quad([a, y, b], [c, y, e], [c, y + h, e], [a, y + h, b], tint); return; }
    const [nc, cw, nr, ch, of] = FT[style], a = w / 2, b = d / 2, y1 = y + h, V0 = of / nr, V1 = V0 + Math.max(1, Math.round(h / ch)) / nr, tn = new THREE.Color(1, 1, 1).lerp(tint, .45);
    const f = (p, q, len) => { const u = (Math.floor(R() * nc) + of) / nc, v = u + Math.max(1, Math.round(len / cw)) / nc; FB[style].quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], tn, [u, V0, v, V0, v, V1, u, V1]); };
    f([x - a, z + b], [x + a, z + b], w); f([x + a, z + b], [x + a, z - b], d); f([x + a, z - b], [x - a, z - b], w); f([x - a, z - b], [x - a, z + b], d);
  };
  const window_ = (x, y, z, ax, sg, w, h, shut) => { const bx = (l, hh, t, c, s, yy, o, T = B) => T.box(ax ? t : l, hh, ax ? l : t, c, ax ? x + sg * o : x + s, yy, ax ? z + s : z + sg * o); const fr = col('#e4dfd2'); bx(w + .2, h + .2, .1, fr, 0, y - .1, .03); bx(w, h, .1, new THREE.Color(1, 1, 1), 0, y, .045, R() < .45 ? FB.winlit : FB.win); bx(.05, h, .12, fr, 0, y, .045); bx(w, .05, .12, fr, 0, y + h * .55, .045); bx(w + .34, .09, .26, concrete, 0, y - .16, .08); if (shut) for (const e of [-1, 1]) { bx(w * .5, h + .06, .07, shut, e * (w * .76 + .06), y - .03, .06); for (let k = 0; k < 6; k++) bx(w * .4, .03, .1, shut.clone().multiplyScalar(.6), e * (w * .76 + .06), y + .1 + k * h / 6.2, .06); } };
  const gable = (x, z, w, d, y, h, cc, alongX) => {
    const a = w / 2 + .5, b = d / 2 + .5, y1 = y + h; const g = [];
    if (alongX) g.push([[x - a, y, z + b], [x + a, y, z + b], [x + a, y1, z], [x - a, y1, z]], [[x + a, y, z - b], [x - a, y, z - b], [x - a, y1, z], [x + a, y1, z]]);
    else g.push([[x + a, y, z + b], [x + a, y, z - b], [x, y1, z - b], [x, y1, z + b]], [[x - a, y, z - b], [x - a, y, z + b], [x, y1, z + b], [x, y1, z - b]]);
    for (const q of g) B.quad(...q, cc);
    const e = alongX ? [[[x + a, y, z + b], [x + a, y, z - b], [x + a, y1, z]], [[x - a, y, z - b], [x - a, y, z + b], [x - a, y1, z]]] : [[[x - a, y, z + b], [x + a, y, z + b], [x, y1, z + b]], [[x + a, y, z - b], [x - a, y, z - b], [x, y1, z - b]]];
    for (const t of e) B.quad(t[0], t[1], t[2], t[2], cc.clone().multiplyScalar(.85)); B.quad([x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], cc.clone().multiplyScalar(.6));
  };
  const sign = (text, x, y, z, w, h, ry, bg, fg) => {
    const t = canvasTex(512, Math.round(512 * h / w), (g, cw, ch) => { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(9, 9, cw - 18, ch - 18); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = ch * .62; do { g.font = `800 ${s}px "Big Shoulders Display",Impact,sans-serif`; s -= 2; } while (g.measureText(text).width > cw - 50); g.fillText(text, cw / 2, ch / 2 + 3); }, false);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: .6 })); m.position.set(x, y, z); m.rotation.y = ry; W.group.add(m); (W.signs = W.signs || []).push(m.material);
    B.box(ry % Math.PI ? .2 : w + .3, h + .3, ry % Math.PI ? w + .3 : .2, dark, x - Math.sin(ry) * .14, y - h / 2 - .15, z - Math.cos(ry) * .14);
  };
  const paint = { house: ['#e6d3b3', '#d9b08f', '#e9e2d3', '#a9c1bf', '#cf9c84', '#c9cbb0', '#dfbf7a'].map(h => col(h, 'plaster')), roof: ['#a5573d', '#94482f', '#b0694a', '#7d4032'].map(h => col(h, 'roof')), mid: ['#f2e4cc', '#e9b99a', '#d98f73', '#cfdcd8', '#efe9dd', '#b9cfd2'].map(col), tower: ['#ffffff', '#cfe3ea', '#e9d9c2', '#a9c3cf', '#f0c9a6'].map(col), awn: ['#b8432c', '#1d6165', '#c9923a', '#ded8c8', '#2a4a5c'].map(h => col(h)), box: ['#9c3b2a', '#1f5f66', '#b98530', '#3d5570', '#a8a397', '#6b332f'].map(h => col(h, 'steel')) };
  const tree = (k, x, z, s = 1, y) => { y = y === undefined ? groundAt(x, z, 4) : y; trees[k].push([x, y, z, s * R.r(.85, 1.2), R() * TAU]); Solid.post(x, z, .28 * s, y - 1, y + 4); };
  const container = (x, z, y, alongX, cc) => { B.box(alongX ? 12 : 2.5, 2.6, alongX ? 2.5 : 12, cc, x, y, z); const d2 = cc.clone().multiplyScalar(.72); for (let k = -5; k <= 5; k++) alongX ? B.box(.18, 2.3, 2.56, d2, x + k * 1.1, y + .15, z) : B.box(2.56, 2.3, .18, d2, x, y + .15, z + k * 1.1); Solid.box(x, z, alongX ? 12 : 2.5, alongX ? 2.5 : 12, y, y + 2.6); };
  W.container = container;

  const VEN = { '2,2': ['shop', 'shop', 'Tackle & Bolt', '#26343f'], '3,5': ['cafe', 'cafe', 'The Slow Kettle', '#2f4a48'], '0,2': ['mart', 'mart1', 'Tidemart', '#b03a28'], '4,4': ['mart', 'mart2', 'Tidemart', '#b03a28'], '6,1': ['mart', 'mart3', 'Tidemart', '#b03a28'], '2,4': ['arms', 'arms', 'Breakwater Arms', '#2c332b'], '4,0': ['garage', 'garage', 'Lantern Garage', '#22262a'], '6,2': ['pickle', 'pickle', 'Pickle House', '#a8342a'] };
  const board = (w, h, x, y, z, ry, W2, H2, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), null), t = canvasTex(W2, H2, draw, false); m.material = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .1, roughness: .5 }); m.position.set(x, y, z); m.rotation.y = ry; W.group.add(m); (W.signs = W.signs || []).push(m.material); }, word = (g, t, x, y, px, c, w) => { g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `800 ${px}px "Big Shoulders Display",Impact,sans-serif`; px -= 2; } while (g.measureText(t).width > w); g.fillText(t, x, y); }, gannet = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - 1.5 * s, y - .5 * s); g.quadraticCurveTo(x - .6 * s, y - .75 * s, x, y - .02 * s); g.quadraticCurveTo(x + .6 * s, y - .75 * s, x + 1.5 * s, y - .5 * s); g.quadraticCurveTo(x + .65 * s, y - .35 * s, x + .16 * s, y + .34 * s); g.lineTo(x, y + .62 * s); g.lineTo(x - .16 * s, y + .34 * s); g.quadraticCurveTo(x - .65 * s, y - .35 * s, x - 1.5 * s, y - .5 * s); g.fill(); };
  const G1 = hx4('#cccccc'), G2 = hx4('#888888');
  // Petrol station: shop at the back, canopy with four pumps in front, price sign by the road.
  const station = (X, zf, zc, y, id, px, pz) => {
    const w = 22, d = 12, Z = zf - d / 2, ch = Kit.chunk(300), V = Object.assign(Venue.place('fuel', X, zf, y, id), { name: 'Gannet Stores', trim: '#1f4a86' }), wall = { p: ['#e4e0d6', 'plaster'], tr: '#1f4a86', lay: LAY.plaster / 16 * 255 }, P = (k, x, z, ry, w2, d2, h) => { Kit.add(ch, 'P_' + k, x, y, z, ry, 1, 1, 1, G1, G2); if (w2) Solid.box(x, z, w2, d2, y, y + h); };
    Build.street(X, Z, w, d, y, 3.6, wall, k => k === 0, V); Build.ring(X, Z, w, d, y + 3.6, Build.crown.C, col('#e4e0d6', 'plaster')); B.box(w - .3, .12, d - .3, Build.tar, X, y + 3.62, Z); Solid.box(X, Z, w, d, y + 3.5, y + 4.4); Kit.add(ch, 'R_acs', X + 4, y + 3.7, Z - 1, 0, .8, .8, .8, G1, G2);
    P('canopy', X, zc, 0); Solid.box(X, zc, 17.2, 10.8, y + 4.75, y + 5.6); for (const b of [-1, 1]) { platforms.push({ x0: X - 4.3, x1: X + 4.3, z0: zc + b * 2.75 - .6, z1: zc + b * 2.75 + .6, y: y + .16 }); for (const a of [-1, 1]) { Solid.box(X + a, zc + b * 2.75, .4, .4, y, y + 4.8); Solid.box(X + a * 4, zc + b * 2.75, .14, .96, y, y + 1); props.push(['pump', X + a * 2.55, zc + b * 2.75, 0]); } }
    P('ice', X - 9.3, zf + .55, 0, 1.6, .75, 1.55); P('cage', X + 9.4, zf + .6, 0, 1.75, .8, 1.7); P('air', X + 11.6, zc + 4, -Math.PI / 2, .5, .6, 1.4); P('pylon', px, pz, 0, 2.5, .8, 6.4);
    for (const s of [1, -1]) board(1.86, 5.6, px, y + 3.2, pz + s * .172, s > 0 ? 0 : Math.PI, 372, 1120, (g, a, b) => { g.fillStyle = '#1f4a86'; g.fillRect(0, 0, a, b); gannet(g, a / 2, 150, 92, '#f4f1e6'); word(g, 'GANNET', a / 2, 290, 120, '#f2c84a', a - 40); [['Regular', '1.42'], ['Super', '1.58'], ['Diesel', '1.49']].forEach(([n, q], k) => { const Y = 440 + k * 220; g.fillStyle = '#10161c'; g.fillRect(22, Y - 60, a - 44, 190); word(g, n, a / 2, Y - 18, 54, '#cfd8dd', a - 60); word(g, q, a / 2, Y + 72, 112, '#ffe9b0', a - 70); }); });
    for (const s of [1, -1]) board(4.4, .56, X, y + 5.24, zc + s * 5.452, s > 0 ? 0 : Math.PI, 880, 112, (g, a, b) => { g.fillStyle = '#1f4a86'; g.fillRect(0, 0, a, b); gannet(g, 130, 56, 40, '#f4f1e6'); word(g, 'GANNET', 480, 60, 96, '#f4f1e6', 640); });
    for (let k = 0; k < 8; k++) if (k !== 4) B.flat(X - 9.8 + k * 2.8 - .05, zf + 1.6, X - 9.8 + k * 2.8 + .05, zf + 6.2, y + .05, white); for (const b of [-1, 1]) for (const a of [-1, 1]) { const u = X + a * 7.6, q = zc + b * 5; B.flat(u - 1.1, q - .07, u + 1.1, q + .07, y + .05, yellow); }
    if (id === 'fuel1') for (const a of [-1, 0, 1]) props.push(['planter', X + a * 9 + 1, zc + 13.2, 0]); for (const [a, b] of [[13.2, -13], [13.2, -8], [-14.5, -14]]) props.push(['barrier', X + a, zc + b, Math.PI / 2]); props.push(['lamp', X - 12.5, zc + 9.5, Math.PI], ['lamp', X + 13.5, zf + 5, -Math.PI / 2], ['bin', X + 5.6, zf + .7, 0], ['plantb', X - 5.9, zf + .75, 0]); for (const a of [-4.2, 4.2]) pools.quad([X + a - 6.5, y + .07, zc + 7.5], [X + a + 6.5, y + .07, zc + 7.5], [X + a + 6.5, y + .07, zc - 7.5], [X + a - 6.5, y + .07, zc - 7.5], col('#e9edff')); (W.canopy = W.canopy || []).push([X, y, zc]);
    Game.fixed.push([id === 'fuel1' ? 'suv' : 'pickup', X + 2.4, zc + 4.95, Math.PI / 2, id === 'fuel1' ? '#3d5570' : '#8c3a2a'], ['compact', X - 7, zf + 4, Math.PI, '#d8d2c2']);
  };
  // Brasshook Savings Bank: columns and a stone front on the corner of Middle Market.
  const bank = (X, Z, w, d, y, h, isFront) => {
    const f = Z + d / 2, V = Object.assign(Venue.place('bank', X, f, y), { name: 'Brasshook Savings Bank' }), ch = Kit.chunk(420), pal = ['#d5cbb8', 'concrete']; Build.lobby(X, Z, w, d, y, 4.2, isFront, V); const w0 = Build.body('B', X, Z, w, d, y + 4.2, 11.1, { pal, trim: '#3b2f25' }); Build.roof(X, Z, w, d, y + 15.3, 'B', w0, false);
    for (let k = 0; k < 5; k++) { const cx = X + (k - 2) * V.w / 4; Kit.add(ch, 'P_col', cx, y, f + .52, 0, 1, 1.02, 1, G1, G2); Solid.box(cx, f + .52, .66, .66, y, y + 4.1); } Kit.add(ch, 'P_entab', X, y + 4.08, f, 0, 1, 1, 1, G1, G2); Solid.box(X, f + .5, 15.4, 1, y + 4.1, y + 5.2);
    board(13.4, .5, X, y + 4.66, f + .94, 0, 2010, 75, (g, a, b) => { g.fillStyle = '#d9d0bd'; g.fillRect(0, 0, a, b); g.fillStyle = '#2c2015'; g.font = '700 66px Georgia,serif'; if ('letterSpacing' in g) g.letterSpacing = '9px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BRASSHOOK  SAVINGS  BANK', a / 2, b / 2 + 3); });
  };

  // The Undertow: no windows on the street, just dark ribs, a strip of light and a door with a rope in front.
  const club = (X, Z, w, d, y, isFront) => {
    const f = Z + d / 2, V = Object.assign(Venue.place('club', X, f, y), { name: 'The Undertow' }); Build.lobby(X, Z, w, d, y, 4.2, isFront, V); const ink = col('#17151b', 'steel'), rib = col('#26222c', 'steel'), door = V.door.x, L = X - 7.36, Rt = X + 7.36, red = col('#6d1424'), br = col('#c0924a', 'steel');
    for (const [a, b] of [[L, door - 1.02], [door + 1.02, Rt]]) { B.box(b - a, 3.95, .1, ink, (a + b) / 2, y, f + .2); for (let u = a + .11; u < b; u += .22) B.box(.07, 3.95, .07, rib, u, y, f + .27); } B.box(2.06, 1.42, .1, ink, door, y + 2.53, f + .2); B.box(14.9, .16, .5, rib, X, y + 3.95, f + .3); for (const e of [-1, 1]) B.box(.09, 2.55, .3, br, door + e * 1.0, y, f + .22);
    B.box(2.3, .02, 3.1, red, door, y + .03, f + 1.75); for (const e of [-1, 1]) for (const q of [1.0, 3.1]) { const x = door + e * 1.3; B.cyl(.15, .15, .03, 18, br, x, y + .03, f + q); B.cyl(.022, .022, .92, 10, br, x, y + .03, f + q); B.geo(new THREE.SphereGeometry(.045, 12, 8), br, x, y + .98, f + q); Solid.post(x, f + q, .08, y, y + .95); } for (const e of [-1, 1]) { const x = door + e * 1.3; for (let k = 0; k < 9; k++) { const a = k / 9, b = (k + 1) / 9, h = t => y + .9 - Math.sin(t * Math.PI) * .2; const g = new THREE.CylinderGeometry(.018, .018, Math.hypot(2.1 / 9, h(b) - h(a)) + .01, 7); B.geo(g, red, x, (h(a) + h(b)) / 2, f + 1 + 2.1 * (a + b) / 2, Math.PI / 2 - Math.atan2(h(b) - h(a), 2.1 / 9), 0, 0); } Solid.box(x, f + 2.05, .06, 2.1, y, y + .95); }
  };
  const pave = col('#8f897d', 'paving'), pave2 = col('#827d74', 'concrete'), lawn = col('#4a523b', 'grass'), yardC = col('#75726b', 'concrete');
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    const t = LAYOUT[j][i], x = GRID0 + 35 + i * PITCH, z = GRID0 + 35 + j * PITCH, y = CITY_Y + KERB;
    const sq = !!Square.PLAN[i + ',' + j], mid = sq && !Square.PLAN[i + ',' + j].length; if (!mid) B.box(56, .9, 56, pave, x, y - .9, z);
    const inner = t === 'H' || t === 'P' ? lawn : 'WYKQRF'.includes(t) ? yardC : pave2; if (!mid) B.flat(x - 23.5, z - 23.5, x + 23.5, z + 23.5, y + .025, inner);
    const R2 = Build.R, front = (a, b) => k => k === (b > 0 ? 0 : 2) || k === (a > 0 ? 1 : 3);
    if (t === 'T') {
      if (sq) Square.block({ B, R, props, glow, pools, steel, dark, white, pave, tree }, i, j, x, z, y);
      else if (R() < .4) { const h = 40 + 7.2 * Math.round(R.r(4, 8)), g = R.pick(['G', 'E']), pal = R2.pick(Build.pal[g]), lo = { pal: R2.pick(Build.pal.E) }; Build.lobby(x, z, 40, 40, y, 4.2, () => true); const w0 = Build.body('E', x, z, 40, 40, y + 4.2, 6.8, lo), h1 = Math.round(h * .62 / 3.6) * 3.6, h2 = Math.round(h * .3 / 3.6) * 3.6; for (const e of [-1, 1]) for (const q of [-1, 1]) { Kit.add(Kit.chunk(300), 'P_planter', x + e * 17.4, y + 11, z + q * 8, Math.PI / 2, 1, 1, 1, hx4('#cccccc'), hx4('#888888')); } Build.body(g, x, z, 30, 30, y + 11, h1, { pal, trim: w0.tr }); const w1 = Build.body(g, x, z, 21, 21, y + 11 + h1, h2, { pal, trim: w0.tr }); Build.roof(x, z, 21, 21, y + 11 + h1 + h2, g, w1, true); B.cyl(.35, .08, 20, 8, steel, x, y + 11 + h1 + h2, z); glow.push([x, y + 31 + h1 + h2, z, 1]); }
      else for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { let w = R.r(17, 21), d = R.r(17, 21); const h = R.r(26, 74), s = R.pick(['G', 'E', 'B', 'G', 'C', 'E']), X = x + a * 12, Z = z + b * 12; if (i === 5 && j === 1 && a < 0 && b > 0) { w = 22; d = 20; club(X, Z, w, d, y, front(a, b)); } else Build.lobby(X, Z, w, d, y, 4.2, front(a, b)); const w0 = Build.body(s, X, Z, w, d, y + 4.2, h - 4.2); if (h > 48) { const w1 = Build.body(s, X, Z, w * .66, d * .66, y + h, 9, { pal: w0.p, trim: w0.tr }); Build.roof(X, Z, w * .62, d * .62, y + h + 9, s, w1, R2() < .5); } else Build.roof(X, Z, w, d, y + h, s, w0, R2() < .25); }
    } else if (t === 'S') {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const w = 22, d = R.r(18, 22), h = R.r(9, 25), X = x + a * 12, Z = z + b * (23.4 - d / 2), s = R.pick(['A', 'A', 'B', 'C', 'A', 'L']);
        if (b > 0 && a < 0 && i === 3 && j === 1) { bank(X, Z, w, d, y, h, front(a, b)); continue; }
        const w0 = Build.body(s, X, Z, w, d, y + 3.6, h); const ven = b > 0 && a < 0 && VEN[i + ',' + j], V = ven && Object.assign(Venue.place(ven[0], X, z + 23.4, y, ven[1]), { name: ven[2], trim: ven[3] }); Build.street(X, Z, w, d, y, 3.6, w0, front(a, b), V); Build.roof(X, Z, w, d, y + 3.6 + h, s, w0, false); if (V) { if (ven[0] === 'cafe') for (const u of [2.6, 5.9]) props.push(['cafe', X + u, z + 24.75, u], ['umb', X + u, z + 24.75, u]); continue; }
        if (R2() < .5) for (let k = 0; k < 2; k++) { const u = X - 6 + k * 3.2 + R2.r(-.3, .3); props.push(['cafe', u, z + b * 24.35, R2() * 3], ['umb', u, z + b * 24.35, R2() * 3]); }
      }
    } else if (t === 'H') {
      for (const b of [-1, 1]) for (const a of [-1, 0, 1]) {
        const X = x + a * 16 + R.r(-1, 1), Z = z + b * 14, w = R.r(9.5, 11.5), d = R.r(9, 11), h = R() < .45 ? 6.6 : 3.8, c1 = R.pick(paint.house);
        R(); R(); R(); Build.house(X, Z, w, d, y, b); for (let k = 0; k < 6; k++) if (k !== 2 && k !== 3) props.push(['fence', X - 5 + k * 2, z + b * 23.35, b > 0 ? 0 : Math.PI]);
        if (R() < .55) tree(R() < .3 ? 'palm' : 'round', X + 7.6, Z + b * 5, .75, y);
      }
    } else if (t === 'P') {
      B.flat(x - 1.6, z - 23, x + 1.6, z + 23, y + .05, pave); B.flat(x - 23, z - 1.6, x + 23, z + 1.6, y + .06, pave);
      for (let k = 0; k < 16; k++) { const a = R.r(4, 22) * (R() < .5 ? -1 : 1), b = R.r(4, 22) * (R() < .5 ? -1 : 1); if (Math.hypot(a, b) > 9) tree('round', x + a, z + b, 1.15, y); }
      Kit.add(Kit.chunk(300), 'P_fount', x, y, z, 0, 1, 1, 1, hx4('#cccccc'), hx4('#888888')); (W.founts = W.founts || []).push([x, y, z]); Solid.post(x, z, 5.35, y, y + .9);
      for (const a of [-9, 9]) props.push(['bench', x + a, z + 3, 0], ['bench', x + a, z - 3, Math.PI]);
    } else if (t === 'W') {
      for (const b of [-1, 1]) { const w = 42, d = 17, h = 8.4, Z = z + b * 13.5; R(); const yk = b > 0 ? 2 : 0, w0 = Build.body('L', x, Z, w, d, y, h, { first: true, flat: true, lofts: (k, i, m, f) => f ? null : k === yk ? ['L_roll', 'L_roll', 'L_door'][i % 3] : k === (b > 0 ? 0 : 2) && i % 4 === 1 ? 'L_door' : R2() < .35 ? 'L_blank' : null }); mapRects.push([x, Z, w, d]); Build.ring(x, Z, w, d, y + h, [[0, -.3], [.1, -.25], [.1, .3], [-.3, .3], [-.26, -.1]], col(w0.p[0], w0.p[1])); for (let k = 0; k < 4; k++) gable(x - 15.75 + k * 10.5, Z, 9.5, d - 1.2, y + h, 2.4, R.pick([steel, col('#7e8b8c', 'steel')]), false); for (const a of [-15.75, 5.25]) Kit.add(Kit.chunk(300), 'R_acs', x + a + 5.25, y + h, Z, 0, .7, .7, .7, hx4('#cccccc'), hx4('#888888')); }
      for (const a of [-14, 6]) if (R() < .7) container(x + a, z, y, true, R.pick(paint.box));
    } else if (t === 'F') { // The dice are thrown as before, so the rest of the island stays as it was.
      for (const b of [-1, 1]) for (let k = 0; k < 5; k++) R(); for (const a of [-14, 6]) if (R() < .7) R(); station(x - 2, z - 12.5, z + 8.5, y, 'fuel1', x - 21, z + 24);
    } else {
      const S = { Q: ['Harbour Watch HQ', 'E', ['#c9cdca', 'concrete'], '#123a5c', '#f3efe2', 10.2], C: ['Kettle Street Clinic', 'B', ['#e4ded0', 'plaster'], '#f3efe2', '#d63a2a', 7.4], R: ['Second Skin Respray', 'L', ['#c9a06a', 'brick'], '#ff5436', '#fff3dc', 8.4], Y: ['Dobbs Tow & Salvage', 'L', ['#9a8f80', 'brick'], '#e6a93a', '#1d2a2e', 8.4], K: ["Osei & Daughters Cannery", 'L', ['#a8614a', 'brick'], '#0b3f46', '#f7d9a8', 12.6] }[t];
      const Z = z - 12.5, up = S[1] === 'L' ? 0 : 4.2; if (up) Build.lobby(x, Z, 46, 21, y, 4.2, k => k === 0, t === 'C' ? Venue.place('clinic', x, Z + 10.5, y) : t === 'Q' ? Object.assign(Venue.place('station', x, Z + 10.5, y), { name: 'Harbour Watch HQ' }) : null); const w0 = Build.body(S[1], x, Z, 46, 21, y + up, S[5], { pal: S[2], first: !up, trim: '#3a3a38', lofts: (k, i, m, f) => f ? null : k === 0 ? (t === 'K' ? ['L_roll', 'L_door', 'L_roll', 'L_win'][i % 4] : Math.abs(i - (m - 1) / 2) < 1.6 ? 'L_roll' : i % 3 === 1 ? 'L_door' : 'L_win') : k === 2 && i % 4 === 2 ? 'L_roll' : null }), top = y + up + S[5]; if (!up) mapRects.push([x, Z, 46, 21]); Build.roof(x, Z, 40, 16, top, S[1], w0, t === 'Q'); sign(S[0], x, top + 2.6, z - 2.6, 22, 2.6, 0, S[3], S[4]); for (const a of [-9, 0, 9]) B.box(.14, 1.6, .14, dark, x + a, top, z - 2.9);
      if (t === 'R') for (const a of [-1, 1]) B.box(.5, .9, .5, paint.awn[0], x + a * 7.2, y, z - 1.2);
      if (t === 'K') { B.cyl(2, 1.5, 26, 24, col('#a8604b', 'brick'), x + 17, y + 12, z - 14); B.cyl(1.72, 1.72, .5, 24, col('#8f8a80', 'concrete'), x + 17, y + 36.6, z - 14); W.smoke = [x + 17, y + 38, z - 14]; for (const a of [-20, 20]) container(x + a, z + 8, y, false, R.pick(paint.box)); }
      if (t === 'Y') { for (let k = 0; k < 7; k++) { const X = x + (k % 2 ? -20 : 20), Z = z + 2 + Math.floor(k / 2) * 5.4; if (Z < z + 21) { for (let q = 0; q < 1 + k % 3; q++) B.box(4.2, 1.2, 1.9, R.pick(paint.box), X, y + q * 1.2, Z, R.r(-.1, .1)); Solid.box(X, Z, 4.2, 2, y, y + 1.2 + (k % 3) * 1.2); } } }
      if (t === 'Q') { B.cyl(6, 6, .06, 24, col('#3f474c'), x, y + .02, z + 11); B.box(.7, .02, 4, white, x - 1.4, y + .09, z + 11); B.box(.7, .02, 4, white, x + 1.4, y + .09, z + 11); B.box(2.4, .02, .7, white, x, y + .1, z + 11); }
      if (t === 'C') { B.box(1.4, 4.4, .3, col('#d63a2a'), x + 18, y + 4, z - 1.8); B.box(4.4, 1.4, .3, col('#d63a2a'), x + 18, y + 5.5, z - 1.8); for (const a of [-18, 18]) tree('palm', x + a, z + 18, 1, y); }
    }
    const open = (i + ',' + j) in VEN || i === 3 && j === 1 || i === 5 && j === 1; // keep the pavement clear in front of the café and the tackle shop
    if ('STC'.includes(t)) for (const [a, b] of [[-25.5, -9], [25.5, 9], [-9, 25.5], [9, -25.5]]) if (R() < .7 && !(b > 20 && open)) { if (!sq) tree('palm', x + a, z + b, .8, y); else if (mid || Square.has(x + a, z + b, 6)) { R(); R(); } else tree('round', x + a, z + b, .8, y); }
    if (mid) { R(); for (const [X, Z] of [[-18, -26.8], [19, -26.8]]) props.push(['hydrant', x + X, z + Z, 0]); continue; }
    props.push(['bin', x + 24.6, z - 18, 0], ['bin', x - 24.6, z + 18, 0], ['hydrant', x + 26.6, z + 15, 0]); if (R() < .6) props.push(['bench', open ? x + 9 : x - 6, z + 25.2, 0]);
    if ('ST'.includes(t)) { const e = R2() < .5 ? 1 : -1; props.push(['mail', x + 8.5, z + 26.7, 0], ['news', x - 13, z - 26.7, Math.PI], ['cab', x - 26.6, z - 6, -Math.PI / 2]); if (R2() < .55) props.push(['shelter', x + e * 26.35, z + e * 5, e * Math.PI / 2]); for (let k = -2; k <= 2; k++) props.push(['meter', x + k * 7 + 3.5, z + 27.2, 0], ['meter', x + k * 7 + 3.5, z - 27.2, Math.PI]); for (const [a, b] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const q of [0, 1.7]) props.push(['boll', x + a * (26.9 - q), z + b * (25.2 + q), 0]); }
    if (t === 'T' || t === 'Q' || t === 'C') for (const [a, b] of [[-14, 24.6], [14, 24.6]]) props.push(['planter', x + a, z + b, 0]);
  }

  { const q = PAD, X = (q.x0 + q.x1) / 2, Z = (q.z0 + q.z1) / 2; B.box(q.x1 - q.x0, 1.4, q.z1 - q.z0, yardC, X, q.y - 1.4, Z); platforms.push({ ...q }); const L = country[1].filter(p => p.x > q.x0 - 3 && p.x < q.x1 + 3).sort((a, b) => a.x - b.x); for (let i = 1; i < L.length; i++) { const x0 = Math.max(q.x0, L[i - 1].x), x1 = Math.min(q.x1, L[i].x), z1 = Math.min(L[i - 1].z, L[i].z) - 3.6; if (z1 > q.z1 + .1 && x1 > x0) { B.box(x1 - x0, 1, z1 - q.z1, yardC, (x0 + x1) / 2, q.y - 1.012, (z1 + q.z1) / 2); platforms.push({ x0, x1, z0: q.z1 - .1, z1, y: q.y - .012 }); } } station(X + 3, q.z0 + 14, q.z1 - 10.5, q.y, 'fuel2', q.x0 + 4, q.z1 - 3.4); }

  // Quay, cranes, ship.
  B.box(110, 7, 190, col('#7f7c74', 'concrete'), 345, -4 + .04, 135); for (let k = 0; k < 9; k++) B.flat(299.88 + k * 11, 45, 300.12 + k * 11, 225, 3.075, yellow);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { if ((i === 1 || i === 2) && (j === 2 || j === 3)) continue; const n = Math.floor(R() * 3.4); for (let k = 0; k < n; k++) container(312 + i * 21, 58 + j * 30, 3.05 + k * 2.6, i % 2 === 0 && j % 2 === 0, R.pick(paint.box)); }
  for (const z of [85, 175]) {
    const o = col('#ff5436'); for (const a of [-7, 7]) for (const b of [-8, 8]) { B.box(1.2, 26, 1.2, o, 390 + a, 3, z + b); Solid.box(390 + a, z + b, 1.4, 1.4, 3, 29); }
    B.box(16, 1.5, 1.5, o, 390, 20, z - 8); B.box(16, 1.5, 1.5, o, 390, 20, z + 8); B.box(62, 2, 2.4, o, 402, 29, z - 1.6); B.box(62, 2, 2.4, o, 402, 29, z + 1.6); B.box(1.2, 14, 1.2, o, 390, 31, z); B.box(5, 3, 4, white, 412, 26, z); B.box(.2, 12, .2, dark, 420, 17, z); glow.push([390, 46, z, 1]);
  }
  { const h = col('#24465a'), d = col('#b0452f'); B.box(20, 9, 130, h, 420, -2, 130); B.box(20.2, 2, 130.2, d, 420, -2, 130); B.geo(new THREE.CylinderGeometry(10, 10, 9, 3), h, 420, 2.5, 200, Math.PI * 1.0); B.box(16, 14, 14, white, 420, 7, 74); B.box(18, 2, 4, dark, 420, 18, 80); B.cyl(2.4, 2, 8, 10, d, 420, 21, 70); for (let k = 0; k < 6; k++) for (let a = -1; a <= 1; a++) for (let q = 0; q < 1 + (k * 7 + a) % 3; q++) B.box(5.6, 2.6, 12, paint.box[(k + a + q + 6) % 6], 420 + a * 6, 7 + q * 2.6, 95 + k * 14); Solid.box(420, 130, 20, 130, -4, 7); mapRects.push([420, 130, 20, 130]); }

  // Beach front, pier, wheel.
  const deck = col('#96734f', 'planks'), pier = (x0, x1, z0, z1, y) => { platforms.push({ x0, x1, z0, z1, y }); B.box(x1 - x0, .35, z1 - z0, deck, (x0 + x1) / 2, y - .35, (z0 + z1) / 2); for (let z = z0 + 2; z < z1; z += 8) for (const x of [x0 + .4, x1 - .4]) B.cyl(.22, .22, y + 8, 6, col('#7d5b3c'), x, -8, z); mapRects.push([(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 1]); };
  pier(66.5, 73.5, 304, 388, 1.7); pier(48, 92, 381, 388, 1.7);
  B.box(9, 3.2, 6, paint.house[3], 58, 1.7 + 0, 385 - .6); gable(58, 384.4, 9, 6, 4.9, 1.8, paint.roof[0], true); Solid.box(58, 384.4, 9, 6, 1, 5);
  for (let x = -190; x < 270; x += 13) { tree('palm', x + R.r(-3, 3), 232 + R.r(-2, 5), 1.15); if (R() < .6 && Math.abs(x - 70) > 14 && Math.abs(x + 90) > 26) { const X = x + 5, Z = R.r(268, 300), y = terrainH(X, Z); B.cyl(.05, .05, 2.3, 5, white, X, y, Z); B.geo(new THREE.ConeGeometry(1.7, .7, 8), R.pick(paint.awn), X, y + 2.4, Z); B.box(.8, .25, 2, R.pick(paint.awn), X + 1.5, y, Z + .4); } }
  { const g = new THREE.Group(), b = new Batch(), cw = col('#f3efe2'); g.position.set(-90, 26, 262);
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; for (const s of [-1.6, 1.6]) b.geo(new THREE.BoxGeometry(5.3, .3, .3), cw, Math.cos(a) * 20, Math.sin(a) * 20, s, 0, 0, a + Math.PI / 2); if (k % 2 === 0) b.geo(new THREE.BoxGeometry(20, .18, .18), col('#0d7c80'), Math.cos(a) * 10, Math.sin(a) * 10, 0, 0, 0, a); }
    b.geo(new THREE.CylinderGeometry(1.2, 1.2, 4.4, 10), col('#ff5436'), 0, 0, 0, 0, Math.PI / 2); const m = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); m.matrixAutoUpdate = true; g.add(m); W.wheel = m; W.cabins = [];
    for (let k = 0; k < 12; k++) { const q = new Batch().box(2.4, .9, 2, paint.awn[k % 5], 0, -2.6, 0).box(2.5, .2, 2.1, cw, 0, -.7, 0).box(.12, 1.4, .12, cw, -1, -1.9, 0).box(.12, 1.4, .12, cw, 1, -1.9, 0).mesh(m.material); q.matrixAutoUpdate = true; g.add(q); W.cabins.push(q); }
    W.group.add(g); for (const s of [-3.4, 3.4]) for (const a of [-1, 1]) B.geo(new THREE.BoxGeometry(.7, 26, .7), cw, -90 + a * 5, 14.5, 262 + s, 0, 0, a * .4); B.box(18, 1, 11, concrete, -90, 2.6, 262); Solid.box(-90, 262, 14, 8, 2, 7); mapRects.push([-90, 262, 34, 6, 1]); }

  // Lighthouse, observatory, farm, heliport.
  { const x = 320, z = -236, y = terrainH(x, z) - .5; B.cyl(6, 5.5, 2, 12, concrete, x, y, z); for (let k = 0; k < 5; k++) B.cyl(3.8 - k * .32, 3.5 - k * .32, 5.4, 12, k % 2 ? white : col('#ff5436'), x, y + 2 + k * 5.4, z); B.cyl(3.2, 3.2, .5, 12, dark, x, y + 29, z); B.cyl(1.6, 1.6, 3, 8, col('#ffe9b0'), x, y + 29.5, z); B.geo(new THREE.ConeGeometry(2.3, 2, 10), col('#ff5436'), x, y + 33.5, z); Solid.post(x, z, 4, y, y + 30); W.light = [x, y + 31, z]; walls('plain', x + 11, z, 9, 7, y, 4, paint.house[2]); for (const e of [-1, 1]) for (const g of [-1, 1]) window_(x + 11 + e * 2.4, y + 1.3, z + g * 3.5, 0, g, 1, 1.3, null); gable(x + 11, z, 9, 7, y + 4, 2.4, paint.roof[1], true); Solid.box(x + 11, z, 9, 7, y, y + 5); mapRects.push([x, z, 7, 7], [x + 11, z, 9, 7]); }
  { const x = -414, z = -106, y = terrainH(x, z) - .6; B.cyl(8.5, 8.5, 6, 16, white, x, y, z); B.geo(new THREE.SphereGeometry(8.2, 16, 7, 0, TAU, 0, Math.PI / 2), col('#cfdcd8'), x, y + 6, z); B.box(2, 7, 9, dark, x, y + 6.4, z + 3.4); B.box(3, 3.4, .4, col('#0d7c80'), x + 0, y + .4, z + 8.6); Solid.post(x, z, 8.6, y - 2, y + 11); mapRects.push([x, z, 16, 16]); B.cyl(.8, .25, 34, 4, col('#ff5436'), x - 16, terrainH(x - 16, z + 4) - 1, z + 4); glow.push([x - 16, terrainH(x - 16, z + 4) + 33.4, z + 4, 1]); }
  { const x = -285, z = 66, y = terrainH(x, z) - .4; B.box(16, 6.4, 11, col('#8a3524', 'planks'), x, y, z); gable(x, z, 16, 11, y + 6.4, 4, col('#7e8b8c'), true); B.box(4, 4.6, .2, white, x, y, z + 5.6); Solid.box(x, z, 16, 11, y - 1, y + 9); B.cyl(2.6, 2.6, 12, 12, steel, x + 13, y, z); B.geo(new THREE.SphereGeometry(2.6, 10, 5, 0, TAU, 0, Math.PI / 2), steel, x + 13, y + 12, z); Solid.post(x + 13, z, 2.7, y - 1, y + 14); mapRects.push([x, z, 16, 11]); }
  { const x = 100, z = -240, y = terrainH(x, z); B.cyl(9, 9, 1, 20, col('#59616a'), x, y - .8, z); platforms.push({ x0: x - 7, x1: x + 7, z0: z - 7, z1: z + 7, y: y + .2 }); B.box(.8, .04, 6, white, x - 2, y + .2, z); B.box(.8, .04, 6, white, x + 2, y + .2, z); B.box(3.4, .04, .8, white, x, y + .2, z); sign('Kettle Heliport', x, y + 3.6, z - 11, 9, 1.8, 0, '#0b3f46', '#f7d9a8'); mapRects.push([x, z, 16, 16, 1]); }

  // Country trees.
  for (let k = 0; k < 1500 && trees.pine.length < 330; k++) {
    const x = R.r(-590, -232), z = R.r(-300, 300), y = terrainH(x, z), i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL);
    if (y < 2.9 || roadDist[j * NX + i] < 11 || dist2(x, z, -402, -92) < 24 || (x > -330 && z > 52 && z < 205) || vnoise(x / 60 + 5, z / 60) < .38) continue;
    tree(y > 14 || R() < .4 ? 'pine' : 'round', x, z, R.r(1, 1.7), y);
  }
  for (let k = 0; k < 40; k++) { const x = R.r(-200, 270), z = -R.r(234, 285); if (terrainH(x, z) > 2.4 && dist2(x, z, 100, -240) > 22 && dist2(x, z, 320, -236) > 26) tree('round', x, z, 1.1); }

  // Street lamps and signals.
  for (const e of edges) if (e.city) { const a = e.pts[0], ns = a.x === e.pts[7].x; for (const [s, o] of [[20, 8.3], [50, -8.3]]) { const x = ns ? a.x + o : a.x + s, z = ns ? a.z + s : a.z + o; if (x < -217 || x > 287 || z < -217 || z > 217) continue; props.push(['lamp', x, z, ns ? (o > 0 ? -Math.PI / 2 : Math.PI / 2) : (o > 0 ? Math.PI : 0)]); } }
  const heads = [0, 1].map(() => [0, 1, 2].map(() => new Batch())), one = col('#ffffff');
  for (const n of nodes) if (n.city && n.e.length > 2) { const ch = Kit.chunk(240); for (const e of n.e) if (e.city) {
    const o = nodes[e.a] === n ? nodes[e.b] : nodes[e.a], fx = Math.sign(n.x - o.x), fz = Math.sign(n.z - o.z), x = n.x + fx * 8 - fz * 8, z = n.z + fz * 8 + fx * 8, y = CITY_Y + KERB, yaw = Math.atan2(-fx, -fz), c = Math.cos(yaw), s = Math.sin(yaw);
    Kit.add(ch, 'P_signal', x, y, z, yaw, 1, 1, 1, hx4('#cccccc'), hx4('#888888'));
    for (const [X, Y, Zo] of [[-2.6, 4.35, .17], [0, 2.6, .29]]) for (let k = 0; k < 3; k++) heads[fx ? 0 : 1][k].geo(new THREE.CircleGeometry(.105, 14), one, x + c * X + s * Zo, y + Y + .18 + k * .33, z - s * X + c * Zo, yaw);
  } }
  W.signals = heads.map(h => h.map((b, k) => { const m = b.mesh(new THREE.MeshBasicMaterial({ color: new THREE.Color([0x18e070, 0xffa018, 0xff2414][k]).multiplyScalar(2.2) }), false, false); W.group.add(m); return m; }));

  // Stunt ramps.
  for (const [x, z, yaw, h] of [[293, 0, 0, 2.6], [0, 240, Math.PI / 2, 2.4], [345, 205, Math.PI, 3], [-150, 248, -Math.PI / 2, 2.6], [175, -236, Math.PI / 2, 2.6]]) {
    const y = terrainH(x, z), len = 11, w = 6; ramps.push({ x, z, yaw, len, w, h, y });
    const P = (f, s, k) => [x + Math.sin(yaw) * f + Math.cos(yaw) * s, y + k, z + Math.cos(yaw) * f - Math.sin(yaw) * s], a = len / 2, b = w / 2, o = col('#ff5436');
    B.quad(P(-a, -b, 0), P(-a, b, 0), P(a, b, h), P(a, -b, h), o); B.quad(P(-a, -b, 0), P(a, -b, h), P(a, -b, 0), P(a, -b, 0), white); B.quad(P(-a, b, 0), P(a, b, 0), P(a, b, h), P(a, b, h), white); B.quad(P(a, -b, 0), P(a, -b, h), P(a, b, h), P(a, b, 0), white); B.quad(P(-a, -b, 0), P(a, -b, h), P(a, b, h), P(-a, b, 0), o);
  }

  mats.plain = GFX.surface({ side: THREE.DoubleSide });
  Square.finish({ B, steel, dark });
  W.group.add(B.chunks(mats.plain)); for (const k in F) W.group.add(FB[k].chunks(F[k])); W.signs = W.signs || []; Build.hang(W.group);
  Probe.show(W.group); buildTrees(trees); buildProps(props.filter(p => Home.clear(p)), pools, glow); Grass.init(scene); buildMap(); buildSky(scene); buildSea(scene); Probe.show(W.sky, ...W.suns, ...W.lamps, W.hemi, W.lampPools);
}

// Clutter that makes a street look lived in: bins and bags, meter boxes, crates, tyres, planters, covered cars, manholes.
function dress(list) {
  const R = RNG(31), P = (k, x, z, ry = R() * TAU) => list.push([k, x, z, ry]), free = (x, z, r) => { for (const b of Solid.near(x, z)) if (b.round ? dist2(b.x, b.z, x, z) < r + (b.r || .3) : x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false; for (const p of list) if (Math.abs(p[1] - x) < r + .5 && Math.abs(p[2] - z) < r + .5) return false; return true; }, tryP = (k, x, z, ry, r = .35) => { if (free(x, z, r)) P(k, x, z, ry); };
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    const t = LAYOUT[j][i], x = GRID0 + 35 + i * PITCH, z = GRID0 + 35 + j * PITCH, heap = (X, Z, n) => { for (let k = 0; k < n; k++) tryP(R.pick(['bag', 'bag', 'box', 'bag', 'crate']), X + R.r(-.9, .9), Z + R.r(-.25, .25), undefined, .1); };
    if ('STCQ'.includes(t)) { for (const [a, b, ry] of [[-23.95, -21, -Math.PI / 2], [23.95, 19, Math.PI / 2], [-19, 27, 0], [17.5, -27, Math.PI]]) if (R() < .62) tryP(R() < .5 ? 'ubox' : 'ubox2', x + a * 1.09, z + b, ry, .6); if (t === 'S') for (const [a, b] of [[24.6, -18], [-24.6, 18]]) if (R() < .75) heap(x + a, z + b + 1.5 * Math.sign(b), R.i ? 3 : 2 + Math.floor(R() * 3)); for (const b of [-1, 1]) if (R() < .85) { const X = x + (t === 'S' ? -2.4 : 0) + R.r(-1.6, 1.6), d = Solid.ray(new THREE.Vector3(X, groundAt(X, z + b * 27, 4) + 1.2, z + b * 27), new THREE.Vector3(0, 0, -b), 9, false); if (d < 8.5) { const Z = z + b * (27 - d + .42); let ok = true; for (const p of list) if (Math.abs(p[1] - X) < 1.1 && Math.abs(p[2] - Z) < .9) ok = false; if (ok) P('vend', X, Z, b > 0 ? 0 : Math.PI); } } if (t === 'S') for (const b of [-1, 1]) for (let k = 0; k < 2; k++) if (R() < .6) tryP('plantb', x + R.r(-20, 20), z + b * 24.1, b > 0 ? 0 : Math.PI, .7); }
    if (t === 'H') for (const b of [-1, 1]) for (const a of [-1, 0, 1]) { const X = x + a * 16, Z = z + b * 24.4; if (R() < .72) { const e = R() < .6 ? 'can' : 'canr'; tryP(e, X + 6.4, Z, R.r(-.4, .4), .3); if (R() < .45) tryP('can', X + 7.3, Z + .05, R.r(-.4, .4), .3); if (R() < .4) heap(X + 5.4, Z, 2); } if (R() < .5) tryP('pot', X - 1.7, z + b * 19.4, undefined, .3); }
    if ('WKYR'.includes(t)) { for (let k = 0; k < 9; k++) { const X = x + R.r(-22, 22), Z = z + R.r(-22, 22); if (!free(X, Z, 1.2)) continue; const q = R.pick(['crate', 'wcrate', 'tyre', 'box']); for (let m = 0; m < 3; m++) tryP(q, X + R.r(-.8, .8), Z + R.r(-.8, .8), undefined, .1); } for (let k = 0; k < 3; k++) if (R() < .7) tryP('barrier', x - 6 + k * 1.62, z + (t === 'W' ? 24.4 : 22.6), 0, .3); }
  }
  for (let k = 0; k < 7; k++) P('barrier', 293.4, 66 + k * 1.62, Math.PI / 2); for (let k = 0; k < 26; k++) { const x = R.r(296, 396), z = R.r(48, 222), q = R.pick(['wcrate', 'wcrate', 'crate', 'tyre']); if (free(x, z, 1)) for (let m = 0; m < 2; m++) tryP(q, x + R.r(-.7, .7), z + R.r(-.7, .7), undefined, .1); }
  for (const e of edges) if (e.city) { const a = e.pts[0], ns = a.x === e.pts[7].x; for (const [s, o] of [[17 + R.r(0, 5), R.r(-.4, .4) + 1.7], [44 + R.r(0, 9), R.r(-.4, .4) - 1.7]]) if (R() < .7) P('manhole', ns ? a.x + o : a.x + s, ns ? a.z + s : a.z + o, R() * TAU); const home = [-1, 1].map(q => { const X = ns ? a.x + q * 35 : a.x + 35, Z = ns ? a.z + 35 : a.z + q * 35, i = Math.floor((X - GRID0) / PITCH), j = Math.floor((Z - GRID0) / PITCH); return i >= 0 && j >= 0 && i < 7 && j < 6 && LAYOUT[j][i] === 'H'; }); for (const q of [0, 1]) if (home[q] && R() < .42) { const s = 15 + Math.floor(R() * 6) * 7, o = q ? 5.85 : -5.85; W.kerb.add(e.id + '|' + s + '|' + (o > 0)); P('ccar', ns ? a.x + o : a.x + s, ns ? a.z + s : a.z + o, (ns ? 0 : Math.PI / 2) + (R() < .5 ? Math.PI : 0)); } }
}
// Street furniture that can be knocked flying.
const Props = { items: [], live: [], hash: new Map(), meshes: {} };
function buildProps(list, pools, glow) {
  dress(list); const n = {}; for (const p of list) n[p[0]] = (n[p[0]] || 0) + 1; const FIX = { planter: [1.8, .7, 0, 1], shelter: [4.1, .25, -.58, 2.5], ubox: [.52, .43, 0, 1.1], ubox2: [.92, .43, 0, 1.1], plantb: [1.25, .47, 0, .5], barrier: [1.54, .6, 0, .83], ccar: [1.7, 4.3, 0, 1.35], vend: [1, .78, 0, 1.86], pump: [.95, .62, 0, 1.92], manhole: null }; const RAD = { bench: .9, cafe: .8, umb: .3, news: .8, fence: 1, planter: .9, shelter: 2 }, rr = RNG(5);
  for (const k in n) { const sc = Scan.G[k], g0 = sc ? sc[0] : Kit.G['P_' + k], hh = sc ? Scan.I[k].h : Kit.info['P_' + k].h, g = new THREE.BufferGeometry(), A = new Uint8Array(n[k] * 4), T = new Uint8Array(n[k] * 4); g.index = g0.index; for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]); for (let i = 0; i < n[k]; i++) { A.set([200, 200, 200, Math.floor(rr() * 256)], i * 4); T.set(hx4(Build.trim[i % 8]), i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4, true)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(T, 4, true)); const I = new THREE.InstancedMesh(g, sc ? Scan.solid : Kit.propMat, n[k]); if (sc) { const J = I.lite = new THREE.InstancedMesh(sc[1], Scan.solid, n[k]); J.castShadow = J.receiveShadow = true; J.frustumCulled = false; J.count = 0; W.group.add(J); Probe.show(J); } else g.setAttribute('uSize', new THREE.BufferAttribute(new Float32Array(g0.attributes.position.count).fill(hh), 1)); I.receiveShadow = true; I.castShadow = true; I.frustumCulled = false; I.userData = { n: 0, M: new Float32Array(n[k] * 16), A: A.slice(), T: T.slice(), far: hh >= 4 ? 260 : k === 'ccar' ? 190 : k === 'manhole' ? 60 : 95 }; Props.meshes[k] = I; W.group.add(I); }
  const warm = col('#ffb95e');
  for (const [k, x, z, ry] of list) {
    const y = groundAt(x, z, Math.max(4, terrainH(x, z) + 1.4)), I = Props.meshes[k], it = { k, i: I.userData.n++, x, y, z, rx: 0, ry, rz: 0, r: RAD[k] || .35, fixed: k in FIX }; if (FIX[k]) { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), [w, d, o, H] = FIX[k]; it.solid = Solid.box(x + Math.sin(ry) * o, z + Math.cos(ry) * o, w * c + d * s, w * s + d * c, y, y + H); } Props.items.push(it); Props.set(it);
    const key = Solid.key(Math.floor(x / 20), Math.floor(z / 20)); if (!Props.hash.has(key)) Props.hash.set(key, []); Props.hash.get(key).push(it);
    if (k === 'lamp') { const X = x + Math.sin(ry) * 1.5, Z = z + Math.cos(ry) * 1.5; it.pool = pools.p.length; pools.quad([X - 7, y + .05, Z + 7], [X + 7, y + .05, Z + 7], [X + 7, y + .05, Z - 7], [X - 7, y + .05, Z - 7], warm); it.glow = glow.length; glow.push([X, y + 6.1, Z, 0]); }
  }
  const spot = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let k = 0; k <= 16; k++) { const q = k / 16; r.addColorStop(q, `rgba(255,255,255,${((Math.exp(-q * 4.6) - Math.exp(-4.6)) / (1 - Math.exp(-4.6))).toFixed(4)})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); }, false); W.spot = spot;
  const pm = new THREE.MeshBasicMaterial({ map: spot, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); W.lampPools = pools.mesh(pm, false, false); W.lampPools.renderOrder = 2; W.group.add(W.lampPools);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(glow.flatMap(g => g.slice(0, 3))), 3)); gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(glow.flatMap(g => g[3] ? [1, .08, .04] : [1, .66, .3])), 3));
  W.lampGlow = new THREE.Points(gg, new THREE.PointsMaterial({ map: spot, size: 5, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); W.lampGlow.frustumCulled = false; W.group.add(W.lampGlow);
}
Props.set = it => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(it.rx, it.ry, it.rz, 'YXZ')).setPosition(it.x, it.y, it.z); const u = Props.meshes[it.k].userData; m.toArray(u.M, it.i * 16); u.dirty = true; };
// Street furniture: only what stands near enough to be seen goes to the graphics chip.
Props.range = 1; Props.at = new THREE.Vector3(1e6, 0, 0);
Props.cull = cam => {
  const c = cam.position, all = Props.at.distanceToSquared(c) > 9 || Props.was !== Props.range; if (all) { Props.at.copy(c); Props.was = Props.range; }
  for (const k in Props.meshes) { const I = Props.meshes[k], u = I.userData; if (!all && !u.dirty) continue; u.dirty = false; const R = (u.far * Props.range + 3) ** 2, a = I.geometry.attributes, o = I.instanceMatrix.array, M = u.M, J = I.lite, near = J ? (24 * Props.range) ** 2 : 0; let n = 0, m = 0; for (let i = 0; i < u.n; i++) { const j = i * 16, x = M[j + 12] - c.x, y = M[j + 13] - c.y, z = M[j + 14] - c.z; const dd = x * x + y * y + z * z; if (dd > R) continue; if (J && dd > near) { const t = J.instanceMatrix.array; for (let q = 0; q < 16; q++) t[m * 16 + q] = M[j + q]; m++; continue; } for (let q = 0; q < 16; q++) o[n * 16 + q] = M[j + q]; for (let q = 0; q < 4; q++) { a.iA.array[n * 4 + q] = u.A[i * 4 + q]; a.iB.array[n * 4 + q] = u.T[i * 4 + q]; } n++; } if (J) { J.count = m; J.visible = m > 0; J.instanceMatrix.needsUpdate = true; } I.count = n; I.visible = n > 0; I.instanceMatrix.needsUpdate = a.iA.needsUpdate = a.iB.needsUpdate = true; }
};
Props.hit = (x, z, r, vx, vz) => {
  const sp = Math.hypot(vx, vz); if (sp < 3.5) return 0; let n = 0;
  for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) for (const it of Props.hash.get(Solid.key(i, j)) || []) {
    if (it.k === 'pump' && !it.down && sp > 9 && dist2(it.x, it.z, x, z) < r + .95) { Heist.blow(it, true); continue; } if (it.down || it.fixed || dist2(it.x, it.z, x, z) > r + it.r) continue; it.down = true; n++;
    it.v = [vx * rand(.6, .95), 3 + sp * .16, vz * rand(.6, .95)]; it.w = [rand(-5, 5), rand(-3, 3), rand(-5, 5)]; it.t = 0; it.base = it.y; Props.live.push(it);
    if (it.k === 'lamp') Street.dark(it); Street.burst(it, vx, vz); Sound.crash(.35, x, z);
  }
  return n;
};
Props.update = dt => { for (let i = Props.live.length - 1; i >= 0; i--) { const p = Props.live[i]; p.t += dt; p.v[1] -= 16 * dt; p.x += p.v[0] * dt; p.y += p.v[1] * dt; p.z += p.v[2] * dt; p.rx += p.w[0] * dt; p.ry += p.w[1] * dt; p.rz += p.w[2] * dt; const g = terrainH(p.x, p.z) + .2; if (p.y < g) { p.y = g; p.v[1] *= -.35; p.v[0] *= .6; p.v[2] *= .6; p.w = p.w.map(v => v * .5); if (p.t > 1.2) { p.rx = Math.round(p.rx / Math.PI - .5) * Math.PI + Math.PI / 2; p.rz = 0; p.down = 'lying'; Props.live.splice(i, 1); } } Props.set(p); } };

/* ---------- map image ---------- */
const MAP_S = 2;
function buildMap() {
  const c = document.createElement('canvas'); c.width = (X1 - X0) * MAP_S; c.height = (Z1 - Z0) * MAP_S; const g = c.getContext('2d'), t = document.createElement('canvas'); t.width = NX; t.height = NZ;
  const tg = t.getContext('2d'), im = tg.createImageData(NX, NZ);
  for (let k = 0; k < NX * NZ; k++) { const h = heights[k], o = k * 4, s = h > 4 ? clamp((h - (heights[k - 1] || 0)) * 9 + (h - (heights[k - NX] || 0)) * 9, -26, 26) : 0, mx = X0 + k % NX * CELL, mz = Z0 + Math.floor(k / NX) * CELL, C = h < 0 ? [14, 74, 82] : h < 2 || mz > 244 && mx > -215 && mx < 292 ? [226, 206, 158] : [137, 164, 104]; im.data[o] = C[0] + s; im.data[o + 1] = C[1] + s; im.data[o + 2] = C[2] + s; im.data[o + 3] = 255; }
  tg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, c.width, c.height); const X = x => (x - X0) * MAP_S, Z = z => (z - Z0) * MAP_S;
  g.fillStyle = '#c4bfb0'; g.fillRect(X(-217), Z(-217), 504 * MAP_S, 434 * MAP_S); g.fillRect(X(287), Z(40), 113 * MAP_S, 190 * MAP_S);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if ('HP'.includes(LAYOUT[j][i])) { g.fillStyle = LAYOUT[j][i] === 'P' ? '#7fa356' : '#a9b87f'; g.fillRect(X(GRID0 + i * 70 + 7), Z(GRID0 + j * 70 + 7), 112, 112); }
  for (const [x, z, w, d, k] of mapRects) { g.fillStyle = k ? '#a87f52' : '#8f8a80'; g.fillRect(X(x - w / 2), Z(z - d / 2), w * MAP_S, d * MAP_S); }
  g.lineJoin = g.lineCap = 'round'; for (const [w, s] of [[3, '#4b5358'], [0, '#fbf8ee']]) for (const e of edges) { g.strokeStyle = s; g.lineWidth = (e.city ? 9 : 8) * MAP_S * .8 + w; g.beginPath(); e.pts.forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); g.stroke(); }
  W.map = c;
}
function districtAt(x, z) {
  if (terrainH(x, z) < -.3) return 'Kettle Sound'; if (x > 288 && z > 35 && z < 235) return 'The Quay';
  if (!inCity(x, z)) return z > 215 && x > -230 ? 'Buttermilk Beach' : z < -215 && x > -230 ? 'North Shore' : dist2(x, z, -400, -90) < 125 ? "Tinker's Hill" : 'The Lees';
  if (Square.has(x, z)) return 'Lantern Square';
  const t = LAYOUT[clamp(Math.floor((z + 210) / 70), 0, 5)][clamp(Math.floor((x + 210) / 70), 0, 6)]; return { H: 'Ropewalk', P: 'Lantern Park', S: 'Middle Market', T: 'Glasshouse', W: 'Rustgate', K: 'Rustgate', F: 'Rustgate', Y: 'Rustgate', Q: 'Middle Market', C: 'Middle Market', R: 'Rustgate' }[t];
}

/* ---------- sky, sea, light ---------- */
const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;
const U = { sun: { value: new THREE.Vector3(0, 1, 0) }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 }, eye: { value: new THREE.Vector3() }, hmap: { value: null }, fogD: { value: .0011 } };
function buildSea(scene) {
  const d = new Uint8Array(NX * NZ * 4); for (let k = 0; k < NX * NZ; k++) { d[k * 4] = clamp((heights[k] + 12) / 15 * 255, 0, 255); d[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.hmap.value = t;
  // Fountains: still pools with rings on them, and thin curtains of falling water between the bowls.
  const vs = 'varying vec3 w;varying vec2 q;varying vec3 o;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=uv;o=position;gl_Position=projectionMatrix*viewMatrix*p;}', end = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}', hd = NOISE + 'varying vec3 w,o;varying vec2 q;uniform vec3 sun,top,hor,sunC,eye;uniform float time,night;';
  const pool = new THREE.ShaderMaterial({ uniforms: U, transparent: true, vertexShader: vs, fragmentShader: hd + 'float hh(vec2 p){float r=length(p);return sin(r*17.-time*9.)*.35*exp(-r*.35)+ns(p*4.+time*1.3)*.5+ns(p*9.-time*1.7)*.3;}void main(){vec2 p=o.xz;float a=hh(p);vec3 n=normalize(vec3(a-hh(p+vec2(.03,0.)),.32,a-hh(p+vec2(0.,.03)))),v=normalize(eye-w);float f=.04+.96*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);r.y=abs(r.y);float d=1.-night*.93;vec3 c=mix(vec3(.05,.16,.16),vec3(.11,.24,.22),a*.5+.3)*d;c=mix(c,mix(hor,top,pow(r.y,.55)),f*.8)+sunC*pow(max(dot(r,sun),0.),180.)*2.5;gl_FragColor=vec4(c,mix(.72,.96,f));' + end });
  const fall = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: hd + 'void main(){float u=q.x*150.,t=1.-q.y,s=ns(vec2(u,t*3.5-time*4.2))*.6+ns(vec2(u*2.7,t*9.-time*7.))*.4;float a=smoothstep(.38+t*.16,.78,s)*(.75-.25*t)+.06;gl_FragColor=vec4((hor*.75+.28)*(1.-night*.88)+sunC*.06,a);' + end });
  const G = new Map(), geo = (k, f) => G.get(k) || (G.set(k, f()), G.get(k)); for (const [x, y, z] of W.founts || []) for (const [k, h, f, M] of [['a', .6, () => new THREE.CircleGeometry(4.78, 64).rotateX(-Math.PI / 2), pool], ['b', 2.07, () => new THREE.CircleGeometry(1.6, 40).rotateX(-Math.PI / 2), pool], ['c', 3.07, () => new THREE.CircleGeometry(.75, 32).rotateX(-Math.PI / 2), pool], ['d', 1.36, () => new THREE.CylinderGeometry(1.8, 1.98, 1.53, 72, 1, true), fall], ['e', 2.6, () => new THREE.CylinderGeometry(.92, 1.06, 1.04, 48, 1, true), fall]]) { const e = new THREE.Mesh(geo(k, f), M); e.position.set(x, y + h, z); e.renderOrder = M === fall ? 3 : 2; scene.add(e); }
  scene.add(Water.init());
}
