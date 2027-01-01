// The model pages. The model is a block with one dot for every million parameters, floating in its own zone of the ocean, all in the page's colour.
// data-m on <body> picks the model. Without WebGL the page is plain text on a dark background.
import * as T from 'three';
const M = {   // n = dots along x, y, z (their product is the parameter count in millions)   pal = dark to bright   glow, bg = the water   state: 1 out now, 2 training now, 3 to come
  krill: { n: [5, 4, 5], pal: ['#a3101f', '#ff2f43', '#ff6b78', '#ffe3e6'], glow: '#4a0a12', bg: '#0c0304', zone: 0, state: 3 },
  sunlight: { n: [15, 10, 10], pal: ['#b8480f', '#ff9a2e', '#ffe08a', '#fff8e0'], glow: '#6b480c', bg: '#080603', zone: 0, state: 1 },
  twilight: { n: [20, 10, 20], pal: ['#2250d8', '#4596ff', '#8fd0ff', '#eaf7ff'], glow: '#0a2c50', bg: '#02060d', zone: 1, state: 2 },
  midnight: { n: [25, 16, 20], pal: ['#5226c9', '#9a4dff', '#d276ff', '#ffe0ff'], glow: '#34104f', bg: '#06030c', zone: 2, state: 3 },
  abyssal: { n: [28, 20, 25], pal: ['#1a2fb8', '#3560ff', '#5b8cff', '#d6e3ff'], glow: '#0c1f66', bg: '#02040c', zone: 3, state: 3 },
  hadal: { n: [40, 25, 35], pal: ['#0b6d86', '#17bfae', '#46ffd6', '#e6fff9'], glow: '#032423', bg: '#010505', zone: 4, state: 3 },
}[document.body.dataset.m];
const canvas = document.getElementById('gl'), tag = document.getElementById('dot'), still = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 800px)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let R; try { R = new T.WebGLRenderer({ canvas, powerPreference: 'low-power' }) } catch (e) { tag.hidden = true; console.info('No WebGL, plain page'); throw e }
const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 80), lin = h => new T.Color().setStyle(h, T.LinearSRGBColorSpace);
const U = { uT: { value: 0 }, uProj: { value: 1 }, uP: { value: M.pal.map(lin) }, uWide: { value: 1 }, uScroll: { value: 0 }, uClear: { value: new T.Vector3() }, uSub: { value: new T.Vector3(0, 9, 0) }, uHead: { value: new T.Vector3(-1, 0, 0) }, uBeam: { value: new T.Vector3(0, -1, 0) } };
const geo = (P, names) => { const G = new T.BufferGeometry(); let o = 0; for (const [k, n] of names) { const a = new Float32Array(P.length * n); P.forEach((q, i) => { for (let j = 0; j < n; j++) a[i * n + j] = q[o + j] }); G.setAttribute(k, new T.BufferAttribute(a, n)); o += n } return G };
const frag = 'varying vec3 vC; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k,1.); }';
const head = /* glsl */`uniform float uT,uProj,uWide,uScroll; uniform vec3 uP[4]; varying vec3 vC; varying float vS;
  vec3 pal(float x){ x=clamp(x,0.,1.)*3.; return x<1.?mix(uP[0],uP[1],x):x<2.?mix(uP[1],uP[2],x-1.):mix(uP[2],uP[3],x-2.); }
  float quiet(vec4 g){ return mix(mix(.25,1.,smoothstep(-.75,-.1,g.y/g.w)),mix(.2,1.,smoothstep(-.4,.2,g.x/g.w)),uWide); }      // dimmer behind the words: left on wide screens, bottom on phones
  void done(vec3 p,vec3 c,float size,float lo){ vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=vS=clamp(size*uProj/-mv.z,lo,12.); vC=c*quiet(gl_Position)*(1.-.75*uScroll); }`;
// Hadal is dark: the only light is the submarine's. uSub = where it is, uHead = where it is going, uBeam = where its lamp points
const LAMP = `uniform vec3 uSub,uBeam; float lamp(vec3 p){ vec3 v=p-uSub; float d=length(v); return smoothstep(.885,.97,dot(v,uBeam)/max(d,.01))/(1.+.02*d*d)+.45*exp(-d*d*4.); }`, dark = M.zone === 4;
const points = (g, vs) => { const o = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: head + vs, fragmentShader: frag })); o.frustumCulled = false; sc.add(o); return o };

// ----- the model
const small = document.body.dataset.m === 'krill', GAP = (phone ? .051 : .082) * (small ? 2.4 : 1),      // the same on every page, except that Krill's 100 dots are spread out to be seen
   [nx, ny, nz] = M.n, H = ny * GAP; let block;
{ const P = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) P.push([(x - (nx - 1) / 2) * GAP, (y - (ny - 1) / 2) * GAP, (z - (nz - 1) / 2) * GAP, y / (ny - 1), rnd(), +(x === 0 || x === nx - 1 || z === 0 || z === nz - 1 || y === ny - 1)]);
  block = points(geo(P, [['position', 3], ['a', 3]]), /* glsl */`${dark ? LAMP : ''} attribute vec3 a; uniform mat3 uRot;
    void main(){ vec3 p=position; float l=a.x*${(ny - 1).toFixed(1)};
      p.y+=${phone ? '.02' : '.03'}*sin(p.x*2.6+uT*.9+l*.35)*cos(p.z*2.3-uT*.7+l*.2);                                   // the layers ripple like sheets of water
      p=uRot*p; p.y+=.05*sin(uT*.5);
      float tide=.55+.45*sin(dot(position,vec3(1.9,1.5,2.4)*${phone ? '1.6' : '1.'})-uT*.8), b=mix(${{ krill: '.75', sunlight: '.75', twilight: '.36', midnight: '.55', abyssal: '.46', hadal: '.36' }[document.body.dataset.m]},1.,a.z)*mix(.45,1.25,a.y)*mix(.6,1.1,tide);
      vec3 col=pal(.18+.72*a.x);
      ${M.state === 2 ? 'float w=exp(-pow((1.-a.x-fract(uT*.22)*1.4+.2)*6.,2.)); col=mix(col,uP[3],w*.8); b*=1.+1.3*w;                  // still training: light sweeps down through the layers' : ''}
      ${dark ? 'b*=.27+1.05*lamp(p);' : ''}
      done(p,col*b*${small ? '1.6' : ny > 16 ? '.5' : '.6'},${small ? (phone ? '.06' : '.1') : phone ? '.022' : '.034'},${phone ? '1.8' : '1.5'}); }`) }
U.uRot = { value: new T.Matrix3() };
// ----- Krill only: as you scroll, the 100 dots swim into the shape of a krill, then it clones itself into one big krill made of krill
let swarm = null;
if (small) {
  block.visible = false;
  // a krill seen from the side, facing left: lines to spread the dots along, and an eye
  const lines = [
    [[-.30, .07], [-.18, .15], [-.02, .15], [.12, .10], [.24, .02], [.34, -.08]],            // back
    [[-.31, -.03], [-.17, -.07], [0, -.05], [.12, -.08], [.24, -.11], [.34, -.12]],          // belly
    [[-.30, .07], [-.37, .03], [-.31, -.03]],                                               // head
    [[-.06, .14], [-.09, -.05]], [[.04, .13], [.01, -.06]], [[.13, .09], [.10, -.08]], [[.22, .03], [.19, -.10]],   // shell segments
    [[.34, -.09], [.50, -.05]], [[.34, -.11], [.49, -.15]], [[.34, -.12], [.42, -.22]],      // tail fan
    [[-.34, .08], [-.42, .19], [-.36, .29], [-.22, .32]], [[-.36, .04], [-.50, .09], [-.62, .03]],   // feelers
    ...[-.26, -.17, -.08, .01].map(x => [[x, -.06], [x - .04, -.15], [x + .01, -.23]]),     // legs
    ...[.07, .14, .21].map(x => [[x, -.09], [x + .04, -.17]]),                              // swimmerets
  ];
  const shape = (n, eye) => {
    const segs = [];
    let total = 0;
    for (const l of lines) for (let i = 1; i < l.length; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); segs.push([l[i - 1], l[i], total, d]); total += d }
    const P = [];
    for (let i = 0, j = 0; i < n - eye; i++) { const at = (i + .5) / (n - eye) * total; while (at > segs[j][2] + segs[j][3]) j++; const [a, b, s, d] = segs[j], u = (at - s) / d; P.push([mix(a[0], b[0], u) + .06, mix(a[1], b[1], u) - .03, 0]) }
    for (let i = 0; i < eye; i++) { const a = i / Math.max(1, eye - 1) * TAU, r = i === eye - 1 ? 0 : .04; P.push([-.29 + r * Math.cos(a) + .06, .045 + r * Math.sin(a) - .03, 1]) }
    return P;
  };
  const DOTS = nx * ny * nz, body = shape(DOTS, 5), P = [];
  const cube = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) cube.push([(x - (nx - 1) / 2) * GAP, (y - (ny - 1) / 2) * GAP, (z - (nz - 1) / 2) * GAP]);
  // the big krill is the same krill with every dot a krill. We start zoomed in on one of them (copy `me`, on the body) and zoom out to show the rest
  const me = body.reduce((best, p, i) => Math.hypot(p[0] - .02, p[1] + .02) < Math.hypot(body[best][0] - .02, body[best][1] + .02) ? i : best, 0);
  body.forEach((c, i) => body.forEach((s, m) => P.push([...cube[m], s[0], s[1], s[2], c[0], c[1], rnd(), rnd(), +(i === me)])));
  const [one, big, dot] = phone ? [1.85, 2.15, .6] : [2.2, 3.6, 1], tiny = big * .05;
  U.uForm = { value: 0 }; U.uClone = { value: 0 };
  swarm = points(geo(P, [['position', 3], ['s', 3], ['c', 2], ['k', 3]]), /* glsl */`attribute vec3 s, k; attribute vec2 c; uniform mat3 uRot; uniform float uForm, uClone;
    float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
    void main(){
      bool mine=k.z>.5;
      float f=ease(uForm*1.5-k.y*.5), u=ease(uClone), j=k.x*55.;
      vec2 q=s.xy; q.y+=.012*sin(uT*2.2+s.x*9.+j)*smoothstep(-.1,.4,abs(s.x));
      vec2 at=c*${big.toFixed(2)}+q*${tiny.toFixed(3)};                         // where this dot sits in the big krill
      vec2 me=vec2(${body[me][0].toFixed(4)},${body[me][1].toFixed(4)});
      float zoom=exp(mix(log(${(one / tiny).toFixed(3)}),0.,u));                  // the camera pulls back evenly
      vec3 p=vec3((at-me*${big.toFixed(2)}*(1.-u))*zoom,0.);
      if(mine) p=mix(uRot*position, p, f);
      float seen=mine ? 1. : smoothstep(.0,.12,u);
      float size=mix(${(.085 * dot).toFixed(3)}, ${(.016 * dot).toFixed(3)}, u); if(mine) size=mix(.1,size,f);
      vec3 col=s.z>.5 ? uP[3] : pal(.2+.5*k.y+.2*(1.-f));
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=vS=clamp(size*uProj/-mv.z, 1.6, 14.); vC=col*seen*mix(1.,quiet(gl_Position),smoothstep(0.,.3,u)*smoothstep(1.,.75,u)); }`);      // dimmer behind the words while it zooms
}

