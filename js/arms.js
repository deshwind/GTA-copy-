'use strict';
// Breakwater Arms: what is for sale, what can be fitted to a gun, body armour, reloading, the counter screen and the shooting lane.
const FIT = { // Where a silencer, a sight and a longer magazine sit: x, y, z, tilt, width, depth.
  gun: { quiet: [0, .049, .168], dot: [0, .0655, -.006], mag: [0, -.1185, -.03, .2, .95, 1.02] },
  smg: { quiet: [0, .049, .393], dot: [0, .084, .02], mag: [0, -.179, .155, -.335, .9, .84] },
  carbine: { quiet: [0, .0565, .5], dot: [0, .0895, .01], mag: [0, -.182, .1185, -.42, .98, 1.2] },
  revolver: { dot: [0, .077, .02] }, shotgun: { dot: [0, .0785, .03] }, rifle: { quiet: [0, .064, .682] }
};
const PAINT = [['Factory', null], ['Sand', [178, 154, 112]], ['Olive', [100, 106, 74]], ['Harbour blue', [62, 98, 126]], ['Brass', [196, 152, 72]]];
const PART = { quiet: ['Silencer', 'Fewer people hear it'], dot: ['Red dot sight', 'Tighter aim'], mag: ['Long magazine', 'More before reloading'] };
const COST = { quiet: { 1: 300, 2: 450, 7: 700, 8: 900 }, dot: { 1: 150, 2: 250, 3: 250, 6: 200, 7: 300 }, mag: { 1: 150, 2: 250, 7: 400 }, paint: 120 };
const RACK = [
  { tab: 'hand', k: 1, price: 200, pack: 40, line: 'Light, plain, never argues.' }, { tab: 'hand', k: 6, price: 650, pack: 24, line: 'Six heavy rounds. One is usually enough.' },
  { tab: 'long', k: 2, price: 900, pack: 90, line: 'Empties itself before you have finished deciding.' }, { tab: 'long', k: 7, price: 1800, pack: 90, line: 'Steady at any distance on this island.' }, { tab: 'long', k: 3, price: 1400, pack: 18, line: 'For close arguments.' }, { tab: 'long', k: 8, price: 2600, pack: 15, line: 'Aim to look through the scope. It reaches the next hill.' },
  { tab: 'hand2', k: 5, price: 25, pack: 0, line: 'Filleting knife. Quiet work, up close.' }, { tab: 'hand2', k: 9, price: 90, pack: 0, line: 'Opens crates and ends conversations.' },
  { tab: 'heavy', k: 4, price: 350, pack: 3, line: 'Three. Throw one and walk away. Opens vaults, too.' },
  { tab: 'vest', armor: 50, name: 'Light vest', price: 250, line: 'Soft panels. Takes the first few hits for you.' }, { tab: 'vest', armor: 100, name: 'Plate carrier', price: 600, line: 'Full plates, front and back.' }
];
const TABS = [['hand', 'Handguns'], ['long', 'Long guns'], ['hand2', 'Blades'], ['heavy', 'Charges'], ['vest', 'Armour']];

Object.assign(GunKit, {
  // The gun as its owner has set it up.
  build(k, m) {
    const g = new THREE.Mesh(m && m.paint ? this.tint(k, m.paint) : this[k].geometry, this.mat), F = m && FIT[k]; if (F) for (const a in F) if (m[a]) { const [x, y, z, r = 0, sx = 1, sz = 1] = F[a], c = new THREE.Mesh(this[a === 'mag' ? 'xmag' : a].geometry, this.mat); c.position.set(x, y, z); c.rotation.x = r; c.scale.set(sx, 1, sz); g.add(c); } return g;
  },
  tint(k, i) {
    const key = k + i, T = this.tints = this.tints || {}; if (T[key]) return T[key]; const g = this[k].geometry.clone(), c = g.attributes.kc, a = c.array = c.array.slice(), t = g.attributes.mt, b = t.array = t.array.slice(), P = PAINT[i][1], brass = i === 4;
    for (let v = 0; v < a.length; v += 4) { const hi = Math.max(a[v], a[v + 1], a[v + 2]), lo = Math.min(a[v], a[v + 1], a[v + 2]); if (hi - lo > 15 || hi > 150 || hi < 24) continue; const l = .7 + (hi - 24) / 255 * 1.5; for (let e = 0; e < 3; e++) a[v + e] = Math.min(255, P[e] * l); b[v + 2] = brass ? 80 : 135; b[v + 3] = brass ? 235 : 50; } return T[key] = g;
  }
});

