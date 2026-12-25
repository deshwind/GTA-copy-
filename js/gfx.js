'use strict';
// Asset loading, photographic surface materials, and the HDR post-processing chain.
const ASSETS = {}, IMG = {};
function ASSET(k, d) { ASSETS[k] = d; }
const SURF = ['asphalt', 'paving', 'concrete', 'plaster', 'brick', 'roof', 'steel', 'planks', 'cobble', 'grass', 'sand', 'rock', 'cracks', 'forest', 'floor', 'cliff'], SCALE = [3, 2.6, 4, 3.2, 2.1, 2.6, 3, 2.2, 2.4, 2.8, 5, 6, 4.2, 2.6, 3, 14];
const FACADES = [], CAST = ['juno', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'nurse', 'doc', 'chef', 'builder', 'thug', 'watch', 'swat'];
const LAY = {}; SURF.forEach((s, i) => LAY[s] = i + 1);
// Reads photo surface L. With HQ on, loose surfaces mix two shifted copies so the photo never visibly repeats.
const TAP = `precision highp sampler2DArray;uniform sampler2DArray colA,nrmA;
        vec3 gd(vec3 c){return c*c*(c*.305+.695);}
        vec3 lay(vec2 p,int L){return gd(texture(colA,vec3(p,float(L-1))).rgb);}
        void tap(vec2 p,int L,bool loose,out vec4 c,out vec4 n){float l=float(L-1);
        #ifdef HQ
          if(loose){float k=gNs(p*.31+3.7)*7.,i=floor(k),f=fract(k);vec2 oa=sin(vec2(3.,7.)*i)*.5,ob=sin(vec2(3.,7.)*(i+1.))*.5,dx=dFdx(p),dy=dFdy(p);vec4 a=textureGrad(colA,vec3(p+oa,l),dx,dy),b=textureGrad(colA,vec3(p+ob,l),dx,dy);float w=smoothstep(.25,.75,f+(b.a-a.a)*.35);c=mix(a,b,w);n=mix(textureGrad(nrmA,vec3(p+oa,l),dx,dy),textureGrad(nrmA,vec3(p+ob,l),dx,dy),w);c.rgb=gd(c.rgb);return;}
        #endif
          c=texture(colA,vec3(p,l));c.rgb=gd(c.rgb);n=texture(nrmA,vec3(p,l));}
`;
// Lays photo surface L over a wall or floor at its world position, tinting diffuseColor and setting the bump (nm) and roughness (rg).
const PHOTO = `float sc[17]=float[17](1.,${SCALE.map(x => x.toFixed(1)).join()});vec3 an=abs(wn);vec2 q;int ax=an.y>.6?1:(an.x>an.z?0:2);if(L==3&&ax==1)L=15;q=ax==1?vWP.xz:(ax==0?vec2(-vWP.z*sign(wn.x),vWP.y):vec2(vWP.x*sign(wn.z),vWP.y));q/=sc[L];
        vec4 cc,nn;tap(q,L,L<3||L>9,cc,nn);float mac=dot(lay(q*.11+.37,L),vec3(.333))*2.38;diffuseColor.rgb*=cc.rgb*2.38*mix(1.,mac,.35);vec2 e=nn.xy*2.-1.;nm=ax==1?vec3(e.x,0.,-e.y):(ax==0?vec3(0.,e.y,-e.x*sign(wn.x)):vec3(e.x*sign(wn.z),e.y,0.));rg=nn.z;
        if(ax!=1&&(L==3||L==4||L==5||L==7)){float dr=gNs(vec2(q.x*sc[L]*1.7,q.y*sc[L]*.09))*.6+gNs(vec2(q.x*sc[L]*6.,q.y*sc[L]*.3))*.4;diffuseColor.rgb*=mix(.8,1.06,smoothstep(.22,.7,dr));}`;
