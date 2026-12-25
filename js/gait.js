'use strict';
// How people move on foot. Six recorded gaits, from a stroll to a sprint, are blended by real ground speed, so feet travel exactly as far as the body does.
// Planted feet then stay where they landed and follow kerbs, stairs and slopes, the body leans into starts, stops and bends, and jumps are recorded ones stretched over the real arc.
const Gait = {
  S: {}, G: 20, LEAP: 5.1,
  init() {
    const B = ASSETS.anim3; for (const k in B.clips) { const c = B.clips[k]; Clips[k] = { ...c, q: unb64(c.q, Int16Array) }; } delete ASSETS.anim3;
    for (const s of ['f', 'm']) { const w = Clips[s + 'W3'], fast = { ...w, sp: 2.08, st: w.st * (s === 'f' ? 1.1 : 1.2) }, g = b => [Clips[s + 'W1'], Clips[s + b], w, fast, Clips[s + 'R1'], Clips[s + 'R2'], Clips[s + 'R3']]; this.S[s] = [g('W2'), g('W2b')]; }
  },
  // Read one of a clip's plain number lists at a point in the stride.
  at(a, ph) { const n = a.length, f = (ph % 1 + 1) % 1 * n, i = Math.floor(f) % n; return lerp(a[i], a[(i + 1) % n], f - Math.floor(f)); },
  // Move the stride on by the distance covered, and work out lean and which way the hips face.
  step(p, dt, s) {
    const L = p.gs || (p.gs = this.S[p.h.c.fem ? 'f' : 'm'][p.role === 'player' || p.phase0 % 1 < .7 ? 0 : 1]), vx = p.vel.x, vz = p.vel.z; let i = 0; while (i < 5 && s > L[i + 1].sp) i++;
    const a = L[i], b = L[i + 1], t = clamp((s - a.sp) / (b.sp - a.sp), 0, 1), slow = clamp(s / L[0].sp, 0, 1); p.ga = a; p.gb = b; p.gt = t; const st = lerp(a.st, b.st, t) * lerp(.6, 1, slow) * (s > L[6].sp ? 1 + (s / L[6].sp - 1) * .5 : 1);
    // Going sideways or backwards turns the hips, not the shoulders; past a quarter turn the steps run in reverse.
    let d = s > .15 ? angDiff(p.yaw, Math.atan2(vx, vz)) : 0; if (Math.abs(d) > (p.back ? 1.45 : 1.95)) { p.back = true; d -= Math.sign(d) * Math.PI; } else if (s > .15) p.back = false; p.hq = damp(p.hq || 0, clamp(d, -1.6, 1.6), 9, dt); { const near = Game.camera.position.distanceToSquared(p.pos) < 256, m = near ? .8 : 1.5; p.hd = clamp(p.hq, -m, m); p.hr = p.hq - p.hd; } if (p.grounded || p.swim) p.phase += (p.back ? -1 : 1) * s * dt / st;
    const f = vx * Math.sin(p.yaw) + vz * Math.cos(p.yaw), k = 1 / Math.max(dt, .004), acc = clamp((f - (p.pf === undefined ? f : p.pf)) * k, -14, 14), yr = clamp(angDiff(p.py === undefined ? p.yaw : p.py, p.yaw) * k, -9, 9); p.pf = f; p.py = p.yaw; const up = p.grounded && !p.swim && !p.seat && !p.sit ? 1 : 0;
    p.lx = damp(p.lx || 0, up * clamp(acc * .021, -.17, .15), 7, dt); p.lz = damp(p.lz || 0, -up * clamp(yr * f * .02, -.2, .2), 6, dt);
    p.tire = clamp((p.tire || 0) + (s > 5 ? dt * .16 : -dt * .09), 0, 1); return smooth(.05, .7, s);
  },
  // The blended walking or running pose; also sets hip height and sway.
  pose(p, H, out) {
    const a = p.ga, b = p.gb, t = p.gt, h = p.phase; p.gy = this.at(a.y, h); p.gx = this.at(a.x, h); p.gz = this.at(a.z, h); H.sample(a, h, out);
    if (t > .01) { H.b3 = H.b3 || new Float32Array(out.length); H.sample(b, h, H.b3); H.mix(out, H.b3, t); p.gy = lerp(p.gy, this.at(b.y, h), t); p.gx = lerp(p.gx, this.at(b.x, h), t); p.gz = lerp(p.gz, this.at(b.z, h), t); }
  },
  // The player's feet: speed builds and fades like a body with weight, and the way they face leads the way they go.
  steer(p, q, dt) {
    const I = Input, mx = I.x, my = I.y, m = Math.min(1, Math.hypot(mx, my)), a = Game.camYaw, tx = Math.sin(a) * my - Math.cos(a) * mx, tz = Math.cos(a) * my + Math.sin(a) * mx, l = Math.hypot(tx, tz) || 1, fast = !!(I.k.ShiftLeft || I.k.ShiftRight), run = I.pad ? fast || m > .62 : fast !== !!p.always || Input.touch && m > .92, s = Math.hypot(q.vel.x, q.vel.z);
    if (q.swim || q.aiming || !q.grounded) { const sp = q.swim ? run ? 3.4 : 2.6 : I.aim ? 1.9 : run ? 3.6 : 2.2, k = q.swim ? 6 : q.grounded ? 9 : m > .1 ? 1.6 : .3; if (q.grounded || q.swim || m > .1) { const top = q.grounded || q.swim ? sp : Math.max(2.4, Math.min(s, 6.6)); q.vel.x = damp(q.vel.x, tx / l * top * m, k, dt); q.vel.z = damp(q.vel.z, tz / l * top * m, k, dt); } if (q.aiming) { q.yaw += angDiff(q.yaw, a) * Math.min(1, dt * 16); q.aimPitch = -Game.camPitch + .06; } else if (m > .1) q.yaw += angDiff(q.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * (q.swim ? 5 : 3)); q.yr = 0; return; }
    const inside = !!Venue.at(q.pos), go = m > .08, df = go ? angDiff(q.yaw, Math.atan2(tx, tz)) : 0, far = Math.abs(df); this.wind = clamp((this.wind || 0) + (run && go && s > 2 && (!I.pad || fast) ? dt / 1.2 : -dt * 1.5), 0, 1);
    let top = !go ? 0 : run ? lerp(inside ? 2.8 : 4.1, inside ? 3.2 : 6.5, this.wind) : inside ? 1.55 : 1.8; if (go && m < .97) top *= run ? lerp(.55, 1, m) : lerp(.38, 1, m); if (far > .9) top *= lerp(1, .2, clamp((far - .9) / 1.3, 0, 1)); if (q.J && q.J.st === 'push' && q.J.k === 'S') top = Math.min(top, 1);
    const n = s < top ? Math.min(top, s + dt * (s < 2 ? 8.5 : 5.5)) : Math.max(top, s - dt * (far > .9 ? 17 : 12.5)); q.yr = damp(q.yr || 0, clamp(df * 12, -1, 1) * Math.min(Math.abs(df) * 12, lerp(12, 5.6, clamp(s / 6.5, 0, 1))), 20, dt); q.yaw += q.yr * dt;
    q.vel.x = Math.sin(q.yaw) * n; q.vel.z = Math.cos(q.yaw) * n;
  },
  /* ---------- jumping ---------- */
  // Bend, push off, fly, land: from a standstill off both feet, on the move off whichever foot is down.
  jump(p) {
    const s = Math.hypot(p.vel.x, p.vel.z); if (p.J && p.J.st !== 'land' && p.J.st !== 'fall') return false; const left = ((p.phase % 1) + 1) % 1 < .5, k = s < 1 ? 'S' : left ? 'L' : 'R';
    p.J = { k, c: Clips['Jump' + k], st: 'push', t: 0, d: s < 1 ? .15 : .07, u: 0, w: 0, s, v: this.LEAP }; return true;
  },
  air(p, dt) {
    let J = p.J; if (p.swim || p.seat || p.sit || p.down) { p.J = null; return; }
    if (!J) { p.off = p.grounded ? 0 : (p.off || 0) + dt; if (p.off < .1 || p.vel.y > -1.2) return; J = p.J = { k: 'F', c: Clips.JumpF, st: 'fall', t: 0, u: .5, w: 0, v: 0, s: 0 }; } // stepped off an edge
    const c = J.c; J.t += dt;
    if (J.st === 'push') { const a = J.k === 'S' ? c.off - .11 : 0; J.w = Math.min(1, J.w + dt / (J.d * .55)); J.u = lerp(a, c.off, Math.min(1, J.t / J.d)); if (J.t >= J.d) { J.st = 'fly'; J.t = 0; p.vel.y = J.v; p.pos.y += .04; p.grounded = false; if (p.role === 'player') Sound.foot(p, 4); } return; }
    if (J.st === 'land') { const D = (1 - c.land) * c.dur, q = J.s > 1.6 ? 1.05 : 1.15; J.u = Math.min(1, c.land + (1 - c.land) * J.t * q / D); J.w = J.s > 1.6 ? 1 - smooth(.04, .24, J.t) : 1 - smooth(D * .3, D * .85, J.t); if (Math.hypot(p.vel.x, p.vel.z) > 1 && J.s <= 1.6) J.w *= 1 - smooth(.05, .25, J.t); if (J.w <= .001) p.J = null; return; }
    if (p.grounded && J.t > .05) { const v = -(p.fv || 0); J.st = 'land'; J.t = 0; J.s = Math.hypot(p.vel.x, p.vel.z); J.w = 1; p.dv = Math.min(2.6, v * .22 + (v > 9 ? .8 : 0)); if (J.k !== 'S' && J.s > 1) p.phase = Math.floor(p.phase) + (J.k === 'L' ? .53 : .03); if (v > 7) p.vel.multiplyScalar(.55); return; }
    J.w = Math.min(1, J.w + dt * 9); const g = groundAt(p.pos.x, p.pos.z, p.pos.y + .3), h = Math.max(0, p.pos.y - g), vy = p.vel.y, tt = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * this.G * h))) / this.G, v = J.v || 5, T = v / this.G; J.far = Math.max(0, tt - T);
    const e = vy > 0 ? .5 * (1 - vy / v) : clamp(1 - tt / T * .5, .5, 1); J.e = Math.max(J.e || 0, J.far > .25 ? Math.min(e, .5) : e); if (J.far > .25) J.e = Math.min(J.e, .55); J.u = lerp(c.off, c.land, J.e);
  },
  // Lay the jump over whatever the body was doing.
  over(p, H, y) {
    const J = p.J; if (!J || J.w < .01) return y; H.b5 = H.b5 || new Float32Array(H.buf.length); const c = J.c, f = clamp(J.u, 0, .9999) * (c.n - 1), i = Math.floor(f), t = f - i; H.sample(c, f / c.n, H.b5); this.lay(H.buf, H.b5, J.w, J.k === 'L' || J.k === 'R' ? .42 : 1); return lerp(y, lerp(c.y[i], c.y[Math.min(c.n - 1, i + 1)], t), J.w);
  },
  // Mix one pose over another with the arms held back, so a running leap keeps its natural arm swing.
  lay(a, b, w, arms) { const M = this.mask || (this.mask = Clips.names.map(n => /Clav|Arm|arm|Hand|Finger/.test(n))); for (let k = 0, i = 0; k < a.length; k += 4, i++) { const q = M[i] ? w * arms : w, s = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -q : q; for (let e = 0; e < 4; e++) a[k + e] = a[k + e] * (1 - q) + b[k + e] * s; } },
  // A long drop: arms out, wheeling for balance.
  flail(p, H) { const J = p.J; if (!J || !(J.far > .25) || J.st === 'land') return; const w = clamp((J.far - .25) * 2.2, 0, 1) * J.w, q = U.time.value * 9; for (const [k, e] of [['L', 1], ['R', -1]]) { H.point(k + '_UpperArm', k + '_Forearm', e * .9, .25 + .4 * Math.sin(q + e), .45 * Math.cos(q + e), w); H.point(k + '_Forearm', k + '_Hand', e * .7, .5 + .3 * Math.sin(q + e), .4, w); H.point(k + '_Thigh', k + '_Calf', e * .14, -1, .35 * Math.sin(q * .8 + e * 1.5), w * .7); } },
  /* ---------- feet on the ground ---------- */
  legs: [['L', 0], ['R', .5]],
  bone(b, o) { o.copy(b.position); for (let p = b.parent; p && p.isBone; p = p.parent) o.applyQuaternion(p.quaternion).add(p.position); return o; },
  T: null,
  feet(p, dt, wk, near) {
    const H = p.h, r = p.root, B = H.B, J = p.J, on = near && p.grounded && !p.swim && !p.seat && !p.sit && !p.down && !(p.dw > .02) && !(J && J.st !== 'land'); 
    p.dip = Math.max(0, (p.dip || 0) + (p.dv || 0) * dt); p.dv = (p.dv || 0) + (-(p.dip) * 170 - (p.dv || 0) * 21) * dt; if (p.dip < .001 && Math.abs(p.dv) < .01) p.dv = 0; // knees take the landing
    if (!on) { p.ft = null; p.pd = 0; if (p.dip > .002) B.Root && (B.Root.position.y -= Math.min(.1, p.dip)); return; }
    const T = this.T || (this.T = { a: [], q: new Q(), i: new Q(), f: new Q(), w: new Q(), h: new V3(), k: new V3(), t: new V3(), o: new V3(), e: new V3(), u: new V3(), n: new V3() }), F = p.ft || (p.ft = [0, 1].map(() => ({ on: false, x: 0, z: 0, dx: 0, dz: 0, dh: 0, st: 0, tl: 0, ov: 0 }))), sc = r.scale.x, y0 = p.pos.y; T.q.copy(r.quaternion); T.i.copy(T.q).invert(); const s = Math.hypot(p.vel.x, p.vel.z);
    let low = 9; const A = [], c0 = B.Root.position, rs = (p.hr || 0) * wk, cr = Math.cos(rs), sr = Math.sin(rs);
    this.legs.forEach(([k, o], n) => {
      const f = F[n], ank = this.bone(B[k + '_Foot'], new V3()), toe = this.bone(B[k + '_Toe0'], new V3()), W = v => { const x = v.x - c0.x, z = v.z - c0.z; v.x = c0.x + x * cr + z * sr; v.z = c0.z + z * cr - x * sr; return v.multiplyScalar(sc).applyQuaternion(T.q).add(r.position); }; W(ank); W(toe);
      const ph = ((p.phase - o) % 1 + 1) % 1, len = lerp(p.ga.on[n], p.gb.on[n], p.gt) - o * 1, down = wk < .35 || (p.back ? ph < len : ph < len * .96); 
      if (f.st > 0) f.st -= dt; const stance = down && f.st <= 0;
      if (stance) { if (!f.on) { f.on = true; if (wk > .3 && s > .5) Sound.foot(p, s); f.x = toe.x + f.dx; f.z = toe.z + f.dz; } let dx = f.x - toe.x, dz = f.z - toe.z; const l = Math.hypot(dx, dz), M = wk < .35 ? .2 : .13; f.ov = wk < .35 && s < .1 && l > .04 ? f.ov + dt : 0; if (l > M || f.ov > .22) { if (wk < .35 && F[1 - n].st <= 0) { f.st = .26; f.on = false; f.ov = 0; } else if (l > M) { dx *= M / l; dz *= M / l; f.x = toe.x + dx; f.z = toe.z + dz; } } f.dx = dx; f.dz = dz; } else { f.on = false; const e = Math.exp(-dt * (f.st > 0 ? 15 : 11)); f.dx *= e; f.dz *= e; }
      const g = groundAt(ank.x + f.dx, ank.z + f.dz, y0 + .42), gt = groundAt(toe.x + f.dx, toe.z + f.dz, y0 + .42), hi = clamp(g - y0, -.42, .42); f.dh = damp(f.dh, hi < -.41 ? 0 : hi, 16, dt); const tl = Math.abs(gt - g) < .13 ? Math.atan2(gt - g, .15) : 0; f.tl = damp(f.tl, stance ? tl : tl * .3, 12, dt);
      A.push(ank.set(ank.x + f.dx, ank.y + f.dh + (f.st > 0 ? .055 * Math.sin(Math.PI * clamp(f.st / .26, 0, 1)) : 0), ank.z + f.dz)); low = Math.min(low, f.dh);
    });
    p.pd = damp(p.pd || 0, clamp(low, -.38, .18), 10, dt); const drop = p.pd - p.dip; B.Root ? B.Root.position.y += drop / sc : 0;
    this.legs.forEach(([k], n) => {
      const f = F[n], th = B[k + '_Thigh'], ca = B[k + '_Calf'], ft = B[k + '_Foot']; if (Math.abs(f.dx) + Math.abs(f.dz) + Math.abs(f.dh) + Math.abs(drop) + Math.abs(f.tl) * .1 + Math.max(0, f.st) + Math.abs(rs) < .004) return;
      H.wq(ft, T.w); const h = this.bone(th, T.h), kn = this.bone(ca, T.k), tg = T.t.copy(A[n]).sub(r.position).applyQuaternion(T.i).divideScalar(sc), a = ca.position.length(), b = ft.position.length(), u = T.u.copy(tg).sub(h); let d = u.length(); u.divideScalar(d || 1); d = clamp(d, .3, (a + b) * .9985);
      const m = T.n.copy(kn).sub(h); m.addScaledVector(u, -m.dot(u)); if (m.lengthSq() < 1e-5) m.set(0, 0, 1).addScaledVector(u, -u.z); m.normalize(); const x = (a * a - b * b + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), K = T.o.copy(h).addScaledVector(u, x).addScaledVector(m, y), E = T.e.copy(h).addScaledVector(u, d).sub(K); K.sub(h);
      H.point(k + '_Thigh', k + '_Calf', K.x, K.y, K.z); H.point(k + '_Calf', k + '_Foot', E.x, E.y, E.z); if (Math.abs(f.tl) > .01) { T.f.setFromAxisAngle(_w.set(1, 0, 0), -clamp(f.tl, -.5, .5)); T.w.premultiply(T.f); } H.wq(ft.parent, _q3).invert(); ft.quaternion.copy(_q3.multiply(T.w));
    });
  }
};
