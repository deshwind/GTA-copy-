'use strict';
// Things that react: loose litter with its own physics, bullet marks, street furniture that breaks, and things people can use.
const Bits = {
  K: {}, live: [],
  init(scene) {
    const lathe = (p, n) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n), M = (o, g, cap, k) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(o), cap); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.castShadow = k !== 'case' && k !== 'coin' && k !== 'shard'; m.receiveShadow = true; scene.add(m); this.K[k] = { m, cap, i: 0, L: new Array(cap).fill(null) }; };
    M({ metalness: .85, roughness: .3 }, lathe([[0, 0], [.024, .002], [.031, .013], [.031, .108], [.026, .12], [.0245, .1225], [.023, .118], [0, .117]], 18), 90, 'can');
    const pg = new THREE.PlaneGeometry(.2, .28, 5, 6), pa = pg.attributes.position; pg.rotateX(-Math.PI / 2); for (let i = 0; i < pa.count; i++) pa.setY(i, Math.sin(pa.getX(i) * 17 + 1) * .018 + Math.cos(pa.getZ(i) * 13) * .022); pg.computeVertexNormals(); M({ roughness: .95, side: THREE.DoubleSide }, pg, 110, 'paper');
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.03, 0, -.02, .035, .002, -.008, .004, 0, .034, -.03, 0, -.02, .004, 0, .034, -.026, .001, .018]), 3)); sg.computeVertexNormals(); M({ metalness: .5, roughness: .06, side: THREE.DoubleSide }, sg, 160, 'shard');
    M({ metalness: 1, roughness: .25 }, new THREE.CylinderGeometry(.013, .013, .0024, 18), 60, 'coin'); M({ metalness: 1, roughness: .3 }, new THREE.CylinderGeometry(.0056, .0056, .022, 10), 60, 'case');
    const cg = new THREE.IcosahedronGeometry(.05, 2), ca = cg.attributes.position; for (let i = 0; i < ca.count; i++) { const x = ca.getX(i), y = ca.getY(i), z = ca.getZ(i), k = 1 + .28 * Math.sin(x * 71 + y * 43) * Math.cos(z * 59 + y * 31); ca.setXYZ(i, x * k * 1.2, y * k * .7, z * k); } cg.computeVertexNormals(); M({ roughness: .9 }, cg, 90, 'chunk');
    const fg = new THREE.PlaneGeometry(.34, .16, 8, 4), fa = fg.attributes.position; for (let i = 0; i < fa.count; i++) { const x = fa.getX(i), y = fa.getY(i); fa.setZ(i, Math.sin(x * 9) * .05 + Math.sin(y * 21 + x * 14) * .018); fa.setY(i, y * (1 + .3 * Math.sin(x * 23))); } fg.rotateX(-Math.PI / 2); fg.computeVertexNormals(); M({ roughness: .42, metalness: .4, side: THREE.DoubleSide }, fg, 40, 'panel');
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new V3(); this.s = new V3(); this.c = new THREE.Color();
  },
  drop(k, x, y, z, vx, vy, vz, color = '#ffffff', size = 1) { const T = this.K[k]; if (!T || dist2(x, z, Game.focus.x, Game.focus.z) > 70) return; const i = T.i; T.i = (i + 1) % T.cap; if (T.L[i]) this.live.splice(this.live.indexOf(T.L[i]), 1); const o = T.L[i] = { k, i, x, y, z, vx, vy, vz, r: [rand(TAU), rand(TAU), rand(TAU)], w: [rand(-14, 14), rand(-9, 9), rand(-14, 14)], t: 0, size }; this.live.push(o); T.m.count = Math.max(T.m.count, i + 1); T.m.setColorAt(i, this.c.set(color).convertSRGBToLinear()); T.m.instanceColor.needsUpdate = true; this.set(o); },
  spray(k, n, x, y, z, vx, vz, sp, colors, size = 1) { for (let i = 0; i < n; i++) this.drop(k, x + rand(-.15, .15), y + rand(-.1, .2), z + rand(-.15, .15), vx * rand(.3, .9) + rand(-sp, sp), rand(.6, 1.4) * sp, vz * rand(.3, .9) + rand(-sp, sp), Array.isArray(colors) ? pick(colors) : colors, size * rand(.8, 1.2)); },
  set(o) { const T = this.K[o.k]; this.m4.compose(this.p.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(...o.r)), this.s.setScalar(o.size)); T.m.setMatrixAt(o.i, this.m4); T.m.instanceMatrix.needsUpdate = true; },
  update(dt) {
    for (let n = this.live.length - 1; n >= 0; n--) {
      const o = this.live[n]; o.t += dt; if (o.k === 'paper') { o.vy = damp(o.vy, -.95, 3, dt); o.vx = damp(o.vx, Math.sin(o.t * 3.1 + o.i) * .9 + .5, 1.8, dt); o.vz = damp(o.vz, Math.cos(o.t * 2.3 + o.i * 2) * .8, 1.8, dt); for (let k = 0; k < 3; k++) o.w[k] = damp(o.w[k], Math.sin(o.t * 4 + k * 2 + o.i) * 3, 2, dt); } else o.vy -= 15 * dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; for (let k = 0; k < 3; k++) o.r[k] += o.w[k] * dt; const h = o.k === 'can' ? .031 : .008, g = groundAt(o.x, o.z, o.y + .35) + h;
      if (o.y < g) { const v = -o.vy; o.y = g; if (v < 1.1 || o.k === 'paper' || o.t > 6) { o.r[0] = o.k === 'can' ? Math.PI / 2 : 0; o.r[2] = 0; this.set(o); if (Math.abs(o.vx) + Math.abs(o.vz) < .35 || o.k !== 'can' || o.t > 6) { this.live.splice(n, 1); this.K[o.k].L[o.i] = null; continue; } o.vy = 0; o.vx *= 1 - dt * 1.6; o.vz *= 1 - dt * 1.6; o.w[0] = o.w[1] = o.w[2] = 0; } else { o.vy = v * .36; o.vx *= .62; o.vz *= .62; o.w = o.w.map(q => q * .6); if (v > 2.4 && o.k !== 'chunk') Sound.tick(o.k, o.x, o.z); } }
      this.set(o);
    }
  }
};
Sound.tick = function (k, x, z) { const v = this.at(x, z) * .12; if (v < .01 || (this.tk || 0) > Game.time) return; this.tk = Game.time + .04; const f = k === 'can' ? rand(1500, 2100) : k === 'case' ? rand(3800, 5200) : rand(3000, 6400); this.tone(f, f * .92, k === 'can' ? .09 : .05, v, 'triangle'); };
Sound.glass = function (x, z, k = 1) { const v = this.at(x, z) * k; this.hiss(6500, .28, .34 * v, 'highpass'); for (let i = 0; i < 5; i++) if (this.ctx) this.tone(rand(2600, 6200), rand(2200, 4000), rand(.05, .16), .07 * v, 'triangle', this.ctx.currentTime + rand(.01, .22)); };