// ----- its zone
const grid = (n, x0, x1, z0, z1) => { const P = []; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const v = k / (n - 1); P.push([mix(x0, x1, (i + .5 * (k % 2)) / (n - 1)), 0, mix(z0, z1, v ** 1.5), rnd()]) } return geo(P, [['position', 3], ['h', 1]]) };
const noise = /* glsl */`float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  vec3 wave(vec2 q,float t){ vec3 o=vec3(q.x,0.,q.y); for(int i=0;i<6;i++){ float f=float(i), k=1.05*pow(1.42,f), am=.24*pow(.64,f), an=2.6+1.1*sin(f*2.4+.4); vec2 d=vec2(cos(an),sin(an)); float ph=k*dot(d,q)-sqrt(k*2.6)*t+f*f*1.7; o+=vec3(d.x*.7*am*cos(ph),am*sin(ph),d.y*.7*am*cos(ph)); } return o; }`;
const GN = phone ? 110 : 190, far = 'smoothstep(-19.,-7.,p.z)*smoothstep(5.5,2.5,p.z)', lo = phone ? '1.8' : '1.3';
const shafts = (n, top, len, b) => { const P = []; for (let s = 0; s < n; s++) { const x = mix(-7, 7, rnd()), z = mix(-9, -1.5, rnd()), w = mix(.06, .22, rnd()); for (let i = 0; i < 120; i++) { const u = rnd(); P.push([x + u * 1.5 + (rnd() - .5) * w * (1 + 2 * u), top - u * len, z, u, s, rnd()]) } }
  points(geo(P, [['position', 3], ['a', 3]]), `attribute vec3 a; void main(){ float f=.5+.5*sin(uT*.35+a.y*2.3); done(position,pal(.65)*${b}*sin(3.14*min(1.,a.x*4.+.12)*.5)*pow(1.-a.x,1.5)*f*mix(.4,1.,a.z),.02,${lo}); }`) };
