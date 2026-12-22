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
// If the browser takes the graphics away (low memory, GPU reset) and doesn't give them back, reload once at the same place instead of staying black.
const memo = { get: k => { try { return +sessionStorage.getItem(k) || 0 } catch { return 0 } }, set: (k, v) => { try { sessionStorage.setItem(k, v); return true } catch { return false } } };
function revive() {
  if (!R.getContext().isContextLost()) return;
  if (document.hidden) return document.addEventListener('visibilitychange', () => setTimeout(revive, 1500), { once: true });
  if (Date.now() - memo.get('vf-revived') > 60000 && memo.set('vf-revived', Date.now()) && memo.set('vf-y', scrollY)) location.reload();
}
$('#gl').addEventListener('webglcontextlost', () => setTimeout(revive, 2500));
const S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200);

// ---------- the model: L layers of G x G weights
const L = 28, phone = matchMedia('(max-width: 800px)').matches, G = phone ? 24 : 32, N = L * G * G, W = 1.25;
const ADAPT0 = L - 16;                      // LoRA on the last 16 layers, rank 8
const FAM = [1.5, 4, 8, 14], FAMC = ['#ffe08a', '#8fd0ff', '#9aa7ff', '#46ffd6'], FAMN = ['Sunlight', 'Twilight', 'Midnight', 'Hadal'];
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

// ---------- a MacBook made of the same points, for "Trained on one small Mac"
// m = x, y, z, height on the screen (0 to 1, or -1 for the body)   mc = colour, brightness
(() => {
  const pts = [], col = h => { const c = new T.Color().setStyle(h, T.LinearSRGBColorSpace); return [c.r, c.g, c.b] }, dens = N / 28672;
  const SILVER = col('#a9c4e6'), KEY = col('#5f86c8'), INK = ['#ffe08a', '#8fd0ff', '#46ffd6', '#9aa7ff', '#eef7ff'].map(col);
  const BW = 1.5, BD = 1.02, Y0 = -.78, LIDH = 1.92, tilt = rad(14);
  const body = (x, y, z, c, al) => pts.push([x, y, z, -1, ...c, al]);
  const lid = (u, v, off, c, al, lit) => pts.push([u * BW, Y0 + .04 + v * LIDH * Math.cos(tilt) + off * Math.sin(tilt), -BD - v * LIDH * Math.sin(tilt) + off * Math.cos(tilt), lit ? v : -1, ...c, al]);
  const many = (n, f) => { for (let i = 0; i < n * dens; i++) f() }, r2 = () => rnd() * 2 - 1;
  // outline of a rounded rectangle: returns a point on the edge in -1..1
  const edge = (w, h, r) => { const p = 2 * (w + h), t = rnd() * p; let x, y; if (t < w) [x, y] = [t - w / 2, h / 2]; else if (t < w + h) [x, y] = [w / 2, h / 2 - (t - w)]; else if (t < 2 * w + h) [x, y] = [w / 2 - (t - w - h), -h / 2]; else [x, y] = [-w / 2, -h / 2 + (t - 2 * w - h)];
    const cx = clamp(x, -w / 2 + r, w / 2 - r), cy = clamp(y, -h / 2 + r, h / 2 - r), d = Math.hypot(x - cx, y - cy); return d > r ? [cx + (x - cx) / d * r, cy + (y - cy) / d * r] : [x, y] };
  many(2600, () => { const [x, z] = edge(BW * 2, BD * 2, .14); body(x, Y0 + (rnd() < .6 ? .035 : -.035), z, SILVER, .55) });
  many(2600, () => { const [x, y] = edge(BW * 2, LIDH, .12); lid(x / BW, y / LIDH + .5, 0, SILVER, .6) });
  many(2600, () => body(r2() * BW * .97, Y0 + .035, r2() * BD * .96, KEY, .16));                               // deck
  for (let row = 0; row < 6; row++) { const n = row === 5 ? 8 : 13; for (let k = 0; k < n; k++) { const wide = row === 5 && k === 3, kw = 2.5 / 13; let x0 = -1.25 + k * kw, w = kw * .8;
    if (row === 5) { x0 = k < 3 ? -1.25 + k * kw : k === 3 ? -1.25 + 3 * kw : -1.25 + (k + 5) * kw; if (wide) w = kw * 5.8 }
    many(wide ? 190 : 62, () => body(x0 + rnd() * w, Y0 + .055, -.86 + row * .165 + rnd() * .125, KEY, .5)) } }
  many(1000, () => { const [x, z] = edge(1.05, .68, .06); body(x, Y0 + .04, .58 + z, SILVER, .4) });              // trackpad
  // screen: lines of code
  const lines = []; for (let i = 0, ind = 0; i < 19; i++) { ind = clamp(ind + [1, 1, 0, 0, -1, 1, 0, -1][Math.floor(rnd() * 8)], 0, 4); let x = -.86 + ind * .1; const n = 1 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const w = .08 + rnd() * .3; if (x + w > .86) break; lines.push([x, w, .91 - i * .044, INK[Math.floor(rnd() * 5)]]); x += w + .045 } }
  const tot = lines.reduce((a, l) => a + l[1], 0);
  while (pts.length < N) { let t = rnd() * tot, i = 0; while (i < lines.length - 1 && t > lines[i][1]) t -= lines[i++][1]; const l = lines[i];
    if (rnd() < .14) lid(r2() * .95, .04 + rnd() * .92, .01, KEY, .16, true); else lid(l[0] + t, l[2] + (rnd() - .5) * .02, .01, l[3], .2, true) }
  pts.length = N; pts.sort((a, b) => a[1] - b[1]);                                                          // bottom layers build the base, top layers the screen
  const m = new Float32Array(N * 4), c = new Float32Array(N * 4); pts.forEach((q, i) => { m.set(q.slice(0, 4), i * 4); c.set(q.slice(4), i * 4) });
  geo.setAttribute('m', new T.BufferAttribute(m, 4)); geo.setAttribute('mc', new T.BufferAttribute(c, 4));
})();