// The lane at the side of the shop: paper on rails, a round of thirty seconds, and nobody minds the noise.
const Range = {
  T: [], best: 0, round: null,
  init() {
    const v = this.v = Venue.arms, t = canvasTex(256, 320, g => { g.fillStyle = '#ece3cc'; g.fillRect(0, 0, 256, 320); g.strokeStyle = 'rgba(60,45,30,.35)'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 310); for (let k = 5; k >= 0; k--) { g.beginPath(); g.arc(128, 160, 14 + k * 20, 0, TAU); g.fillStyle = k < 1 ? '#b8371f' : k < 3 ? '#20242a' : k % 2 ? '#e2d6b8' : '#f1ead8'; g.fill(); g.strokeStyle = k < 3 ? '#d8cfb8' : '#4a4034'; g.lineWidth = 1.6; g.stroke(); } g.fillStyle = '#4a4034'; g.font = '700 15px Barlow,sans-serif'; g.textAlign = 'center'; g.fillText('BREAKWATER ARMS', 128, 304); });
    this.mat = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .95 }); this.mat.onBeforeCompile = s => Venue.light(s); this.mat.customProgramCacheKey = () => 'paper'; const geo = new THREE.PlaneGeometry(.5, .625), wire = new THREE.CylinderGeometry(.004, .004, 1, 5), dark = new THREE.MeshBasicMaterial({ color: 0x1a1d20 }); this.hole = new THREE.CircleGeometry(.0085, 8); this.dark = dark;
    [[-6.4, -7.4], [-4.6, -9.2], [-6.4, -11.2], [-4.6, -13.4]].forEach(([x, z], i) => { const o = new THREE.Group(), p = new THREE.Mesh(geo, this.mat), w = new THREE.Mesh(wire, dark); p.position.y = 1.62; p.castShadow = true; p.receiveShadow = true; w.position.y = 2.48; w.scale.y = 1.1; o.add(p, w); o.position.set(x, 0, z); v.group.add(o); this.T.push({ o, p, x: v.x + x, y: v.y + 1.62, z: v.z + z, z0: z, a: 1, on: true, holes: [] }); });
  },
  lane(p) { const v = this.v, x = p.x - v.x, z = p.z - v.z; return x < -3.66 && x > -7.4 && z > -4.6 && z < -.3 && Math.abs(p.y - v.y) < 1.5; },
  hit(o, d, max) {
    if (d.z > -.2) return null; let b = null; for (const t of this.T) { if (t.a < .75) continue; const k = (t.z - o.z) / d.z, x = o.x + d.x * k - t.x, y = o.y + d.y * k - t.y; if (k < 0 || k > max || Math.abs(x) > .25 || Math.abs(y) > .31 || b && b.k < k) continue; b = { k, t, x, y }; } if (!b) return null;
    const t = b.t, r = Math.hypot(b.x, b.y), n = r < .03 ? 10 : r < .066 ? 9 : r < .105 ? 8 : r < .145 ? 7 : r < .185 ? 6 : r < .22 ? 5 : 2, h = new THREE.Mesh(this.hole, this.dark); h.position.set(b.x, b.y, .004); t.p.add(h); t.holes.push(h); if (t.holes.length > 24) t.p.remove(t.holes.shift()); t.sway = .12;
    const R = this.round; if (R) { R.score += n; R.shots++; t.on = false; t.back = Game.time + rand(.5, 1); } UI.hint(n > 9 ? 'Dead centre. 10' : String(n)); if (n > 8) Sound.ui(1300); return b;
  },
  begin() { const p = Game.player; if (!WEAPONS[p.weapon].gun) { const k = [1, 6, 7, 2, 3, 8].find(i => p.owned[i] && p.ammo[i] > 0); if (!k) return UI.hint('Bring a gun with a few rounds in it.'); Game.select(k); } this.round = { t: 30, score: 0, shots: 0 }; this.clean(); this.T.forEach((t, i) => { t.on = i % 2 === 0; t.back = t.on ? 0 : Game.time + 1.5 + i; }); UI.toast('Thirty seconds', 'House ammunition. Closer to the middle scores more.'); Sound.ui(990); },
  clean() { for (const t of this.T) { for (const h of t.holes) t.p.remove(h); t.holes.length = 0; } },
  update(dt) {
    const v = this.v; if (!v || !v.group.visible) { this.round = null; return; } for (const t of this.T) { if (!t.on && t.back && Game.time > t.back) { t.on = true; t.back = 0; if (this.round) { t.z0 = -rand(7, 13.6); for (const h of t.holes) t.p.remove(h); t.holes.length = 0; } } t.a = damp(t.a, t.on ? 1 : 0, 11, dt); t.sway = damp(t.sway || 0, 0, 2, dt); const z = damp(t.o.position.z, t.z0, 5, dt); t.o.position.z = z; t.z = v.z + z; t.o.rotation.y = (1 - t.a) * 1.571; t.p.rotation.x = Math.sin(Game.time * 11) * t.sway; }
    const R = this.round; if (!R) return; R.t -= dt; Heist.bar(`Score ${R.score}`, R.t / 30); if (!this.lane(Game.focus) || Game.player.dead) { this.round = null; return UI.hint('Round over.'); }
    if (R.t <= 0) { this.round = null; for (const t of this.T) { t.on = true; t.back = 0; } const top = R.score > this.best; if (top) { this.best = R.score; const n = Math.min(120, 10 + Math.round(R.score / 2)); Game.pay(n, 'House prize'); Game.save(); } UI.banner(`${R.score} points`, top ? 'Your best yet' : `Your best is ${this.best}`); Sound.jingle(top); }
  }
};

