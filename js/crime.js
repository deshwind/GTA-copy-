'use strict';
// Who saw it, and who tells. A crime earns no stars by itself: an officer has to see it, or somebody has to get away and make the call.
const Crime = {
  WAIT: 10, RING: 4, calls: [], inc: null,
  SEV: { punch: .5, threat: .5, theft: .6, shop: .5, gun: .6, pop: .6, robbery: .8, crash: .8, knife: 1, boom: 1.2, dead: 1.6 },
  // Everything done within a few seconds and a few steps is one incident, so ten witnesses do not mean ten times the trouble.
  incident(kind, pos) {
    let i = this.inc; if (!i || Game.time - i.at > 9 || dist2(i.x, i.z, pos.x, pos.z) > 32) i = this.inc = { x: pos.x, z: pos.z, given: 0, top: 0, dead: 0, seen: false, tell: 0, check: 0 };
    i.at = Game.time; if (kind === 'dead') i.dead++; if (this.SEV[kind] >= i.top) { i.top = this.SEV[kind]; i.kind = kind; } return i;
  },
  total: i => i.top + .7 * Math.max(0, i.dead - 1),
  // An officer who can see it needs no phone call. They hear a shot from further off, but have to turn and look first.
  officer(pos, loud, but) {
    const t = new V3(pos.x, pos.y + 1.2, pos.z), look = (o, yaw, min) => { const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz) || 1; return loud || d < min || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d > -.1; };
    for (const p of peds) if (p !== but && p.role === 'watch' && !p.mind && !p.down && p.pos.distanceTo(t) < 48 && look(p.pos, p.yaw, 5) && Game.canSee(p.pos, t)) return true;
    for (const v of vehicles) if (v !== but && !v.dead && !v.off && (v.driver === 'watch' || v.patrol) && v.pos.distanceTo(t) < 45 && look(v.pos, v.yaw, 9) && Game.canSee(v.pos, t)) return true; return false;
  },
  // Called with whoever saw it happen. The keenest of them will tell.
  tell(kind, pos, saw, victim) {
    const i = this.incident(kind, pos), loud = kind === 'gun' || kind === 'boom'; if (i.seen || this.officer(pos, loud, victim)) { i.seen = true; const n = this.total(i) - i.given; if (n > .01) { i.given = this.total(i); Heat.report(n, i); } else if (kind === 'gun') Heat.add(.05, i); return; }
    i.check = Game.time + 1.4; i.big = i.big || kind !== 'gun' && kind !== 'punch' && kind !== 'boom'; const on = this.calls.filter(c => c.i === i && !c.vic).length; if (on > 1 || i.given >= this.total(i)) return;
    const L = saw.filter(m => m.ped && !(m.hush > Game.time) && !m.tell && !['follow', 'robbed', 'heldup', 'brawl'].includes(m.plan.k)).map(m => [m.duty + rand(.3) + Math.min(20, dist2(m.pos.x, m.pos.z, pos.x, pos.z)) / 40, m]).sort((a, b) => b[0] - a[0]);
    if (!L.length || kind === 'punch' && L[0][0] < .75) return; this.call(L[0][1], i); if (i.top > .9 && !on && L[1] && Math.random() < .35) this.call(L[1][1], i, 1.5);
  },
  // The person it happened to always wants to tell, if they still can.
  victim(m, kind, pos) { if (!m || m.hush && m.hush > Game.time || m.tell || !m.ped || m.ped.down) return; const i = this.incident(kind, pos); i.check = Game.time + 1.4; if (i.seen) return; if (this.officer(pos, false, m.ped)) return this.tell(kind, pos, [], m.ped); this.call(m, i, 0, true); },
  call(m, i, late = 0, vic) { const c = { m, i, t: -late, vic, name: m.first }; m.tell = c; this.calls.push(c); i.tell++; if (this.calls.length === 1) Sound.ui(260); },
  end(c) { const k = this.calls.indexOf(c); if (k >= 0) this.calls.splice(k, 1); c.m.tell = null; const m = c.m; if (m.plan.k === 'call') { m.plan.lock = false; m.plan.until = 0; if (m.ped) m.ped.phone = false; } },
  // Leaning on somebody who is about to call, or worse, keeps them quiet.
  hush(m, why) { const c = m.tell; if (!c) return; this.end(c); m.hush = Game.time + 90; if (!this.calls.length && !c.i.given && !Heat.level) UI.hint(why === 'down' ? 'The call was never made. Nobody else is telling.' : `${c.name} will not call anyone now.`); },
  clear() { for (const c of this.calls.slice()) this.end(c); this.inc = null; },
  get next() { let b = null; for (const c of this.calls) if (!b || c.t > b.t) b = c; return b; },
  update(dt) {
    const f = Game.focus, i = this.inc; if (Watch.scene || Game.player.dead) { if (this.calls.length) this.clear(); return; }
    if (i && i.check && Game.time > i.check) { i.check = 0; if (i.big && !i.tell && !i.given && !Heat.level) UI.hint('Nobody saw that.'); }
    for (const c of this.calls.slice()) {
      const m = c.m, p = m.ped && !m.ped.gone ? m.ped : null, k = m.plan.k; if (p && p.down) { this.hush(m, 'down'); continue; } const pd = p ? dist2(p.pos.x, p.pos.z, f.x, f.z) : 99;
      if (c.t < this.WAIT - this.RING) c.t = Math.min(this.WAIT - this.RING, c.t + dt);
      else if (p && p.role === 'civ' && !m.ride && k !== 'call') { // Time to ring, once they are clear of you.
        if (k === 'heldup' || k === 'robbed' || k === 'brawl') continue; if (pd > 6.5) { p.state = 'walk'; p.way = null; m.set('call', null, { dur: 40, lock: true, mood: 'scared' }); m.bark(c.vic ? 'Watch? I need help. It just happened to me!' : 'Watch? You need to send someone. Now.'); } else if (p.state === 'walk') { m.free(); m.plan = { k: 'stroll', until: 0 }; m.path = []; p.flee(f); }
      } else c.t += dt;
      if (c.t >= this.WAIT) this.report(c, p);
    }
  },
  report(c, p) {
    const i = c.i, n = this.total(i) - i.given, was = Heat.level; this.end(c); i.given = this.total(i); for (const o of this.calls.slice()) if (o.i === i) this.end(o); if (p && p.role === 'civ') p.flee(Game.focus); if (n < .02) return; Heat.report(n, i);
    UI.toast(c.vic ? `${c.name} called the Watch` : `${c.name} saw it and called the Watch`, was ? `They know what you did in ${districtAt(i.x, i.z)}.` : `They are on their way to ${districtAt(i.x, i.z)}. Get clear of the circle.`);
  }
};