// ---------- the viperfish the same points turn into at the end of the story. Fish space: +z is forward, the jaw hinge is near the origin.
// f = x, y, z, jaw (+1 turns with the skull, -1 with the lower jaw)   n = normal, kind (0 skin, 1 light, 2 mouth and throat, 3 tooth, 4 eye)   c = colour, brightness
(() => {
  const pts = [], dens = N / 28672, TAU = Math.PI * 2, MY = -.05, col = h => { const c = new T.Color().setStyle(h, T.LinearSRGBColorSpace); return [c.r, c.g, c.b] };
  const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], clamp(t)));
  const DEEP = col('#3f6fd8'), BLUE = col('#8fd0ff'), TEAL = col('#46ffd6'), SUN = col('#ffe08a'), ICE = col('#eef7ff'), VIO = col('#7d86ff');
  const put = (x, y, z, jaw, nx, ny, nz, kind, c, al) => pts.push([x, y, z, jaw, nx, ny, nz, kind, ...c, al]);
  const many = (n, f) => { n = Math.max(1, Math.round(n * dens)); for (let i = 0; i < n; i++) f(i / n, i) };
  const LEN = 4.3, tip = t => Math.sqrt(Math.max(0, 1 - t ** 5));
  const bodyH = s => mix(.42, .06, (s / LEN) ** 1.25) * (1 + .1 * Math.sin(Math.min(1, s / 1.6) * Math.PI)), bodyW = s => bodyH(s) * mix(1.02, .5, Math.sqrt(s / LEN));
  const upH = t => mix(.47, .14, t ** 1.2) * tip(t), upW = t => mix(.43, .27, t) * tip(t), loH = t => mix(.37, .1, t) * tip(t), loW = t => mix(.43, .3, t) * tip(t), UP = 1, LO = 1.14;
  // skull and lower jaw: half shells that meet at the mouth line, and the mouth lining just inside them
  many(3600, () => { const t = rnd(), a = rnd() * Math.PI, w = upW(t), h = upH(t); put(Math.cos(a) * w, MY + Math.sin(a) * h, t * UP, clamp(t * 5), Math.cos(a) / w, Math.sin(a) / h, 1.2 * t ** 3 / h, 0, blend(BLUE, TEAL, t * .5), .5) });
  many(2600, () => { const t = rnd(), a = -rnd() * Math.PI, w = loW(t), h = loH(t); put(Math.cos(a) * w, MY + Math.sin(a) * h, t * LO, -clamp(t * 5), Math.cos(a) / w, Math.sin(a) / h, 1.2 * t ** 3 / h, 0, blend(BLUE, TEAL, t * .5), .5) });
  many(1700, i => { const t = rnd(), up = i < .45, x = rnd() * 2 - 1, w = (up ? upW : loW)(t), h = (up ? upH : loH)(t) * .5 * Math.sqrt(1 - x * x); put(x * w * .92, MY + (up ? h : -h), t * (up ? UP : LO), (up ? 1 : -1) * clamp(t * 5), 0, 0, 1, 2, blend(VIO, DEEP, t), .22) });
  // lips: a bright edge so the gape reads clearly
  many(900, i => { const t = rnd() ** .8, up = i < .45, s = rnd() < .5 ? 1 : -1; put(s * (up ? upW : loW)(t), MY, t * (up ? UP : LO), (up ? 1 : -1) * clamp(t * 5), s, 0, .3, 3, TEAL, .4) });
  // needle teeth: [along the jaw, length, forward lean]; the front pair of the lower jaw is enormous
  const tooth = (up, side, t, len, lean) => many(40 + len * 190, () => {
    const u = rnd() ** .8, r = .02 * (1 - u) ** .8 * (.7 + len), a = rnd() * TAU, w = (up ? upW : loW)(t), d = up ? -1 : 1;
    put(side * (w * .97 + (up ? .015 : .035) - .42 * u * len * (1 - t * .75)) + Math.cos(a) * r, MY + d * u * len, t * (up ? UP : LO) + lean * Math.sin(u * 2.2) * len + Math.sin(a) * r, up ? 1 : -1, side, 0, .3, 3, blend(ICE, BLUE, 1 - u * 1.6), .5) });
  for (const side of [-1, 1]) {
    [[.955, .78, .1], [.82, .42, .06], [.62, .33, .05], [.45, .26, .04], [.3, .18, .02]].forEach(q => tooth(false, side, ...q));
    [[.985, .3, .04], [.9, .5, .06], [.74, .56, .05], [.56, .3, .04], [.4, .24, .03], [.27, .15, .02]].forEach(q => tooth(true, side, ...q));
    // eye
    many(420, i => { const a = rnd() * TAU, q = i < .45 ? .135 + rnd() * .012 : i < .62 ? rnd() * .05 : .055 + rnd() * .075, c = Math.cos(a) * q, y = .2 + Math.sin(a) * q, o = .05 * Math.sqrt(Math.max(0, 1 - (q / .15) ** 2)); put(side * (.34 - c * .6 + o * .8), y, .47 + c * .8 + o * .6, 1, side * .8, .1, .6, 4, i < .45 ? TEAL : i < .62 ? ICE : SUN, i < .45 ? .8 : i < .62 ? .9 : .35) });
    // two rows of light organs along the belly
    for (let row = 0; row < 2; row++) for (let i = 0; i < 38; i++) { const s = .1 + i * .105, a = -(row ? .62 : 1.12), x = side * Math.cos(a) * bodyW(s) * 1.02, y = Math.sin(a) * bodyH(s) * 1.02; many(5, () => put(x + (rnd() - .5) * .012, y + (rnd() - .5) * .022, -s + (rnd() - .5) * .022, 0, side * .6, -.5, 0, 4, row ? TEAL : SUN, .55)) }
  }
  // fins: rays from a base line to a tip line   base [y, z] to [y, z], tips the same, sideways spread
  const fin = (n, b0, b1, t0, t1, spread, rays, x0 = 0) => many(n, () => { const r = Math.floor(rnd() * rays) / (rays - 1), u = Math.sqrt(rnd()), v = rnd() < .75 ? r : rnd(); const y = mix(mix(b0[0], b1[0], v), mix(t0[0], t1[0], v), u), z = mix(mix(b0[1], b1[1], v), mix(t0[1], t1[1], v), u);
    put(x0 + spread * u, y, z, 0, 0, 0, 1, 1, blend(DEEP, TEAL, u * .8), .2) });
  fin(420, [.44, -.75], [.42, -1.25], [.95, -1.25], [.62, -1.75], 0, 7);            // dorsal
  fin(200, [.14, -3.35], [.11, -3.6], [.36, -3.75], [.26, -3.9], 0, 5);             // adipose
  fin(360, [-.17, -3.1], [-.09, -3.75], [-.52, -3.6], [-.26, -4.05], 0, 8);         // anal
  fin(460, [.05, -LEN + .05], [0, -LEN], [.66, -5.15], [.08, -4.75], 0, 8); fin(460, [-.05, -LEN + .05], [0, -LEN], [-.66, -5.15], [-.08, -4.75], 0, 8);
  for (const side of [-1, 1]) { fin(230, [-.16, -.2], [-.24, -.3], [-.3, -.95], [-.62, -.75], side * .4, 6, side * .26); fin(230, [-.36, -1.7], [-.36, -1.85], [-.7, -2.35], [-.85, -2.1], side * .22, 6, side * .1) }
  // the long first dorsal ray with a light on the end
  const ray = u => [.42 + 1.05 * Math.sin(u * 2.1), -.55 - .35 * Math.sin(u * Math.PI) + 1.75 * u * u];
  many(240, () => { const [y, z] = ray(rnd()); put(0, y, z, 0, 0, 0, 1, 1, TEAL, .35) });
  many(170, () => { const [y, z] = ray(1), a = rnd() * TAU, c = rnd() * 2 - 1, q = .065 * Math.cbrt(rnd()), w = Math.sqrt(1 - c * c); put(Math.cos(a) * w * q, y + c * q, z + Math.sin(a) * w * q, 0, 0, 0, 1, 1, SUN, .6) });
  // throat: ribbed rings, only seen from inside
  many(3600, () => { const ring = Math.floor(rnd() * 34), z = -.02 - ring * .115 + (rnd() - .5) * .02, a = rnd() * TAU, r = mix(.29, .075, ring / 34) * (1 + .1 * Math.sin(a * 5 + ring * .5)); put(Math.cos(a) * r, Math.sin(a) * r * 1.1, z, 0, 0, 0, 1, 2, blend(TEAL, VIO, ring / 16), .5) });
  // whatever is left becomes scales, laid out in staggered rows
  const left = N - pts.length, rows = Math.round(Math.sqrt(left * 2.6)), per = Math.floor(left / rows);
  for (let i = 0; i < left; i++) { const r = Math.min(rows - 1, Math.floor(i / per)), extra = i >= rows * per, s = extra ? rnd() * LEN : (r + .5) / rows * LEN, a = extra ? rnd() * TAU : (i % per + (r % 2) * .5) / per * TAU, w = bodyW(s), h = bodyH(s), back = Math.sin(a);
    const loose = clamp(1 - s / .7) * .05; put(Math.cos(a) * w, Math.sin(a) * h, -s + (rnd() - .5) * loose, 0, Math.cos(a) / w, Math.sin(a) / h, 0, 0, blend(blend(BLUE, DEEP, .3 + back * .6), VIO, s / LEN - .2), .62) }
  // tail to nose in the same order as the layers, so the block stretches into the fish instead of exploding
  pts.length = N; pts.forEach(q => q.k = q[2] + (rnd() - .5) * .9); pts.sort((a, b) => a.k - b.k);
  const f = new Float32Array(N * 4), n = new Float32Array(N * 4), c = new Float32Array(N * 4);
  pts.forEach((q, i) => { const m = Math.hypot(q[4], q[5], q[6]) || 1; f.set(q.slice(0, 4), i * 4); n.set([q[4] / m, q[5] / m, q[6] / m, q[7]], i * 4); c.set(q.slice(8, 12), i * 4) });
  geo.setAttribute('ff', new T.BufferAttribute(f, 4)); geo.setAttribute('fn', new T.BufferAttribute(n, 4)); geo.setAttribute('fc', new T.BufferAttribute(c, 4));
})();

