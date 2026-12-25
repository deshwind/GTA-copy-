'use strict';
// The sea: rolling waves, water that takes colour with depth, bends what lies below it, and foams along the shore.
const WAVES = `const vec4 WV[5]=vec4[5](vec4(.94,.34,.115,.11),vec4(.62,-.78,.19,.07),vec4(-.35,.94,.33,.04),vec4(.99,-.12,.61,.022),vec4(-.7,-.71,1.05,.012));
vec3 wave(vec2 p,float t,float k,out vec3 n){vec3 o=vec3(0.);n=vec3(0.,1.,0.);for(int i=0;i<5;i++){vec4 w=WV[i];float a=dot(w.xy,p)*w.z*2.2+t*sqrt(9.8*w.z*2.2)*.8+float(i)*2.1,s=sin(a),c=cos(a),A=w.w*k;o+=vec3(w.x*c*.9,s,w.y*c*.9)*A;float d=A*w.z*2.2*c;n.x-=w.x*d;n.z-=w.y*d;}n=normalize(n);return o;}`;
const Water = {
  init() {
    const NR = 150, NS = 176, p = new Float32Array((NR + 1) * NS * 3), ix = []; for (let r = 0; r <= NR; r++) for (let s = 0; s < NS; s++) { const q = r / NR, R = r ? .8 * Math.pow(3400, q) + q * 6 : 0, a = (s + (r % 2) * .5) / NS * TAU, k = (r * NS + s) * 3; p[k] = Math.cos(a) * R; p[k + 2] = Math.sin(a) * R; } for (let r = 0; r < NR; r++) for (let s = 0; s < NS; s++) { const a = r * NS + s, b = r * NS + (s + 1) % NS, c = a + NS, d = b + NS; r % 2 ? ix.push(a, b, d, a, d, c) : ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix);
    const u = this.u = { ...U, GV: { value: GV }, at: { value: new THREE.Vector2() }, cc: { value: null }, cd: { value: null }, env: { value: null }, pi: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, nf: { value: 0 } };
    this.mat = [0, 1].map(c => new THREE.ShaderMaterial({ defines: c ? { COPY: 1 } : {}, uniforms: u, transparent: !c, side: THREE.DoubleSide, toneMapped: false, vertexShader: WAVES + `uniform vec2 at;uniform float time;uniform sampler2D hmap;varying vec3 w;varying vec3 wn;varying float hh;void main(){vec3 q=position;q.xz+=at;vec2 uv=(q.xz-vec2(${X0}.,${Z0}.))/vec2(${X1 - X0}.,${Z1 - Z0}.);float h=-12.;if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.)h=texture2D(hmap,uv).r*15.-12.;hh=h;float D=length(position.xz);vec3 n;vec3 o=wave(q.xz,time,mix(.25,1.,smoothstep(-.2,-5.,h))*(1.-smoothstep(120.,520.,D)),n);q+=o;w=q;wn=n;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
      fragmentShader: NOISE + `uniform vec4 GV[14];varying vec3 w;varying vec3 wn;varying float hh;uniform vec3 eye;uniform float time,night;uniform samplerCube env;uniform vec2 px;uniform sampler2D cc,cd,hmap;uniform mat4 pi;
      float dt(vec2 p){return ns(p+time*vec2(.31,.22))*.5+ns(p*2.13-time*vec2(.27,-.41)+9.)*.3+ns(p*4.7+time*vec2(-.6,.5))*.2;}
      float caus(vec2 p){vec2 q=p*1.35;float a=ns(q+time*.5),b=ns(q*1.3-time*.43+5.);return pow(1.-abs(a-b),9.);}
      void main(){vec3 V=eye-w;float D=length(V);V/=D;vec3 sun=GV[2].xyz,sc=GV[4].rgb,hor=GV[5].rgb,top=GV[6].rgb;float e=.05+D*.0025,k=.85/(1.+D*.02);vec2 p=w.xz*.95;float a=dt(p),b=dt(p+vec2(e,0.)),c=dt(p+vec2(0.,e));vec3 n=normalize(wn+vec3((a-b)/e,0.,(a-c)/e)*k*.42);if(D<90.){vec2 r=w.xz*4.3;float a2=dt(r),b2=dt(r+vec2(.09,0.)),c2=dt(r+vec2(0.,.09));n=normalize(n+vec3(a2-b2,0.,a2-c2)*.55*(1.-D/90.));}
        if(!gl_FrontFacing)n=-n;float nv=max(dot(n,V),0.),F=.02+.98*pow(1.-nv,5.);float day=max(sun.y,0.);vec3 amb=mix(hor,top,.5);vec3 lit=sc*(.12+day)*1.05+amb*.75;float dep=max(-hh,0.);vec3 under;float thick=dep*1.6;
        #ifdef COPY
          vec2 s=gl_FragCoord.xy*px;vec2 off=n.xz*.045/(1.+D*.03);vec2 q=clamp(s+off,0.001,.999);vec4 h=pi*vec4(q*2.-1.,texture2D(cd,q).r*2.-1.,1.);vec3 vp=h.xyz/h.w;float sz=length(vp);if(sz<D-.05){q=s;h=pi*vec4(q*2.-1.,texture2D(cd,q).r*2.-1.,1.);sz=length(h.xyz/h.w);}
          thick=max(sz-D,0.);float vd=thick*max(V.y,.06);vec3 bg=texture2D(cc,q).rgb;vec3 bp=eye-V*sz;bg*=1.+caus(bp.xz)*1.5*exp(-vd*.7)*smoothstep(.02,.35,vd)*day*GV[3].z;float at=max(vd*1.35,thick*.55);vec3 T=exp(-vec3(.62,.115,.085)*at);vec3 deep=vec3(.006,.052,.068)*lit*1.25;vec3 mid=vec3(.02,.2,.2)*lit*exp(-vd*.32);under=bg*T+(deep+mid*.55)*(1.-T);float edge=smoothstep(0.,.12,vd);
        #else
          vec3 deep=vec3(.006,.052,.068)*lit*1.25;under=mix(vec3(.04,.24,.23)*lit*.6,deep,smoothstep(0.,7.,dep));float vd=dep,edge=smoothstep(0.,.12,dep);
        #endif
        under+=vec3(.015,.16,.14)*sc*pow(max(dot(V,-normalize(vec3(sun.x,.12,sun.z))),0.),3.)*max(wn.x*sun.x+wn.z*sun.z+.1,0.)*2.2;
        vec3 r=reflect(-V,n);r.y=abs(r.y)+.015;vec3 rf=textureLod(env,normalize(r),1.2+min(D*.004,1.6)).rgb;vec3 hf=normalize(V+sun);float nh=max(dot(n,hf),0.),al=.012+D*.00005;float dd=nh*nh*(al-1.)+1.;vec3 gl=sc*min(al/(3.14*dd*dd),900.)*.06*step(0.,sun.y);vec3 o=mix(under,rf,F)+gl*(F*6.+.12);
        float run=sin(time*.55+w.x*.05+ns(w.xz*.08)*5.)*.5+.5;float fn=ns(w.xz*2.6+time*.15)*.55+ns(w.xz*7.-time*.2)*.45;float bd=dep+.25*ns(w.xz*.35);float swl=0.;for(int i=0;i<3;i++){float ph=fract(time*.045+float(i)/3.+ns(w.xz*.03)*.25),at2=(1.-ph)*2.6;swl+=smoothstep(.34*(1.2-ph),0.,abs(bd-at2-.1*sin(w.x*.3+w.z*.21)))*smoothstep(0.,.25,ph)*smoothstep(1.,.8,ph);}float sh=smoothstep(.5+run*.3,.0,vd)*smoothstep(0.,.02,vd);float fo=clamp(sh*smoothstep(.3,.6,fn)+swl*smoothstep(.3,.62,fn)*.95,0.,1.);float cap=smoothstep(.62,.8,ns(w.xz*.21+time*.12)*.6+fn*.42)*smoothstep(.75,1.4,dep)*(1.-smoothstep(60.,260.,D))*.32*(.4+GV[0].w);fo=max(fo,cap);o=mix(o,(sc*(.25+day)+amb)*.95,fo*.92);
        float fd=1.-exp(-GV[3].x*D);float mu=max(dot(-V,sun),0.);o=mix(o,hor+sc*(pow(mu,8.)*.5+pow(mu,48.)*1.1)*GV[3].z,fd);
        #ifdef COPY
          o=mix(texture2D(cc,s).rgb,o,edge);gl_FragColor=vec4(o,1.-min(.95,F*1.05)*(1.-fo)*(1.-fd)*edge);
        #else
          gl_FragColor=vec4(o,mix(mix(.55,.97,smoothstep(0.,3.,dep)),1.,max(fd,fo))*edge);
        #endif
      }` }));
    this.mesh = new THREE.Mesh(g, this.mat[0]); this.mesh.frustumCulled = false; W.sea = this.mesh; W.water = new THREE.Scene(); W.water.add(this.mesh);
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { hor: U.hor, top: U.top, sunC: U.sunC }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'uniform vec3 hor,top,sunC;varying vec3 w;void main(){gl_FragColor=vec4(mix(hor,top,.5)*.4+sunC*.02,1.);}' })); flat.layers.set(1); this.flat = flat; return flat;
  },
  before(cam, G) { const u = this.u, c = G.copy; u.at.value.set(Math.round(cam.position.x / 2) * 2, Math.round(cam.position.z / 2) * 2); u.env.value = Probe.env.texture; this.mesh.material = this.mat[c ? 1 : 0]; if (c) { u.cc.value = c.texture; u.cd.value = c.depthTexture; u.pi.value.copy(cam.projectionMatrixInverse); u.px.value.set(1 / G.w, 1 / G.h); } }
};
