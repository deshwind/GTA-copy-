'use strict';
// Gets everything ready before play. Looks at each kind of place once behind the loading screen, so no effect has to be built in the middle of a drive,
// then unpacks the people's pictures in the background, one at a time.
const Warm = {
  frame: () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 80); }),
  // Shaders take longest. A stand-in renderer that draws nothing works out the text of every one, and the graphics driver
  // then builds them all side by side; the real renderer finds them finished.
  async ahead(say) {
    const R = Game.renderer, gl = R.getContext(), par = gl.getExtension('KHR_parallel_shader_compile'), list = [], seen = new Set(); if (!par) return; const real = /^(getParameter|getExtension|getSupportedExtensions|getShaderPrecisionFormat|getContextAttributes|isContextLost)$/, cv = document.createElement('canvas');
    const own = { canvas: cv, createProgram: () => ({ s: [], b: [] }), shaderSource: (o, t) => { o.t = t; }, attachShader: (p, o) => { p.s.push(o.t); }, bindAttribLocation: (p, i, n) => { p.b.push([i, n]); }, linkProgram: p => { const k = p.s.join(''); if (!seen.has(k)) { seen.add(k); list.push(p); } }, getShaderInfoLog: () => '', getProgramInfoLog: () => '', getProgramParameter: (p, q) => q === gl.LINK_STATUS ? true : 0, checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE };
    const fake = new Proxy({}, { getPrototypeOf: () => Object.getPrototypeOf(gl), get(_, k) { if (k in own) return own[k]; const v = gl[k]; return typeof v !== 'function' ? v : real.test(k) ? v.bind(gl) : String(k).startsWith('create') ? () => ({}) : () => null; } });
    try { const r = new THREE.WebGLRenderer({ canvas: cv, context: fake }); r.outputEncoding = R.outputEncoding; r.toneMapping = R.toneMapping; r.shadowMap.enabled = R.shadowMap.enabled; r.shadowMap.type = R.shadowMap.type; r.compile(Game.scene, Game.camera); } catch (e) { console.warn('warm', e); return; }
    this.t = [performance.now()]; const P = list.map(p => { const g = gl.createProgram(); p.s.forEach((t, i) => { const o = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(o, t); gl.compileShader(o); gl.attachShader(g, o); }); for (const [i, n] of p.b) gl.bindAttribLocation(g, i, n); gl.linkProgram(g); return g; }); gl.flush(); this.kept = P; this.count = P.length;
    for (const t0 = performance.now(); performance.now() - t0 < 60000;) { const n = P.filter(g => gl.getProgramParameter(g, par.COMPLETION_STATUS_KHR)).length; say && say(n, P.length); if (n === P.length) break; await this.frame(); }
    this.t.push(performance.now());
  },
  async run(say, tell) {
    const G = Game, C = G.camera, big = Look.q.view > 1, keep = [W.hour, C.position.clone(), C.quaternion.clone(), G.focus.clone(), { ...Weather }];
    if (Look.q.view > 2) for (const id of CAST) { if (!Cast[id].close) Cast[id].close = closeMesh(Cast[id], true); if (id[1] % 3 === 0) await this.frame(); }
    const caf = Venue.mart1.door, S = [[18, 226, 3.1, 16], [35, -9, 1.57, 16.3], [caf.x, caf.z - 5, 3.14, 12], [35, -9, 1.57, 21.5, 'rain'], [Venue.bank.door.x, Venue.bank.z - 2.5, 3.14, 12], [Venue.club.x - 1, Venue.club.z - 5, 3.14, 21], [60, 330, .3, 10], [-420, -60, 1.2, 9]].concat(big ? [[-105, -140, .35, 15], [-172, -147, 1.45, 9.5], [-352, -205, -1.2, 10], [330, 120, 2.2, 14], [-3.5, 120, 3.14, 18.4]] : []);
    const folk = ['f1', 'm1', 'm10', 'f5'].map(id => { const p = new Ped(0, 0, 'civ', { id, dye: id === 'm10' ? 0 : -1, size: 1 }); p.state = 'wait'; return p; }), cars = ['coupe', 'sport', 'police', 'bus', 'bike'].map(t => { const v = new Vehicle(t, 0, 0, 0); v.mission = true; return v; });
    folk.forEach(p => { Crowd.built = false; p.h.lod(1); p.h.flock(true); }); const near = Crowd.near; Bits.K.can.m.count = 1; Game.scene.updateMatrixWorld(); await this.ahead(tell);
    for (let i = 0; i < S.length; i++) {
      const [x, z, yaw, h, wx] = S[i], y = groundAt(x, z, i === 2 || i === 4 || i === 5 ? 4.8 : 20), fx = Math.sin(yaw), fz = Math.cos(yaw); say && say(i + 1, S.length); W.hour = h; Weather.set(wx || 'clear', true); C.position.set(x, y + 1.7, z); C.lookAt(x + fx * 10, y + 1.2, z + fz * 10); C.updateMatrixWorld(); G.focus.set(x, y, z);
      folk.forEach((p, k) => { p.pos.set(x + fx * 3 + fz * (k - 1.5), y, z + fz * 3 - fx * (k - 1.5)); p.vel.set(0, 0, 0); p.yaw = yaw + 3; p.animate(.016); }); cars.forEach((v, k) => { const a = 9 + k * 5; v.driver = i % 2 ? 'ai' : null; v.siren = v.type === 'police' && i % 2 === 1; v.pos.set(x + fx * a + fz * (k % 2 ? 4 : -4), y, z + fz * a - fx * (k % 2 ? 4 : -4)); v.yaw = yaw + 1; v.sync(); });
      if (i === 1) { for (const k in Bits.K) Bits.drop(k, x + fx * 2, y + 1, z + fz * 2, 0, 0, 0); Marks.put(C.position.clone(), new V3(fx * .5, -.8, fz * .5).normalize(), 2); FX.boom(x + fx * 30, y, z + fz * 30); FX.splash(x + fx * 6, z + fz * 6); FX.mark({ x: x + fx * 4, y, z: z + fz * 4 }, { x: x + fx * 5, y, z: z + fz * 5 }, .1); FX.tracer(new V3(x + fx * 4, y + 1, z + fz * 4), new V3(x + fx * 9, y + 1, z + fz * 9)); }
      for (let k = 0; k < 2; k++) { FX.update(.016); G.shake = 0; Crowd.near = k ? near : .01; G.draw(.016); } await this.frame();
    }
    for (const p of folk) p.remove(); for (const v of cars) v.remove(); Bits.live.length = 0; for (const k in Bits.K) { Bits.K[k].L.fill(null); Bits.K[k].i = 0; Bits.K[k].m.count = 0; } Marks.n = 0; Marks.m.count = 0; FX.L.fill(null); FX.S.fill(0); FX.C.fill(0); FX.KP.fill(0); FX.TP.fill(0); G.shake = 0;
    Crowd.near = near; W.hour = keep[0]; C.position.copy(keep[1]); C.quaternion.copy(keep[2]); G.focus.copy(keep[3]); Object.assign(Weather, keep[4]); skyH = -9; Sky.ready = false; Probe.now = true; GFX.cut = true; W.cut = true; this.pics(); if (this.kept) { const gl = G.renderer.getContext(); this.kept.forEach(p => gl.deleteProgram(p)); this.kept = null; }
  },
  async pics() {
    if (!window.createImageBitmap) return; const R = Game.renderer; for (const id of CAST) for (const k of ['tm', 'tn', 'th']) {
      const t = Cast[id][k]; if (!t || !t.image || !t.image.src || R.properties.get(t).__version === t.version) continue;
      try { const s = t.image.src, b = await createImageBitmap(new Blob([unb64(s.slice(s.indexOf(',') + 1), Uint8Array)], { type: s.slice(5, s.indexOf(';')) }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await this.frame(); if (R.properties.get(t).__version !== t.version) { t.image = b; t.flipY = false; R.initTexture(t); } b.close(); } catch (e) { return; } await this.frame(); await this.frame();
    }
  }
};