const U = {
  uT: { value: 0 }, uEx: { value: 0 }, uLora: { value: 0 }, uTrain: { value: 0 }, uCalm: { value: 0 }, uGrid: { value: 0 }, uPass: { value: 16 },
  uQ: { value: 0 }, uS: { value: 1 }, uFam: { value: 0 }, uProj: { value: 500 }, uI: { value: 1 }, uCamD: { value: 7 },
  uSea: { value: 0 }, uWide: { value: 1 }, uMac: { value: 0 }, uFish: { value: 0 }, uJaw: { value: 0 }, uMaw: { value: 0 }, uFM: { value: new T.Matrix4() }, uEye: { value: new T.Vector3() }, uMax: { value: 9 },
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
const seaFn = /* glsl */`
    // the sea: Gerstner waves running mostly with the wind. Crests are sharp and troughs are flat, and where the surface
    // starts to fold over itself (small J) a real wave breaks, so that is where the foam goes
    vec3 sN; float sJ;
    // the block's colours by height: teal in the troughs, deep blue, light blue, yellow on the crests
    vec3 seaCol(float h){ vec3 t=vec3(.1,.82,.68), d=vec3(.13,.27,.86), l=vec3(.5,.8,1.), y=vec3(1.,.84,.42);
      return h<-.02?mix(t,d,smoothstep(-.3,-.02,h)):h<.2?mix(d,l,smoothstep(-.02,.2,h)):mix(l,y,smoothstep(.2,.36,h)); }
    const vec3 FOAM=vec3(1.,.93,.7);
    vec3 swell(vec2 p,float t){
      vec3 o=vec3(p.x,0.,p.y); float xx=1.,zz=1.,xz=0.; vec2 sl=vec2(0.);
      float gust=.72+.4*sin(p.x*.55-t*.33+1.)*sin(p.y*.7+t*.21)+.18*sin(p.x*1.3+p.y*1.1-t*.4);       // calmer and rougher patches
      for(int i=0;i<8;i++){
        float f=float(i), k=1.35*pow(1.4,f), am=.2*pow(.675,f)*mix(1.,gust,min(1.,.35+f*.2)), an=2.75+1.05*sin(f*2.4+.4)*min(1.,.25+f*.16);
        vec2 d=vec2(cos(an),sin(an)); float ph=k*dot(d,p)-sqrt(k*2.6)*t+f*f*1.7, S=sin(ph), Co=cos(ph), q=.74*am;
        o+=vec3(d.x*q*Co,am*S,d.y*q*Co); sl+=d*am*k*Co;
        xx-=q*k*d.x*d.x*S; zz-=q*k*d.y*d.y*S; xz-=q*k*d.x*d.y*S;
      }
      sN=normalize(vec3(-sl.x,1.,-sl.y)); sJ=xx*zz-xz*xz; return o;
    }
`;
const seaMove = /* glsl */`
  // The sea is the 28 layers laid side by side, 7 across and 4 deep. Scrolling lifts them off one after another, far ones first, and stacks
  // them from the bottom up. 1 = still sea, 0 = landed in the block
  float still(float l,float h){ return ease(uSea*2.3-(1.-l/(L-1.))*1.15-h*.15); }
  vec3 hop(vec3 p,float se,float h){ float m=sin(se*3.14159); p.y+=m*(.55+.3*h); return p; }
`;
const mat = new T.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`
    uniform vec3 uFC[4]; uniform float uFS[4]; uniform vec3 uCol[4];
    uniform mat4 uFM; uniform float uWide; uniform vec3 uEye; uniform float uFish,uJaw,uMaw,uMax,uSea,uMac; attribute vec4 a,b,m,mc,ff,fn,fc; varying vec3 vC; varying float vA; varying float vS;
    vec3 depthCol(float z){ z=clamp(z,0.,1.)*3.; return z<1.?mix(uCol[3],uCol[2],z):z<2.?mix(uCol[2],uCol[1],z-1.):mix(uCol[1],uCol[0],z-2.); }
    ${seaFn}${seaMove}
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
      // sea: the 28 layers laid side by side as one sheet, 7 across and 4 deep
      float se=uSea>0.?still(a.z,a.w):0.;
      float foam=0.;
      if(se>0.){
        vec2 cell=vec2(mod(a.z,7.),floor(a.z/7.)), sp=((cell+(a.xy*.5+.5)*${((G - 1) / G).toFixed(4)}+(b.zw-.5)*${(.9 / G).toFixed(4)})/vec2(7.,4.)-.5)*vec2(22.,18.)-vec2(0.,1.5);
        swell(sp,uT-.55); float old=smoothstep(.4,.12,sJ);                                             // foam left behind by the crest that just passed
        vec3 w=swell(sp,uT); float now=smoothstep(.55,.18,sJ);
        foam=step(a.w,max(now*1.05,old*.5));                                                           // patchy, dot by dot
        vec3 wp=vec3(w.x,w.y*1.1-.75,w.z), vd=normalize(cameraPosition-wp);
        float fres=pow(1.-max(0.,dot(sN,vd)),3.), sun=max(0.,dot(sN,normalize(vec3(.35,.5,-.8)))), glint=pow(max(0.,dot(reflect(-vd,sN),normalize(vec3(.3,.34,-.9)))),24.);
        vec3 sc=mix(seaCol(w.y)*(.35+.6*sun+.3*fres),FOAM,foam);
        p=hop(mix(p,wp,se),se,a.w); c=mix(c,sc,se); al=mix(al,(.3+.3*foam+.2*glint)*(1.-smoothstep(5.,9.,length(sp))),se); foam*=se;
      }
      // MacBook: the training light sweeps down its screen
      float mk=ease(uMac*1.35-a.w*.35);
      if(mk>0.){ float on=step(0.,m.w), sw=uTrain*on*exp(-pow((1.-m.w-fract(uT*.32))*6.,2.)); p=mix(p,m.xyz,mk); c=mix(c,mix(mc.rgb,vec3(1.,.95,.82),sw*.75),mk); al=mix(al,mc.a*(1.+sw*1.1),mk); tb=mix(tb,sw*.6,mk); }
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
      float even=max(uFam,max(uSea*.8,uMac)); al*=mix(1.,.22*(1.-even)+even,smoothstep(-1.,1.6,-mv.z-uCamD));   // back of the block fades, front stays crisp
      float size=.017*(1.+tb*.4)*mix(1.,.62+.25*foam,se), big=1e4;
      if(uFish>0.){
        // the fish is placed straight in view space, so it ignores the orbiting camera
        float kd=fn.w, ang=ff.w<0.?-ff.w*uJaw:-ff.w*uJaw*.42, ca=cos(ang), sa=sin(ang), s=max(0.,-ff.z);
        vec3 q=ff.xyz; q.y+=.05; q=vec3(q.x,q.y*ca-q.z*sa,q.y*sa+q.z*ca); q.y-=.05;
        vec3 n=vec3(fn.x,fn.y*ca-fn.z*sa,fn.y*sa+fn.z*ca);
        q.x+=sin(s*1.5-uT*2.4)*.024*s*s*(1.-uMaw);
        float tail=step(.5,kd)*step(kd,1.5)*step(ff.z,-4.22);
        // once the mouth is open, everything behind the belly bends left and right as one piece: skin, throat, fins and tail
        float bd=max(0.,-2.5-ff.z), inside=1.-smoothstep(-.4,.6,uEye.z);
        q.x+=uMaw*(.15*bd*bd*sin(uT*2.-bd*.45)+tail*(-4.22-ff.z)*.18*sign(ff.y));   // the tail lobes twist a little apart, so it is never just a line
        vec4 fv=uFM*vec4(q,1.); float nd=dot(normalize(mat3(uFM)*n),normalize(-fv.xyz)), fa=fc.a;
        if(kd<.5) fa*=smoothstep(-.12,.12,nd)*(.32+1.1*pow(1.-abs(nd),2.))*mix(1.,smoothstep(-.12,.06,ff.z),uMaw)+fc.a*.75*uMaw*inside*smoothstep(-2.3,-3.3,ff.z);   // only the near side, with a lit rim; from inside, the rear body shows so the tail stays attached
        else if(kd<1.5){ if(ff.z<.2){
          // fins stay lit, except where the line of sight to them runs through the open mouth; the side fins and tail always show
          float hx=(uEye.x+(q.x-uEye.x)*(.4-uEye.z)/(q.z-uEye.z))/.45, hy=(uEye.y+(q.y-uEye.y)*(.4-uEye.z)/(q.z-uEye.z)+.15*uMaw)/mix(.45,.8,uMaw);
          float side=smoothstep(.03,.1,abs(ff.x)), clear=smoothstep(.85,1.1,length(vec2(hx,hy)))*smoothstep(.6,1.5,uEye.z);
          fa*=mix(1.,max(max(side,tail),max(clear,inside)),uMaw)*(1.+(.8+.8*tail)*uMaw);
        } }
        else if(kd<2.5) fa*=uMaw;
        else if(kd<3.5) fa*=mix(.16,1.,smoothstep(-.35,.05,nd));       // teeth on the far side stay faint
        else if(kd>3.5) fa*=smoothstep(0.,.25,nd);
        fa*=smoothstep(.12,.7,-fv.z);
        float m2=ease(uFish*1.7-a.w*.3-.4*clamp(s*.23,0.,1.)), mid=sin(m2*3.14159);
        mv=mix(mv,fv,m2); mv.xyz+=mid*.45*vec3(sin(a.w*37.+uT*.6),cos(a.w*53.+uT*.5),sin(a.w*71.));
        c=mix(c,fc.rgb,m2); al=mix(al,fa,m2); size=mix(size,kd>3.5||(kd>.5&&kd<1.5)?.021:.0165,m2); big=mix(big,uMax,m2);
      }
      gl_Position=projectionMatrix*mv;
      al*=mix(1.,mix(.18,1.,smoothstep(-.35,.25,gl_Position.x/gl_Position.w)),se*uWide);   // keep the sea quiet behind the headline
      gl_PointSize=min(big,max(1.5,size*uProj/-mv.z)); vS=gl_PointSize;
      vC=c; vA=al*uI;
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
    uniform float uSea; attribute vec3 ad; varying float vA; varying float vS;
    void main(){
      float out_=.16+ad.x*.045+(1.-uLora)*-.5;
      vec3 p=vec3(W+out_, layerY(ad.z), ad.y*W);
      p=quant(p)*uS;
      float band=fract(uT*.32), ln=ad.z/(L-1.), tb=uTrain*exp(-pow((1.-ln-band)*7.,2.));
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      gl_PointSize=max(1.5,.03*uProj/-mv.z); vS=gl_PointSize; vA=.4*uLora*(1.-uGrid)*(1.-uFam)*(1.-smoothstep(0.,.3,uSea))*(.7+tb*1.5)*uI;
    }`,
  fragmentShader: /* glsl */`varying float vA; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vec3(1.,.72,.38)*k*vA,1.); }`,
});
const adapters = new T.Points(ageo, amat); adapters.frustumCulled = false; model.add(adapters);

