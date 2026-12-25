'use strict';
// Juno's own place: a flat above Lantern Square with a balcony, a wardrobe and a bed, and a garage round the corner that keeps four cars.
const Home = {
  PRICE: 7500, own: false, wear: 0, cars: [null, null, null, null], tv: true, doors: [], view: 0, siege: 0, ate: 0, ct: 0, busy: null,
  // Clothes: [name, top, trousers]. The first is what she came with.
  WEAR: [['What you came in', null, null], ['Oxblood and black', [.13, .012, .02], [.012, .012, .014]], ['Harbour navy', [.013, .028, .085], [.24, .19, .12]], ['Bottle green', [.01, .07, .038], [.016, .016, .018]], ['Sand and denim', [.36, .25, .13], [.03, .065, .15]], ['Bone white', [.62, .58, .5], [.1, .085, .07]], ['Burnt orange', [.45, .11, .018], [.02, .025, .035]], ['All black', [.012, .012, .014], [.012, .012, .014]], ['Slate and rust', [.07, .1, .13], [.2, .06, .025]]],
  get flat() { return Venue.home; }, get garage() { return Venue.garage; },
  /* ---------- the parts of the building that are always there ---------- */
  // Balcony, glass rail and the front door with its awning. X = middle of the tower, zf = its front, Y = floor of the flat.
  build(c, X, zf, Y) {
    const { B } = c, y = Square.y, conc = col('#9b968c', 'concrete'), dark = col('#17191c', 'steel'), steel = col('#c9ccd0', 'steel'), brass = col('#b98a3c', 'steel'), stone = col('#cbbfa8', 'concrete'), glass = new Batch(), one = col('#ffffff'), zb = zf + 2.68;
    B.box(14.9, .3, 2.72, conc, X, Y - .3, zf + 1.36); B.box(14.96, .24, .05, dark, X, Y - .27, zb + .04); platforms.push({ x0: X - 7.32, x1: X + 7.32, z0: zf - .12, z1: zb, y: Y + .066 });
    for (let k = 0; k <= 8; k++) B.box(.045, 1.1, .045, steel, X - 7.3 + k * 14.6 / 8, Y, zb); B.box(14.66, .05, .07, steel, X, Y + 1.09, zb); glass.quad([X - 7.3, Y + .1, zb], [X + 7.3, Y + .1, zb], [X + 7.3, Y + 1.06, zb], [X - 7.3, Y + 1.06, zb], one);
    for (const e of [-1, 1]) { const x = X + e * 7.3; B.box(.07, .05, 2.6, steel, x, Y + 1.09, zf + 1.38); glass.quad([x, Y + .1, zb], [x, Y + .1, zf + .1], [x, Y + 1.06, zf + .1], [x, Y + 1.06, zb], one); Solid.box(x, zf + 1.36, .12, 2.72, Y - .3, Y + 1.14); } Solid.box(X, zb + .02, 14.8, .14, Y - .3, Y + 1.14); Solid.box(X, zf + 1.36, 14.8, 2.72, Y - .3, Y);
    Square.G.push(glass.mesh(new THREE.MeshPhysicalMaterial({ color: 0xbfd6d8, transparent: true, opacity: .12, roughness: .04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), false, false));
    // Front door: stone surround, brass frame, lit glass, a round green awning with the name on it.
    const D = this.door = { x: X + 9.17, z: zf }; B.box(3.1, 3.5, .34, stone, D.x, y, zf + .17); B.box(2.3, 2.75, .06, brass, D.x, y, zf + .36); for (const e of [-1, 1]) { B.box(1.04, 2.56, .05, dark, D.x + e * .54, y + .08, zf + .375); B.box(.04, .9, .05, brass, D.x + e * .1, y + .8, zf + .44); } B.box(2.6, .03, 2.1, col('#2b1416'), D.x, y, zf + 1.4);
    const cloth = new Batch(), green = col('#ffffff'), L = 2.05, r = 1.12, y0 = y + 2.72, n = 14; for (let k = 0; k < n; k++) { const a = Math.PI * k / n, b = Math.PI * (k + 1) / n, p = q => [D.x + Math.cos(q) * r, y0 + Math.sin(q) * r * .62]; const [x0, h0] = p(a), [x1, h1] = p(b); cloth.quad([x0, h0, zf + .3], [x0, h0, zf + .3 + L], [x1, h1, zf + .3 + L], [x1, h1, zf + .3], green); cloth.quad([D.x, y0, zf + .3 + L], [x0, h0, zf + .3 + L], [x1, h1, zf + .3 + L], [D.x, y0 + .001, zf + .3 + L], green); } for (const e of [-1, 1]) { cloth.quad([D.x + e * r, y0 - .3, zf + .3 + (e > 0 ? L : 0)], [D.x + e * r, y0 - .3, zf + .3 + (e > 0 ? 0 : L)], [D.x + e * r, y0, zf + .3 + (e > 0 ? 0 : L)], [D.x + e * r, y0, zf + .3 + (e > 0 ? L : 0)], green); B.cyl(.03, .03, 2.45, 10, brass, D.x + e * r * .96, y, zf + .25 + L); }
    const t = canvasTex(512, 72, (g, w, h) => { g.fillStyle = '#12382c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0d9a0'; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3); g.font = '600 40px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '5px'; g.fillText('9 LANTERN COURT', w / 2, h / 2 + 2); }), sign = new Batch(); sign.quad([D.x - r, y0 - .3, zf + .31 + L], [D.x + r, y0 - .3, zf + .31 + L], [D.x + r, y0, zf + .31 + L], [D.x - r, y0, zf + .31 + L], one);
    const M = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .1, roughness: .8, side: THREE.DoubleSide }), lamp = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); (W.signs = W.signs || []).push(M); this.lampM = lamp; const li = new Batch(); li.box(1.9, .02, .12, one, D.x, y0 - .04, zf + .5); for (const e of [-1, 1]) li.box(.98, 2.2, .01, one, D.x + e * .54, y + .3, zf + .402);
    this.hallM = new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffe2ac'); q.addColorStop(.5, '#c98f4c'); q.addColorStop(1, '#4a2f1c'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,22,12,.55)'; g.fillRect(w * .22, h * .34, w * .56, h * .66); g.fillStyle = 'rgba(255,220,160,.5)'; g.fillRect(w * .3, h * .42, w * .4, h * .5); }) }); const ha = new Batch(); for (const e of [-1, 1]) { const x = D.x + e * .54; ha.quad([x - .47, y + .2, zf + .404], [x + .47, y + .2, zf + .404], [x + .47, y + 2.55, zf + .404], [x - .47, y + 2.55, zf + .404], one); }
    const strip = new Batch(); strip.box(1.9, .02, .12, one, D.x, y0 - .04, zf + .5); Square.G.push(cloth.mesh(new THREE.MeshStandardMaterial({ color: 0x163f32, roughness: .9, side: THREE.DoubleSide }), true, true), sign.mesh(M, false, false), ha.mesh(this.hallM, false, false), strip.mesh(lamp, false, false)); for (const e of [-1, 1]) Solid.box(D.x + e * 1.45, zf + .2, .3, .4, y, y + 3.4);
  },
  // Street front of the garage: piers, a beam and paint on the pavement. The two shutters are made in init.
  front(B, v, f, y, h, wall) {
    const X = f[0], z = f[1], c = col(wall.p[0], wall.p[1]), dark = col('#22262a', 'steel'), yel = col('#d3a02c'); v.front = []; v.ch = { p: new THREE.Vector3(X, y + 2, z - 3), min: 75 }; for (const [a, b] of [[-7.33, -7.03], [-.25, .25], [7.03, 7.33]]) { B.box(b - a, 2.72, .34, c, X + (a + b) / 2, y, z - .13); B.box(b - a + .02, .9, .02, yel, X + (a + b) / 2, y, z + .05); for (let k = 0; k < 3; k++) B.box(b - a + .03, .13, .02, dark, X + (a + b) / 2, y + .1 + k * .29, z + .056); }
    B.box(14.67, h - 2.72, .34, c, X, y + 2.72, z - .13); B.box(14.67, .1, .12, dark, X, y + 2.7, z + .06); for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { const x = X + e * 3.64 - 3 + k; B.quad([x - .3, y + .034, z + 1.9], [x - .12, y + .034, z + 1.9], [x + .3, y + .034, z + .9], [x + .12, y + .034, z + .9], yel); } for (const e of [-3.64, 3.64]) { B.box(.34, .16, .2, dark, X + e, y + 3.42, z + .12); } this.keepOut = { x0: X - 8.2, x1: X + 8.2, z0: z, z1: z + 5.2 };
  },
  // Street furniture that would stand in the way of the cars.
  clear(p) { const k = this.keepOut; return !k || p[1] < k.x0 || p[1] > k.x1 || p[2] < k.z0 || p[2] > k.z1; },
  init(scene) {
    const v = this.flat, G = this.garage, y = v.y; v.mark = { x: this.door.x, z: this.door.z + 1 }; G.mark = { x: G.x, z: G.z + 1.5 }; G.door.x = G.x + 3.64; this.lift = { x: v.x + 1.15, z: v.z - 11.35 };
    // Roller shutters: curved slats, one mesh each.
    const g = new THREE.BufferGeometry(), P = [], N = [], C = [], n = 17, s = .16, w = 6.72; for (let k = 0; k < n; k++) for (let q = 0; q < 5; q++) { const a = q / 5, b = (q + 1) / 5, f = t => [Math.sin(t * Math.PI) * .026, k * s + t * s], [z0, y0] = f(a), [z1, y1] = f(b), m = [-Math.cos((a + b) / 2 * Math.PI) * .5, 1], l = Math.hypot(...m), t = .72 + .28 * Math.sin((a + b) / 2 * Math.PI), j = .94 + ((k * 7) % 5) * .02; for (const [x, Y, z] of [[-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1]]) { P.push(x, Y, z); N.push(0, m[0] / l, m[1] / l); C.push(t * j, t * j, t * j); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const M = new THREE.MeshStandardMaterial({ color: 0x5d7a72, vertexColors: true, roughness: .5, metalness: .45, side: THREE.DoubleSide, envMapIntensity: .7 }), bar = new THREE.BoxGeometry(6.72, .09, .06), dk = new THREE.MeshStandardMaterial({ color: 0x1d2124, roughness: .5, metalness: .6 });
    this.doors = [-1, 1].map((e, i) => { const o = new THREE.Group(), m = new THREE.Mesh(g, M), b = new THREE.Mesh(bar, dk); b.position.set(0, .045, .02); m.castShadow = m.receiveShadow = true; o.add(m, b); const x = G.x + e * 3.64; o.position.set(x, G.y, G.z - .19); scene.add(o); return { x, o, k: 0, solid: G.leaf[i], y0: G.leaf[i].y0, y1: G.leaf[i].y1 }; });
    // Soft shade under the cars, where the strip lights do not reach.
    const st = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 22; k++) { const a = k * .55; g.fillStyle = 'rgba(0,0,0,.075)'; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 1 - a, h / 2 - 1 - a * 1.6, 0, 0, TAU); g.fill(); } }), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.shade = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(sg, sm); m.visible = false; m.renderOrder = 1; scene.add(m); return m; });
    // The television shows the same live channel as the big screen in the square.
    const T = this.set = new THREE.Mesh(new THREE.PlaneGeometry(1.74, .96), new THREE.MeshBasicMaterial({ map: Square.liveT })); T.rotation.y = Math.PI / 2; T.position.set(-7.3333 + .109, 1.48, -2.99); v.group.add(T);
  },
  /* ---------- what you can do ---------- */
  inside(p) { const v = this.flat; return Math.abs(p.y - v.y) < 3 && Math.abs(p.x - v.x) < 7.6 && p.z < v.z + 2.8 && p.z > v.z - 12.1; },
  near(p, cand) {
    const v = this.flat, G = this.garage, x = p.x - v.x, z = p.z - v.z, lv = Heat.level, price = '$' + this.PRICE.toLocaleString('en-US'), buy = { text: `Buy the flat and garage  ${price}`, use: () => this.buy() };
    if (Math.abs(p.y - Square.y) < 1.2) {
      if (dist2(p.x, p.z, this.door.x, this.door.z) < 3) cand(this.door.x, this.door.z + .9, .8, lv ? { text: 'Not with the Watch behind you', use: () => { UI.hint('Lose the Watch first. They would follow you home.'); Sound.ui(220); } } : this.own ? { text: 'Ride up to your flat', use: () => this.ride(true) } : { ...buy, alt: { text: 'Look round it first', use: () => this.ride(true) } });
      if (!this.own && Math.abs(p.x - G.x) < 7 && p.z > G.z - .1 && p.z < G.z + 2.2) cand(p.x, p.z, .4, { text: `Garage for sale with the flat on Lantern Square  ${price}`, use: () => UI.hint(`The front door is the green awning on Lantern Square, H on the map.`) });
      return;
    }
    if (Math.abs(p.y - v.y) > 1.2 || Math.abs(x) > 7.6 || z > 3 || z < -12.1) return;
    cand(this.lift.x, this.lift.z + .5, .7, { text: 'Ride down to the square', use: () => this.ride(false) });
    if (!this.own) { for (const [a, b, r] of [[5.1, -8.45, 1.2], [5.1, -10.9, 1.1], [-6.4, -3, .4]]) cand(v.x + a, v.z + b, r, buy); return; }
    cand(v.x + 4.9, v.z - 8.45, .9, lv ? { text: 'No time to sleep', use: () => UI.hint('The Watch is out there.') } : { text: 'Sleep until morning', use: () => this.sleep(7.5, 'Morning', 'You slept like a stone.'), alt: { text: 'Sleep until evening', use: () => this.sleep(20.5, 'Evening', 'The square is lit up outside.') } });
    cand(v.x + 5, v.z - 10.75, .9, { text: this.view > 0 ? `Next  (${this.WEAR[this.wear][0]})` : 'Change clothes', use: () => this.dress(this.view > 0 ? 1 : 0), alt: this.view > 0 ? { text: 'Back one', use: () => this.dress(-1) } : null });
    if (Game.time > this.ate) cand(v.x - 2.25, v.z - 11, .5, { text: 'Get something from the fridge', use: () => { this.ate = Game.time + 60; const P = Game.player; P.hp = Math.min(100, P.hp + 35); P.ped.act('Look'); Sound.thud(p.x, p.z); UI.hint(pick(['Cold noodles. Better than they look.', 'Half a harbour bun and some cheese.', 'Leftover fish pie.', 'Orange juice, straight from the carton.'])); } });
    cand(v.x - 6.5, v.z - 3, .3, { text: this.tv ? 'Switch the television off' : 'Switch the television on', use: () => { this.tv = !this.tv; Sound.ui(this.tv ? 900 : 400); } });
  },
  buy() {
    const P = Game.player; if (this.own) return; if (P.cash < this.PRICE) { UI.hint(`You need $${(this.PRICE - P.cash).toLocaleString('en-US')} more.`); return Sound.ui(220); } Game.pay(-this.PRICE, 'The flat'); this.own = true; Sound.jingle(true); UI.banner('Yours', 'Flat 9, Lantern Court, and the garage on the street behind it'); setTimeout(() => UI.toast('The garage opens for you now', 'P on the map. Leave a car inside and it is kept for you, up to four.'), 5200); Game.save();
  },
  ride(up) {
    const P = Game.player, v = this.flat; if (this.busy || P.dead || P.veh) return; Street.stand(); this.view = 0; this.busy = P.ped.pos.clone(); Sound.ui(880); this.hum();
    UI.curtain(up ? 'Flat 9' : 'Lantern Square', up ? this.own ? 'Home' : 'For sale. Look round as long as you like' : 'Mind the step', () => { const q = P.ped; if (up) q.pos.set(this.lift.x, v.y + .05, this.lift.z + .7); else q.pos.set(this.door.x, Square.y + .02, this.door.z + 1.5); q.vel.set(0, 0, 0); q.yaw = Game.camYaw = 0; Game.camPitch = up ? .06 : .1; Game.focus.copy(q.pos); Probe.now = true; this.busy = null; Sound.ui(660); if (up) { this.siege = 0; if (this.own) this.keep(); } }, 1700);
  },
  hum() { const A = Sound, c = A.ctx; if (!c) return; const T = c.currentTime; A.tone(70, 96, 1.5, .16, 'triangle', T + .2); A.hiss(260, 1.5, .1, 'lowpass', T + .2); A.tone(1180, 1180, .5, .07, 'sine', T + 1.75); },
  sleep(h, a, b) {
    const P = Game.player; if (this.busy) return; this.busy = P.ped.pos.clone(); Sound.ui(300); UI.curtain(a, b, () => { W.hour = h; P.hp = 100; this.busy = null; for (const m of Minds.list) if (!m.ped) { m.plan.until = 0; m.path.length = 0; } Game.warm = false; Game.wt = 200; Probe.now = true; P.ped.pos.set(this.flat.x + 4.75, this.flat.y + .05, this.flat.z - 8.1); P.ped.yaw = Game.camYaw = -Math.PI / 2; Game.camPitch = .05; this.keep(); }, 3000);
  },
  keep() { Game.save(); UI.hint('Saved.'); },
  /* ---------- wardrobe ---------- */
  dress(d) {
    const q = Game.player.ped, n = this.WEAR.length, v = this.flat; this.view = 9; q.pos.x = v.x + 4.6; q.pos.z = v.z - 10.75; q.vel.set(0, 0, 0); q.yaw = 0; if (d) { this.put((this.wear + d + n) % n); Sound.hiss(2600, .16, .12, 'bandpass'); q.act(pick(['Look', 'Look2', 'Relaxed'])); Game.save(); } UI.hint(this.WEAR[this.wear][0]);
  },
  put(k) { this.wear = k; const h = Game.player.ped.h; h.dye = k ? k - 1 : -1; const L = h.look(); h.mesh.material = h.close ? L.near : L.far; },
  camera(cam, dt) {
    const q = Game.player.ped, I = Input.k; if (I.KeyW || I.KeyA || I.KeyS || I.KeyD || Game.player.dead || Heat.level && Heat.seen || (this.view -= dt) <= 0 || !this.inside(q.pos) || Math.hypot(Input.x || 0, Input.y || 0) > .2) { this.view = 0; return false; }
    const v = this.flat, to = new V3(v.x + 4.15, v.y + 1.42, v.z - 8.05); if (!this.cp) this.cp = cam.position.clone(); this.cp.lerp(to, 1 - Math.exp(-dt * 5)); cam.position.copy(this.cp); cam.lookAt(q.pos.x + .1, q.pos.y + .98, q.pos.z); if (Math.abs(cam.fov - 46) > .1) { cam.fov = damp(cam.fov, innerWidth < innerHeight ? 66 : 46, 4, dt); cam.updateProjectionMatrix(); } return true;
  },
  /* ---------- garage ---------- */
  bay(i) { const G = this.garage; return { x: G.x + (i - 1.5) * 14.6667 / 4, z: G.z - 4.35 }; },
  parked(v) { const G = this.garage; return Math.abs(v.pos.x - G.x) < 7.2 && v.pos.z < G.z - 1.5 && v.pos.z > G.z - 9 && Math.abs(v.pos.y - G.y) < 1.5; },
  fits: v => (v.kind === 'car' || v.kind === 'bike') && v.spec.len < 6.1 && v.spec.h < 2.6,
  record: v => ({ t: v.type, c: v.color, h: Math.round(v.hp), f: v.fuel === undefined ? undefined : +v.fuel.toFixed(3) }),
  update(dt) {
    const P = Game.player, F = Game.focus, G = this.garage, q = P.ped; if (this.busy) { q.pos.copy(this.busy); q.vel.set(0, 0, 0); }
    if (this.view <= 0) this.cp = null; const near = dist2(F.x, F.z, G.x, G.z) < 40, mine = P.veh || q; let any = false;
    for (const d of this.doors) {
      const x = mine.pos.x - d.x, z = mine.pos.z - G.z, want = this.own && near && !(Heat.level && Heat.seen && z < -1) && Math.abs(x) < 6 && z < (P.veh ? 13 : 5) && z > -9.8 || near && vehicles.some(v => Math.abs(v.pos.x - d.x) < 4.2 && Math.abs(v.pos.z - G.z) < v.spec.len / 2 + .3 && Math.abs(v.pos.y - G.y) < 2), k = clamp(d.k + (want ? dt * .85 : -dt * .55), 0, 1);
      if (k !== d.k) { d.rt = (d.rt || 0) - dt; if (d.rt < 0) { d.rt = .09; const s = Sound.at(d.x, G.z); if (s > .02) { Sound.hiss(900, .07, .1 * s, 'bandpass'); Sound.tone(88, 84, .1, .09 * s, 'triangle'); } } if (k === 0 || k === 1) Sound.thud(d.x, G.z); d.k = k; d.o.position.y = G.y + k * 2.66; const up = k > .62; d.solid.y0 = up ? -90 : d.y0; d.solid.y1 = up ? -90 : d.y1; } if (d.k > .01) any = true;
    }
    this.open = any; this.shade.forEach((m, i) => { const v = this.cars[i] && this.cars[i].v, on = any && v && !v.gone && this.parked(v); m.visible = !!on; if (on) { m.position.set(v.pos.x, G.y + .034, v.pos.z); m.rotation.y = v.yaw; m.scale.set(v.spec.w * 1.22, 1, v.spec.len * 1.08); } }); if ((this.ct -= dt) < 0) { this.ct = .5; if (this.own) this.sort(any, F, G); } this.raid(dt, F); const n = W.night; this.set.visible = this.tv; this.set.material.color.setScalar(lerp(1.15, .8, n)); this.lampM.color.setRGB(1, .82, .56).multiplyScalar(lerp(1, 2.4, n)); this.hallM.color.setScalar(lerp(.5, 1.5, n));
  },
  // Which car stands in which bay. A car you leave elsewhere in town is brought back once you are far from it.
  sort(any, F, G) {
    const P = Game.player, far = dist2(F.x, F.z, G.x, G.z) > 130;
    this.cars.forEach((c, i) => {
      if (!c) return; const v = c.v; if (v) { if (v.dead) { this.cars[i] = null; if (!v.gone) v.keep = false; UI.toast('One car fewer', `Your ${v.spec.name} is a write-off. Bay ${i + 1} is free.`); Game.save(); return; } if (v.gone) c.v = null; else { Object.assign(c, this.record(v)); if (v !== P.veh && !this.parked(v) && !v.mission && dist2(v.pos.x, v.pos.z, F.x, F.z) > 170) { v.remove(); c.v = null; } else if (far && this.parked(v)) { v.remove(); c.v = null; } } }
      else if (!far && !any) { const b = this.bay(i), n = new Vehicle(c.t, b.x, b.z, 0, c.c); n.pos.y = G.y; n.hp = c.h; if (c.f !== undefined) n.fuel = c.f; n.keep = n.owned = true; n.sync(0); c.v = n; }
    });
    for (const v of vehicles) {
      if (v === P.veh || v.driver || v.dead || !v.owned || v.mission || v.speed > .6 || !this.parked(v) || this.cars.some(c => c && c.v === v)) continue; if (!this.fits(v)) { if (!v.told) { v.told = true; UI.hint('That one is too big for the garage.'); } continue; }
      const at = [0, 1, 2, 3].sort((a, b) => Math.abs(this.bay(a).x - v.pos.x) - Math.abs(this.bay(b).x - v.pos.x)), i = at.find(i => !this.cars[i]); if (i === undefined) { if (!v.told) { v.told = true; UI.toast('The garage is full', 'All four bays have a car. Drive one out and lose it to make room.'); } continue; } this.cars[i] = { ...this.record(v), v }; v.keep = true; UI.toast(`${v.spec.name} is yours`, `Kept in the garage, ${this.cars.filter(c => c).length} of 4.`); Sound.ui(740); Game.save();
    }
  },
  /* ---------- the Watch at the door ---------- */
  raid(dt, F) {
    if (!Heat.level || Watch.scene || !this.inside(F)) { this.siege = 0; return; } this.siege += dt; if (this.siege < 15) return; this.siege = -14; const v = this.flat, up = peds.filter(p => p.role === 'watch' && !p.down && Math.abs(p.pos.y - v.y) < 2).length; if (up > 3) return; Watch.radio('Suspect is in a flat above Lantern Square. Officers going up.', true); this.hum();
    for (const e of [-1, 1]) { const p = new Ped(this.lift.x + e * .5, this.lift.z + .4, 'watch'); p.pos.y = v.y + .05; p.setGun(Heat.level > 3 ? 'long_gun' : 'gun'); p.yaw = 0; }
  },
  /* ---------- saved game ---------- */
  save() { return { own: this.own, wear: this.wear, tv: this.tv, cars: this.cars.map(c => c && { t: c.t, c: c.c, h: c.h, f: c.f }) }; },
  load(s) {
    if (!s || typeof s !== 'object') return; this.own = !!s.own; this.tv = s.tv !== false; const k = clamp(s.wear | 0, 0, this.WEAR.length - 1); if (k) this.put(k);
    if (Array.isArray(s.cars)) this.cars = [0, 1, 2, 3].map(i => { const c = s.cars[i]; if (!c || !SPEC[c.t] || !/^(car|bike)$/.test(SPEC[c.t].kind) || !/^#[0-9a-f]{6}$/i.test(c.c)) return null; return { t: c.t, c: c.c, h: clamp(+c.h || 60, 20, SPEC[c.t].hp), f: typeof c.f === 'number' ? clamp(c.f, 0, 1) : undefined }; });
  }
};
