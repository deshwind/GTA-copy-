'use strict';
// Composes whole buildings out of the Blender parts: walls bay by bay, shopfronts, cornices, roofs, signs.
const hx4 = (h, a = 0) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
const Build = {
  R: RNG(771), signs: [], B: null,
  pal: {
    A: [['#c58e78', 'brick'], ['#b4654c', 'brick'], ['#d8b394', 'brick'], ['#95604e', 'brick'], ['#cfc6b4', 'brick'], ['#a9796a', 'brick'], ['#dccfb8', 'plaster'], ['#9fb0ad', 'plaster']],
    B: [['#cfc5b2', 'concrete'], ['#b9b3a6', 'concrete'], ['#d8cdb9', 'plaster'], ['#a99f90', 'concrete'], ['#c7b49a', 'concrete']],
    C: [['#e2ddd2', 'plaster'], ['#c9c5bc', 'concrete'], ['#d0a884', 'plaster'], ['#8f9a9c', 'plaster'], ['#b5694f', 'brick'], ['#e8e3d8', 'plaster']],
    G: [['#8f9698', 'concrete']], E: [['#bdb7aa', 'concrete'], ['#d8d2c5', 'concrete'], ['#96938c', 'concrete'], ['#c9b79f', 'concrete']],
    L: [['#a8614a', 'brick'], ['#8e5a49', 'brick'], ['#c08a74', 'brick'], ['#b9a48e', 'brick']]
  },
  trim: ['#2f4a48', '#5a2c24', '#26343f', '#cfc6b2', '#3a3a38', '#6a5536', '#33463a', '#7d7466'],
  dim: { A: [2.8, 3.3], B: [3.3, 3.7], C: [4, 3.1], G: [3, 3.6], E: [3.6, 3.4], L: [4.4, 4.2] },
  crown: { // [outward, up] profiles from the wall top, over the parapet and back down to the roof
    A: [[0, -.35], [.05, -.3], [.07, -.1], [.12, 0], [.34, .14], [.42, .24], [.42, .36], [.06, .42], [.06, .92], [.1, .94], [.1, 1.02], [-.3, 1.02], [-.26, .94], [-.26, -.1]],
    B: [[0, -.3], [.1, -.26], [.12, -.08], [.2, 0], [.24, .1], [.46, .2], [.5, .34], [.5, .44], [.1, .5], [.08, 1.0], [.14, 1.04], [.14, 1.14], [-.34, 1.14], [-.3, 1.04], [-.3, -.1]],
    C: [[0, 0], [.04, .02], [.04, .8], [.08, .82], [.08, .9], [-.3, .9], [-.26, .82], [-.26, -.1]], G: [[0, 0], [.06, 0], [.06, 1.3], [.16, 1.3], [.16, 1.42], [-.3, 1.42], [-.26, 1.3], [-.26, -.1]],
    E: [[.0, -.02], [.2, .0], [.2, 1.0], [.14, 1.06], [-.3, 1.06], [-.26, 1.0], [-.26, -.1]], L: [[0, -.4], [.06, -.36], [.06, -.2], [.12, -.16], [.12, 0], [.18, .04], [.18, .3], [.1, .34], [.1, .8], [.16, .82], [.16, .92], [-.36, .92], [-.32, .82], [-.32, -.1]]
  },
  ring(x, z, w, d, y, prof, color) {
    const a = w / 2, b = d / 2, P = (o, k) => [[x - a - o, z + b + o], [x + a + o, z + b + o], [x + a + o, z - b - o], [x - a - o, z - b - o]][k & 3];
    for (let i = 0; i < prof.length - 1; i++) { const [o0, y0] = prof[i], [o1, y1] = prof[i + 1]; for (let k = 0; k < 4; k++) { const p = P(o0, k), q = P(o0, k + 1), r = P(o1, k + 1), s = P(o1, k); this.B.quad([p[0], y + y0, p[1]], [q[0], y + y0, q[1]], [r[0], y + y1, r[1]], [s[0], y + y1, s[1]], color); } }
  },
  faces: (x, z, w, d) => [[x, z + d / 2, 0, w], [x + w / 2, z, Math.PI / 2, d], [x, z - d / 2, Math.PI, w], [x - w / 2, z, -Math.PI / 2, d]],
  run(chunk, f, y, bw, sy, names, A, B) { const [cx, cz, yaw, len] = f, n = names.length, W = len / n, c = Math.cos(yaw), s = Math.sin(yaw); names.forEach((q, i) => { if (!q) return; const u = (i + .5) * W - len / 2, a = typeof A === 'function' ? A(i) : A, b = typeof B === 'function' ? B(i) : B; Kit.add(chunk, q, cx + c * u, y, cz - s * u, yaw, W / bw, sy, 1, a, b); }); },
  // Upper storeys.
  body(style, x, z, w, d, y, h, o = {}) {
    const R = this.R, [bw, fh] = this.dim[style], p = o.pal || R.pick(this.pal[style]), lay = LAY[p[1]] / 16 * 255, tr = o.trim || R.pick(this.trim), n = Math.max(1, Math.round(h / fh)), H = h / n, F = this.faces(x, z, w, d), B = this.B, ground = o.first ? 0 : 1;
    const plan = F.map((f, k) => { const m = Math.max(1, Math.round(f[3] / bw)), fire = style === 'A' && n > 1 && (k === 0 || k === 2) && R() < .6 ? 1 + Math.floor(R() * (m - 2)) : -1, bath = style === 'A' ? Math.floor(R() * m) : -1, pat = style === 'C' ? Array.from({ length: m }, (_, i) => i === 0 || i === m - 1 ? R.pick(['C_win', 'C_bal']) : R.pick(['C_bal', 'C_bal', 'C_win', 'C_slot'])) : null, fin = style === 'E' && (o.fin === undefined ? (o.fin = R() < .5) : o.fin), core = style === 'E' && k % 2 ? Math.floor(m / 2) : -1; if (pat) for (let i = 0; i < m >> 1; i++) pat[m - 1 - i] = pat[i]; return { m, fire, bath, pat, fin, core }; });
    let ch = null; for (let i = 0; i < n; i++) {
      if (i % 4 === 0) ch = Kit.chunk(); const Y = y + i * H, top = i === n - 1;
      F.forEach((f, k) => { const q = plan[k], names = Array.from({ length: q.m }, (_, b) => { const r = R(); if (style === 'A') return b === q.fire ? (top ? 'A_win' : 'A_fire') : b === q.bath && k % 2 ? 'A_bath' : k % 2 && q.m > 5 && b % 3 === 1 ? 'A_blank' : r < .11 ? 'A_ac' : r < .16 && !(b === q.fire - 1) ? 'A_box' : 'A_win'; if (style === 'B') return top && n > 1 ? 'B_arch' : k % 2 && b === q.m >> 1 && q.m > 4 ? 'B_blank' : 'B_win'; if (style === 'C') return q.pat[b] === 'C_bal' && r < .5 ? 'C_bal2' : q.pat[b]; if (style === 'G') return r < .035 ? 'G_vent' : 'G_a'; if (style === 'E') return b === q.core ? 'E_blank' : q.fin ? 'E_fin' : 'E_win'; return (o.lofts && o.lofts(k, b, q.m, i)) || (r < .1 ? 'L_blank' : 'L_win'); }); this.run(ch, f, Y, bw, H / fh, names, () => [...hx4(p[0]).slice(0, 3), Math.floor(R() * 256)], hx4(tr, lay)); });
    }
    B.box(w - .7, h - .08, d - .7, this.dark, x, y - .02, z); B.box(w - .3, .12, d - .3, this.tar, x, y + h - .12, z); const cc = col(style === 'A' ? tr : style === 'G' ? '#7d8385' : p[0], style === 'A' ? undefined : p[1]); if (!o.flat) { this.ring(x, z, w, d, y + h, this.crown[style], cc); if (style === 'A' || style === 'B') for (const f of F) { const k = Math.floor(f[3] / (style === 'A' ? 1.1 : .75)); this.run(ch, f, y + h - .43, f[3] / k, 1, Array(k).fill('X_bracket'), hx4(p[0]), hx4(style === 'A' ? tr : p[0], lay)); } }
    if (style === 'A' || style === 'L') for (const [a, b] of [[1, -1], [-1, -1]]) for (let i = 0; i < n; i++) Kit.add(ch, 'X_pipe', x + a * (w / 2 - .25), y + i * H, z + b * d / 2, Math.PI, 1, H / 3.4, 1, hx4(p[0]), hx4(tr));
    Solid.box(x, z, w, d, y - 1, y + h + (o.flat ? 0 : .6)); return { p, tr, lay, n, H };
  },
  shops: ['Gull & Anchor', 'Noodle Tide', 'Kettle Records', 'Madam Plum', 'The Dry Dock', 'Ferro Bakery', 'Loose Change', 'Odd Socks', 'Night Post', 'Pocket Cinema', 'Lucky Bream', 'Halyard Books', 'Copper Kettle Repairs', 'Salt & Thread', 'Bright Eye Opticians', 'The Paper Lantern', 'Oluwa Tailoring', 'Two Pigeons Deli', 'Marrow & Sons', 'Third Wave Laundry', 'Ropewalk Hardware', 'Fig Tree Grocer', 'Minnow Toys', 'Velvet Barber', 'Slow Boat Tea', 'Corner Pharmacy', 'Hull & Hammer Gym', 'Lamplight Antiques', 'Pickle House', 'Sunday Camera', 'Old Fort Cycles', 'Pearl Diner'], si: 0,
  // Street level: shops on the pavement sides, service doors on the alley sides.
  street(x, z, w, d, y, h, wall, isFront, ven) {
    const R = this.R, ch = Kit.chunk(), lay = wall.lay; this.faces(x, z, w, d).forEach((f, k) => {
      const c = Math.cos(f[2]), s = Math.sin(f[2]), n = Math.max(2, Math.round(f[3] / 3.6)), names = [], A = [], B = []; const base = hx4(wall.p[0]);
      if (!isFront(k)) for (let i = 0; i < n; i++) { names.push(R.pick(['S_serv', 'S_shut', 'S_serv', 'A_blank'])); A.push([base[0], base[1], base[2], Math.floor(R() * 256)]); B.push(hx4(wall.tr, lay)); }
      else if (ven && k === 0) { if (ven.kind === 'garage') Home.front(this.B, ven, f, y, h, wall); else this.venue(ven, f, y, n, 3.6, h / 3.6, ['V_awn', 'V_awn', 'V_open', 'V_awn'], ven.kind === 'cafe' ? 1 : 2, base, hx4(ven.trim, lay)); this.signs.push([ven.name, f[0], y + 3.23, f[1] + .175, 0, 6.2, .47, ven.trim]); for (const i of [0, n - 1]) { names[i] = 'S_shop'; } for (let i = 0; i < n; i++) { names[i] = names[i] || null; A.push([base[0], base[1], base[2], 40]); B.push(hx4(ven.trim, lay)); } }
      else { let i = 0; while (i < n) { const g = n - i < 5 ? n - i : 2 + Math.floor(R() * 2), rnd = Math.floor(R() * 256), tr = R.pick(this.trim), shut = R() < .1, dr = g > 2 ? 1 : Math.floor(R() * g), aw = R() < .55; for (let q = 0; q < g; q++) { names.push(shut ? 'S_shut' : q === dr ? 'S_door' : aw ? 'S_awn' : 'S_shop'); A.push([base[0], base[1], base[2], rnd]); B.push(hx4(tr, lay)); } if (!shut) { const u = (i + g / 2) * f[3] / n - f[3] / 2, L = Math.min(g * f[3] / n - .8, 6.4); this.signs.push([this.shops[this.si++ % this.shops.length], f[0] + c * u + s * .175, y + 3.23 * h / 3.6, f[1] - s * u + c * .175, f[2], L, L * .075, tr]); } i += g; } }
      this.run(ch, f, y, 3.6, h / 3.6, names.map(q => q === 'A_blank' ? 'S_serv' : q), i => A[i], i => B[i]);
    }); if (ven) Venue.solids(ven, x, z, w, d, y, h); else { this.B.box(w - 2.3, h, d - 2.3, this.dark, x, y, z); Solid.box(x, z, w, d, y - 1, y + h); } mapRects.push([x, z, w, d]);
  },
  // Four bays of a walk-in place: frames always, painted-room glass from far away, real glass close up.
  venue(v, f, y, n, bw, sy, bays, door, A, B) {
    const W = f[3] / n, i0 = (n - 4) / 2, ch = Kit.chunk(420), far = v.ch = Kit.chunk(420), c = bays.slice(); if (bw < 3.9) { const t = c.indexOf('V_open'); c[t] = 'V_awn'; c[door] = 'V_open'; } v.front = []; far.min = 62;
    c.forEach((q, i) => { const x = f[0] + (i0 + i + .5) * W - f[3] / 2, g = q === 'V_awn' ? 'V_gshop' : q.replace('V_', 'V_g'); Kit.add(ch, q, x, y, f[1], 0, W / bw, sy, 1, [A[0], A[1], A[2], 40], B); Kit.add(far, g, x, y, f[1], 0, W / bw, sy, 1, [A[0], A[1], A[2], 40], B); v.front.push([g, x, W / bw, sy]); });
  },
  lobby(x, z, w, d, y, h, isFront, ven) { const R = this.R, ch = Kit.chunk(); this.faces(x, z, w, d).forEach((f, k) => { const n = Math.max(3, Math.round(f[3] / 4)), m = n >> 1; if (ven && k === 0) this.venue(ven, f, y, n, 4, h / 4.2, ['V_twin', 'V_twin', 'V_tdoor', 'V_twin'], 2, [150, 150, 145], hx4('#8a8880', LAY.concrete / 16 * 255)); this.run(ch, f, y, 4, h / 4.2, Array.from({ length: n }, (_, i) => ven && k === 0 && Math.abs(i - n / 2 + .5) < 2 ? null : isFront(k) ? (i === m ? 'T_door' : 'T_win') : i % 3 === 1 ? 'T_louv' : 'T_win'), () => [150, 150, 145, Math.floor(R() * 256)], hx4('#8a8880', LAY.concrete / 16 * 255)); }); if (ven) Venue.solids(ven, x, z, w, d, y, h); else { this.B.box(w - .7, h, d - .7, this.dark, x, y, z); Solid.box(x, z, w, d, y - 1, y + h); } mapRects.push([x, z, w, d]); },
  roof(x, z, w, d, y, style, wall, tall) {
    const R = this.R, ch = Kit.chunk(420), A = [...hx4(wall.p[0]).slice(0, 3), 90], B = hx4(wall.tr, wall.lay), cells = []; for (const a of [-.29, 0, .29]) for (const b of [-.29, 0, .29]) cells.push([a, b]); for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[cells[i], cells[j]] = [cells[j], cells[i]]; }
    const L = ['R_stair', style === 'A' || style === 'B' ? (R() < .6 ? 'R_tank' : 'R_sky') : 'R_hvac', style === 'A' ? 'R_acs' : 'R_hvac', 'R_vents', R.pick(['R_acs', 'R_dish', 'R_solar', 'R_sky']), R.pick(['R_vents', 'R_acs', 'R_dish'])].slice(0, w < 14 ? 4 : 6); if (tall) L.push('R_mast'); L.forEach((n, i) => { const [a, b] = cells[i]; Kit.add(ch, n, x + a * w, y, z + b * d, Math.floor(R() * 4) * Math.PI / 2, 1, 1, 1, [...A.slice(0, 3), Math.floor(R() * 256)], B); });
  },
  house(X, Z, w, d, y, b) {
    const R = this.R, k = 1 + Math.floor(R() * 4), n = 'H_' + k, yaw = b > 0 ? 0 : Math.PI, sx = w / 10, sz = d / 9.4, p = R.pick([['#e0cfb0', 'plaster'], ['#d3ab8b', 'plaster'], ['#e3ddcf', 'planks'], ['#a9bcb9', 'planks'], ['#c99a82', 'brick'], ['#c3c6ae', 'planks'], ['#d9bb80', 'plaster'], ['#8fa3ab', 'planks'], ['#b4654c', 'brick'], ['#dfe0da', 'planks']]), roof = R.pick(['#8a5442', '#6e5a50', '#4e5558', '#7d4a3a', '#5c4c44']), A = [...hx4(p[0]).slice(0, 3), Math.floor(R() * 256)], B = hx4(roof, LAY[p[1]] / 16 * 255), ch = Kit.chunk(340); ch.lod = 62; for (const q of [n, n + 'l']) Kit.add(ch, q, X, y, Z, yaw, sx, 1, sz, A, B);
    const D = [[10, 8, -.75, 5.6], [9.4, 8.6, -.45, 8.6], [10.2, 8.4, -.5, 5.4], [10, 8.6, -.4, 6.4]][k - 1], cz = Z + b * D[2] * sz; Solid.box(X, cz, D[0] * sx, D[1] * sz, y - 1, y + D[3]); mapRects.push([X, cz, D[0] * sx, D[1] * sz]); this.B.box(D[0] * sx - .5, 3.2, D[1] * sz - .5, this.dark, X, y, cz); if (k === 3) Solid.box(X + b * 3.2 * sx, Z + b * 4.2 * sz, 3.8 * sx, 1 * sz, y - 1, y + 4);
    const P = [[-4.4, 2.2, 3.25, 5.0], [-1.3, 1.3, 3.85, 5.15], [-5, -2.8, 3.7, 4.9], [-4.9, 4.9, 3.9, 5.3]][k - 1], xs = [X + b * P[0] * sx, X + b * P[1] * sx].sort((a, c) => a - c), zs = [Z + b * P[2] * sz, Z + b * P[3] * sz].sort((a, c) => a - c); platforms.push({ x0: xs[0], x1: xs[1], z0: zs[0], z1: zs[1], y: y + .3 });
    this.homes = this.homes || []; const dx = [-.6, 0, -3.9, -1.4][k - 1]; this.homes.push({ x: X + b * dx * sx, z: Z + b * (P[3] * sz - .55), sx: X + b * dx * sx, sz: Z + b * 11.6, yaw });
  },
  // All shop names share one texture and one draw.
  hang(scene) {
    const n = this.signs.length, H = 40, c = document.createElement('canvas'), names = [...new Set(this.signs.map(s => s[0] + '|' + s[7]))]; c.width = 1024; const rows = Math.ceil(names.length / 2); c.height = 2048; const g = c.getContext('2d'), rh = Math.min(44, 2048 / rows), fonts = ['700 $px Georgia,serif', '800 $px "Big Shoulders Display",Impact,sans-serif', 'italic 700 $px Georgia,serif', '600 $px "Trebuchet MS",sans-serif']; const at = {}; g.textAlign = 'center'; g.textBaseline = 'middle';
    names.forEach((q, i) => { const [t, bg] = q.split('|'), x = (i % 2) * 512, y = Math.floor(i / 2) * rh, dk = hx4(bg).slice(0, 3).reduce((a, b) => a + b) < 330; g.fillStyle = bg; g.fillRect(x, y, 512, rh); g.fillStyle = dk ? ['#f1e3c0', '#f3efe6', '#e8c26a'][i % 3] : ['#26343a', '#5a2c24', '#22332c'][i % 3]; let s = rh * .74; const f = fonts[i % 4]; do { g.font = f.replace('$', Math.round(s)); s -= 1; } while (g.measureText(t).width > 470); g.fillText(t, x + 256, y + rh / 2 + 1); at[q] = [x / 1024 + .003, 1 - (y + rh - 1) / 2048, (x + 512) / 1024 - .003, 1 - (y + 1) / 2048]; });
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const b = new Batch(), one = new THREE.Color(1, 1, 1); for (const [q, x, y, z, yaw, w, h, bg] of this.signs) { const u = at[q + '|' + bg], X = Math.cos(yaw) * w / 2, Z = -Math.sin(yaw) * w / 2; b.quad([x - X, y - h / 2, z - Z], [x + X, y - h / 2, z + Z], [x + X, y + h / 2, z + Z], [x - X, y + h / 2, z - Z], one, [u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]]); }
    const m = b.mesh(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .1, roughness: .55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), false, true); scene.add(m); W.signs.push(m.material);
  }
};