// the sea at the top of the page: a fine sheet of dots that carry all the colour, light and foam. Under it lies a nearly black
// surface whose only job is to hide the waves behind a wave. Every dot has a seat in the block and flies there
const seaU = U;
const seaFade = `uniform float uWide; float quiet(vec4 g){ return mix(1.,mix(.22,1.,smoothstep(-.45,.2,g.x/g.w)),uWide); }`;
const wgeo = new T.PlaneGeometry(30, 26, phone ? 150 : 240, phone ? 130 : 210); wgeo.rotateX(-Math.PI / 2); wgeo.translate(0, 0, -3);
const water = new T.Mesh(wgeo, new T.ShaderMaterial({
  uniforms: seaU, transparent: true,
  vertexShader: common + /* glsl */`uniform float uSea; ${seaFade} ${seaFn}${seaMove} varying float vA,vH;
    void main(){ vec2 q=position.xz; vec3 w=swell(q,uT); vH=w.y; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,w.y*1.1-.79,w.z,1.); vec2 g=clamp((q+vec2(0.,1.5))/vec2(22.,18.)+.5,0.,.999); float l=floor(g.x*7.)+7.*floor(g.y*4.);
      vA=(1.-smoothstep(5.,10.,length(q-vec2(0.,-1.))))*smoothstep(.75,1.,still(l,.5)); }`,
  fragmentShader: `varying float vA,vH; void main(){ if(vA<.04) discard; gl_FragColor=vec4(mix(vec3(.004,.016,.034),vec3(.006,.045,.07),smoothstep(-.1,.45,vH)),vA*.94); }`,
}));
water.frustumCulled = false; water.renderOrder = -.5; S.add(water);
const WX = phone ? 230 : 400, WZ = phone ? 200 : 350, WN = WX * WZ, wd = new Float32Array(WN * 3);
for (let i = 0; i < WN; i++) { const r = Math.floor(i / WX); wd.set([((i % WX + (r % 2) * .5 + (rnd() - .5) * .3) / WX - .5) * 22, ((r + (rnd() - .5) * .3) / WZ - .5) * 18 - 1.5, rnd()], i * 3) }
const dgeo = new T.BufferGeometry(); dgeo.setAttribute('position', new T.BufferAttribute(wd, 3));
const dots = new T.Points(dgeo, new T.ShaderMaterial({
  uniforms: seaU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`uniform float uSea; uniform vec3 uCol[4]; ${seaFade} ${seaFn}${seaMove} varying vec3 vC;
    vec3 depthCol(float z){ z=clamp(z,0.,1.)*3.; return z<1.?mix(uCol[3],uCol[2],z):z<2.?mix(uCol[2],uCol[1],z-1.):mix(uCol[1],uCol[0],z-2.); } varying float vS;
    float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){
      vec2 q=position.xy; float h=position.z;
      // this dot's seat: the patch it is in is its layer, its place in the patch is its place in the layer
      vec2 g=clamp((q+vec2(0.,1.5))/vec2(22.,18.)+.5,0.,.999)*vec2(7.,4.), cell=floor(g); float l=cell.x+cell.y*7., se=still(l,h);
      if(se<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
      vec2 seat=floor(fract(g)*${G}.)/${G - 1}.*2.-1.;
      swell(q,uT-.6); float old=smoothstep(.72,.25,sJ);                              // foam the last crest left behind
      vec3 w=swell(q,uT); float now=smoothstep(.68,.24,sJ);
      float lace=ns(q*4.+vec2(uT*.12,0.))*.6+ns(q*11.-vec2(uT*.2,0.))*.4;
      float foam=max(smoothstep(0.,.2,now*1.5-lace),.75*smoothstep(0.,.25,old*1.2-lace)*step(h,.55));
      vec3 P=vec3(w.x,w.y*1.1-.75,w.z);
      vec3 vd=normalize(cameraPosition-P), sun=normalize(vec3(.32,.3,-.9));
      float up=smoothstep(-.18,.42,w.y), fr=pow(1.-max(0.,dot(sN,vd)),3.), gl=pow(max(0.,dot(reflect(-vd,sN),sun)),20.), lit=max(0.,dot(sN,normalize(vec3(.5,.7,.4))));
      vec3 c=seaCol(w.y)*(.2+.62*lit+.3*fr+.12*up)+vec3(.5,.8,1.)*gl*.35;
      c=mix(c,FOAM,foam);
      P=hop(mix(vec3(seat.x*W,layerY(l)+ripple(seat,l),seat.y*W),P,se),se,h);
      vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv;
      // several dots share a seat, so each dims a little on the way and goes out only once it has landed
      vC=mix(depthCol(l/(L-1.))*.3,c,se)*mix(1.,1.-smoothstep(5.,9.,length(q)),smoothstep(.5,1.,se))*mix(1.,quiet(gl_Position),smoothstep(.3,1.,se))*smoothstep(0.,.05,se)*(1.-.5*sin(se*3.14159));
      gl_PointSize=vS=clamp((.0155+.0035*foam*se)*uProj/-mv.z,1.4,16.);
    }`,
  fragmentShader: `varying vec3 vC; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k,1.); }`,
}));
dots.frustumCulled = false; S.add(dots);

