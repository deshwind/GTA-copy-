'use strict';
// Spoken words. Every written line is recorded sentence by sentence in several voices; a line is spoken by playing its sentences in a row.
// Anything that was never recorded (Claude's own replies) falls back to the computer's built-in voice.
const Speech = {
  // How people really say it: I am -> I'm, do not -> don't. The same rules shape the subtitles and the recordings.
  RULES: [[/\b([Dd])o not\b/g, "$1on't"], [/\b([Dd])oes not\b/g, "$1oesn't"], [/\b([Dd])id not\b/g, "$1idn't"], [/\b([Ii])s not\b/g, "$1sn't"], [/\b([Aa])re not\b/g, "$1ren't"], [/\b([Ww])as not\b/g, "$1asn't"], [/\b([Ww])ill not\b/g, "$1on't"], [/\b([Ww])ould not\b/g, "$1ouldn't"], [/\b([Cc])ould not\b/g, "$1ouldn't"], [/\b([Ss])hould not\b/g, "$1houldn't"], [/\b([Cc])an ?not\b/g, "$1an't"], [/\b([Hh])ave not\b/g, "$1aven't"], [/\b([Hh])as not\b/g, "$1asn't"],
    [/(?<!than )\bI am\b(?! ?[.,!?]|$)/g, "I'm"], [/\b([Yy])ou are\b(?! ?[.,!?]|$)/g, "$1ou're"], [/\b([Tt])hey are\b(?! ?[.,!?]| both|$)/g, "$1hey're"], [/\b([Ww])e are\b(?! ?[.,!?]|$)/g, "$1e're"], [/\b([Ii])t is\b(?! ?[.,!?]|$)/g, "$1t's"], [/\b([Tt])hat is\b(?! ?[.,!?]|$)/g, "$1hat's"], [/\b([Ww])hat is\b(?! ?[.,!?]| it\b|$)/g, "$1hat's"], [/\b([Tt])here is\b(?! ?[.,!?]| none|$)/g, "$1here's"], [/\b([Ss])he is\b(?! ?[.,!?]|$)/g, "$1he's"],
    [/\bI have (?=been|got|not|only|taken|stood|started|eaten|walked|forgotten|seen|heard|had)/g, "I've "], [/\b([Yy])ou have (?=been|got|not|seen|heard|had)/g, "$1ou've "], [/\bI will\b(?! ?[.,!?]|$)/g, "I'll"], [/\b([Yy])ou will\b(?! ?[.,!?]|$)/g, "$1ou'll"], [/\b([Tt])hey will\b(?! ?[.,!?]|$)/g, "$1hey'll"], [/\b([Ww])e will\b(?! ?[.,!?]|$)/g, "$1e'll"], [/\bI would\b(?! ?[.,!?]|n't|$)/g, "I'd"], [/\b([Yy])ou would\b(?! ?[.,!?]|n't|$)/g, "$1ou'd"], [/\b([Ll])et us\b/g, "$1et's"]],
  natural(t) { for (const [a, b] of this.RULES) t = t.replace(a, b); return t; },
  parts(t) { return String(t).split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => /[a-z0-9]/i.test(s)); },
  key(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ''); },
  // ---------- playing ----------
  F: ['bf_emma', 'bf_isabella', 'af_bella', 'af_sarah'], M: ['bm_george', 'bm_lewis', 'am_michael', 'am_eric'], CAST: { Juno: 'af_heart', Marguerite: 'bf_alice', Dobbs: 'bm_fable', Pell: 'am_puck', Dispatch: 'af_kore', Radio: 'bm_daniel' },
  bank: {}, wait: {}, cache: new Map(), live: [], n: 0, hold: 0, vol: 1, miss: new Set(), seq: 0,
  // The recordings of one voice, fetched the first time somebody needs it.
  need(v) { if (this.bank[v]) return Promise.resolve(this.bank[v]); return this.wait[v] || (this.wait[v] = GFX.script('assets/voice/' + v + '.js').then(() => { const a = ASSETS['vo_' + v]; delete ASSETS['vo_' + v]; return this.bank[v] = a; }).catch(() => null)); },
  warm() { const L = ['af_heart', ...this.F, ...this.M, 'af_kore', 'am_fenrir', 'am_onyx', 'af_nova']; let i = 0; const go = () => { if (i < L.length) this.need(L[i++]).then(() => setTimeout(go, 900)); }; setTimeout(go, 1200); },
  async clip(v, k) {
    const id = v + k, C = this.cache; if (C.has(id)) { const b = C.get(id); C.delete(id); C.set(id, b); return b; } const B = await this.need(v), e = B && B.i[k]; if (!e) return null;
    const s = atob(B.d.substr(e[0] / 3 * 4, Math.ceil(e[1] / 3) * 4)), u = new Uint8Array(e[1]); for (let i = 0; i < e[1]; i++) u[i] = s.charCodeAt(i); let b = null; try { b = await Sound.ctx.decodeAudioData(u.buffer); } catch (x) { return null; }
    const d = b.getChannelData(0), h = Math.floor(b.sampleRate / 50), E = b.env = new Uint8Array(Math.ceil(d.length / h)); for (let i = 0; i < E.length; i++) { let m = 0; for (let j = i * h, z = Math.min(d.length, j + h); j < z; j += 3) m = Math.max(m, Math.abs(d[j])); E[i] = Math.min(255, m * 520); }
    C.set(id, b); if (C.size > 90) C.delete(C.keys().next().value); return b;
  },
  // Who sounds like what: everyone keeps one voice, a touch higher or lower than the next person's.
  voice(h, loud) { if (h.vo) return h.vo; const J = Game.player && Game.player.ped && Game.player.ped.h === h, f = h.c.fem; return h.vo = J ? { v: 'af_heart', r: 1 } : loud === 'watch' ? { v: f ? 'af_nova' : pick(['am_fenrir', 'am_onyx']), r: rand(.97, 1.05) } : { v: pick(f ? this.F : this.M), r: rand(.94, 1.06) }; },
  nodes() {
    const c = Sound.ctx; if (!c || this.out) return !!c; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.out = G(this.vol * 1.15, Sound.master);
    const n = Math.floor(c.sampleRate * .42), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 6.5) * (i < 200 ? i / 200 : 1); } const cv = c.createConvolver(), lp = c.createBiquadFilter(); cv.buffer = ir; lp.type = 'lowpass'; lp.frequency.value = 2600; this.room = G(0, cv); cv.connect(lp); lp.connect(this.out);
    const hp = c.createBiquadFilter(), l2 = c.createBiquadFilter(), ws = c.createWaveShaper(), q = new Float32Array(257); hp.type = 'highpass'; hp.frequency.value = 420; l2.type = 'lowpass'; l2.frequency.value = 2900; for (let i = 0; i < 257; i++) q[i] = Math.tanh((i / 128 - 1) * 3.2) * .62; ws.curve = q; this.phone = hp; hp.connect(ws); ws.connect(l2); l2.connect(G(.8, this.out)); this.flat = G(.95, this.out); return true;
  },
  // Put the sentences of a line one after another. Returns { d: how long it takes, src, end }, or null when it was never recorded.
  async run(v, text, to, rate, id, h) {
    const P = this.parts(this.natural(text)), L = await Promise.all(P.map(p => this.clip(v, this.key(p)))); L.forEach((b, i) => { if (!b && this.bank[v]) this.miss.add(v + ': ' + P[i]); }); if (h ? h.vid !== id : this.seq !== id) return null; const ok = L.filter(Boolean).length; if (!ok || ok < P.length * .6) return null;
    const c = Sound.ctx; let t = Math.max(c.currentTime + .03, h && Game.talk && h !== Game.player.ped.h ? this.hold : 0); const t0 = t, S = [], T = []; L.forEach((b, i) => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(to); s.start(t); S.push(s); T.push({ a: t, d: b.duration / rate, e: b.env, s: P[i].toLowerCase().replace(/[^a-z ,.!?]/g, '') }); t += b.duration / rate + .1; });
    if (h) { h.sp = { T, i: 0 }; h.src = S; } return { d: t - t0, src: S, end: t };
  },
  // Somebody in the world speaks. Louder voices carry further; walls and distance take the edge off. Resolves to seconds.
  async say(h, text, loud) {
    const id = h.vid = ++this.n; this.stop(h); if (!this.vol || Game.state !== 'play' || !this.nodes()) return 0; const m = h.mesh.matrixWorld.elements, cam = Game.camera.position, d = Math.hypot(m[12] - cam.x, m[13] - cam.y, m[14] - cam.z); if (d > (loud ? 75 : 24)) return 0; if (this.live.length > 5 && !loud && d > 6) return 0;
    const c = Sound.ctx, vo = this.voice(h, loud), pan = c.createPanner(), lp = c.createBiquadFilter(), g = c.createGain(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = loud ? 6 : 3.2; pan.rolloffFactor = loud ? 1.1 : 1.35; lp.type = 'lowpass'; lp.frequency.value = 9000; g.gain.value = loud ? 1.25 : 1; lp.connect(g); g.connect(pan); pan.connect(this.out); pan.connect(this.room);
    const e = { h, pan, lp, end: 1e9 }; this.place(e, 0); const r = await this.run(vo.v, text, lp, vo.r * (loud ? 1.03 : 1), id, h); if (!r) { pan.disconnect(); return h.vid === id ? this.robot(h, text) : 0; } e.end = r.end + .5; if (h === Game.player.ped.h) this.hold = r.end + .12; this.live.push(e); return r.d;
  },
  place(e, dt) { const m = e.h.mesh.matrixWorld.elements, p = e.pan, y = m[13] + 1.55, cam = Game.camera.position, T = Sound.ctx.currentTime; if (p.positionX) { if (dt) { p.positionX.setTargetAtTime(m[12], T, .03); p.positionY.setTargetAtTime(y, T, .03); p.positionZ.setTargetAtTime(m[14], T, .03); } else { p.positionX.value = m[12]; p.positionY.value = y; p.positionZ.value = m[14]; } } else p.setPosition(m[12], y, m[14]); const d = Math.hypot(m[12] - cam.x, m[14] - cam.z), wall = !!Venue.at({ x: m[12], y: m[13], z: m[14] }) !== Venue.cam > .5; e.lp.frequency.setTargetAtTime(wall ? 700 : 9500 * Math.exp(-d / 34) + 900, T, .08); },
  // Somebody on the phone or the radio, or Juno's own remarks during a job.
  async tell(who, text) { const v = this.CAST[who]; if (!v || !this.vol || !this.nodes()) return 0; this.cut(); const id = ++this.seq; let r; if (who === 'Juno') { const h = Game.player.ped.h; this.stop(h); r = await this.run(v, text, this.flat, 1, h.vid = ++this.n, h); } else r = await this.run(v, text, who === 'Dispatch' || who === 'Radio' ? this.phone : this.flat, 1, id); if (!r) return 0; this.told = r.src; if (who === 'Dispatch') Sound.hiss(3100, .12, .1, 'bandpass', r.end); return r.d; },
  cut() { for (const s of this.told || []) try { s.stop(); } catch (e) {} this.told = null; },
  stop(h) { if (h.src) { for (const s of h.src) try { s.stop(); } catch (e) {} h.src = null; } },
  // The computer's own voice, for replies nobody could have recorded. Only voices installed on this machine are used, so no text leaves it.
  robot(h, text) { const S = window.speechSynthesis; if (!S || !Game.talk || h === Game.player.ped.h) return 0; const f = h.c.fem, V = S.getVoices().filter(v => v.localService && /^en/i.test(v.lang)), W = /zira|hazel|susan|female|samantha|sonia|aria|libby|jenny|karen|moira/i, v = V.find(v => W.test(v.name) === f) || V[0]; if (!v) return 0; S.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.pitch = f ? 1.05 : .9; u.volume = clamp(Sound.vol * this.vol * 1.2, 0, 1); S.speak(u); return text.length * .06; },
  frame(dt) {
    const c = Sound.ctx; if (!c || !this.out) return; const cam = Game.camera, l = c.listener, T = c.currentTime, f = this.fw || (this.fw = new V3()), q = cam.position; cam.getWorldDirection(f);
    if (l.positionX) { l.positionX.setTargetAtTime(q.x, T, .02); l.positionY.setTargetAtTime(q.y, T, .02); l.positionZ.setTargetAtTime(q.z, T, .02); l.forwardX.setTargetAtTime(f.x, T, .02); l.forwardY.setTargetAtTime(f.y, T, .02); l.forwardZ.setTargetAtTime(f.z, T, .02); } else { l.setPosition(q.x, q.y, q.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    this.room.gain.setTargetAtTime(Venue.cam > .5 ? .34 : .035, T, .2); for (let i = this.live.length - 1; i >= 0; i--) { const e = this.live[i]; if (T > e.end || !e.h.src) { e.pan.disconnect(); this.live.splice(i, 1); } else this.place(e, dt); }
  },
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v * 1.15; }
};
if (typeof module !== 'undefined') module.exports = Speech;
