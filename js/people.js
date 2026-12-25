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
// How light behaves on a person. Skin: red light travels furthest under the surface, so shadows end in a warm edge, and a thin oily film gives a second, sharper shine.
// Hair: each strand is a little mirror, so the shine runs across the strands in two bands. Cloth: fine fibres catch light at grazing angles.
const BODY_LIGHT = `#include <lights_physical_pars_fragment>
#undef RE_Direct
vec3 bN,hT;
void RE_Body(const in IncidentLight dl,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){
  vec3 L=dl.direction,V=g.viewDir,N=g.normal,C=dl.color*PI,H=normalize(L+V);float nl=dot(N,L),n0=max(nl,0.),nv=max(dot(N,V),0.),cl=max(0.,1.-sk-hr-vEy);
  vec3 w=vec3(.085,.03,.015)*sk+.1*cl,s=mix(vec3(nl),vec3(dot(bN,L)),vec3(.3,.16,.08)*sk),d=clamp((s+w)/((1.+w)*(1.+w)),0.,1.);
  if(hr>.01){vec3 a=normalize(hT-N*(.1+.5*hs)),b=normalize(hT+N*(.14-.5*hs));float p=dot(a,H),q=dot(b,H);p=sqrt(max(0.,1.-p*p));q=sqrt(max(0.,1.-q*q));float e=smoothstep(-.25,.35,nl)*vAo;
    r.directSpecular+=C*hr*e*(.35+.65*m.diffuseColor/max(max(m.diffuseColor.r,m.diffuseColor.g),.02))*(.013*pow(p,160.)+(.012+.075*m.diffuseColor)*pow(q,26.));d=mix(d,vec3(clamp(mix(.3,1.,nl),0.,1.)*.82),hr);}
  r.directDiffuse+=C*d*BRDF_Diffuse_Lambert(m.diffuseColor);
  float o=1.-hr;if(o>.01){vec3 f=BRDF_Specular_GGX(dl,V,N,m.specularColor,m.specularRoughness);if(sk>.01)f=mix(f,f*.6+BRDF_Specular_GGX(dl,V,N,m.specularColor,m.specularRoughness*.6)*.14,sk);r.directSpecular+=C*n0*f*o*mix(1.,vAo,.7*(1.-vEy));}
  if(cl>.01){float f=1.-nv;f*=f;r.directDiffuse+=C*cl*vAo*(m.diffuseColor*.75+.012)*RECIPROCAL_PI*f*f*clamp(nl*.7+.3,0.,1.);}
}
#define RE_Direct RE_Body`;
// Skin, cloth and hair. Bakes shading, lets light bleed through skin, and can re-dye clothes.
function bodyMaterials(id, dye, face, legs = dye) {
  const hd = Skins.have.get(id), nm = hd ? hd.n : Cast[id].tn, o = { skinning: true, morphTargets: face, morphNormals: false }, skin = new THREE.MeshStandardMaterial({ ...o, map: hd ? hd.t : Cast[id].tm, normalMap: nm, roughness: .72, metalness: 0, envMapIntensity: .9 }), M = [skin]; skin.normalScale.set(1.1, 1.1);
  if (Cast[id].th) M.push(new THREE.MeshStandardMaterial({ ...o, map: Cast[id].th, alphaTest: .62, side: THREE.DoubleSide, roughness: .55 }), new THREE.MeshStandardMaterial({ ...o, map: Cast[id].th, alphaTest: .03, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .55 }));
  M.forEach((m, k) => {
    m.defines.BODY = '';
    m.onBeforeCompile = s => {
      s.uniforms.dye = { value: dye || new THREE.Vector4(0, 0, 0, 0) }; s.uniforms.dyeL = { value: legs || new THREE.Vector4(0, 0, 0, 0) }; s.uniforms.nrmA = GFX.U.nrmA; s.uniforms.skc = { value: Cast[id].skc }; s.uniforms.strand = { value: Cast[id].fem ? new V3(0, -.75, -.66) : new V3(0, -.3, .95) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float vao,vey;varying float vAo,vEy;varying float vDi,vBy;varying vec3 vHT;uniform vec3 strand;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvHT=normalMatrix*(skinMatrix*vec4(strand,0.)).xyz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=vao;vEy=vey;vBy=position.y;').replace('#include <project_vertex>', '#include <project_vertex>\nvDi=-mvPosition.z;').replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0].z-=.0014;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray nrmA;uniform vec4 dye,dyeL;uniform vec3 skc;varying float vAo,vEy;varying float vDi,vBy;varying vec3 vHT;float sk=0.,hr=0.,hs=0.;').replace('#include <lights_physical_pars_fragment>', BODY_LIGHT).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nbN=normalize(vNormal);\n#ifdef DOUBLE_SIDED\nbN*=gl_FrontFacing?1.:-1.;\n#endif\nhT=vHT-bN*dot(vHT,bN);hT=normalize(hT+vec3(1e-4));');
      if (k) { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nhr=1.;hs=fract(dot(diffuseColor.rgb,vec3(7.3,9.1,11.7)))-.5;diffuseColor.rgb*=mix(.35,1.,vAo);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=.45*vAo;reflectedLight.indirectDiffuse*=1.3;'); Venue.light(s); return; }
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        {vec3 c=diffuseColor.rgb;float q=c.r/max(c.g,.002);sk=smoothstep(1.12,1.5,q)*smoothstep(.02,.07,c.r)*(vUv.x>.5?1.:step(c.b,c.g)*(1.-smoothstep(3.2,4.5,q)));sk*=1.-vEy;{float l=dot(c,vec3(.3,.59,.11));diffuseColor.rgb=mix(c,mix(vec3(l)*vec3(1.1,.98,.9),c,.72)*.98,sk);}vec4 dq=dye;if(dyeL.w>1.){float leg=step(vUv.y,.462)*(vUv.x<.155||vUv.x>.35?1.:0.),boot=max(leg*step(vUv.y,.115),step(vBy,.17));dq=mix(dye,dyeL,leg);dq.a=.86*(1.-smoothstep(3.,4.4,q)*step(.06,c.r))*(1.-boot*step(.03,dyeL.r+dye.r));}if(vUv.x<.5&&dq.a>0.){float l=dot(c,vec3(.3,.55,.15));diffuseColor.rgb=mix(c,dq.rgb*l*3.2,dq.a*(1.-sk));}
        if(vUv.x>.5){float rl=dot(c,vec3(.3,.59,.11))/dot(skc,vec3(.3,.59,.11));hr=max(1.-smoothstep(.3,.52,rl),1.-sk)*(1.-vEy);sk*=1.-hr;diffuseColor.rgb*=1.-.3*hr;}
        if(vEy>.01){vec3 e=diffuseColor.rgb;diffuseColor.rgb=mix(e,pow(e*1.08,vec3(1.45))*mix(.62,1.,vAo),vEy);}
        diffuseColor.rgb*=mix(vec3(1.),pow(vec3(max(vAo,.05)),mix(vec3(1.),vec3(.88,1.02,1.06),sk)),.92*(1.-.6*vEy));}`)
        .replace('#include <roughnessmap_fragment>', 'vec4 nTex=texture2D(normalMap,vUv);hs=nTex.x-.5;float roughnessFactor=mix(max(.5,nTex.b),clamp(nTex.b,.34,.6),sk);roughnessFactor=mix(roughnessFactor,.07,vEy);')
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN;mapN.xy=nTex.xy*2.-1.;mapN.xy*=1.-vEy;float nr=(1.-smoothstep(2.5,7.,vDi))*(1.-vEy);if(nr>0.){vec2 g=texture(nrmA,vec3(vUv*(vUv.x>.5?vec2(26.,13.):vec2(64.,32.)),vUv.x>.5?2.:3.)).xy-.5;mapN.xy+=g*nr*mix(.34,.2,sk);}mapN.z=sqrt(max(.01,1.-dot(mapN.xy,mapN.xy)));'))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {float nl=dot(bN,directionalLights[0].direction),w=clamp((nl+.42)/1.42,0.,1.)-clamp(nl,0.,1.),sh=1.-clamp(gSun.r/max(directionalLights[0].color.r,1e-4),0.,1.);reflectedLight.directDiffuse+=sk*vAo*diffuseColor.rgb*directionalLights[0].color*max(w,0.)*sh*vec3(.06,.04,.033);reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.098,.09,.078)*(.6-.4*gN.y)*mix(.35,1.,vAo);}
        #endif
        {float f=1.-max(dot(geometry.normal,geometry.viewDir),0.);f*=f;reflectedLight.indirectDiffuse*=1.45+max(0.,1.-sk-hr-vEy)*f*f*.9;reflectedLight.indirectSpecular*=mix(1.,.4,hr)*mix(vAo,.7,vEy);}`);
    Venue.light(s); }; m.customProgramCacheKey = () => 'body' + (k ? 1 : 0);
  }); return M;
}
const DYES = { f5: [[.42, .12, .16], [.13, .3, .24], [.5, .44, .34]], f7: [[.3, .1, .12], [.36, .34, .3], [.08, .14, .26]], f2: [[.2, .32, .46], [.5, .46, .36]], m4: [[.5, .22, .18], [.2, .34, .26], [.5, .48, .42]], m5: [[.36, .16, .14], [.2, .3, .4]], m6: [[.46, .16, .12], [.2, .36, .22], [.5, .42, .2]], m8: [[.1, .2, .38], [.12, .26, .18], [.12, .12, .13]], m10: [[.24, .2, .16], [.1, .1, .11]], m7: [[.2, .34, .5], [.46, .3, .34]], m1: [[.2, .34, .3], [.42, .18, .16]] };
DYES.juno = Home.WEAR.slice(1).map(w => [w[1], w[2]]);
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
// The colour of this person's cheeks, read off their own texture, so the shader knows skin from hair.
function skinTone(id) {
  const d = ASSETS['p_' + id], P = unb64(d.pos, Int16Array), U = unb64(d.uv, Uint16Array), im = IMG[`p_${id}.map`], c = document.createElement('canvas'), W = c.width = 256, H = c.height = 128, g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H); let b = -1, z = -1e9; for (let i = 0; i < d.nv; i++) if (P[i * 3 + 1] * d.ps > 1.45 && Math.abs(P[i * 3]) * d.ps < .02 && U[i * 2] > 32768 && P[i * 3 + 2] > z) { z = P[i * 3 + 2]; b = i; }
  if (b < 0) return new THREE.Vector3(.4, .25, .18); const y = P[b * 3 + 1] * d.ps, L = []; for (let i = 0; i < d.nv; i++) { const dx = Math.abs(P[i * 3]) * d.ps, dy = P[i * 3 + 1] * d.ps - y; if (U[i * 2] > 32768 && dx < .055 && dx > .015 && dy > -.03 && dy < .02 && z * d.ps - P[i * 3 + 2] * d.ps < .07) { const q = g.getImageData(Math.min(W - 1, U[i * 2] / 65535 * W | 0), Math.min(H - 1, (1 - U[i * 2 + 1] / 65535) * H | 0), 1, 1).data; L.push([q[0], q[1], q[2]]); } }
  if (!L.length) return new THREE.Vector3(.4, .25, .18); L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const m = L[L.length >> 1].map(v => Math.pow(v / 255, 2.2)); return new THREE.Vector3(...m);
}
function buildCast() {
  Bones.init();
  const A = ASSETS.anim; Clips.names = A.names; for (const k in A.clips) { const c = A.clips[k]; Clips[k] = { n: c.n, dur: c.dur, q: unb64(c.q, Int16Array), y: Array.from({ length: c.n }, (_, i) => c.root[i * 3 + 1] / 1.168) }; }
  { const B = ASSETS.anim2; for (const k in B.clips) { const c = B.clips[k], h = k[0] === 'f' ? .92 : .897, R = e => Array.from({ length: c.n }, (_, i) => c.root[i * 3 + e]); Clips[k] = { n: c.n, dur: c.dur, q: unb64(c.q, Int16Array), y: R(1).map(v => v / h), x: R(0), z: R(2), loop: true }; } delete ASSETS.anim2; }
  for (const id of CAST) {
    const skc = skinTone(id);
    const d = ASSETS['p_' + id], raw = unb64(d.pos, Int16Array), P = Float32Array.from(raw, v => v * d.ps), r = { nv: d.nv, n0: d.n0, raw, P, N: unb64(d.nor, Int8Array), uv: unb64(d.uv, Uint16Array), si: unb64(d.si, Uint8Array), sw: unb64(d.sw, Uint8Array), idx: unb64(d.idx, Uint16Array), ao: unb64(d.ao, Uint8Array), mi: unb64(d.mi, Uint16Array), md: unb64(d.md, Int8Array), ms: d.ms }, g = new THREE.BufferGeometry(), at = (n, a, k, q) => g.setAttribute(n, new THREE.BufferAttribute(a, k, q));
    at('position', P, 3); at('normal', r.N, 3, true); at('uv', r.uv, 2, true); at('skinIndex', r.si, 4); at('skinWeight', r.sw, 4, true); at('vao', r.ao, 1, true); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); groups(g, d.n0, r.idx.length);
    g.boundingSphere = new THREE.Sphere(new V3(0, .95, 0), 1.5); const inv = [], world = []; const wm = i => { if (world[i]) return world[i]; const b = d.bones[i], m = new THREE.Matrix4().compose(new V3(b[2], b[3], b[4]), new Q(b[5], b[6], b[7], b[8]), new V3(1, 1, 1)); if (b[1] >= 0) m.premultiply(wm(b[1])); return world[i] = m; }; d.bones.forEach((b, i) => inv.push(wm(i).clone().invert()));
    Cast[id] = { g, raw: r, inv, bones: d.bones, map: d.bones.map(b => A.names.indexOf(b[0])), fold: d.bones.some(b => b[0] === 'Root') ? null : { r: A.names.indexOf('Root') }, hip: d.bones.find(b => b[1] < 0)[3], fem: FEM(id), looks: {}, skc, tm: tex(`p_${id}.map`), tn: tex(`p_${id}.nmap`, false), th: IMG[`p_${id}.omap`] && r.idx.length > d.n0 ? tex(`p_${id}.omap`) : null }; delete ASSETS['p_' + id];
  }
  Gait.init();
}
const _q = new Q(), _q2 = new Q(), _q3 = new Q(), _v = new V3(), _w = new V3();
// One table on the graphics chip holds the bones of everybody, 64 to a row. It is sent once a frame, however many people there are.
const Bones = {
  W: 192, H: 512, free: [], dirty: 0, top: 0,
  init() {
    this.data = new Float32Array(this.W * this.H * 4); const t = this.tex = new THREE.DataTexture(this.data, this.W, this.H, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; for (let i = this.H - 2; i >= 0; i -= 2) this.free.push(i);
  },
  take() { const r = this.free.length ? this.free.pop() : 0; this.top = Math.max(this.top, r + 2); return r; }, give(r) { this.free.push(r); },
  send() { if (!this.dirty) return; this.dirty = 0; const R = Game.renderer, gl = R.getContext(), p = R.properties.get(this.tex); if (!p.__webglTexture) { this.tex.needsUpdate = true; return; } R.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.W, this.top, gl.RGBA, gl.FLOAT, this.data); }
};
{ const C = THREE.ShaderChunk, a = C.skinning_pars_vertex.indexOf('#ifdef BONE_TEXTURE'), e = C.skinning_pars_vertex.lastIndexOf('#endif'); if (a < 0) throw new Error('shader part changed: skinning');
  C.skinning_pars_vertex = C.skinning_pars_vertex.slice(0, a) + `uniform highp sampler2D boneTexture;uniform int boneTextureSize;attribute float aRow;
  mat4 getBoneMatrix(const in float i){int b=int(i+.5),r=boneTextureSize+int(aRow+.5)+(b>>6),x=(b&63)*3;vec4 u=texelFetch(boneTexture,ivec2(x,r),0),v=texelFetch(boneTexture,ivec2(x+1,r),0),w=texelFetch(boneTexture,ivec2(x+2,r),0);return mat4(u.x,v.x,w.x,0.,u.y,v.y,w.y,0.,u.z,v.z,w.z,0.,u.w,v.w,w.w,1.);}
` + C.skinning_pars_vertex.slice(e); }
// People who look the same and stand further off are drawn together.
class Flock {
  constructor(c, mat, cast) { const g = new THREE.InstancedBufferGeometry(); for (const k in c.g.attributes) g.setAttribute(k, c.g.attributes[k]); g.setIndex(c.g.index); for (const q of c.g.groups) g.addGroup(q.start, q.count, q.materialIndex); this.a = new THREE.InstancedBufferAttribute(new Float32Array(64), 1); this.a.usage = THREE.DynamicDrawUsage; g.setAttribute('aRow', this.a); g.instanceCount = 0; g.boundingSphere = c.g.boundingSphere; const m = this.m = new THREE.SkinnedMesh(g, mat); m.bindMode = 'detached'; m.skeleton = { bones: [], boneTexture: Bones.tex, boneTextureSize: 0, frame: -1, update() {}, dispose() {} }; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; Crowd.scene.add(m); this.n = 0; Crowd.flocks.push(this); }
  add(r) { if (this.n < 64) this.a.array[this.n++] = r; }
  done() { const m = this.m; m.visible = this.n > 0; m.geometry.instanceCount = this.n; if (this.n) this.a.needsUpdate = true; this.n = 0; }
}
class Human {
  constructor(id, dye = -1) {
    const c = this.c = Cast[id]; this.id = id; this.dye = dye; this.list = c.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; o.position.set(b[2], b[3], b[4]); o.quaternion.set(b[5], b[6], b[7], b[8]); o.quaternion._onChange(() => {}); o.matrixAutoUpdate = false; return o; }); this.B = {}; this.list.forEach((b, i) => { this.B[b.name.replace(/ /g, '_')] = b; if (c.bones[i][1] >= 0) this.list[c.bones[i][1]].add(b); }); const root = this.list[c.bones.findIndex(b => b[1] < 0)];
    const L = this.look(), m = this.mesh = new THREE.SkinnedMesh(c.g, L.far); this.B.Root = root; this.rx = root.position.x; this.rz = root.position.z; const n = this.list.length; if (!c.flat) { c.flat = new Float32Array(n * 12); c.inv.forEach((q, i) => { const e = q.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) c.flat[i * 12 + r * 4 + k] = e[k * 4 + r]; }); c.par = Int16Array.from(c.bones, b => b[1]); const deep = i => c.par[i] < 0 ? 0 : 1 + deep(c.par[i]); c.ord = Int16Array.from(c.par.keys()).sort((a, b) => deep(a) - deep(b)); } this.row = Bones.take(); this.wl = new Float32Array(n * 12); this.ws = new Float32Array(n * 12); this.dirty = true; this.held = ['R_Hand', 'R_Finger2', 'L_Hand', 'L_Foot', 'Spine1', 'Spine2', 'Head'].map(k => this.list.indexOf(this.B[k])).filter(i => i >= 0);
    m.skeleton = { bones: this.list, boneTexture: Bones.tex, boneTextureSize: this.row, frame: -1, update() {}, dispose: () => { if (this.row >= 0) Bones.give(this.row); this.row = -1; } }; m.matrixAutoUpdate = false; m.updateMatrixWorld = () => { if (this.skip) return; if (m.parent) m.matrixWorld.copy(m.parent.matrixWorld); m.bindMatrixInverse.copy(m.matrixWorld).invert(); this.solve(); }; m.castShadow = m.receiveShadow = true; this.buf = new Float32Array(Clips.names.length * 4); this.b2 = new Float32Array(this.buf.length); m.morphTargetInfluences = new Array(16).fill(0); m.morphTargetDictionary = SI; this.fw = new Float32Array(16); this.ft = new Float32Array(16); this.bt = rand(1, 5); this.mood = 'calm'; this.mw = 1; this.ex = this.ey = 0; this.et = 0;
    this.er = [this.B.REye, this.B.LEye].map(b => b && b.quaternion.clone());
  }
  // Pose to bone table: where each bone sits under the body, then where the body stands in the world.
  solve() {
    const c = this.c, L = this.wl, S = this.ws, P = c.par, I = c.flat, n = P.length, M = this.mesh.matrixWorld.elements, T = Bones.data; let moved = this.dirty; const at = this.at || (this.at = new Float64Array(16).fill(NaN)); if (!moved) for (let k = 0; k < 16; k++) if (at[k] !== M[k]) { moved = true; break; } if (!moved || this.row < 0) return; for (let k = 0; k < 16; k++) at[k] = M[k];
    if (this.dirty) { this.dirty = false; for (const i of c.ord) {
      const b = this.list[i], q = b.quaternion, p = b.position, x = q._x, y = q._y, z = q._z, w = q._w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2, a0 = 1 - yy - zz, a1 = xy - wz, a2 = xz + wy, a4 = xy + wz, a5 = 1 - xx - zz, a6 = yz - wx, a8 = xz - wy, a9 = yz + wx, a10 = 1 - xx - yy, a3 = p.x, a7 = p.y, a11 = p.z, o = i * 12, j = P[i];
      if (j < 0) { L[o] = a0; L[o + 1] = a1; L[o + 2] = a2; L[o + 3] = a3; L[o + 4] = a4; L[o + 5] = a5; L[o + 6] = a6; L[o + 7] = a7; L[o + 8] = a8; L[o + 9] = a9; L[o + 10] = a10; L[o + 11] = a11; } else for (let r = 0; r < 12; r += 4) { const k = j * 12 + r, u = L[k], v = L[k + 1], t = L[k + 2]; L[o + r] = u * a0 + v * a4 + t * a8; L[o + r + 1] = u * a1 + v * a5 + t * a9; L[o + r + 2] = u * a2 + v * a6 + t * a10; L[o + r + 3] = u * a3 + v * a7 + t * a11 + L[k + 3]; }
      for (let r = 0; r < 12; r += 4) { const u = L[o + r], v = L[o + r + 1], t = L[o + r + 2]; S[o + r] = u * I[o] + v * I[o + 4] + t * I[o + 8]; S[o + r + 1] = u * I[o + 1] + v * I[o + 5] + t * I[o + 9]; S[o + r + 2] = u * I[o + 2] + v * I[o + 6] + t * I[o + 10]; S[o + r + 3] = u * I[o + 3] + v * I[o + 7] + t * I[o + 11] + L[o + r + 3]; }
    } }
    const m0 = M[0], m1 = M[1], m2 = M[2], m4 = M[4], m5 = M[5], m6 = M[6], m8 = M[8], m9 = M[9], m10 = M[10], mx = M[12], my = M[13], mz = M[14], base = this.row * 768; // 192 cells of four numbers to a row
    for (let i = 0, o = base; i < n; i++, o += 12) { const s = i * 12; for (let k = 0; k < 4; k++) { const u = S[s + k], v = S[s + 4 + k], t = S[s + 8 + k]; T[o + k] = m0 * u + m4 * v + m8 * t; T[o + 4 + k] = m1 * u + m5 * v + m9 * t; T[o + 8 + k] = m2 * u + m6 * v + m10 * t; } T[o + 3] += mx; T[o + 7] += my; T[o + 11] += mz; } Bones.dirty = 1;
    for (const i of this.held) { const b = this.list[i], e = b.matrixWorld.elements, s = i * 12; for (let k = 0; k < 4; k++) { const u = L[s + k], v = L[s + 4 + k], t = L[s + 8 + k]; e[k * 4] = m0 * u + m4 * v + m8 * t; e[k * 4 + 1] = m1 * u + m5 * v + m9 * t; e[k * 4 + 2] = m2 * u + m6 * v + m10 * t; } e[12] += mx; e[13] += my; e[14] += mz; } const pr = this.prop; if (pr) { if (this.snap) { const a = this.B.R_Finger2.matrixWorld.elements, b = this.B.L_Hand.matrixWorld.elements, h = Math.hypot(M[8], M[10]) || 1; pr.matrixWorld.set(M[8] / h, 0, -M[10] / h, a[12] * .55 + b[12] * .45 + M[8] / h * .03, 0, 1, 0, a[13] + .03, M[10] / h, 0, M[8] / h, a[14] * .55 + b[14] * .45 + M[10] / h * .03, 0, 0, 0, 1); } else pr.matrixWorld.multiplyMatrices(this.B.R_Hand.matrixWorld, pr.matrix); }
  }
  // The shared picture of everyone who looks like this one.
  flock(cast) { const L = this.look(), k = cast ? 'fa' : 'fb'; return L[k] || (L[k] = new Flock(this.c, L.far, cast)); }
  look() { const c = this.c, k = this.dye; if (!c.looks[k]) { const D = k >= 0 && DYES[this.id] && DYES[this.id][k], two = D && D[0].length, v = D ? new THREE.Vector4(...(two ? D[0].map(q => q * 9.5) : D), .82) : null, l = two ? new THREE.Vector4(...D[1].map(q => q * 2.1), 2) : v; c.looks[k] = { far: bodyMaterials(this.id, v, false, l), near: bodyMaterials(this.id, v, true, l) }; if (!c.th) { c.looks[k].far = c.looks[k].far[0]; c.looks[k].near = c.looks[k].near[0]; } } return c.looks[k]; }
  // Swap in the detailed face when the camera is close. Building one takes a few milliseconds, so at most one per frame.
  lod(d) { const c = this.c, on = d < (this.close ? 1.15 : 1) * Crowd.near; if (on && !c.close) { if (Crowd.built) return; Crowd.built = true; c.close = closeMesh(c, Look.q.view > 2); } if (on === this.close) return; this.close = on; this.mesh.geometry = on ? c.close : c.g; this.mesh.material = on ? this.look().near : this.look().far; }
  // Lips only, or out loud. Speaking resolves to the length of the line in seconds, 0 when it is silent.
  mouth(text) { this.sp = { s: String(text).toLowerCase().replace(/[^a-z ,.!?]/g, ''), t: 0 }; }
  say(text, loud) { this.mouth(text); return Speech.say(this, String(text), loud); }
  get talking() { return !!this.sp; }
  face(dt, asleep) {
    const T = this.ft; T.fill(0); const m = this.mw, S = (n, v) => { T[SI[n]] = Math.max(T[SI[n]], v); }; if ((this.bt -= dt) < 0) this.bt = rand(1.6, 5.5); if (this.bt < .13 || asleep) S('blink', 1);
    switch (this.mood) { case 'happy': S('smile', 1.15 * m); S('browUp', .25 * m); S('squint', .2 * m); break; case 'angry': S('browDown', 1.2 * m); S('sneer', .55 * m); S('squint', .4 * m); S('frown', .5 * m); break; case 'scared': S('wide', .9 * m); S('browUp', .85 * m); S('jaw', .16 * m); break; case 'sad': S('frown', 1.1 * m); S('browUp', .7 * m); break; case 'wary': S('browDown', .4 * m); S('squint', .3 * m); break; default: S('smile', .12); }
    if (this.sp) { const q = this.sp; let ch; if (q.T) { const n = Sound.ctx.currentTime; while (q.i < q.T.length && n > q.T[q.i].a + q.T[q.i].d) q.i++; const a = q.T[q.i], u = a && n - a.a; if (a) { ch = u < 0 ? ' ' : a.s[Math.floor(u / a.d * a.s.length)] || ' '; if (u >= 0) S('jaw', (a.e[Math.floor(u / a.d * a.e.length)] || 0) / 255 * .62); } } else { q.t += dt; ch = q.s[Math.floor(q.t * 15)]; } if (ch === undefined) this.sp = null; else { const V = { a: ['aa', .8], e: ['E', .7], i: ['E', .6], o: ['O', .85], u: ['U', .8], w: ['U', .8], y: ['E', .5], m: ['PP', .9], b: ['PP', .9], p: ['PP', .9], f: ['FF', .8], v: ['FF', .8], ' ': 0, ',': 0, '.': 0, '!': 0, '?': 0 }[ch]; if (V === undefined) S('SS', .5); else if (V) S(...V); if (V !== 0) S('jaw', .1); } }
    const I = this.mesh.morphTargetInfluences, ms = this.c.raw.ms; for (let i = 0; i < 16; i++) { this.fw[i] = damp(this.fw[i], T[i], i === 0 ? 34 : i > 6 && i < 15 ? 20 : 6, dt); I[i] = this.fw[i] < .012 ? 0 : this.fw[i] * ms[i]; }
    if ((this.et -= dt) < 0) { this.et = rand(.4, 2.4); this.ex = rand(-.13, .13); this.ey = rand(-.05, .06); }
  }
  // Turn head and eyes towards a direction given as yaw and pitch in body space.
  gaze(yaw, pitch, w) { const y = clamp(yaw, -1.15, 1.15), p = clamp(pitch, -.6, .6); if (w > .01) { this.turn('Neck', 0, 1, 0, y * .3 * w); this.turn('Head', 0, 1, 0, y * .42 * w); this.turn('Head', 1, 0, 0, -p * .6 * w); } const a = clamp(y * .3 * w + this.ex * (1 - w * .6), -.5, .5), b = clamp(p * .35 * w + this.ey, -.3, .3); [this.B.REye, this.B.LEye].forEach((e, i) => { if (!e) return; e.quaternion.copy(this.er[i]); const n = i ? 'LEye' : 'REye'; this.turn(n, 0, 1, 0, a); this.turn(n, 1, 0, 0, -b); }); }
  sample(c, ph, out) { const f = ((ph % 1) + 1) % 1 * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, t = f - Math.floor(f), n = out.length, a = i * n, b = j * n, D = c.q; for (let k = 0; k < n; k += 4) { const s = D[a + k] * D[b + k] + D[a + k + 1] * D[b + k + 1] + D[a + k + 2] * D[b + k + 2] + D[a + k + 3] * D[b + k + 3] < 0 ? -t : t, r = 1 - t; for (let e = 0; e < 4; e++) out[k + e] = (D[a + k + e] * r + D[b + k + e] * s) / 32767; } return lerp(c.y[i], c.y[j], t); }
  mix(a, b, w) { for (let k = 0; k < a.length; k += 4) { const s = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -w : w; for (let e = 0; e < 4; e++) a[k + e] = a[k + e] * (1 - w) + b[k + e] * s; } }
  write(a) { this.dirty = true; const M = this.c.map; for (let i = 0; i < this.list.length; i++) { const k = M[i] * 4; if (k < 0) continue; this.list[i].quaternion.set(a[k], a[k + 1], a[k + 2], a[k + 3]).normalize(); } if (this.c.fold) { const k = this.c.fold.r * 4; this.B.Pelvis.quaternion.premultiply(_q3.set(a[k], a[k + 1], a[k + 2], a[k + 3]).normalize()); } }
  wq(b, out) { if (!b) return out.identity(); out.copy(b.quaternion); for (let p = b.parent; p && p.isBone; p = p.parent) out.premultiply(p.quaternion); return out; }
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
  flocks: [], near: 9, sph: new THREE.Sphere(new V3(), 1.35), fru: new THREE.Frustum(), pm: new THREE.Matrix4(),
  init(scene) { // Soft contact shadows under people and cars keep them planted on the ground.
    this.scene = scene; const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const t = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.55, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }, false);
    this.blob = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 160); this.blob.frustumCulled = false; this.blob.renderOrder = 1; scene.add(this.blob); this.bm = new THREE.Matrix4(); this.bq = new Q(); this.bp = new V3(); this.bs = new V3(); }, attach(p) { p.root.add(p.h.mesh); this.scene.add(p.root); },
  draw(list) {
    const cam = Game.camera.position, C = Game.camera; this.built = false; C.updateMatrixWorld(); this.fru.setFromProjectionMatrix(this.pm.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse)); let close = 0;
    for (const p of list) {
      const d = Math.hypot(p.pos.x - cam.x, p.pos.y + 1.5 - cam.y, p.pos.z - cam.z), v = !p.hidden && !p.peek && d < 150, h = p.h, m = h.mesh; p.root.visible = v; h.skip = !v; if (!v) continue; const cast = d < 45; m.castShadow = cast; h.lod(d); if (d < 10) Skins.want(h.id, d); if (h.close) { close++; m.visible = true; p.root.updateMatrixWorld(); continue; } m.visible = false; this.sph.center.set(p.pos.x, p.pos.y + .9, p.pos.z); if (cast ? d < 24 || this.fru.intersectsSphere(this.sph) : this.fru.intersectsSphere(this.sph)) { p.root.updateMatrixWorld(); h.flock(cast).add(h.row); } else h.skip = true;
    } Bones.send(); for (const f of this.flocks) f.done(); const want = Look.of('face', 'view'); this.near = close > 13 ? Math.max(4.5, this.near * .97) : close < 10 ? Math.min(want, this.near * 1.02 + .02) : Math.min(want, this.near); Skins.tick();
    let n = 0; for (const p of list) if (n < 100 && !p.hidden && !p.seat && !p.swim && p.grounded && p.root.visible && Math.hypot(p.pos.x - cam.x, p.pos.z - cam.z) < 60) { const f = p.down ? 1 : 0; this.blob.setMatrixAt(n++, this.bm.compose(this.bp.set(p.pos.x - Math.sin(p.yaw) * f * .8, p.pos.y + .025, p.pos.z - Math.cos(p.yaw) * f * .8), this.bq.setFromAxisAngle(this.bs.set(0, 1, 0), p.yaw), this.bs.set(.85, 1, .7 + f * 1.4))); }
    for (const v of vehicles) if (n < 160 && v.kind === 'car' && !(v.air > .1) && Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z) < 110) { v.group.updateMatrixWorld(); this.bp.set(0, .045, 0).applyMatrix4(v.group.matrixWorld); this.blob.setMatrixAt(n++, this.bm.compose(this.bp, v.group.getWorldQuaternion(this.bq), this.bs.set(v.spec.w * 1.3, 1, v.spec.len * 1.16))); } this.blob.count = n; this.blob.instanceMatrix.needsUpdate = true;
    // The two street lamps nearest the player light up whoever stands under them.
    if ((W.night > .02 || W.lit > .02) && (this.k = (this.k || 0) + 1) % 12 === 1) { const f = Game.focus, L = Props.items.filter(i => i.k === 'lamp' && !i.rx && !i.rz && Math.abs(i.x - f.x) < 45 && Math.abs(i.z - f.z) < 45).sort((a, b) => dist2(a.x, a.z, f.x, f.z) - dist2(b.x, b.z, f.x, f.z)); W.lamps.forEach((l, i) => { if (!i && W.head || i > 7 - Watch.lit) return; const t = L[i]; if (t) l.position.set(t.x + Math.sin(t.ry) * 1.5, t.y + 5.9, t.z + Math.cos(t.ry) * 1.5); else l.position.y = -50; l.target.position.set(l.position.x + Math.sin(t ? t.ry : 0) * .8, l.position.y - 5, l.position.z + Math.cos(t ? t.ry : 0) * .8); }); } }
};
Object.assign(Crowd, { max: 110 });