// marine snow
const SN = phone ? 500 : 1100, sn = new Float32Array(SN * 4);
for (let i = 0; i < SN; i++) sn.set([(rnd() - .5) * 22, (rnd() - .5) * 14, (rnd() - .5) * 22 - 3, rnd()], i * 4);
const sgeo = new T.BufferGeometry(); sgeo.setAttribute('position', new T.BufferAttribute(new Float32Array(SN * 3), 3)); sgeo.setAttribute('s', new T.BufferAttribute(sn, 4));
const snow = new T.Points(sgeo, new T.ShaderMaterial({
  uniforms: { uT: U.uT, uProj: U.uProj, uI: U.uI, uDeep: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: `uniform float uT,uProj,uDeep,uI; attribute vec4 s; varying float vA;
    void main(){ vec3 p=s.xyz; p.y=mod(p.y-uT*(.04+.06*s.w)+uDeep*9.+7.,14.)-7.; p.x+=sin(uT*.3+s.w*30.)*.2;
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(5.,max(1.,(.025+.03*s.w)*uProj/-mv.z)); vA=.25*uI*smoothstep(28.,6.,-mv.z); }`,
  fragmentShader: `varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d)*4.; if(r>1.)discard; gl_FragColor=vec4(vec3(.7,.85,1.)*exp(-r*2.5)*vA,1.); }`,
}));
snow.frustumCulled = false; S.add(snow);

// background: water with light shafts that fade as we go deeper
const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
  depthWrite: false, depthTest: false,
  uniforms: { uT: U.uT, uI: U.uI, deep: { value: 0 }, asp: { value: 1 }, at: { value: new T.Vector2(.5, .5) }, glow: { value: new T.Color('#2a86c4') } },
  vertexShader: `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }`,
  fragmentShader: `uniform float uT,uI,deep,asp; uniform vec2 at; uniform vec3 glow; varying vec2 vU;
    void main(){
      vec3 top=mix(vec3(.035,.13,.23),vec3(.006,.02,.04),deep), bot=vec3(.004,.012,.024);
      vec3 c=mix(bot,top,pow(vU.y,1.6));
      vec2 o=vec2(.35,1.25), d=vU-o; d.x*=asp; float a=atan(d.x,-d.y);
      float rays=pow(.5+.5*sin(a*23.+uT*.11)*sin(a*9.-uT*.07+1.3),3.)*smoothstep(-.1,1.,vU.y)*(1.-deep);
      c+=vec3(.25,.55,.8)*rays*.11;
      vec2 q=vU-at; q.x*=asp; c+=glow*.16*exp(-dot(q,q)*5.);
      c+=(fract(sin(dot(vU,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
      gl_FragColor=vec4(mix(vec3(.0078,.0235,.047),c,uI),1.);
    }`,
}));
back.frustumCulled = false; back.renderOrder = -1; S.add(back);

