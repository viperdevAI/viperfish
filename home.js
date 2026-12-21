// Home page 3D story. One point cloud is the "model": 28 stacked layers of weights that ripple like
// sheets of water. Scroll position P (chapter index + fraction) drives every value through the C table.
// If WebGL is missing, nothing here runs past the try and the page stays plain text.
import * as T from 'three';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = x => (x = clamp(x), x * x * x * (x * (6 * x - 15) + 10)), outE = x => 1 - (1 - clamp(x)) ** 4, rad = d => d * Math.PI / 180;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

let R;
try { R = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { console.info('No WebGL, plain page'); throw e; }
R.setClearColor(0x02060c, 1);
const S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200);

// ---------- the model: L layers of G x G weights
const L = 28, phone = matchMedia('(max-width: 800px)').matches, G = phone ? 24 : 32, N = L * G * G, W = 1.25;
const ADAPT0 = L - 16;                      // LoRA on the last 16 layers, rank 8
const FAM = [1.5, 4, 7, 14], FAMC = ['#ffe08a', '#8fd0ff', '#9aa7ff', '#46ffd6'], FAMN = ['Sunlight', 'Twilight', 'Midnight', 'Hadal'];
const side = FAM.map(p => .8 * Math.cbrt(p / 1.5));
const famPos = (() => { const out = [], gap = .55, tot = side.reduce((a, b) => a + b) + gap * 3; let x = -tot / 2;
  side.forEach((s, i) => { out.push(new T.Vector3(x + s / 2 - .5, 1.3 - i * 1.05 - s / 2, -i * .35)); x += s + gap }); return out })();
const TILES = 60, perm = [...Array(TILES).keys()]; for (let i = TILES - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]] }
const rank = []; perm.forEach((t, r) => rank[t] = r);
const wsum = FAM.reduce((a, b) => a + b);

const aA = new Float32Array(N * 4), aB = new Float32Array(N * 4);
for (let l = 0, k = 0; l < L; l++) for (let i = 0; i < G; i++) for (let j = 0; j < G; j++, k++) {
  const h = rnd();
  aA.set([i / (G - 1) * 2 - 1, j / (G - 1) * 2 - 1, l, h], k * 4);
  let u = rnd() * wsum, m = 0; while (m < 3 && u > FAM[m]) u -= FAM[m++];
  const t = Math.floor(rnd() * TILES);
  aB.set([rank[t] + 1000 * t, m, rnd(), rnd()], k * 4);   // tile and its rank packed: tile = floor(x / 1000)
}
const geo = new T.BufferGeometry();
geo.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
geo.setAttribute('a', new T.BufferAttribute(aA, 4)); geo.setAttribute('b', new T.BufferAttribute(aB, 4));
geo.boundingSphere = new T.Sphere(new T.Vector3(), 50);

