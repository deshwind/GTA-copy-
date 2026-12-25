'use strict';
// The Harbour Watch. Heat keeps the stars and the circle around the last place they saw you.
// Watch runs the call to surrender, the arrest, cover and shooting, searches with torches, roadblocks and the helicopter.
const Heat = {
  v: 0, seen: false, out: 0, hid: 0, zone: null, car: undefined, SIZE: [0, 65, 90, 120, 155, 190], LOSE: 10,
  get level() { return Math.min(5, Math.ceil(this.v - .001)); },
  // Seconds left until they give up, or null while you are still inside the circle or in view.
  get left() { return this.v && this.out > 0 ? Math.max(0, this.LOSE - this.out) : null; },
  mark(p = Game.focus) { const l = this.level || 1, z = this.zone = this.zone || { r: this.SIZE[l] }; z.x = p.x; z.z = p.z; z.r = Math.max(z.r, this.SIZE[l] * .9); this.out = this.hid = 0; },
  rise(l) { if (!l && this.level) { this.car = Game.player.veh; UI.toast('The Watch is after you', 'Get out of the circle on your map and stay out of sight for 10 seconds.'); Watch.radio(`All units, trouble reported in ${districtAt(this.zone.x, this.zone.z)}.`, true); } else if (this.level > l) { if (this.level > 2 && l < 3) Radio.report('chase', this.zone); if (this.level > 3 && l < 4) Radio.report('heli', this.zone); } if (l && this.level > l) Watch.radio(pick(['Suspect is not slowing down. Sending more cars.', 'Requesting backup. This one is trouble.', 'All free units, join the pursuit.'])); },
  add(n, at) { if (Game.state !== 'play' || Game.player.dead || Watch.scene) return; const l = this.level; this.v = Math.min(5, this.v + n * (this.v > 3 ? .35 : this.v > 2 ? .5 : 1)); if (!this.seen) this.mark(at); this.rise(l); },
  atLeast(n, at) { if (Game.player.dead || Watch.scene) return; const l = this.level; if (l < n) this.v = n - .25; this.mark(at); this.rise(l); },
  // Word from somebody on the phone. The first call is never worth more than one star: the rest waits until an officer sees who did it.
  report(n, at) { Square.tellAll(at); if (this.v >= 1 && !this.owe) return this.add(n, at); const k = Math.min(n, Math.max(0, 1 - this.v)); this.owe = (this.owe || 0) + n - k; if (k > 0) this.add(k, at); else this.mark(at); },
  clear() { this.owe = this.sure = 0; this.met = false; this.v = this.out = this.hid = 0; this.zone = null; this.seen = false; Watch.calm(); },
  update(dt) {
    if (!this.v || Watch.scene) { this.seen = false; return; } if (!this.zone) this.mark(); const f = Game.focus, z = this.zone, lv = this.level; this.seen = Watch.sees(Game.aimPoint());
    if (this.seen) { this.met = true; if (this.owe > .05 && (this.sure = (this.sure || 0) + dt) > 4) { const n = this.owe; this.owe = this.sure = 0; this.add(n); Watch.radio('Suspect confirmed, and it is serious. Take care, all units.', true); } z.x = damp(z.x, f.x, 6, dt); z.z = damp(z.z, f.z, 6, dt); this.hid = this.out = 0; this.car = Game.player.veh; } else this.hid += dt;
    // Lie low for long enough and the search closes in on the wrong place.
    z.r = damp(z.r, this.SIZE[lv] * clamp(1 - (this.hid - 25) / 60, .45, 1), 2.5, dt); if (!this.seen && dist2(f.x, f.z, z.x, z.z) > z.r) this.out += dt; else this.out = 0;
    if (this.out >= this.LOSE) { this.clear(); UI.toast('You lost them', 'The Watch has called off the search.'); Watch.radio('We have lost the suspect. All units, stand down.', true); Sound.ui(880); }
  }
};
const Watch = {
  ask: null, free: false, scene: null, blocks: [], bt: 4, rt: 0, held: 0, still: 0, lit: 0,
  FINE: [0, 100, 250, 600, 1200, 2500],
  calm() { this.ask = null; this.free = false; this.still = 0; for (const b of this.blocks) for (const v of b.cars) v.block = false; this.blocks = []; },
  feet: () => peds.filter(p => p.role === 'watch' && !p.mind && !p.down),
  radio(t, now) { if (!now && Game.time < this.rt || Game.talk || UI.lines.length || UI.lineT > 0 || this.scene) return; this.rt = Game.time + 9; UI.say([['Dispatch', t]]); Sound.hiss(2600, .07, .16, 'bandpass'); Sound.tone(1250, 1250, .06, .05, 'square'); },
  heading(v) { return Math.abs(v.x) > Math.abs(v.z) ? v.x > 0 ? 'east' : 'west' : v.z > 0 ? 'south' : 'north'; },
  shout(p, t) { t = Speech.natural(t); p.voice = p.voice || { ped: p, loud: true }; p.h.say(t, 'watch'); Minds.bubble(p.voice, t, 2.6); },
  // Who can see you. Once they have lost you they must look the right way and be closer, and a car they do not know helps you.
  sees(t) {
    const P = Game.player, cold = Heat.hid > 1.5 + Heat.level * .5, dark = W.night > .5 && cold && !P.veh ? .7 : 1, odd = cold && P.veh && P.veh !== Heat.car && P.veh.speed < 19 && !P.veh.siren ? .4 : 1, k = dark * odd, look = (o, yaw, min) => { const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz) || 1; return !cold || d < min || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d > .1; };
    let hit = false; for (const u of vehicles) { if (u.dead || !(u.watch || u.driver === 'watch')) continue; const d = u.pos.distanceTo(t), R = u.watch ? cold ? 62 : 95 : (cold ? 50 : 54 + Heat.level * 7) * k, on = !u.off && d < R && (u.watch || look(u.pos, u.yaw, 9)) && Game.canSee(u.watch ? { x: u.pos.x, y: u.pos.y - 3, z: u.pos.z } : u.pos, t); if (u.watch) u.sees = on; if (on) hit = true; if (hit && !u.watch) break; }
    if (!hit) for (const p of peds) if (p.role === 'watch' && !p.down) { const d = p.pos.distanceTo(t); if (d < (cold ? 40 * k : 60) && look(p.pos, p.yaw + (p.sweep || 0), 6 * odd) && Game.canSee(p.pos, t)) { hit = true; break; } } return hit;
  },
  /* ---------- hands up ---------- */
  get armed() { return Game.player.ped.aiming || Game.time - (Game.shotAt || -99) < 3; },
  update(dt) {
    if (this.scene) return this.run(dt); const P = Game.player, lv = Heat.level; this.patrols(); if (!lv || P.dead) { if (this.ask || this.free) this.calm(); this.close = false; return; }
    const v = P.veh, sp = Math.hypot(P.vel.x, P.vel.z), near = this.feet().filter(p => p.dp < 18 && p.lo), ground = v ? v.kind === 'car' || v.kind === 'bike' : !P.ped.swim; this.still = sp < 1.2 ? this.still + dt : 0; this.close = near.length > 0 && ground; if (Heat.hid > 6) this.free = false; this.roads(dt);
    const A = this.ask; if (A) {
      A.t += dt; const from = near[0], far = dist2(Game.focus.x, Game.focus.z, A.x, A.z); if (Game.shotAt > A.at) return this.no('shot'); if (v ? v.speed > 6.5 : far > 9 + (from ? 0 : 3) && sp > 4.5) return this.no('ran'); if (!near.length && A.t > 2.5 && Heat.hid > 2) { this.ask = null; return; }
      if (A.t > A.n * 1.9 + 1.6 && from) { A.n++; this.shout(pick(near), pick(v ? ['Out of the car! Now!', 'Switch it off and step out!'] : ['Hands where I can see them!', 'Do not make this worse!', 'Last warning!', 'Put your hands up!'])); } if (A.t >= A.max) this.no('slow'); return;
    }
    if (!near.length || !ground || this.armed || Game.talk || (v ? v.speed > 5 : lv > 3 && sp > 3)) return; if (this.free && this.still < 2.5) return;
    this.free = false; this.ask = { t: 0, n: 0, max: lv > 3 ? 5 : lv > 2 ? 6 : 7.5, at: Game.time, x: Game.focus.x, z: Game.focus.z, again: this.asked }; this.asked = true; this.shout(near[0], v ? 'Harbour Watch! Out of the car, hands up!' : 'Harbour Watch! Hands up!'); Sound.ui(330);
  },
  get fine() { return this.FINE[Math.max(1, Heat.level)]; },
  yes() { if (this.scene || Game.player.dead || !this.ask && !(this.close && this.free)) return; this.take(false); },
  no(why) { if (!this.ask) return; this.ask = null; this.free = true; this.still = 0; const near = this.feet().filter(p => p.dp < 24); if (near.length) this.shout(near[0], why === 'shot' ? 'Shots fired! Shots fired!' : Heat.level < 2 ? 'Stop! Come here!' : pick(['Suspect is resisting! Open fire!', 'That is your answer? Fire!', 'Take the shot!'])); if (Heat.level < 2 && why !== 'slow') Heat.add(.35); },
  grab(dt) { const P = Game.player; P.held = (P.held || 0) + dt * 2; if (P.held > 1.7) { P.held = 0; this.take(true); } },
  /* ---------- the arrest ---------- */
  take(resist) {
    const P = Game.player, q = P.ped, lv = Math.max(1, Heat.level); if (this.scene || P.dead) return; this.ask = null; Talk.close(); if (P.ride) Street.bell(); if (P.veh) Game.leave(true); if (q.sit) Street.stand(); if (Heist.act) Heist.quit(); UI.toastT = 0; UI.lines = []; UI.lineT = 0; Input.fire = Input.aim = false; Armory.load = null; q.setGun(null); q.aiming = false; q.act(null); q.vel.set(0, 0, 0);
    const cops = this.feet().sort((a, b) => dist2(a.pos.x, a.pos.z, q.pos.x, q.pos.z) - dist2(b.pos.x, b.pos.z, q.pos.x, q.pos.z)); let cop = cops[0]; if (!cop) { cop = new Ped(q.pos.x - Math.sin(q.yaw) * 4, q.pos.z - Math.cos(q.yaw) * 4, 'watch'); cop.setGun('gun'); }
    if (dist2(cop.pos.x, cop.pos.z, q.pos.x, q.pos.z) > 1.5) { const a = Math.atan2(cop.pos.x - q.pos.x, cop.pos.z - q.pos.z); q.yaw += angDiff(q.yaw, a); } this.scene = { t: 0, k: 'hands', cop, lv, resist, fine: Math.round(this.FINE[lv] * (resist ? 1.5 : 1)), yaw: q.yaw, side: 1 }; q.up = 1; this.shout(cop, resist ? 'Got you! Stay down!' : 'Good. Do not move.');
    // Look from whichever side has more room.
    const o = new V3(q.pos.x, q.pos.y + 1.5, q.pos.z), R = s => Solid.ray(o, new V3(Math.sin(q.yaw + .95 * s), 0, Math.cos(q.yaw + .95 * s)), 5); this.scene.side = R(1) >= R(-1) - .3 ? 1 : -1;
  },
  run(dt) {
    const S = this.scene, P = Game.player, q = P.ped, c = S.cop; S.t += dt; Heat.seen = false; if (S.k !== 'out') q.vel.x = q.vel.z = 0; const next = k => { S.k = k; S.t = 0; };
    if (c.gone || c.down) { if (S.k === 'hands' || S.k === 'cuff' || S.k === 'walk') return this.book(S); }
    const bx = q.pos.x - Math.sin(q.yaw) * .52, bz = q.pos.z - Math.cos(q.yaw) * .52, d = dist2(c.pos.x, c.pos.z, bx, bz);
    if (S.k === 'hands') { if (S.t > .9 && d < .34 || S.t > 5.5) { c.pos.x = bx; c.pos.z = bz; next('cuff'); this.shout(c, 'You are under arrest.'); } }
    else if (S.k === 'cuff') { c.reach = 1; if (S.t > .45) { q.up = 0; q.cuff = 1; } for (const k of [.95, 1.35]) if (S.t > k && S.t - dt <= k) { Sound.hiss(5200, .05, .3, 'bandpass'); Sound.tone(2100, 1500, .04, .12, 'square'); } if (S.t > 2.1) { const v = c.car && !c.car.gone && dist2(c.car.pos.x, c.car.pos.z, q.pos.x, q.pos.z) < 40 ? c.car : vehicles.filter(u => u.type === 'police' && !u.dead).sort((a, b) => dist2(a.pos.x, a.pos.z, q.pos.x, q.pos.z) - dist2(b.pos.x, b.pos.z, q.pos.x, q.pos.z))[0]; S.to = v && dist2(v.pos.x, v.pos.z, q.pos.x, q.pos.z) < 40 ? v.pos : null; next('walk'); } }
    else if (S.k === 'walk') { if (S.to && dist2(S.to.x, S.to.z, q.pos.x, q.pos.z) > 3.2) { q.moveTo(S.to.x, S.to.z, 1.25, dt); } if (S.t > (S.to ? 3 : .6)) this.book(S); }
    else if (S.k === 'out') { q.cuff = 0; const v = Venue.station, x = v.x + 3.1, z = v.z - 12.17; if (S.t < 1.3) { if (!S.said && S.t > .5) { S.said = true; const m = Minds.list.find(m => m.trade === 'detect' && m.ped) || Minds.list.find(m => m.trade === 'sarge' && m.ped); if (m) m.bark(pick(['You are free to go. Try staying that way.', 'Up you get. The door is open.', 'Same time next week?'])); } } else if (S.t < 4.6 && dist2(q.pos.x, q.pos.z, x, z) > .25) q.moveTo(x, z, 1.35, dt); else { q.vel.x = q.vel.z = 0; this.scene = null; Game.camYaw = 0; Game.camPitch = .1; Game.select(P.weapon); } }
    // Keep officer and prisoner in step.
    if (S.k === 'cuff' || S.k === 'walk') { c.pos.set(q.pos.x - Math.sin(q.yaw) * .52, q.pos.y, q.pos.z - Math.cos(q.yaw) * .52); c.yaw = q.yaw; c.vel.copy(q.vel); }
  },
  get door() { const v = Venue.station; return { x: v.door.x, z: v.z + 1.2 }; },
  book(S) {
    if (S.k === 'book') return; S.k = 'book'; S.t = 0; const P = Game.player, q = P.ped, fee = Math.min(P.cash, S.fine), bag = Heist.take; Missions.fail('You were arrested.'); Radio.report('arrest', P.ped.pos);
    UI.curtain('Booked', `${fee < S.fine ? `The fine was $${S.fine}, so the Watch took your last $${fee}.` : `The Watch fined you $${fee}${S.resist ? ', half as much again for resisting' : ''}.`}${bag ? ` The bank has its $${bag.toLocaleString('en-US')} back.` : ''} You keep your guns.`, () => {
      P.cash -= fee; if (bag) { Heist.take = 0; if (Heist.bag.parent) Heist.bag.parent.remove(Heist.bag); } Game.wipe(); if (P.veh) Game.leave(true); const w = Venue.station; q.pos.set(w.x + 6.0, w.y, w.z - 12.3); q.vel.set(0, 0, 0); q.yaw = -Math.PI / 2; Game.focus.copy(q.pos); Minds.far = 1; for (const m of Minds.list) if (m.T.at === 'station' && m.onShift && !m.ped) { m.set('work', { ...w.staff[m.T.post], ven: w }, { post: true }); m.path = []; m.arr = true; m.x = w.staff[m.T.post].x; m.z = w.staff[m.T.post].z; m.hide = false; m.plan.until = Game.time + 60; Minds.spawn(m); } q.up = q.cuff = 0; q.uw = q.kw = 0; P.hp = Math.max(P.hp, 60); P.held = 0; S.k = 'out'; S.t = 0; Game.save();
    });
  },
  // Slow turn around the arrest, then a view of the station door.
  camera(cam, dt) {
    const S = this.scene, q = Game.player.ped; if (S.k === 'out') { const v = Venue.station; cam.position.set(v.x + 2.0 - S.t * .08, v.y + 1.62, v.z - 10.1 + S.t * .1); cam.lookAt(lerp(v.x + 6, q.pos.x, .7), q.pos.y + 1.2, q.pos.z); return this.lens(cam, dt); }
    S.a = (S.a || 0) + dt * .05; const a = S.yaw + (.95 - S.a) * S.side, f = new V3(q.pos.x, q.pos.y + 1.32, q.pos.z), d = new V3(Math.sin(a) * .97, .1, Math.cos(a) * .97).normalize(), l = Math.min(3.7, Solid.ray(f, d, 4) - .3); S.l = damp(S.l || l, l, 3, dt); cam.position.copy(f).addScaledVector(d, Math.max(.9, S.l)); cam.position.y = Math.max(cam.position.y, groundAt(cam.position.x, cam.position.z, q.pos.y + 1) + .4); cam.lookAt(f.x, f.y - .08, f.z); this.lens(cam, dt);
  },
  lens(cam, dt) { if (Math.abs(cam.fov - 50) > .1) { cam.fov = damp(cam.fov, innerWidth < innerHeight ? 70 : 50, 4, dt); cam.updateProjectionMatrix(); } return true; },
  /* ---------- officers on foot ---------- */
  face(p, t, dt, k = 8) { p.yaw += angDiff(p.yaw, Math.atan2(t.x - p.pos.x, t.z - p.pos.z)) * Math.min(1, dt * k); p.aimPitch = clamp(Math.atan2(t.y - p.pos.y - 1.45, Math.hypot(t.x - p.pos.x, t.z - p.pos.z)), -.6, .6); },
  board(p, c) { c.crew++; c.ai = 'chase'; c.driver = 'watch'; c.block = false; c.siren = Heat.level > 0; p.remove(); },
  officer(p, dt, dp, P) {
    const t = Game.aimPoint(), S = this.scene, lv = Heat.level; p.dp = dp; p.lo = dp < 60 && Game.canSee(p.pos, t); p.torch = W.night > .45 && lv > 0 ? 1 : 0; p.sweep = 0; p.reach = S && S.cop === p ? p.reach : 0; if (S) return this.attend(p, dt, S); const c = p.car, home = c && !c.dead && !c.gone && dist2(c.pos.x, c.pos.z, p.pos.x, p.pos.z) < 45; if (!p.post) this.apart(p);
    if (P.dead) { p.aiming = false; p.low = 0; return p.stop(dt); }
    if (!lv && p.beat) return Bustle.walk(p, dt, dp); if (!lv) { p.aiming = false; p.low = 0; p.post = null; if (home) { if (p.goal(c.pos.x, c.pos.z, 2, dt) < 2.4) this.board(p, c); } else { p.stop(dt); if (dp > 45) p.remove(); } return; }
    if (this.ask && p.lo && dp < 28) { p.low = 0; p.cov = null; if (dp > 6.5 && !p.post) p.goal(pp2.x, pp2.z, 2, dt); else p.stop(dt); this.face(p, t, dt); p.aiming = true; p.torch = W.night > .45 ? 1 : 0; return; }
    const hot = p.lo || this.hot(); if (p.post) { if (dp > 75 && p.near || !hot && Heat.hid > 9 || dp > 200) p.post = null; else { if (dp < 60) p.near = true; if (p.lo && dp < 42 && this.shoots(P, lv)) return this.fightOn(p, dt, t, dp, lv); p.stop(dt); this.face(p, t, dt, 4); p.aiming = dp < 60; p.low = 0; return; } }
    if (home && hot && dp > 34) { p.aiming = false; p.low = 0; if (p.moveTo(c.pos.x, c.pos.z, 5.6, dt) < 2.6) this.board(p, c); return; }
    if (!hot) return this.search(p, dt, c, home);
    if (lv === 1 || dp < 2.2) { p.aiming = false; p.low = 0; const v = P.veh; if (v && v.speed > 5 && dp < 6) return p.stop(dt); const d = p.goal(pp2.x, pp2.z, dp > (v ? 2.6 : 1.4) ? 5.9 : 0, dt), sp = Math.hypot(P.vel.x, P.vel.z); if (dp < 5 && (this.free || !this.asked) && (v ? d < 3 && sp < 1.5 : d < 1.9 && sp < 3.4)) this.grab(dt * (v ? .6 : 1)); return; }
    if (p.lo && dp < 26 && this.shoots(P, lv)) return this.fightOn(p, dt, t, dp, lv); p.aiming = p.lo && dp < 26; p.low = 0; p.cov = null; if (p.lo && dp < 9) { p.stop(dt); this.face(p, t, dt); } else p.goal(pp2.x, pp2.z, p.aiming ? 2.6 : 4.8, dt);
  },
  // Nobody fires before the call to surrender, unless you shoot first or they already want you badly.
  shoots(P, lv) { return this.free && lv > 1 || lv > 1 && Game.time - (Game.shotAt || -99) < 4 || lv > 3 && this.still < 1.5 || lv > 2 && P.veh && P.veh.speed > 6; },
  fightOn(p, dt, t, dp, lv) {
    if ((p.ct = (p.ct || 0) - dt) < 0) { p.ct = rand(3, 5); p.cov = p.post || this.cover(p, t); } const C = p.cov; if (C && dist2(C.x, C.z, p.pos.x, p.pos.z) > .7 && (p.ck = (p.ck || 0) + dt) < 4) { p.low = 0; p.aiming = false; p.moveTo(C.x, C.z, 5.4, dt); return; } p.ck = 0; p.stop(dt); this.face(p, t, dt); if ((p.dk = (p.dk || 0) - dt) < 0) { p.hide = !p.hide && !!C; p.dk = p.hide ? rand(.7, 1.5) : rand(1.8, 3.4); } p.low = C && p.hide ? 1 : 0; p.aiming = !p.low; if (!p.low) p.shootAt(dt, t, 5 + lv, .48 + lv * .02);
  },
  // The far side of a parked car, or their own.
  cover(p, t) {
    let b = null, bd = 13; for (const v of vehicles) { if (v.dead || v.kind !== 'car' || v.speed > 1 || v === Game.player.veh) continue; const d = dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z), dx = v.pos.x - t.x, dz = v.pos.z - t.z, l = Math.hypot(dx, dz); if (d > bd || l < 5 || l > 27) continue; const X = dx / l, Z = dz / l, f = Math.abs(X * Math.sin(v.yaw) + Z * Math.cos(v.yaw)), s = Math.sqrt(Math.max(0, 1 - f * f)), k = Math.min(v.spec.len / 2 / Math.max(f, .01), v.spec.w / 2 / Math.max(s, .01)) + .62; for (const o of [0, 1.15, -1.15]) { const q = { x: v.pos.x + X * k - Z * o, z: v.pos.z + Z * k + X * o }, x = q.x, z = q.z; if (peds.some(n => n !== p && n.cov && dist2(n.cov.x, n.cov.z, x, z) < 1)) continue; Solid.push(q, .34, p.pos.y, 1.7); if (dist2(q.x, q.z, x, z) > .2) continue; b = { x, z }; bd = d; break; } } return b;
  },
  // Officers walk around cars, not through them.
  apart(p) { for (const v of vehicles) { const dx = p.pos.x - v.pos.x, dz = p.pos.z - v.pos.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7 || v.kind !== 'car' || Math.abs(v.pos.y - p.pos.y) > 1.5) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), a = dx * c - dz * s, b = dx * s + dz * c, w = v.spec.w / 2 + .32 - Math.abs(a), l = v.spec.len / 2 + .32 - Math.abs(b); if (w < 0 || l < 0) continue; if (w < l) { const k = w * (Math.sign(a) || 1); p.pos.x += c * k; p.pos.z -= s * k; } else { const k = l * (Math.sign(b) || 1); p.pos.x += s * k; p.pos.z += c * k; } } },
  // Lost sight: walk the pavements around the last place, look left and right, use a torch after dark.
  search(p, dt, c, home) {
    p.aiming = false; p.low = 0; p.torch = W.night > .45 ? 1 : 0; const z = Heat.zone; if (home && Heat.hid > 24 && p.pos.distanceTo(Game.focus) > 14) { if (p.goal(c.pos.x, c.pos.z, 3.4, dt) < 2.6) this.board(p, c); return; }
    p.st = (p.st || 0) - dt; if (!p.way2 || !p.way2.length || p.st < 0) { p.st = rand(9, 15); const first = !p.looked; p.looked = true; const r = first ? 2 : Math.min(z.r, 10 + Heat.hid * 1.6), a = rand(TAU), x = z.x + Math.cos(a) * r, w = z.z + Math.sin(a) * r, q = inCity(x, w) && !first ? { x, z: w } : { x: z.x, z: z.z }; p.way2 = inCity(p.pos.x, p.pos.z) && !first ? Town.path(p.pos, q) : [Object.assign(q, { door: first })]; if (p.way2.length > 1 && !first) p.way2.pop(); if (Math.random() < .4) this.shout(p, pick(['Check over there.', 'Where did they go?', 'They cannot be far.', 'Eyes open.', 'Look behind the cars.'])); }
    const w = p.way2[0], look = p.pause > 0; p.sweep = Math.sin(U.time.value * (look ? 1.5 : .8) + p.phase0) * (look ? 1.1 : .6); p.eyes = { x: p.pos.x + Math.sin(p.yaw + p.sweep) * 9, z: p.pos.z + Math.cos(p.yaw + p.sweep) * 9, y: p.pos.y + 1.1 };
    if (look) { p.pause -= dt; p.stop(dt); } else { if (p[w.door ? 'goal' : 'moveTo'](w.x, w.z, Heat.hid < 8 ? 4.4 : 2.1, dt) < 1) { p.way2.shift(); if (Math.random() < .5) p.pause = rand(1.4, 3); } const m = Math.hypot(p.vel.x, p.vel.z); p.sk = m < .5 ? (p.sk || 0) + dt : 0; const X = p.pos.x, Z = p.pos.z; if ((p.qt = (p.qt || 0) - dt) < 0) { p.qt = 1.2; if (p.qx !== undefined && dist2(X, Z, p.qx, p.qz) < .5) p.st = -1; p.qx = X; p.qz = Z; } }
  },
  attend(p, dt, S) { const q = Game.player.ped; if (S.k === 'out' || S.k === 'book') { p.aiming = false; return p.stop(dt); } p.low = 0; p.torch = W.night > .45 && p !== S.cop ? 1 : 0; if (p !== S.cop) { if (p.dp > 5 && p.dp < 40) p.goal(pp2.x, pp2.z, 2, dt); else p.stop(dt); this.face(p, { x: q.pos.x, y: q.pos.y + 1.2, z: q.pos.z }, dt); p.aiming = p.dp < 30 && S.k === 'hands'; return; }
    if (S.k !== 'hands') { p.aiming = false; return; } const bx = q.pos.x - Math.sin(q.yaw) * .52, bz = q.pos.z - Math.cos(q.yaw) * .52, dx = p.pos.x - q.pos.x, dz = p.pos.z - q.pos.z, front = dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw), side = Math.sign(dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw)) || 1; if (p.gun) p.setGun(null); p.aiming = false;
    // Walk round, not through.
    if (front > -.2 && Math.hypot(dx, dz) < 6) p.moveTo(q.pos.x + Math.cos(q.yaw) * side * 1.25 - Math.sin(q.yaw) * .7, q.pos.z - Math.sin(q.yaw) * side * 1.25 - Math.cos(q.yaw) * .7, Math.hypot(dx, dz) > 3 ? 4 : 2.2, dt); else p.moveTo(bx, bz, Math.hypot(dx, dz) > 3 ? 4 : 1.6, dt); },
  /* ---------- cars ---------- */
  hot: () => Heat.seen || Heat.hid < 1.5 + Heat.level * .5,
  // Where a car that has lost you goes next: first the last place, then street corners inside the circle.
  beat(v, dt) { const z = Heat.zone, B = v.beat; if (B && (B.t -= dt) > 0 && dist2(B.x, B.z, v.pos.x, v.pos.z) > 13) return B; if (!B) return v.beat = { x: z.x, z: z.z, t: 14, foot: true }; const f = Game.focus, tip = Heat.level > 2 && Math.random() < .3, c = tip ? f : z, r = tip ? 70 : z.r + 25, L = nodes.filter(n => dist2(n.x, n.z, c.x, c.z) < r), n = L.length ? pick(L) : c; v.rt = 0; return v.beat = { x: n.x, z: n.z, t: 16 }; },
  crewOut(v) { const p = v.pos; for (let k = 0; k < Math.min(v.crew, 2); k++) { const e = k ? -1 : 1, n = new Ped(p.x + Math.cos(v.yaw) * 1.9 * e, p.z - Math.sin(v.yaw) * 1.9 * e, 'watch'); n.pos.y = groundAt(n.pos.x, n.pos.z, p.y + 1); n.setGun(Heat.level > 3 ? 'long_gun' : 'gun'); n.car = v; n.yaw = v.yaw; } Sound.thud(p.x, p.z); v.crew = 0; v.ai = 'hold'; },
  // Patrol cars in ordinary traffic join in when something happens nearby.
  patrols() { for (const v of vehicles) if (v.patrol && v.driver === 'ai') { if (Heat.level && dist2(v.pos.x, v.pos.z, Game.focus.x, Game.focus.z) < 110) { v.patrol = false; v.driver = 'watch'; v.crew = 2; v.ai = 'chase'; v.siren = true; } } },
  /* ---------- roadblocks ---------- */
  roads(dt) {
    const P = Game.player, v = P.veh, lv = Heat.level; for (let i = this.blocks.length - 1; i >= 0; i--) { const b = this.blocks[i], d = dist2(b.x, b.z, Game.focus.x, Game.focus.z); b.t += dt; if (d < 150) for (const f of b.flares) if (Math.random() < dt * 26) { FX.add(f.x + rand(-.05, .05), f.y + .12, f.z + rand(-.05, .05), rand(-.3, .3), rand(.5, 1.6), rand(-.3, .3), rand(.15, .4), .34, .1, [3.4, .5, .3], .9, true, 0); if (Math.random() < .12) FX.smoke(f.x, f.y + .5, f.z, .5, .7); } if (d < 26) b.met = true; if (b.t > 70 || d > 260 || b.met && d > 70 || b.cars.every(c => c.gone || c.dead)) { for (const c of b.cars) c.block = false; for (const p of peds) if (p.post && b.men.includes(p)) p.post = null; this.blocks.splice(i, 1); this.bt = rand(12, 20); } }
    if (lv < 3 || !v || v.kind !== 'car' && v.kind !== 'bike' || v.speed < 9 || !this.hot() || this.blocks.length || (this.bt -= dt) > 0) return; this.bt = 1; const fx = v.vel.x / v.speed, fz = v.vel.z / v.speed; let best = null, bs = .74;
    for (const e of edges) { const i = e.pts.length >> 1, a = e.pts[i], b = e.pts[i + 1] || e.pts[i - 1], dx = a.x - v.pos.x, dz = a.z - v.pos.z, d = Math.hypot(dx, dz); if (d < 95 || d > 205) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, s = (dx * fx + dz * fz) / d * (.6 + .4 * Math.abs(tx * fx + tz * fz)) - Math.abs(d - 140) / 700; if (s > bs && !vehicles.some(o => dist2(o.pos.x, o.pos.z, a.x, a.z) < 9 && (o.kerb || o.keep || o.mission))) { bs = s; best = { e, x: a.x, z: a.z, tx, tz }; } }
    if (!best) return; const b = best, s = Math.sign(b.tx * fx + b.tz * fz) || 1, X = b.tx * s, Z = b.tz * s, A = Math.atan2(X, Z), y = (x, z) => groundAt(x, z, 60); Object.assign(b, { t: 0, cars: [], men: [], flares: [] }); for (const o of vehicles.slice()) if (o !== v && o.driver === 'ai' && dist2(o.pos.x, o.pos.z, b.x, b.z) < 12) o.remove();
    for (const k of [-1, 1]) { const x = b.x + Z * 3 * k, z = b.z - X * 3 * k, c = new Vehicle('police', x, z, A + Math.PI / 2 + .22 * k); c.pos.y = y(x, z); c.driver = 'watch'; c.crew = 0; c.ai = 'hold'; c.siren = true; c.block = true; b.cars.push(c); for (const j of [.7, -1.9]) { const px = b.x + Z * (3 + j) * k + X * 2.1, pz = b.z - X * (3 + j) * k + Z * 2.1, n = new Ped(px, pz, 'watch'); n.pos.y = y(px, pz); n.setGun(lv > 3 || j < 0 ? 'long_gun' : 'gun'); n.car = c; n.post = { x: px, z: pz }; n.yaw = A + Math.PI; b.men.push(n); } }
    for (let k = -2; k <= 2; k++) { const x = b.x + Z * k * 2.3 - X * (7 + Math.abs(k) * .8), z = b.z - X * k * 2.3 - Z * (7 + Math.abs(k) * .8); b.flares.push({ x, y: y(x, z), z }); } this.blocks.push(b); this.radio(`Roadblock going up in ${districtAt(b.x, b.z)}. Suspect heading ${this.heading(v.vel)}.`, true);
  },
  /* ---------- helicopter ---------- */
  fly(c, h) {
    const z = Heat.zone || Game.focus, on = c.sees || Watch.hot(), F = on ? Game.focus : { x: z.x + Math.sin(Game.time * .21) * z.r * .75, y: Game.focus.y, z: z.z + Math.cos(Game.time * .16) * z.r * .75 }, a = Game.time * .3, o = on ? 26 : 8, x = F.x + Math.cos(a) * o, w = F.z + Math.sin(a) * o, y = Math.max(terrainH(x, w), groundAt(c.pos.x, c.pos.z, 999)) + 22, px = c.pos.x, pz = c.pos.z; if ((c.stay -= h) < 0 && !c.off) { c.off = true; Watch.radio('Kestrel One is low on fuel. Back in a minute.'); Game.nextChop = Game.time + 45; }
    if (Heat.level >= 4 && !c.off) { const m = on ? 34 : 17; c.pos.x += clamp((x - px) * .8, -m, m) * h; c.pos.z += clamp((w - pz) * .8, -m, m) * h; c.pos.y = damp(c.pos.y, Math.max(y, F.y + 14), .9, h); } c.yaw += angDiff(c.yaw, Math.atan2(F.x - c.pos.x, F.z - c.pos.z)) * h * 2; c.blades.rotation.y += h * 34; c.pitch = .12; if (c.hp <= 0) { c.explode(); return; }
    if ((c.gunT -= h) < 0) { c.gunT = rand(.5, 1.6); const t = Game.aimPoint(); if (Heat.level > 4 && c.sees && !Game.player.dead && !Watch.scene && !Watch.ask) { FX.tracer(c.pos, t); Sound.shot(2, c.pos.x, c.pos.z); if (Math.random() < .4) { if (Game.player.veh) Game.player.veh.damage(7); else Game.hurt(7); } } } c.sync();
  },
  /* ---------- torches and the searchlight ---------- */
  init(scene) {
    const g = new THREE.CylinderGeometry(1, .02, 1, 22, 6, true); g.translate(0, .5, 0); g.rotateX(Math.PI / 2); this.cone = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float k,e;void main(){k=position.z;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(instanceMatrix)*vec3(position.xy,0.)),v=normalize(cameraPosition-w.xyz);e=abs(dot(n,v));gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float k,e;void main(){float a=pow(1.-k,1.6)*smoothstep(.05,.85,e)*.1+exp(-k*80.)*1.1;gl_FragColor=vec4(vec3(1.,.95,.84),min(a,1.));}' }), 8); this.cone.frustumCulled = false; this.cone.count = 0; this.cone.renderOrder = 4; scene.add(this.cone);
    const t = new THREE.CylinderGeometry(.021, .016, .19, 14); t.rotateX(Math.PI / 2); this.lamp = new THREE.InstancedMesh(t, new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: .35, metalness: .7 }), 8); this.lamp.frustumCulled = false; this.lamp.count = 0; scene.add(this.lamp); this.cone.visible = this.lamp.visible = false;
  },
  draw() {
    const cam = Game.camera.position, L = [], up = new V3(0, 1, 0), m = new THREE.Matrix4(), X = new V3(), Y = new V3(); if (W.night > .4) for (const p of peds) if (p.role === 'watch' && p.torch && !p.down && p.root.visible) { const d = p.pos.distanceTo(cam); if (d < 90) L.push({ p, d }); } L.sort((a, b) => a.d - b.d); L.length = Math.min(L.length, 8); const c = Game.chopper, beam = c && !c.dead && !c.off && W.night > .4, spots = [];
    L.forEach((o, i) => { const p = o.p, h = p.h.B.L_Hand.matrixWorld.elements, y = p.yaw + (p.sweep || 0) * .7, t = p.aiming ? Game.aimPoint() : { x: p.pos.x + Math.sin(y) * 9, y: p.pos.y + .1, z: p.pos.z + Math.cos(y) * 9 }, a = new V3(h[12], h[13] + .02, h[14]), z = new V3(t.x, t.y, t.z).sub(a).normalize(); X.crossVectors(up, z).normalize(); Y.crossVectors(z, X); this.lamp.setMatrixAt(i, m.makeBasis(X, Y, z).setPosition(a.x, a.y, a.z)); a.addScaledVector(z, .1); this.cone.setMatrixAt(i, m.makeBasis(X.clone().multiplyScalar(1.4), Y.clone().multiplyScalar(1.4), z.clone().multiplyScalar(9)).setPosition(a.x, a.y, a.z)); if (i < 2) spots.push([a, t, 5.5, 30, .21]); });
    let n = L.length; if (beam && n < 8) { const F = c.sees ? Game.focus : { x: c.pos.x + Math.sin(c.yaw) * 9, y: groundAt(c.pos.x, c.pos.z, 8), z: c.pos.z + Math.cos(c.yaw) * 9 }, a = new V3(c.pos.x, c.pos.y + .2, c.pos.z), z = new V3(F.x, F.y, F.z).sub(a), l = z.length(); z.normalize(); X.crossVectors(up, z).normalize(); Y.crossVectors(z, X); this.cone.setMatrixAt(n++, m.makeBasis(X.multiplyScalar(l * .13), Y.multiplyScalar(l * .13), z.multiplyScalar(l * 1.5)).setPosition(a.x, a.y, a.z)); spots.push([a, F, 14, 95, .13]); }
    this.lamp.count = L.length; this.cone.count = n; this.lamp.visible = L.length > 0; this.cone.visible = n > 0; if (n) this.lamp.instanceMatrix.needsUpdate = this.cone.instanceMatrix.needsUpdate = true;
    // Borrow the last street-lamp lights for the nearest torches and the searchlight.
    for (let i = 0; i < 3; i++) { const l = W.lamps[7 - i], s = spots[i]; if (s) { l.position.copy(s[0]); l.target.position.set(s[1].x, s[1].y, s[1].z); l.intensity = s[2]; l.distance = s[3]; l.angle = s[4]; l.penumbra = .7; l.decay = 1; l.color.set(0xfff2dc); } else if (i < this.lit) { l.position.y = -50; l.distance = 24; l.angle = 1.18; l.penumbra = .9; l.decay = 1.4; l.color.set(0xffb870); } } this.lit = spots.length;
  }
};