// ---------- story: each value is a number or [start, end] across the chapter's pinned half
const D = o => ({ th: 0, e: 18, r: 7, ty: 0, ex: 0, lora: 0, train: 0, calm: 0, grid: 0, pass: 16, q: 0, s: 1, fam: 0, sea: 0, mac: 0, deep: 0, spin: 1, ...o });
const C = [
  D({ th: [-26, -10], e: [12, 10], r: [7.4, 6.8], sea: 1 }),                                                // hero: the sea
  D({ th: [28, 52], e: [12, 8], r: [10.5, 9.8], ex: 1, lora: [.2, 1], spin: 0 }),                          // LoRA
  D({ th: [30, 14], e: [15, 19], r: [7.6, 7], ty: .1, mac: 1, train: 1, calm: [0, 1], spin: 0 }),          // training, on a MacBook
  D({ th: [0, 0], e: [4, 0], r: [7.2, 6.6], grid: 1, pass: [16, 31], calm: 1, spin: 0 }),                 // compile
  D({ th: [-22, 6], e: [24, 30], r: [6.8, 5.6], q: [0, 1], s: [1, .62], calm: 1 }),                      // 844 MB
  D({ th: [10, 24], e: [16, 20], r: [16, 15], ty: [-.2, -.6], fam: 1, calm: .5, deep: [0, .8] }),            // family
  D({ th: [32, 60], e: [18, 14], r: [7.4, 7], deep: .25 }),                                              // end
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
  ...FAMN.map((n, i) => tag(FAMILY, () => [famPos[i].x, famPos[i].y + side[i] / 2, famPos[i].z], `${n}<b>${['1.5B', '4B', '8B', '14B'][i]}</b>`, FAMC[i])),
];

