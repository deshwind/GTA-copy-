'use strict';
// Scanned, skinned people driven by motion capture, with aiming, sitting, swimming and falling layered on top.
const Cast = {}, Clips = {}; const Q = THREE.Quaternion;
const FEM = id => id[0] === 'f' || ['juno', 'swat', 'nurse', 'chef'].includes(id);
// Full-size skin and cloth for whoever stands close. Read in small strips so nothing stutters, kept for the last few people met.
const Skins = {
  max: 9, have: new Map(), busy: false, best: null, off: false,
  make(w, h, srgb) {
    const R = Game.renderer, gl = R.getContext(), T = gl.TEXTURE_2D, F = GFX.hd.ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, t = new THREE.Texture(), p = R.properties.get(t), x = gl.createTexture(), an = gl.getExtension('EXT_texture_filter_anisotropic'), n = Math.log2(w) + 1; p.__webglTexture = x; p.__webglInit = true; t.version = 0; t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
    R.state.bindTexture(T, x); gl.texStorage2D(T, n, F, w, h); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    t.strip = (y, hh, d) => { R.state.bindTexture(T, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.compressedTexSubImage2D(T, 0, 0, y, w, hh, F, d); };
    t.mips = (d, m) => { R.state.bindTexture(T, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (let o = 0; m < n; m++) { const a = Math.max(1, w >> m), b = Math.max(1, h >> m), z = Math.ceil(a / 4) * Math.ceil(b / 4) * 16; gl.compressedTexSubImage2D(T, m, 0, 0, a, b, F, d.subarray(o, o + z)); o += z; } };
    t.kill = () => { gl.deleteTexture(x); R.properties.remove(t); }; return t;
  },
  put(id, t, n) { for (const k in Cast[id].looks) for (const m of [].concat(Cast[id].looks[k].near, Cast[id].looks[k].far).filter(m => m.normalMap)) { m.map = t; m.normalMap = n; } },
  want(id, d) { if (GFX.hd.state !== 2 || this.off) return; const h = this.have.get(id); if (h) { h.at = Game.time; return; } if (!this.busy && (!this.best || d < this.best[1])) this.best = [id, d]; },
  tick() { if (GFX.hd.state !== 2) { if (this.have.size && !this.busy) this.clear(); return; } if (this.busy || !this.best) return; const id = this.best[0]; this.best = null; this.load(id); },
  drop(id) { const h = this.have.get(id), c = Cast[id]; this.put(id, c.tm, c.tn); this.have.delete(id); h.t.kill(); h.n.kill(); }, clear() { for (const id of [...this.have.keys()]) this.drop(id); },
  async load(id) {
    this.busy = true; const next = () => new Promise(r => requestAnimationFrame(r)), take = async f => { await GFX.script('hd/' + f + '.js'); const d = ASSETS[f]; delete ASSETS[f]; await next(); return d; }; let t, n;
    try {
      if (this.have.size >= this.max) { let old = null; for (const [k, h] of this.have) if (k !== 'juno' && (!old || h.at < old[1])) old = [k, h.at]; if (Game.time - old[1] < 2) { this.busy = false; return; } this.drop(old[0]); }
      t = this.make(4096, 2048, true); n = this.make(2048, 1024, false); for (let i = 0; i < 4; i++) t.strip(i * 512, 512, GFX.bytes((await take(`p_${id}_${i}`)).d)); const m = await take(`p_${id}_m`); t.mips(GFX.bytes(m.c), 1); await next(); n.mips(GFX.bytes(m.n), 0); await next(); this.have.set(id, { t, n, at: Game.time }); this.put(id, t, n);
    } catch (e) { this.off = true; t && t.kill(); n && n.kill(); } this.busy = false;
  }
};
// Skin, cloth and hair. Bakes shading, lets light bleed through skin, and can re-dye clothes.
function bodyMaterials(id, dye, face) {
  const hd = Skins.have.get(id), nm = hd ? hd.n : Cast[id].tn, o = { skinning: true, morphTargets: face, morphNormals: false }, skin = new THREE.MeshStandardMaterial({ ...o, map: hd ? hd.t : Cast[id].tm, normalMap: nm, roughness: .72, metalness: 0, envMapIntensity: .9 }), M = [skin]; skin.normalScale.set(1.1, 1.1);
  if (Cast[id].th) M.push(new THREE.MeshStandardMaterial({ ...o, map: Cast[id].th, alphaTest: .62, side: THREE.DoubleSide, roughness: .55 }), new THREE.MeshStandardMaterial({ ...o, map: Cast[id].th, alphaTest: .03, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .55 }));
  M.forEach((m, k) => {
    m.onBeforeCompile = s => {
      s.uniforms.dye = { value: dye || new THREE.Vector4(0, 0, 0, 0) }; s.uniforms.nrmA = GFX.U.nrmA;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float vao,vey;varying float vAo,vEy;varying float vDi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=vao;vEy=vey;').replace('#include <project_vertex>', '#include <project_vertex>\nvDi=-mvPosition.z;').replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0].z-=.0014;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray nrmA;uniform vec4 dye;varying float vAo,vEy;varying float vDi;float sk=0.;');
      if (k) { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(.35,1.,vAo);'); return; }
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        {vec3 c=diffuseColor.rgb;float q=c.r/max(c.g,.002);sk=smoothstep(1.12,1.5,q)*smoothstep(.02,.07,c.r)*(vUv.x>.5?1.:step(c.b,c.g)*(1.-smoothstep(3.2,4.5,q)));sk*=1.-vEy;{float l=dot(c,vec3(.3,.59,.11));diffuseColor.rgb=mix(c,mix(vec3(l)*vec3(1.1,.98,.9),c,.6)*1.06,sk);}if(vUv.x<.5&&dye.a>0.){float l=dot(c,vec3(.3,.55,.15));diffuseColor.rgb=mix(c,dye.rgb*l*3.2,dye.a*(1.-sk));}
        diffuseColor.rgb*=mix(vec3(1.),pow(vec3(max(vAo,.05)),mix(vec3(1.),vec3(.88,1.02,1.06),sk)),.92*(1.-.6*vEy));}`)
        .replace('#include <roughnessmap_fragment>', 'vec4 nTex=texture2D(normalMap,vUv);float roughnessFactor=mix(max(.5,nTex.b),clamp(nTex.b,.3,.62),sk);roughnessFactor=mix(roughnessFactor,.07,vEy);')
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN;mapN.xy=nTex.xy*2.-1.;mapN.xy*=1.-vEy;float nr=(1.-smoothstep(2.5,7.,vDi))*(1.-vEy);if(nr>0.){vec2 g=texture(nrmA,vec3(vUv*(vUv.x>.5?vec2(26.,13.):vec2(64.,32.)),vUv.x>.5?2.:3.)).xy-.5;mapN.xy+=g*nr*mix(.34,.2,sk);}mapN.z=sqrt(max(.01,1.-dot(mapN.xy,mapN.xy)));'))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {float nl=dot(normal,directionalLights[0].direction),w=clamp((nl+.42)/1.42,0.,1.)-clamp(nl,0.,1.);reflectedLight.directDiffuse+=sk*vAo*diffuseColor.rgb*directionalLights[0].color*max(w,0.)*vec3(.115,.075,.06);}
        #endif
        reflectedLight.indirectDiffuse*=1.45;`);
    Venue.light(s); }; m.customProgramCacheKey = () => 'body' + (k ? 1 : 0);
  }); return M;
}
const DYES = { f5: [[.42, .12, .16], [.13, .3, .24], [.5, .44, .34]], f7: [[.3, .1, .12], [.36, .34, .3], [.08, .14, .26]], f2: [[.2, .32, .46], [.5, .46, .36]], m4: [[.5, .22, .18], [.2, .34, .26], [.5, .48, .42]], m5: [[.36, .16, .14], [.2, .3, .4]], m6: [[.46, .16, .12], [.2, .36, .22], [.5, .42, .2]], m8: [[.1, .2, .38], [.12, .26, .18], [.12, .12, .13]], m10: [[.24, .2, .16], [.1, .1, .11]], m7: [[.2, .34, .5], [.46, .3, .34]], m1: [[.2, .34, .3], [.42, .18, .16]] };
const SHAPES = ['blink', 'browDown', 'browUp', 'smile', 'frown', 'wide', 'sneer', 'aa', 'E', 'O', 'U', 'PP', 'FF', 'SS', 'jaw', 'squint'], SI = {}; SHAPES.forEach((s, i) => SI[s] = i);
// Close-up mesh: every triangle split in four and bulged along its normals, with the face shapes attached.
function closeMesh(c, hi) {
  const d = c.raw, nv = d.nv, P = d.P, N = d.N, uv = d.uv, si = d.si, sw = d.sw, ao = d.ao, idx = d.idx, n0 = d.n0, E = new Map(), A = []; let V = nv;
  if (hi) { for (let i = 0; i < n0; i += 3) for (let k = 0; k < 3; k++) { let a = idx[i + k], b = idx[i + (k + 1) % 3]; if (a > b) [a, b] = [b, a]; const q = a * 65536 + b; if (!E.has(q)) { E.set(q, V++); A.push(a, b); } } }
  const g = new THREE.BufferGeometry(), p2 = new Float32Array(V * 3), n2 = new Int8Array(V * 4), u2 = new Uint16Array(V * 2), s2 = new Uint8Array(V * 4), w2 = new Uint8Array(V * 4), a2 = new Uint8Array(V); p2.set(P); u2.set(uv); s2.set(si); w2.set(sw); a2.set(ao); for (let i = 0; i < nv; i++) { n2[i * 4] = N[i * 3]; n2[i * 4 + 1] = N[i * 3 + 1]; n2[i * 4 + 2] = N[i * 3 + 2]; }
  if (hi) {
    const S = new Map(), key = i => (d.raw[i * 3] + 32768) * 4294967296 + (d.raw[i * 3 + 1] + 32768) * 65536 + d.raw[i * 3 + 2] + 32768, K = new Array(nv); for (let i = 0; i < nv; i++) { const k = key(i); let t = S.get(k); if (!t) S.set(k, t = [0, 0, 0]); t[0] += N[i * 3]; t[1] += N[i * 3 + 1]; t[2] += N[i * 3 + 2]; K[i] = t; } for (const t of S.values()) { const l = Math.hypot(...t) || 1; t[0] /= l; t[1] /= l; t[2] /= l; }
    for (let e = 0; e < A.length; e += 2) {
      const a = A[e], b = A[e + 1], v = nv + e / 2, na = K[a], nb = K[b], mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2, al = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2] > .35 ? .36 : 0, ha = (mx - P[a * 3]) * na[0] + (my - P[a * 3 + 1]) * na[1] + (mz - P[a * 3 + 2]) * na[2], hb = (mx - P[b * 3]) * nb[0] + (my - P[b * 3 + 1]) * nb[1] + (mz - P[b * 3 + 2]) * nb[2];
      p2[v * 3] = mx - (na[0] * ha + nb[0] * hb) * al; p2[v * 3 + 1] = my - (na[1] * ha + nb[1] * hb) * al; p2[v * 3 + 2] = mz - (na[2] * ha + nb[2] * hb) * al; let x = N[a * 3] + N[b * 3], y = N[a * 3 + 1] + N[b * 3 + 1], z = N[a * 3 + 2] + N[b * 3 + 2]; const l = Math.hypot(x, y, z) || 1; n2[v * 4] = x / l * 127; n2[v * 4 + 1] = y / l * 127; n2[v * 4 + 2] = z / l * 127; u2[v * 2] = (uv[a * 2] + uv[b * 2]) >> 1; u2[v * 2 + 1] = (uv[a * 2 + 1] + uv[b * 2 + 1]) >> 1; a2[v] = (ao[a] + ao[b]) >> 1;
      const bi = [], bw = []; for (const q of [a, b]) for (let k = 0; k < 4; k++) { const w = sw[q * 4 + k]; if (!w) continue; const j = bi.indexOf(si[q * 4 + k]); if (j < 0) { bi.push(si[q * 4 + k]); bw.push(w); } else bw[j] += w; } while (bi.length > 4) { let m = 0; for (let k = 1; k < bw.length; k++) if (bw[k] < bw[m]) m = k; bi.splice(m, 1); bw.splice(m, 1); } let t = 0; for (const w of bw) t += w; let r = 255; for (let k = 0; k < bi.length; k++) { s2[v * 4 + k] = bi[k]; r -= w2[v * 4 + k] = Math.round(bw[k] / t * 255); } w2[v * 4] += r;
    }
  }
  const att = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm)); att('position', p2, 3); att('normal', n2, 4, true); att('uv', u2, 2, true); att('skinIndex', s2, 4); att('skinWeight', w2, 4, true); att('vao', a2, 1, true); const ey = new Uint8Array(V), eb = c.bones.map(b => /^[RL]Eye$/.test(b[0].replace(/ /g, '_'))); for (let i = 0; i < V; i++) { let t = 0; for (let k = 0; k < 4; k++) if (eb[s2[i * 4 + k]]) t += w2[i * 4 + k]; ey[i] = Math.min(255, t); } att('vey', ey, 1, true); let I = idx, m0 = n0;
  if (hi) { const e = (a, b) => E.get(a < b ? a * 65536 + b : b * 65536 + a), J = []; for (let i = 0; i < n0; i += 3) { const a = idx[i], b = idx[i + 1], q = idx[i + 2], x = e(a, b), y = e(b, q), z = e(q, a); J.push(a, x, z, x, b, y, z, y, q, x, y, z); } m0 = J.length; for (let i = n0; i < idx.length; i++) J.push(idx[i]); I = new Uint16Array(J); }
  g.setIndex(new THREE.BufferAttribute(I, 1)); groups(g, m0, I.length); g.morphTargetsRelative = true; g.morphAttributes.position = d.ms.map((s, k) => { const m = new Int8Array(V * 4), n = d.mi.length; for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) m[d.mi[i] * 4 + e] = d.md[(k * n + i) * 3 + e]; if (hi) for (let e = 0; e < A.length; e += 2) { const a = A[e] * 4, b = A[e + 1] * 4, v = (nv + e / 2) * 4; m[v] = (m[a] + m[b]) / 2; m[v + 1] = (m[a + 1] + m[b + 1]) / 2; m[v + 2] = (m[a + 2] + m[b + 2]) / 2; } const t = new THREE.BufferAttribute(m, 4, true); t.name = SHAPES[k]; return t; });
  g.boundingSphere = c.g.boundingSphere; return g;
}
const groups = (g, n0, n) => { g.addGroup(0, n0, 0); if (n > n0) { g.addGroup(n0, n - n0, 1); g.addGroup(n0, n - n0, 2); } };
function buildCast() {
  const A = ASSETS.anim; Clips.names = A.names; for (const k in A.clips) { const c = A.clips[k]; Clips[k] = { n: c.n, dur: c.dur, q: unb64(c.q, Int16Array), y: Array.from({ length: c.n }, (_, i) => c.root[i * 3 + 1] / 1.168) }; }
  { const B = ASSETS.anim2; for (const k in B.clips) { const c = B.clips[k], h = k[0] === 'f' ? .92 : .897, R = e => Array.from({ length: c.n }, (_, i) => c.root[i * 3 + e]); Clips[k] = { n: c.n, dur: c.dur, q: unb64(c.q, Int16Array), y: R(1).map(v => v / h), x: R(0), z: R(2), loop: true }; } delete ASSETS.anim2; }
  for (const id of CAST) {
    const d = ASSETS['p_' + id], raw = unb64(d.pos, Int16Array), P = Float32Array.from(raw, v => v * d.ps), r = { nv: d.nv, n0: d.n0, raw, P, N: unb64(d.nor, Int8Array), uv: unb64(d.uv, Uint16Array), si: unb64(d.si, Uint8Array), sw: unb64(d.sw, Uint8Array), idx: unb64(d.idx, Uint16Array), ao: unb64(d.ao, Uint8Array), mi: unb64(d.mi, Uint16Array), md: unb64(d.md, Int8Array), ms: d.ms }, g = new THREE.BufferGeometry(), at = (n, a, k, q) => g.setAttribute(n, new THREE.BufferAttribute(a, k, q));
    at('position', P, 3); at('normal', r.N, 3, true); at('uv', r.uv, 2, true); at('skinIndex', r.si, 4); at('skinWeight', r.sw, 4, true); at('vao', r.ao, 1, true); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); groups(g, d.n0, r.idx.length);
    g.boundingSphere = new THREE.Sphere(new V3(0, .95, 0), 1.5); const inv = [], world = []; const wm = i => { if (world[i]) return world[i]; const b = d.bones[i], m = new THREE.Matrix4().compose(new V3(b[2], b[3], b[4]), new Q(b[5], b[6], b[7], b[8]), new V3(1, 1, 1)); if (b[1] >= 0) m.premultiply(wm(b[1])); return world[i] = m; }; d.bones.forEach((b, i) => inv.push(wm(i).clone().invert()));
    Cast[id] = { g, raw: r, inv, bones: d.bones, map: d.bones.map(b => A.names.indexOf(b[0])), fold: d.bones.some(b => b[0] === 'Root') ? null : { r: A.names.indexOf('Root') }, hip: d.bones.find(b => b[1] < 0)[3], fem: FEM(id), looks: {}, tm: tex(`p_${id}.map`), tn: tex(`p_${id}.nmap`, false), th: IMG[`p_${id}.omap`] && r.idx.length > d.n0 ? tex(`p_${id}.omap`) : null }; delete ASSETS['p_' + id];
  }
  // Stride length from the feet, so steps match ground speed.
  for (const s of ['m', 'f']) for (const c of ['Walk', 'Run']) { const h = new Human(s === 'm' ? 'm1' : 'f1'), C = Clips[s + c]; let lo = 9, hi = -9; for (let i = 0; i < C.n; i++) { h.sample(C, i / C.n, h.buf); h.write(h.buf); h.mesh.updateMatrixWorld(true); const z = h.B.L_Foot.matrixWorld.elements[14]; lo = Math.min(lo, z); hi = Math.max(hi, z); } C.stride = (hi - lo) * (c === 'Run' ? 2.9 : 2.05); }
}
const _q = new Q(), _q2 = new Q(), _q3 = new Q(), _v = new V3(), _w = new V3();
class Human {
  constructor(id, dye = -1) {
    const c = this.c = Cast[id]; this.id = id; this.dye = dye; this.list = c.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; o.position.set(b[2], b[3], b[4]); o.quaternion.set(b[5], b[6], b[7], b[8]); return o; }); this.B = {}; this.list.forEach((b, i) => { this.B[b.name.replace(/ /g, '_')] = b; if (c.bones[i][1] >= 0) this.list[c.bones[i][1]].add(b); }); const root = this.list[c.bones.findIndex(b => b[1] < 0)];
    const L = this.look(), m = this.mesh = new THREE.SkinnedMesh(c.g, L.far); m.add(root); this.B.Root = root; this.rx = root.position.x; this.rz = root.position.z; m.bind(new THREE.Skeleton(this.list, c.inv), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; this.buf = new Float32Array(Clips.names.length * 4); this.b2 = new Float32Array(this.buf.length); m.morphTargetInfluences = new Array(16).fill(0); m.morphTargetDictionary = SI; this.fw = new Float32Array(16); this.ft = new Float32Array(16); this.bt = rand(1, 5); this.mood = 'calm'; this.mw = 1; this.ex = this.ey = 0; this.et = 0;
    this.er = [this.B.REye, this.B.LEye].map(b => b && b.quaternion.clone());
  }
  look() { const c = this.c, k = this.dye; if (!c.looks[k]) { const D = k >= 0 && DYES[this.id] && DYES[this.id][k], v = D ? new THREE.Vector4(...D, .82) : null; c.looks[k] = { far: bodyMaterials(this.id, v, false), near: bodyMaterials(this.id, v, true) }; if (!c.th) { c.looks[k].far = c.looks[k].far[0]; c.looks[k].near = c.looks[k].near[0]; } } return c.looks[k]; }
  // Swap in the detailed face when the camera is close. Building one takes a few milliseconds, so at most one per frame.
  lod(d) { const c = this.c, on = d < (this.close ? 1.15 : 1) * Look.of('face', 'view'); if (on && !c.close) { if (Crowd.built) return; Crowd.built = true; c.close = closeMesh(c, Look.q.view > 2); } if (on === this.close) return; this.close = on; this.mesh.geometry = on ? c.close : c.g; this.mesh.material = on ? this.look().near : this.look().far; }
  say(text) { this.sp = { s: String(text).toLowerCase().replace(/[^a-z ,.!?]/g, ''), t: 0 }; }
  get talking() { return !!this.sp; }
  face(dt, asleep) {
    const T = this.ft; T.fill(0); const m = this.mw, S = (n, v) => { T[SI[n]] = Math.max(T[SI[n]], v); }; if ((this.bt -= dt) < 0) this.bt = rand(1.6, 5.5); if (this.bt < .13 || asleep) S('blink', 1);
    switch (this.mood) { case 'happy': S('smile', 1.15 * m); S('browUp', .25 * m); S('squint', .2 * m); break; case 'angry': S('browDown', 1.2 * m); S('sneer', .55 * m); S('squint', .4 * m); S('frown', .5 * m); break; case 'scared': S('wide', .9 * m); S('browUp', .85 * m); S('jaw', .16 * m); break; case 'sad': S('frown', 1.1 * m); S('browUp', .7 * m); break; case 'wary': S('browDown', .4 * m); S('squint', .3 * m); break; default: S('smile', .12); }
    if (this.sp) { const q = this.sp; q.t += dt; const ch = q.s[Math.floor(q.t * 15)]; if (ch === undefined) this.sp = null; else { const V = { a: ['aa', .8], e: ['E', .7], i: ['E', .6], o: ['O', .85], u: ['U', .8], w: ['U', .8], y: ['E', .5], m: ['PP', .9], b: ['PP', .9], p: ['PP', .9], f: ['FF', .8], v: ['FF', .8], ' ': 0, ',': 0, '.': 0, '!': 0, '?': 0 }[ch]; if (V === undefined) S('SS', .5); else if (V) S(...V); if (V !== 0) S('jaw', .1); } }
    const I = this.mesh.morphTargetInfluences, ms = this.c.raw.ms; for (let i = 0; i < 16; i++) { this.fw[i] = damp(this.fw[i], T[i], i === 0 ? 34 : i > 6 && i < 15 ? 20 : 6, dt); I[i] = this.fw[i] < .012 ? 0 : this.fw[i] * ms[i]; }
    if ((this.et -= dt) < 0) { this.et = rand(.4, 2.4); this.ex = rand(-.13, .13); this.ey = rand(-.05, .06); }
  }
  // Turn head and eyes towards a direction given as yaw and pitch in body space.
  gaze(yaw, pitch, w) { const y = clamp(yaw, -1.15, 1.15), p = clamp(pitch, -.6, .6); if (w > .01) { this.turn('Neck', 0, 1, 0, y * .3 * w); this.turn('Head', 0, 1, 0, y * .42 * w); this.turn('Head', 1, 0, 0, -p * .6 * w); } const a = clamp(y * .3 * w + this.ex * (1 - w * .6), -.5, .5), b = clamp(p * .35 * w + this.ey, -.3, .3); [this.B.REye, this.B.LEye].forEach((e, i) => { if (!e) return; e.quaternion.copy(this.er[i]); const n = i ? 'LEye' : 'REye'; this.turn(n, 0, 1, 0, a); this.turn(n, 1, 0, 0, -b); }); }
  sample(c, ph, out) { const f = ((ph % 1) + 1) % 1 * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, t = f - Math.floor(f), n = out.length, a = i * n, b = j * n, D = c.q; for (let k = 0; k < n; k += 4) { const s = D[a + k] * D[b + k] + D[a + k + 1] * D[b + k + 1] + D[a + k + 2] * D[b + k + 2] + D[a + k + 3] * D[b + k + 3] < 0 ? -t : t, r = 1 - t; for (let e = 0; e < 4; e++) out[k + e] = (D[a + k + e] * r + D[b + k + e] * s) / 32767; } return lerp(c.y[i], c.y[j], t); }
  mix(a, b, w) { for (let k = 0; k < a.length; k += 4) { const s = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -w : w; for (let e = 0; e < 4; e++) a[k + e] = a[k + e] * (1 - w) + b[k + e] * s; } }
  write(a) { const M = this.c.map; for (let i = 0; i < this.list.length; i++) { const k = M[i] * 4; if (k < 0) continue; this.list[i].quaternion.set(a[k], a[k + 1], a[k + 2], a[k + 3]).normalize(); } if (this.c.fold) { const k = this.c.fold.r * 4; this.B.Pelvis.quaternion.premultiply(_q3.set(a[k], a[k + 1], a[k + 2], a[k + 3]).normalize()); } }
  wq(b, out) { out.copy(b.quaternion); for (let p = b.parent; p && p.isBone; p = p.parent) out.premultiply(p.quaternion); return out; }
  // Swing a bone so it points at its child along a direction in body space.
  point(name, child, x, y, z, w = 1) { const b = this.B[name], c = this.B[child]; if (!b || !c || w < .01) return; const q = this.wq(b, _q); _v.copy(c.position).applyQuaternion(q).normalize(); _q2.setFromUnitVectors(_v, _w.set(x, y, z).normalize()); if (w < 1) _q2.slerp(_q3.identity(), 1 - w); q.premultiply(_q2); this.wq(b.parent, _q3).invert(); b.quaternion.copy(_q3.multiply(q)); }
  turn(name, x, y, z, a) { const b = this.B[name]; if (!b) return; const q = this.wq(b, _q); _q2.setFromAxisAngle(_w.set(x, y, z), a); q.premultiply(_q2); this.wq(b.parent, _q3).invert(); b.quaternion.copy(_q3.multiply(q)); }
}
const GunKit = {
  // Knife, guns and charge, modelled in Blender. Barrel or blade along +z, hand at the origin.
  load() {
    this.mat = new THREE.MeshStandardMaterial({ envMapIntensity: 1.1 }); for (const src of ['arms', 'arms2']) this.unpack(ASSETS[src]); this.long_gun = this.smg; delete ASSETS.arms; delete ASSETS.arms2;
  },
  unpack(K) {
    const B = { p: unb64(K.p, Int16Array), n: unb64(K.n, Int8Array), c: unb64(K.c, Uint8Array), m: unb64(K.m, Uint8Array), i: unb64(K.i, Uint16Array) };
    if (this.mat.customProgramCacheKey() !== 'arms') { this.mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kc,mt;varying vec4 vKC;varying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKC=kc;vRM=mt.zw/255.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vKC;varying vec2 vRM;').replace('#include <color_fragment>', 'diffuseColor.rgb=vKC.rgb*vKC.rgb*vKC.a;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;'); Venue.light(s); }; this.mat.customProgramCacheKey = () => 'arms'; }
    for (const [name, v, nv, i, ni, sc] of K.mods) { const g = new THREE.BufferGeometry(), p = new Float32Array(nv * 3); for (let k = 0; k < nv; k++) for (let e = 0; e < 3; e++) p[k * 3 + e] = B.p[(v + k) * 4 + e] * sc; const at = (a, n, q) => new THREE.BufferAttribute(a.slice(v * n, (v + nv) * n), n, q); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', at(B.n, 4, true)); g.setAttribute('kc', at(B.c, 4, true)); g.setAttribute('mt', at(B.m, 4)); g.setIndex(new THREE.BufferAttribute(B.i.slice(i, i + ni), 1)); this[name] = new THREE.Mesh(g, this.mat); }
  },
  geo(k) { return this[k]; },
  // Side-on pictures of the real models for the weapon wheel.
  icons(R) {
    const W = 256, H = 128, rt = new THREE.WebGLRenderTarget(W * 2, H * 2), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, .5, -.5, .01, 9), m = new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 kc;varying vec4 c;varying vec3 n;void main(){c=kc;n=normal.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 c;varying vec3 n;void main(){vec3 N=normalize(n);float l=.42+.5*max(0.,dot(N,normalize(vec3(-.5,.8,.2))))+.3*pow(max(0.,dot(N,normalize(vec3(-.8,.45,.3)))),12.);gl_FragColor=vec4(pow(c.rgb,vec3(.55))*l*mix(.6,1.,c.a)*1.25,1.);}' }), o = {}, old = R.getClearColor(new THREE.Color()).clone(), oa = R.getClearAlpha(), buf = new Uint8Array(W * H * 16); R.setClearColor(0, 0);
    for (const k of ['knife', 'gun', 'smg', 'shotgun', 'charge', 'revolver', 'carbine', 'rifle', 'crowbar', 'vest']) { const g = k === 'vest' ? this[k].geometry.clone().rotateY(-Math.PI / 2) : this[k].geometry, q = new THREE.Mesh(g, m); g.computeBoundingBox(); const b = g.boundingBox, cz = (b.min.z + b.max.z) / 2, cy = (b.min.y + b.max.y) / 2, h = Math.max((b.max.z - b.min.z) / 2, (b.max.y - b.min.y)) * 1.06; cam.left = -h; cam.right = h; cam.top = h / 2; cam.bottom = -h / 2; cam.position.set(-3, cy, cz); cam.lookAt(0, cy, cz); cam.updateProjectionMatrix(); sc.add(q); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); sc.remove(q); R.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, buf); const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'), d = x.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) d.data.set(buf.subarray(y * W * 8, (y + 1) * W * 8), (H * 2 - 1 - y) * W * 8); x.putImageData(d, 0, 0); o[k] = c; }
    R.setRenderTarget(null); R.setClearColor(old, oa); rt.dispose(); m.dispose(); return this.pics = o;
  }
};
const Crowd = {
  init(scene) { // Soft contact shadows under people and cars keep them planted on the ground.
    this.scene = scene; const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const t = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.55, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }, false);
    this.blob = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 160); this.blob.frustumCulled = false; this.blob.renderOrder = 1; scene.add(this.blob); this.bm = new THREE.Matrix4(); this.bq = new Q(); this.bp = new V3(); this.bs = new V3(); }, attach(p) { p.root.add(p.h.mesh); this.scene.add(p.root); },
  draw(list) { const cam = Game.camera.position; this.built = false; for (const p of list) { const d = Math.hypot(p.pos.x - cam.x, p.pos.y + 1.5 - cam.y, p.pos.z - cam.z), v = !p.hidden && !p.peek && d < 150; p.root.visible = v; if (v) { p.h.mesh.castShadow = d < 45; p.h.lod(d); if (d < 10) Skins.want(p.h.id, d); } } Skins.tick();
    let n = 0; for (const p of list) if (n < 100 && !p.hidden && !p.seat && !p.swim && p.grounded && p.root.visible && Math.hypot(p.pos.x - cam.x, p.pos.z - cam.z) < 60) { const f = p.down ? 1 : 0; this.blob.setMatrixAt(n++, this.bm.compose(this.bp.set(p.pos.x - Math.sin(p.yaw) * f * .8, p.pos.y + .025, p.pos.z - Math.cos(p.yaw) * f * .8), this.bq.setFromAxisAngle(this.bs.set(0, 1, 0), p.yaw), this.bs.set(.85, 1, .7 + f * 1.4))); }
    for (const v of vehicles) if (n < 160 && v.kind === 'car' && !(v.air > .1) && Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z) < 110) { v.group.updateMatrixWorld(); this.bp.set(0, .045, 0).applyMatrix4(v.group.matrixWorld); this.blob.setMatrixAt(n++, this.bm.compose(this.bp, v.group.getWorldQuaternion(this.bq), this.bs.set(v.spec.w * 1.3, 1, v.spec.len * 1.16))); } this.blob.count = n; this.blob.instanceMatrix.needsUpdate = true;
    // The two street lamps nearest the player light up whoever stands under them.
    if ((W.night > .02 || W.lit > .02) && (this.k = (this.k || 0) + 1) % 12 === 1) { const f = Game.focus, L = Props.items.filter(i => i.k === 'lamp' && !i.rx && !i.rz && Math.abs(i.x - f.x) < 45 && Math.abs(i.z - f.z) < 45).sort((a, b) => dist2(a.x, a.z, f.x, f.z) - dist2(b.x, b.z, f.x, f.z)); W.lamps.forEach((l, i) => { if (!i && W.head || i > 7 - Watch.lit) return; const t = L[i]; if (t) l.position.set(t.x + Math.sin(t.ry) * 1.5, t.y + 5.9, t.z + Math.cos(t.ry) * 1.5); else l.position.y = -50; l.target.position.set(l.position.x + Math.sin(t ? t.ry : 0) * .8, l.position.y - 5, l.position.z + Math.cos(t ? t.ry : 0) * .8); }); } }
};
Object.assign(Crowd, { max: 110 });