const U = {
  uT: { value: 0 }, uEx: { value: 0 }, uLora: { value: 0 }, uTrain: { value: 0 }, uCalm: { value: 0 }, uGrid: { value: 0 }, uPass: { value: 16 },
  uQ: { value: 0 }, uS: { value: 1 }, uFam: { value: 0 }, uProj: { value: 500 }, uI: { value: 1 }, uCamD: { value: 7 },
  uFC: { value: famPos }, uFS: { value: side }, uCol: { value: FAMC.map(c => new T.Color(c)) },
};
const common = /* glsl */`
  uniform float uT,uEx,uLora,uTrain,uCalm,uGrid,uPass,uQ,uS,uFam,uProj,uI,uCamD;
  const float L=${L}.,W=${W};
  float layerY(float l){ return (l-(L-1.)*.5)*mix(.046,.1,uEx); }
  float ripple(vec2 g,float l){ return (1.-.8*uCalm)*(1.-uQ)*.055*sin(g.x*3.1+uT*.9+l*.35)*cos(g.y*2.7-uT*.7+l*.2); }
  vec3 quant(vec3 p){ float s=2.*W/15.; return mix(p,floor(p/s+.5)*s,uQ); }
  float ease(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(6.*x-15.)+10.); }
`;
const mat = new T.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`
    uniform vec3 uFC[4]; uniform float uFS[4]; uniform vec3 uCol[4];
    attribute vec4 a,b; varying vec3 vC; varying float vA; varying float vS;
    vec3 depthCol(float z){ z=clamp(z,0.,1.)*3.; return z<1.?mix(uCol[3],uCol[2],z):z<2.?mix(uCol[2],uCol[1],z-1.):mix(uCol[1],uCol[0],z-2.); }
    void main(){
      float ln=a.z/(L-1.), adapted=step(${ADAPT0}.,a.z);
      vec3 p=vec3(a.x*W+(b.z-.5)*.03, layerY(a.z)+ripple(a.xy,a.z), a.y*W+(b.w-.5)*.03);
      p=quant(p)*uS;
      vec3 c=depthCol(ln); float al=.42;
      // LoRA: frozen layers dim, adapted ones keep their light
      al*=mix(1.,mix(.35,1.,adapted),uLora);
      // training: a bright band sweeps down through the stack
      float band=fract(uT*.32), tb=uTrain*exp(-pow((1.-ln-band)*7.,2.))*(.4+.6*adapted);
      c=mix(c,vec3(1.,.97,.9),tb*.7); al*=1.+tb*.9;
      al*=mix(1.,.3,uQ);
      // compile grid: 10 x 6 tiles facing the camera, lit in rank order
      float tile=floor(b.x/1000.), rk=b.x-tile*1000., col=mod(tile,10.), row=floor(tile/10.);
      vec3 gp=vec3((col-4.5)*.34+(b.z-.5)*.27, (2.5-row)*.34+(b.w-.5)*.27, (a.w-.5)*.06);
      float g=ease(uGrid*1.35-a.w*.35);
      float lit=step(rk+.5,uPass), base=step(rk+.5,16.);
      vec3 gc=lit>.5?(base>.5?vec3(.75,.82,.9):uCol[0]):vec3(.16,.24,.38);
      p=mix(p,gp,g); c=mix(c,gc,g); al=mix(al,lit>.5?(base>.5?.22:.4):.09,g);
      // family: four blocks sized by parameter count
      int m=int(b.y+.5); float f=ease(uFam*1.3-b.z*.3);
      vec3 fp=uFC[m]+vec3(a.x*.5,ln-.5,a.y*.5)*uFS[m];
      p=mix(p,fp,f); c=mix(c,uCol[m],f); al=mix(al,.75+.35*float(m==0),f);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=max(1.5,.017*uProj/-mv.z*(1.+tb*.4)); vS=gl_PointSize;
      vC=c; vA=al*uI;
      vA*=mix(1.,.22*(1.-uFam)+uFam,smoothstep(-1.,1.6,-mv.z-uCamD));   // back of the block fades, front stays crisp
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vC; varying float vA; varying float vS;
    // crisp dot: solid disc with a one-pixel anti-aliased rim
    void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k*vA,1.); }`,
});
const cloud = new T.Points(geo, mat); cloud.frustumCulled = false;
const model = new T.Group(); model.add(cloud); S.add(model);

// rank-8 adapters beside the last 16 layers
const AN = 16 * 8 * G, ad = new Float32Array(AN * 3);
for (let l = 0, k = 0; l < 16; l++) for (let r = 0; r < 8; r++) for (let j = 0; j < G; j++, k++) ad.set([r, j / (G - 1) * 2 - 1, ADAPT0 + l], k * 3);
const ageo = new T.BufferGeometry(); ageo.setAttribute('position', new T.BufferAttribute(new Float32Array(AN * 3), 3)); ageo.setAttribute('ad', new T.BufferAttribute(ad, 3));
const amat = new T.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`
    attribute vec3 ad; varying float vA; varying float vS;
    void main(){
      float out_=.16+ad.x*.045+(1.-uLora)*-.5;
      vec3 p=vec3(W+out_, layerY(ad.z), ad.y*W);
      p=quant(p)*uS;
      float band=fract(uT*.32), ln=ad.z/(L-1.), tb=uTrain*exp(-pow((1.-ln-band)*7.,2.));
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      gl_PointSize=max(1.5,.03*uProj/-mv.z); vS=gl_PointSize; vA=.4*uLora*(1.-uGrid)*(1.-uFam)*(.7+tb*1.5)*uI;
    }`,
  fragmentShader: /* glsl */`varying float vA; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vec3(1.,.72,.38)*k*vA,1.); }`,
});
const adapters = new T.Points(ageo, amat); adapters.frustumCulled = false; model.add(adapters);