// ---------- scroll and panels
const gulp = $('#swallow'); let gTop = 0, gLen = 1, G0 = 0, gIn = 0, gOn = false;
const secs = $$('.ch'), panels = secs.map(s => { const el = s.firstElementChild; el.querySelectorAll('h1,h2').forEach(words); return { el } });
function words(el) { el.innerHTML = el.textContent.split(' ').map(x => `<span class="w"><span>${x}</span></span>`).join(' ') }
document.documentElement.classList.add('live');
let tops = [], vh = 1, vw = 1, P = 0, last = 0, mx = 0, my = 0, px = 0, py = 0, spin = 0;
function size() {
  vw = document.documentElement.clientWidth; vh = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(vw, vh, false); cam.aspect = vw / vh;
  back.material.uniforms.asp.value = vw / vh; tops = secs.map(s => [s.offsetTop, s.offsetHeight]);
  gTop = gulp.getBoundingClientRect().top + scrollY; gLen = Math.max(1, gulp.offsetHeight - vh);
}
addEventListener('resize', size); new ResizeObserver(size).observe($('main'));
function where() {
  const y = scrollY; let k = 0; while (k < tops.length - 1 && y >= tops[k + 1][0]) k++;
  const [t, h] = tops[k], pin = h - vh, d = Math.max(0, y - t);
  return k + (d < pin ? d / pin * .5 : .5 + (k < tops.length - 1 ? (d - pin) / vh * .5 : 0));
}
panels.forEach((p, i) => p.el.addEventListener('focusin', () => { if (!p.el.classList.contains('on')) scrollTo(0, tops[i][0] + (tops[i][1] - vh) / 2) }));
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5 } });
function copy() {
  panels.forEach((p, i) => {
    const a = i ? clamp((P - i + .2) / .2) : 1, o = i === panels.length - 1 ? clamp(gIn / .45) : clamp((P - i - .5) / .2), vis = a > 0 && o < 1;
    p.el.classList.toggle('on', a > .6 && o < .4); p.el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return; if (i === panels.length - 1) p.el.style.opacity = 1 - clamp((o - .4) / .6); const mv = !still.matches;
    p.el.querySelectorAll('.w>span').forEach((w, j) => { const x = outE(a * 1.7 - j * .08), y = ease(o * 1.5 - j * .05); w.style.transform = mv ? `translateY(${((1 - x) - y) * 125}%)` : ''; w.style.opacity = mv ? 1 : a * (1 - o) });
    p.el.querySelectorAll('.eyebrow,.tabs,p:not(.eyebrow),.big,.cmd').forEach((w, j) => { const x = outE(a * 1.5 - .3 - j * .07); w.style.opacity = x * (1 - clamp(o * 1.6)); w.style.transform = mv ? `translateY(${(1 - x) * 36 - clamp(o * 1.6) * 28}px)` : '' });
  });
}