const Armory = {
  tab: 'hand', sel: 1, on: false, vestT: new THREE.Matrix4().makeTranslation(0, 1.235, -.018),
  init() {
    Range.init(); const m = this.vest = new THREE.Mesh(GunKit.vest.geometry, GunKit.mat); m.castShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; Game.scene.add(m); this.vestT.multiply(new THREE.Matrix4().makeScale(1.02, .98, .9)); this.stand = new THREE.Group(); this.stand.visible = false; Game.scene.add(this.stand);
    $('atabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join(''); for (const b of $('atabs').children) b.onclick = () => { this.tab = b.dataset.t; this.sel = this.items()[0].i; this.show(); }; $('ax').onclick = () => this.close(); const c = $('view'); let hold = false;
    $('armory').addEventListener('pointerdown', e => { if (e.target === $('armory')) hold = true; }); addEventListener('pointerup', () => { hold = false; }); $('armory').addEventListener('pointermove', e => { if (hold) { this.spin += e.movementX * .009; this.idle = 0; } });
    addEventListener('keydown', e => { if (!this.on) return; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return this.close(); } const L = this.items(), i = L.findIndex(o => o.i === this.sel), d = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); this.sel = L[(i + d + L.length) % L.length].i; this.show(); } });
  },
  /* ---------- magazines ---------- */
  size(k) { const w = WEAPONS[k]; return w.clip ? Math.round(w.clip * (Game.player.mods[k].mag ? 1.6 : 1)) : 0; },
  left(k) { const p = Game.player, n = this.size(k); return p.clip[k] = Math.min(p.clip[k] === undefined || p.clip[k] === null ? n : p.clip[k], p.ammo[k], n); },
  reload() { const p = Game.player, k = p.weapon, w = WEAPONS[k]; if (this.load || !w.clip || p.dead || this.left(k) >= Math.min(this.size(k), p.ammo[k])) return; this.load = { t: 0, d: w.load, k, n: 0 }; Sound.tone(420, 260, .05, .14, 'square'); },
  update(dt) {
    const p = Game.player, L = this.load, q = p.ped; if (L) { L.t += dt; const k = L.t / L.d; if (L.k !== p.weapon || p.dead || q.swim) this.load = null; else { if (L.n < 1 && k > .42) { L.n = 1; Sound.hiss(3200, .05, .16); Sound.tone(210, 150, .05, .16, 'square'); } if (L.n < 2 && k > .8) { L.n = 2; Sound.hiss(4200, .06, .2); Sound.tone(520, 300, .04, .16, 'square'); } if (k >= 1) { p.clip[L.k] = Math.min(this.size(L.k), p.ammo[L.k]); this.load = null; } } } q.rl = this.load ? Math.sin(Math.min(1, this.load.t / this.load.d) * Math.PI) ** .5 : 0; Range.update(dt);
    const h = q.h, i = h.list.indexOf(h.B.Spine2), m = this.vest; m.visible = p.armor > 0 && !q.hidden && !q.seat && !q.peek; if (m.visible && i >= 0) { m.matrix.multiplyMatrices(h.B.Spine2.matrixWorld, h.c.inv[i]).multiply(this.vestT); m.matrixWorldNeedsUpdate = true; }
  },
  /* ---------- the counter screen ---------- */
  items() { return RACK.map((o, i) => ({ ...o, i })).filter(o => o.tab === this.tab); },
  open(tab) {
    const v = Venue.arms, P = Game.player; this.tab = tab || 'hand'; this.sel = this.items()[0].i; this.on = true; Game.state = 'shop'; document.body.className = 'arms'; Input.unlock(); Input.k = {}; Input.fire = Input.aim = false; this.spin = 1.25; this.idle = 9; this.kept = [Game.camera.fov, P.ped.hidden]; P.ped.hidden = true; P.ped.aiming = false; if (P.ped.gm) P.ped.gm.visible = false; this.vest.visible = false; if (Heist.bag.parent) Heist.bag.visible = false;
    this.away = peds.filter(q => q !== P.ped && !q.hidden && q.pos.x > v.x + 1.6 && q.pos.x < v.x + 5 && q.pos.z > v.z - 6.1 && q.pos.z < v.z - 2); for (const q of this.away) q.hidden = true; GFX.cut = true; this.show(); $('ax').focus();
  },
  close() { if (!this.on) return; const P = Game.player, w = WEAPONS[P.weapon]; this.on = false; this.stand.visible = false; P.ped.hidden = this.kept[1]; for (const q of this.away) q.hidden = false; const c = Game.camera; c.clearViewOffset(); c.fov = this.kept[0]; c.updateProjectionMatrix(); P.ped.setGun(w.gun || w.hold, P.mods[P.weapon]); GFX.cut = true; Game.state = 'play'; document.body.className = 'play'; Input.lock(); Input.hit = {}; Game.save(); },
  frame(dt) {
    const v = Venue.arms, c = Game.camera, W2 = innerWidth, H2 = innerHeight, tall = W2 < H2, o = RACK[this.sel], big = !!o.armor; Game.time += dt; this.idle += dt; if (this.idle > 1.2) this.spin += dt * .45; this.stand.rotation.y = this.spin; const X = v.x + 3.3, Z = v.z - 6.2, Y = v.y + (big ? 1.36 : 1.42) + Math.sin(Game.time * .9) * .006; this.stand.position.set(X, Y, Z); c.position.set(X - .1, v.y + 1.6, Z + 1.75); c.fov = tall ? 52 : 37; c.lookAt(X, Y - .02, Z); const r = $('apan').getBoundingClientRect(); c.aspect = W2 / H2; tall ? c.setViewOffset(W2, H2, 0, r.height / 2, W2, H2) : c.setViewOffset(W2, H2, r.width / 2, 0, W2, H2); Game.focus.set(X, v.y, Z + 1);
    for (const q of peds) if (q !== Game.player.ped && !q.hidden && dist2(q.pos.x, q.pos.z, X, Z) < 16) q.animate(dt);
  },
  model() {
    const o = RACK[this.sel], s = this.stand, w = o.k !== undefined && WEAPONS[o.k], g = o.armor ? new THREE.Mesh(GunKit.vest.geometry, GunKit.mat) : GunKit.build(w.gun || w.hold, Game.player.mods[o.k]); while (s.children.length) s.remove(s.children[0]); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new V3()), L = b.getSize(new V3()), k = o.armor ? 1 : clamp(.78 / Math.max(L.x, L.y, L.z), .6, 2.3); g.position.copy(c).multiplyScalar(-k); g.scale.setScalar(k); g.traverse(q => { q.castShadow = q.receiveShadow = true; }); s.add(g); s.visible = true;
  },
  price(o) { return o.k !== undefined && Game.player.owned[o.k] && o.pack && o.k !== 4 ? Math.round(o.price * .25) : o.price; },
  show() {
    const P = Game.player, L = this.items(), o = RACK[this.sel], w = o.k !== undefined && WEAPONS[o.k], own = w && P.owned[o.k], M = w && P.mods[o.k], esc = s => s; this.model(); $('apurse').textContent = `$${P.cash.toLocaleString('en-US')}`; for (const b of $('atabs').children) b.className = b.dataset.t === this.tab ? 'on' : '';
    $('alist').innerHTML = L.map(q => { const W2 = q.k !== undefined && WEAPONS[q.k], had = W2 ? P.owned[q.k] : P.armor >= q.armor; return `<button data-i="${q.i}" class="${q.i === this.sel ? 'on' : ''}">${this.pic(W2 ? W2.gun || W2.hold : 'vest')}<b>${W2 ? W2.name : q.name}</b><i>${had ? W2 ? 'Yours' : P.armor > q.armor ? 'Not needed' : 'Wearing' : '$' + q.price}</i></button>`; }).join(''); for (const b of $('alist').children) b.onclick = () => { this.sel = +b.dataset.i; this.show(); };
    const bar = (n, k) => `<div class="st"><span>${n}</span><div><i style="width:${Math.round(clamp(k, .04, 1) * 100)}%"></i></div></div>`, act = (id, a, b, c, off) => `<button data-a="${id}" ${off ? 'disabled' : ''}><b>${a}</b><span>${b}</span><i>${c}</i></button>`, c = this.price(o); let h = `<h3>${w ? w.name : o.name}</h3><p>${o.line}</p>`;
    if (w) { const sp = w.spread * (M.dot ? .55 : 1); if (!w.thrown) h += bar('Damage', w.dmg * (w.rays || 1) / 150) + bar('Speed', .12 / Math.max(.085, w.rate)); if (w.gun) h += bar('Accuracy', 1 - sp / .07) + bar('Magazine', this.size(o.k) / 48); if (own) { if (o.pack) { const full = P.ammo[o.k] >= w.max; h += act('buy', o.k === 4 ? 'Three more' : `${o.pack} rounds`, full ? 'You cannot carry more' : `You have ${P.ammo[o.k]}`, '$' + c, full || P.cash < c); } } else h += act('buy', 'Buy it', o.pack ? `Comes with ${o.pack}${o.k === 4 ? '' : ' rounds'}` : 'Yours for good', '$' + c, P.cash < c); }
    else { const wear = P.armor >= o.armor; h += bar('Protection', o.armor / 100) + act('buy', wear ? 'You are wearing one' : 'Put it on', 'Lasts until it is shot through', '$' + c, wear || P.cash < c); }
    if (w && FIT[w.gun]) { h += '<h4>Fittings</h4>'; for (const a in FIT[w.gun]) { const n = COST[a][o.k], has = M[a] !== undefined; h += act(a, PART[a][0], !own ? 'Buy the gun first' : has ? M[a] ? 'Fitted. Press to take it off' : 'Yours. Press to fit it' : PART[a][1], has ? M[a] ? 'On' : 'Off' : '$' + n, !own || !has && P.cash < n); } h += '<h4>Finish</h4><div class="sw">' + PAINT.map(([n, q], i) => `<button data-p="${i}" title="${n}" aria-label="${n}" class="${(M.paint || 0) === i ? 'on' : ''}" ${!own || i && P.cash < COST.paint && (M.paint || 0) !== i ? 'disabled' : ''} style="background:rgb(${q ? q.join() : '43,46,49'})"></button>`).join('') + `<span>${own ? PAINT[M.paint || 0][0] + (M.paint ? '' : `. New paint $${COST.paint}`) : 'Buy the gun first'}</span></div>`; }
    $('ainfo').innerHTML = h; for (const b of $('ainfo').querySelectorAll('[data-a]')) b.onclick = () => this.do(b.dataset.a); for (const b of $('ainfo').querySelectorAll('[data-p]')) b.onclick = () => this.paint(+b.dataset.p);
  },
  pic(k) { const c = GunKit.pics && GunKit.pics[k]; if (!c) return ''; this.src = this.src || {}; return `<img alt="" src="${this.src[k] = this.src[k] || c.toDataURL()}">`; },
  spend(n) { const P = Game.player; if (P.cash < n) return false; P.cash -= n; Sound.cash(); return true; },
  do(a) {
    const P = Game.player, o = RACK[this.sel], c = this.price(o); if (a === 'buy') { if (o.armor) { if (P.armor >= o.armor || !this.spend(c)) return; P.armor = o.armor; } else { const w = WEAPONS[o.k]; if (P.owned[o.k] && (!o.pack || P.ammo[o.k] >= w.max) || !this.spend(c)) return; const fresh = !P.owned[o.k]; Game.give(o.k, o.pack); if (fresh) { P.clip[o.k] = undefined; P.weapon = o.k; } } }
    else { const M = P.mods[o.k]; if (!P.owned[o.k]) return; if (M[a] === undefined) { if (!this.spend(COST[a][o.k])) return; M[a] = 1; } else { M[a] = M[a] ? 0 : 1; Sound.ui(M[a] ? 760 : 520); } if (a === 'mag') this.left(o.k); } this.show(); Game.save();
  },
  paint(i) { const P = Game.player, o = RACK[this.sel], M = P.mods[o.k]; if (!P.owned[o.k] || (M.paint || 0) === i || i && !this.spend(COST.paint)) return; if (!i) Sound.ui(520); M.paint = i; this.show(); Game.save(); },
  /* ---------- what the use key offers in the shop ---------- */
  offer(v, l) {
    const here = Heist.staff(v), grab = l.k === 'guns' && !l.got && { text: 'Smash and grab', use: () => this.grab(v, l) };
    if (l.k === 'lane') return Range.round ? null : { text: 'Shoot a round, 30 seconds', use: () => Range.begin() }; if (!here) return grab || null;
    return { text: { guns: 'Browse the counter', long: 'Look at the long guns', vest: 'Try some armour' }[l.k], use: () => this.open({ guns: 'hand', long: 'long', vest: 'vest' }[l.k]), alt: grab || undefined };
  },
  grab(v, l) { const k = l.n ? 6 : 1; l.got = true; Sound.hiss(5200, .5, .5); Bits.spray('shard', 22, l.x, v.y + 1, l.z - .4, 0, 1.5, 2.6, '#cfe0e2', 1.1); Game.player.ped.punch = .28; Game.give(k, k === 1 ? 24 : 12); Game.select(k); UI.toast(`${WEAPONS[k].name}, no receipt`, 'The gunsmith keeps a shotgun under the counter.'); Heist.alarm(v); }
};
