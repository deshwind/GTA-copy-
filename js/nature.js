'use strict';
// Everything scanned from real life: trees, shrubs, grass, rocks and street objects, sharing one stack of textures.
// Near plants use a few hundred photographed leaf clusters, middle distance a third of them, and far ones a picture taken from eight sides.
const Scan = {
  G: {}, I: {}, n: 0, U: { scA: { value: null }, scN: { value: null } },
  load() {
    const D = ASSETS.scan, B = { p: unb64(D.p, Int16Array), n: unb64(D.n, Int8Array), u: unb64(D.u, Int16Array), s: unb64(D.s, Uint8Array), i: unb64(D.i, Uint16Array) }; this.n = D.layers;
    for (const [name, lod, v, nv, i, ni, sc, bb] of D.geo) {
      const g = new THREE.BufferGeometry(), p = new Float32Array(nv * 3), u = new Float32Array(nv * 2); for (let k = 0; k < nv; k++) { for (let e = 0; e < 3; e++) p[k * 3 + e] = B.p[(v + k) * 4 + e] * sc; u[k * 2] = B.u[(v + k) * 2] / 4096; u[k * 2 + 1] = B.u[(v + k) * 2 + 1] / 4096; }
      const no = new Int8Array(nv * 3); for (let k = 0; k < nv; k++) for (let e = 0; e < 3; e++) no[k * 3 + e] = B.n[(v + k) * 4 + e];
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('sl', new THREE.BufferAttribute(B.s.slice(v * 4, (v + nv) * 4), 4)); g.setIndex(new THREE.BufferAttribute(B.i.slice(i, i + ni), 1)); (this.G[name] = this.G[name] || [])[lod] = g; if (!lod) this.I[name] = { bb, h: bb[4], w: Math.max(-bb[0], bb[3], -bb[2], bb[5]) };
    }
    const mk = (q, n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(n * n * 4 * this.n); g.globalCompositeOperation = 'copy'; for (let k = 0; k < this.n; k++) { g.drawImage(IMG['scan.' + q + k], 0, 0, n, n); d.set(g.getImageData(0, 0, n, n).data, k * n * n * 4); delete IMG['scan.' + q + k]; } const t = Kit.array(d, n, this.n, 4); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    this.base = [mk('c', 512), mk('n', 256)]; [this.U.scA.value, this.U.scN.value] = this.base; delete ASSETS.scan; this.leaf = this.mat(true); this.solid = this.mat(false); this.depth = this.shade();
  },
  SWAY: `float sph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2,shh=max(0.,position.y-.8);transformed+=vec3(sin(time*1.1+sph)+.5*sin(time*2.3+sph*2.),0.,cos(time*.9+sph))*min(shh*.009,.09)*GW;
    if(sl.w>.5){float sfp=sl.z*.0246+sph,sk=min(1.,position.y*2.2);transformed+=vec3(sin(time*2.6+sfp*5.+position.y),sin(time*3.1+sfp*9.)*.6,cos(time*2.2+sfp*7.+position.x))*.022*sk*GW;}`,
  CUT: `if(vSL.w>.5){vec2 tq=vSU*vec2(textureSize(scA,0).xy);float lv=max(0.,.5*log2(max(dot(dFdx(tq),dFdx(tq)),dot(dFdy(tq),dFdy(tq)))));float a=sc.a*(1.+min(lv,5.)*.13);a=(a-.45)/max(fwidth(a),.06)+.5;if(a<LIM)discard;}`,
  mat(two, wet) {
    const m = GFX.own(new THREE.MeshStandardMaterial({ side: two ? THREE.DoubleSide : THREE.FrontSide, roughness: 1, metalness: 0 }));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.U, { time: U.time });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define GW 1.\nuniform float time;attribute vec4 sl;varying vec2 vSU;flat varying vec4 vSL;varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSU=uv;vSL=sl;vAO=sl.y/255.;' + (two ? this.SWAY : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray;uniform sampler2DArray scA,scN;varying vec2 vSU;flat varying vec4 vSL;varying float vAO;
        vec3 sbump(vec3 N,vec3 p,vec2 u,vec3 m){vec3 q0=dFdx(p),q1=dFdy(p);vec2 s0=dFdx(u),s1=dFdy(u);vec3 a=cross(q1,N),b=cross(N,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B)),k=d<1e-20?0.:inversesqrt(d);return normalize(T*(m.x*k)+B*(m.y*k)+N*m.z);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 sc=texture(scA,vec3(vSU,vSL.x)),sn=texture(scN,vec3(vSU,vSL.x));${this.CUT.replace('LIM', 'mix(.5,.12+.76*gIgn(gl_FragCoord.xy+GV[0].y*5.588),GV[3].w)')}
        diffuseColor.rgb*=sc.rgb*sc.rgb*(sc.rgb*.305+.695)*mix(.62,1.,vAO);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSL.w>.5?max(.55,sn.b*.95):clamp(sn.b,.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSL.w>.5?0.:sn.a;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=gl_FrontFacing?1.:-1.;vec3 normal=normalize(vNormal);' + (two ? 'if(vSL.w<.5)normal*=faceDirection;' : '') + 'vec3 geometryNormal=normal;')
        .replace('#include <normal_fragment_maps>', 'normal=sbump(normal,-vViewPosition,vSU,vSL.w>.5?vec3((sn.xy*2.-1.)*.55,1.):vec3(sn.xy*2.-1.,sqrt(max(.05,1.-dot(sn.xy*2.-1.,sn.xy*2.-1.)))));')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vAO;reflectedLight.indirectSpecular*=vAO*vAO*(vSL.w>.5?.5:1.);
        #if NUM_DIR_LIGHTS > 0
        if(vSL.w>.5){reflectedLight.directSpecular*=.28;}
        if(vSL.w>.5)reflectedLight.directDiffuse+=gSun*diffuseColor.rgb*vec3(1.25,1.2,.42)*(.1+.36*pow(max(0.,dot(normalize(vViewPosition),-directionalLights[0].direction)),3.))*mix(.3,1.,vAO);
        #endif`);
    }; m.customProgramCacheKey = () => 'scan' + two; return m;
  },
  shade() { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, this.U, { time: U.time }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define GW 1.\nuniform float time;attribute vec4 sl;varying vec2 vSU;flat varying vec4 vSL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSU=uv;vSL=sl;' + this.SWAY); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray scA;varying vec2 vSU;flat varying vec4 vSL;').replace('#include <map_fragment>', 'if(vSL.w>.5){float a=texture(scA,vec3(vSU,vSL.x)).a;if(a<.4)discard;}'); }; d.customProgramCacheKey = () => 'scand'; return d; }
};