// ---------- end of the story: block > viperfish > swallowed. g runs 0 to 1 while the section is pinned, and is a little below 0 as it scrolls in
const FM = new T.Matrix4(), FE = new T.Euler(), FQ = new T.Quaternion(), FP = new T.Vector3(), FS = new T.Vector3();
function swallow(g, t, mo) {
  if (still.matches) g = gIn > .5 ? .3 : -.3;                                      // reduced motion: fade from the block to the fish, no lunge
  const asp = vw / vh, fit = clamp(1.45 / asp, 1, 2.15), turn = ease((g - .36) / .22), open = ease((g - .5) / .17), go = clamp((g - .64) / .28), rush = go * go * (1.6 - .6 * go);
  const yaw = mix(asp < 1 ? .85 : 1.2, 0, turn) + px * .3 * (1 - go) * mo, sc = mix(1.12, 2.3, rush), bob = Math.sin(t * .9) * .05 * (1 - go) * mo;
  FE.set(mix(.06, mix(-.2, 0, ease(go * 1.4)), turn) + py * .15 * (1 - go) * mo, yaw, 0);
  FP.set(Math.sin(yaw) * (asp < 1 ? 1.68 : 1.75) * sc, mix(-.1, .12, turn) * (1 - go) + bob, mix(mix(-9.2 * fit, -5.8 * Math.sqrt(fit), turn), 5.6, rush) + 7.5 * ease((g - .78) / .27));
  const bd = clamp(FP.z / sc - 2.5, 0, 1.8); FP.x -= sc * open * .15 * bd * bd * Math.sin(t * 2 - bd * .45) * mo;   // same bend as the shader, so you stay in the middle of the body
  U.uFM.value.compose(FP, FQ.setFromEuler(FE), FS.setScalar(sc));
  U.uEye.value.set(0, 0, 0).applyMatrix4(FM.copy(U.uFM.value).invert());              // where you are, seen from the fish
  U.uFish.value = clamp((g + .1) / .4); U.uMaw.value = open; U.uJaw.value = mix(.1 + .05 * Math.sin(t * 1.3) * mo, 1, open);
  U.uI.value = still.matches ? Math.abs(2 * gIn - 1) : 1 - ease((g - .905) / .06); U.uMax.value = 9 * R.getPixelRatio();
}

// ---------- frame
const v = new T.Vector3(), glowA = new T.Color(), glowB = new T.Color(), passEl = $('#pass'), lossEl = $('#loss');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const was = gOn; gOn = gulp.offsetHeight > 0 && scrollY + vh > gTop;
  if (!gOn && scrollY > tops.at(-1)[0] + tops.at(-1)[1] + 40) return;
  if (scrollY > gTop + gLen + vh) return;
  const kf = r => still.matches ? 1 : 1 - Math.exp(-dt * r), mo = still.matches ? 0 : 1;
  P += (where() - P) * kf(7); const s = state(P), narrow = vw <= 800, t = now / 1000;
  px += (mx - px) * kf(4); py += (my - py) * kf(4);
  U.uT.value = mo ? t : 0;
  for (const [u, k] of [['uEx', 'ex'], ['uLora', 'lora'], ['uTrain', 'train'], ['uCalm', 'calm'], ['uGrid', 'grid'], ['uPass', 'pass'], ['uQ', 'q'], ['uS', 's'], ['uFam', 'fam'], ['uSea', 'sea'], ['uMac', 'mac']]) U[u].value = s[k];
  U.uProj.value = vh * R.getPixelRatio() / (2 * Math.tan(rad(cam.fov) / 2));
  snow.material.uniforms.uDeep.value = s.deep; back.material.uniforms.deep.value = s.deep;
  // camera orbit, model a little right of centre on desktop and up on phones
  spin = .22 * Math.sin(t * .16) * s.spin * mo; U.uWide.value = +!narrow; water.visible = dots.visible = s.sea > 0;        // a slow sway, so a slide always faces the right way however long you stay
  const th = rad(s.th + px * 8 * mo) + spin, e = rad(clamp(s.e - py * 5 * mo, -10, 80)), asp = vw / vh;
  const r = s.r * (narrow ? clamp(1.05 / asp, 1, 2.3) : clamp(1.5 / asp, 1, 1.6));
  cam.position.set(Math.sin(th) * Math.cos(e) * r, s.ty + Math.sin(e) * r, Math.cos(th) * Math.cos(e) * r); cam.lookAt(0, s.ty, 0); U.uCamD.value = r;
  if (gOn) { const g = clamp((scrollY - gTop) / gLen, -vh / gLen, 1); G0 = was ? G0 + (g - G0) * kf(7) : g; gIn = clamp(1 + G0 * gLen / vh) } else gIn = 0;   // gIn: how far the section has scrolled in
  const side_ = 1 - ease(gIn), sx = narrow ? 0 : .2 * side_, sy = narrow ? .16 * side_ : 0;
  cam.setViewOffset(vw, vh, -sx * vw, sy * vh, vw, vh);
  back.material.uniforms.at.value.set(.5 + sx, .5 + sy);
  // glow colour follows the chapter: sunlight for training and compiling, the family's deeper blue later
  glowA.set(s.fam > .5 ? '#3a5fd0' : '#2a86c4'); glowB.set('#ffb860');
  back.material.uniforms.glow.value.copy(glowA).lerp(glowB, Math.max(s.train * .5, s.lora * .25));
  U.uI.value = 1; U.uFish.value = 0;
  if (gOn) { back.material.uniforms.deep.value = mix(s.deep, .75, gIn); swallow(G0, t, mo); }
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
size(); if (memo.get('vf-y')) { scrollTo(0, memo.get('vf-y')); memo.set('vf-y', 0) } P = where();
window.site = { get P() { return P }, get calm() { return Math.abs(where() - P) < .001 }, get tops() { return tops }, get gulp() { return [gTop, gLen, G0] }, n: C.length, info: R.info };
requestAnimationFrame(frame);