// Bullet marks on walls and roads.
const Marks = {
  n: 0, init(scene) {
    const t = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(8,8,8,1)'); r.addColorStop(.2, 'rgba(14,13,12,.98)'); r.addColorStop(.28, 'rgba(120,114,104,.85)'); r.addColorStop(.55, 'rgba(96,90,82,.4)'); r.addColorStop(1, 'rgba(90,86,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(30,28,26,.7)'; for (let k = 0; k < 7; k++) { const a = k * .9 + .3, q = 12 + k * 13 % 14; g.lineWidth = 1; g.beginPath(); g.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6); g.lineTo(32 + Math.cos(a + .2) * q, 32 + Math.sin(a + .2) * q); g.stroke(); } });
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.15, .15), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 90); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 1; scene.add(this.m); this.o = new THREE.Object3D();
  },
  // The surface direction comes from two more rays fired a hair to the side.
  put(o, d, t) { const u = new V3(d.z, 0, -d.x).normalize(), v = u.clone().cross(d), P = [o.clone().addScaledVector(d, t)]; for (const q of [u, v]) { const e = d.clone().addScaledVector(q, .02 / t).normalize(), s = Solid.ray(o, e, t + 3); if (Math.abs(s - t) > .4) return null; P.push(o.clone().addScaledVector(e, s)); } const n = P[1].sub(P[0]).cross(P[2].sub(P[0])).normalize(); if (!n.lengthSq()) return null; if (n.dot(d) > 0) n.negate(); const i = this.n++ % 90; this.o.position.copy(P[0]).addScaledVector(n, .012); this.o.lookAt(P[0].clone().add(n)); this.o.rotateZ(rand(TAU)); this.o.scale.setScalar(rand(.75, 1.25)); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); this.m.count = Math.min(90, this.n); this.m.instanceMatrix.needsUpdate = true; return n; }
};