const Flora = {
  S: {}, list: [], t: 0, at: new THREE.Vector3(1e9, 0, 0), look: new THREE.Vector3(),
  add(k, x, y, z, s, yaw, r = 1, g = 1, b = 1) { (this.S[k] = this.S[k] || []).push([x, y, z, s, yaw, r, g, b]); },
  // Photograph each kind from eight sides: colour, and which way every bit of it faces.
  bake(R, names) {
    const N = 256, o = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, format: THREE.RGBAFormat }, A = new THREE.WebGLRenderTarget(N * 8, N * names.length, o), B = new THREE.WebGLRenderTarget(N * 8, N * names.length, o), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .1, 200), oc = R.getClearColor(new THREE.Color()).clone(), oa = R.getClearAlpha();
    const mk = q => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.U = this.U || { ...Scan.U }, vertexShader: 'attribute vec4 sl;varying vec2 vSU;flat varying vec4 vSL;varying vec3 n;void main(){vSU=uv;vSL=sl;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `precision highp sampler2DArray;uniform sampler2DArray scA;varying vec2 vSU;flat varying vec4 vSL;varying vec3 n;void main(){vec4 sc=texture(scA,vec3(vSU,vSL.x),-.7);if(vSL.w>.5&&sc.a<.4)discard;float ao=vSL.y/255.;${q ? 'vec3 m=normalize(n);if(vSL.w<.5&&!gl_FrontFacing)m=-m;gl_FragColor=vec4(m*.5+.5,ao);' : 'vec3 c=sc.rgb*sc.rgb*(sc.rgb*.305+.695)*mix(.62,1.,ao);gl_FragColor=vec4(sqrt(c),1.);'}}` });
    const M = [mk(0), mk(1)], mesh = new THREE.Mesh(undefined, M[0]); mesh.frustumCulled = false; sc.add(mesh); [A, B].forEach((T, q) => { mesh.material = M[q]; R.setRenderTarget(T); R.setClearColor(q ? 0x80ff80 : 0x4d5638, 0); R.clear(); T.texture.generateMipmaps = false; const ac = R.autoClear; R.autoClear = false; names.forEach((k, j) => { const I = Scan.I[k], w = I.w * 1.04; mesh.geometry = Scan.G[k][0]; cam.left = -w; cam.right = w; cam.top = I.h * 1.02; cam.bottom = 0; cam.updateProjectionMatrix(); for (let v = 0; v < 8; v++) { const a = v * Math.PI / 4; cam.position.set(Math.sin(a) * 90, 0, Math.cos(a) * 90); cam.rotation.set(0, a, 0); T.viewport.set(v * N, j * N, N, N); T.scissor.set(v * N, j * N, N, N); T.scissorTest = true; T.texture.generateMipmaps = j === names.length - 1 && v === 7; R.setRenderTarget(T); R.render(sc, cam); } }); R.autoClear = ac; T.scissorTest = false; }); R.setRenderTarget(null); R.setClearColor(oc, oa); return [A.texture, B.texture];
  },
  card(tx, rows) {
    const m = GFX.own(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide })), u = { fA: { value: tx[0] }, fB: { value: tx[1] } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iS;varying vec2 vQ;flat varying vec4 vR;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace('#include <begin_vertex>', `vec3 co=instanceMatrix[3].xyz,tc=cameraPosition-co;float sz=length(instanceMatrix[0].xyz);vec2 fd=normalize(tc.xz+1e-4);vec3 lc=vec3(dot(instanceMatrix[0].xyz,vec3(fd.x,0.,fd.y)),0.,dot(instanceMatrix[2].xyz,vec3(fd.x,0.,fd.y)));float vw=mod(floor(atan(lc.x,lc.z)/6.2831853*8.+.5),8.);
        vQ=vec2((vw+uv.x)/8.,(iS.x+uv.y)/${rows}.);vR=vec4(instanceMatrix[0].x/sz,instanceMatrix[0].z/sz,(iS.x+.004)/${rows}.,(iS.x+.996)/${rows}.);vec3 wp0=vec3(fd.y,0.,-fd.x)*(uv.x-.5)*2.*iS.y*sz+vec3(0.,uv.y*iS.z*sz,0.);vec3 transformed=vec3(dot(wp0,instanceMatrix[0].xyz),wp0.y*sz,dot(wp0,instanceMatrix[2].xyz))/(sz*sz);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D fA,fB;varying vec2 vQ;flat varying vec4 vR;').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 fq=vec2(vQ.x,clamp(vQ.y,vR.z,vR.w));vec4 fa=texture2D(fA,fq),fb=texture2D(fB,fq);vec2 tq=vQ*vec2(2048.,${rows * 256}.);float lv=max(0.,.5*log2(max(dot(dFdx(tq),dFdx(tq)),dot(dFdy(tq),dFdy(tq)))));if(fa.a*(1.+lv*.09)<mix(.4,.12+.6*gIgn(gl_FragCoord.xy+GV[0].y*5.588),GV[3].w))discard;fa.rgb/=max(fa.a,.35);diffuseColor.rgb*=min(fa.rgb,vec3(1.))*min(fa.rgb,vec3(1.));float fao=fb.a/max(fa.a,.35);`)
        .replace('#include <normal_fragment_begin>', 'vec3 fn=fb.xyz*2.-1.;fn=vec3(vR.x*fn.x-vR.y*fn.z,fn.y,vR.y*fn.x+vR.x*fn.z);vec3 normal=normalize((viewMatrix*vec4(fn,0.)).xyz);vec3 geometryNormal=normal;').replace('#include <normal_fragment_maps>', '')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=clamp(fao,0.,1.);reflectedLight.indirectSpecular*=.2;
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse+=gSun*diffuseColor.rgb*vec3(1.2,1.15,.45)*(.1+.45*pow(max(0.,dot(normalize(vViewPosition),-directionalLights[0].direction)),3.))*clamp(fao,.3,1.);
        #endif`); }; m.customProgramCacheKey = () => 'scanfar'; return m;
  },
  finish(scene, R) {
    const names = Object.keys(this.S), col_ = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), tx = this.bake(R, names); let all = 0;
    names.forEach((k, row) => { const L = this.S[k], n = L.length, M = new Float32Array(n * 16), C = new Float32Array(n * 3), I = Scan.I[k]; all += n; L.forEach((t, i) => { m4.compose(new V3(t[0], t[1], t[2]), q.setFromAxisAngle(up, t[4]), new V3(t[3], t[3], t[3])).toArray(M, i * 16); C[i * 3] = t[5]; C[i * 3 + 1] = t[6]; C[i * 3 + 2] = t[7]; });
      const plant = k !== 'ccar' && !/bould|cliff/.test(k), lod = [0, 1].map(l => { const cap = Math.min(n, l ? 420 : 160), g = Scan.G[k][l], I2 = new THREE.InstancedMesh(g, plant ? Scan.leaf : Scan.solid, cap); I2.instanceMatrix.setUsage(THREE.DynamicDrawUsage); I2.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); I2.instanceColor.setUsage(THREE.DynamicDrawUsage); I2.frustumCulled = false; I2.castShadow = I2.receiveShadow = true; if (plant) I2.customDepthMaterial = Scan.depth; I2.count = 0; I2.cap = cap; scene.add(I2); return I2; }); Probe.show(lod[1]); this.list.push({ k, row, n, M, C, lod, w: I.w * 1.04, h: I.h * 1.02, big: clamp(I.h * L[0][3] / 7, .42, 1.7) }); });
    const g = new THREE.PlaneGeometry(1, 1), F = this.far = new THREE.InstancedMesh(g, this.card(tx, names.length), all); F.instanceMatrix.setUsage(THREE.DynamicDrawUsage); F.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(all * 3), 3); F.instanceColor.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(all * 3), 3)); g.attributes.iS.setUsage(THREE.DynamicDrawUsage); F.frustumCulled = false; F.receiveShadow = true; F.count = 0; scene.add(F); Probe.show(F); this.S = null;
  },
  // Sort every plant into near, middle or far, whenever the view has moved enough to matter.
  update(cam) {
    const c = cam.position, f = cam.getWorldDirection(this.fw = this.fw || new THREE.Vector3()); if (this.key === Look.q.plant * 9 + Look.q.view && this.t++ % 3 | 0 || this.key === Look.q.plant * 9 + Look.q.view && c.distanceToSquared(this.at) < 2 && f.dot(this.look) > .985) return; this.key = Look.q.plant * 9 + Look.q.view; this.at.copy(c); this.look.copy(f);
    const v = Look.q.plant, r0 = [0, 13, 26, 48][v] * (Look.q.view > 3 ? 1.25 : 1), r1 = [20, 40, 66, 105][v] * (Look.q.view > 3 ? 1.3 : 1), end = [220, 420, 900, 1600][v], F = this.far, fm = F.instanceMatrix.array, fc = F.instanceColor.array, fs = F.geometry.attributes.iS.array; let nf = 0;
    for (const S of this.list) { const M = S.M, C = S.C, a0 = (r0 * S.big) ** 2, a1 = (r1 * S.big) ** 2, a2 = (end * Math.min(1, S.big * 1.4)) ** 2, L = S.lod; let n0 = 0, n1 = 0;
      for (let i = 0; i < S.n; i++) { const j = i * 16, x = M[j + 12] - c.x, y = M[j + 13] - c.y, z = M[j + 14] - c.z, d = x * x + y * y + z * z; if (d > a2) continue; const ah = x * f.x + y * f.y + z * f.z; if (ah < -26) continue; let T, o, q; if (d < a0 && n0 < L[0].cap) { T = L[0]; q = n0++; } else if (d < a1 && n1 < L[1].cap) { T = L[1]; q = n1++; } else { if (ah < -4) continue; q = nf++; fs[q * 3] = S.row; fs[q * 3 + 1] = S.w; fs[q * 3 + 2] = S.h; T = null; } const m = T ? T.instanceMatrix.array : fm, k = T ? T.instanceColor.array : fc; o = q * 16; for (let e = 0; e < 16; e++) m[o + e] = M[j + e]; k[q * 3] = C[i * 3]; k[q * 3 + 1] = C[i * 3 + 1]; k[q * 3 + 2] = C[i * 3 + 2]; }
      for (const [T, n] of [[L[0], n0], [L[1], n1]]) { T.count = n; T.visible = n > 0; if (n) for (const [a, s] of [[T.instanceMatrix, 16], [T.instanceColor, 3]]) { a.updateRange.count = n * s; a.needsUpdate = true; } } }
    F.count = nf; F.visible = nf > 0; if (nf) for (const [a, s] of [[F.instanceMatrix, 16], [F.instanceColor, 3], [F.geometry.attributes.iS, 3]]) { a.updateRange.count = nf * s; a.needsUpdate = true; }
  }
};
// Decide which kind of tree stands where, then fill gardens, parks and hills with shrubs and rocks.
function buildTrees(T) {
  const R = RNG(912), tint = () => { const g = R.r(.82, 1.14); return [g * R.r(.94, 1.12), g, g * R.r(.86, 1.02)]; }, put = (k, x, y, z, s, sink = .04) => Flora.add(k, x, y - sink * s, z, s, R() * TAU, ...tint());
  for (const [x, y, z, s] of T.palm) { const avenue = Math.floor((x + 217) / 70) * 3 + Math.floor((z + 217) / 70) * 5; if (z > 225 ? R() < .4 : avenue % 3 === 0) put('palw', x, y, z, s * R.r(.8, 1.15)); else { put('palm', x, y, z, s * 1.05); const t = Flora.S.palm[Flora.S.palm.length - 1]; t[5] *= .74; t[6] *= .9; t[7] *= 1.25; } }
  for (const [x, y, z, s] of T.round) { const city = inCity(x, z); if (city && s < .95) R() < .5 ? put('isla', x, y, z, s * 1.2) : put('smal', x, y, z, s * 1.3); else if (city) R() < .55 ? put('jaca', x, y, z, s * .36) : put('smal', x, y, z, s * 1.5); else { const q = R(); q < .4 ? put('jaca', x, y, z, s * .34) : q < .7 ? put('isla', x, y, z, s * 1.35) : put('smal', x, y, z, s * 1.4); } }
  for (const [x, y, z, s] of T.pine) R() < .55 ? put('pina', x, y, z, s * .5, .5) : put('pinb', x, y, z, s * .62, .5);
  const clear = (x, z, r) => { for (const b of Solid.near(x, z)) if (b.round ? dist2(b.x, b.z, x, z) < r + (b.r || .3) : x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false; return true; };
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { const t = LAYOUT[j][i], x = GRID0 + 35 + i * PITCH, z = GRID0 + 35 + j * PITCH, y = CITY_Y + KERB; if (t !== 'H' && t !== 'P') continue; for (let k = 0; k < (t === 'H' ? 46 : 40); k++) { const X = x + R.r(-22.4, 22.4), Z = z + R.r(-22.4, 22.4); if (t === 'P' && (Math.abs(X - x) < 2.6 || Math.abs(Z - z) < 2.6 || Math.hypot(X - x, Z - z) < 7) || !clear(X, Z, .75) || t === 'H' && clear(X, Z, 2.2)) continue; put(R() < .5 ? 'shra' : 'shrb', X, y, Z, R.r(.55, .95), 0); } }
  for (let k = 0, n = 0; k < 9000 && n < 1150; k++) { const x = R.r(-610, -228), z = R.r(-320, 320), y = terrainH(x, z), q = roadDist[Math.round((z - Z0) / CELL) * NX + Math.round((x - X0) / CELL)]; if (y < 2.9 || q < 8.5 || x > -330 && z > 52 && z < 205 || dist2(x, z, -402, -92) < 20 || vnoise(x / 26 + 3, z / 26) < .5 && R() < .85) continue; n++; put(R() < .55 ? 'shra' : 'shrb', x, y, z, R.r(.5, 1.25), .08); }
  const slope = (x, z) => Math.hypot(terrainH(x + 3, z) - terrainH(x - 3, z), terrainH(x, z + 3) - terrainH(x, z - 3)) / 6, stone = (k, x, z, s, sink) => { const g = R.r(.8, 1.1); Flora.add(k, x, terrainH(x, z) - sink * s, z, s, R() * TAU, g, g * .98, g * .95); };
  for (let k = 0, n = 0; k < 6000 && n < 230; k++) { const x = R.r(-610, 330), z = R.r(-330, 330), y = terrainH(x, z), q = roadDist[Math.round((z - Z0) / CELL) * NX + Math.round((x - X0) / CELL)]; if (y < .4 || q < 9 || x > -232 && z > -228 || dist2(x, z, 100, -240) < 26 || dist2(x, z, 320, -236) < 14 || dist2(x, z, -402, -92) < 24 || x > -330 && x < -230 && z > 52 && z < 205) continue; if (slope(x, z) < .3 && y > 3.4 && R() < .8) continue; n++; const s = R.r(.5, 1) ** 2 * 2.1 + .3; stone('boulder2', x, z, s, .22); if (s > .9) Solid.post(x, z, s * .75, y - 1, y + s * .6); }
  for (let k = 0, n = 0; k < 4000 && n < 26; k++) { const x = R.r(-600, 340), z = R.r(-330, 330), q = roadDist[Math.round((z - Z0) / CELL) * NX + Math.round((x - X0) / CELL)]; if (x > -245 && z > -240 || terrainH(x, z) < 1.2 || q < 20 || slope(x, z) < .42 || dist2(x, z, 320, -236) < 16 || dist2(x, z, -402, -92) < 34) continue; n++; const s = R.r(.35, .8), y = terrainH(x, z); stone('cliff', x, z, s, 2.2); Solid.post(x, z, 3.2 * s, y - 2, y + 3.6 * s); }
}

/* ---------- grass ---------- */
const Grass = {
  R: 30, max: 14000,
  init(scene) {
    this.G = [0, 1, 2, 3].map(v => { const g = Scan.G['grass' + v][0], M = new THREE.InstancedMesh(g, Scan.leaf, this.max / 4); M.frustumCulled = false; M.receiveShadow = true; const c = new THREE.Color(), P = Array.from({ length: this.max / 4 }, () => [rand(-this.R, this.R), rand(-this.R, this.R), rand(TAU), rand(.62, 1.25), 1e9, 1e9]); P.forEach((p, i) => { const q = rand(.85, 1.25); M.setColorAt(i, c.setRGB(q * rand(.72, 1), q, q * rand(.5, .7))); M.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); }); M.count = 0; scene.add(M); return { M, P }; });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new V3(); this.v = new V3(); this.up = new V3(0, 1, 0);
  },
  ok(x, z) { if (inCity(x, z)) { const fx = ((x - GRID0) % PITCH + PITCH) % PITCH, fz = ((z - GRID0) % PITCH + PITCH) % PITCH; if (Math.abs(fx - 35) > 23.2 || Math.abs(fz - 35) > 23.2) return 0; const t = LAYOUT[clamp(Math.floor((z - GRID0) / PITCH), 0, 5)][clamp(Math.floor((x - GRID0) / PITCH), 0, 6)]; if (t !== 'H' && t !== 'P') return 0; if (t === 'P' && (Math.abs(fx - 35) < 1.9 || Math.abs(fz - 35) < 1.9 || Math.hypot(fx - 35, fz - 35) < 5.6)) return 0; for (const b of Solid.near(x, z)) if (!b.round && x > b.x0 - .2 && x < b.x1 + .2 && z > b.z0 - .2 && z < b.z1 + .2) return 0; return .42; } if (z > 236 && x > -215 && x < 292 || x > 289.6 && z > 36 && z < 234 || x > 286 && x < 287.7 && Math.abs(z) < 218 || onRoad(x, z) || terrainH(x, z) < 2.85) return 0; for (const b of Solid.near(x, z)) if (!b.round && x > b.x0 - .2 && x < b.x1 + .2 && z > b.z0 - .2 && z < b.z1 + .2) return 0; const s = Math.hypot(terrainH(x + 2, z) - terrainH(x - 2, z), terrainH(x, z + 2) - terrainH(x, z - 2)) / 4; return s > .62 ? (vnoise(x / 2, z / 2) > .62 ? .7 : 0) : vnoise(x / 11, z / 11) < .3 ? .55 : 1; },
  update(f) {
    if (this.fx !== undefined && Math.abs(f.x - this.fx) < .4 && Math.abs(f.z - this.fz) < .4 && this.fy === f.y > 60 && this.fn === Look.of('grass', 'plant')) return; this.fx = f.x; this.fz = f.z; this.fy = f.y > 60; this.fn = Look.of('grass', 'plant');
    const N = Look.of('grass', 'plant') / 4, D = this.R * 2, on = f.y < 60 + terrainH(f.x, f.z); this.G.forEach(({ M, P }, gi) => { let ch = false; for (let k = 0; k < N; k++) { const p = P[k], x = f.x + (((p[0] - f.x) % D + D * 1.5) % D) - this.R, z = f.z + (((p[1] - f.z) % D + D * 1.5) % D) - this.R; if (Math.abs(x - p[4]) < .01 && Math.abs(z - p[5]) < .01) continue; p[4] = x; p[5] = z; ch = true; const g = this.ok(x, z), s = g * p[3]; M.setMatrixAt(k, this.m.compose(this.v.set(x, g ? groundAt(x, z, terrainH(x, z) + 1.2) - .02 : -9, z), this.q.setFromAxisAngle(this.up, p[2]), this.s.set(s > 0 ? Math.max(s, .62) : 0, s, s > 0 ? Math.max(s, .62) : 0))); } M.count = N; if (ch) M.instanceMatrix.needsUpdate = true; M.visible = on; });
  }
};
const Trees = { n: 0, update(cam) { Flora.update(cam); } };
