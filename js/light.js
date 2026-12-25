'use strict';
// Shared light model: three layers of soft sun shadow, live reflections of the surroundings, wet surfaces and air that thickens with distance.
// GV is one block of numbers every lit material reads. Changing it here changes it everywhere at once.
const GV = new Float32Array(56); // 0 time,frame,wet,rain  4 probe xyz,box  8 sun xyz,night  12 fog density,falloff,sun haze,dither  16 sun colour,puddles  20 horizon colour,-  24 zenith colour,-  28 wind xz, soft light gain,-  32 square centre,how lit  36.. light of its four walls and its tower
GV[7] = 34; GV[13] = .012; GV[30] = 2.1;
(() => {
  const C = THREE.ShaderChunk, L = THREE.ShaderLib; for (const k of ['standard', 'physical']) L[k].uniforms.GV = { value: GV };
  const need = (k, a, b) => { if (!C[k].includes(a)) throw new Error('shader part changed: ' + k); C[k] = C[k].split(a).join(b); };
  C.common += `
#ifdef STANDARD
uniform vec4 GV[14];
float gIgn(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float gHs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float gNs(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gHs(i),gHs(i+vec2(1,0)),f.x),mix(gHs(i+vec2(0,1)),gHs(i+vec2(1,1)),f.x),f.y);}
#define gDz() gIgn(gl_FragCoord.yx+vec2(23.,7.)+GV[0].y*5.588*GV[3].w)
float gMask=1.;vec3 gSun=vec3(0.);vec3 gW=vec3(0.),gN=vec3(0.,1.,0.);
#endif
`;
  // Reflections come from a small live picture of the street, corrected for where the surface stands in it.
  C.envmap_physical_pars_fragment = `#if defined( USE_ENVMAP )
  #ifdef ENVMAP_MODE_REFRACTION
    uniform float refractionRatio;
  #endif
  vec3 getLightProbeIndirectIrradiance(const in GeometricContext geometry,const in int maxMIPLevel){vec3 n=inverseTransformDirection(geometry.normal,viewMatrix);
    #ifdef ENVMAP_TYPE_CUBE
      return PI*textureLod(envMap,n,5.).rgb*envMapIntensity*GV[7].z;
    #else
      return vec3(0.);
    #endif
  }
  vec3 getLightProbeIndirectRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness,const in int maxMIPLevel){vec3 r=reflect(-viewDir,normal);r=normalize(mix(r,normal,roughness*roughness));r=inverseTransformDirection(r,viewMatrix);
    #ifdef ENVMAP_TYPE_CUBE
      #ifdef STANDARD
      {vec3 o=gW-GV[1].xyz;float B=GV[1].w;vec3 bx=vec3(B,B*2.2,B);if(all(lessThan(abs(o),bx))){vec3 a=(sign(r)*bx-o)/(r+sign(r)*1e-5+1e-6);float t=min(a.x,min(a.y,a.z));vec3 q=o+r*t;r=normalize(mix(q,r,smoothstep(.75,1.,max(abs(o.x),abs(o.z))/B)));}}
      #endif
      return textureLod(envMap,r,sqrt(clamp(roughness,0.,1.))*5.2-1.2*step(.02,roughness)).rgb*envMapIntensity;
    #else
      return vec3(0.);
    #endif
  }
#endif`;
  // Rain: flat ground gathers puddles, everything facing up darkens and turns glossy.
  need('lights_physical_fragment', 'PhysicalMaterial material;', `gW=cameraPosition+inverseTransformDirection(-vViewPosition,viewMatrix)*length(vViewPosition);gN=inverseTransformDirection(normal,viewMatrix);
  #ifndef NO_WET
  if(GV[0].z>.01){float up=smoothstep(.35,.85,gN.y),we=GV[0].z*up;float pu=0.;if(gN.y>.8){vec2 wp=gW.xz;float n=gNs(wp*.16)*.55+gNs(wp*.47+7.)*.3+gNs(wp*1.7)*.15;pu=smoothstep(.62-.22*GV[4].w,.7-.2*GV[4].w,n)*GV[0].z*smoothstep(.9,.985,inverseTransformDirection(normalize(vNormal),viewMatrix).y);}
    diffuseColor.rgb*=mix(1.,.55,max(we*.8,pu));roughnessFactor=mix(roughnessFactor,mix(.34,.055,pu),max(we*.72,pu));
    if(pu>.02){vec3 fl=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;vec2 rp=vec2(0.);if(GV[0].w>.05){for(int i=0;i<2;i++){vec2 g=gW.xz*(3.1+float(i)*1.3)+float(i)*4.7,id=floor(g),f=fract(g)-.5;float h=gHs(id+float(i)*31.),t=fract(GV[0].x*(.9+h*.5)+h);vec2 o=f-(vec2(gHs(id+3.),gHs(id+9.))-.5)*.5;float d=length(o);rp+=o/max(d,.01)*sin((d-t*.45)*48.)*smoothstep(.09,0.,abs(d-t*.45))*(1.-t)*GV[0].w;}}normal=normalize(mix(normal,normalize(fl+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz*.16),pu*.96));}
    float fr=.04+.96*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);gMask=1.-min(.96,fr*max(pu,we*.4)*1.35);}
  #endif
  PhysicalMaterial material;`);
  need('lights_physical_fragment', 'max( abs( dFdx( geometryNormal ) ), abs( dFdy( geometryNormal ) ) )', 'min(vec3(.25),max(abs(dFdx(normal)),abs(dFdy(normal)))*.55)');
  need('dithering_fragment', '#ifdef DITHERING', '#ifdef STANDARD\ngl_FragColor.a=min(gl_FragColor.a,gMask);\n#endif\n#ifdef DITHERING');
  // One sun, three shadow layers: crisp by the feet, soft further from what casts them.
  need('shadowmap_pars_fragment', 'vec2 cubeToUV(', `#if NUM_DIR_LIGHT_SHADOWS > 1 && defined( STANDARD )
  vec2 gVog(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=float(i)*2.39996323+a;return vec2(cos(t),sin(t))*r;}
  float gTap(sampler2D m,vec2 u,float z){return step(z,unpackRGBAToDepth(texture2D(m,u)));}
  float gSoft(sampler2D m,vec3 p,float wide,float px,float rot,float bias){float zb=0.,nb=0.,R=.42/wide;for(int i=0;i<6;i++){vec2 o=gVog(i,6.,rot)*R;float z=unpackRGBAToDepth(texture2D(m,p.xy+o));if(z<p.z-bias*2.){zb+=z;nb++;}}if(nb<.5)return 1.;zb/=nb;
    float r=clamp((p.z-zb)*420.*.014/wide,px*1.1,R*1.6),s=0.;for(int i=0;i<10;i++)s+=gTap(m,p.xy+gVog(i,10.,rot+1.7)*r,p.z-bias*(1.+r/px*.25));return s*.1;}
  float gHard(sampler2D m,vec3 p,float px,float rot,float bias){float s=0.;for(int i=0;i<6;i++)s+=gTap(m,p.xy+gVog(i,6.,rot)*px*1.6,p.z-bias);return s/6.;}
  float sunShadow(){vec3 a=vDirectionalShadowCoord[0].xyz,b=vDirectionalShadowCoord[1].xyz;float rot=(gIgn(gl_FragCoord.xy)+GV[0].y*.618034)*6.2831853*GV[3].w+gIgn(gl_FragCoord.xy)*6.2831853*(1.-GV[3].w);
    float ea=max(abs(a.x-.5),abs(a.y-.5))*2.,eb=max(abs(b.x-.5),abs(b.y-.5))*2.;
    if(ea<.97){float s=gSoft(directionalShadowMap[0],a,30.,1./directionalLightShadows[0].shadowMapSize.x,rot,.00006);if(ea<.86)return s;return mix(s,gHard(directionalShadowMap[1],b,1./directionalLightShadows[1].shadowMapSize.x,rot,.00022),smoothstep(.86,.97,ea));}
    if(eb<.97){float s=gHard(directionalShadowMap[1],b,1./directionalLightShadows[1].shadowMapSize.x,rot,.00022);
    #if NUM_DIR_LIGHT_SHADOWS > 2
      if(eb<.86)return s;vec3 c=vDirectionalShadowCoord[2].xyz;return mix(s,gHard(directionalShadowMap[2],c,1./directionalLightShadows[2].shadowMapSize.x,rot,.0008),smoothstep(.86,.97,eb));}
    vec3 c=vDirectionalShadowCoord[2].xyz;float ec=max(abs(c.x-.5),abs(c.y-.5))*2.;if(ec<.99)return mix(gHard(directionalShadowMap[2],c,1./directionalLightShadows[2].shadowMapSize.x,rot,.0008),1.,smoothstep(.9,.99,ec));
    #else
      return mix(s,1.,smoothstep(.86,.97,eb));}
    #endif
    return 1.;}
  #endif
  vec2 cubeToUV(`);
  const i0 = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), i1 = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, i0) + `#if NUM_DIR_LIGHT_SHADOWS > 1 && defined( STANDARD ) && defined( RE_Direct )
  {getDirectionalDirectLightIrradiance(directionalLights[0],geometry,directLight);
    #ifdef USE_SHADOWMAP
      directLight.color*=receiveShadow&&dot(geometry.normal,directLight.direction)>-.35?sunShadow():1.;
    #endif
    gSun=directLight.color;
    RE_Direct(directLight,geometry,material,reflectedLight);}
#else
` + C.lights_fragment_begin.slice(i0, i1) + '#endif\n' + C.lights_fragment_begin.slice(i1);
  // A street lamp that does not reach this point, or is switched off, costs nothing.
  { const s = C.lights_fragment_begin, k = s.indexOf('RE_Direct( directLight', s.indexOf('NUM_SPOT_LIGHTS > 0')); if (k > 0) C.lights_fragment_begin = s.slice(0, k) + 'if ( directLight.visible && spotLight.color.r > 0. ) ' + s.slice(k); }
  // Lantern Square: the walls of screens are big soft lamps, coloured by whatever they are showing.
  C.lights_fragment_end += `
#ifdef STANDARD
  if(GV[8].w>.01){vec3 q=gW-GV[8].xyz;float ed=1.-smoothstep(56.,104.,length(q.xz));if(ed>0.){vec3 s=vec3(0.);
    for(int i=0;i<5;i++){vec3 n=i==0?vec3(1.,0.,0.):i==1?vec3(-1.,0.,0.):i==2?vec3(0.,0.,1.):i==3?vec3(0.,0.,-1.):vec3(0.,0.,1.),L=(i==4?vec3(0.,4.,-11.):vec3(-47.*n.x,-4.,-47.*n.z))-q;float d2=dot(L,L);L/=sqrt(d2);s+=GV[9+i].rgb*(max(dot(gN,L)*.72+.28,0.)*smoothstep(-.05,.35,-dot(L,n))/(1.+d2*.0016));}
    reflectedLight.indirectDiffuse+=s*(ed*GV[8].w*1.35)*material.diffuseColor;}}
  // Sunlight thrown back by the ground and by the walls across the street, so shade is never a flat grey.
  #if NUM_DIR_LIGHTS>0
  {vec3 su=GV[2].xyz;float lo=clamp(su.y*2.,0.,1.);reflectedLight.indirectDiffuse+=material.diffuseColor*directionalLights[0].color*(vec3(.058,.056,.051)*lo*(.5-.5*gN.y)+vec3(.047,.0455,.0415)*max(-dot(gN.xz,su.xz),0.)*(.6+.4*lo));}
  #endif
#endif`;
  // Distance haze takes the colour of the sky it stands in front of, and glows towards the sun.
  C.fog_fragment = `#ifdef USE_FOG
  #if defined( STANDARD ) && defined( FOG_EXP2 )
    {vec3 fp=inverseTransformDirection(-vViewPosition,viewMatrix)*length(vViewPosition);float fd=length(fp),fy=max(cameraPosition.y,0.),k=GV[3].y,dy=fp.y;float hh=exp(-k*fy)*(abs(dy)>.01?(1.-exp(-k*dy))/(k*dy):1.);float ff=1.-exp(-GV[3].x*fd*clamp(hh,0.,3.));float mu=max(dot(fp/max(fd,.001),GV[2].xyz),0.);
    vec3 fc=GV[5].rgb+GV[4].rgb*(pow(mu,8.)*.5+pow(mu,48.)*1.1)*GV[3].z;gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff);gMask=mix(gMask,1.,ff);}
  #else
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogDensity*fogDensity*fogDepth*fogDepth));
  #endif
#endif`;
})();