// marine snow
const SN = phone ? 500 : 1100, sn = new Float32Array(SN * 4);
for (let i = 0; i < SN; i++) sn.set([(rnd() - .5) * 22, (rnd() - .5) * 14, (rnd() - .5) * 22 - 3, rnd()], i * 4);
const sgeo = new T.BufferGeometry(); sgeo.setAttribute('position', new T.BufferAttribute(new Float32Array(SN * 3), 3)); sgeo.setAttribute('s', new T.BufferAttribute(sn, 4));
const snow = new T.Points(sgeo, new T.ShaderMaterial({
  uniforms: { uT: U.uT, uProj: U.uProj, uDeep: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: `uniform float uT,uProj,uDeep; attribute vec4 s; varying float vA;
    void main(){ vec3 p=s.xyz; p.y=mod(p.y-uT*(.04+.06*s.w)+uDeep*9.+7.,14.)-7.; p.x+=sin(uT*.3+s.w*30.)*.2;
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(5.,max(1.,(.025+.03*s.w)*uProj/-mv.z)); vA=.25*smoothstep(28.,6.,-mv.z); }`,
  fragmentShader: `varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d)*4.; if(r>1.)discard; gl_FragColor=vec4(vec3(.7,.85,1.)*exp(-r*2.5)*vA,1.); }`,
}));
snow.frustumCulled = false; S.add(snow);

// background: water with light shafts that fade as we go deeper
const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
  depthWrite: false, depthTest: false,
  uniforms: { uT: U.uT, deep: { value: 0 }, asp: { value: 1 }, at: { value: new T.Vector2(.5, .5) }, glow: { value: new T.Color('#2a86c4') } },
  vertexShader: `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }`,
  fragmentShader: `uniform float uT,deep,asp; uniform vec2 at; uniform vec3 glow; varying vec2 vU;
    void main(){
      vec3 top=mix(vec3(.035,.13,.23),vec3(.006,.02,.04),deep), bot=vec3(.004,.012,.024);
      vec3 c=mix(bot,top,pow(vU.y,1.6));
      vec2 o=vec2(.35,1.25), d=vU-o; d.x*=asp; float a=atan(d.x,-d.y);
      float rays=pow(.5+.5*sin(a*23.+uT*.11)*sin(a*9.-uT*.07+1.3),3.)*smoothstep(-.1,1.,vU.y)*(1.-deep);
      c+=vec3(.25,.55,.8)*rays*.11;
      vec2 q=vU-at; q.x*=asp; c+=glow*.16*exp(-dot(q,q)*5.);
      c+=(fract(sin(dot(vU,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
      gl_FragColor=vec4(c,1.);
    }`,
}));
back.frustumCulled = false; back.renderOrder = -1; S.add(back);