// creatures keep beside, above or below the block as you see it: on screen nobody crosses the oval uClear around it. In front of or behind the dots they would seem to swim through it
const AROUND = `uniform vec3 uClear; vec3 around(vec3 p,float f){ vec3 m=(viewMatrix*vec4(p,1.)).xyz; float d=length(m.xy/(uClear.xy*f))*uClear.z/-m.z, k=d-1.; m.xy*=(1.+.5*(k+sqrt(k*k+.02)))/max(d,.01); return m*mat3(viewMatrix)+cameraPosition; }`;
if (M.zone === 0) {      // just under the surface: the waves from below, close and bright, with daylight pouring through
  points(grid(GN, -13, 13, 5, -19), noise + `attribute float h; void main(){ vec3 p=wave(position.xz,uT*.75); float y=p.y, web=pow(1.-abs(2.*ns(position.xz*1.5+vec2(uT*.22,-uT*.16))-1.),5.); p.y=${phone ? '1.3' : '1.75'}-y*${phone ? '.7' : '1.05'}; done(p,pal(.4-y*1.1+.4*web)*(.24+.8*smoothstep(-.15,.42,-y)+.55*web)*mix(.6,1.2,h)*${far},.03,${lo}); }`);
  shafts(phone ? 22 : 44, phone ? 1.3 : 1.8, 5.2, '.75');
  const Z = phone ? .62 : 1, sea = phone ? 1.12 : 1.6, sun = `float sun(vec3 p){ float c=pow(1.-abs(2.*ns(p.xz*1.3+vec2(p.y*.35+uT*.3,-uT*.21))-1.),3.); return mix(.5,1.05,smoothstep(${phone ? '-1.8,1.' : '-2.6,1.4'},p.y))*(.72+.75*c); }`;      // ripples of sunlight that play over everything
  // kelp: long stalks from the deep to the waves, a leaf every hand's width, each on its own little float. None grows in front of or behind the block
  { const P = [], N = phone ? 13 : 26; for (let s = 0; s < N; s++) {
      const z = mix(-6.5, .6, (s + rnd()) / N), per = 1 - z / (phone ? 10.4 : 8.8), side = s % 5 < (phone ? 2.5 : 2) ? 1 : -1, gapX = phone ? .8 : 1.5, x = side * (side > 0 ? mix(gapX, phone ? 1.7 : 3, rnd()) : mix(gapX + (phone ? 0 : .1), phone ? 1.7 : 5.4, rnd() ** 1.3)) * per, y0 = -4.4 * Z * per, y1 = sea - .15 * rnd(), ph = rnd() * TAU, put = (y, dx, dy, dz, u, c, b) => P.push([x, y, z, dx, dy, dz, u, ph, c, b]);
      const H = y1 - y0, n = Math.round(H / (phone ? .045 : .034)); for (let i = 0; i < n; i++) for (const o of [-1, 1]) put(y0 + H * i / n, o * .008, 0, 0, 0, .5, .8);
      const leaves = Math.round(H / (.27 * Z)); for (let l = 0; l < leaves; l++) { const y = y0 + H * (l + .5) / leaves, a = l * 2.4 + ph, len = mix(.42, .7, rnd()) * Z * (l > leaves - 5 ? 1.3 : 1), wid = .062 * Z, ca = Math.cos(a), sa = Math.sin(a), m = phone ? 11 : 18;
        for (let q = 0; q < 3; q++) put(y, ca * .02 * q * Z, .012 * q, sa * .02 * q * Z, .02, .8, .75);
        for (let i = 1; i <= m; i++) { const u = i / m, w = wid * Math.sin(Math.min(1, u * 1.05) * Math.PI) ** .7; for (const o of phone ? [-1, 0, 1] : [-1, -.5, 0, .5, 1]) put(y, ca * len * u * .94, o * w + .3 * len * u, sa * len * u * .94, u, o === 0 ? .55 : Math.abs(o) === 1 ? .34 : .2, o === 0 ? .7 : Math.abs(o) === 1 ? .6 : .42) } } }
    points(geo(P, [['position', 3], ['d', 3], ['a', 4]]), noise + sun + `attribute vec3 d; attribute vec4 a;      // a = how far along its leaf, the stalk's own rhythm, colour, brightness
      vec2 sway(float y,float ph){ float h=max(0.,y+${(4.6 * Z).toFixed(1)}); return vec2(.034*h*h*sin(uT*.55+ph*.35-y*.45)+.03*h*sin(uT*1.1+ph-y*1.1),.05*h*sin(uT*.47+ph*1.7-y*.6))*${Z.toFixed(2)}; }
      void main(){ vec3 p=position; vec2 w=sway(p.y,a.y); p.xz+=w; float u=a.x; p+=d; float t=uT*1.5+a.y+position.y*3.1; p.y+=u*u*${(.16 * Z).toFixed(3)}*sin(t-u*2.6)-.05*u*u; p.xz+=u*${(.09 * Z).toFixed(3)}*vec2(sin(t*.7-u*2.),cos(t*.8-u*2.)); p.x+=u*w.x*.25;
        float top=1.-smoothstep(${sea.toFixed(2)},${(sea + .25).toFixed(2)},p.y); done(p,pal(a.z+.12*sun(p))*a.w*sun(p)*top*mix(.3,.95,smoothstep(-7.,0.,p.z)),.0165,${lo}); }`) }
  if (!small) {      // Krill's page keeps the kelp but has no animals
  // two schools of small silver fish that turn together
  { const P = [], N = phone ? 170 : 420; for (let f = 0; f < N; f++) { const c = [f % 2, rnd() * 3.4, .5 * Math.sqrt(rnd()) * Z, rnd() * TAU, rnd()], size = mix(.15, .22, rnd()) * (phone ? .75 : 1), put = (x, y, z, b) => P.push([x * size, y * size, z * size, ...c, b]);
      for (let i = 0; i < 14; i++) { const x = mix(-.5, .3, (i >> 1) / 6), h = .15 * Math.sqrt(Math.max(0, 1 - ((x + .1) / .42) ** 2)) + .012; put(x, (i % 2 ? 1 : -1) * h, 0, .75) } for (let i = 0; i < 5; i++) put(-.35 + i * .13, .01, 0, .6); for (let i = 0; i < 6; i++) { const u = ((i >> 1) + 1) / 3; put(.3 + u * .2, (i % 2 ? 1 : -1) * u * .16, 0, .65) } put(-.38, .035, 0, 1.4) }
    points(geo(P, [['position', 3], ['c', 4], ['w', 2]]), noise + sun + AROUND + `attribute vec4 c; attribute vec2 w;      // c = which school, how far back in it, its place across it
      vec3 way(float t){ float s=c.x, a=(t-c.y)*mix(.27,-.23,s)+s*2.6, o=c.w+t*.25; vec3 p=vec3(${phone ? '.0' : 'mix(.25,.4,s)'}+${phone ? '1.02' : '2.15'}*cos(a),${phone ? '-.12' : '-.25'}+${phone ? '.95' : '1.3'}*sin(a)*mix(1.,.85,s),-1.3-s*1.1+1.1*sin(a*2.+s));
        float r=c.z*(.75+.35*sin(t*.4+s*2.)); p+=vec3(cos(o)*r,sin(o)*r*.75,sin(o*1.7+w.x*6.)*r)+.035*vec3(sin(t*2.1+w.x*40.),sin(t*2.7+w.x*70.),0.); return around(p,.86); }
      void main(){ vec3 o=way(uT), f=normalize(way(uT+.06)-o), sd=normalize(cross(f,vec3(0.,1.,0.))), up=cross(sd,f), q=position; q.z+=.22*(q.x+.03)*sin(uT*(11.+4.*w.x)-q.x*30.+w.x*50.)*step(-.04,q.x);
        vec3 p=o-f*q.x+up*q.y+sd*q.z; float flash=pow(abs(dot(sd,normalize(cameraPosition-o))),5.)*pow(.5+.5*sin(uT*1.7-c.y*2.2+w.x*2.),4.); done(p,pal(.62+.4*flash)*w.y*(.55+1.1*flash)*sun(p)*mix(.45,1.,smoothstep(-5.,-.5,p.z)),${phone ? '.0105' : '.0135'},${lo}); }`) }
  // bigger fish that potter about by the kelp, and a sea turtle. e = middle of its loop and phase, g = half width and depth of the loop, length, speed; k = colour, brightness, kind (0 fish, 1 shell, 2 flipper)
  { const P = [], O = [0, 0, 0], fish = phone ? [[-.9, -.75, -2, 0, .5, .7, .36, -.32], [.95, .35, -2.6, 2, .5, .8, .34, .3], [.8, -.95, -1, 4, .6, .6, .32, .34]] : [[1.75, .35, -1.6, 0, .75, .9, .52, .34], [-1.75, -.55, -1.2, 2, .7, .9, .55, -.32], [1.6, -1.35, -.6, 4, .8, .8, .46, .38], [2.5, -.4, -3.4, 1, 1, 1, .55, -.3], [-2.1, .75, -3.2, 3, .9, 1, .5, .33], [-.9, -1.75, -1.8, 5, 1, .9, .48, .36]];
    const hh = x => .2 * Math.sqrt(Math.max(0, 1 - ((x + .12) / (x < -.12 ? .38 : .46)) ** 2)) + (x > .1 ? .03 : .008);
    for (const F of fish) { const put = (x, y, z, n, c, b) => P.push([x, y, z, ...n, ...F, c, b, 0]), rows = phone ? 16 : 24, per = phone ? 12 : 16;
      for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const x = mix(-.49, .32, r / (rows - 1)), a = (i + (r % 2) * .5) / per * TAU, q = hh(x), y = Math.sin(a), z = Math.cos(a), band = r % 6 < 2; put(x, y * q, z * q * .42, [0, y * .42, z], band ? .75 : .32 + .15 * y, band ? .75 : .5) }
      for (let t = 0; t < 7; t++) for (const y of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i / 5; put(mix(.32, .5 - t * .014, u), y * mix(.02, .19 - t * .026, u), 0, O, .6, .6) } for (let t = 0; t < 12; t++) for (let i = 0; i < 3; i++) put(-.22 + t * .04 + i * .015, hh(-.22 + t * .04) + i * .03 * Math.sin((t + 1) / 13 * Math.PI) + .01, 0, O, .6, .55);
      for (const z of [-1, 1]) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(-.37 + Math.cos(a) * .022, .04 + Math.sin(a) * .022, z * hh(-.37) * .4, O, .95, .9) } for (let t = 0; t < 4; t++) for (let i = 0; i < 5; i++) put(-.17 + i * .028, -.04 - i * .012 * t, z * (.075 + i * .018), O, .65, .5) } }
    const S = phone ? [.05, -1.02, -1.5, 2.9, 1.1, 1.2, .82, .32] : [.45, -1.5, -1.2, 2.7, 1.95, 1.5, 1.5, .34], put = (x, y, z, n, c, b, kind = 1) => P.push([x, y, z, ...n, ...S, c, b, kind]);
    const rings = phone ? 13 : 20; for (let r = 0; r <= rings; r++) { const v = r / rings * Math.PI / 2, m = Math.max(1, Math.round((phone ? 38 : 60) * Math.cos(v))); for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(v), x = Math.cos(a) * c, z = Math.sin(a) * c, y = Math.sin(v), seam = Math.min(Math.abs(((a / TAU * 9) % 1) - .5) * (c > .5 ? 1 : 9), Math.abs(c - .55) * 6, Math.abs(c - .9) * 7) < .12;      // the shell and the seams between its plates
      put(.04 + x * .31 * (x > 0 ? 1.1 : 1), y * .125, z * .25, [x * .4, y, z * .5], seam ? .9 : .35 + .12 * y, seam ? 1 : .45) } }
    for (let i = 0; i < (phone ? 60 : 120); i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()); put(.04 + Math.cos(a) * q * .29, -.03 - .02 * (1 - q), Math.sin(a) * q * .22, [0, -1, 0], .6, .35) }
    for (let i = 0; i < (phone ? 60 : 120); i++) { const v = rnd() * 2 - 1, a = rnd() * TAU, c = Math.sqrt(1 - v * v); put(-.4 + v * .085, .025 + Math.cos(a) * c * .05, Math.sin(a) * c * .055, [v, Math.cos(a) * c, Math.sin(a) * c], .55, .65) } for (let i = 0; i < 30; i++) { const a = rnd() * TAU; put(-.3 - rnd() * .06, .015 + Math.cos(a) * .035, Math.sin(a) * .045, [0, Math.cos(a), Math.sin(a)], .45, .55) } for (const z of [-1, 1]) for (let i = 0; i < 5; i++) put(-.43 + rnd() * .012, .045 + rnd() * .012, z * .05, O, 1, 1.2);
    for (const z of [-1, 1]) { const m = phone ? 9 : 14; for (let i = 0; i <= m; i++) for (let j = 0; j < 5; j++) { const u = i / m, v = j / 4 - .5; put(-.2 + .07 * u + .16 * u * u + v * .14 * (1 - u * .68), -.005, z * (.19 + .3 * u - .03 * u * u), O, Math.abs(v) === .5 || i === m ? .8 : .45, Math.abs(v) === .5 || i === m ? .85 : .5, 2) }
      for (let i = 0; i <= 7; i++) for (let j = 0; j < 4; j++) { const u = i / 7, v = j / 3 - .5; put(.27 + .17 * u + v * .06, -.01, z * (.13 + .15 * u + v * .06), O, .6, .6, 2) } }
    points(geo(P, [['position', 3], ['n', 3], ['e', 4], ['g', 4], ['k', 3]]), noise + sun + AROUND + `attribute vec3 n,k; attribute vec4 e,g;
      vec3 loop(float a){ return around(e.xyz+vec3(g.x*cos(a),.13*sin(a*2.+e.w)+.08*sin(a*3.-e.w),g.y*sin(a)),k.z>.5?1.:.95); }
      void main(){ float dir=sign(g.w), a0=e.w+uT*g.w*.62; vec3 q=position; float rate=length(vec2(g.x*sin(a0),g.y*cos(a0))), a=k.z>.5?a0:a0-dir*q.x*g.z/rate; vec3 o=loop(a), f=normalize(loop(a+dir*.04)-o), sd=normalize(cross(f,vec3(0.,1.,0.))), up=cross(sd,f);
        float s=max(0.,abs(q.z)-.17), beat=uT*1.9;
        if(k.z>1.5){ if(q.x<.24){ q.y+=s*1.05*sin(beat-s*2.4); q.x+=s*.35*cos(beat-.4); } else q.y+=s*.5*sin(beat*.5+sign(q.z)); }                                 // front flippers beat like wings, back ones steer
        vec3 p=k.z>.5?o-f*q.x*g.z+(up*q.y+sd*q.z)*g.z+up*.03*sin(beat-1.2):o+(up*q.y+sd*(q.z+.06*smoothstep(-.3,.5,q.x)*sin(uT*4.5-q.x*7.+e.w*5.)))*g.z;
        vec3 N=up*n.y+sd*n.z-f*n.x, vd=normalize(cameraPosition-p); float has=step(.01,dot(n,n)), face=dot(normalize(N+1e-5),vd), rim=mix(1.,(.4+.9*pow(1.-abs(face),2.))*smoothstep(-.6,.15,face)+.25*max(0.,N.y),has);
        done(p,pal(k.x)*k.y*rim*1.25*sun(p)*mix(.45,1.,smoothstep(-6.,-.8,p.z)),k.x>.99?.02:${phone ? '.0115' : '.0145'},${lo}); }`) }
  }
  // bubbles on their way up
  { const P = []; for (let i = 0; i < (phone ? 60 : 130); i++) { const c = i % 6; P.push([[-3.4, -1.7, 1.5, 2.4, -2.5, 3.3][c] * (phone ? .55 : 1) + (rnd() - .5) * .35, rnd() * 6, -[1, 2.2, .6, 2.8, 4, 1.8][c], rnd()]) }
    points(geo(P, [['position', 3], ['h', 1]]), `attribute float h; void main(){ vec3 p=position; float y=mod(p.y+uT*(.32+.3*h),6.); p.y=y-6.+${sea.toFixed(2)}; p.x+=.07*sin(uT*2.+h*40.+y*2.); p.z+=.05*cos(uT*1.7+h*30.); done(p,pal(.85)*.7*smoothstep(0.,.8,y)*smoothstep(6.,5.7,y),mix(.014,.04,h*h),1.2); }`) }
}
if (M.zone === 1) {      // far below it: the surface is out of sight, a little daylight still gets down, and a huge school of viperfish streams past behind the block like a wall
  shafts(phone ? 9 : 16, phone ? 3 : 3.6, 6.5, '.3');
  const P = [], F = phone ? 720 : 1700, k = phone ? .62 : 1, prof = x => x < -.3 ? .074 : mix(.074, .012, ((x + .3) / .7) ** .8);      // half the height of the body: snout at -.5, tail at .5
  for (let f = 0; f < F; f++) {
    const R = k * mix(3.1, 5.6, rnd() ** .8), c = [R, rnd() * TAU, k * (rnd() * 1.6 + rnd() * .8 - 1.2) * 2.5, rnd()], size = k * mix(.5, .85, rnd()), put = (x, y, z, b) => P.push([x * size, y * size, z * size, ...c, b]);
    const line = (n, x0, y0, x1, y1, z, b, bow = 0) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); put(mix(x0, x1, u), mix(y0, y1, u) + bow * Math.sin(u * Math.PI), z, b) } };
    for (let i = 0; i < 30; i++) { const x = mix(-.36, .4, (i + rnd()) / 30), a = rnd() * TAU; put(x, Math.sin(a) * prof(x), Math.cos(a) * prof(x) * .6, .7) }
    line(6, -.34, .07, -.5, .045, 0, .8, .014); line(7, -.32, -.055, -.52, -.165, 0, .8, -.025);                            // jaws, wide open
    for (const z of [-.02, .02]) { line(3, -.49, .02, -.485, -.03, z, .95); line(4, -.505, -.14, -.5, -.07, z, .95) }      // the long fangs
    line(6, -.24, .06, -.4, .235, 0, .6, .045); put(-.42, .235, 0, 1.8); put(-.425, .225, 0, 1.8);                            // the long back fin ray with its lure
    line(3, .27, .02, .34, .075, 0, .55); line(3, .25, -.02, .33, -.075, 0, .55); line(4, .39, 0, .5, .085, 0, .7); line(4, .39, 0, .5, -.085, 0, .7);      // fins and forked tail
    for (let i = 0; i < 8; i++) { const x = -.27 + i * .08; put(x, -prof(x) * .9, 0, 1.05) } put(-.405, .035, .035, 1.8); put(-.405, .035, -.035, 1.8) }      // lights along the belly, and the eyes
  points(geo(P, [['position', 3], ['c', 4], ['b', 1]]), `attribute vec4 c; attribute float b;
    // where a fish is at time t: on a big ring around the block, weaving, with sudden darts towards it. Only the far side of the ring is
    // drawn, so every fish is part of the wall: one that leaves at the right end comes back in at the left
    const float ARC=4.3; float turn(float t){ return mod(c.y*ARC/6.2832+t*3.3*(.8+.4*c.w)/(c.x/${k.toFixed(2)}),ARC)/ARC; }
    vec3 path(float t){ float n=c.w*40., K=${k.toFixed(2)}, r=c.x/K, dart=pow(.5+.5*sin(t*(.7+.5*c.w)+n),10.);
      r+=.18*sin(t*1.9+n*1.3)+.08*sin(t*4.3+n*2.1)-dart*.8;
      float a=-1.5708+(turn(t)-.5)*ARC+.05*sin(t*1.7+n), y=c.z/K+.22*sin(t*.6+a*2.5)+.14*sin(t*2.3+n*1.9);
      vec3 p=vec3(cos(a)*r,y,sin(a)*r)*K; p.y+=p.x*.07; return p; }
    void main(){ vec3 o=path(uT), f=normalize(path(uT+.04)-o), sd=normalize(cross(f,vec3(0.,1.,0.))), up=cross(sd,f); vec3 q=position;
      q.z+=.17*(q.x+.2)*sin(uT*(10.+4.*c.w)-q.x*17.+c.w*40.)*smoothstep(-.12,.15,q.x);      // they swim like eels
     
      vec3 p=o-f*q.x+up*q.y+sd*q.z, vd=normalize(cameraPosition-o); float side=abs(dot(sd,vd)), flash=pow(side,6.)*(.5+.5*sin(uT*2.1+c.y*3.+c.w*9.));      // a silver flank catches the light
      float light=b>1.?1.:.55+1.5*flash, near=smoothstep(${phone ? '-3.7,-1.2' : '-6.,-2.'},p.z), e=turn(uT), open=smoothstep(0.,.07,e)*smoothstep(1.,.93,e)
        *mix(.3,1.,smoothstep(${phone ? '.4,.85' : '.65,1.35'},length(cross(cameraPosition,vd))));
      vec4 at=projectionMatrix*viewMatrix*vec4(o,1.); open*=mix(1.,mix(.4,1.,smoothstep(-.45,.05,at.x/at.w)),uWide);      // fainter right behind the block, so it stands out
      done(p,pal((b>1.6?.95:b>1.?.62:b>.9?.9:.4)+.3*flash)*b*light*mix(.24,.85,near)*open,b>.9&&b<1.?${phone ? '.0075' : '.0095'}:b>1.?${phone ? '.0135' : '.019'}:${phone ? '.0115' : '.0155'},${phone ? '1.5' : '1.3'}); }`);
}
if (M.zone === 2) {      // jellyfish: bell, rim, arms and tentacles. jc = middle and size, a = how far down, angle, radius; k = seed, brightness
  const J = phone ? [[-1.35, 1.1, -3.5, .62], [1.5, 1.5, -4.5, .62], [1.75, -.7, -4, .5], [-2.1, -.9, -6, .6], [.2, 2.1, -8, .7]] : [[-1.1, 1.55, -3.4, .8], [3.1, 1.75, -2.6, .72], [4.6, -.5, -4.5, .8], [1.4, 2.5, -7, .95], [-3, -.7, -6.5, .85], [6.6, 1.9, -8, 1], [2.6, -1.9, -6, .6], [-5.5, 2.2, -9, .9]], P = [];
  J.forEach((j, s) => { const f = phone ? .55 : 1, put = (d, a, r, b) => P.push([...j.slice(0, 3), j[3], d, a, r, s * 1.7, b]);
    for (let i = 0; i < 1000 * f; i++) { const u = Math.sqrt(rnd()); put(-Math.sqrt(1 - u * u * .98) * .8, rnd() * TAU, u, u > .93 ? 1 : .42) }
    for (let i = 0; i < 230 * f; i++) put(-.1 + .03 * Math.sin(i), i / (230 * f) * TAU, 1, 1.25);
    for (let r = 0; r < 16; r++) for (let i = 0; i < 26 * f; i++) { const u = i / (26 * f); put(-.8 * Math.sqrt(1 - u * u * .98), r / 16 * TAU, u, .7) }                      // ribs
    for (let r = 0; r < 14; r++) for (let i = 0; i < 62 * f; i++) { const u = i / (62 * f); put(u * (2 + (r * 7 % 5) * .28), r / 14 * TAU, .95 - .3 * u, .75 * (1 - u) + .08) }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 90 * f; i++) { const u = rnd(); put(-.3 + u * 1.7, r / 4 * TAU + rnd() * .6, .1 + .13 * Math.abs(Math.sin(u * 14 + r)) * (1 - u), .6 * (1 - u) + .1) } });
  points(geo(P, [['position', 3], ['a', 4], ['k', 2]]), `attribute vec4 a; attribute vec2 k; void main(){ float t=uT*1.1+k.x, sq=pow(.5+.5*sin(t),2.), d=a.y, r=a.w, low=max(d,0.);
    float R=r*(1.-.2*sq*smoothstep(-.7,.1,d))+low*.08*sin(uT*.9+k.x+d*2.4+a.z), y=-d*(1.+.14*sq*step(d,0.)), sway=low*low*.09*sin(uT*.6+k.x+d*1.3);
    vec3 p=position+a.x*vec3(cos(a.z)*R+sway,y,sin(a.z)*R)+vec3(.25*sin(uT*.17+k.x),.3*sin(uT*.21+k.x*2.)+.12*sin(t-1.),0.);
    float deep=smoothstep(-13.,-2.5,position.z); done(p,pal(.82-low*.35)*k.y*mix(.22,.8,deep)*(.7+.5*sq),.022,${lo}); }`);
}
if (M.zone === 2) {      // a few viperfish on a deep dive, circling among the jellies. Nose at x = -.5, tail at .5
  const P = [], fish = phone ? [[.05, -1.02, -1, .9, 1.05, 1.05, .95, .4], [-.1, -1.85, -4.8, 3.8, 1.6, 1.4, 1.15, .4]] : [[.4, -1.68, -1.1, .4, 2, 1.6, 1.75, .5], [.9, 2.05, -4.3, 2.9, 2.6, 1.5, 1.7, .46], [-3.7, -1.1, -5.4, 5, 1.5, 1.5, 1.7, .42]];
  const hh = x => x < -.26 ? mix(.052, .078, clamp((x + .44) / .18)) : mix(.078, .013, clamp((x + .26) / .7) ** .85), f = phone ? .6 : 1;
  for (const F of fish) {
    const put = (x, y, z, n, c, b, jaw = 0) => P.push([x, y, z, ...n, ...F, c, b, jaw]), O = [0, 0, 0];
    const line = (n, a, b, c, l, bow = 0, jaw = 0) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); put(mix(a[0], b[0], u), mix(a[1], b[1], u) + bow * Math.sin(u * Math.PI), mix(a[2], b[2], u), O, c, l, jaw) } };
    const rows = Math.round(62 * f), per = Math.round(20 * Math.sqrt(f)); for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const x = mix(-.34, .43, r / (rows - 1)), a = (i + (r % 2) * .5) / per * TAU, q = hh(x), y = Math.sin(a), z = Math.cos(a); put(x, y * q, z * q * .55, [0, y * .55, z], .3 + .22 * y, .5) }      // rows of scales
    for (let i = 0; i < 260 * f; i++) { const u = rnd(), a = rnd() * Math.PI, q = mix(.066, .026, u ** 1.4), y = Math.sin(a), z = Math.cos(a); put(-.34 - .16 * u, y * q + .006, z * mix(.04, .022, u), [0, y * .6, z], .5, .5) }      // top of the head
    for (let i = 0; i < 170 * f; i++) { const u = rnd(), a = rnd() * Math.PI, w = mix(.036, .016, u); put(-.32 - .205 * u, -.03 - Math.sin(a) * mix(.034, .012, u), Math.cos(a) * w, [0, -.6 * Math.sin(a), Math.cos(a)], .5, .5, 1) }      // lower jaw
    for (const z of [-1, 1]) {
      line(16, [-.33, .004, z * .04], [-.5, .012, z * .02], .72, .8); line(18, [-.32, -.028, z * .037], [-.526, -.026, z * .014], .72, .8, 0, 1);                       // the edges of the mouth
      [[-.495, .062, .018], [-.465, .046, .026], [-.43, .034, .032], [-.395, .022, .036]].forEach(([x, l, w]) => line(7, [x, .01, z * w], [x + .012, .01 - l, z * w * .9], .97, .85));
      [[-.52, .085, .014], [-.485, .06, .022], [-.445, .04, .028], [-.405, .026, .033]].forEach(([x, l, w]) => line(8, [x, -.028, z * w], [x + .014, -.028 + l, z * w * .9], .97, .85, 0, 1));      // fangs
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; put(-.415 + Math.cos(a) * .019, .036 + Math.sin(a) * .019, z * .04, O, .8, .8) } for (let i = 0; i < 10; i++) put(-.415 + (rnd() - .5) * .014, .036 + (rnd() - .5) * .014, z * .043, O, 1, 1.1);
      for (const [n, k, l] of [[24, .93, 1.15], [22, .55, .8]]) for (let i = 0; i < n; i++) { const x = mix(-.31, .4, i / (n - 1)), q = hh(x), y = -Math.sqrt(1 - (1 - k) ** 2) * q * (k > .8 ? 1 : .8); put(x, y, z * q * .55 * (1.05 - k), O, .97, l) }      // two rows of lights
      for (let r = 0; r < 5; r++) line(9, [-.27, -.045, z * .035], [-.17 + r * .012, -.1 - r * .014, z * (.1 - r * .008)], .55, .4);                                  // side fins
    }
    for (let r = 0; r < 6; r++) { line(9, [-.13 + r * .02, .07, 0], [-.08 + r * .034, .15 - r * .009, 0], .55, .45); line(8, [.27 + r * .017, -.03, 0], [.315 + r * .02, -.095 + r * .008, 0], .55, .45) }
    for (let r = 0; r < 7; r++) for (const y of [-1, 1]) line(10, [.42, y * .01, 0], [.5 - r * .009, y * (.105 - r * .015), 0], .6, .5);
    line(34, [-.23, .072, 0], [-.45, .23, 0], .75, .7, .07); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = .012 * Math.sqrt(rnd()); put(-.45 + Math.cos(a) * q, .228 + Math.sin(a) * q, (rnd() - .5) * .016, O, 1, 1) }      // the lure
  }
  points(geo(P, [['position', 3], ['n', 3], ['e', 4], ['g', 4], ['k', 3]]), AROUND + `attribute vec3 n,k; attribute vec4 e,g;      // e = middle of its loop and phase, g = half width and depth of the loop, length, speed
    vec3 loop(float a){ return around(e.xyz+vec3(g.x*cos(a),.16*sin(a*2.+e.w)+.1*sin(a*3.-e.w),g.y*sin(a)),1.); }
    void main(){ float a0=e.w-uT*g.w*.62, gape=.34+.26*pow(.5+.5*sin(uT*.8+e.w*3.),3.); vec3 q=position;
      if(k.z>.5){ vec2 h=vec2(-.31,-.02), d=q.xy-h; float c=cos(gape), s=sin(gape); q.xy=h+vec2(d.x*c-d.y*s,d.x*s+d.y*c); }                    // the jaw turns on its hinge
      float rate=length(vec2(g.x*sin(a0),g.y*cos(a0))), a=a0+q.x*g.z/rate; vec3 o=loop(a), f=normalize(loop(a-.03)-o), sd=normalize(cross(f,vec3(0.,1.,0.))), up=cross(sd,f);      // the spine lies along the path, so the body bends round corners
      float sway=.055*smoothstep(-.35,.5,q.x)*sin(uT*3.2*g.w*2.-q.x*9.+e.w*5.);
      vec3 p=o+(up*q.y+sd*(q.z+sway))*g.z, N=up*n.y+sd*n.z, vd=normalize(cameraPosition-p); float has=step(.01,dot(n,n)), face=dot(normalize(N+1e-5),vd);
      float rim=mix(1.,(.3+1.1*pow(1.-abs(face),2.))*smoothstep(-.75,.1,face)+.12*max(0.,N.y),has);                                               // see-through skin with a bright outline
      done(p,pal(k.x)*k.y*rim*mix(.45,1.,smoothstep(-7.,-1.,p.z)),k.x>.99?.02:k.x>.96?${phone ? '.0095' : '.0125'}:${phone ? '.0125' : '.0155'},${lo}); }`);
}
if (M.zone === 3) {
  points(grid(GN, -13, 13, 5, -19), noise + `attribute float h; void main(){ vec3 p=position; vec2 q=p.xz; float w=q.x*.5+q.y*1.25+1.6*ns(q*.45), d=.5+.5*sin(w*2.1); p.y=-1.9+.13*d*d+.34*ns(q*.33)+.05*ns(q*2.); float ripple=pow(d,3.); done(p,pal(.12+.6*ripple+.12*h)*(.17+.75*ripple)*mix(.6,1.15,h)*${far},.028,${lo}); }`);      // sediment in long, low ripples
  const P = []; for (let s = 0; s < 46; s++) { const x = mix(-9, 9, rnd()), z = mix(-12, 1.5, rnd()), r = mix(.07, .2, rnd()); for (let i = 0; i < 70; i++) { const a = rnd() * TAU, u = rnd(); P.push([x + Math.cos(a) * r * Math.sqrt(1 - u * u), -1.72 + u * r * .75, z + Math.sin(a) * r * Math.sqrt(1 - u * u), u]) } }
  points(geo(P, [['position', 3], ['h', 1]]), `attribute float h; void main(){ vec3 p=position; done(p,pal(.3+.6*h)*(.2+.6*h)*smoothstep(-13.,-3.,p.z),.02,${lo}); }`);      // the metal nodules that lie on real abyssal plains
  // the wreck of a pirate ship. Built with the bow at x = -4 and the stern at x = 4, then broken in two; each half has rolled over its own way and sunk into the mud
  const W = [], K = phone ? .5 : .86, t3 = new T.Vector3(), piece = (x, y, z, rx, ry, rz, px) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YZX')), new T.Vector3(K, K, K)).multiply(new T.Matrix4().makeTranslation(-px, 0, 0));
  const BOW = piece(phone ? -.72 : -2.1, phone ? -1.8 : -1.65, phone ? -7.7 : -8.8, .42, -.32, -.26, -1.8), STERN = piece(phone ? .95 : 1.15, phone ? -1.98 : -2.05, phone ? -7.9 : -9.3, .5, -.62, .24, 2.3);
  const hash = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q) };
  const world = (x, y, z, c, b) => W.push([x, y, z, c, b]), put = (x, y, z, c, b) => { if (Math.abs(x - .5) < .3 + .45 * hash(Math.floor(y * 6), 3)) return; t3.set(x, y, z).applyMatrix4(x > .5 ? STERN : BOW); if (t3.y > -1.86) world(t3.x, t3.y, t3.z, c, b) };
  const D = phone ? .085 : .056, rope = (a, b, c, l, sag = 0, gap = D) => { const n = Math.max(2, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / gap)); for (let i = 0; i <= n; i++) { const u = i / n; put(mix(a[0], b[0], u), mix(a[1], b[1], u) - sag * Math.sin(u * Math.PI), mix(a[2], b[2], u), c, l) } };
  const spar = (a, b, r, c = .5, l = .8) => { for (const o of [-1, 1]) rope([a[0] + o * r, a[1], a[2]], [b[0] + o * r * .6, b[1], b[2]], c, l * .62, 0, D) };
  const deck = x => 1.25 + (x < 0 ? .5 * (x / 4) ** 2 : .12 * (x / 4) ** 2), top = x => deck(x) + (x > 2.9 ? 1.15 : x > 1.7 ? .62 : x < -2.7 ? .38 : 0) + .16;
  const beam = (x, v) => .92 * Math.pow(Math.sin(clamp((x + 4.02) / 2.3) * Math.PI / 2), .75) * (x > 1.5 ? 1 - .12 * (x - 1.5) / 2.5 : 1) * (.25 + .78 * Math.sin(Math.min(1, v * 1.25) * Math.PI / 2)) * (1 - .16 * clamp((v - .6) / .6));
  const rot = x => { const i = Math.floor(x * 1.7), f = x * 1.7 - i; return mix(hash(i, 7), hash(i + 1, 7), f * f * (3 - 2 * f)) }, worn = x => top(x) * (1 - .42 * rot(x) ** 2.2);      // how high the planking still reaches; above that only ribs are left
  const gone = (x, y, w, h, X, Y, n) => ((X - x) / w) ** 2 + ((Y - y) / h) ** 2 + .4 * hash(Math.floor(X * 9), Math.floor(Y * 13) + n) < 1, hole = (x, y) => y > worn(x) || gone(-.8, .8, .75, .42, x, y, 0) || gone(-2.6, .75, .3, .2, x, y, 1) || gone(2.1, .85, .5, .34, x, y, 2);
  // planks, with some missing; where they are gone the ribs show
  for (let y = .1, r = 0; y < 2.75; y += D * 1.5, r++) for (let x = -4; x <= 4; x += D * .95) { const h = top(x); if (y > h || hole(x, y)) continue; const plank = hash(Math.floor((x + r * .37) / .9), r); if (plank > .9) continue; const wale = Math.abs(y - deck(x)) < D * .8 || Math.abs(y - deck(x) * .55) < D * .8;
    put(x, y, beam(x, y / h), .22 + .22 * plank + (wale ? .22 : 0), (.6 + .42 * plank) * (wale ? 1.8 : 1)) }
  for (let x = -3.6; x < 3.9; x += .24) for (let y = .1; y < top(x) * (.7 + .3 * hash(Math.round(x * 50), 5)); y += D * .8) if (hole(x, y)) for (const z of [-1, 1]) put(x, y, z * beam(x, y / top(x)) * .97, .5, z > 0 ? .85 : .3);
  for (const z of [-1, 1]) for (let x = -3.95; x < 4; x += D * .8) if (rot(x) < .3) put(x, top(x) + .02, z * beam(x, 1), .55, z > 0 ? .9 : .4);      // a few stretches of rail
  for (let x = -3.4; x < 1.6; x += D * 1.7) for (let z = -.85; z < .86; z += .13) if (Math.abs(z) < beam(x, 1) && hash(Math.floor(x * 3), Math.round(z * 20)) > .5) put(x, deck(x), z, .35, .3);
  for (let i = 0; i < 7; i++) { const x = -2.55 + i * .62, y = deck(x) * .74; if (hole(x, y) || hash(i, 9) < .3) continue; const z = beam(x, y / top(x)) + .015, q = .105; for (const [a, b] of [[[-q, -q], [q, -q]], [[q, -q], [q, q]], [[q, q], [-q, q]], [[-q, q], [-q, -q]]]) rope([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], .8, .85, 0, D * .7); if (i % 3 !== 1) for (let j = 0; j < 9; j++) for (let k = 0; k < 6; k++) put(x + Math.cos(k / 6 * TAU) * .042, y + Math.sin(k / 6 * TAU) * .042, z + j * .035, .75, .6) }      // gun ports and cannons
  // the stern and its broken windows
  for (let y = .7; y < 2.6; y += D * 1.4) for (let z = -1; z < 1; z += D * 1.2) if (Math.abs(z) < beam(4, y / 2.7) && hash(Math.floor(z * 5), Math.floor(y * 6)) > .15) put(4.02, y, z, .35, .6); for (const y of [1.35, 1.85]) for (const z of [-.5, -.17, .17, .5]) for (const [a, b] of [[[-.11, 0], [.11, 0]], [[-.11, .3], [.11, .3]], [[-.11, 0], [-.11, .3]], [[.11, 0], [.11, .3]], [[0, 0], [0, .3]]]) if (hash(z * 9 + a[0] * 7, y + b[1]) > .45) rope([4.05, y + a[1], z + a[0]], [4.05, y + b[1], z + b[0]], .7, .6, 0, D);
  // the bowsprit is snapped, the masts have come down, and only rags are left of the sails
  spar([-3.7, 1.95, 0], [-4.7, 2.5, 0], .025); spar([-2.35, deck(-2.35), 0], [-2.5, 3.1, -.05], .035, .5, .9); spar([-2.5, 3.1, -.05], [-1.35, 1.75, 1.25], .03, .5, .8);
  spar([-.15, deck(-.15), 0], [-.2, 1.95, 0], .035, .5, .9); spar([-.25, 1.75, .1], [-2.9, 1.15, 2.3], .035, .5, .85); spar([2.3, deck(2.3), 0], [2.4, 2.5, .05], .035, .5, .9); spar([2.45, 2.45, .1], [3.5, 1.1, 1.7], .03, .5, .75);
  rope([-4.7, 2.5, 0], [-2.5, 3.1, 0], .5, .45, .5); rope([-2.5, 3, 0], [-.2, 1.95, 0], .45, .4, .55); for (let i = 0; i < 4; i++) rope([-2.8 + i * .24, top(-2.6), beam(-2.6, 1)], [-2.48, 2.8, 0], .45, .45, .04 + i * .05, D * 1.3);
  [[-2.45, 2.75, .85, .8, 1, -.42], [-1.5, 1.7, .7, .6, 2, .35]].forEach(([x, y, w, len, id, tilt]) => { const at = u => [x + u * .86 * w, y + u * tilt, .1 + u * .5 * w]; rope(at(-1), at(1), .55, .8, 0, D * .8);
    for (let u = -.94; u < .95; u += D / w) { const end = len * hash(Math.floor(u * 5), id) ** 1.6 * (1 - .4 * hash(Math.floor(u * 21), id)); for (let v = D; v < end; v += D) if (hash(Math.floor(u * 7 + id), Math.floor(v * 8)) > .3) { const q = at(u); put(q[0], q[1] - v, q[2], .5, .32) } } });
  // broken planks in the mud, and a treasure chest nobody has found
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, near = i < 48, x = (phone ? .1 : -.6) + (rnd() + rnd() - 1) * (near ? 5.2 : 8) * K, z = (phone ? -7 : -7.9) + (rnd() - .35) * (near ? 1.8 : 3.4), l = (.15 + rnd() * .6) * (near ? .8 : 1), n = Math.round(l / .035), up = i % 4 ? 0 : rnd() * .7; for (let j = 0; j < n; j++) world(x + Math.cos(a) * j * .035, -1.72 + j * .035 * up, z + Math.sin(a) * j * .035, .45, .6) }
  { const cx = phone ? 1.14 : 1.8, cy = -1.72, cz = phone ? -1.75 : -.8, q = phone ? .6 : 1, th = -.45, c = Math.cos(th), s = Math.sin(th), pt = (x, y, z, h, b) => world(cx + (x * c + z * s) * q, cy + y * q, cz + (z * c - x * s) * q, h, b), g = phone ? .034 : .024;
    for (let y = 0; y < .24; y += g) { const band = y < g || y > .24 - g; for (let x = -.27; x <= .27; x += g) pt(x, y, .17, band ? .8 : .35, band ? .9 : .4); for (let z = -.17; z <= .17; z += g) pt(.27, y, z, band ? .8 : .3, band ? .8 : .35) } for (const x of [-.18, .18]) for (let y = 0; y < .24; y += g * .7) pt(x, y, .175, .85, .8); for (let i = 0; i < 9; i++) pt(-.02 + (i % 3) * .02, .15 + Math.floor(i / 3) * .02, .185, 1, 1);
    for (let a = .1; a < 3; a += .16) for (let x = -.27; x <= .27; x += g) { const edge = x < -.27 + g || x > .27 - g || Math.abs(Math.abs(x) - .18) < g * .6; pt(x, .3 + Math.sin(a) * .11 + Math.cos(a) * .12, -.2 - Math.sin(a) * .1 + Math.cos(a) * .04, edge ? .8 : .35, edge ? .75 : .32) }
    for (let i = 0; i < (phone ? 110 : 230); i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); pt(Math.cos(a) * r * .24, .235 + .11 * (1 - r * r) + rnd() * .015, Math.sin(a) * r * .14, .97, .5 + rnd() * .7) } for (let i = 0; i < 26; i++) pt(.02 + rnd() * .5 - .2, .005, .2 + rnd() * .22, .97, .8) }      // gold, some of it spilled
  points(geo(W, [['position', 3], ['k', 2]]), `attribute vec2 k; void main(){ vec3 p=position;  float glint=k.x>.96?.55+.75*pow(.5+.5*sin(uT*1.6+p.x*60.+p.z*47.),4.):1., tide=.8+.25*sin(p.x*.8-uT*.35+p.y*.5);                       // gold twinkles; light drifts over the wreck
    vec3 vd=normalize(cameraPosition-p); float gap=length(cross(cameraPosition,vd)); done(p,pal(k.x)*k.y*glint*tide*(p.z<-3.?${phone ? '.5' : '.62'}*mix(.3,1.,smoothstep(${phone ? '.4,.8' : '.7,1.2'},gap)):1.),p.z<-3.?${phone ? '.027' : '.026'}:${phone ? '.015' : '.019'},${lo}); }`);
}
if (M.zone === 4) {      // trench walls, stepped where they broke; you only see what the lamp hits
  points(grid(phone ? 150 : 270, -8.5, 8.5, 5, -19), noise + LAMP + `attribute float h; float rock(vec2 q){ return ns(q*vec2(.7,.5))*.9+ns(q*1.7)*.45+ns(q*4.)*.16; }
    float ground(vec2 q){ float bend=.9*sin(q.y*.32+.6), wall=smoothstep(1.6,6.2,abs(q.x-bend)), k=rock(q), y=-2.35+wall*5.6*(.72+.4*k)+.22*k; return mix(y,floor(y*2.6)/2.6,.38*wall); }
    void main(){ vec3 p=position; p.y=ground(p.xz); float k=rock(p.xz), dx=ground(p.xz+vec2(.16,0.))-p.y, dz=ground(p.xz+vec2(0.,.16))-p.y; vec3 N=normalize(vec3(-dx,.16,-dz));
      float ledge=pow(fract(p.y*1.3+.2*k),3.), face=max(0.,dot(N,normalize(uSub-p))), L=lamp(p); done(p,pal(.12+.25*k+.3*ledge+.35*L*face)*(.04+.055*ledge+L*(.35+2.6*face)*(.55+.45*k))*mix(.55,1.15,h)*${far},.027,${lo}); }`);
  // the submarine: nose at x = -.5, tail at .5. k = colour, brightness, and how fast that part spins
  const P = [], put = (x, y, z, c, b, spin = 0) => P.push([x, y, z, c, b, spin]), ring = (n, x, R, c, b, cy = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; put(x, cy + Math.cos(a) * R, Math.sin(a) * R, c, b) } }, bar = (n, a, b, c, l) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); put(mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u), c, l) } };
  const hull = x => .2 * Math.sqrt(Math.max(0, 1 - (x < -.12 ? ((x + .12) / .38) ** 2 : ((x + .12) / .6) ** 2 * .86))), n = phone ? 16 : 24;
  for (let i = 0; i < n; i++) { const x = mix(-.24, .44, i / (n - 1)); ring(Math.round(hull(x) * n * 6), x, hull(x), .45, .55) } ring(40, -.24, hull(-.24) + .012, .85, .9); ring(34, .1, hull(.1) + .008, .7, .7);
  for (let i = 1; i < 7; i++) { const x = -.24 - i * .04; ring(Math.round(hull(x) * 90), x, hull(x), .85, .5) }                                                   // the glass nose
  for (let i = 0; i < 5; i++) for (let j = 0; j < 22; j++) { const a = j / 22 * TAU; put(-.02 + Math.cos(a) * .1, .19 + i * .025, Math.sin(a) * .055, .6, .6) } bar(8, [.02, .3, 0], [.02, .44, 0], .7, .7);      // tower and mast
  for (const z of [-.13, .13]) { bar(26, [-.3, -.27, z], [.28, -.27, z], .7, .75); for (const x of [-.18, .16]) bar(6, [x, -.17, z * .8], [x, -.27, z], .6, .6) }                                               // skids
  for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = 0; q < 4; q++) bar(8, [.3 + q * .035, y * .08, z * .08], [.38 + q * .035, y * .2, z * .2], .6, .5);      // tail fins
  for (let b = 0; b < 3; b++) for (let i = 0; i < 8; i++) { const a = b / 3 * TAU, q = .02 + i * .017; put(.5, Math.cos(a) * q, Math.sin(a) * q, .8, .8, 1) }                    // propeller
  for (const z of [-.07, .07]) for (let i = 0; i < 16; i++) { const a = rnd() * TAU, q = .03 * Math.sqrt(rnd()); put(-.34, -.19 + Math.cos(a) * q, z + Math.sin(a) * q, 1, 1.3) } for (let i = 0; i < 6; i++) put(.02, .45, (rnd() - .5) * .02, 1, 1, -1);      // lamps, and a blinking light on the mast
  points(geo(P, [['position', 3], ['k', 3]]), LAMP + `uniform vec3 uHead; attribute vec3 k; void main(){ vec3 q=position; if(k.z>.5){ float a=uT*7., c=cos(a), s=sin(a); q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c); }
    vec3 sd=normalize(cross(uHead,vec3(0.,1.,0.))), up=cross(sd,uHead), p=uSub+(up*.19-uHead*.3+(-uHead*q.x+up*q.y+sd*q.z))*${phone ? '.42' : '.62'}; float blink=k.z<-.5?step(.8,fract(uT*.7)):1.;
    done(p,pal(k.x)*k.y*blink,k.x>.95?.022:${phone ? '.009' : '.0115'},${lo}); }`);
  // the beam itself: silt lit up inside the cone
  const B = []; for (let i = 0; i < (phone ? 900 : 2200); i++) B.push([rnd() ** .8, rnd() * TAU, Math.sqrt(rnd()), rnd()]);
  points(geo(B, [['position', 3], ['h', 1]]), LAMP + `attribute float h; void main(){ float u=fract(position.x+uT*.012*(h-.5)), d=.04+u*6.5; vec3 sd=normalize(cross(uBeam,vec3(.13,.2,1.))), up=cross(sd,uBeam); float a=position.y+uT*.05*(h-.5);
    vec3 p=uSub+uBeam*d+(sd*cos(a)+up*sin(a))*position.z*d*.33; done(p,pal(.7+.3*h)*(.95*pow(1.-u,1.7)+.05*(1.-u))*mix(1.,.45,position.z)*mix(.4,1.,h),.013+.008*h,1.1); }`);
}

