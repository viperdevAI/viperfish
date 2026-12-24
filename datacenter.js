// The data center, in the home page's dots: a Mac mini (same shape and colours as on the home page) with four VCUs lying flat on its logic board, around the M6.
// zoom: 0 = outside the Mac mini, 1 = all four VCUs, 2 = one VCU. One unit is about a centimetre of Mac mini; the cards are not to scale.
import * as T from 'three';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = x => (x = clamp(x), x * x * (3 - 2 * x)), rad = d => d * Math.PI / 180, TAU = Math.PI * 2;
const col = h => { const c = new T.Color().setStyle(h, T.LinearSRGBColorSpace); return [c.r, c.g, c.b] }, PAL = ['#2fe6c4', '#3f6cff', '#7cc4ff', '#ffdc7a'].map(col), ICE = col('#eef7ff'), TEAL = col('#46ffd6'), SKY = col('#8fd0ff'), DEEP = col('#3f6cff'), GOLD = col('#ffdc7a');
const pal = k => { k = clamp(k) * 2.999; const i = Math.floor(k); return [0, 1, 2].map(j => mix(PAL[i][j], PAL[i + 1][j], k - i)) };
const APPLE = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
const CW = 3.04, CH = 1.37, CD = .42, FR = .585, FX = .82, SC = 1.5, BAY = [[-2.66, -2.65], [2.66, -2.65], [-2.66, 1.95], [2.66, 1.95]], BOARD = 1.2, LIFT = BOARD + .14 + CD / 2 * SC;      // SC = card size, BAY = x and z on the board
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function build(small) {
  const P = [];      // x y z, normal, colour, kind, extra, bay, fan centre
  const put = (x, y, z, n, c, b, kind = 0, ex = 0, bay = -1, fx = 0, fy = 0) => P.push([x, y, z, ...n, c[0] * b, c[1] * b, c[2] * b, kind, rnd(), ex, bay, fx, fy]);
  const along = (Q, gap, f, open) => { if (!open) Q = [...Q, Q[0]]; let left = 0; for (let i = 1; i < Q.length; i++) { const A = Q[i - 1], B = Q[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]); let at = left; for (; at < l; at += gap) f(mix(A[0], B[0], at / l), mix(A[1], B[1], at / l)); left = at - l } };
  const box = (hx, hy, r) => { const Q = []; for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let k = 0; k <= 9; k++) Q.push([sx * (hx - r) + Math.cos(rad(a + k * 10)) * r, sy * (hy - r) + Math.sin(rad(a + k * 10)) * r]); return Q };
  const inR = (x, y, hx, hy, r) => Math.hypot(Math.max(0, Math.abs(x) - hx + r), Math.max(0, Math.abs(y) - hy + r)) <= r && Math.abs(x) <= hx && Math.abs(y) <= hy;

  // ----- the Mac mini. kind 5 = shell. Teal at the bottom, blue, then yellow toward the back of the top, like the home page
  { const g = small ? .15 : .105, W = 6.35, r = 2.55, side = (x, z) => { const a = Math.max(0, Math.abs(x) - W + r) * Math.sign(x), b = Math.max(0, Math.abs(z) - W + r) * Math.sign(z), l = Math.hypot(a, b) || 1; return [a / l, 0, b / l] }, hue = y => pal(.6 * y / 5), lid = z => pal(.6 + .4 * (.5 - z / 12.7));
    along(box(W, W, r), g * .62, (x, z) => { put(x, 4.95, z, side(x, z), lid(z), .75, 5); put(x, .67, z, side(x, z), hue(.67), .75, 5) });
    const rows = Math.round(4.28 / (g * 1.5)); for (let i = 1; i < rows; i++) along(box(W, W, r), g * 1.5, (x, z) => put(x, .67 + 4.28 * i / rows, z, side(x, z), hue(.67 + 4.28 * i / rows), .42, 5));
    const n = Math.round(12.7 / (g * 1.55)); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const x = (i + .5) / n * 12.7 - 6.35, z = (k + .5) / n * 12.7 - 6.35; if (inR(x, z, 6.28, 6.28, 2.48)) put(x, 5, z, [0, 1, 0], lid(z), .34, 5) }
    const pen = document.createElement('canvas').getContext('2d'), logo = new Path2D(APPLE); for (let x = -1.85; x < 1.85; x += g * .72) for (let z = -1.85; z < 1.85; z += g * .72) if (pen.isPointInPath(logo, x / 3.7 * 24 + 12, z / 3.7 * 24 + 12)) put(x, 5.01, z, [0, 1, 0], ICE, .4, 5);
    for (const [R, y] of [[5.36, .55], [4.7, 0]]) for (let i = 0, m = Math.round(TAU * R / (g * .9)); i < m; i++) { const a = i / m * TAU; put(Math.cos(a) * R, y, Math.sin(a) * R, [Math.cos(a), 0, Math.sin(a)], PAL[0], .4, 5) }
    for (const x of [-3.8, -2.3]) along(box(.18, .46, .17), .1, (a, b) => put(x + a, 2.25 + b, 6.38, [0, 0, 1], ICE, .85, 5)); for (let i = 0; i < 14; i++) put(3.5 + Math.cos(i * .4488) * .25, 2.25 + Math.sin(i * .4488) * .25, 6.38, [0, 0, 1], ICE, .85, 5); for (let i = 0; i < 9; i++) put(2.3 + (i % 3 - 1) * .05, 2.25 + (Math.floor(i / 3) - 1) * .05, 6.39, [0, 0, 1], ICE, 1.3, 5) }

  // ----- the logic board: rounded square, chips, the M6 in the middle, and traces from it to every VCU (kind 7: light runs along them, ex = distance)
  { const up = [0, 1, 0], H = 5.75, CZ = -.12, g = small ? .1 : .072, b = (x, z, c, br, k = 0, ex = 0, y = 0) => put(x, BOARD + y, z, up, c, br, k, ex), rect = (x, z, hx, hz, c, br, y, r = .04) => along(box(hx, hz, r), g * .75, (u, v) => b(x + u, z + v, c, br, 0, 0, y));
    along(box(H, H, 2.1), g * .8, (x, z) => { b(x, z, PAL[0], .75); put(x, BOARD - .12, z, up, PAL[0], .35) });
    const busy = (x, z) => Math.abs(x) < 1.14 && Math.abs(z - CZ) < 1.14 || BAY.some(([X, Z]) => Math.abs(x - X) < CW / 2 * SC + .2 && z > Z - CH / 2 * SC - .12 && z < Z + CH / 2 * SC + .62), n = Math.round(H * 2 / (g * 2.3));
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const x = (i + .5) / n * H * 2 - H, z = (k + .5) / n * H * 2 - H; if (inR(x, z, H - .1, H - .1, 2) && !busy(x, z)) b(x, z, PAL[0], .2) }
    for (const [q, y, br] of [[1.02, .04, .5], [.84, .16, 1], [.84, .1, .5]]) rect(0, CZ, q, q, y > .04 ? ICE : SKY, br, y, .08);      // the M6
    { // the marking on the chip: the Apple logo, then M6
      const c = document.createElement('canvas'); c.width = 132; c.height = 60; const t = c.getContext('2d', { willReadFrequently: true }); t.font = '600 56px system-ui, -apple-system, sans-serif'; t.textBaseline = 'alphabetic'; const tw = Math.min(84, t.measureText('M6').width), x0 = (132 - tw - 44) / 2;
      t.save(); t.translate(x0, 5); t.scale(1.78, 1.78); t.fill(new Path2D(APPLE)); t.restore(); t.fillText('M6', x0 + 44, 48, 84);
      const D = t.getImageData(0, 0, 132, 60).data, st = small ? 3 : 2; for (let i = 0; i < 132; i += st) for (let k = 0; k < 60; k += st) if (D[(k * 132 + i) * 4 + 3] > 130) b((i - 66) / 132 * 1.4, CZ + (k - 28) / 132 * 1.4, ICE, .8, 0, 0, .17) }
    for (const sx of [-1, 1]) for (const back of [0, 1]) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * .13, Z = back ? CZ - .4 + o : CZ + .4 + o, ex = sx * (2 + (back ? i : 3 - i) * .16), zz = back ? BAY[0][1] + CH / 2 * SC + .5 : BAY[2][1] - CH / 2 * SC, Q = [[sx * 1.04, Z], [ex, Z], [ex + sx * .2, Z + (back ? -.2 : .2)], [ex + sx * .2, zz]]; let d = 0, px = Q[0][0], pz = Z; along(Q, g * .62, (x, z) => { d += Math.hypot(x - px, z - pz); px = x; pz = z; b(x, z, TEAL, .6, 7, d + i * .5) }, true) }
    for (const x of [-3.6, -2.7, 2.7, 3.6]) { rect(x, 4.35, .32, .42, SKY, .5, .08); rect(x, 4.35, .24, .34, DEEP, .5, .1) } for (const x of [-1.2, -.6, 0, .6, 1.2]) rect(x, 4.3, .12, .2, GOLD, .4, .06); rect(0, 5.1, 1.5, .14, SKY, .4, .06);
    for (const x of [-3.2, -1, .9, 2.35, 3.2]) rect(x, -5.05, x === -3.2 ? .9 : .42, .38, ICE, .45, .2) }      // the back ports

  // ----- four cards
  const g = small ? .046 : .034, zf = CD / 2, limb = [[.012, .03], [.265, .585], [.405, .585], [.375, .47]], inLimb = (x, y) => { x = Math.abs(x); y = Math.abs(y); let c = false; for (let i = 0, j = 3; i < 4; j = i++) if ((limb[i][1] > y) !== (limb[j][1] > y) && x < (limb[j][0] - limb[i][0]) * (y - limb[i][1]) / (limb[j][1] - limb[i][1]) + limb[i][0]) c = !c; return c };
  BAY.forEach(([X, Z], bay) => {
    // a card is built standing up, facing you, then laid on its back: its top edge points to the back of the Mac
    const p = (x, y, z, n, c, b, k, ex, fx) => put(X + x * SC, LIFT + z * SC, Z - y * SC, [n[0], n[2], -n[1]], c, b, k, ex, bay, X + (fx || 0) * SC, Z), F = [0, 0, 1], tint = y => pal(.36 + .3 * (y / CH + .5));
    along(box(CW / 2, CH / 2, .07), g * .8, (x, y) => { p(x, y, zf, F, SKY, .8); p(x, y, -zf, F, DEEP, .4) });
    for (const z of [-.5, 0, .5]) along(box(CW / 2, CH / 2, .07), g * 1.5, (x, y) => p(x, y, z * CD * .55, [Math.abs(x) > CW / 2 - .02 ? Math.sign(x) : 0, Math.abs(y) > CH / 2 - .02 ? Math.sign(y) : 0, .01], tint(y), .6));
    const nx = Math.round(CW / (g * 1.35)), ny = Math.round(CH / (g * 1.35)); for (let i = 1; i < nx; i++) for (let k = 1; k < ny; k++) { const x = i / nx * CW - CW / 2, y = k / ny * CH - CH / 2; if (Math.hypot(Math.abs(x) - FX, y) > FR + .06 && !inLimb(x, y)) p(x, y, zf, F, tint(y), .38) }
    for (let x = -CW / 2 + .1; x < CW / 2 - .05; x += .085) for (let y = -CH / 2 + .08; y < CH / 2 - .05; y += g * 1.7) if (Math.hypot(Math.abs(x) - FX, y) < FR) p(x, y, -.1, [0, 0, 0], DEEP, .2);      // the fins behind the fans
    for (let x = -.42; x < .42; x += g * .56) for (let y = -.6; y < .6; y += g * .56) if (inLimb(x, y)) p(x, y, zf + .03, F, ICE, .42, 4, Math.hypot(x, y));      // the Viperfish X
    for (let i = 0; i < 16; i++) p((i % 4 - 1.5) * .014, (Math.floor(i / 4) - 1.5) * .014, zf + .04, F, TEAL, 1.2, 4, 0);
    for (const s of [-1, 1]) {
      const cx = s * FX; for (const [r, b, k] of [[FR + .035, .8, 0], [FR + .012, .95, 6], [FR - .012, .5, 6], [.17, .75, 0], [.12, .4, 0]]) for (let i = 0, m = Math.round(TAU * r / (g * .72)); i < m; i++) { const a = i / m * TAU; p(cx + Math.cos(a) * r, Math.sin(a) * r, r < .2 ? .16 : zf + .01, F, r < .2 ? SKY : ICE, b, k) }
      for (let b = 0; b < 7; b++) { const m = small ? 46 : 84; for (let i = 0; i < m; i++) { const u = Math.round((i < m * .45 ? i / (m * .45) : rnd()) * 10) / 10, v = i < m * .45 ? 1 : rnd(), r = mix(.18, FR - .035, u), a = b * TAU / 7 + .62 * u * u + mix(-.02, .16 + .26 * u, v); p(cx + Math.cos(a) * r, Math.sin(a) * r, .1 + .05 * (1 - v), [0, 0, 0], v === 1 ? SKY : tint(.3), v === 1 ? .85 : .5, 1, r, cx, 0) } }
    }
    for (let y = -CH / 2 - .1; y < CH / 2 + .06; y += g * 1.1) for (const z of [-.2, -.07, .07, .2]) p(-CW / 2 - .06, y, z, [0, 0, 0], ICE, .4);      // bracket
    for (let x = -1; x < 0; x += g * 1.2) for (const y of [.035, .075]) p(x, -CH / 2 - y, -.1, [0, 0, 0], GOLD, .7);                             // slot contacts
    for (let c = 0; c < 6; c++) for (let x = .03; x < .4; x += g * .8) for (let y = 0; y < .1; y += g * .8) p(-1.4 + c * .45 + x, -CH / 2 - .27 + y, -zf - .06, F, SKY, 1, 2, c + (x - .03) / .37);      // memory: six cells, one per GB
    for (let i = 0; i < 12; i++) p(1.42 + Math.cos(i * 2.4) * .012 * Math.sqrt(i), -CH / 2 - .22 + Math.sin(i * 2.4) * .012 * Math.sqrt(i), -zf - .06, F, TEAL, 1, 3);
  });
  const A = (n, o) => { const a = new Float32Array(P.length * n); P.forEach((q, i) => { for (let k = 0; k < n; k++) a[i * n + k] = q[o + k] }); return new T.BufferAttribute(a, n) };
  const G = new T.BufferGeometry(); G.setAttribute('position', A(3, 0)); G.setAttribute('nn', A(3, 3)); G.setAttribute('col', A(3, 6)); G.setAttribute('inf', A(4, 9)); G.setAttribute('fc', A(2, 13)); return G;
}