const CANS = ['#b3271e', '#1f5fa8', '#e0a92e', '#3f8a4a', '#d8d6cf', '#7a2f8c'], NEWSY = ['Ferry back on time after eleven years of trying', 'Cannery reports record oranges, blames weather', 'Lighthouse lamp replaced, moths file complaint', 'Glasshouse rents rise again, so do tempers', 'Council debates third roundabout, goes in circles', 'Watch asks drivers to notice the red lights', 'Beach closed Tuesday for being too sandy', 'Hill road bend claims its fortieth hubcap', 'Mystery of the twelve brass hooks still unsolved', 'Harbour cat elected to committee, abstains'];
const Street = {
  // reach for bullets: radius; body: what a walking player bumps into (radius, or half width and half depth)
  R: { lamp: .1, meter: .11, boll: .12, hydrant: .21, mail: .3, news: .5, bin: .34, can: .34, canr: .34, bag: .36, box: .3, crate: .36, wcrate: .5, tyre: .36, cab: .46, vend: .52, signal: .12, bench: .6, pump: .5, pot: .25, cafe: .4 },
  body: { lamp: .15, hydrant: .18, mail: [.28, .25], meter: .08, boll: .11, signal: .14, bin: .3, can: .3, canr: .3, news: [.85, .22], bench: [1, .3], cab: [.46, .28], cafe: .34, tyre: .3, wcrate: .4, crate: .3, pot: .2 },
  seats: [], stops: [],
  init(scene) { Bits.init(scene); Marks.init(scene); for (const p of Props.items) if (p.k === 'shelter') { const c = Math.cos(p.ry), s = Math.sin(p.ry); this.stops.push(p); for (const u of [-.9, 0, .8]) this.seats.push({ x: p.x + c * u + s * -.3, z: p.z - s * u + c * -.3, y: p.y, yaw: p.ry, sit: true, prop: { x: p.x + c * u - s * .3, z: p.z - s * u - c * .3 } }); } },
  each(x, z, r, f) { for (let i = Math.floor((x - r) / 20); i <= Math.floor((x + r) / 20); i++) for (let j = Math.floor((z - r) / 20); j <= Math.floor((z + r) / 20); j++) for (const it of Props.hash.get(Solid.key(i, j)) || []) f(it); },
  high(k) { return Scan.I[k] ? Scan.I[k].h : Kit.info['P_' + k].h; },
  /* ---------- breaking ---------- */
  // Called once for anything that is hit hard enough: what falls out depends on what it is.
  burst(it, vx, vz) {
    if (it.empty) return; it.empty = true; const x = it.x, y = it.y, z = it.z, S = (k, n, h, sp, c, s) => Bits.spray(k, n, x, y + h, z, vx * .5, vz * .5, sp, c, s);
    switch (it.k) {
      case 'bin': case 'can': case 'canr': S('can', 5, .7, 1.7, CANS); S('paper', 5, .8, 1.3, ['#d9d3c2', '#c9b892', '#e9e6dc']); S('chunk', 4, .6, 1.4, ['#6b5a3a', '#4a3a28'], .7); break;
      case 'bag': S('paper', 4, .3, 1.2, ['#d9d3c2', '#bfae8a']); S('can', 2, .3, 1.2, CANS); break; case 'box': S('paper', 2, .2, 1, '#b08d5e'); break;
      case 'news': S('paper', 16, .8, 1.9, ['#dcd8cc', '#e6e2d6']); break; case 'mail': S('paper', 14, .8, 1.8, ['#f0ede2', '#e6d9b8', '#d7e0e4'], .6); break;
      case 'meter': S('coin', 12, 1.2, 1.6, ['#d9b25a', '#cfd2d4'], 1.3); if (dist2(x, z, Game.focus.x, Game.focus.z) < 12) Game.pay(Math.ceil(rand(2, 9))); break;
      case 'lamp': S('shard', 14, .4, 2, '#cfe0e2', 1.4); Sound.glass(x, z, .7); break; case 'signal': S('shard', 14, .8, 2, ['#c8433a', '#d6a13a', '#3f9a6a'], 1.4); Sound.glass(x, z, .7); break;
      case 'cafe': S('shard', 8, .8, 1.5, '#e8e6df', 1.3); Sound.glass(x, z, .6); break; case 'crate': case 'wcrate': S('chunk', 9, .3, 2, ['#8a6a42', '#a5835a'], 1.2); break;
      case 'plantb': case 'pot': S('chunk', 10, .4, 1.4, '#3a2c1e'); S('chunk', 4, .4, 1.8, '#a4583a', 1.2); break; case 'hydrant': FX.springs.push({ x, y, z, t: 22 }); S('chunk', 3, .3, 2.4, '#8f2c22', .7); break;
      case 'vend': { const fx = Math.sin(it.ry), fz = Math.cos(it.ry); for (let k = 0; k < 12; k++) Bits.drop('can', x + fx * .45 + rand(-.3, .1) * fz, y + rand(.4, 1.4), z + fz * .45 - rand(-.3, .1) * fx, fx * rand(.6, 2) + rand(-.5, .5), rand(0, 1), fz * rand(.6, 2) + rand(-.5, .5), pick(CANS)); Bits.spray('shard', 18, x + fx * .4, y + 1.1, z + fz * .4, fx * 2, fz * 2, 1.4, '#cfe0e2', 1.5); Sound.glass(x, z); it.empty = false; it.broke = true; break; }
      default: FX.dust(x, y + .4, z, [.5, .48, .44], .6);
    }
  },
  dark(it) { const a = W.lampPools.geometry.attributes.position; for (let k = 0; k < 6; k++) a.setXYZ(it.pool / 3 + k, 0, -50, 0); a.needsUpdate = true; const g = W.lampGlow.geometry.attributes.position; g.setY(it.glow, -90); g.needsUpdate = true; it.off = true; },
  // Nearest bit of street furniture along a bullet's way.
  ray(o, d, max) {
    let best = null; const seen = new Set(), flat = Math.hypot(d.x, d.z) || 1e-4, L = Math.min(max, 90); for (let s = 0; s <= L + 10; s += 9) this.each(o.x + d.x * Math.min(s, L), o.z + d.z * Math.min(s, L), 1.6, it => {
      const r = this.R[it.k]; if (!r || seen.has(it)) return; seen.add(it); if (it.down === true) return; if (it.k === 'lamp' && !it.off && !it.down) { const c = new V3(it.x + Math.sin(it.ry) * 1.45, it.y + 6.36, it.z + Math.cos(it.ry) * 1.45).sub(o), t = c.dot(d); if (t > 0 && t < max && c.lengthSq() - t * t < .15 && (!best || t < best.t)) best = { t, it, bulb: true }; }
      const x = it.x - o.x, z = it.z - o.z, t = (x * d.x + z * d.z) / (flat * flat); if (t < 0) return; const e = Math.hypot(d.x * t - x, d.z * t - z); if (e > r) return; const q = t - Math.sqrt(r * r - e * e) / flat; if (q < 0 || q > max + (it.fixed ? .7 : 0) || best && q > best.t) return; const y = o.y + d.y * q - it.y; if (y < -.05 || y > (it.down ? .7 : this.high(it.k))) return; best = { t: q, it }; }); return best;
  },
  shot(h, e, d, dmg) {
    const it = h.prop, k = it.k; Heat.level || Minds.witness('gun', e); if (h.bulb) { this.dark(it); Bits.spray('shard', 16, e.x, e.y, e.z, d.x * 2, d.z * 2, 1.6, '#dfe8ea', 1.3); FX.spark(e.x, e.y, e.z, 14, 3); Sound.glass(e.x, e.z); return; }
    if (k === 'hydrant') { FX.spark(e.x, e.y, e.z, 5, 3); this.burst(it, d.x * 3, d.z * 3); Sound.crash(.4, e.x, e.z); return; }
    if (k === 'vend') { FX.spark(e.x, e.y, e.z, 10, 3); if (!it.broke) this.burst(it, 0, 0); else if (Math.random() < .5) this.can(it); return; }
    if (k === 'pump') { FX.spark(e.x, e.y, e.z, 9, 4); Sound.tick('case', e.x, e.z); it.hp = (it.hp === undefined ? 75 : it.hp) - dmg; if (it.hp <= 0) Heist.blow(it, true); else FX.smoke(e.x, e.y, e.z, .5, .3); return; }
    if (/^(bag|box|bin|can|canr|crate|pot|tyre|cafe|news)$/.test(k)) { FX.dust(e.x, e.y, e.z, [.5, .46, .38], .4); if (/bin|can/.test(k)) { FX.spark(e.x, e.y, e.z, 3, 3); Sound.tick('can', e.x, e.z); } it.hp = (it.hp === undefined ? /bag|box|pot|crate|cafe/.test(k) ? 10 : 45 : it.hp) - dmg; if (it.hp <= 0) this.knock(it, d.x * 4, 2.2, d.z * 4); return; }
    FX.spark(e.x, e.y, e.z, 6, 4); Sound.tick('case', e.x, e.z); if (k === 'meter' || k === 'mail') { it.hp = (it.hp || 60) - dmg; if (it.hp <= 0) this.burst(it, d.x * 2, d.z * 2); }
  },
  knock(it, vx, up, vz) { if (it.down === true || it.fixed) return; this.burst(it, vx, vz); it.down = true; it.v = [vx, up, vz]; const s = Math.hypot(vx, vz); it.w = [rand(-1, 1) * (2 + s), rand(-2, 2), rand(-1, 1) * (2 + s)]; it.t = 0; it.base = it.y; Props.live.push(it); if (it.k === 'lamp') this.dark(it); },
  // A punch or slash that found nobody: whatever stands in front takes it.
  whack(me, f, sharp) {
    let best = null, bd = 1.75; this.each(me.pos.x, me.pos.z, 1.8, it => { if (!this.R[it.k] || it.down === true || Math.abs(it.y - me.pos.y) > 1) return; const dx = it.x - me.pos.x, dz = it.z - me.pos.z, d = Math.hypot(dx, dz); if (d < bd && (dx * f.x + dz * f.z) / (d || 1) > .55) { bd = d; best = it; } }); if (!best) return false; const k = best.k; Sound.thud(best.x, best.z);
    if (k === 'vend') { Game.shake = Math.max(Game.shake, .1); if (Math.random() < .28 && !(best.free > Game.time)) { best.free = Game.time + 25; this.can(best); UI.hint('Something shook loose.'); } else Sound.tick('can', best.x, best.z); return true; }
    if (/^(bag|box|bin|can|canr|crate|pot|cafe|news|tyre)$/.test(k)) this.knock(best, f.x * 2.6, 1.8, f.z * 2.6); else Sound.tick('case', best.x, best.z); return true;
  },
  can(it) { const fx = Math.sin(it.ry), fz = Math.cos(it.ry); Bits.drop('can', it.x + fx * .5 - fz * .12, it.y + .32, it.z + fz * .5 + fx * .12, fx * 1.1 + rand(-.2, .2), .2, fz * 1.1 + rand(-.2, .2), pick(CANS)); Sound.tk = 0; Sound.tick('can', it.x, it.z); },
  /* ---------- walking into things ---------- */
  walk(dt) {
    const me = Game.player.ped, p = me.pos, sp = Math.hypot(me.vel.x, me.vel.z); if (me.ghost > 0 || me.swim || me.sit) return; this.each(p.x, p.z, 1.6, it => {
      const dy = p.y - it.y; if (dy < -.6 || dy > 1.2) return; const dx = p.x - it.x, dz = p.z - it.z, d = Math.hypot(dx, dz); if (d > 1.7) return;
      if ((it.k === 'bag' || it.k === 'box' || it.down === 'lying' && /bin|can|pot|tyre|crate/.test(it.k)) && it.down !== true) { if (d < .62 && sp > 2) { this.knock(it, me.vel.x * .5, .9 + sp * .12, me.vel.z * .5); Sound.thud(it.x, it.z); } return; }
      if (it.down || it.rx || it.rz) return; const b = this.body[it.k]; if (!b) return;
      if (typeof b === 'number') { const r = b + .27; if (d < r && d > .001) { if (sp > 6 && /^(bin|can|canr|crate|pot|cafe)$/.test(it.k)) { this.knock(it, me.vel.x * .55, 1.6, me.vel.z * .55); Sound.crash(.2, it.x, it.z); return; } p.x = it.x + dx / d * r; p.z = it.z + dz / d * r; } return; }
      const c = Math.cos(it.ry), s = Math.sin(it.ry), lx = dx * c - dz * s, lz = dx * s + dz * c, ex = b[0] + .27 - Math.abs(lx), ez = b[1] + .27 - Math.abs(lz); if (ex <= 0 || ez <= 0) return; let ax = 0, az = 0; if (ex < ez) ax = ex * Math.sign(lx || 1); else az = ez * Math.sign(lz || 1); p.x += ax * c + az * s; p.z += -ax * s + az * c; });
  },
  /* ---------- using things ---------- */
  near() {
    if (this.nt === Game.time) return this.nu; this.nt = Game.time; const P = Game.player, me = P.ped, p = me.pos; let best = null, bd = 1.75; if (P.dead || me.swim || !me.grounded) return this.nu = null; const cand = (x, z, r, u) => { const d = dist2(x, z, p.x, p.z) - r; if (d < bd) { bd = d; best = u; best.d = d; } };
    this.each(p.x, p.z, 2.4, it => {
      if (it.down || Math.abs(it.y - p.y) > 1) return; const fx = Math.sin(it.ry), fz = Math.cos(it.ry), front = (p.x - it.x) * fx + (p.z - it.z) * fz > .2;
      if (it.k === 'vend' && front && !it.broke) cand(it.x + fx * .5, it.z + fz * .5, .3, { text: 'Buy a cold drink  $2', use: () => this.buy(it) }); else if (it.k === 'news' && front && !it.empty) cand(it.x, it.z, .4, { text: 'Read the Brasshook Bell', use: () => this.read(it) }); else if (/^(bin|can|canr)$/.test(it.k) && !(it.dug > Game.time)) cand(it.x, it.z, 0, { text: 'Look in the bin', use: () => this.dig(it) }); });
    for (const L of [Town.benches, Town.tables, this.seats, Square.seats, ...Venue.list.map(v => v.seats)]) for (const s of L) if (!s.who && Math.abs(s.x - p.x) < 2 && Math.abs(s.z - p.z) < 2 && Math.abs(s.y - p.y) < 1.2 && !(s.prop && (s.prop.rx || s.prop.rz || Math.abs(s.prop.x - s.x) > 1.2))) cand(s.x, s.z, .1, { text: 'Sit down', use: () => this.sit(s) });
    Heist.near(p, cand); Heist.pumpNear(p, cand); Bustle.near(p, cand); Home.near(p, cand); Places.near(p, cand); const b = this.bus(p); if (b) best = { d: 0, text: 'Ride the bus  $2', use: () => this.board(b) }; return this.nu = best;
  },
  sit(s) { const P = Game.player, q = P.ped; Game.select(0); s.who = this; q.sit = s; q.vel.set(0, 0, 0); q.aiming = false; q.act(s.cafe || Math.random() < .5 ? 'Sit2' : 'Sit1', true); this.sat = Game.time; UI.hint('Resting. Move to stand up.'); },
  stand() { const q = Game.player.ped, s = q.sit; if (!s) return; s.who = null; q.sit = false; q.act(null); q.ghost = .5; q.vel.set(Math.sin(s.yaw) * 2.2, 0, Math.cos(s.yaw) * 2.2); },
  buy(it) { const P = Game.player; if (P.cash < 2) return UI.hint('Not enough change.'); Game.pay(-2); Sound.ui(520); setTimeout(() => Sound.thud(it.x, it.z), 350); P.ped.yaw = it.ry + Math.PI; P.ped.act('Drink'); this.sip = 3; Sound.hiss(5200, .35, .12, 'highpass'); UI.hint('That hits the spot.'); },
  read(it) { Game.player.ped.yaw = it.ry + Math.PI; const h = Heat.level > 1 ? 'Watch hunts suspect, public asked to stay indoors' : Missions.done > 2 && Math.random() < .3 ? 'Newcomer seen everywhere, says residents’ association' : NEWSY[(this.page = (this.page === undefined ? Math.floor(rand(NEWSY.length)) : this.page + 1)) % NEWSY.length]; Sound.hiss(3000, .18, .1, 'bandpass'); UI.toast('The Brasshook Bell', h); },
  dig(it) { it.dug = Game.time + 90; const r = Math.random(); Sound.thud(it.x, it.z); Bits.spray('paper', 2, it.x, it.y + 1, it.z, 0, 0, .8, '#d9d3c2'); if (r < .45) { const n = Math.ceil(rand(1, 7)); Game.pay(n); UI.hint(`Found $${n} under a newspaper.`); } else if (r < .7) { Bits.spray('can', 2, it.x, it.y + 1, it.z, 0, 0, .8, CANS); UI.hint('Two empty cans.'); } else UI.hint('Nothing but orange peel.'); },
  /* ---------- buses ---------- */
  bus(p) { for (const v of vehicles) if (v.type === 'bus' && v.driver === 'ai' && !v.dead && !v.panic && v.speed < 2.5) { const dx = p.x - v.pos.x, dz = p.z - v.pos.z, f = Math.abs(dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw)) - v.spec.len / 2, s = Math.abs(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw)) - v.spec.w / 2; if (f < .8 && s < 5) return v; } return null; },
  board(v) { const P = Game.player; if (P.cash < 2) return UI.hint('Not enough for the fare.'); Game.pay(-2); this.stand(); P.veh = v; P.ride = v; P.ped.hidden = true; P.ped.aiming = false; Game.camYaw = v.yaw; Game.idle = 9; v.halt = Math.min(v.halt || 0, .8); Sound.ui(780); UI.toast('Island Line', Input.touch ? 'Use rings the bell to get off.' : 'E rings the bell to get off. G takes the wheel.'); },
  bell() { const v = Game.player.ride; if (v.speed < 1.2) return this.alight(); if (!this.off) { this.off = true; v.halt = 9; Sound.ui(1180); UI.hint('Bell rung. The bus is pulling up.'); } },
  alight() { const P = Game.player, v = P.ride; P.ride = null; this.off = false; Game.leave(true); if (!v.dead && !v.gone) { v.driver = 'ai'; v.halt = 1.4; } },
  hijack() { const P = Game.player, v = P.ride; P.ride = null; this.off = false; P.veh = null; Game.enter(v); },
  // Waiting at a stop brings a bus within half a minute, and it pulls up.
  wait(dt) {
    const P = Game.player, p = P.ped.pos, st = !P.veh && !P.dead && this.stops.find(s => Math.abs(s.x - p.x) < 6 && Math.abs(s.z - p.z) < 6); if (!st) { this.w = 0; return; } this.w = (this.w || 0) + dt; for (const v of vehicles) if (v.type === 'bus' && v.driver === 'ai' && !v.panic && !(v.rest > Game.time)) { const dx = p.x - v.pos.x, dz = p.z - v.pos.z, f = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw), l = Math.abs(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw)); if (l > 9 || f > 1 + v.speed * .62 || f < -3) continue; v.halt = 10; v.rest = Game.time + 40; UI.hint('Your bus is here.'); }
    if (this.w < 3 || this.w - (this.asked || -99) < 25 && this.w > this.asked) return; this.asked = this.w; if (vehicles.some(v => v.type === 'bus' && v.route === st)) return; const e = nearestEdge(st.x, st.z).e, near = L => Math.min(...L.map(q => dist2(q.x, q.z, st.x, st.z))), a = lane(e, e.a), b = lane(e, e.b), fromA = near(a) < near(b), L = fromA ? a : b, start = fromA ? e.a : e.b;
    for (const e2 of nodes[start].e) if (e2 !== e && e2.city) { const o = e2.a === start ? e2.b : e2.a, L2 = lane(e2, o), q = L2[1], n = L2[2]; if (dist2(q.x, q.z, p.x, p.z) < 45 || vehicles.some(v => dist2(v.pos.x, v.pos.z, q.x, q.z) < 11)) continue; const v = new Vehicle('bus', q.x, q.z, Math.atan2(n.x - q.x, n.z - q.z)); v.driver = 'ai'; v.route = st; v.townie = true; v.edge = e; v.path = L2.slice().concat(L); v.pi = 2; v.vel.set(Math.sin(v.yaw) * 7, 0, Math.cos(v.yaw) * 7); return; }
  },
  update(dt) {
    const P = Game.player, q = P.ped; Bits.update(dt); this.wait(dt);
    if (q.sit) { const s = q.sit; if (P.dead || P.veh || q.vel.length() > 1.5 || Math.hypot(Input.x, Input.y) > .3 && Game.time - this.sat > .4 || Input.hit.Space) this.stand(); else { q.pos.x = damp(q.pos.x, s.x, 7, dt); q.pos.z = damp(q.pos.z, s.z, 7, dt); q.pos.y = damp(q.pos.y, s.y, 9, dt); q.yaw += angDiff(q.yaw, s.yaw) * Math.min(1, dt * 6); if (P.hp < 100) P.hp = Math.min(100, P.hp + dt * 5); } }
    if (this.sip > 0) { this.sip -= dt; if (P.hp < 100 && !P.dead) P.hp = Math.min(100, P.hp + dt * 7); }
    const v = P.ride; if (v) { if (P.veh !== v) { P.ride = null; this.off = false; } else if (v.dead || v.gone) { P.ride = null; Game.leave(true); Game.hurt(60); } else if (v.driver !== 'ai') P.ride = null; else if (this.off && v.speed < .8) this.alight(); else if (Input.hit.KeyG) this.hijack(); }
    for (const s of FX.springs) if (!P.veh && dist2(s.x, s.z, q.pos.x, q.pos.z) < .7 && Math.abs(q.pos.y - s.y) < 1.5 && !q.sit) { q.vel.y = Math.max(q.vel.y, 5.5); q.pos.y += .12; q.grounded = false; }
  }
};
