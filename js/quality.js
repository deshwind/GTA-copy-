'use strict';
// Picture settings: presets for any computer, each part adjustable, and an automatic mode that steps down when the game runs slowly.
const Look = {
  names: ['potato', 'low', 'medium', 'high', 'ultra'], mode: 'auto', step: 3, fps: false, t: 0, slow: 0,
  presets: { potato: { res: 50, view: 0, shadow: 0, plant: 0, crowd: 0, fx: 0, tex: 0 }, low: { res: 70, view: 1, shadow: 1, plant: 1, crowd: 1, fx: 1, tex: 0 }, medium: { res: 75, view: 2, shadow: 2, plant: 2, crowd: 2, fx: 2, tex: 1 }, high: { res: 90, view: 3, shadow: 3, plant: 3, crowd: 3, fx: 3, tex: 2 }, ultra: { res: 100, view: 4, shadow: 4, plant: 3, crowd: 4, fx: 3, tex: 2 } },
  q: { res: 100, view: 3, shadow: 3, plant: 3, crowd: 3, fx: 3, tex: 1 }, gl: 1, blur: true, sky: 'auto', weather(now) { Weather.mode = this.sky === 'auto' ? 'auto' : 'hold'; if (this.sky !== 'auto') Weather.set(this.sky, now); },
  max: { view: 4, shadow: 4, plant: 3, crowd: 4, fx: 3, tex: 2 },
  parts: [['res', 'Resolution'], ['view', 'Detail distance', ['Shortest', 'Short', 'Medium', 'Far', 'Furthest']], ['shadow', 'Shadows', ['Off', 'Low', 'Medium', 'High', 'Ultra']], ['plant', 'Trees and grass', ['Fewest', 'Few', 'Medium', 'Full']], ['crowd', 'People and traffic', ['Quiet', 'Light', 'Medium', 'Busy', 'Packed']], ['fx', 'Light effects', ['Off', 'Glow only', 'Standard', 'Cinematic']], ['tex', 'Surface detail', ['Simple', 'Rich', 'Rich and sharp']]],
  t_: { kit: [20, 36, 60, 118, 165], prop: [.32, .5, .72, 1, 1], face: [2.5, 5, 9, 15, 22], map: [512, 1024, 2048, 2048, 3072], cas: [0, 1, 1, 3, 3], dome: [512, 768, 1024, 1024, 1536], grass: [0, 2600, 9000, 26000], people: [8, 14, 24, 34, 44], fill: [6, 11, 18, 24, 32], cars: [7, 11, 15, 20, 26], idle: [3, 5, 12, 26, 42], rim: [16, 32, 60, 90, 150] },
  of(k, p) { return this.t_[k][this.q[p]]; },
  chip() { const g = Game.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; },
  // Which preset a graphics chip can be expected to carry.
  guess() { const c = this.chip(); this.intel = /Intel|UHD|Iris/i.test(c) && !/Arc/i.test(c); if (/SwiftShader|Basic Render|llvmpipe/i.test(c)) return 0; if (/Mali|Adreno|PowerVR/i.test(c) || Input.touch) return 1; if (/Iris|Radeon\(TM\) Graphics|Vega/i.test(c)) return 2; return this.intel ? 1 : 3; },
  load() { this.step = this.guess(); try { const s = JSON.parse(localStorage.getItem('brasshook-look')); if (s) { this.fps = !!s.fps; this.blur = s.blur !== false; if (Weather.kinds[s.sky]) { this.sky = s.sky; this.weather(true); } if (this.presets[s.mode]) this.mode = s.mode; else if (s.mode === 'custom' && s.q) { this.mode = 'custom'; for (const k in this.max) this.q[k] = clamp(s.q[k] | 0, 0, this.max[k]); this.q.res = clamp(+s.q.res || 100, 30, 150); } } } catch (e) {} this.apply(); },
  save() { try { localStorage.setItem('brasshook-look', JSON.stringify({ mode: this.mode, q: this.q, fps: this.fps, blur: this.blur, sky: this.sky })); } catch (e) {} },
  set(mode) { this.mode = mode; if (mode === 'auto') this.step = this.guess(); this.apply(); this.save(); },
  tweak(k, v) { this.mode = 'custom'; this.q[k] = v; this.apply(); this.save(); },
  apply() {
    if (this.mode !== 'custom') this.q = { ...this.presets[this.mode === 'auto' ? this.names[this.step] : this.mode] }; const q = this.q, n = this.of('map', 'shadow'); Kit.far = this.of('kit', 'view'); Props.range = this.of('prop', 'view'); for (const L of W.suns) { const s = L.shadow; L.castShadow = q.shadow > 0; if (s.mapSize.x !== n) { s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } } } W.cut = true; Sky.size(this.of('dome', 'view')); Probe.live = q.fx > 1; GFX.rich(q.tex > 0); GFX.wantHD(q.tex > 1); Game.renderer.shadowMap.needsUpdate = true; this.t = performance.now(); this.slow = 0; const r = q.res / 100 * clamp(devicePixelRatio || 1, 1, 1.5); if (r !== Game.ratio || !GFX.w || GFX.lv !== q.fx) { Game.ratio = r; Game.resize(); }
  },
  // Automatic mode: if the picture stays slow for a few seconds, go down one preset.
  watch(raw) { if (this.mode !== 'auto' || this.step === 0 || Game.state !== 'play' || document.hidden || performance.now() - this.t < 5000) return; this.slow = Game.fps < 36 ? this.slow + raw : 0; if (this.slow > 3) { this.step--; this.apply(); UI.toast('Picture set to ' + cap(this.names[this.step]), 'This keeps the game smooth. Change it under Graphics.'); } }
};