// marine snow; more of it lower down
{ const P = []; for (let i = 0; i < (phone ? 220 : 420) + M.zone * 70; i++) P.push([(rnd() - .5) * 20, rnd() * 10, mix(4, -14, rnd()), rnd()]);
  points(geo(P, [['position', 3], ['h', 1]]), `${dark ? LAMP : ''} attribute float h; void main(){ vec3 p=position; p.y=mod(p.y-uT*(.05+.07*h),10.)-5.; p.x+=.2*sin(uT*.3+h*30.); done(p,pal(.6)*${dark ? '(.07+1.6*lamp(p))' : '.3'}*mix(.3,1.,h),mix(.02,.04,h),1.); }`) }
// the water: a glow from above that dims with depth. The sunlit zone still gets rays
sc.add(Object.assign(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uT: U.uT, a: { value: lin(M.bg) }, g: { value: lin(M.glow) }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
  fragmentShader: `varying vec2 v; uniform float uT,uAsp; uniform vec3 a,g; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 q=vec2((v.x-.62)*uAsp,v.y-1.12); float r=length(q), k=exp(-r*r*${[1.6, 1.9, 2.6, 3, 3.4][M.zone].toFixed(1)}), an=atan(q.x,-q.y); float ray=${M.zone < 2 ? `(.5+.5*sin(an*17.+uT*.12))*(.5+.5*sin(an*29.-uT*.17+1.))*smoothstep(1.5,.2,r)*${M.zone ? '.2' : '.9'}` : '0.'};
    gl_FragColor=vec4(a+g*(k*.9+ray*.55)+(h(gl_FragCoord.xy)-.5)/255.,1.); }` })), { frustumCulled: false, renderOrder: -1 }));
