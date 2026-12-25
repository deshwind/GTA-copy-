'use strict';
// Six stations with their own songs, hosts, adverts and news. A station keeps running while nobody listens, so tuning in always lands in the middle of something.
const STATIONS = [
  { name: 'Saltwave', f: '88.4', tag: 'Sun-faded pop and soul', L: ['salt_id1', 'salt1', 'salt_a', 'salt2', 'salt_b', 'ad_kettle', 'salt3', 'salt_id2', 'news_a', 'salt_c', 'salt4', 'salt_d', 'ad_sard'] },
  { name: 'Dub Anchorage', f: '92.1', tag: 'Reggae and dub', L: ['dub_id1', 'dub1', 'dub_a', 'dub2', 'ad_skin', 'dub_b', 'dub3', 'dub_id2', 'dub_c', 'ad_mart', 'dub4', 'dub_d', 'news_b'] },
  { name: 'Rivet Radio', f: '96.6', tag: 'Punk, rock and noise', L: ['riv_id1', 'riv1', 'riv_a', 'riv2', 'ad_pickle', 'riv_id2', 'riv3', 'riv_b', 'riv4', 'riv_c', 'ad_arms', 'riv_d'] },
  { name: 'Night Ferry', f: '101.3', tag: 'Synths after dark', L: ['nit_id1', 'nit1', 'nit_a', 'nit2', 'nit_b', 'ad_club', 'nit3', 'nit_id2', 'nit_c', 'nit4', 'nit_d', 'ad_bank'] },
  { name: 'Block Party', f: '104.9', tag: 'Hip-hop', L: ['blk_id1', 'blk1', 'blk_a', 'ad_gann', 'blk2', 'blk_id2', 'blk_b', 'blk3', 'blk_c', 'ad_pickle', 'blk4', 'blk_d'] },
  { name: 'Harbour Talk', f: '107', tag: 'Talk, news and gulls', L: ['tal_id1', 'tal_gull', 'ad_mart', 'news_a', 'tal_kray', 'ad_kray', 'tal_ship', 'tal_id2', 'tal_doc', 'ad_sard', 'tal_lost', 'news_b', 'tal_queue', 'ad_arms'] }
];
// Songs and the acts that play them. All of it was made for this game.
const SONGS = {
  salt1: ['Slow Tide', 'Coral Vane'], salt2: ['Coast Road', 'The Long Ferry'], salt3: ['Till the Lamps Go Out', 'Velvet Kiosk'], salt4: ["You Can't Sell the Water", 'Abel Fathom'],
  dub1: ['Anchor Holding', 'Net Mender Sound'], dub2: ['Fog Signal Dub', 'Captain Lull'], dub3: ['Slow Morning', 'Kettle and Rain'], dub4: ['Run for the Ferry', 'The Late Crew'],
  riv1: ['Hold It Together', 'Forty Foot of Rust'], riv2: ['Red Line', 'Magda Volt'], riv3: ['The Devil Had to Wait', 'Sardine Jack'], riv4: ['Undertow Twang', 'The Breakwaters'],
  nit1: ['Night Ferry', 'Odile'], nit2: ['Mainland Lights', 'Pier Nine'], nit3: ['Low Light', 'Glasshouse'], nit4: ['Last Buoy', 'Pier Nine'],
  blk1: ['Rope Walk, Slow Talk', 'Miss Halyard'], blk2: ['Brass on the Hook', 'Lil Mooring'], blk3: ['Whole Street', 'Middle Market All-Stars'], blk4: ['Rain on Kettle Street', 'DJ Crates']
};
const Radio = {
  len: null, buf: new Map(), get: {}, cur: null, tok: 0, want: null, base: Math.random() * 4000, news: [], duck: 1, busy: false, vol: 1,
  init() { if (this.out || !Sound.ctx) return !!this.out; const c = Sound.ctx; this.out = c.createGain(); this.out.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); this.dk = c.createGain(); this.dk.connect(this.lp); this.lp.connect(this.pan); this.pan.connect(this.out); this.out.connect(Sound.master); GFX.script('assets/radio/list.js').then(() => { this.len = ASSETS.radio.d; delete ASSETS.radio; for (const s of STATIONS) { s.L = s.L.filter(k => this.len[k]); s.T = s.L.reduce((a, k) => a + this.len[k], 0); } }).catch(() => { this.len = {}; }); return true; },
  now: () => Sound.ctx.currentTime,
  playing() { const a = Sound.ctx && this.at(Sound.station, this.now()); return a && SONGS[a.id] ? `${SONGS[a.id][0]}, by ${SONGS[a.id][1]}` : ''; },
  // Which item a station is on, and how far in.
  at(i, t) { const s = STATIONS[i]; if (!s || !s.T) return null; let u = (t + this.base + i * 611) % s.T, k = 0; while (u >= this.len[s.L[k]]) { u -= this.len[s.L[k]]; k = (k + 1) % s.L.length; } return { id: s.L[k], u, next: s.L[(k + 1) % s.L.length] }; },
  // Only the item playing and the one after it are kept unpacked: a song takes a lot of memory once it is.
  load(id) { if (this.buf.has(id)) return Promise.resolve(this.buf.get(id)); return this.get[id] || (this.get[id] = GFX.script('assets/radio/' + id + '.js').then(async () => { const d = ASSETS['r_' + id].d; delete ASSETS['r_' + id]; const r = await fetch('data:application/octet-stream;base64,' + d).then(r => r.arrayBuffer()).catch(() => { const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }), b = await Sound.ctx.decodeAudioData(r); this.buf.set(id, b); while (this.buf.size > 4) { const k = [...this.buf.keys()].find(k => k !== id && !(this.cur && this.cur.id === k)); if (!k) break; this.buf.delete(k); } return b; }).catch(() => null).finally(() => { delete this.get[id]; })); },
  stop() { this.tok++; for (const k of ['cur', 'nxt']) { if (this[k]) { try { this[k].src.stop(); } catch (e) {} this[k] = null; } } },
  start(id, off, when, loop) { const c = Sound.ctx, b = this.buf.get(id), s = c.createBufferSource(); s.buffer = b; s.loop = !!loop; s.connect(this.dk); s.start(when, clamp(off, 0, b.duration - .01)); return { id, src: s, end: loop ? 1e12 : when + b.duration - off }; },
  // Tune to a station (0 to 5), or to one song that repeats, such as the music in a room.
  async tune(w) {
    if (w === this.want) return; this.want = w; this.stop(); const tok = this.tok; if (w === null || !this.len) { if (!this.len) this.want = undefined; return; }
    const loop = typeof w === 'string', a = loop ? { id: w } : this.at(w, this.now()); if (!a) return; if (!loop && Game.state === 'play' && Game.player.veh) Sound.hiss(2200, .5, .11, 'bandpass', 0, this.out);
    await this.load(a.id); if (tok !== this.tok || !this.buf.has(a.id)) return; if (loop) { this.cur = this.start(a.id, (this.now() + this.base) % this.buf.get(a.id).duration, this.now(), true); return; }
    const q = this.at(w, this.now()); if (q.id !== a.id) { this.want = undefined; return; } this.cur = this.start(q.id, q.u, this.now()); this.line(w, tok);
  },
  // Have the next item ready and start it on the very sample the last one ends.
  line(w, tok) { const s = STATIONS[w], i = s.L.indexOf(this.cur.id), n = s.L[(i + 1) % s.L.length], T = this.now(), wait = Math.max(0, this.cur.end - T - 14); setTimeout(async () => { if (tok !== this.tok) return; await this.load(n); if (tok !== this.tok || !this.buf.has(n)) return; const at = Math.max(this.now(), this.cur.end); this.nxt = this.start(n, 0, at); setTimeout(() => { if (tok !== this.tok) return; this.cur = this.nxt; this.nxt = null; this.line(w, tok); if (SONGS[n] && Game.state === 'play' && Game.player.veh) UI.radio(true); }, (at - this.now()) * 1000 + 40); }, wait * 1000); },
  get talking() { return this.cur && !/\d$/.test(this.cur.id) || this.cur && /^(news|ad)_/.test(this.cur.id); },
  /* ---------- the news breaks in when Juno has been busy ---------- */
  report(kind, at) { const d = districtAt(at.x, at.z), t = { gun: `Shots have been fired in ${d}.`, dead: `Someone has been killed in ${d}.`, boom: `There has been an explosion in ${d}.`, robbery: `There has been a robbery in ${d}.`, theft: `A car was stolen in ${d}.`, bank: 'Brasshook Savings Bank has been robbed.', shop: 'A corner shop has been robbed at gunpoint.', chase: `A chase is under way in ${d}.`, arrest: 'A woman has been arrested. She asked for a coffee.', heli: "The helicopter is up. Please don't wave at it." }[kind]; if (!t || this.news.some(n => n.t === t)) return; if (kind === 'arrest') this.news.length = 0; this.news.push({ t, kind, due: Game.time + rand(25, 60), rank: { arrest: 6, heli: 1, bank: 5, dead: 4, boom: 4, shop: 3, gun: 2, chase: 2, robbery: 2, theft: 1 }[kind] }); if (this.news.length > 2) { this.news.sort((a, b) => b.rank - a.rank); this.news.length = 2; } },
  async bulletin() { const n = this.news.splice(0), over = n.some(e => e.kind === 'arrest'), L = [pick(['We interrupt this programme.', 'This is Brasshook News, with a report just in.', 'Breaking news from the Brasshook newsroom.']), ...n.map(e => e.t), ...(over ? [] : [Heat.level > 2 ? 'The suspect is thought to be armed, and in a bad mood.' : pick(['The Harbour Watch is looking for a woman in her thirties, with dark hair.', 'Witnesses describe a woman who seemed to be in no hurry at all.', 'One witness said, and I quote, nice jacket.']), Heat.level ? pick(['Officers say they are closing in. They said that last time.', 'The public are asked to stay indoors, and to stop filming.']) : pick(['The suspect got away. Officers are said to be embarrassed.', 'The Harbour Watch says it has no leads, and would like some.'])]), pick(['Back to your programme.', "That's all we know, and more than we should.", "We'll bring you more as we have it."])]; this.busy = true; this.duck = .1; const T = this.now(); [0, .16, .32].forEach((d, i) => Sound.tone(660 + i * 110, 660 + i * 110, .14, .13, 'triangle', T + d + .3, this.lp)); await new Promise(r => setTimeout(r, 900)); const id = ++this.nid || (this.nid = 1), r = this.want === null ? null : await Speech.run('bm_daniel', L.join(' '), this.lp, 1.02, Speech.seq); setTimeout(() => { this.duck = 1; this.busy = false; }, r ? r.d * 1000 + 250 : 50); },
  /* ---------- where the music comes from ---------- */
  frame(dt) {
    if (!this.init() || !this.len) return; const P = Game.player, v = P.veh, S = Game.state, T = this.now(); let w = null, g = 0, f = 18000, x = 0;
    if (S === 'title') { w = 'title'; g = .5; } else if (S !== 'menu') {
      if (v && !v.dead && !v.noRadio && v.kind !== 'heli' && Sound.station < STATIONS.length) { w = Sound.station; g = .5; f = v.kind === 'boat' || v.kind === 'bike' ? 5200 : Game.camera.position.distanceTo(v.pos) < 3 ? 18000 : 9000; this.left = v; this.lt = T; }
      else if (this.left && !this.left.gone && !this.left.dead && T - this.lt < 90 && Sound.station < STATIONS.length && !this.club) { const q = this.left.pos, d = q.distanceTo(Game.camera.position); if (d < 32) { w = Sound.station; g = .34 * clamp(1 - d / 32, 0, 1) ** 1.5; f = 850; x = this.side(q.x, q.z); } else this.left = null; } // Still playing in the car you just left.
      const R = Venue.sound && Venue.sound(); if (R && !v) { w = R.id; g = R.g; f = R.f; x = R.x || 0; }
      if (S === 'pause') g *= .35;
    }
    if (Speech.told && Speech.live.length + 1 && UI.lineT > 0) g *= .5; this.tune(w); this.dk.gain.setTargetAtTime(this.duck, T, .12); this.out.gain.setTargetAtTime(g * this.vol, T, w === null ? .15 : .25); this.lp.frequency.setTargetAtTime(f, T, .12); if (this.pan.pan) this.pan.pan.setTargetAtTime(x, T, .1);
    if (this.news.length && !this.busy && typeof w === 'number' && v && this.cur && Game.time > this.news[0].due && !UI.lines.length && UI.lineT <= 0) this.bulletin(); if (this.news.length && Game.time > this.news[0].due + 240) this.news.length = 0;
  },
  side(x, z) { const c = Game.camera.position, a = Math.atan2(x - c.x, z - c.z) - Game.camYaw; return clamp(-Math.sin(a) * .7, -.7, .7); }
};