/* ---------- live reflections ---------- */
// Photographs the street from just above the camera, one side per frame, then blurs it for rough surfaces and for soft light.
const Probe = {
  N: 128, k: 0, at: new THREE.Vector3(), first: true, live: true,
  init(R, scene) {
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true };
    this.raw = new THREE.WebGLCubeRenderTarget(this.N, o); this.env = new THREE.WebGLCubeRenderTarget(this.N, { ...o, depthBuffer: false }); this.cc = new THREE.CubeCamera(.6, 1500, this.raw); this.cc.children.forEach(c => c.layers.set(1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { t: { value: this.raw.texture }, f: { value: 0 }, r: { value: 0 }, m: { value: 0 }, k: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform samplerCube t;uniform float f,r,m,k;void main(){vec2 s=u;vec3 n=normalize(f<.5?vec3(1.,-s.y,-s.x):f<1.5?vec3(-1.,-s.y,s.x):f<2.5?vec3(s.x,1.,s.y):f<3.5?vec3(s.x,-1.,-s.y):f<4.5?vec3(s.x,-s.y,1.):vec3(-s.x,-s.y,-1.));if(m<.5){gl_FragColor=vec4(min(textureLod(t,n,0.).rgb,vec3(40.)),k);return;}
      vec3 a=normalize(cross(abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),n)),b=cross(n,a),c=vec3(0.);float w=0.;for(int i=0;i<48;i++){float x=(float(i)+.5)/48.,p=float(i)*2.39996;float ct,lod;if(m>4.5){ct=sqrt(1.-x);lod=3.6;}else{float A=r*r;ct=sqrt((1.-x)/(1.+(A*A-1.)*x));ct=2.*ct*ct-1.;if(ct<=0.)continue;lod=1.+m*.75;}float st=sqrt(max(0.,1.-ct*ct));vec3 l=a*cos(p)*st+b*sin(p)*st+n*ct;float q=m>4.5?1.:ct;c+=min(textureLod(t,l,lod).rgb,vec3(m>4.5?14.:30.))*q;w+=q;}gl_FragColor=vec4(c/max(w,.001),k);}` });
    for (let f = 0; f < 6; f++) { R.setRenderTarget(this.env, f); R.setClearColor(0x6f8296, 1); R.clear(); } R.setRenderTarget(null); scene.environment = this.env.texture;
  },
  // Which things show up in reflections: the sky, land, roads, trees and the flat city.
  show(...o) { for (const m of o) m.traverse(q => q.layers.enable(1)); },
  face(R, scene, f) { const old = Kit.U.nearR.value; Kit.U.nearR.value = 0; this.raw.texture.generateMipmaps = f === 5; R.setRenderTarget(this.raw, f); R.render(scene, this.cc.children[f]); Kit.U.nearR.value = old; },
  filter(R, m, k) { const E = this.env, u = this.mat.uniforms; E.texture.generateMipmaps = false; u.m.value = m; u.r.value = m / 4; u.k.value = k; GFX.q.material = this.mat; const s = this.N >> m, ac = R.autoClear; R.autoClear = false; E.viewport.set(0, 0, s, s); E.scissor.set(0, 0, s, s); for (let f = 0; f < 6; f++) { u.f.value = f; R.setRenderTarget(E, f, m); R.render(GFX.qs, GFX.qc); } E.viewport.set(0, 0, this.N, this.N); E.scissor.set(0, 0, this.N, this.N); R.autoClear = ac; },
  place(cam) { const p = this.at.copy(cam.position); p.y = Math.max(p.y + 1.2, groundAt(p.x, p.z, p.y + 1) + 3.4); this.cc.position.copy(p); this.cc.updateMatrixWorld(true); },
  update(R, scene, cam) {
    const au = R.shadowMap.autoUpdate, jump = this.first || this.now || this.at.distanceToSquared(cam.position) > 2500; if (!this.live && !jump && Math.abs(W.hour - this.h) < .25) return; R.shadowMap.autoUpdate = false; if (jump || !this.live) { this.h = W.hour; for (let e = 0; e < (this.first ? 2 : 1); e++) { this.place(cam); for (let f = 0; f < 6; f++) this.face(R, scene, f); for (let m = 0; m < 6; m++) this.filter(R, m, 1); } this.first = this.now = false; this.k = 0; this.box(); }
    else { if (this.k === 0) this.place(cam); if (this.k < 6) this.face(R, scene, this.k); else this.filter(R, this.k - 6, .4); if (++this.k > 11) { this.k = 0; this.box(); } } R.shadowMap.autoUpdate = au; R.setRenderTarget(null);
  },
  box() { GV[4] = this.at.x; GV[5] = this.at.y; GV[6] = this.at.z; }
};