const water = sc.children.at(-1).material.uniforms;

let w = 0, h = 0, mx = 0, my = 0, px = 0, py = 0, S = 0, vx = 0, vy = 0, down = null, last = 0, raf = 0, frames = 0; const v = new T.Vector3(), half = [nx, ny, nz].map(n => (n - 1) / 2 * GAP), rad = Math.hypot(...half);
// dragging turns the block about the screen's own axes, so it always follows the pointer. Q = where it is, G = where the drag wants it
const Q = new T.Quaternion(), G = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m4 = new T.Matrix4(), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0);
const spin = (dx, dy) => { G.premultiply(q1.setFromAxisAngle(AY, dx * .008)).premultiply(q1.setFromAxisAngle(AX, dy * .008)).normalize() };
const hero = document.querySelector('.mhero'), zoneLine = hero.querySelector('.eyebrow'), grab = document.createElement('div'); grab.className = 'grab'; hero.prepend(grab);      // the part of the screen where a finger turns the block; elsewhere it scrolls
function size() { const W = canvas.clientWidth, Hh = canvas.clientHeight; if (!W || W === w && Math.abs(Hh - h) < (phone ? 90 : 1)) return; w = W; h = Hh; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h;
  const wide = w > 800, g = Math.max(70, rad * .9 * h / (2 * Math.tan(cam.fov * Math.PI / 360)) / far0()); grab.style.cssText = `width:${2 * g}px;height:${2 * g}px;left:${w * (wide ? .7 : .5) - g}px;top:${h * mid() - g}px` }