// ---------- story: each value is a number or [start, end] across the chapter's pinned half
const D = o => ({ th: 0, e: 18, r: 7, ty: 0, ex: 0, lora: 0, train: 0, calm: 0, grid: 0, pass: 16, q: 0, s: 1, fam: 0, deep: 0, spin: 1, ...o });
const C = [
  D({ th: [-32, -14], e: [22, 16], r: [7.6, 6.8] }),                                                  // hero
  D({ th: [28, 52], e: [12, 8], r: [10.5, 9.8], ex: 1, lora: [.2, 1], spin: 0 }),                          // LoRA
  D({ th: [64, 84], e: [28, 32], r: [7.8, 7.4], ex: .45, lora: .7, train: 1, calm: [0, 1], spin: 0 }),   // training
  D({ th: [360, 360], e: [4, 0], r: [7.2, 6.6], grid: 1, pass: [16, 31], calm: 1, spin: 0 }),             // compile
  D({ th: [338, 366], e: [24, 30], r: [6.8, 5.6], q: [0, 1], s: [1, .62], calm: 1 }),                    // 844 MB
  D({ th: [370, 384], e: [16, 20], r: [16, 15], ty: [-.2, -.6], fam: 1, calm: .5, deep: [0, .8] }),          // family
  D({ th: [392, 420], e: [18, 14], r: [7.4, 7], deep: .25 }),                                            // end
];
const KEYS = Object.keys(C[0]), at = (c, k, q) => Array.isArray(c[k]) ? mix(c[k][0], c[k][1], q) : c[k];
function state(P) {
  const k = clamp(Math.floor(P), 0, C.length - 1), f = P - k, o = {};
  if (f < .5 || k === C.length - 1) { const q = clamp(f * 2); for (const x of KEYS) o[x] = at(C[k], x, q) }
  else { const t = ease((f - .5) * 2); for (const x of KEYS) o[x] = mix(at(C[k], x, 1), at(C[k + 1], x, 0), t) }
  return o;
}
const [HERO, LORA, TRAIN, COMPILE, SMALL, FAMILY] = C.keys();

// ---------- tags that point at parts of the 3D scene: chapter, position function, html
const tag = (ch, pos, html, c = '#fff') => { const el = document.createElement('span'); el.innerHTML = '<i></i><em></em>'; el.lastChild.innerHTML = html; el.style.setProperty('--c', c); $('#tags').append(el); return { ch, pos, el, line: el.firstChild, em: el.lastChild } };
const layerY = (l, ex) => (l - (L - 1) / 2) * mix(.046, .1, ex);
const TG = [
  tag(LORA, s => [-W, layerY(4, s.ex), W], 'Frozen base'),
  tag(LORA, s => [W + .3, layerY(L - 1, s.ex), -W * .6], 'Rank-8 adapters', '#ffb860'),
  ...FAMN.map((n, i) => tag(FAMILY, () => [famPos[i].x, famPos[i].y + side[i] / 2, famPos[i].z], `${n}<b>${['1.5B', '4B', '7B', '14B'][i]}</b>`, FAMC[i])),
];

// ---------- scroll and panels
const secs = $$('.ch'), panels = secs.map(s => { const el = s.firstElementChild; el.querySelectorAll('h1,h2').forEach(words); return { el } });
function words(el) { el.innerHTML = el.textContent.split(' ').map(x => `<span class="w"><span>${x}</span></span>`).join(' ') }
document.documentElement.classList.add('live');
let tops = [], vh = 1, vw = 1, P = 0, last = 0, mx = 0, my = 0, px = 0, py = 0, spin = 0;
function size() {
  vw = document.documentElement.clientWidth; vh = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(vw, vh, false); cam.aspect = vw / vh;
  back.material.uniforms.asp.value = vw / vh; tops = secs.map(s => [s.offsetTop, s.offsetHeight]);
}
addEventListener('resize', size); new ResizeObserver(size).observe($('#story'));
function where() {
  const y = scrollY; let k = 0; while (k < tops.length - 1 && y >= tops[k + 1][0]) k++;
  const [t, h] = tops[k], pin = h - vh, d = Math.max(0, y - t);
  return k + (d < pin ? d / pin * .5 : .5 + (k < tops.length - 1 ? (d - pin) / vh * .5 : 0));
}
panels.forEach((p, i) => p.el.addEventListener('focusin', () => { if (!p.el.classList.contains('on')) scrollTo(0, tops[i][0] + (tops[i][1] - vh) / 2) }));
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5 } });
function copy() {
  panels.forEach((p, i) => {
    const a = i ? clamp((P - i + .2) / .2) : 1, o = i === panels.length - 1 ? 0 : clamp((P - i - .5) / .2), vis = a > 0 && o < 1;
    p.el.classList.toggle('on', a > .6 && o < .4); p.el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return; const mv = !still.matches;
    p.el.querySelectorAll('.w>span').forEach((w, j) => { const x = outE(a * 1.7 - j * .08), y = ease(o * 1.5 - j * .05); w.style.transform = mv ? `translateY(${((1 - x) - y) * 125}%)` : ''; w.style.opacity = mv ? 1 : a * (1 - o) });
    p.el.querySelectorAll('.eyebrow,.tabs,p:not(.eyebrow),.big,.cmd').forEach((w, j) => { const x = outE(a * 1.5 - .3 - j * .07); w.style.opacity = x * (1 - clamp(o * 1.6)); w.style.transform = mv ? `translateY(${(1 - x) * 36 - clamp(o * 1.6) * 28}px)` : '' });
  });
}