// Streets: kerbs, slabs, gutters, wheel-polished lanes, repairs, cracks and worn paint, worked out from where the road runs.
const STREET = `if(an.y>.6||L==2){bool town=vWP.x>-217.2&&vWP.x<287.2&&vWP.z>-217.2&&vWP.z<217.2&&vWP.y>2.7&&vWP.y<3.3;
        if(L==1){float paint=smoothstep(.2,.32,vColor.r),al=dot(cc.rgb,vec3(.333))*2.38;float big=gNs(vWP.xz*.07)*.6+gNs(vWP.xz*.31)*.4;vec3 road=vec3(.074,.073,.071)*mix(.8,1.3,big)*al;float rr=nn.z*.98;
          if(town){vec2 ct=mod(vWP.xz+210.,70.),od=min(ct,70.-ct);bool ns=od.x<od.y;float o=ns?od.x:od.y,cr=ns?od.y:od.x,u=ns?vWP.z:vWP.x;float side=ns?sign(35.-ct.x):sign(35.-ct.y),open=smoothstep(7.,10.,cr);
            float wob=(gNs(vec2(u*.05,side*3.))-.5)*.5,tr=(exp(-pow((o+wob-2.62)/.34,2.))+exp(-pow((o+wob-4.32)/.34,2.)))*open;road*=1.-.2*tr;rr-=.13*tr;
            float oil=exp(-pow((o+wob-3.47)/.42,2.))*smoothstep(.42,.8,gNs(vec2(u*.35,side*7.))*.5+gNs(vWP.xz*1.9)*.5)*(.5+.5*smoothstep(26.,9.,cr));road*=1.-.5*oil;rr-=.25*oil;
            #ifdef HQ
              vec2 g=ns?vec2(o*side,u):vec2(o*side,u);float k=smoothstep(.5,.62,gNs(vWP.xz*.052+11.)*.7+gNs(vWP.xz*.2)*.3);if(k>.01){vec4 c3,n3;tap((g+vec2(gNs(vec2(u*.3,2.))*.6,0.))/4.2,13,false,c3,n3);float cv=dot(c3.rgb,vec3(.333))*2.38;road*=mix(1.,cv,k*.9);nm=mix(nm,vec3(n3.x*2.-1.,0.,1.-n3.y*2.),k*.7);}
              float id=floor(u/13.),h=gHs(vec2(id,side*5.+floor((ns?vWP.x:vWP.z)/70.+.5)*3.));if(h<.42&&open>.9){vec2 ce=vec2(mix(1.6,5.2,fract(h*37.)),13.*(id+mix(.3,.7,fract(h*91.)))),hs=vec2(mix(.5,1.5,fract(h*53.)),mix(.7,3.6,fract(h*17.)));vec2 d=abs(vec2(o,u)-ce)-hs+(gNs(vWP.xz*3.)-.5)*.05;float m=max(d.x,d.y);float in_=smoothstep(.02,-.02,m);road=mix(road,vec3(.043,.043,.044)*mix(.85,1.15,al),in_*.75);road*=1.-.55*smoothstep(.05,.0,abs(m));rr=mix(rr,.72,in_*.5);}
              vec2 mh=vec2(o-(3.5+2.*(gHs(vec2(floor(u/35.),side))-.5)),mod(u,35.)-17.);
            #endif
            float gut=smoothstep(6.5,6.54,o)*step(7.,cr);if(gut>0.){float j=abs(fract(u/3.05)-.5)*3.05;vec4 c2,n2;tap(vWP.xz/2.6,2,true,c2,n2);float d2=dot(c2.rgb,vec3(.333))*2.38;vec3 gc=vec3(.205,.196,.18)*d2*mix(.7,1.1,big)*mix(.45,1.,smoothstep(7.,6.72,o+(gNs(vWP.xz*2.3)-.5)*.16))*mix(.5,1.,smoothstep(.004,.014,j))*mix(.55,1.,smoothstep(6.54,6.57,o));road=mix(road,gc,gut);nm=mix(nm,vec3(n2.x*2.-1.,0.,1.-n2.y*2.),gut);rr=mix(rr,.85,gut);}
          }else{road*=1.05;}
          float keep=smoothstep(.36,.6,gNs(vWP.xz*.8)*.35+gNs(vWP.xz*6.)*.25+cc.a*.42)*.92;diffuseColor.rgb=mix(road,mix(road,vColor.rgb*mix(.75,1.02,al*.8),keep),paint);rg=mix(rr,min(rr,.66),paint*keep);nm*=mix(1.,.6,paint*keep);
        }else if(L==2&&town){vec2 ct=mod(vWP.xz+210.,70.),e=min(ct,70.-ct)-7.;float ed=min(e.x,e.y);bool xx=e.x<e.y;float u=xx?vWP.z:vWP.x,al=dot(cc.rgb,vec3(.333))*2.38,big=gNs(vWP.xz*.11)*.55+gNs(vWP.xz*.5)*.45;
          if(ed<.17||an.y<.6){float j=abs(fract(u/3.05+.25)-.5)*3.05;diffuseColor.rgb=vec3(.3,.288,.262)*al*mix(.72,1.08,big)*mix(.4,1.,smoothstep(.003,.012,j))*mix(.62,1.,smoothstep(0.,.035,abs(ed-.17)))*mix(.5,1.,smoothstep(2.98,3.12,vWP.y+(gNs(vWP.xz*3.)-.5)*.05));rg=.82;nm*=.6;}
          else{vec2 g=(e-.17)/1.443;g=vec2(e.x<e.y||e.x<4.4?g.x:(vWP.x+300.)/1.443,e.y<=e.x||e.y<4.4?g.y:(vWP.z+300.)/1.443);vec2 id=floor(g),f=fract(g),d=min(f,1.-f)*1.443;float dj=min(d.x,d.y),h=gHs(id+floor((vWP.xz+210.)/70.)*17.);
            float tone=mix(.86,1.1,h)*(h>.93?1.22:1.)*(h<.05?.78:1.);diffuseColor.rgb=vec3(.262,.247,.219)*al*tone*mix(.76,1.12,big);
            #ifdef HQ
              if(fract(h*7.7)<.16){vec4 c3,n3;tap((f+h*9.)*.34*(h>.5?1.:-1.),13,false,c3,n3);diffuseColor.rgb*=mix(1.,dot(c3.rgb,vec3(.333))*2.38,.8);}
              vec2 gp=vWP.xz*2.6,gi=floor(gp);float gh=gHs(gi+5.);if(gh<.13){float r=length(fract(gp)-.5-(vec2(fract(gh*71.),fract(gh*133.))-.5)*.6)+(gNs(vWP.xz*31.)-.5)*.03;diffuseColor.rgb*=1.-.45*smoothstep(.075,.05,r)*step(gh,.09)-.12*smoothstep(.3,.1,r);}
            #endif
            diffuseColor.rgb*=mix(.42,1.,smoothstep(.004,.013,dj))*mix(.86,1.,smoothstep(.0,.09,dj+(gNs(vWP.xz*9.)-.5)*.03))*mix(.8,1.,smoothstep(4.45,3.9,ed)+smoothstep(4.5,4.6,ed));vec2 s2=step(d.yx,d.xy);vec2 tl=(1.-smoothstep(.004,.016,dj))*(d.x<d.y?vec2(f.x<.5?1.:-1.,0.):vec2(0.,f.y<.5?1.:-1.));nm=nm*.8+vec3(tl.x,0.,tl.y)*.5;rg=clamp(nn.z,.7,.95);}
        }else if(L==15){vec2 S=vec2(4.7,5.3),g=(vWP.xz+vec2(1.3,2.1))/S,id=floor(g),f=fract(g),d=min(f,1.-f)*S;float dj=min(d.x,d.y),h=gHs(id+3.),fw=length(fwidth(vWP.xz))*.6,al=dot(cc.rgb,vec3(.333))*2.38;
          float big=gNs(vWP.xz*.045)*.6+gNs(vWP.xz*.23)*.4,st=smoothstep(.5,.74,gNs(vWP.xz*.17+5.)*.62+gNs(vWP.xz*1.15)*.38);diffuseColor.rgb*=mix(.82,1.08,h)*mix(.66,1.14,big)*(1.-.3*st);rg=mix(rg,.7,st*.4);
          float tl=vWP.x+sin(vWP.z*.055+1.)*4.2+sin(vWP.x*.03)*3.,ta=abs(abs(mod(tl,19.)-9.5)-.86);float tr=exp(-ta*ta/.022)*smoothstep(.4,.66,gNs(vec2(floor(tl/19.)*7.,vWP.z*.09)))*(.55+.45*gNs(vWP.xz*vec2(9.,1.4)));diffuseColor.rgb*=1.-.36*tr;
          vec2 oc=vWP.xz/3.4,oi=floor(oc);float oh=gHs(oi+11.);if(oh<.3){float r=length((fract(oc)-.5-(vec2(fract(oh*71.),fract(oh*133.))-.5)*.5)*3.4)+(gNs(vWP.xz*4.3)-.5)*.34,R=mix(.12,.62,fract(oh*57.));float o=smoothstep(R,R*.35,r);diffuseColor.rgb*=1.-.58*o;rg=mix(rg,.42,o*.7);}
          #ifdef HQ
            float k=smoothstep(.52,.64,gNs(vWP.xz*.061+31.)*.7+gNs(vWP.xz*.24)*.3);if(k>.01){vec4 c3,n3;tap(vWP.xz/5.1,13,false,c3,n3);diffuseColor.rgb*=mix(1.,dot(c3.rgb,vec3(.333))*2.38,k*.85);nm=mix(nm,vec3(n3.x*2.-1.,0.,1.-n3.y*2.),k*.6);}
          #endif
          float jn=(1.-smoothstep(.008,.02+fw,dj))*min(1.,.035/(.02+fw)),weed=smoothstep(.52,.7,gNs(vWP.xz*.7+17.))*smoothstep(.09,.0,dj+(gNs(vWP.xz*14.)-.5)*.07);diffuseColor.rgb*=mix(.84,1.,smoothstep(0.,.16,dj+(gNs(vWP.xz*6.)-.5)*.08));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.043,.04),jn*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.024)*mix(.6,1.3,al*.7),weed*.5*step(vWP.y,12.));}
        }`;