const mid = () => (w > 800 ? .5 : .3) + (M.zone === 3 ? w > 800 ? .09 : .02 : dark && w <= 800 ? .035 : 0);      // how far down the screen the block is. Abyssal and Hadal need the room above it; in Hadal the label hangs below
const low = M.zone > 3 ? -1 : 1; tag.classList.toggle('below', low < 0);
const far0 = () => (w > 800 ? 8.6 * Math.max(1, 1.7 / cam.aspect) : 10.4) * (M.zone === 1 ? .68 : M.zone === 3 && w <= 800 ? 1.18 : dark ? w > 800 ? 1.36 : 1.2 : 1);      // Twilight is seen from closer up, in front of its school
// how big the block looks right now, with room for a fish's lure and fins
const clear = (k, dist) => { let x = 0, y = 0; for (let i = 0; i < 8; i++) { v.set(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]).applyMatrix3(U.uRot.value).applyMatrix4(cam.matrixWorldInverse); x = Math.max(x, Math.abs(v.x / v.z) * dist); y = Math.max(y, Math.abs(v.y / v.z) * dist) }
  const c = U.uClear.value, m = phone ? .24 : .42; if (!c.z) k = 1; c.x += (x * 1.08 + m - c.x) * k * .5; c.y += (y * 1.08 + m - c.y) * k * .5; if (!c.z) c.set(x * 1.08 + m, y * 1.08 + m, dist); c.z = dist };
