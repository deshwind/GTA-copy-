'use strict';
// Game controllers: analogue walking, steering and throttle, aim help, vibration, and menus you can move through with the stick. Works beside the keyboard at any time.
const Pad = {
  on: false, kind: 'xbox', was: [], id: null, rep: 0, buzzT: 0, cur: null, mx: 0, mz: 0,
  XB: { E: 'Y', F: 'Y', G: '▶', X: '▲', Z: '▼' }, PS: { E: '△', F: '△', G: '▶', X: '▲', Z: '▼' }, // names for the keys that prompts mention
  key(k) { return this.on ? (this.kind === 'ps' ? this.PS : this.XB)[k] || k : k; },
  init() {
    addEventListener('gamepadconnected', e => { this.kind = /054c|dualshock|dualsense|playstation|wireless controller/i.test(e.gamepad.id) ? 'ps' : 'xbox'; if (Game.state !== 'title') UI.hint('Controller connected'); this.words(); }); addEventListener('gamepaddisconnected', e => { if (e.gamepad.index !== this.id) return; this.id = null; this.set(false); if (Game.state === 'play') UI.pause(); });
    const off = () => this.on && this.set(false); addEventListener('keydown', e => { if (e.isTrusted) off(); }); addEventListener('mousedown', e => { if (e.isTrusted) off(); });
  },
  set(on) { if (this.on === on) return; this.on = on; document.body.dataset.pad = on ? 1 : ''; if (!on) { Input.sx = Input.sy = 0; Input.pad = false; Input.k = {}; Input.fire = Input.aim = false; if (this.cur) this.cur.classList.remove('padon'); this.cur = null; } this.words(); },
  // The list of controls on the title page follows whatever is in your hands.
  words() { const d = $('keys2'); if (!d) return; $('keys1').hidden = this.on; d.hidden = !this.on; const p = this.kind === 'ps'; d.querySelectorAll('[data-x]').forEach(e => { e.textContent = p ? e.dataset.p : e.dataset.x; }); },
  dead(x, y) { const l = Math.hypot(x, y); if (l < .16) return [0, 0]; const k = Math.min(1, (l - .16) / .8) / l; return [x * k, y * k]; },
  get() { const L = navigator.getGamepads ? navigator.getGamepads() : []; let g = this.id !== null && L[this.id]; if (g && g.connected) return g; for (const q of L) if (q && q.connected && q.mapping === 'standard') { this.id = q.index; return q; } return null; },
  buzz(a, b, ms) { if (!this.on || !Look.buzz && Look.buzz !== undefined) return; const g = this.get(), v = g && g.vibrationActuator, n = performance.now(); if (!v || n < this.buzzT && a < .5) return; this.buzzT = n + ms * .6; try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(a, 0, 1), weakMagnitude: clamp(b, 0, 1) }).catch(() => {}); } catch (e) {} },
  frame(dt) {
    const g = this.get(); if (!g) return; const B = g.buttons.map(b => b.value), D = i => B[i] > .35, H = i => D(i) && !this.was[i], U = i => !D(i) && this.was[i], [lx, ly] = this.dead(g.axes[0], g.axes[1]), [rx, ry] = this.dead(g.axes[2], g.axes[3]);
    if (!this.on && (B.some(v => v > .5) || Math.hypot(lx, ly, rx, ry) > .3)) this.set(true); if (!this.on) { this.was = B.map(v => v > .35); return; }
    const I = Input, P = Game.player, S = Game.state, T = (k, i) => { if (H(i)) I.hit[k] = true; if (D(i)) I.k[k] = true; else if (U(i)) I.k[k] = false; };
    const menu = S !== 'play' || Game.talk || $('gfx').classList.contains('on'); if (menu) { I.sx = I.sy = 0; I.pad = false; I.k = {}; I.fire = I.aim = false; this.menu(dt, H, D, lx, ly, rx, ry); this.was = B.map(v => v > .35); return; } if (this.cur) { this.cur.classList.remove('padon'); this.cur = null; }
    if (H(9) || H(8)) { UI.pause(); this.was = B.map(v => v > .35); return; } const v = P.veh; I.pad = true;
    if (v && !P.ride) { // Wheel, throttle and brake. In the air: triggers climb and sink, the stick leans.
      I.sx = Math.sign(lx) * Math.abs(lx) ** 1.35; if (v.kind === 'heli') { I.sy = -ly; if (D(7)) I.k.Space = true; else if (U(7)) I.k.Space = false; if (D(6)) I.k.ShiftLeft = true; else if (U(6)) I.k.ShiftLeft = false; } else { I.sy = clamp(B[7] - B[6], -1, 1); T('Space', 0); if (U(5) || H(5)) I.k.ShiftLeft = false; }
      if (H(3)) I.hit.KeyF = true; if (H(10)) I.hit.KeyH = true; I.k.KeyC = D(11); if (H(15)) I.hit.KeyR = true; if (H(14)) { Sound.station = (Sound.station + STATIONS.length) % (STATIONS.length + 1); UI.radio(); } if (H(13)) I.hit.KeyT = true; const gun = v.kind !== 'heli' && !WEAPONS[P.weapon].rays; I.fire = gun && D(4); if (gun && H(4)) I.hit.Fire = true; if (H(1)) I.hit.KeyQ = true;
    } else {
      I.sx = lx; I.sy = -ly; if (D(0)) I.k.ShiftLeft = true; else if (U(0)) I.k.ShiftLeft = false; T('Space', 2); if (H(3)) I.hit.KeyE = true; if (H(1)) I.hit.KeyR = true; if (H(15)) I.hit.KeyG = true; if (H(13)) I.hit.KeyT = true; if (H(14)) I.hit.KeyQ = true; I.k.Tab = D(4); I.aim = D(6); I.fire = D(7); if (H(7)) I.hit.Fire = true; if (H(6)) this.snap(); if (H(5)) Game.cycle(1);
    }
    if (H(12)) I.hit.KeyX = true; if (H(13) && Watch.ask) I.hit.KeyZ = true;
    if (I.k.Tab) { if (Math.hypot(rx, ry) > .4 || Math.hypot(lx, ly) > .4) { const [x, y] = Math.hypot(rx, ry) > .4 ? [rx, ry] : [lx, ly]; UI.wv && (UI.wv[0] = UI.wv[1] = 0); I.dx = x * 90; I.dy = y * 90; } I.sx = I.sy = 0; }
    else { const e = Math.hypot(rx, ry), c = e ** 1.7 / (e || 1), k = (I.aim ? 640 : 1250) * dt * (I.aim ? this.stick(dt) : 1); I.dx += rx * c * k; I.dy += ry * c * k * .72; }
    this.was = B.map(v => v > .35);
  },
  // Pulling the aim trigger turns towards somebody dangerous or nearly in the sights already; the view then moves slower across them.
  target(cone) { const c = Game.camera.position, y = Game.camYaw, p = Game.camPitch; let b = null, bs = cone; for (const q of peds) { if (q === Game.player.ped || q.down || q.hidden || q.state === 'dead') continue; const dx = q.pos.x - c.x, dz = q.pos.z - c.z, dy = q.pos.y + 1.25 - c.y, d = Math.hypot(dx, dz); if (d > 45 || d < 1.5) continue; const a = angDiff(y, Math.atan2(dx, dz)), e = -Math.atan2(dy, d) - p, bad = q.role === 'thug' || q.role === 'watch' && Heat.level, s = Math.hypot(a, e) * (bad ? .55 : 1.5); if (s < bs) { bs = s; b = { a, e, q, d }; } } return b; },
  snap() { if (!WEAPONS[Game.player.weapon].gun) return; const t = this.target(.24); if (!t || !Game.canSee(Game.player.ped.pos, new V3(t.q.pos.x, t.q.pos.y + 1.2, t.q.pos.z))) return; Game.camYaw += t.a; Game.camPitch += t.e; },
  stick(dt) { const t = this.target(.07); if (!t) return 1; const k = 1 - Math.exp(-dt * 2.2); Game.camYaw += t.a * k; return .5; },
  /* ---------- menus ---------- */
  box() { const G = $('gfx'); if (G.classList.contains('on')) return G; const c = document.body.className; return Game.talk ? $('talk') : $({ pause: 'pause', shop: 'shop', arms: 'armory' }[c] || 'title'); },
  list(R) { return [...R.querySelectorAll('button,input:not([type=text]),summary,select')].filter(e => !e.disabled && e.offsetParent && getComputedStyle(e).visibility !== 'hidden'); },
  menu(dt, H, D, lx, ly, rx, ry) {
    const R = this.box(); if (!R) return; const L = this.list(R); if (!L.includes(this.cur)) { if (this.cur) this.cur.classList.remove('padon'); this.cur = L.find(e => e.classList.contains('main')) || L[0] || null; if (R.id === 'talk') this.cur = L.find(e => e.closest('#tchips')) || this.cur; if (this.cur) this.cur.classList.add('padon'); }
    let x = D(15) ? 1 : D(14) ? -1 : Math.abs(lx) > .5 ? Math.sign(lx) : 0, y = D(13) ? 1 : D(12) ? -1 : Math.abs(ly) > .5 ? Math.sign(ly) : 0; if (Math.abs(ly) > Math.abs(lx) && !D(14) && !D(15)) x = 0; else if (x) y = 0; if (!x && !y) this.rep = 0; else if ((this.rep -= dt) <= 0) { this.rep = this.held ? .11 : .32; this.held = true; this.move(L, x, y); } if (!x && !y) this.held = false;
    if (R.id === 'armory' && (H(4) || H(5))) this.press(H(4) ? 'ArrowUp' : 'ArrowDown'); if (R.id === 'armory' && Armory.spinBy && Math.abs(rx) > .1) Armory.spinBy(rx * dt * 3);
    if (R.id === 'pause') this.map(dt, rx, ry, H(2)); if (H(0) && this.cur) { const c = this.cur; if (c.tagName === 'INPUT' && c.type === 'range') return; c.click(); } if (H(1) || H(9) && Game.state === 'pause') { if (R.id === 'gfx') $('gfx').classList.remove('on'); else if (R.id === 'pause') UI.resume(); else if (R.id === 'talk') Talk.close(); else this.press('Escape'); }
  },
  press(code) { dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true })); },
  move(L, x, y) {
    const c = this.cur; if (!c) return; if (x && c.tagName === 'INPUT' && c.type === 'range') { x > 0 ? c.stepUp() : c.stepDown(); c.dispatchEvent(new Event('input', { bubbles: true })); return; } const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let b = null, bs = 1e9;
    for (const e of L) { if (e === c) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, f = dx * x + dy * y; if (f < 4) continue; const gx = Math.max(0, Math.max(r.left - a.right, a.left - r.right)), gy = Math.max(0, Math.max(r.top - a.bottom, a.top - r.bottom)), s = x ? gx + Math.abs(dy) * 2.5 : gy + gx * 2.5 + Math.abs(dx) * .15; if (s < bs) { bs = s; b = e; } }
    if (b) { c.classList.remove('padon'); b.classList.add('padon'); b.scrollIntoView({ block: 'nearest' }); this.cur = b; Sound.ui(520); }
  },
  // Right stick moves a marker over the big map, X (square) drops a waypoint there.
  map(dt, rx, ry, set) { const c = $('bigmap'), e = $('mapdot'), r = c.getBoundingClientRect(); if (Math.hypot(rx, ry) > .05) { this.used = true; this.mx = clamp(this.mx + rx * dt * .55, .01, .99); this.mz = clamp(this.mz + ry * dt * .7, .01, .99); } else if (!this.used) { this.mx = (Game.focus.x - X0) / (X1 - X0); this.mz = (Game.focus.z - Z0) / (Z1 - Z0); } e.style.transform = `translate(${r.left + this.mx * r.width}px,${r.top + this.mz * r.height}px)`; if (set) { c.dispatchEvent(new MouseEvent('click', { clientX: r.left + this.mx * r.width, clientY: r.top + this.mz * r.height })); Sound.ui(700); } }
};
