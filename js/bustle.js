'use strict';
// What keeps Lantern Square awake: a crowd with places to be, street performers, vendors, a foot patrol, steam from the road and trains underneath.
Object.assign(TRADE, {
  vendor: { t: 'hot dog seller at Lantern Square', who: 'the hot dog seller', at: 'none', look: ['chef', 'm3'], h: [], n: 0, gripe: ['Mustard or onions. Those are the choices. Do not ask me about kale.', 'I have stood on this corner for eleven years. The corner has moved more than I have.'] },
  paper: { t: 'news seller at Lantern Square', who: 'the news seller', at: 'none', look: ['m2'], h: [], n: 0, gripe: ['Everybody reads the front page for free. Nobody buys the crossword.', 'I sell more snow globes than newspapers. It does not snow here.'] },
  dancer: { t: 'street dancer at Lantern Square', at: 'none', h: [], n: 0, gripe: ['The ground here is the best floor on the island. Do not tell the theatre.', 'Tips are down. Knees are down. Spirits are up.'] },
  drummer: { t: 'street drummer at Lantern Square', at: 'none', h: [], n: 0, gripe: ['Five buckets and a pan. That is an orchestra if you squint.', 'The Watch asked me to keep it down. I asked them to keep it in time.'] },
  tourist: { t: 'visitor from the mainland, here to see Lantern Square', at: 'none', h: [], n: 0, gripe: ['We came for the ferry museum. Then we saw the lights.', 'I have taken two hundred pictures and I am in none of them.'] }
});
const Bustle = {
  spots: [], beats: [], t: 0, mt: 0, step: 0, next: 0, holes: null, dog: null,
  init() {
    const S = Square, y = S.y, add = (kind, x, z, yaw, o = {}) => { const s = { kind, x, z, y, yaw, prio: 9, ...o }; if (!o.sit && !o.force && !this.clear(x, z)) return null; this.spots.push(s); return s; }, R = RNG(404);
    for (const c of S.carts) { const q = Math.sin(c.yaw), w = Math.cos(c.yaw); add('vendor', c.x - q * .95, c.z - w * .95, c.yaw, { prio: 0, force: true, act: 'Relaxed', cart: c, look: S.carts.indexOf(c) % 2 ? 'm3' : 'chef' }); } { const n = S.news; add('paper', n.x + .15, n.z, n.yaw, { prio: 0, force: true, act: 'Look', news: true, look: 'm2' }); }
    const D = S.stage.dance, M = S.stage.drum; for (const [a, b, l] of [[0, 0, 'm8'], [-2.1, -1.3, 'f3'], [2.1, -1.2, 'm1']]) add('dancer', D.x + a, D.z + b, 0, { prio: 1, force: true, acts: ['Dance1', 'Dance2', 'Dance3', 'Dance4'], look: l, dance: true }); add('drummer', M.x, M.z - 1.8, 0, { prio: 1, sit: true, act: 'Sit1', drum: true, look: 'm5' });
    for (const [c, n, r0] of [[D, 13, 4.7], [{ x: M.x, z: M.z - 1.8 }, 9, 3.6]]) for (let k = 0; k < n; k++) { const a = lerp(-1.25, 1.25, (k + .5) / n), r = r0 + (k % 2) * 1.05 + R.r(-.2, .3); add('tourist', c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + Math.PI, { prio: 2 + k % 3, acts: R.pick([['Clap', 'Look2', 'Cheer1'], ['Relaxed', 'Clap2', 'Cross'], ['Look2', 'Cheer2', 'Clap'], ['Snap'], ['Snap', 'Relaxed']]), at: c }); }
    for (const [a, b, q] of [[-3.4, 9.2, .3], [2.8, 11.4, -.5], [7, 20.5, 1.4], [-6.6, 20, -1.2], [-.6, 16.8, 2.9]]) { const x = S.x + a, z = S.z + b, d = 1.5; add('tourist', x + Math.sin(q) * d, z + Math.cos(q) * d, q + Math.PI, { prio: 3, acts: ['Snap'], flash: true }); add('tourist', x - Math.sin(q) * d, z - Math.cos(q) * d, q, { prio: 3, acts: R.pick([['Wave', 'Relaxed'], ['Cheer1', 'Relaxed'], ['Cross', 'Laugh']]) }); }
    for (const [a, b, q] of [[5, 7.4, 3.3], [-7.8, 11.8, 3.05], [9.4, 9.6, 2.6], [1.2, 21, 3.14], [14.6, 14.2, 2.5], [-13.6, 9.6, 3.8]]) add('tourist', S.x + a, S.z + b, q, { prio: 4, acts: R.pick([['Snap', 'Look2'], ['Look', 'Look2', 'Snap'], ['Text', 'Look2']]), flash: true });
    for (const c of S.carts.slice(0, 2)) { const q = Math.sin(c.yaw), w = Math.cos(c.yaw); add('tourist', c.x + q * 1.7, c.z + w * 1.7 + .3, c.yaw + Math.PI, { prio: 5, acts: ['Relaxed', 'Talk1'] }); add('tourist', c.x + q * 2.8, c.z + w * 2.8 + .5, c.yaw + Math.PI, { prio: 6, acts: ['Text', 'Relaxed'] }); }
    for (const [a, b] of [[-17.4, 17], [16.8, 8.6], [-4.4, 5.6], [18.4, -20], [-18.2, -19]]) { const q = R.r(0, TAU), x = S.x + a, z = S.z + b; for (const e of [-1, 1]) add('tourist', x + Math.sin(q) * .62 * e, z + Math.cos(q) * .62 * e, q + (e > 0 ? Math.PI : 0), { prio: 6, acts: e > 0 ? ['Talk1', 'Laugh', 'Listen'] : ['Listen', 'Talk2', 'Nod'] }); }
    const L = S.seats.slice().sort(() => R() - .5); L.slice(0, 26).forEach((s, k) => this.spots.push(Object.assign(s, { kind: 'tourist', prio: 2 + (k >> 2), acts: k % 3 === 0 ? ['Sit4'] : k % 3 === 1 ? ['Sit2'] : ['Sit3', 'Sit1'] })));
    for (let k = 0; k < 12; k++) this.spots.push({ kind: 'tourist', roam: true, prio: 3 + (k >> 1), x: S.x + R.r(-14, 14), z: S.z + R.r(6, 20), y, yaw: 0 });
    this.spots.sort((a, b) => a.prio - b.prio); this.beats = [{ L: [[-17, 6], [-17, 19.5], [-2, 14], [-2, 8]], i: 0 }, { L: [[16.6, 20], [16.8, 6], [18, -14], [17.4, 5]], i: 0 }];
    const B = new Batch(), bun = col('#c98a45'), dog = col('#8c2f17'), mus = col('#e8b317'); for (const e of [-1, 1]) B.geo(new THREE.CylinderGeometry(.021, .021, .13, 12).rotateX(Math.PI / 2), bun, e * .013, -.004, 0); B.geo(new THREE.CylinderGeometry(.014, .014, .165, 12).rotateX(Math.PI / 2), dog, 0, .014, 0); B.box(.005, .004, .12, mus, 0, .026, 0); HAND.dog = B.mesh(null, false, false).geometry; HAND.dogM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
    this.holes = Props.items.filter((p, i) => p.k === 'manhole' && (Square.has(p.x, p.z, 30) ? 1 : i % 5 === 0) && inCity(p.x, p.z));
  },
  clear(x, z) { for (const b of Solid.near(x, z)) if (b.round ? dist2(b.x, b.z, x, z) < b.r + .4 : x > b.x0 - .4 && x < b.x1 + .4 && z > b.z0 - .4 && z < b.z1 + .4 && b.y1 > 3.2) return false; for (const p of Props.items) if (p.k !== 'manhole' && Math.abs(p.x - x) < .95 && Math.abs(p.z - z) < .95) return false; for (const s of this.spots) if (Math.abs(s.x - x) < .6 && Math.abs(s.z - z) < .6) return false; return true; },
  want() { const h = W.hour; return Math.round(Look.of('people', 'crowd') * 1.3 * (has(h, 2, 6) ? .4 : has(h, 6, 9) ? .7 : 1) * (Weather.rain > .4 ? .6 : 1)); },
  // Is this place out of the player's sight right now?
  hid(x, z, d) { if (!Game.warm || d > 85) return true; const c = Game.camera, v = _w3.set(x, 0, z).sub(c.position), f = c.getWorldDirection(_v3); return v.x * f.x + v.z * f.z < -3 || !Game.canSee(c.position, new V3(x, Square.y + 1.4, z)); },
  put(s) {
    let id = s.look; if (!id) { const near = new Set(); for (const p of peds) if (Math.abs(p.pos.x - s.x) < 9 && Math.abs(p.pos.z - s.z) < 9) near.add(p.h.id); const L = CIVS.filter(k => !near.has(k)); id = pick(L.length ? L : CIVS); } const p = new Ped(s.x, s.z, 'civ', { id, dye: s.look && s.kind !== 'dancer' || !DYES[id] ? -1 : Math.floor(rand(-1, DYES[id].length)), size: rand(.965, 1.04) }), m = Minds.adopt(p); m.trade = s.kind; m.T = TRADE[s.kind]; m.spot = s; s.who = m; p.linger = true; p.pos.y = s.y; p.yaw = s.yaw || 0; this.place(m, true); return p;
  },
  place(m, now) { const s = m.spot, p = m.ped; if (s.roam) { m.set('roam', null, { dur: 1e6 }); m.path = []; m.arr = true; return; } if (!now && dist2(p.pos.x, p.pos.z, s.x, s.z) > 1.5) { m.set('linger', s, { dur: 1e6 }); if (Square.has(p.pos.x, p.pos.z, -20)) m.path = [s]; return; } m.set('linger', s, { dur: 1e6 }); m.path = []; if (now) { p.pos.x = s.x; p.pos.z = s.z; } },
  // Called when somebody reaches their place, and every so often after that.
  pose(m) { const s = m.spot, p = m.ped; if (!p || !s) return; const a = s.acts ? s.acts[Math.floor(rand(s.acts.length))] : s.act; p.snap = a === 'Snap'; if (s.sit) { p.sit = s; p.act(a, true); p.drum = !!s.drum; } else if (p.snap) { p.act('Relaxed', true); p.prop('phone'); } else p.act(a, true); m.next = Game.time + (s.dance ? rand(12, 20) : rand(6, 15)); },
  update(dt) {
    const F = Game.focus, S = Square, d = dist2(F.x, F.z, S.x, S.z); this.steam(dt); this.music(dt, d); if (Tube.busy) Tube.hold(); if ((this.t -= dt) > 0) return; this.t = Game.warm ? .12 : .03; if (d > 150) return;
    let n = 0, free = null; const want = this.want(); for (const s of this.spots) { const m = s.who, p = m && m.ped; if (m && (!p || p.gone || p.down || m.spot !== s)) { s.who = null; s.rest = Game.time + (Game.warm ? rand(35, 80) : 0); if (m && m.spot === s) m.spot = null; continue; } if (p) { n++; p.linger = true; if (m.plan.k === 'linger' && m.arr && Game.time > (m.next || 0) && p.state === 'walk') { this.pose(m); if (p.snap && s.flash && W.night > .5 && Math.random() < .8) this.flash = { p, t: Game.time + rand(.6, 2) }; } } else if (!free && !(s.rest > Game.time) && this.hid(s.x, s.z, dist2(s.x, s.z, F.x, F.z))) free = s; }
    if (free && n < want && d < 128 && !Game.player.dead) for (let k = Game.warm ? 1 : 3; k > 0 && free; k--) { this.put(free); free = k > 1 ? this.spots.find(s => !s.who && !(s.rest > Game.time) && this.hid(s.x, s.z, dist2(s.x, s.z, F.x, F.z))) : null; }
    if (this.flash && Game.time > this.flash.t) { const p = this.flash.p; this.flash = null; if (!p.gone && p.snap && p.state === 'walk') FX.add(p.pos.x + Math.sin(p.yaw) * .42, p.pos.y + 1.58, p.pos.z + Math.cos(p.yaw) * .42, 0, 0, 0, .1, .7, 1.3, [5, 5.4, 6], .95, true); }
    if (d < 125 && !Watch.scene) for (const b of this.beats) if ((!b.p || b.p.gone || b.p.down) && !Heat.level && !(b.rest > Game.time)) { const q = b.L[0], x = S.x + q[0], z = S.z + q[1]; if (b.p && b.p.down) { b.rest = Game.time + 120; b.p = null; continue; } if (!this.hid(x, z, dist2(x, z, F.x, F.z))) continue; const p = b.p = new Ped(x, z, 'watch'); p.beat = b; p.pos.y = S.y; b.i = 1; }
  },
  // Two officers stroll through the square. They look about, and they do notice things.
  walk(p, dt, dp) { const b = p.beat, q = b.L[b.i], x = Square.x + q[0], z = Square.z + q[1]; p.aiming = false; p.low = 0; p.torch = 0; if (p.wait > 0) { p.wait -= dt; p.stop(dt); if (!p.ges) p.act('Look', true); return; } p.act(null); if (p.moveTo(x, z, 1.15, dt) < .7) { b.i = (b.i + 1) % b.L.length; p.wait = rand(5, 14); } else { p.sk = Math.hypot(p.vel.x, p.vel.z) < .3 ? (p.sk || 0) + dt : 0; if (p.sk > 2) { p.sk = 0; b.i = (b.i + 1) % b.L.length; } } },
  /* ---------- steam ---------- */
  steam(dt) {
    if ((this.st = (this.st || 0) - dt) > 0) return; this.st = .11; const c = Game.camera.position, g = lerp(.62, .2, W.night), C = [g, g, g * 1.02]; for (const q of Square.chims || []) { const d = dist2(q[0], q[1], c.x, c.z); if (d > 150) continue; FX.add(q[0] + rand(-.1, .1), Square.y + 2.55, q[1] + rand(-.1, .1), rand(.1, .5), rand(1.5, 2.4), rand(-.3, .2), rand(2.2, 3.6), .5, 3.4, C, .24); }
    if (!this.holes) return; if ((this.ht = (this.ht || 0) - 1) < 0) { this.ht = 20; this.nearH = this.holes.filter(p => dist2(p.x, p.z, c.x, c.z) < 60).sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z)).slice(0, 4); } for (const p of this.nearH) if (Math.random() < .42) FX.add(p.x + rand(-.25, .25), 3.1, p.z + rand(-.25, .25), rand(.05, .4), rand(.5, 1.1), rand(-.25, .15), rand(1.6, 2.8), .35, 2.1, C, .17);
  },
  /* ---------- street music ---------- */
  music(dt, d) {
    const A = Sound, c = A.ctx; if (!c || !A.sfx) return; const on = Game.state === 'play' && d < 95, D = Square.stage.dance, M = Square.stage.drum, ok = f => this.spots.some(s => s[f] && s.who && s.who.ped && s.who.arr && s.who.ped.state === 'walk');
    if (!this.mur) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = this.mur = c.createGain(); s.buffer = A.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 430; b.Q.value = .55; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(A.sfx); s.start(); }
    if ((this.mt -= dt) < 0) { this.mt = .5; let n = 0; if (d < 110) for (const p of peds) if (p.role === 'civ' && p.state === 'walk' && dist2(p.pos.x, p.pos.z, Game.focus.x, Game.focus.z) < 26) n++; this.mur.gain.setTargetAtTime(on ? Math.min(.055, n * .0021) * (.8 + Math.random() * .4) : 0, c.currentTime, .6); this.pd = on && ok('dance'); this.pb = on && ok('drum'); }
    if (!on || !this.pd && !this.pb) { this.next = 0; return; } const T = c.currentTime; if (this.next < T) this.next = T + .06; const near = (q, r) => clamp(1 - dist2(q.x, q.z, Game.focus.x, Game.focus.z) / r, 0, 1) ** 1.7 * (Game.player.veh ? .5 : 1), vd = this.pd ? near(D, 62) * .5 : 0, vb = this.pb ? near(M, 56) * .6 : 0;
    while (this.next < T + .2) {
      const t = this.next, n = this.step++, k = n % 16, bar = Math.floor(n / 16) % 4, f = m => 440 * 2 ** ((m - 69) / 12), r = [45, 45, 41, 43][bar]; this.next += .1389;
      if (vb > .01) { if ('x..x..x.x..x..x.'[k] === 'x') A.tone(150, 82, .14, .5 * vb, 'triangle', t); if ('..x...x...x..xx.'[k] === 'x') { A.hiss(1500, .06, .4 * vb, 'bandpass', t); A.tone(300, 210, .06, .2 * vb, 'triangle', t); } if (bar === 3 && k > 11) A.tone(250 - k * 9, 120, .1, .45 * vb, 'triangle', t); if (k % 4 === 2) A.tone(2100, 1900, .05, .05 * vb, 'square', t); }
      if (vd > .01) { if (k % 4 === 0) A.tone(120, 40, .18, .7 * vd, 'sine', t); if (k === 4 || k === 12) A.hiss(1900, .13, .4 * vd, 'bandpass', t); if (k % 2) A.hiss(8200, .03, .12 * vd, 'highpass', t); if ('x..x..x...x.x...'[k] === 'x') A.tone(f(r - 12), f(r - 12), .15, .34 * vd, 'sawtooth', t); if (k === 6 || k === 14 || k === 3) for (const h of [12, 15, 19]) A.tone(f(r + h), f(r + h), .1, .055 * vd, 'square', t); if ((n * 7 + bar) % 11 < 3) A.tone(f(r + 24 + [0, 3, 5, 7, 10][n * 3 % 5]), f(r + 24 + [0, 3, 5, 7, 10][n * 3 % 5]), .12, .05 * vd, 'triangle', t); }
    }
  },
  /* ---------- buying things ---------- */
  near(p, cand) {
    if (Math.abs(p.x - Square.x) < 75 && Math.abs(p.z - Square.z) < 75) for (const s of this.spots) { if (!s.cart && !s.news) continue; const o = s.cart || Square.news, q = Math.sin(o.yaw), w = Math.cos(o.yaw), r = s.cart ? .75 : 1.05, x = o.x + q * r, z = o.z + w * r; if (Math.abs(p.x - x) > 3 || Math.abs(p.z - z) > 3 || (p.x - o.x) * q + (p.z - o.z) * w < .3) continue; const m = s.who, up = m && m.ped && m.ped.state === 'walk' && m.plan.k === 'linger'; if (!up) continue; cand(x, z, .7, s.cart ? { text: 'Buy a hot dog  $4', use: () => this.eat(m) } : { text: 'Buy the Brasshook Bell  $1', use: () => this.paper(m) }); }
    Tube.near(p, cand);
  },
  eat(m) { const P = Game.player; if (P.cash < 4) return UI.hint('A hot dog is $4.'); Game.pay(-4); Sound.ui(520); Sound.hiss(4200, .5, .08, 'highpass'); const p = P.ped; p.yaw = Math.atan2(m.ped.pos.x - p.pos.x, m.ped.pos.z - p.pos.z); p.act('Drink'); p.prop('dog'); this.bite = { t: 5.5 }; m.ped.act('Nod'); m.next = Game.time + 3; m.bark(pick(['Onions on the side. Enjoy.', 'Best four dollars on the island.', 'Careful, it is hot.', 'Mustard is free. Napkins are not.'])); UI.hint(P.hp < 100 ? 'Hot dog. Better already.' : 'Hot dog. Worth it.'); },
  paper(m) { const P = Game.player; if (P.cash < 1) return UI.hint('Not even a dollar.'); Game.pay(-1); Street.read({ x: Square.news.x, z: Square.news.z, ry: Square.news.yaw }); if (Math.random() < .5) m.bark(pick(['Keep the change. Oh. There is none.', 'Page four is good today.', 'It is all true. Mostly.'])); },
  after(dt) { const b = this.bite, P = Game.player; if (b) { b.t -= dt; if (P.dead) this.bite = null; else { P.hp = Math.min(100, P.hp + dt * 8); if (b.t < 0) { this.bite = null; if (P.ped.pk === 'dog') P.ped.prop(null); } } } }
};
const _w3 = new THREE.Vector3(), _v3 = new THREE.Vector3();
/* ---------- the Tube ---------- */
const Tube = {
  to: 1, busy: null,
  // Doors: two stairs in the square, a glass lift at the other stations.
  near(p, cand) {
    for (const s of Square.stations) { if (Math.abs(p.x - s.x) > 6 || Math.abs(p.z - s.z) > 6 || Math.abs(p.y - s.y) > 1.4) continue; const N = this.names(), o = N.filter(n => n !== s.name); if (this.to >= o.length) this.to = 0; const n = o[this.to]; cand(s.x, s.z, s.r, Heat.level ? { text: 'The gates are shut while the Watch is out', use: () => { UI.hint('Lose the Watch first.'); Sound.ui(220); } } : { text: `Tube to ${n}  $3`, use: () => this.ride(s, n), alt: { text: 'Next stop', use: () => { this.to = (this.to + 1) % o.length; Sound.ui(700); } } }); }
  },
  names() { return this.n = this.n || [...new Set(Square.stations.map(s => s.name))]; },
  ride(from, name) {
    const P = Game.player, L = Square.stations.filter(s => s.name === name), s = L[Math.floor(Math.random() * L.length)]; if (this.busy || P.dead) return; if (P.cash < 3) return UI.hint('The fare is $3.'); Game.pay(-3); this.busy = { p: P.ped.pos.clone() }; Sound.ui(880); this.train();
    UI.curtain(name, 'The Tube, four minutes under the island', () => { const p = P.ped; p.pos.set(s.ox, s.oy + .05, s.oz); p.vel.set(0, 0, 0); p.yaw = Game.camYaw = s.yaw; Game.camPitch = .1; Game.focus.copy(p.pos); W.hour = (W.hour + .12) % 24; Game.warm = false; Game.wt = 280; Probe.now = true; this.busy = null; Town.via = null; Sound.ui(660); });
  },
  hold() { const p = Game.player.ped; p.pos.copy(this.busy.p); p.vel.set(0, 0, 0); },
  train() { const A = Sound, c = A.ctx; if (!c) return; const T = c.currentTime; A.hiss(340, 3.6, .5, 'lowpass', T + .35); A.hiss(1500, 1.1, .12, 'bandpass', T + .3); for (let k = 0; k < 9; k++) for (const q of [0, .11]) { A.tone(95, 60, .07, .32, 'triangle', T + .8 + k * .31 + q); A.hiss(2400, .03, .1, 'bandpass', T + .8 + k * .31 + q); } A.tone(620, 380, .8, .05, 'sine', T + 2.9); }
};
Mind.prototype.roam_ = function (p, dt, pd) {
  if (this.wt > 0) { this.wt -= dt; p.stop(dt); return; } let g = this.go; if (!g) { g = this.go = { x: Square.x + rand(-18, 18), z: Square.z + rand(4.5, 23), t: 0 }; if (Math.random() < .2) g.z = Square.z + rand(-26, 2), g.x = Square.x + pick([-1, 1]) * rand(12.5, 17); if (!Bustle.clear(g.x, g.z)) { this.go = null; p.stop(dt); return; } p.act(null); p.snap = false; } const d = p.moveTo(g.x, g.z, p.speed * .85, dt), s = Math.hypot(p.vel.x, p.vel.z); g.t += s < .35 ? dt : -Math.min(g.t, dt); if (d < .8 || g.t > 1.6) { this.go = null; if (d < .8 && Math.random() < .6) { this.wt = rand(3, 9); p.act(pick(['Look', 'Look2', 'Relaxed', 'Text']), true); } }
};