// the submarine circles the block (high behind it, low in front), never closer than its corners reach, while its lamp searches the trench
const at = (t, o) => { const a = 2.5 - t * .12, k = phone ? .6 : 1; o.set(Math.cos(a) * (phone ? 1.85 : 2.5) * k, phone ? 1.12 + .08 * Math.sin(t * .21) : -.05 - 1.6 * Math.sin(a) + .1 * Math.sin(t * .3), Math.sin(a) * 2.6 * k); const d = o.length(), q = d - rad * (phone ? 1.12 : 1.16); return o.multiplyScalar((d - q + .5 * (q + Math.sqrt(q * q + .05))) / d) };
const dive = t => { at(t, U.uSub.value); at(t + .3, U.uHead.value).sub(U.uSub.value); U.uHead.value.y *= .5; U.uHead.value.normalize(); U.uBeam.value.set((phone ? 2.4 : 4.6) * Math.sin(t * .27 + .9) + .3, -1.3 + 1.1 * Math.sin(t * .19), -4 + 2.6 * Math.cos(t * .16)).sub(U.uSub.value).normalize() };
function frame(now) {
  raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016), mo = still.matches ? 0 : 1; last = now; size(); if (!w) return;
  const k = still.matches ? 1 : 1 - Math.exp(-dt * 5), wide = w > 800; S += (clamp(scrollY / h) - S) * k; px += (mx - px) * k; py += (my - py) * k; if (!down && mo && (vx || vy)) { spin(vx * dt, vy * dt); const f = Math.exp(-dt * 2.6); vx *= f; vy *= f; if (Math.hypot(vx, vy) < 4) vx = vy = 0 } Q.slerp(G, still.matches ? 1 : 1 - Math.exp(-dt * 14)); if (mo) U.uT.value += dt;
  const t = U.uT.value, dist = far0(); U.uRot.value.setFromMatrix4(m4.makeRotationFromQuaternion(q2.copy(Q).multiply(q1.setFromAxisAngle(AY, .62 + t * .07 * mo + S * 1.2)))); U.uWide.value = +wide; U.uScroll.value = S; U.uProj.value = h * R.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)); water.uAsp.value = cam.aspect;
  const e = [-.05, .13, .1, .42, .16][M.zone] + py * -.06 + S * .12; cam.position.set(px * .7, Math.sin(e) * dist, Math.cos(e) * dist); cam.lookAt(0, 0, 0); cam.setViewOffset(w, h, wide ? -.2 * w : 0, (.5 - mid()) * h, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (dark) dive(t); if (M.zone === 0 || M.zone === 2) clear(k, dist); R.render(sc, cam); if (!frames++) canvas.classList.add('on');
  if (swarm) {      // how far the krill has formed, and how far it has cloned
    const ks = document.querySelectorAll('.kstep'), a = clamp((scrollY - ks[0].offsetTop + .8 * h) / (1.1 * h)), b = clamp((scrollY - ks[1].offsetTop + .3 * h) / (ks[1].offsetHeight - .2 * h));
    ks.forEach(el => { const r = el.getBoundingClientRect(), f = -r.top / (r.height - h), o = clamp((f + .25) / .25) * clamp((1.05 - f) / .25); el.firstElementChild.style.opacity = o; el.firstElementChild.style.transform = `translateY(${(1 - o) * (f < .5 ? 24 : -24)}px)` });      // the words stay put and fade, as on the home page
    U.uForm.value += (a - U.uForm.value) * k; U.uClone.value += (b - U.uClone.value) * k }
  const E = U.uRot.value.elements; v.set(0, low * (Math.min(...half.map((a, i) => a / Math.max(1e-4, Math.abs(E[i * 3 + 1])))) + .1), 0).project(cam);      // the label's line meets the block wherever its top is now
  const X = (v.x + 1) / 2 * w; let Y = Math.max(132, (1 - v.y) / 2 * h);
  if (low < 0) { Y = 0; for (let i = 0; i < 8; i++) { v.set(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]).applyMatrix3(U.uRot.value).project(cam); Y = Math.max(Y, (1 - v.y) / 2 * h + 8) } Y = Math.min(Y, wide ? h - 70 : zoneLine.offsetTop - 52) }      // and never over the words      // under the lowest corner
  const o = tag.firstElementChild.offsetWidth; tag.style.opacity = 1 - clamp(S * 3); tag.style.transform = `translate(${clamp(X, o / 2 + 8, w - o / 2 - 8)}px,${Y}px)`;
}
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2 } });
hero.addEventListener('pointerdown', e => { if (down || e.button || e.target !== hero && e.target !== grab) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; vx = vy = 0; document.body.classList.add('turning') });
addEventListener('pointermove', e => { if (!down || e.pointerId !== down.id) return; const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = Math.max(.004, (e.timeStamp - down.t) / 1000); spin(dx, dy); vx = mix(vx, dx / dt, .4); vy = mix(vy, dy / dt, .4); down.x = e.clientX; down.y = e.clientY; down.t = e.timeStamp });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (!down || e.pointerId !== down.id) return; if (n === 'pointercancel' || e.timeStamp - down.t > 80) vx = vy = 0; const f = Math.min(1, 1600 / (Math.hypot(vx, vy) || 1)); vx *= f; vy *= f; down = null; document.body.classList.remove('turning') });
const run = () => { if (!document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0 } }; document.addEventListener('visibilitychange', run); run();
window.__m = () => ({ frames, dots: nx * ny * nz, w, h, rot: [...U.uRot.value.elements], q: Q.toArray() });