async function loadAssets(progress) {
  const L = [...SURF.map(s => 's_' + s), ...FACADES.map(s => 'f_' + s), ...CAST.map(s => 'p_' + s), 'scan', 'fleet', 'shops', 'anim', 'anim2', 'anim3', 'car', 'kit', 'kit3', 'kit4', 'ads', 'rooms', 'arms', 'arms2', 'v_cafe', 'v_shop', 'v_clinic', 'v_bank', 'v_mart', 'v_arms', 'v_home', 'v_garage', 'v_club', 'v_pickle', 'v_station', 'noise']; let n = 0;
  const one = k => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/' + k + '.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + k)); document.head.append(s); }).then(async () => {
    const d = ASSETS[k]; await Promise.all(Object.keys(d).filter(q => typeof d[q] === 'string' && d[q].startsWith('data:image')).map(async q => { const im = new Image(); im.src = d[q]; await im.decode(); IMG[k + '.' + q] = im; delete d[q]; })); progress(++n / L.length);
  });
  const q = L.slice(), work = async () => { while (q.length) await one(q.shift()); }; await Promise.all([1, 2, 3, 4, 5, 6].map(work));
}
const unb64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function tex(k, srgb = true, repeat = false) { const t = new THREE.Texture(IMG[k]); t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }

const GFX = {
  exposure: 1, U: { colA: { value: null }, nrmA: { value: null }, wet: { value: 0 }, nf: { value: 0 } },
  arrays() {
    const mk = (key, n, alpha) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(n * n * 4 * SURF.length); g.translate(0, n); g.scale(1, -1); SURF.forEach((s, i) => { g.drawImage(IMG['s_' + s + '.' + key], 0, 0, n, n); const o = i * n * n * 4; d.set(g.getImageData(0, 0, n, n).data, o); if (alpha) { g.drawImage(IMG['s_' + s + '.' + alpha], 0, 0, n, n); const h = g.getImageData(0, 0, n, n).data; for (let k = 0; k < h.length; k += 4) d[o + k + 3] = h[k]; } }); const t = new THREE.DataTexture2DArray(d, n, n, SURF.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
    this.base = [mk('c', 1024, 'h'), mk('n', 512)]; [this.U.colA.value, this.U.nrmA.value] = this.base;
  },
  // Sharper copies of the same materials, kept compressed on the graphics chip. They live in the hd folder and are only read when asked for.
  hd: { state: 0, ext: null, n: 0 },
  script: src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error('missing ' + src)); }; document.head.append(s); }),
  bytes(s) { return Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : unb64(s, Uint8Array); },
  // Makes a three.js array texture around compressed blocks: d = one block of all mips per layer.
  block(R, n, layers) { const gl = R.getContext(), t = new THREE.DataTexture2DArray(null, n, n, layers), p = R.properties.get(t), T = gl.TEXTURE_2D_ARRAY, x = gl.createTexture(), an = gl.getExtension('EXT_texture_filter_anisotropic'); p.__webglTexture = x; p.__webglInit = true; t.version = 0; R.state.bindTexture(T, x); const mips = Math.log2(n) + 1; gl.texStorage3D(T, mips, this.hd.ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, n, n, layers); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    t.put = (i, d) => { R.state.bindTexture(T, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); let o = 0; for (let m = 0; m < mips; m++) { const s = Math.max(1, n >> m), z = Math.ceil(s / 4) ** 2 * 16; gl.compressedTexSubImage3D(T, m, 0, 0, i, s, s, 1, this.hd.ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, d.subarray(o, o + z)); o += z; } }; t.kill = () => gl.deleteTexture(x); return t; },
  async wantHD(on, progress) {
    const H = this.hd, R = Game.renderer; if (!on) { if (H.state === 2) { [this.U.colA.value, this.U.nrmA.value] = this.base; [Scan.U.scA.value, Scan.U.scN.value] = Scan.base; H.tex.forEach(t => t.kill()); H.tex = null; H.state = 0; } H.stop = true; return; }
    H.stop = false; if (H.state) return; H.ext = R.getContext().getExtension('EXT_texture_compression_bptc'); if (!H.ext) { H.state = -1; return; } H.state = 1; const T = [];
    try { for (let i = 0; i < SURF.length; i++) { const k = 'h_' + SURF[i]; await this.script('hd/s_' + SURF[i] + '.js'); const d = ASSETS[k]; delete ASSETS[k]; if (!T.length) T.push(this.block(R, 2048, SURF.length), this.block(R, 2048, SURF.length)); await Warm.frame(); T[0].put(i, this.bytes(d.c)); await Warm.frame(); T[1].put(i, this.bytes(d.n)); if (H.stop) throw new Error('stopped'); } [this.U.colA.value, this.U.nrmA.value] = T; T.push(this.block(R, 1024, Scan.n), this.block(R, 1024, Scan.n)); for (let f = 0; f * 6 < Scan.n; f++) { await this.script('hd/scan' + f + '.js'); const d = ASSETS['hs' + f]; delete ASSETS['hs' + f]; for (let i = f * 6; i < Math.min(Scan.n, f * 6 + 6); i++) { T[2].put(i, this.bytes(d['c' + i])); T[3].put(i, this.bytes(d['n' + i])); await Warm.frame(); } if (H.stop) throw new Error('stopped'); } [Scan.U.scA.value, Scan.U.scN.value] = T.slice(2); H.tex = T; H.state = 2; }
    catch (e) { [this.U.colA.value, this.U.nrmA.value] = this.base; T.forEach(t => t.kill()); H.state = H.stop ? 0 : -1; }
  },
  // Rich surface detail is compiled in or out of every built surface at once.
  all: [], rich(on) { if (this.isRich === on) return; this.isRich = on; for (const m of this.all) { m.defines = m.defines || {}; if (on) m.defines.HQ = ''; else delete m.defines.HQ; m.needsUpdate = true; } },
  own(m) { m.defines = m.defines || { STANDARD: '' }; if (this.isRich) m.defines.HQ = ''; this.all.push(m); return m; },
  // One material for every built surface. The per-vertex layer picks the photo texture; vertex colour tints it.
  surface(o = {}, terrain = false) {
    const { userUp, ...opt } = o, up = !!userUp;
    const m = this.own(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .85, metalness: 0 }, opt)));
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float layer;varying float vL;varying vec3 vWP;varying vec3 vWN;' + (terrain ? 'attribute vec3 mixw;varying vec3 vM;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=layer;vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;' + (terrain ? 'vM=mixw;' : ''));
      const body = terrain ? `
        vec3 an=abs(wn);vec2 q=vWP.xz,rq=an.y>.6?q:(an.x>an.z?vWP.zy:vWP.xy);float mac=gNs(q*.021)*.5+gNs(q*.09)*.3+gNs(q*.37)*.2;
        vec3 w=max(vM,0.);w/=max(.001,w.x+w.y+w.z);vec4 g1,n1,g2,n2,s1,n3,r1,n4;tap(q/2.8,10,true,g1,n1);tap(q/2.6,14,true,g2,n2);tap(q/5.,11,true,s1,n3);tap(rq/6.,12,true,r1,n4);
        float fo=smoothstep(.42,.6,mac+(g2.a-.5)*.25);g1=mix(g1,g2,fo);n1=mix(n1,n2,fo);
        #ifdef HQ
          {vec4 c5,n5;tap(rq/14.,16,true,c5,n5);float k5=smoothstep(.02,.3,w.z)*smoothstep(1.,.55,w.z);r1.rgb=mix(r1.rgb,c5.rgb*vec3(1.05,.98,.85),k5*.8);n4=mix(n4,n5,k5*.6);}
        #endif
        w*=vec3(g1.a*.7+.2,s1.a*.5+.3,r1.a+.15);w=pow(w,vec3(3.));w/=w.x+w.y+w.z;
        diffuseColor.rgb*=(g1.rgb*w.x+s1.rgb*w.y+r1.rgb*w.z)*2.38*mix(.74,1.2,mac);
        vec4 nx=n1*w.x+n3*w.y+n4*w.z;nm=vec3(nx.x*2.-1.,0.,1.-nx.y*2.);rg=mix(nx.z,1.,.4);`
        : `int L=int(vL+.5);if(L>0){${PHOTO}${STREET}}`;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${TAP}varying float vL;varying vec3 vWP;varying vec3 vWN;${terrain ? 'varying vec3 vM;' : ''}vec3 nm=vec3(0.);float rg=-1.;`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 wn=normalize(vWN);${m.side === THREE.DoubleSide && !up ? 'if(!gl_FrontFacing)wn=-wn;' : ''}{${body}}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=rg<0.?roughness:clamp(rg*1.05,${terrain ? '.86' : '.3'},1.);`)
        .replace('#include <normal_fragment_maps>', `if(rg>=0.)normal=normalize((viewMatrix*vec4(normalize(wn+nm*${terrain ? '.8' : '.75'}),0.)).xyz);${up ? 'else normal=normalize((viewMatrix*vec4(wn,0.)).xyz);' : ''}`);
    };
    m.customProgramCacheKey = () => 'surf' + terrain + up + m.side + ('HQ' in m.defines); return m;
  },
  facade(name) {
    const m = new THREE.MeshStandardMaterial({ map: tex(`f_${name}.c`, true, true), normalMap: tex(`f_${name}.n`, false, true), emissiveMap: tex(`f_${name}.e`, true, true), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, envMapIntensity: 1.15 });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=texture2D(normalMap,vUv).b;float gls=smoothstep(.42,.16,roughnessFactor);roughnessFactor=max(.04,roughnessFactor*mix(1.,.55,gls));')
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=gls*${name === 'glass' ? '.85' : '.7'};diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.4,1.5)+.05,gls);`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', 'vec3 mapN;mapN.xy=texture2D(normalMap,vUv).xy*2.-1.;mapN.z=sqrt(max(.01,1.-dot(mapN.xy,mapN.xy)));'));
    };
    m.customProgramCacheKey = () => 'fac' + name; return m;
  },
};
