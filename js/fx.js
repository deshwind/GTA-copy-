'use strict';
// Particles, tracers, skid marks, and all sound (synthesised, including the radio).
const FX = {
  springs: [], N: 900, i: 0, tr: [], ti: 0,
  init(scene) {
    const n = this.N, g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3).fill(-99); this.C = new Float32Array(n * 4); this.S = new Float32Array(n); this.L = Array.from({ length: n }, () => null);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('rgba', new THREE.BufferAttribute(this.C, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.S, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: W.spot }, k: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 rgba;attribute float size;varying vec4 c;uniform float k;void main(){c=rgba;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*k/max(.1,-p.z),500.);}',
      fragmentShader: `uniform sampler2D map;varying vec4 c;void main(){float a=texture2D(map,gl_PointCoord).a;float g=step(1.,c.a);float al=g>.5?(c.a-1.):c.a;gl_FragColor=vec4(c.rgb,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      vec3 k=g>.5?clamp(c.rgb*vec3(.62,.6,.6),0.,1.):gl_FragColor.rgb;gl_FragColor=vec4(k*a*al,g>.5?a*al*.72:a*al);}` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points);
    const tg = new THREE.BufferGeometry(); this.TP = new Float32Array(24 * 6); tg.setAttribute('position', new THREE.BufferAttribute(this.TP, 3)); this.tm = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .85, blending: THREE.AdditiveBlending })); this.tm.frustumCulled = false; scene.add(this.tm);
    const sk = new THREE.BufferGeometry(); this.KP = new Float32Array(700 * 18); this.ki = 0; sk.setAttribute('position', new THREE.BufferAttribute(this.KP, 3)); this.skid = new THREE.Mesh(sk, new THREE.MeshBasicMaterial({ color: 0x0c0d10, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.skid.frustumCulled = false; scene.add(this.skid);
  },
  // additive particles store alpha + 1
  add(x, y, z, vx, vy, vz, life, s0, s1, c, a = .6, glow = false, g = 0) { const i = this.i; this.i = (i + 1) % this.N; this.L[i] = { x, y, z, vx, vy, vz, t: 0, life, s0, s1, c, a, glow, g }; },
  smoke(x, y, z, k = 1, dark = .5) { const c = [dark * .5, dark * .5, dark * .52]; this.add(x + rand(-.3, .3), y, z + rand(-.3, .3), rand(-.5, .5), rand(1, 2.2), rand(-.5, .5), rand(1, 2.2), .7 * k, 3 * k, c, .34); },
  fire(x, y, z, k = 1) { this.add(x + rand(-.5, .5) * k, y, z + rand(-.5, .5) * k, rand(-.4, .4), rand(1.4, 3), rand(-.4, .4), rand(.3, .7), 1.5 * k, .3 * k, [2.2, .75, .14], .8, true); },
  spark(x, y, z, n = 6, sp = 5) { for (let k = 0; k < n; k++) this.add(x, y, z, rand(-sp, sp), rand(0, sp), rand(-sp, sp), rand(.15, .45), .16, .05, [3, 1.9, .7], 1, true, 14); },
  dust(x, y, z, c = [.5, .43, .32], s = 1) { this.add(x, y + .2, z, rand(-1, 1), rand(.3, 1.1), rand(-1, 1), rand(.4, .9), .5 * s, 2 * s, c, .25); },
  splash(x, z, n = 8) { for (let k = 0; k < n; k++) this.add(x, .1, z, rand(-3, 3), rand(2, 6), rand(-3, 3), rand(.4, .9), .5, 1.1, [.75, .9, .95], .5, false, 10); },
  boom(x, y, z) { for (let k = 0; k < 46; k++) { const a = rand(TAU), s = rand(2, 13); this.add(x, y + .6, z, Math.cos(a) * s, rand(1, 11), Math.sin(a) * s, rand(.35, .9), rand(2, 4.5), .6, [2.6, .9, .18], .9, true, 5); } for (let k = 0; k < 26; k++) this.add(x + rand(-2, 2), y + rand(0, 3), z + rand(-2, 2), rand(-2, 2), rand(1.5, 5), rand(-2, 2), rand(1.6, 3.6), 2.4, 7, [.09, .08, .08], .55); this.spark(x, y + 1, z, 30, 13); Game.shake = Math.max(Game.shake, clamp(1.4 - Game.focus.distanceTo(new THREE.Vector3(x, y, z)) / 60, 0, 1.2)); Sound.boom(x, z); },
  tracer(a, b) { const i = this.ti; this.ti = (i + 1) % 24; this.TP.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); this.tr[i] = .05; this.tm.geometry.attributes.position.needsUpdate = true; },
  mark(a, b, w) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < .05 || l > 4) return; const nx = -dz / l * w, nz = dx / l * w, y0 = a.y + .05, y1 = b.y + .05; this.KP.set([a.x - nx, y0, a.z - nz, a.x + nx, y0, a.z + nz, b.x + nx, y1, b.z + nz, a.x - nx, y0, a.z - nz, b.x + nx, y1, b.z + nz, b.x - nx, y1, b.z - nz], this.ki * 18); this.ki = (this.ki + 1) % 700; this.skid.geometry.attributes.position.needsUpdate = true; },
  update(dt) {
    for (let i = 0; i < this.N; i++) { const p = this.L[i]; if (!p) continue; p.t += dt; if (p.t >= p.life) { this.L[i] = null; this.S[i] = 0; this.C[i * 4 + 3] = 0; continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = p.t / p.life; this.P[i * 3] = p.x; this.P[i * 3 + 1] = p.y; this.P[i * 3 + 2] = p.z; this.S[i] = lerp(p.s0, p.s1, u); const a = p.a * (1 - u); this.C[i * 4] = p.c[0]; this.C[i * 4 + 1] = p.c[1]; this.C[i * 4 + 2] = p.c[2]; this.C[i * 4 + 3] = p.glow ? 1 + Math.min(a, .99) : Math.min(a, .99); }
    const A = this.points.geometry.attributes; A.position.needsUpdate = A.rgba.needsUpdate = A.size.needsUpdate = true;
    for (let i = 0; i < 24; i++) if (this.tr[i] > 0 && (this.tr[i] -= dt) <= 0) { this.TP.fill(0, i * 6, i * 6 + 6); this.tm.geometry.attributes.position.needsUpdate = true; }
    for (const [x, y, z] of W.founts || []) if (Math.abs(x - Game.focus.x) < 45 && Math.abs(z - Game.focus.z) < 45) for (let k = Math.random() < dt * 60 ? 2 : 0; k--;) { const a = rand(TAU), r = k ? 1.97 : 1.05, h = k ? .64 : 2.1; this.add(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, Math.cos(a) * rand(.5), rand(.5, 1.5), Math.sin(a) * rand(.5), .35, .05, .16, [.8, .9, .92], .4, false, 7); }
    for (let i = this.springs.length - 1; i >= 0; i--) { const s = this.springs[i]; s.t -= dt; if (s.t < 0) { this.springs.splice(i, 1); continue; } if (dist2(s.x, s.z, Game.focus.x, Game.focus.z) > 90) continue; const f = Math.min(1, s.t / 3), W3 = [.82, .9, .93]; for (let k = 0; k < 2; k++) this.add(s.x + rand(-.06, .06), s.y + .35, s.z + rand(-.06, .06), rand(-.5, .5), rand(8.5, 10.5) * f, rand(-.5, .5), rand(.8, 1.15), .28, 1.1, W3, .42, false, 13); const a = rand(TAU), q = rand(.6, 2.2); this.add(s.x + Math.cos(a) * .3, s.y + rand(2, 3.4) * f, s.z + Math.sin(a) * .3, Math.cos(a) * q, rand(-.5, 1.5), Math.sin(a) * q, rand(.6, .95), .1, .34, W3, .5, false, 11); if (Math.random() < .35) this.add(s.x + rand(-.9, .9), s.y + rand(.1, 2.6) * f, s.z + rand(-.9, .9), rand(-.4, .8), rand(-.3, .4), rand(-.4, .4), 1.5, .8, 2.6, W3, .09); if (Math.random() < .3) { const b = rand(TAU), d = rand(.4, 2.1); this.add(s.x + Math.cos(b) * d, s.y + .04, s.z + Math.sin(b) * d, 0, .8, 0, .22, .06, .3, W3, .4); } if (this.hs !== 1 && Sound.ctx) { this.hs = 1; setTimeout(() => this.hs = 0, 300); Sound.hiss(2600, .5, .16 * Sound.at(s.x, s.z), 'bandpass'); } }
    if (Math.random() < dt * 4) { const s = W.smoke; this.add(s[0], s[1], s[2], 1.2, 1.6, .5, 6, 2, 9, [.6, .58, .56], .22); }
  }
};

