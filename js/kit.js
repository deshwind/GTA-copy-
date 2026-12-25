'use strict';
// Buildings assembled from parts modelled in Blender. Close ones draw every part; distant ones draw pictures baked from the same parts.
const Kit = {
  G: {}, info: {}, chunks: [], far: 95, U: { rooms: { value: null }, kA: { value: null }, kB: { value: null }, eyeN: { value: new THREE.Vector3(0, -999, 0) }, nearR: { value: 95 }, lit: { value: new THREE.Vector3() } },
  FRONT: /^[ABCEGLST]_/, CAST: /^(A_fire|A_ac|C_bal|S_awn|S_door|T_door|R_|H_|X_ac|V_awn|V_open|V_shop|V_t)/,
  load() {
    let layer = 0; for (const src of ['kit', 'kit3', 'kit4']) { const K = ASSETS[src], B = { p: unb64(K.p, Int16Array), n: unb64(K.n, Int8Array), c: unb64(K.c, Uint8Array), m: unb64(K.m, Uint8Array), u: unb64(K.u, Int16Array), i: unb64(K.i, Uint16Array) };
    for (const [name, v, nv, i, ni, sc, w, h, bb] of K.mods) {
      const g = new THREE.BufferGeometry(), p = new Float32Array(nv * 3); for (let k = 0; k < nv; k++) for (let e = 0; e < 3; e++) p[k * 3 + e] = B.p[(v + k) * 4 + e] * sc;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const at = (a, n, norm) => new THREE.BufferAttribute(a.slice(v * n, (v + nv) * n), n, norm); g.setAttribute('normal', at(B.n, 4, true)); g.attributes.normal.itemSize = 4; g.setAttribute('kc', at(B.c, 4, true)); g.setAttribute('mt', at(B.m, 4, false)); g.setAttribute('ruv', at(B.u, 2, false)); g.setIndex(new THREE.BufferAttribute(B.i.slice(i, i + ni), 1));
      this.G[name] = g; this.info[name] = { w, h, bb, n: ni / 3, layer: this.FRONT.test(name) ? layer++ : -1, list: [] };
    }
    delete ASSETS[src]; } this.layers = layer; this.mat = this.material(false); this.propMat = this.material(false, true);
    const im = IMG['rooms.c'], c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(256 * 256 * 4 * 18); x.translate(0, 256); x.scale(1, -1); for (let k = 0; k < 18; k++) { x.drawImage(im, k % 6 * 256, Math.floor(k / 6) * 256, 256, 256, 0, 0, 256, 256); d.set(x.getImageData(0, 0, 256, 256).data, k * 262144); } this.U.rooms.value = this.array(d, 256, 18, 8);
  },
  array(d, n, l, an) { const t = new THREE.DataTexture2DArray(d, n, n, l); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; },
  // far = flat pictures; loose = furniture and houses that carry their own colours the same way.
  material(far, prop) {
    const m = GFX.own(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, side: THREE.FrontSide }));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, GFX.U, this.U, { nite: U.night });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 iA,iB;flat varying vec4 vA,vB,vMT;varying vec4 vKC;varying vec2 vRU;varying vec3 vWP,vWN;${far ? 'attribute vec4 iL;attribute vec3 iC;uniform vec3 eyeN;uniform float nearR;varying vec2 vQ;' : 'attribute vec4 kc,mt;attribute vec2 ruv;'}${prop ? 'attribute float uSize;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vA=iA;vB=iB;vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(instanceMatrix)*objectNormal);${far ? 'vQ=uv;vMT=iL;vKC=vec4(1.);vRU=vec2((uv.x-.5)*iL.y,uv.y*iL.z)*.1;if(distance(iC,eyeN)<nearR)transformed=vec3(0.);' : 'vKC=kc;vMT=mt;vRU=ruv*.001;'}${prop ? 'if(distance(instanceMatrix[3].xyz,cameraPosition)>mix(95.,260.,step(4.,uSize)))transformed=vec3(0.);' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${TAP}uniform sampler2DArray rooms${far ? ',kA,kB' : ''};uniform float nite;uniform vec3 lit;flat varying vec4 vA,vB,vMT;varying vec4 vKC;varying vec2 vRU;varying vec3 vWP,vWN;${far ? 'varying vec2 vQ;' : ''}vec3 nm=vec3(0.),inn=vec3(0.);float rg=-1.,gls=0.,rgh=.8,mtl=0.;
        float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        vec3 accent(float r){int i=int(r*5.99);return i==0?vec3(.017,.058,.062):i==1?vec3(.195,.028,.016):i==2?vec3(.024,.044,.095):i==3?vec3(.047,.069,.036):i==4?vec3(.15,.1,.042):vec3(.02,.021,.023);}
        // Ray-box a furnished room behind the glass, then look it up in the rendered picture.
        vec3 room(vec2 q,vec2 rm,float ty,vec3 wn,float rnd){vec3 T=normalize(cross(vec3(0.,1.,0.),wn)),d=normalize(vWP-cameraPosition),D=vec3(dot(d,T)/rm.x,d.y/rm.y,max(.04,-dot(d,wn))/4.6);vec2 c=vec2(floor(q.x/rm.x+.5),floor(q.y/rm.y));vec3 P=vec3(q.x/rm.x+.5-c.x,q.y/rm.y-c.y,0.);
          vec3 k=(step(0.,D)-P)/(D+sign(D)*1e-5+1e-6);float t=min(k.x,min(k.y,k.z));vec3 H=P+D*t;float z=H.z*4.6,f=3.2/(3.2+z);vec2 u=clamp((H.xy-.5)*f+.5,.004,.996);vec2 sd=vec2(floor(rnd*255.+.5)+c.x*7.,c.y*13.+floor(wn.x*3.+.5)+floor(wn.z*5.+.5)+ty*31.);float a=h1(sd),b=h1(sd+17.),e=h1(sd+41.);if(b>.5)u.x=1.-u.x;
          float id=ty<.5?floor(a*8.):ty<1.5?6.+floor(a*4.):12.+floor(a*6.);if(ty<.5&&id>5.)id+=4.;vec3 r=texture(rooms,vec3(u,id)).rgb;r*=r;float on=step(e,ty<.5?lit.x:ty<1.5?lit.y:lit.z);float day=1.-nite;
          vec3 o=r*(day*mix(.10,.34,exp(-z*.45))*vec3(.92,1.,1.08)+on*mix(.22,1.15,nite)+.004);
          if(ty<1.5){float g=h1(sd+71.),yy=P.y*rm.y,cov=0.;vec3 bc=mix(vec3(.62,.58,.5),vec3(.42,.46,.48),h1(sd+5.));if(ty<.5){if(g>.52)cov=smoothstep(0.,.03,yy-mix(1.0,2.3,h1(sd+9.)));if(g<.3){float w=abs(P.x-.5)*rm.x;cov=max(cov,smoothstep(0.,.02,w-mix(.28,.5,h1(sd+3.))));bc*=.72+.28*sin(q.x*62.+sin(q.x*23.)*2.);}}else if(g>.55){cov=smoothstep(0.,.03,yy-mix(1.2,2.5,h1(sd+9.)));bc*=.8+.2*step(.35,fract(yy*17.));}
          o=mix(o,bc*(day*.34+on*nite*.42+.006),cov*.96);}return o;}`)
        .replace('#include <color_fragment>', `vec3 wn=normalize(vWN);${far ? `
          vec4 fa=texture(kA,vec3(vQ,vMT.x)),fb=texture(kB,vec3(vQ,vMT.x));vec3 fc=fa.rgb*fa.rgb;int L=int(vB.a*16.+.5);diffuseColor.rgb=vA.rgb*vA.rgb;if(L>0){${PHOTO}}
          diffuseColor.rgb=mix(mix(fc,fc*vB.rgb*vB.rgb,fa.a),diffuseColor.rgb*fc,fb.z);gls=fb.w;nm*=fb.z*.7;vec2 e2=fb.xy*2.-1.;if(length(e2)<.03)e2=vec2(0.);vec3 T2=normalize(cross(vec3(0.,1.,0.),wn));nm+=T2*e2.x+vec3(0.,e2.y,0.);rg=mix(.55,max(rg,.5),fb.z);rgh=rg;
          if(gls>.02){vec3 ii=room(vRU,vMT.yz*.1,vMT.w,wn,vA.a);inn=ii*gls;}` : `
          int kd=int(vMT.y+.5),L=int(vMT.x+.5);vec3 bc=vKC.rgb*vKC.rgb;if(kd==1){bc=vA.rgb*vA.rgb;L=int(vB.a*16.+.5);}else if(kd==2)bc=vB.rgb*vB.rgb;else if(kd==5)bc=accent(fract(vA.a*7.3));rgh=vMT.z/255.;mtl=vMT.w/255.;diffuseColor.rgb=bc;
          if(kd==3){gls=1.;if(vRU.x>8.5){inn=vec3(.05,.075,.08)*(1.-nite*.95);}else inn=room(vRU,floor(vKC.rg*255.+.5)/31.875,floor(vKC.b*2.55+.5),wn,vA.a)*mix(vec3(.86,.93,.9),vec3(.42,.5,.52),step(.3,mtl));vec2 pn=floor(vRU*vec2(1.3,.9)+floor(vA.a*37.));nm=vec3(h1(pn)-.5,h1(pn+9.)-.5,h1(pn+21.)-.5)*.022;}
          else if(kd==4){inn=bc*(.25+nite*5.);}else{if(L>0){${PHOTO}}diffuseColor.rgb*=mix(1.,vKC.a*vKC.a*.35+vKC.a*.65,.96);}`}
          diffuseColor.rgb*=mix(.7,1.,smoothstep(3.1,4.1,vWP.y+gNs(vWP.xz*1.3+vWP.y)*.6));`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${far ? 'mix(clamp(rgh,.3,1.),.06,smoothstep(.3,.8,gls))' : 'rg<0.?rgh:clamp(rg*1.05,.3,1.)'};`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=${far ? 'gls*.25' : 'mtl'};if(gls>.5)diffuseColor.rgb=mix(diffuseColor.rgb,${far ? 'vec3(.12,.15,.16)' : 'mix(vec3(.03),vec3(.2,.26,.27),mtl)'},smoothstep(.5,.8,gls));`)
        .replace('#include <normal_fragment_maps>', 'if(rg>=0.||gls>.5)normal=normalize((viewMatrix*vec4(normalize(wn+nm*.75),0.)).xyz);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=inn;');
    };
    m.customProgramCacheKey = () => 'kit' + far + prop + ('HQ' in m.defines); return m;
  },
  // Queue one part. chunk groups parts that switch detail together.
  add(chunk, name, x, y, z, yaw, sx, sy, sz, A, B) { const c = Math.cos(yaw), s = Math.sin(yaw); let l = chunk.parts[name]; if (!l) l = chunk.parts[name] = { m: [], a: [], b: [], n: 0 }; l.m.push(c * sx, 0, -s * sx, 0, 0, sy, 0, 0, s * sz, 0, c * sz, 0, x, y, z, 1); l.a.push(...A); l.b.push(...B); l.n++; const b = chunk.bb; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); return l; },
  chunk(always) { const c = { parts: {}, bb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], always }; this.chunks.push(c); return c; },
  bake(R) { // Photograph every wall part straight on: colour, and normal + wall + glass masks.
    const N = 128, S = 256, rt = new THREE.WebGLRenderTarget(S, S), dA = new Uint8Array(N * N * 4 * this.layers), dB = new Uint8Array(dA.length), buf = new Uint8Array(S * S * 4), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .1, 12);
    const mk = q => new THREE.ShaderMaterial({ uniforms: { q: { value: q } }, vertexShader: 'attribute vec4 kc,mt;varying vec4 c,t;varying vec3 n;void main(){c=kc;t=mt;n=normal.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float q;varying vec4 c,t;varying vec3 n;void main(){int k=int(t.y+.5);float w=k==1?1.:0.,g=k==3?1.:0.,ao=c.a;if(q<.5)gl_FragColor=vec4(k==1||k==2?vec3(sqrt(ao)):k==5?vec3(.2,.26,.28)*sqrt(ao):g>.5?vec3(.1):c.rgb*sqrt(ao),k==2?1.:0.);else gl_FragColor=vec4(normalize(n).xy*.5+.5,w,g);}' }), M = [mk(0), mk(1)], mesh = new THREE.Mesh(undefined, M[0]); mesh.frustumCulled = false; sc.add(mesh); const old = R.getClearColor(new THREE.Color()).clone(), oa = R.getClearAlpha(); R.setClearColor(0x000000, 0);
    for (const n in this.info) { const I = this.info[n]; if (I.layer < 0) continue; mesh.geometry = this.G[n]; cam.left = -I.w / 2; cam.right = I.w / 2; cam.top = I.h; cam.bottom = 0; cam.position.set(0, 0, 6); cam.updateProjectionMatrix(); M.forEach((m, k) => { mesh.material = m; R.setRenderTarget(rt); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, S, S, buf); const o = (k ? dB : dA), b0 = I.layer * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let e = 0; e < 4; e++) { const a = ((y * 2) * S + x * 2) * 4 + e; o[b0 + (y * N + x) * 4 + e] = (buf[a] + buf[a + 4] + buf[a + S * 4] + buf[a + S * 4 + 4]) >> 2; } }); }
    R.setRenderTarget(null); R.setClearColor(old, oa); rt.dispose(); this.U.kA.value = this.array(dA, N, this.layers, 8); this.U.kB.value = this.array(dB, N, this.layers, 4);
  },
  // Freeze all queued parts into buffers.
  finish(scene) {
    const cnt = {}; let nf = 0; for (const c of this.chunks) { c.p = new V3((c.bb[0] + c.bb[3]) / 2, (c.bb[1] + c.bb[4]) / 2 + 1.5, (c.bb[2] + c.bb[5]) / 2); c.r = Math.hypot(c.bb[3] - c.bb[0], c.bb[4] - c.bb[1], c.bb[5] - c.bb[2]) / 2 + 6; for (const k in c.parts) { const l = c.parts[k]; cnt[k] = (cnt[k] || 0) + l.n; if (this.info[k].layer >= 0) nf += l.n; l.m = new Float32Array(l.m); l.a = new Uint8Array(l.a); l.b = new Uint8Array(l.b); } }
    const mat = this.mat; this.mesh = {}; const inst = (g, cap) => { const h = new THREE.BufferGeometry(); h.index = g.index; for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); const mk = () => { const b = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true); b.setUsage(THREE.DynamicDrawUsage); return b; }; h.setAttribute('iA', mk()); h.setAttribute('iB', mk()); return h; };
    for (const k in cnt) { const I = this.info[k], cap = Math.min(cnt[k], I.n > 2000 ? 40 : 2600), m = new THREE.InstancedMesh(inst(this.G[k], cap), mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = this.CAST.test(k); m.count = 0; m.cap = cap; this.mesh[k] = m; scene.add(m); }
    // One draw for every distant wall in the city.
    const q = new THREE.PlaneGeometry(1, 1); q.translate(0, .5, 0); const F = new THREE.InstancedMesh(q, this.material(true), nf), A = new Uint8Array(nf * 4), B = new Uint8Array(nf * 4), L = new Uint8Array(nf * 4), C = new Float32Array(nf * 3), M = F.instanceMatrix.array; let n = 0;
    for (const c of this.chunks) for (const k in c.parts) { const I = this.info[k], l = c.parts[k]; if (I.layer < 0) continue; A.set(l.a, n * 4); B.set(l.b, n * 4); const ty = 'GEBT'.includes(k[0]) || k[0] === 'L' ? 1 : k[0] === 'S' ? 2 : 0; for (let i = 0; i < l.n; i++, n++) { M.set(l.m.subarray(i * 16, i * 16 + 16), n * 16); for (let e = 0; e < 3; e++) { M[n * 16 + e] *= I.w; M[n * 16 + 4 + e] *= I.h; } L.set([I.layer, Math.round(I.w * 10), Math.round(I.h * 10), ty], n * 4); C.set([c.p.x, c.p.y, c.p.z], n * 3); } }
    q.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4, true)); q.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4, true)); q.setAttribute('iL', new THREE.InstancedBufferAttribute(L, 4, false)); q.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); F.frustumCulled = false; F.receiveShadow = true; this.farMesh = F; scene.add(F); this.total = n;
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere();
  },
  hours: h => { const ev = smooth(17, 20, h) + (h < 7 ? 1 : 0), late = h > 21 ? smooth(21.5, 24.5, h) : h < 7 ? 1 : 0; return [lerp(.06, .62, ev) * (1 - late * .74), lerp(.72, .5, ev) * (1 - late * .72), lerp(.95, .92, ev) * (1 - late * .45)]; },
  update(cam) {
    this.U.lit.value.set(...this.hours(W.hour)); const R = this.U.nearR.value = this.far, eye = this.U.eyeN.value.copy(cam.position); cam.updateMatrixWorld(); this.pm.multiplyMatrices(cam.projectionMatrix, this.pm.copy(cam.matrixWorld).invert()); this.fr.setFromProjectionMatrix(this.pm); const vis = [], v = Look.q.view, ka = [.5, .75, 1, 1, 1.1][v], kl = [.35, .6, 1, 1, 1.4][v]; let key = v;
    this.chunks.forEach((c, i) => { const d = c.p.distanceTo(eye); if (d > (c.always * ka || R) || c.min && d < c.min) return; this.sp.center.copy(c.p); this.sp.radius = c.r + (c.always ? 6 : 0); if (!this.fr.intersectsSphere(this.sp)) return; vis.push([d, c]); key = (Math.imul(key, 31) + i * 2 + (c.lod && d > c.lod * kl ? 1 : 0)) | 0; }); if (key === this.key) return; this.key = key; vis.sort((a, b) => a[0] - b[0]);
    for (const k in this.mesh) this.mesh[k].count = 0;
    for (const [d, c] of vis) for (let k in c.parts) { const l = c.parts[k]; if (c.lod && k[0] === 'H') { const lite = k.endsWith('l'); if (lite !== d > c.lod * kl) continue; } const m = this.mesh[k], n = Math.min(l.n, m.cap - m.count); if (n <= 0) continue; m.instanceMatrix.array.set(n < l.n ? l.m.subarray(0, n * 16) : l.m, m.count * 16); m.geometry.attributes.iA.array.set(n < l.n ? l.a.subarray(0, n * 4) : l.a, m.count * 4); m.geometry.attributes.iB.array.set(n < l.n ? l.b.subarray(0, n * 4) : l.b, m.count * 4); m.count += n; }
    let t = 0; for (const k in this.mesh) { const m = this.mesh[k], n = m.count; m.visible = n > 0; if (!n) continue; t += n * this.info[k].n; for (const [a, s] of [[m.instanceMatrix, 16], [m.geometry.attributes.iA, 4], [m.geometry.attributes.iB, 4]]) { a.updateRange.offset = 0; a.updateRange.count = n * s; a.needsUpdate = true; } } this.tris = t;
  }
};