export function create(canvas, { onPick, onZoom, tags }) {
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' }), sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200), small = matchMedia('(max-width: 760px)').matches;
  { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), q = g.createRadialGradient(128, 60, 0, 128, 60, 210); g.fillStyle = '#02060c'; g.fillRect(0, 0, 256, 256); q.addColorStop(0, '#0c2a4a'); q.addColorStop(.55, '#061425'); q.addColorStop(1, '#02060c'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); sc.background = new T.CanvasTexture(c); sc.background.colorSpace = T.SRGBColorSpace }
  const U = { uT: { value: 0 }, uProj: { value: 1 }, uZ: { value: 0 }, uMem: { value: 0 }, uLoad: { value: 0 }, uA: { value: 0 }, uBlur: { value: 0 }, uSel: { value: -1 }, uPx: { value: 60 }, uOff: { value: 0 } };
  const frag = 'varying vec3 vC; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k,1.); }';
  const dots = new T.Points(build(small), new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fragmentShader: frag, vertexShader: /* glsl */`
    uniform float uT,uProj,uZ,uMem,uLoad,uA,uBlur,uSel,uPx,uOff; attribute vec3 nn,col; attribute vec4 inf; attribute vec2 fc; varying vec3 vC; varying float vS;
    void main(){
      float kd=inf.x,h=inf.y,ex=inf.z,bay=inf.w; vec3 p=position,c=col,n=nn; bool blade=kd>.5&&kd<1.5, shell=kd>4.5&&kd<5.5;
      // fans follow the Mac's real rpm, in slow motion. Each dot is drawn at its own moment of the last frame, which is what motion blur is
      if(blade){ float a=uA+uBlur*h, s=sin(a), k=cos(a); vec2 d=vec2(p.x-fc.x,fc.y-p.z); p.x=fc.x+d.x*k-d.y*s; p.z=fc.y-d.x*s-d.y*k; c*=mix(1.,.72,min(1.,uBlur*.5)); }
      vec3 vd=normalize(cameraPosition-p); vec4 mv=viewMatrix*vec4(p,1.); float nv=dot(n,vd), solid=step(.25,dot(n,n));
      vec3 lamp=normalize(vec3(-.55,.7,.5)*mat3(viewMatrix)); float lit=mix(1.,.55+.6*max(dot(n,lamp),0.)+1.1*pow(max(dot(n,normalize(lamp+vd)),0.),30.),solid);
      float tide=.8+.2*sin(dot(p,vec3(.7,.9,.6))-uT*.9), work=.35+.65*uLoad;
      if(shell){ float in_=smoothstep(.3,.85,uZ), front=smoothstep(-.12,.2,nv); c*=lit*mix(.16,.62,front)*mix(1.,mix(.5,0.,front),in_)*(1.-smoothstep(1.1,1.8,uZ)*.7); }
      else {
        c*=lit*mix(1.15,1.,smoothstep(.2,.8,uZ))*mix(1.,.12,smoothstep(1.,1.7,uZ)*step(.5,abs(bay-uSel))*step(-.5,uSel)*mix(1.,.55,step(bay,-.5)));
        if(kd>1.5&&kd<2.5) c*=ex<uMem?1.15:.13;
        else if(kd>2.5&&kd<3.5) c=uOff>.5?vec3(1.,.4,.3):c*(uLoad>.05?1.2+.5*sin(uT*3.):.25);
        else if(kd>3.5&&kd<4.5) c*=.62+work*.75*pow(.5+.5*sin(ex*9.-uT*5.*uLoad-bay*1.3),3.);      // work pulses out along the X
        else if(kd>6.5) c*=.4+2.2*uLoad*pow(.5+.5*sin(ex*2.6-uT*6.),6.);      // data running between the M6 and the VCUs
        else if(kd>5.5) c*=work;
      }
      gl_Position=projectionMatrix*mv; float size=shell?.062:bay<-.5?.036:.0315;
      gl_PointSize=vS=clamp(size*uProj/-mv.z,${small ? '2.3' : '1.4'},14.);
      // seen small, only some of the dots are drawn, so a card stays dots and does not turn into fog
      float keep=shell||bay<-.5||(kd>1.5&&kd<4.5)?1.:clamp(uPx/${small ? '130' : '150'}.,.3,1.); c*=step(h,keep)*mix(1.25,1.,keep)*tide*smoothstep(.8,2.2,-mv.z); vC=c;
    }` })); dots.frustumCulled = false; sc.add(dots);
  const SN = small ? 160 : 340, sn = new Float32Array(SN * 3); for (let i = 0; i < SN * 3; i++) sn[i] = (rnd() - .5) * 46; const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sn, 3));
  const snow = new T.Points(sg, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fragmentShader: frag, vertexShader: 'uniform float uT,uProj; varying vec3 vC; varying float vS; void main(){ vec3 p=position; p.y=mod(p.y-uT*.12+23.,46.)-20.; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=vS=clamp(.06*uProj/-mv.z,1.,4.); vC=vec3(.5,.7,.9)*.28*smoothstep(3.,9.,-mv.z); }' })); snow.frustumCulled = false; sc.add(snow);

  const still = matchMedia('(prefers-reduced-motion: reduce)'); let d = { load: 0, mem: 0, fan: 0 }, w = 0, h = 0, Z = still.matches ? 1 : 0, tZ = Z, sel = -1, look = 0, rpm = 0, ang = 0, yaw = 0, tYaw = 0, pit = 0, tPit = 0, mxp = 0, sway = 0, t = 0, frames = 0;
  const at = new T.Vector3(), v = new T.Vector3();
  const V = (k) => { const f = Math.tan(rad(cam.fov) / 2), fit = (W, H) => Math.max(H / 2 / f, W / 2 / f / cam.aspect); return k === 0 ? { x: 0, y: 2.3, z: 0, th: -27, e: 35, r: fit(19.5, 16.6) } : k === 1 ? { x: 0, y: BOARD, z: .3, th: 0, e: 62, r: fit(11.9, 10.2) } : { x: BAY[look][0], y: LIFT - .1, z: BAY[look][1] + .15, th: 16, e: 47, r: fit(6, 3.5) } };
  function size() { const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || W === w && H === h) return; w = W; h = H; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
  let cur = null;
  function render(dt) {
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 3.6), mo = still.matches ? 0 : 1; t += dt * mo; Z += (tZ - Z) * k; yaw += (tYaw - yaw) * k * 1.6; pit += (tPit - pit) * k * 1.6; sway += (mxp - sway) * k;
    const a = V(Math.min(1, Math.floor(Z))), b = V(Math.min(2, Math.floor(Z) + 1)), q = Z >= 2 ? 1 : ease(Z % 1), g = {}; for (const n of ['x', 'y', 'z', 'th', 'e']) g[n] = mix(a[n], b[n], q); g.r = Math.exp(mix(Math.log(a.r), Math.log(b.r), q));      // zoom evenly: by ratio, not by distance
    if (Z >= 2) Object.assign(g, b); if (!cur) cur = { ...g }; const m = still.matches ? 1 : 1 - Math.exp(-dt * 9); for (const n in g) cur[n] += (g[n] - cur[n]) * m;
    const th = rad(cur.th + yaw + sway * 7 + 5 * Math.sin(t * .22) * mo), e = rad(clamp(cur.e + pit, 4, 86)); at.set(cur.x, cur.y, cur.z); cam.position.set(at.x + Math.sin(th) * Math.cos(e) * cur.r, at.y + Math.sin(e) * cur.r, at.z + Math.cos(th) * Math.cos(e) * cur.r); cam.lookAt(at); cam.updateMatrixWorld();
    rpm += (d.fan - rpm) * (1 - Math.exp(-dt * .9)); if (rpm < 1) rpm = 0; const step = rpm / 40 / 60 * TAU * dt * mo;      // 40 times slower than the real fan: at full speed the blades blur into a still ring
     ang = (ang - step) % TAU; U.uA.value = ang; U.uBlur.value = Math.min(step, TAU);
    U.uT.value = t; U.uZ.value = Z; U.uSel.value = sel; U.uLoad.value = d.load; U.uMem.value = d.mem * 6; U.uOff.value = +!!d.off; U.uProj.value = h * R.getPixelRatio() / (2 * Math.tan(rad(cam.fov) / 2)); U.uPx.value = SC * h / (2 * Math.tan(rad(cam.fov) / 2)) / cur.r;
    R.render(sc, cam); frames++;
    const pin = (el, x, y, z, o) => { v.set(x, y, z).project(cam); const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h, ew = el.offsetWidth; el.style.opacity = o; el.style.transform = `translate(${clamp(X - ew / 2, 6, w - ew - 6)}px,${Y}px)` };
    const inside = ease((Z - .6) / .35); BAY.forEach(([x, z], i) => pin(tags[i], x, BOARD, z + (CH / 2 + .34) * SC, inside * (Z > 1.1 && i !== sel ? 1 - ease((Z - 1.1) / .4) : 1))); pin(tags[4], 0, 7.4, -6, 1 - ease(Z / .35));
  }
  let seen = false, met = false, last = 0, raf = 0;
  const tick = now => { raf = requestAnimationFrame(tick); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; size(); if (w) render(dt) }, run = () => { const go = seen && !document.hidden; if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(tick) } if (!go && raf) { cancelAnimationFrame(raf); raf = 0 } };
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; run() }).observe(canvas);
  new IntersectionObserver(e => { if (!met && e.at(-1).isIntersecting) { met = true; setTimeout(() => { if (tZ === 0 && !touched) go(-1) }, 1600) } }, { threshold: .6 }).observe(canvas);      // the first time you see it: a moment outside, then dive in
  document.addEventListener('visibilitychange', run);
  let touched = false; function go(i) { sel = i; if (i >= 0) look = i; tZ = i === -2 ? 0 : i === -1 ? 1 : 2; if (i === -2) sel = -1; tYaw = tPit = 0; onZoom(i) }
  // drag to look around, pinch to zoom, tap a VCU to open it
  const ptr = new Map(); let moved = 0, pin0 = 0, z0 = 0; const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }, snap = () => { const n = Math.round(clamp(tZ, 0, 2)); go(n === 0 ? -2 : n === 1 ? -1 : sel >= 0 ? sel : near()) };
  const near = (X = 0, Y = 0) => { let b = 0, m = 1e9; BAY.forEach(([x, z], i) => { v.set(x, LIFT, z).project(cam); const q = Math.hypot(v.x - X, v.y - Y); if (q < m) { m = q; b = i } }); return b };
  canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 1) moved = 0; if (ptr.size === 2) { pin0 = gap(); z0 = tZ; moved = 99; touched = true } });
  addEventListener('pointermove', e => { const q = ptr.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse' && w) { const b = canvas.getBoundingClientRect(); mxp = e.clientY > b.top && e.clientY < b.bottom ? clamp((e.clientX - b.left) / w * 2 - 1, -1, 1) : 0 } return }
    const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; if (ptr.size === 2) { tZ = clamp(z0 + Math.log2(gap() / pin0) * 1.1, 0, 2); if (tZ > 1.05 && sel < 0) sel = look = near(); return } moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { touched = true; const lim = tZ < .5 ? 1e9 : 55; tYaw = clamp(tYaw - dx * .35, -lim, lim); if (e.pointerType === 'mouse') tPit = clamp(tPit + dy * .2, -40, 30) } });
  const up = e => { if (!ptr.delete(e.pointerId)) return; if (ptr.size === 1 && moved >= 99) snap(); else if (!ptr.size && moved < 6 && e.type === 'pointerup') { touched = true; if (Z < .5) return go(-1); const b = canvas.getBoundingClientRect(), X = (e.clientX - b.left) / w * 2 - 1, Y = 1 - (e.clientY - b.top) / h * 2; let hit = -1; BAY.forEach(([x, z], i) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of [-1, 1]) for (const f of [-.5 * CH, .5 * CH + .5]) { v.set(x + q * CW / 2 * SC, LIFT, z + f * SC).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } if (X > x0 && X < x1 && Y > y0 && Y < y1) hit = i }); if (hit >= 0) onPick(hit) } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // scroll with the mouse over the window: down zooms in, up zooms out, and the page stays put. A trackpad pinch works too.
  // A scroll that began on the page and only passes over the window keeps scrolling the page
  let wheel = 0, paged = -1e9, dir = 0; addEventListener('scroll', () => paged = performance.now(), { passive: true });
  canvas.parentElement.addEventListener('wheel', e => { const pinch = e.ctrlKey; if (!pinch && !wheel && performance.now() - paged < 160) return; e.preventDefault(); touched = true;
    const dz = pinch ? -e.deltaY * .012 : e.deltaY * (e.deltaMode ? 33 : 1) * .0025; if (dz) dir = Math.sign(dz); tZ = clamp(tZ + dz, 0, 2);
    if (tZ > 1.05 && sel < 0) { const b = canvas.getBoundingClientRect(); sel = look = near((e.clientX - b.left) / w * 2 - 1, 1 - (e.clientY - b.top) / h * 2) }      // towards the VCU under the mouse
    clearTimeout(wheel); wheel = setTimeout(() => { wheel = 0; if (!pinch) tZ = dir > 0 ? Math.ceil(tZ - .04) : Math.floor(tZ + .04); snap() }, 260) }, { passive: false });
  canvas.addEventListener('gesturestart', e => e.preventDefault());
  return { set(x) { d = x }, view(i) { touched = true; go(i) }, debug: () => ({ w, h, Z, sel, rpm: Math.round(rpm), turn: ang, frames, dots: dots.geometry.attributes.position.count }) };
}