const STATIONS = [
  { name: 'Saltwave 88.4', bpm: 104, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [3, 7, 10, 14]], root: 45, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', bass: 'x.x.x.x.x.x.x.x.', lead: .34, pad: 'sawtooth', leadW: 'square' },
  { name: 'Dub Anchorage', bpm: 74, prog: [[0, 3, 7], [0, 3, 7], [5, 8, 12], [-2, 2, 5]], root: 43, kick: '........x.......', snare: '........x....x..', hat: 'x.x.x.xxx.x.x.x.', bass: 'x..x..x...x.x...', stab: '....x.......x...', lead: .12, pad: 'triangle', leadW: 'triangle', echo: .5 },
  { name: 'Rivet Radio', bpm: 138, prog: [[0, 7, 12], [3, 10, 15], [-2, 5, 10], [-4, 3, 8]], root: 40, kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx', bass: 'xxx.xxx.xxx.xx.x', lead: .5, pad: 'square', leadW: 'sawtooth' }
];
const Sound = {
  ctx: null, vol: .7, station: 0, step: 0, next: 0,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
      const lim = c.createDynamicsCompressor(); lim.connect(c.destination); this.master = G(this.vol, lim); this.sfx = G(.8, this.master); this.music = G(0, this.master);
      this.echo = c.createDelay(1); this.echo.delayTime.value = .38; const fb = G(.42, this.echo); this.echo.connect(fb); this.echo.connect(this.music);
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = G(0, this.sfx); s.connect(b); b.connect(g); s.start(); return { g: g.gain, f: b.frequency }; };
      this.skid = loop('bandpass', 1500, 3); this.wind = loop('lowpass', 500, .5); this.sea = loop('lowpass', 420, .4); this.rain = loop('highpass', 2600, .3);
      this.eg = G(0, this.sfx); const ef = this.ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 600; ef.connect(this.eg); this.eo = [['sawtooth', 1], ['square', .5], ['sawtooth', 1.01]].map(([t, m]) => { const o = c.createOscillator(); o.type = t; o.frequency.value = 40; o.connect(ef); o.start(); return [o, m]; });
      this.sg = G(0, this.sfx); this.so = c.createOscillator(); this.so.type = 'triangle'; this.so.connect(this.sg); this.so.start();
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { this.vol = v; if (this.ctx) this.master.gain.value = v; },
  at(x, z) { return x === undefined ? 1 : clamp(1 - dist2(x, z, Game.focus.x, Game.focus.z) / 130, 0, 1) ** 1.6; },
  tone(f0, f1, t, v, type = 'sine', when = 0, to) { if (!this.ctx || v < .004) return; const c = this.ctx, T = when || c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + t); g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.001, T + t); o.connect(g); g.connect(to || this.sfx); o.start(T); o.stop(T + t + .02); },
  hiss(f, t, v, type = 'lowpass', when = 0, to, q = .8) { if (!this.ctx || v < .004) return; const c = this.ctx, T = when || c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, T); if (type === 'lowpass') b.frequency.exponentialRampToValueAtTime(Math.max(60, f * .15), T + t); g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.001, T + t); s.connect(b); b.connect(g); g.connect(to || this.sfx); s.start(T, Math.random()); s.stop(T + t + .02); },
  shot(k, x, z) { const v = this.at(x, z); if (k === 9) { this.hiss(2300, .07, .2 * v); this.tone(260, 90, .05, .12 * v, 'triangle'); return; } if (k === 8 || k === 6) { this.hiss(k === 8 ? 2100 : 3000, k === 8 ? .55 : .3, .7 * v); this.tone(130, 34, .2, .7 * v, 'triangle'); return; } this.hiss(k === 4 ? 2600 : 5200, k === 4 ? .34 : .16, .6 * v); this.tone(170, 45, .12, .5 * v, 'triangle'); },
  boom(x, z) { const v = Math.max(.12, this.at(x, z)); this.hiss(1100, 1.5, 1 * v); this.tone(90, 24, .9, .9 * v); },
  crash(k, x, z) { const v = clamp(k, 0, 1) * this.at(x, z); this.hiss(3200, .22, .7 * v); this.tone(130, 40, .16, .5 * v, 'square'); this.hiss(4200, .1, .3 * v, 'bandpass'); },
  thud(x, z) { const v = this.at(x, z); this.tone(120, 45, .13, .6 * v); this.hiss(800, .08, .4 * v); },
  horn(x, z, f = 392) { const v = .13 * this.at(x, z); this.tone(f, f, .38, v, 'square'); this.tone(f * 1.26, f * 1.26, .38, v, 'square'); },
  ui(f = 660) { this.tone(f, f * 1.5, .1, .14, 'triangle'); }, cash() { [880, 1175, 1568].forEach((f, i) => this.ctx && this.tone(f, f, .16, .13, 'triangle', this.ctx.currentTime + i * .07)); },
  jingle(ok) { if (!this.ctx) return; (ok ? [0, 4, 7, 11, 14] : [7, 3, 0, -5]).forEach((n, i) => { const f = 330 * 2 ** (n / 12), T = this.ctx.currentTime + i * .13; this.tone(f, f, .5, .16, 'triangle', T); this.tone(f / 2, f / 2, .5, .1, 'sawtooth', T); }); },
  frame(dt) {
    const c = this.ctx; if (!c) return; const T = c.currentTime, v = Game.player.veh, S = (p, x, k = .08) => p.setTargetAtTime(x, T, k), live = Game.state === 'play';
    if (v && live && !v.dead) { const s = Math.abs(v.fwd), g = v.kind === 'heli' ? 1 : (s % 13) / 13, rpm = v.kind === 'heli' ? 26 + v.rotor * 22 : v.kind === 'boat' ? 44 + s * 3 : (v.kind === 'bike' ? 62 : 38) + g * 58 + Math.min(s, 13) * 1.4 + Math.abs(v.in.t) * 14; this.eo.forEach(([o, m]) => S(o.frequency, rpm * m, .05)); S(this.eg.gain, .1 + Math.abs(v.in.t) * .07); S(this.ef.frequency, 260 + rpm * 7 + Math.abs(v.in.t) * 700); S(this.skid.g, clamp((v.slip - 3) / 14, 0, .35), .04); S(this.wind.g, clamp(s / 160, 0, .3)); }
    else { S(this.eg.gain, 0); S(this.skid.g, 0); S(this.wind.g, .015); }
    S(this.rain.g, live ? Weather.rain * (Venue.cam > .5 || Game.player.veh ? .035 : .085) : 0, .8);
    S(this.sea.g, live ? .13 * clamp(1 - Math.min(...[0, 40, 90].map(d => [[d, 0], [-d, 0], [0, d], [0, -d]].some(([a, b]) => terrainH(Game.focus.x + a, Game.focus.z + b) < 0) ? d : 160)) / 110, .06, 1) * (.8 + .3 * Math.sin(T * .7)) : .05, .4);
    let sd = 1e9; for (const u of vehicles) if (u.siren && !u.dead) sd = Math.min(sd, dist2(u.pos.x, u.pos.z, Game.focus.x, Game.focus.z)); S(this.sg.gain, live ? .1 * clamp(1 - sd / 170, 0, 1) : 0); this.so.frequency.setTargetAtTime(T % .9 < .45 ? 620 : 830, T, .05);
    S(this.music.gain, Game.state === 'title' ? .3 : live && v && this.station < STATIONS.length ? .42 : 0, .25);
    if (this.next < T) this.next = T + .05; while (this.next < T + .18) { this.beat(this.next, this.step++); this.next += 15 / (STATIONS[this.station] || STATIONS[0]).bpm; }
  },
  beat(T, n) {
    const s = STATIONS[Game.state === 'title' ? 0 : this.station]; if (!s) return; const k = n % 16, bar = Math.floor(n / 16), ch = s.prog[bar % 4], M = this.music, f = m => 440 * 2 ** ((m - 69) / 12), sec = Math.floor(bar / 8) % 4;
    if (sec !== 3 || bar % 8 > 3) { if (s.kick[k] === 'x') this.tone(125, 38, .22, .7, 'sine', T, M); if (s.snare[k] === 'x') { this.hiss(1900, .16, .32, 'bandpass', T, M); this.tone(210, 130, .09, .2, 'triangle', T, M); } }
    if (s.hat[k] === 'x') this.hiss(8200, .04, k % 4 ? .09 : .14, 'highpass', T, M);
    if (s.bass[k] === 'x') { const q = f(s.root - 12 + ch[0] + (k % 8 === 6 ? 12 : k === 10 ? 7 : 0)); this.tone(q, q, s.bpm < 90 ? .34 : .16, .34, s.bpm < 90 ? 'sine' : 'sawtooth', T, M); }
    if (k === 0 && !s.stab) for (const h of ch) this.tone(f(s.root + 12 + h), f(s.root + 12 + h), 240 / s.bpm * .95, .045, s.pad, T, M);
    if (s.stab && s.stab[k] === 'x') for (const h of ch) { this.tone(f(s.root + 24 + h), f(s.root + 24 + h), .13, .08, 'square', T, this.echo); }
    if (sec && k % 2 === 0 && Math.sin(n * 12.9898 + sec * 78.233) * 43758.5453 % 1 > 1 - s.lead * 1.3) { const h = ch[Math.abs(Math.floor(Math.sin(n * 3.7) * 9)) % ch.length] + 24 + (n % 5 === 0 ? 12 : 0); this.tone(f(s.root + h), f(s.root + h), .24, .06, s.leadW, T, this.echo); }
  }
};