// ---------- frame
const v = new T.Vector3(), glowA = new T.Color(), glowB = new T.Color(), passEl = $('#pass'), lossEl = $('#loss');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  if (scrollY > tops.at(-1)[0] + tops.at(-1)[1] + 40) return;
  const kf = r => still.matches ? 1 : 1 - Math.exp(-dt * r), mo = still.matches ? 0 : 1;
  P += (where() - P) * kf(7); const s = state(P), narrow = vw <= 800, t = now / 1000;
  px += (mx - px) * kf(4); py += (my - py) * kf(4);
  U.uT.value = mo ? t : 0;
  for (const [u, k] of [['uEx', 'ex'], ['uLora', 'lora'], ['uTrain', 'train'], ['uCalm', 'calm'], ['uGrid', 'grid'], ['uPass', 'pass'], ['uQ', 'q'], ['uS', 's'], ['uFam', 'fam']]) U[u].value = s[k];
  U.uProj.value = vh * R.getPixelRatio() / (2 * Math.tan(rad(cam.fov) / 2));
  snow.material.uniforms.uDeep.value = s.deep; back.material.uniforms.deep.value = s.deep;
  // camera orbit, model a little right of centre on desktop and up on phones
  spin += dt * .08 * s.spin * mo;
  const th = rad(s.th + px * 8 * mo) + spin, e = rad(clamp(s.e - py * 5 * mo, -10, 80)), asp = vw / vh;
  const r = s.r * (narrow ? clamp(1.05 / asp, 1, 2.3) : clamp(1.5 / asp, 1, 1.6));
  cam.position.set(Math.sin(th) * Math.cos(e) * r, s.ty + Math.sin(e) * r, Math.cos(th) * Math.cos(e) * r); cam.lookAt(0, s.ty, 0); U.uCamD.value = r;
  const sx = narrow ? 0 : .2, sy = narrow ? .16 : 0;
  cam.setViewOffset(vw, vh, -sx * vw, sy * vh, vw, vh);
  back.material.uniforms.at.value.set(.5 + sx, .5 + sy);
  // glow colour follows the chapter: sunlight for training and compiling, the family's deeper blue later
  glowA.set(s.fam > .5 ? '#3a5fd0' : '#2a86c4'); glowB.set('#ffb860');
  back.material.uniforms.glow.value.copy(glowA).lerp(glowB, Math.max(s.train * .5, s.lora * .25));
  U.uI.value = 1;
  // counters
  passEl.textContent = Math.round(s.pass);
  lossEl.textContent = (1.044 - .194 * s.calm).toFixed(3);
  // tags
  cam.updateMatrixWorld();
  for (const g of TG) {
    const q = clamp(clamp(1 - Math.abs(P - g.ch - .27) / .36) * 3.4 - .25); g.el.style.opacity = q; if (q <= 0) continue;
    v.set(...g.pos(s)).project(cam); const X = (v.x + 1) / 2 * vw, Y = (1 - v.y) / 2 * vh, Lh = (narrow ? 34 : 60) * outE(q);
    g.el.style.transform = `translate(${X}px,${Y}px)`; const w = g.em.offsetWidth, h = g.em.offsetHeight;
    g.line.style.cssText = `height:${Lh}px;top:${-Lh}px`; g.em.style.transform = `translate(${clamp(-w / 2, 8 - X, vw - 8 - w - X)}px,${-Lh - h}px)`;
  }
  copy(); R.render(S, cam);
}
await document.fonts.load('500 20px Geist').catch(() => {});
size(); P = where();
window.site = { get P() { return P }, get calm() { return Math.abs(where() - P) < .001 }, get tops() { return tops }, n: C.length, info: R.info };
requestAnimationFrame(frame);
