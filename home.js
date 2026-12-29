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
const PALC = ['#ffe08a', '#8fd0ff', '#d276ff', '#9aa7ff', '#46ffd6'];                                       // the five colours of the sea and the block, one per zone
const FAM = [1.5, 4, 8, 14, 35], FAMC = ['#ffe08a', '#8fd0ff', '#d276ff', '#5b8cff', '#46ffd6'], FAMN = ['Sunlight', 'Twilight', 'Midnight', 'Abyssal', 'Hadal'];
// The family inside the drive, to scale by download size. In Sunlight's 844 MB: 1, then 2.9, 4.7, 8.2 and 20.4 GB (4-bit sizes of the same class of model; estimates until each
// one is out). All start at the top of the drive and each reaches deeper: 1 to 4.6 of the 5 layers of slots. famBox = width, depth. famPos is filled in once the drive is placed
const famBox = [[1, 1], [3.4, 1.6], [5.6, 2.4], [9.7, 3.3], [24.2, 4.6]].map(([v, d]) => new T.Vector2(Math.sqrt(v / d) * .2258, d * .1121)), famPos = famBox.map(() => new T.Vector3());
const TILES = 60, perm = [...Array(TILES).keys()]; for (let i = TILES - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]] }
const rank = []; perm.forEach((t, r) => rank[t] = r);
const wsum = FAM.reduce((a, b) => a + b);

const aA = new Float32Array(N * 4), aB = new Float32Array(N * 4);
for (let l = 0, k = 0; l < L; l++) for (let i = 0; i < G; i++) for (let j = 0; j < G; j++, k++) {
  const h = rnd();
  aA.set([i / (G - 1) * 2 - 1, j / (G - 1) * 2 - 1, l, h], k * 4);
  let u = rnd() * wsum, m = 0; while (m < 4 && u > FAM[m]) u -= FAM[m++];
  const t = Math.floor(rnd() * TILES);
  aB.set([rank[t] + 1000 * t, m, rnd(), rnd()], k * 4);   // tile and its rank packed: tile = floor(x / 1000)
}
const geo = new T.BufferGeometry();
geo.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
geo.setAttribute('a', new T.BufferAttribute(aA, 4)); geo.setAttribute('b', new T.BufferAttribute(aB, 4));
geo.boundingSphere = new T.Sphere(new T.Vector3(), 50);

// ---------- sixty mini viperfish, one per task, for "SwiftUI that compiles". Each point belongs to the fish of its tile
// fs = x, y, z in a fish one unit long with its nose at -x, brightness   fp = place in the school, seed
(() => {
  const fs = new Float32Array(N * 4), fp = new Float32Array(N * 3), H = s => .074 * (1 - s) ** .75 + .009, line = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  // places nearest the middle go to the fish that light up first
  const spots = []; for (let r = 0; r < 10; r++) for (let c = 0; c < 6; c++) spots.push([(c - 2.5 + (r % 2 ? .25 : -.25)) * .62 + (rnd() - .5) * .04, (4.5 - r) * .285 + (rnd() - .5) * .05]);
  spots.sort((a, b) => Math.hypot(a[0] / 1.8, a[1] / 1.4) - Math.hypot(b[0] / 1.8, b[1] / 1.4)); const seeds = spots.map(() => rnd());
  const teeth = [[.1, .05], [.35, .06], [.6, .075], [.9, .1]];
  for (let i = 0; i < N; i++) {
    const rk = Math.round(aB[i * 4] % 1000), u = rnd(), t = rnd(), z = (rnd() - .5) * .03; let p, b = .8;
    if (u < .3) p = [-.27 + .69 * t, (rnd() < .5 ? 1 : -1) * H(t)];                                               // back and belly
    else if (u < .4) { p = [-.27 + .69 * t, (rnd() * 2 - 1) * H(t)]; b = .28 }                                      // scales
    else if (u < .5) p = [-.27 - .2 * t, .03 + .052 * Math.sqrt(1 - t * t)];                                        // skull
    else if (u < .56) p = line([-.26, .01], [-.47, .03], t);                                                       // upper jaw
    else if (u < .66) { p = line([-.25, -.03], [-.5, -.105], t); p[1] -= rnd() * .022 * (1 - t) }                   // lower jaw
    else if (u < .77) { const [k, l] = teeth[Math.floor(rnd() * 4)], up = rnd() < .45; p = up ? line([-.26, .01], [-.47, .03], k) : line([-.25, -.03], [-.5, -.105], k); p[1] += (up ? -.62 : 1) * l * t; b = 1.15 }   // fangs
    else if (u < .8) { p = [-.355 + Math.cos(t * 6.283) * .015, .052 + Math.sin(t * 6.283) * .015]; b = 1.5 }       // eye
    else if (u < .85) { p = [-.16 - .27 * t, .075 + .13 * Math.sin(t * 1.9)]; b = .6 }                              // the long ray
    else if (u < .875) { p = [-.43 + (rnd() - .5) * .022, .198 + (rnd() - .5) * .022]; b = 1.7 }                    // its light
    else if (u < .94) { p = line([.41, 0], [.5, rnd() < .5 ? .075 : -.075], t); p[1] += (rnd() - .5) * .02 * t }    // tail
    else { const s = (Math.floor(rnd() * 11) + .5) / 11; p = [-.25 + .62 * s, -H(s) * .62]; b = 1.4 }               // lights along the belly
    fs.set([p[0], p[1], z, b], i * 4); fp.set([...spots[rk], seeds[rk]], i * 3);
  }
  geo.setAttribute('fs', new T.BufferAttribute(fs, 4)); geo.setAttribute('fp', new T.BufferAttribute(fp, 3));
})();

// ---------- a MacBook and a Mac mini made of the same points, for "Homemade. No cloud."
// Outlines [x, z] and keys [x0, z0, x1, z1] measured from "M2 Macbook Air Model" by mynkdzgn (sketchfab.com/mayanksingh1811), CC BY 4.0, scaled to 3 wide
// m = x, y, z, height on the screen (0 to 1, or -1 for the body)   mc = colour, brightness
const MAC = { top: [[1.5007,-.9447],[1.5003,.9544],[1.4974,.9735],[1.4878,1.0008],[1.4782,1.0176],[1.4593,1.0396],[1.4441,1.0516],[1.4185,1.0652],[1.4,1.0709],[1.3712,1.0741],[-1.3698,1.0741],[-1.3891,1.0727],[-1.408,1.0684],[-1.426,1.0613],[-1.4428,1.0516],[-1.4647,1.0327],[-1.4768,1.0176],[-1.4865,1.0008],[-1.496,.9735],[-1.4993,.9447],[-1.4993,-.9447],[-1.4978,-.964],[-1.4935,-.9828],[-1.4865,-1.0008],[-1.471,-1.0254],[-1.4579,-1.0396],[-1.4428,-1.0516],[-1.426,-1.0613],[-1.408,-1.0684],[-1.3891,-1.0727],[-1.3698,-1.0741],[-1.1205,-1.0742],[1.3809,-1.0738],[1.4,-1.0709],[1.4274,-1.0613],[1.4441,-1.0516],[1.4661,-1.0327],[1.4833,-1.0094],[1.4917,-.992],[1.4992,-.964]], bot: [[1.3002,1.0432],[-1.2988,1.0432],[-1.3241,1.0413],[-1.3488,1.0356],[-1.3835,1.0204],[-1.4045,1.0062],[-1.4313,.9793],[-1.4515,.9472],[-1.4641,.9114],[-1.4683,.8736],[-1.4678,-.8863],[-1.4641,-.9113],[-1.4515,-.9472],[-1.4389,-.9691],[-1.4141,-.9979],[-1.3943,-1.0137],[-1.3607,-1.0314],[-1.3241,-1.0413],[-1.2988,-1.0432],[1.3002,-1.0432],[1.3254,-1.0413],[1.3621,-1.0314],[1.3849,-1.0204],[1.4059,-1.0062],[1.4327,-.9793],[1.4529,-.9472],[1.4655,-.9113],[1.4697,-.8736],[1.4692,.8863],[1.4655,.9114],[1.4529,.9472],[1.4327,.9793],[1.4155,.9979],[1.3849,1.0204],[1.3621,1.0314],[1.3254,1.0413]], lid: [[-1.4993,.9492],[-1.4993,-.949],[-1.4964,-.9756],[-1.4839,-1.009],[-1.4626,-1.0376],[-1.4417,-1.0544],[-1.4093,-1.0692],[-1.374,-1.0742],[1.3829,-1.0739],[1.4006,-1.0714],[1.426,-1.0629],[1.4491,-1.0493],[1.4687,-1.031],[1.4794,-1.0167],[1.4913,-.9928],[1.498,-.9668],[1.4992,-.949],[1.4992,.9492],[1.4964,.9758],[1.4839,1.0092],[1.4687,1.0312],[1.4417,1.0545],[1.4093,1.0694],[1.374,1.0744],[-1.383,1.0741],[-1.4093,1.0694],[-1.4261,1.0631],[-1.4417,1.0545],[-1.4626,1.0377],[-1.4794,1.0169],[-1.4879,1.0012],[-1.4964,.9758]], scr: [[-1.4484,-.9008],[-1.4484,.9483],[-1.4453,.9701],[-1.4365,.9894],[-1.4266,1.0017],[-1.4096,1.0144],[-1.3898,1.0218],[-1.3731,1.0235],[-.1948,1.0232],[-.1808,1.0174],[-.1716,1.0054],[-.1676,.9605],[-.1579,.9493],[-.1464,.9463],[.1603,.946],[.1688,.9489],[.1772,.9573],[.1801,.9658],[.1803,.9942],[.1825,1.0054],[.1918,1.0174],[.2058,1.0232],[1.3731,1.0235],[1.3898,1.0218],[1.4049,1.0168],[1.4185,1.0087],[1.4302,.9978],[1.4436,.9752],[1.4483,.9483],[1.4483,-.9008]], pad: [[-.5773,.2034],[.5804,.2034],[.5943,.2052],[.6102,.2124],[.6184,.2191],[.6269,.2302],[.6322,.2431],[.6341,.257],[.634,.948],[.6322,.9584],[.6285,.9682],[.623,.9772],[.6158,.9848],[.6072,.991],[.5977,.9953],[.5804,.9982],[-.5773,.9982],[-.5946,.9953],[-.6071,.9891],[-.6153,.9824],[-.6238,.9713],[-.6292,.9584],[-.631,.9445],[-.6309,.2535],[-.6292,.2431],[-.6254,.2333],[-.6153,.2191],[-.6071,.2124],[-.5979,.2075],[-.5878,.2044]], well: [[-1.3736,.1378],[-1.3736,-.9074],[-1.3713,-.9216],[-1.3648,-.9343],[-1.3547,-.9445],[-1.342,-.951],[-1.3278,-.9532],[1.3337,-.9532],[1.3478,-.951],[1.366,-.9398],[1.3772,-.9216],[1.3794,-.9074],[1.3794,.1378],[1.3772,.1519],[1.3707,.1647],[1.3606,.1748],[1.3478,.1813],[1.3337,.1835],[-1.3278,.1835],[-1.342,.1813],[-1.3602,.1701],[-1.3713,.1519]], keys: [[-0.5515,-0.0113,0.3695,0.1513],[-1.3477,-.1917,-.9442,-.0291],[-1.3471,-.3765,-1.0372,-.2139],[-1.3463,-.74,-1.1783,-.5774],[-1.346,-.9227,-1.0848,-.7601],[-1.3456,-.0108,-1.1776,.1517],[-1.3452,-.5566,-1.084,-.394],[-1.159,-.0108,-.991,.1517],[-1.1588,-.74,-.9908,-.5774],[-1.0668,-.9223,-.8988,-.7598],[-1.0652,-.5575,-.8972,-.3949],[-1.018,-.3748,-.85,-.2122],[-.9714,-.0108,-.8034,.1517],[-.9713,-.74,-.8033,-.5774],[-.9247,-.1928,-.7567,-.0303],[-.8793,-.9223,-.7113,-.7598],[-.8777,-.5575,-.7097,-.3949],[-.8305,-.3748,-.6625,-.2122],[-.7859,-.0099,-.5684,.1527],[-.7839,-.74,-.6158,-.5774],[-.7372,-.1928,-.5692,-.0303],[-.6918,-.9223,-.5238,-.7598],[-.6903,-.5575,-.5222,-.3949],[-.643,-.3748,-.475,-.2122],[-.5964,-.74,-.4283,-.5774],[-.5497,-.1928,-.3817,-.0303],[-.5044,-.9223,-.3363,-.7598],[-.5028,-.5575,-.3347,-.3949],[-.4556,-.3748,-.2875,-.2122],[-.4089,-.74,-.2409,-.5774],[-.3623,-.1928,-.1942,-.0303],[-.3169,-.9223,-.1488,-.7598],[-.3153,-.5575,-.1472,-.3949],[-.2681,-.3748,-.1,-.2122],[-.2214,-.74,-.0534,-.5774],[-.1748,-.1928,-.0067,-.0303],[-.1294,-.9223,.0386,-.7598],[-.1278,-.5575,.0402,-.3949],[-.0806,-.3748,.0874,-.2122],[-.0339,-.74,.1341,-.5774],[.0127,-.1928,.1807,-.0303],[.0581,-.9223,.2261,-.7598],[.0597,-.5575,.2277,-.3949],[.1069,-.3748,.2749,-.2122],[.1535,-.74,.3216,-.5774],[.2002,-.1928,.3682,-.0303],[.2456,-.9223,.4136,-.7598],[.2471,-.5575,.4152,-.3949],[.2944,-.3748,.4624,-.2122],[.341,-.74,.5091,-.5774],[.3872,-.0099,.6047,.1527],[.3876,-.1928,.5557,-.0303],[.433,-.9223,.6011,-.7598],[.4346,-.5575,.6027,-.3949],[.4818,-.3748,.6499,-.2122],[.5285,-.74,.6965,-.5774],[.5751,-.1928,.7432,-.0303],[.6197,-.0108,.7878,.1517],[.6205,-.9223,.7886,-.7598],[.6221,-.5575,.7901,-.3949],[.6693,-.3748,.8374,-.2122],[.716,-.74,.884,-.5774],[.7626,-.1928,.9306,-.0303],[.8072,.069,.9753,.1517],[.808,-.9223,.976,-.7598],[.8096,-.5575,.9776,-.3949],[.8568,-.3748,1.0248,-.2122],[.9035,-.74,1.0715,-.5774],[.9483,-.1928,1.35,-.0303],[.9934,-.01,1.1614,.0622],[.9934,.087,1.1614,.1517],[.9955,-.9223,1.1635,-.7598],[.9971,-.5575,1.1651,-.3949],[1.0408,-.3749,1.3521,-.2124],[1.0883,-.7408,1.3515,-.5783],[1.1816,.069,1.3497,.1517],[1.1845,-.5575,1.3526,-.3949]], tid: [1.2668,-.8461,.0506] };
// The Mac mini stands to the right, at the same scale: 12.7 x 12.7 x 5 cm next to a laptop 30.41 cm wide
const CM = 3 / 30.41, MINI = { x: 2.72, z: -.32, y: -.825 }, DUO = -.92;                                       // DUO moves the pair so its middle is at 0
const APPLE = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
(() => {
  const col = h => { const c = new T.Color().setStyle(h, T.LinearSRGBColorSpace); return [c.r, c.g, c.b] };
  const SILVER = col('#a9c4e6'), KEY = col('#5f86c8'), ICE = col('#eef7ff'), SUN = col('#ffe08a'), SKY = col('#8fd0ff'), TEAL = col('#46ffd6'), VIO = col('#d276ff');
  const KZ = .987;                                                                                              // the traced model is 1.3% too deep; Apple says 30.41 x 21.5 x 1.13 cm
  const Y0 = -.74, HZ = -1.053, A = rad(109), sA = Math.sin(A), cA = Math.cos(A), z0 = MAC.scr[0][1], zh = 1.0238 - z0;
  const within = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c };
  // evenly spaced dots along a closed outline
  const along = (P, gap, f) => { const Q = [...P, P[0]], len = Q.slice(1).map((q, i) => Math.hypot(q[0] - Q[i][0], q[1] - Q[i][1])), tot = len.reduce((a, b) => a + b), n = Math.max(6, Math.round(tot / gap));
    for (let k = 0, i = 0, at = 0; k < n; k++) { const d = k / n * tot; while (i < len.length - 1 && d > at + len[i]) at += len[i++]; const t = len[i] ? (d - at) / len[i] : 0; f(mix(Q[i][0], Q[i + 1][0], t), mix(Q[i][1], Q[i + 1][1], t)) } };
  const grid = (x0, z0, x1, z1, gap, f) => { const nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) f(x0 + (i + .5) / nx * (x1 - x0), z0 + (k + .5) / nz * (z1 - z0)) };
  const round = (x0, z0, x1, z1, r) => { const P = []; for (const [cx, cz, a] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180], [x1 - r, z0 + r, 270]]) for (let k = 0; k < 4; k++) P.push([cx + Math.cos(rad(a + k * 30)) * r, cz + Math.sin(rad(a + k * 30)) * r]); return P };
  // what the screen shows: an editor with a file list and lines of code. [x from, x to, line, colour]
  const ROWS = 17, bars = []; { let ind = 0; for (let i = 0; i < ROWS; i++) { ind = clamp(ind + [1, 1, 0, 0, -1, 1, 0, -1][Math.floor(rnd() * 8)], 0, 4); let x = .27 + ind * .045; const n = 1 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const w = .05 + rnd() * .15; if (x + w > .95) break; bars.push([x, x + w, i, [SUN, col('#86ccff'), TEAL, VIO, ICE][Math.floor(rnd() * 5)]]); x += w + .025 } if (i % 2 === 0 && i < 13) bars.push([.05, .1 + rnd() * .08, i, KEY]) } }
  const pixel = (u, v) => {
    if (v > .945) return v > .957 && v < .985 && (u > .03 && u < .3 && (u * 22 % 1) < .6 || u > .8 && u < .97 && (u * 26 % 1) < .5) ? [SKY, .45] : [KEY, .1];                                   // menu bar, either side of the notch
    const q = (.9 - v) / .87 * ROWS, line = Math.floor(q); if (q - line < .5) for (const b of bars) if (b[2] === line && u > b[0] && u < b[1]) return [b[3], b[3] === KEY ? .5 : .75];
    return [KEY, u < .22 ? .15 : .085];
  };
  const logo = new Path2D(APPLE), pen = document.createElement('canvas').getContext('2d');
  function build(s) {
    const e = Math.max(1, s);                                                                                  // outlines stay loose enough to read as dots
    const pts = [], body = (x, y, z, c, al) => pts.push([x, Y0 + y, z * KZ, -1, ...c, al]);
    const lid = (x, z, dy, c, al, lit) => { const d = (z - HZ) * KZ; pts.push([x, Y0 + d * sA + dy * cA, HZ * KZ + d * cA - dy * sA, lit ? clamp((z - z0) / zh) : -1, ...c, al]) };
    // base: the top edge, the side, and the narrower underside
    along(MAC.top, .021 * e, (x, z) => { if (Math.abs(x) > .32 || z < 1) body(x, 0, z, SILVER, .62) });
    along(MAC.top, .036 * e, (x, z) => body(x, -.036, z, SILVER, .2));
    along(MAC.bot, .024 * e, (x, z) => body(x, -.078, z, SILVER, .36));
    for (let x = -.32; x < .32; x += .021 * e) body(x, -.01, 1.074 - .024 * Math.min(1, (.32 - Math.abs(x)) / .03), ICE, .6);                // the scoop you open it with
    // deck, keyboard well, keys, Touch ID, trackpad
    grid(-1.5, -1.074, 1.5, 1.074, .034 * s, (x, z) => { if (within(MAC.top, x * 1.012, z * 1.015) && !within(MAC.well, x, z) && !within(MAC.pad, x, z)) body(x, 0, z, KEY, .2) });
    along(MAC.well, .024 * e, (x, z) => body(x, -.004, z, SILVER, .28));
    for (const k of MAC.keys) { along(round(...k, .022), .0215 * e, (x, z) => body(x, 0, z, SKY, .42)); const p = .045; if (k[3] - k[1] > .12) grid(k[0] + p, k[1] + p, k[2] - p, k[3] - p, .03 * s, (x, z) => body(x, 0, z, KEY, .3)) }
    { const [x, z, r] = MAC.tid; along(round(x - .084, z - .081, x + .084, z + .081, .022), .0215 * e, (a, b) => body(a, 0, b, SKY, .42)); for (let i = 0; i < 26; i++) body(x + Math.cos(i / 26 * 6.2832) * r, 0, z + Math.sin(i / 26 * 6.2832) * r, SUN, .7) }
    along(MAC.pad, .021 * e, (x, z) => body(x, 0, z, SILVER, .5)); grid(-.632, .2, .634, .997, .042 * s, (x, z) => { if (within(MAC.pad, x, z)) body(x, 0, z, KEY, .16) });
    // ports: MagSafe and two USB-C on the left, headphones on the right
    for (const [a, b, h] of [[-.925, -.752, .015], [-.694, -.61, .013], [-.548, -.464, .013]]) along(round(a, -h, b, h, h * .95), .011, (z, y) => body(-1.503, y - .029, z, ICE, .5));
    for (let i = 0; i < 9; i++) body(1.503, -.036 + Math.sin(i * .698) * .015, -.834 + Math.cos(i * .698) * .015, ICE, .6);
    // lid: front edge, back edge, display with its notch, camera
    along(MAC.lid, .021 * e, (x, z) => lid(x, z, 0, SILVER, .62)); along(MAC.lid, .026 * e, (x, z) => lid(x, z, .0335, SILVER, .3));
    along(MAC.scr, .021 * e, (x, z) => lid(x, z, -.002, SKY, .42)); for (let i = 0; i < 8; i++) lid(Math.cos(i * .785) * .011, 1.0005 + Math.sin(i * .785) * .011, -.002, TEAL, .4);
    grid(-1.4484, z0, 1.4483, 1.0238, Math.max(.0212, .0222 * s), (x, z) => { if (within(MAC.scr, x, z)) lid(x, z, -.002, ...pixel((x + 1.4484) / 2.8967, (z - z0) / zh), true) });
    // Mac mini, in cm from the middle of its foot: rounded walls, flat top with the logo, the round foot, and the front ports
    // w tells the shader which way a dot faces, so the far side can fade: -10 minus the angle for walls, -20 for the top, -30 for the foot
    const TOP = -20, FOOT = -30, mini = (x, y, z, c, al, w) => { const n = v => Math.sign(v) * Math.max(0, Math.abs(v) - 3.8);
      pts.push([MINI.x + x * CM, MINI.y + y * CM, MINI.z + z * CM, w ?? -10 - (Math.atan2(n(z), n(x)) + 6.2832) % 6.2832, ...c, al, 1]) };
    const box = (h, r) => { const P = []; for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let k = 0; k <= 9; k++) P.push([sx * (h - r) + Math.cos(rad(a + k * 10)) * r, sz * (h - r) + Math.sin(rad(a + k * 10)) * r]); return P };
    const wall = box(6.35, 2.55), top = box(6.28, 2.48), g = e / CM, f = s / CM;
    along(wall, .021 * g, (x, z) => mini(x, 4.95, z, SILVER, .66, TOP)); along(wall, .022 * g, (x, z) => mini(x, .67, z, SILVER, .6));
    const rows = Math.round(4 / (.036 * f)); for (let i = 1; i < rows; i++) along(wall, .036 * f, (x, z) => mini(x, .67 + 4.28 * i / rows, z, KEY, .4));
    grid(-6.35, -6.35, 6.35, 6.35, .036 * f, (x, z) => { if (within(top, x, z)) mini(x, 5, z, KEY, .36, TOP) });
    grid(-1.85, -1.85, 1.85, 1.85, .0205 * g, (x, z) => { if (pen.isPointInPath(logo, x / 3.7 * 24 + 12, z / 3.7 * 24 + 12)) mini(x, 5, z, ICE, .72, TOP) });
    for (const [r, y, al] of [[5.36, .55, .3], [4.7, 0, .3]]) { const n = Math.round(6.2832 * r / (.026 * g)); for (let i = 0; i < n; i++) mini(Math.cos(i / n * 6.2832) * r, y, Math.sin(i / n * 6.2832) * r, SILVER, al, FOOT) }
    for (const x of [-3.8, -2.3]) along(round(x - .18, 1.79, x + .18, 2.71, .17), .13, (a, b) => mini(a, b, 6.37, ICE, .6));
    for (let i = 0; i < 12; i++) mini(3.5 + Math.cos(i * .5236) * .25, 2.25 + Math.sin(i * .5236) * .25, 6.37, ICE, .6);
    for (let i = 0; i < 9; i++) mini(2.3 + (i % 3 - 1) * .05, 2.25 + (Math.floor(i / 3) - 1) * .05, 6.38, ICE, .8);        // the light that shows it's awake
    return pts;
  }
  let s = .7, pts = build(s); while (pts.length > N) pts = build(s *= 1.012);                                  // the finest spacing this many dots can fill
  for (let i = 0, n = pts.length; pts.length < N; i++) { const q = pts[i * 7 % n]; pts.push([...q.slice(0, 7), 0, q[8]]) }           // spares sit unlit on top of others
  // the body wears the block's colours in the block's order: teal at the front edge, deep blue, purple, light blue, yellow along the top of the lid. Code and lights keep their own
  const PAL = ['#2fe6c4', '#3f6cff', '#b45cff', '#7cc4ff', '#ffdc7a'].map(col), body = new Set([SILVER, KEY, SKY].map(String));
  for (const q of pts) if (body.has(String(q.slice(4, 7)))) { const up = q[8] ? (q[1] - MINI.y) / CM / 5 : q[1] - Y0, k = clamp(q[8] ? (up > .995 ? .6 + .4 * (.5 - (q[2] - MINI.z) / CM / 12.7) : .6 * up) : up > .05 ? .46 + .54 * up / 2.02 : .46 * (1.074 - q[2]) / 2.148) * 3.999, i = Math.floor(k); for (let j = 0; j < 3; j++) q[4 + j] = mix(PAL[i][j], PAL[i + 1][j], k - i) }
  for (const q of pts) q[0] += DUO;
  pts.sort((a, b) => a[1] - b[1]);                                                                             // bottom layers build the base, top layers the screen
  const m = new Float32Array(N * 4), c = new Float32Array(N * 4); pts.forEach((q, i) => { m.set(q.slice(0, 4), i * 4); c.set(q.slice(4, 8), i * 4) });
  geo.setAttribute('m', new T.BufferAttribute(m, 4)); geo.setAttribute('mc', new T.BufferAttribute(c, 4));
})();

// ---------- the viperfish the same points turn into at the end of the story. Fish space: +z is forward, the jaw hinge is near the origin.
// f = x, y, z, jaw (+1 turns with the skull, -1 with the lower jaw)   n = normal, kind (0 skin, 1 light, 2 mouth and throat, 3 tooth, 4 eye)   c = colour, brightness
(() => {
  const pts = [], dens = N / 28672, TAU = Math.PI * 2, MY = -.05, col = h => { const c = new T.Color().setStyle(h, T.LinearSRGBColorSpace); return [c.r, c.g, c.b] };
  const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], clamp(t)));
  const DEEP = col('#3f6fd8'), BLUE = col('#8fd0ff'), TEAL = col('#46ffd6'), SUN = col('#ffe08a'), ICE = col('#eef7ff'), VIO = col('#b45cff');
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
    const loose = clamp(1 - s / .7) * .05; put(Math.cos(a) * w, Math.sin(a) * h, -s + (rnd() - .5) * loose, 0, Math.cos(a) / w, Math.sin(a) / h, 0, 0, blend(blend(BLUE, DEEP, .3 + back * .6), VIO, .15 + 1.1 * s / LEN), .62) }
  // tail to nose in the same order as the layers, so the block stretches into the fish instead of exploding
  pts.length = N; pts.forEach(q => q.k = q[2] + (rnd() - .5) * .9); pts.sort((a, b) => a.k - b.k);
  const f = new Float32Array(N * 4), n = new Float32Array(N * 4), c = new Float32Array(N * 4);
  pts.forEach((q, i) => { const m = Math.hypot(q[4], q[5], q[6]) || 1; f.set(q.slice(0, 4), i * 4); n.set([q[4] / m, q[5] / m, q[6] / m, q[7]], i * 4); c.set(q.slice(8, 12), i * 4) });
  geo.setAttribute('ff', new T.BufferAttribute(f, 4)); geo.setAttribute('fn', new T.BufferAttribute(n, 4)); geo.setAttribute('fc', new T.BufferAttribute(c, 4));
})();

const U = {
  uT: { value: 0 }, uEx: { value: 0 }, uLora: { value: 0 }, uTrain: { value: 0 }, uCalm: { value: 0 }, uGrid: { value: 0 }, uPass: { value: 16 }, uBase: { value: 16 }, uTint: { value: new T.Color() }, uDim: { value: 0 }, uAll: { value: 60 }, uBaseC: { value: new T.Color(.36, .74, 1) }, uTone: { value: new T.Color() }, uToneA: { value: 0 },
  uQ: { value: 0 }, uS: { value: 1 }, uFam: { value: 0 }, uProj: { value: 500 }, uI: { value: 1 }, uCamD: { value: 7 },
  uOff: { value: new T.Vector3() }, uUsb: { value: 0 }, uFlee: { value: 0 }, uDS: { value: 1 }, uDO: { value: new T.Vector3() }, uMS: { value: 1 }, uMO: { value: new T.Vector3() }, uMA: { value: 1 }, uSea: { value: 0 }, uW: { value: 0 }, uSpin: { value: 0 }, uWide: { value: 1 }, uMac: { value: 0 }, uFish: { value: 0 }, uJaw: { value: 0 }, uMaw: { value: 0 }, uFM: { value: new T.Matrix4() }, uEye: { value: new T.Vector3() }, uMax: { value: 9 },
  uFC: { value: famPos }, uFS: { value: famBox }, uCol: { value: PALC.map(c => new T.Color(c)) }, uFCol: { value: FAMC.map(c => new T.Color(c)) },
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
    // the block's colours by height: teal in the troughs, deep blue, Midnight's purple, light blue, yellow on the crests
    vec3 seaCol(float h){ vec3 t=vec3(.1,.82,.68), d=vec3(.13,.27,.86), v=vec3(.68,.3,1.), l=vec3(.5,.8,1.), y=vec3(1.,.84,.42);
      return h<-.1?mix(t,d,smoothstep(-.3,-.1,h)):h<.05?mix(d,v,smoothstep(-.1,.05,h)):h<.2?mix(v,l,smoothstep(.07,.2,h)):mix(l,y,smoothstep(.2,.36,h)); }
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
  // The whirlpool that turns the sea into the block. uW runs 0 to 1. Every dot has a turn u: the water nearest the eye drains first and becomes the
  // bottom layer, the far edge of the sea goes last and becomes the top one. A dot rides the shrinking surface (wR, wA), slides down the funnel (wG), then lands (wF)
  uniform float uW,uSpin; float wR,wA,wG,wF,wX,wK,cH,cF,cL;
    float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }

  // open water dragged into a spiral: cH = ridges and chop, cF = torn foam, cL = light on the ridges. Everything is stretched along the flow
  float vort(float r){ return smoothstep(.03,.24,uW)*smoothstep(8.5,2.,r); }
  void churn(vec2 c){
    float r=length(c), v=vort(r), a=atan(c.y,c.x)+3.3*log(r+.3)-1.1*uSpin-11.*uW+(ns(c*.8+7.)-.5)*.9;
    vec2 d=vec2(cos(a),sin(a)), q=d*(2.2+.3*r), e=vec2(cos(a+.09),sin(a+.09))*(2.2+.3*r);
    float n1=ns(q*3.+20.), n2=ns(q*8.+r*.9+40.), n3=ns(c*2.3+uT*.25+60.), arm=pow(.5+.5*cos(2.*a+.6),12.), arm2=pow(.5+.5*cos(3.*a+2.4),26.);
    cH=v*(.2*arm+.3*(n1-.5)+.15*(n2-.5));
    cL=v*((ns(e*3.+20.)-n1)*2.2+(ns(e*8.+r*.9+40.)-n2)*.9);
    float thread=smoothstep(.8,.97,1.-abs(2.*n1-1.))+.8*smoothstep(.82,.98,1.-abs(2.*n2-1.));                                  // thin torn lines
    cF=v*clamp(max(arm,arm2*.8)*smoothstep(.36,.66,n2*.6+n3*.5)*1.3+thread*smoothstep(.4,.68,n3)*.85+smoothstep(1.5,.6,r)*smoothstep(.4,.75,n2)*.7,0.,1.);
  }
  float gape(){ return smoothstep(.19,.44,uW); }                                                  // how far the eye has opened: from nothing, so no hole pops up
  float late(){ return smoothstep(.72,1.,uW); }
  // height of the turning water at distance r: a wide, steep bowl
  float bowl(float r){ return mix(-.75,layerY(L-1.)+mix(1.75,.12,late()),smoothstep(.03,.42,uW))-1.75/(1.+r*r*.62)*smoothstep(.02,.26,uW)*(1.-.93*late()); }
  vec2 drift(vec2 q,float u,float h){
    const float DT=.13, DL=.05; float all=1.+DT+DL, uw=clamp((uW-.2)/.78,0.,1.)*all, k=clamp(uw/max(u,1e-4),0.,1.), rim=(.62+.16*h)*gape(); wK=k;
    wX=sqrt(clamp((u-uw)/max(1.-uw,.02),0.,1.));                                                  // 0 at the eye, 1 at the rim, however much has drained
    wG=clamp((uw-u)/DT,0.,1.); wF=ease((uw-u-DT)/DL);
    float pull=mix(1.,.62,smoothstep(.06,.34,uW));                                                // the whole sea is drawn in, so the water gets denser
    wR=sqrt(dot(q,q)*pull*pull*(1.-k)+rim*rim*k);                                                           // keeps the dots evenly spread while the middle drains
    float x=min(uW,.2+.78*(u+DT)/all);
    wA=atan(q.y,q.x)+(13.*x*sqrt(x)+uSpin)/(.45+.42*wR)+wG*5.;                                    // faster towards the eye
    return vec2(cos(wA),sin(wA))*wR;
  }
  float calmer(){ return mix(1.,.62,smoothstep(.05,.4,uW))*mix(1.,smoothstep(.3,2.6,wR),smoothstep(.02,.2,uW)); }
  vec3 pour(vec2 c,vec3 w,vec3 seat,float l,float h){
    float amp=calmer()*(1.-wG);
    float y=mix(bowl(wR)+w.y*1.1*amp+cH*(1.-wG),layerY(l)+.03,pow(wG,1.25)), r=mix(wR,.11+.07*h,1.-pow(1.-wG,2.4));
    vec3 P=vec3(cos(wA)*r,y,sin(wA)*r); P.xz+=(w.xz-c)*amp;
    float t=(1.-wF)*1.4, ct=cos(t), st=sin(t); return mix(P,vec3(seat.x*ct+seat.z*st,seat.y,seat.z*ct-seat.x*st),wF);     // each layer turns into place
  }
  // colour of the turning water: the same five colours as the waves and the block, sorted into rings. Teal at the eye, then deep blue, purple, light blue and yellow at
  // the rim. Ridges only change how bright it is, and foam is a brighter shade of the same colour
  vec3 ring(){ vec3 t=vec3(.08,.86,.7), d=vec3(.1,.27,.95), v=vec3(.66,.27,1.), l=vec3(.36,.74,1.), y=vec3(1.,.8,.34); float x=wX+cH*.12;
    return x<.36?mix(t,d,smoothstep(.2,.36,x)):x<.52?mix(d,v,smoothstep(.38,.52,x)):x<.68?mix(v,l,smoothstep(.55,.68,x)):mix(l,y,smoothstep(.7,.86,x)); }
  float sorted(){ return smoothstep(.04,.24,uW); }
  vec3 brine(vec3 c,vec3 own){ return mix(c,own*(.3+.85*clamp(.42+cH*1.6+cL*1.7,0.,1.)),sorted()); }
  vec3 froth(vec3 own){ return mix(FOAM,mix(own,vec3(1.),.2)*1.15,sorted()); }
  float thin(){ return mix(1.,.16,smoothstep(0.,.22,wG)*(1.-wF))*mix(1.,.6,vort(wR)*smoothstep(1.6,.7,wR))*mix(1.,.015+.985*pow(gape(),1.6),smoothstep(.3,.9,wK)*smoothstep(.45,.1,wR-.7*gape())); }                                  // the funnel is crowded, so its dots are fainter
  float shore(){ float e=mix(1.,.6,smoothstep(.08,.4,uW)); return 1.-smoothstep(5.*e,9.*e,wR); }
`;
// the sea spot and turn for every dot of the block: a sunflower spread, ring by ring, in the order of the layers
{ const sw = new Float32Array(N * 3), o = [...Array(G * G).keys()]; for (let l = 0; l < L; l++) { for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] }
  o.forEach((k, i) => { const u = (l * G * G + k + .5) / N, r = Math.sqrt(u) * 9.6, t = (l * G * G + k) * 2.39996; sw.set([Math.cos(t) * r, Math.sin(t) * r, u], (l * G * G + i) * 3) }) }
  geo.setAttribute('sw', new T.BufferAttribute(sw, 3)); }
const mat = new T.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`
    uniform vec3 uFC[5]; uniform vec2 uFS[5]; uniform vec3 uCol[5],uFCol[5];
    uniform mat4 uFM; uniform float uWide,uBase,uDim,uAll,uToneA; uniform vec3 uEye,uTint,uBaseC,uTone; uniform float uFish,uJaw,uMaw,uMax,uSea,uMac; attribute vec3 sw,fp; uniform vec3 uOff,uMO; uniform float uMS,uMA; attribute vec4 fs,a,b,m,mc,ff,fn,fc; varying vec3 vC; varying float vA; varying float vS;
    vec3 depthCol(float z){ z=clamp(z,0.,1.)*4.; return z<1.?mix(uCol[4],uCol[3],z):z<2.?mix(uCol[3],uCol[2],z-1.):z<3.?mix(uCol[2],uCol[1],z-2.):mix(uCol[1],uCol[0],z-3.); }
    ${seaFn}${seaMove}
    void main(){
      float ln=a.z/(L-1.), adapted=step(${ADAPT0}.,a.z);
      vec3 p=vec3(a.x*W+(b.z-.5)*.03, layerY(a.z)+ripple(a.xy,a.z), a.y*W+(b.w-.5)*.03);
      p=quant(p)*uS+uOff;
      vec3 c=mix(depthCol(ln),uTone*mix(.4,1.2,ln),uToneA); float al=.42;
      // LoRA: frozen layers dim, adapted ones keep their light
      al*=mix(1.,mix(.35,1.,adapted),uLora);
      // training: a bright band sweeps down through the stack
      float band=fract(uT*.32), tb=uTrain*exp(-pow((1.-ln-band)*7.,2.))*(.4+.6*adapted);
      c=mix(c,vec3(1.,.97,.9),tb*.7); al*=1.+tb*.9;
      al*=mix(1.,.5,uQ)*mix(.3,1.,smoothstep(.09,.7,uS));
      // sea, and the whirlpool that turns it into the block
      float se=0., foam=0.;
      if(uSea>0.){
        vec2 sp=drift(sw.xy,sw.z,a.w); se=1.-wF;
        churn(sp); swell(sp,uT-.55); float old=smoothstep(.4,.12,sJ);                                             // foam left behind by the crest that just passed
        vec3 w=swell(sp,uT); float now=smoothstep(.55,.18,sJ);
        foam=max(step(a.w,max(now*1.05,old*.5)*calmer())*(1.-.7*vort(wR)),cF)*(1.-wG);                           // patchy, dot by dot
        vec3 wp=pour(sp,w,p,a.z,a.w), vd=normalize(cameraPosition-wp);
        float fres=pow(1.-max(0.,dot(sN,vd)),3.), sun=max(0.,dot(sN,normalize(vec3(.35,.5,-.8)))), glint=pow(max(0.,dot(reflect(-vd,sN),normalize(vec3(.3,.34,-.9)))),24.);
        vec3 sc=mix(mix(brine(seaCol(w.y)*(.35+.6*sun+.3*fres),ring()),froth(ring()),foam),c,wG);
        p=wp; c=mix(c,sc,se); al=mix(al,(.3+.3*foam+.2*glint)*shore(),se)*thin(); foam*=se;
      }
      // MacBook: the training light sweeps down its screen
      float mk=ease(uMac*1.35-a.w*.35), far=1.;
      if(m.w<-5.){ float an=-m.w-10.; vec3 out_=vec3(cos(an),0.,sin(an)); far=m.w<-25.?.22:m.w<-19.?1.:mix(.13,1.,smoothstep(-.08,.16,dot(out_,normalize(cameraPosition-m.xyz*uMS-uMO)))); }   // Mac mini: its far side is faint
      if(mk>0.){ float on=step(0.,m.w), sw=uTrain*on*exp(-pow((1.-m.w-fract(uT*.32))*6.,2.)); p=mix(p,m.xyz*uMS+uMO,mk); c=mix(c,mix(mc.rgb,vec3(1.,.95,.82),sw*.75),mk); 
        // every dot has its own transparency, and slow swells of light drift through, so it is made of the same stuff as the sea and the block
        float own=mix(.18,1.9,pow(a.w,1.5)), tide=.5+.5*sin(dot(m.xyz,vec3(1.9,1.5,2.4))-uT*.7+1.3*sin(m.x*2.3-m.z*1.7+uT*.35));
        own=mix(own,max(own,.62),step(m.w,-5.)); al=mix(al,mc.a*far*own*mix(.42,1.4,tide)*(1.+sw*1.1),mk); tb=mix(tb,sw*.6,mk); }
      // the school: the fish the base model gets through swim together, then the extra ones light up and join them. The rest drift in the dark, each its own way
      float rk=mod(b.x,1000.), g=ease(uGrid*1.35-a.w*.35);
      if(g>0.){
        float lit=smoothstep(rk,rk+1.,uPass), sd=fp.z, lost=1.-lit, yaw=lost*(sd-.5)*2.6, tip=lost*(fract(sd*7.)-.5)*1.1+.05*sin(uT*.8+sd*9.);
        vec3 q=fs.xyz; q.y+=.05*sin(q.x*8.-uT*mix(1.6,4.2,lit)+sd*40.)*(q.x+.5)*(q.x+.6);
        q=vec3(q.x*cos(tip)-q.y*sin(tip),q.x*sin(tip)+q.y*cos(tip),q.z); q=vec3(q.x*cos(yaw)+q.z*sin(yaw),q.y,q.z*cos(yaw)-q.x*sin(yaw));
        vec3 gp=q*.5+vec3(fp.xy*(1.+.13*lost),(fract(sd*13.)-.5)*.5)+vec3(.035*sin(uT*.5+sd*20.),.03*sin(uT*.9+sd*31.),0.);
        vec3 gc=lit*(rk<uBase-.5?uBaseC:uTint)+lost*mix(mix(vec3(.12,.24,.62),vec3(.5,.2,.86),smoothstep(.2,.7,fract(sd*17.))),uTint*.55,uDim);
        p=mix(p,gp,g); c=mix(c,gc,g); al=mix(al,fs.w*mix(.2,.62+.35*lost,lit)*(1.-smoothstep(uAll-1.,uAll,rk)),g);
      }
      // family: five blocks sized by parameter count
      int m=int(b.y+.5); float f=ease(uFam*1.3-b.z*.3);
      vec3 fp=uFC[m]+vec3(a.x*.5,ln-.5,a.y*.5)*uFS[m].xyx;
      p=mix(p,fp,f); c=mix(c,uFCol[m],f); al=mix(al,(m==0?.42:m==1?.24:m==2?.2:m==3?.16:.1)*${phone ? '1.5' : '1.'}*mix(.3,1.5,a.w),f);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float even=max(uFam,max(uSea*.8,uMac)); al*=mix(1.,.22*(1.-even)+even,smoothstep(-1.,1.6,-mv.z-uCamD));   // back of the block fades, front stays crisp
      float size=.017*(1.+tb*.4)*mix(1.,.62+.25*foam,se)*mix(1.,.88,mk)*mix(1.,.72,g)*pow(uS,.42), big=uMS>1.001?12.:1e4; al*=uMA; if(uMS>1.001) al*=smoothstep(.6,2.4,-mv.z);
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
// surface whose only job is to hide the waves behind a wave. Every dot has a seat in the block and drains into it
const seaU = U;
const seaFade = `uniform float uWide; float quiet(vec4 g){ return mix(1.,mix(.22,1.,smoothstep(-.45,.2,g.x/g.w)),uWide); }`;
const wgeo = new T.PlaneGeometry(30, 26, phone ? 150 : 240, phone ? 130 : 210); wgeo.rotateX(-Math.PI / 2); wgeo.translate(0, 0, -3);
const water = new T.Mesh(wgeo, new T.ShaderMaterial({
  uniforms: seaU, transparent: true,
  vertexShader: common + /* glsl */`uniform float uSea; ${seaFade} ${seaFn}${seaMove} varying float vA,vH;
    varying float vR,vO;
    void main(){ vO=max(.62*gape(),.2*smoothstep(.08,.24,uW)); vec2 q=position.xz; wR=vR=length(q); vec3 w=swell(q,uT); vH=w.y; churn(q); float am=calmer(); w.xz=mix(q,w.xz,am);
      gl_Position=projectionMatrix*viewMatrix*vec4(w.x,bowl(wR)+w.y*1.1*am+cH-.13*smoothstep(0.,.1,uW)-.04,w.z,1.);
      vA=mix(1.-smoothstep(5.,10.,length(q-vec2(0.,-1.))),shore(),smoothstep(0.,.2,uW)); }`,
  fragmentShader: `uniform float uW; varying float vA,vH,vR,vO; void main(){ if(vA<.04||fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))<smoothstep(.4,.6,uW)||vR<vO) discard; gl_FragColor=vec4(mix(vec3(.004,.016,.034),vec3(.006,.045,.07),smoothstep(-.1,.45,vH)),vA*.94); }`,
}));
water.frustumCulled = false; water.renderOrder = -.5; S.add(water);
// a round sheet, so no corners show when it twists
const SEA = 9.6, wl = [], step = Math.sqrt(Math.PI * SEA * SEA / (phone ? 46000 : 140000));
for (let r = 0, z = -SEA; z < SEA; z += step, r++) for (let x = -SEA + (r % 2) * step / 2; x < SEA; x += step) if (x * x + z * z < SEA * SEA) wl.push(x + (rnd() - .5) * .3 * step, z + (rnd() - .5) * .3 * step, rnd());
const wd = new Float32Array(wl), WN = wd.length / 3;
// seat x, seat z, layer, turn: ordered by distance from the eye
const wq = new Float32Array(WN * 4), dist = new Float32Array(WN), ord = new Uint32Array(WN); for (let i = 0; i < WN; i++) { ord[i] = i; dist[i] = Math.hypot(wd[i * 3], wd[i * 3 + 1]) }
ord.sort((a, b) => dist[a] - dist[b]); ord.forEach((i, k) => { const u = (k + .5) / WN; wq.set([Math.floor(rnd() * G) / (G - 1) * 2 - 1, Math.floor(rnd() * G) / (G - 1) * 2 - 1, Math.floor(u * L), u], i * 4) });
const dgeo = new T.BufferGeometry(); dgeo.setAttribute('position', new T.BufferAttribute(wd, 3)); dgeo.setAttribute('seat', new T.BufferAttribute(wq, 4));
const dots = new T.Points(dgeo, new T.ShaderMaterial({
  uniforms: seaU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: common + /* glsl */`attribute vec4 seat; uniform vec3 uCol[5]; ${seaFade} ${seaFn}${seaMove} varying vec3 vC;
    vec3 depthCol(float z){ z=clamp(z,0.,1.)*4.; return z<1.?mix(uCol[4],uCol[3],z):z<2.?mix(uCol[3],uCol[2],z-1.):z<3.?mix(uCol[2],uCol[1],z-2.):mix(uCol[1],uCol[0],z-3.); } varying float vS;
    void main(){
      float h=position.z, l=seat.z; vec2 q=drift(position.xy,seat.w,h);
      if(wF>=1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
      churn(q); swell(q,uT-.6); float old=smoothstep(.72,.25,sJ);                              // foam the last crest left behind
      vec3 w=swell(q,uT); float now=smoothstep(.68,.24,sJ);
      float lace=ns(q*4.+vec2(uT*.12,0.))*.6+ns(q*11.-vec2(uT*.2,0.))*.4;
      float foam=max(smoothstep(0.,.2,now*1.5-lace),.75*smoothstep(0.,.25,old*1.2-lace)*step(h,.55))*calmer();
      foam=max(foam*(1.-.7*vort(wR)),cF)*(1.-wG);
      vec3 P=pour(q,w,vec3(seat.x*W,layerY(l)+ripple(seat.xy,l),seat.y*W),l,h);
      vec3 vd=normalize(cameraPosition-P), sun=normalize(vec3(.32,.3,-.9));
      float up=smoothstep(-.18,.42,w.y), fr=pow(1.-max(0.,dot(sN,vd)),3.), gl=pow(max(0.,dot(reflect(-vd,sN),sun)),20.), lit=max(0.,dot(sN,normalize(vec3(.5,.7,.4))));
      vec3 c=seaCol(w.y)*(.2+.62*lit+.3*fr+.12*up)+vec3(.5,.8,1.)*gl*.35;
      vec3 own=ring(); c=mix(brine(c,own),froth(own),foam);
      vec4 mv=viewMatrix*vec4(P,1.); gl_Position=projectionMatrix*mv;
      // the funnel is crowded and several dots share a seat, so they dim on the way down and go out once they have landed
      float hush=1.-.85*smoothstep(.1,.25,uW)*(1.-smoothstep(.52,.68,uW));                            // no headline to protect in the middle of the move
      vC=mix(c,depthCol(l/(L-1.))*.6,wG)*shore()*mix(1.,quiet(gl_Position),hush*(1.-wG))*(1.-smoothstep(.55,1.,wF))*thin();
      gl_PointSize=vS=clamp((.0155+.006*foam-.004*wG*(1.-wF))*uProj/-mv.z,1.4,16.);
    }`,
  fragmentShader: `varying vec3 vC; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k,1.); }`,
}));
dots.frustumCulled = false; S.add(dots);

// ---------- a 512 GB USB drive around the block, for "Fits under a gigabyte". To scale: the block fills 844 / 512000 of the space inside.
// Inside there is room for 15 x 8 x 5 = 600 blocks: the real one and 599 faint outlines, which fill in from it once you are zoomed out.
// Sizes are for the end of the zoom, when the block is TINY; it grows and shrinks with the block, so scrolling is one long zoom out
const TINY = .0903, UL = 3.418, UW = 1.83, UH = .57, UX = -.573, UC = .74, uy = -.51, UZ = -.7917;                             // body length, width, height, left end, plug length, floor, middle: the block sits in the top layer, front row, third from the left
// On the Mac slide the same drive is plugged into the front USB-C port of the MacBook, at real size: a small chunky one, with 3 x 1.6 x 0.5 cm of body. The camera then dives at it, which is done by
// growing both Macs and the drive around the drive. PLUG = where Sunlight is on the Mac slide, REST = where it ends up, with the middle of the drive at 0
const DS0 = 3 * CM / UL, PLUG = new T.Vector3(DUO - 1.503 - DS0 * (UX + UL + .05), -.769 - DS0 * (uy + UH / 2), -.4994 - DS0 * UZ), REST = new T.Vector3(-(UX * 2 + UL + UC) / 2, .225, -UZ);
{ let x = 0; const space = .24; famBox.forEach((b, i) => { x += i ? space + b.x / 2 : 0; famPos[i].set(REST.x + x, REST.y + .056 - b.y / 2, REST.z + .113 - b.x / 2); x += b.x / 2 }) }
const usb = (() => {
  const pts = [], X1 = UX + UL, put = (x, y, z, b, k, nx = 0, ny = 0, nz = 0) => pts.push([x, y, z + UZ, b, k, nx, ny, nz]);       // n = which way the surface faces there, for the light (0 = unlit)
  // one row of dots around the body; up = how far the surface leans up (or down) there
  const rim = (w, d, r, cx, y, gap, b, k, up = 0) => { const st = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]], P = [], fl = Math.sqrt(1 - up * up); for (const [sx, sz, a] of st) for (let i = 0; i <= 8; i++) { const t = rad(a + i * 11.25), c = Math.cos(t), n = Math.sin(t); P.push([cx + sx * (w / 2 - r) + c * r, sz * (d / 2 - r) + n * r, c * fl, n * fl]) }
    P.push(P[0]); let left = 0; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]); let at = left; for (; at < l; at += gap) { const q = at / l; put(mix(A[0], B[0], q), y, mix(A[1], B[1], q), b, k, mix(A[2], B[2], q), up, mix(A[3], B[3], q)) } left = at - l } };
  const g = phone ? .036 : .027, mid = UX + UL / 2, RC = .12, RB = .075;                                            // RC = corner radius seen from above, RB = the rounding of the edges
  // rounded edges, top and bottom, then the walls between them (the walls clear with the skin when the drive fills up)
  for (const e of [1, -1]) for (let i = 0, n = phone ? 3 : 4; i <= n; i++) { const t = i / n * Math.PI / 2, cut = RB * (1 - Math.cos(t)), yy = RB * (1 - Math.sin(t)); rim(UL - cut * 2, UW - cut * 2, RC - cut, mid, e > 0 ? uy + UH - yy : uy + yy, g, i % n ? .42 : .6, 0, e * Math.sin(t)) }
  for (let i = 1, n = phone ? 7 : 10; i < n; i++) rim(UL, UW, RC, mid, uy + mix(RB, UH - RB, i / n), g * 1.35, .3, 3);
  for (const q of [.1, .085]) rim(q * 2, q * 2, q, UX + .22, uy + UH, g * .7, .7, 0, .999);                        // hole for a key ring
  // USB-C plug, to scale with the body: a rounded shell 8.3 x 2.4 mm, and the thin tongue inside its opening
  const pill = (x, hw, hh, gap, b) => { const len = 4 * (hw - hh) + 6.2832 * hh, n = Math.round(len / gap); for (let i = 0; i < n; i++) { let d = i / n * len; const st = 2 * (hw - hh), ar = Math.PI * hh; let z, y, ny = 1, nz = 0;
    if (d < st) { z = d - st / 2; y = hh } else if ((d -= st) < ar) { nz = Math.sin(d / hh); ny = Math.cos(d / hh); z = st / 2 + nz * hh; y = ny * hh } else if ((d -= ar) < st) { z = st / 2 - d; y = -hh; ny = -1 } else { d -= st; nz = -Math.sin(d / hh); ny = -Math.cos(d / hh); z = -st / 2 + nz * hh; y = ny * hh }
    put(x, uy + UH / 2 + y, z, b, 1, 0, ny, nz) } };
  for (let i = 0, n = Math.round(UC / (g * 1.3)); i <= n; i++) pill(X1 + UC * i / n, .472, .137, g * (i % n ? 1.2 : .8), i % n ? .5 : .95);
  pill(X1 + UC, .406, .086, g * .8, .7); for (let z = -.295; z <= .295; z += g * .8) put(X1 + UC, uy + UH / 2, z, .8, 1);
  const sp = phone ? .075 : .055; for (let x = UX + .1; x < X1 - .08; x += sp) for (let z = -UW / 2 + .08; z < UW / 2 - .06; z += sp) { put(x, uy + UH, z, .3, 3, 0, 1, 0); put(x, uy, z, .2, 3, 0, -1, 0) }
  // the copies, a little smaller than their slots so the rows stay apart. Crisp outlines on the sides that face you (top, long side, key ring end);
  // the ones hidden behind them are only a hint, or five see-through layers would blur into haze
  // the outer slots reach into the rounded corners, so leave out dots that would poke through the shell
  const inside = (x, y, z) => { const a = Math.max(0, Math.abs(x - mid) - UL / 2 + RC), c = Math.max(0, Math.abs(z) - UW / 2 + RC), b = Math.max(0, Math.abs(y - uy - UH / 2) - UH / 2 + RB); return Math.hypot(Math.max(0, Math.hypot(a, c) - RC + RB), b) <= RB };
  const slot = (x, y, z, ...o) => inside(x, y, z) && put(x, y, z, ...o);
  { const px = (UL - .01) / 15, pz = .2262, py = .1125, hx = .1, hy = .044, gg = phone ? .042 : .0225;
    // dots around a rectangle, w by d in half sizes, evenly spaced on every side
    const box = (w, d, f) => { for (const [L, at] of [[w, (t, e) => f(t * w, e * d)], [d, (t, e) => f(e * w, t * d)]]) { const n = Math.max(2, Math.round(2 * L / gg)); for (const e of [-1, 1]) for (let i = 0; i < n; i++) at(i / n * 2 - 1, e) } };
    for (let i = 0; i < 15; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 8; k++) { if (i === 2 && j === 4 && k === 7) continue; const X = (i - 2) * px, Y = (j - 4) * py, Z = (k - 3.5) * pz;
      if (j === 4) box(hx, hx, (a, b) => slot(X + a, Y + hy, Z + b, .3, 2, 0, 1, 0));
      if (k === 7) box(hx, hy, (a, b) => slot(X + a, Y + b, Z + hx, .3, 2, 0, 0, 1)); if (k === 0) box(hx, hy, (a, b) => slot(X + a, Y + b, Z - hx, .3, 2, 0, 0, -1));
      if (i === 0) box(hx, hy, (a, b) => slot(X - hx, Y + b, Z + a, .3, 2, -1)); if (i === 14) box(hx, hy, (a, b) => slot(X + hx, Y + b, Z + a, .3, 2, 1));
      if (j < 4 && k % 7 && i % 14) for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) slot(X + a * hx, Y + b * hy, Z + c * hx, .05, 2) } }
  // edges for the five models, so you can see how deep each one goes (kind 5 to 5.4)
  famBox.forEach((b, m) => { const c = famPos[m].clone().sub(REST), hx = b.x / 2, hy = b.y / 2, e = (L, f) => { const n = Math.max(3, Math.round(2 * L / (phone ? .034 : .021))); for (let i = 0; i <= n; i++) f(i / n * 2 * L - L) };
    for (const p of [-1, 1]) for (const q of [-1, 1]) { const far = p < 0 ? .45 : 1; e(hx, t => put(c.x + t, c.y + q * hy, c.z + p * hx - UZ, far, 5 + m * .1)); e(hx, t => put(c.x + p * hx, c.y + q * hy, c.z + t - UZ, .7, 5 + m * .1)); e(hy, t => put(c.x + q * hx, c.y + t, c.z + p * hx - UZ, far, 5 + m * .1)) } });
  // Sunlight: the block from the start of the story, small enough to fit its slot
  { const n = phone ? 10 : 15, l = phone ? 8 : 11; for (let i = 0; i < n; i++) for (let j = 0; j < l; j++) for (let k = 0; k < n; k++) put((i / (n - 1) * 2 - 1) * .1128, (j / (l - 1) - .5) * .112, (k / (n - 1) * 2 - 1) * .1128 - UZ, .8, 4) }
  // Twilight beside it, in the place it has in the family (kind 6)
  { const n = phone ? 13 : 20, l = phone ? 9 : 15, c = famPos[1].clone().sub(REST), b = famBox[1]; for (let i = 0; i < n; i++) for (let j = 0; j < l; j++) for (let k = 0; k < n; k++) put(c.x + (i / (n - 1) - .5) * b.x, c.y + (j / (l - 1) - .5) * b.y, c.z + (k / (n - 1) - .5) * b.x - UZ, .8, 6) }
  const pos = new Float32Array(pts.length * 3), inf = new Float32Array(pts.length * 4); pts.forEach((q, i) => { pos.set(q.slice(0, 3), i * 3); inf.set([q[3], q[4], rnd(), Math.floor(rnd() * 5)], i * 4) });
  const tg = new Float32Array(pts.length * 3); for (let i = 0; i < pts.length; i++) tg.set([(rnd() * 2 - 1) * W, (rnd() - .5) * 1.242, (rnd() * 2 - 1) * W], i * 3);
  const ug = new T.BufferGeometry(); ug.setAttribute('tg', new T.BufferAttribute(tg, 3)); ug.setAttribute('nn', new T.BufferAttribute(new Float32Array(pts.flatMap(q => q.slice(5))), 3)); ug.setAttribute('position', new T.BufferAttribute(pos, 3)); ug.setAttribute('inf', new T.BufferAttribute(inf, 4));
  const o = new T.Points(ug, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: common + /* glsl */`uniform vec3 uDO; uniform float uDS,uUsb,uFlee; uniform vec3 uFCol[5]; ${seaFade} attribute vec4 inf; attribute vec3 tg,nn; varying vec3 vC; varying float vS;
    void main(){
      float h=inf.z, kd=inf.y, z=(position.x+${(-UX).toFixed(3)})/${(UL + UC).toFixed(2)}*4.;
      vec3 t=vec3(.08,.86,.7), d=vec3(.16,.36,1.), m=vec3(.68,.3,1.), l=vec3(.42,.76,1.), y=vec3(1.,.8,.34), c=z<1.?mix(t,d,z):z<2.?mix(d,m,z-1.):z<3.?mix(m,l,z-2.):mix(l,y,min(1.,z-3.));
      // leaving: the drive's dots fly off to build the last block
      float f=ease(uFlee*1.3-h*.3); vec3 p=position*uDS+uDO;
      vec3 vd=normalize(cameraPosition-p); p=mix(p,tg,f);
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      float tide=.5+.5*sin(dot(position,vec3(1.9,1.5,2.4))-uT*.7), hush=quiet(gl_Position);
      // solid, not a wireframe: a lamp up and to the left of the camera lights each side differently, a gleam slides over it as it turns, sides that face away are only
      // just there, and near dots are bigger and brighter than far ones
      vec3 lamp=normalize(vec3(-.55,.7,.5)*mat3(viewMatrix)); float nv=dot(nn,vd), face=smoothstep(-.1,.16,nv);
      float lit=dot(nn,nn)<.5?1.:mix(.1,.42+.95*max(dot(nn,lamp),0.)+1.5*pow(max(dot(nn,normalize(lamp+vd)),0.),36.),face);
      vec3 ctr=vec3(${(UX + UL / 2).toFixed(3)},0.,0.); float dc=distance(cameraPosition,(ctr+vec3(0.,${(uy + UH / 2).toFixed(3)},${UZ.toFixed(3)}))*uDS+uDO), near=clamp(.5+(dc+mv.z)/(3.8*uDS),0.,1.);
      if(kd>.5&&kd<1.5){                                                                                                         // the plug is hidden by the body when it is behind it
        vec3 e=(cameraPosition-uDO)/uDS, dir=position-e, lo=vec3(${UX.toFixed(3)},${uy.toFixed(3)},${(UZ - UW / 2).toFixed(3)}), hi=vec3(${(UX + UL).toFixed(3)},${(uy + UH).toFixed(3)},${(UZ + UW / 2).toFixed(3)}), t0=(lo-e)/dir, t1=(hi-e)/dir, tn=min(t0,t1), tf=max(t0,t1);
        float en=max(tn.x,max(tn.y,tn.z)), ex=min(tf.x,min(tf.y,tf.z)); lit*=1.5*mix(1.,.14,smoothstep(0.,.02,min(ex,.995)-max(en,0.))); }
      lit=mix(lit*mix(.5,1.3,near),1.,f);
      vC=c*inf.x*mix(.45,1.4,pow(h,1.3))*mix(.75,1.2,tide)*hush*lit;
      float full=smoothstep(0.,.14,uQ-.06-.2*length(position)), sun=step(3.5,kd)*step(kd,4.5), edge=step(4.5,kd)*step(kd,5.7), two=step(5.7,kd), ghost=step(1.5,kd)*step(kd,2.5);               // the copies spread out from the real block
      if(edge>.5) vC=uFCol[int((kd-5.)*10.+.5)]*inf.x*.85*smoothstep(.75,1.,uFam)*uDS;
      else if(two>.5) vC=uFCol[1]*vec3(.55,.85,1.)*mix(.2,.62,h)*smoothstep(.55,.95,uDS)*(1.-ease(uFam*3.));
      else if(sun>.5){ float v=clamp(position.y/.112+.5,0.,1.)*4.; vC=vec3(1.,.74,.26)*mix(.55,1.,v*.25)*mix(.35,1.,h)*mix(1.5,${phone ? '.6' : '.5'},smoothstep(.2,.8,uDS))*smoothstep(.2,.55,uDS)*(1.-ease(uFam*3.)); }   // unseen on the Mac slide, lights up during the dive
      else if(ghost>.5){
        vC=mix(vec3(.6,.3,1.),vec3(.5,.8,1.),h)*inf.x*mix(.75,1.15,tide)*full*hush*lit*(1.-.72*uFam); }
      else if(kd>2.5) vC*=1.-.8*full;                                                                                           // the drive's own skin clears to show them
      // far away, in the side of the Mac, only a few of its dots are drawn
      vC*=uUsb*(1.-smoothstep(.7,1.,f))*step(fract(h*91.7),max(max(sun,two),mix(.13,1.,smoothstep(.15,.8,uDS))))*mix(1.9,1.,smoothstep(.15,.6,uDS));
      vC*=mix(1.,smoothstep(-.22,.16,gl_Position.x/gl_Position.w),uWide*uFam*(1.-edge));                                       // up close, the drive fades out before the text
      gl_PointSize=vS=clamp(.0135*mix(1.,.7,max(ghost,max(max(sun,two),edge*.8)))*mix(.75,1.,uDS)*mix(1.,mix(.8,1.3,near),step(kd,3.5)*(1.-f))*uProj/-mv.z,1.3,9.);
    }`,
    fragmentShader: `varying vec3 vC; varying float vS; void main(){ float k=clamp((.5-length(gl_PointCoord-.5))*vS+.5,0.,1.); if(k<=0.)discard; gl_FragColor=vec4(vC*k,1.); }` }));
  o.frustumCulled = false; o.visible = false; S.add(o); return o;
})();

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
      c+=vec3(.36,.12,.62)*.15*smoothstep(.8,.05,vU.y)*(.7+.3*sin(vU.x*3.+uT*.09));                    // Midnight's purple rises from below
      c+=(fract(sin(dot(vU,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
      gl_FragColor=vec4(mix(vec3(.0078,.0235,.047),c,uI),1.);
    }`,
}));
back.frustumCulled = false; back.renderOrder = -1; S.add(back);

// ---------- story: each value is a number or [start, end] across the chapter's pinned half
const D = o => ({ th: 0, e: 18, r: 7, ty: 0, ex: 0, lora: 0, train: 0, calm: 0, grid: 0, q: 0, s: 1, fam: 0, sea: 0, mac: 0, drv: 0, foc: 0, deep: 0, spin: 1, sun: 0, sky: 0, ...o });
const C = [
  D({ th: [-26, -10], e: [12, 10], r: [7.4, 6.8], sea: 1 }),                                                // hero: the sea
  D({ th: [28, 52], e: [12, 8], r: [10.5, 9.8], ex: 1, lora: [.2, 1], spin: 0, s: .9, sun: .62 }),                          // LoRA
  D({ th: [-9, 9], e: [5, 1], r: [8.3, 7.9], grid: 1, calm: 1, spin: 0 }),                // compile: the school
  D({ th: [-30, -52], e: [16, 11], r: [11.4, 10.8], train: .7, spin: 0, s: 1.25, sky: .85 }),                // the teacher: Twilight's block, 4B to Sunlight's 1.5B
  D({ th: [24, 10], e: [21, 26], r: [10.4, 9.9], ty: .08, mac: 1, train: 1, calm: [0, 1], spin: 0 }),          // training, on a MacBook
  D({ th: [-34, -46], e: [27, 34], r: [9.9, 10.4], q: [0, 1], s: TINY, calm: 1, spin: 0, drv: 1, sun: .95 }),             // 844 MB: inside the USB drive
  D({ th: [-36, -27], e: [24, 20], r: [8.1, 7.3], foc: 1, q: 1, s: TINY, fam: 1, calm: .5, deep: [0, .6], spin: .4, drv: 1 }),   // family, still inside the drive
  D({ th: [32, 60], e: [18, 14], r: [7.4, 7], deep: .25 }),                                              // end
];
const KEYS = Object.keys(C[0]), at = (c, k, q) => Array.isArray(c[k]) ? mix(c[k][0], c[k][1], q) : c[k];
function state(P) {
  const k = clamp(Math.floor(P), 0, C.length - 1), f = P - k, o = {};
  if (f < .5 || k === C.length - 1) { const q = clamp(f * (k === SMALL ? 3.4 : 2));                                  // the drive fills up early, then has time to spin
    for (const x of KEYS) o[x] = at(C[k], x, q) }
  else { const t = ease((f - .5) * 2); for (const x of KEYS) o[x] = mix(at(C[k], x, 1), at(C[k + 1], x, 0), t) }
  return o;
}
const [HERO, LORA, COMPILE, TEACH, TRAIN, SMALL, FAMILY] = C.keys();

// ---------- tags that point at parts of the 3D scene: chapter, position function, html
const tag = (ch, pos, html, c = '#fff', show) => { const el = document.createElement('span'); el.innerHTML = '<i></i><em></em>'; el.lastChild.innerHTML = html; el.style.setProperty('--c', c); $('#tags').append(el); return { ch, pos, show, el, line: el.firstChild, em: el.lastChild } };
const layerY = (l, ex) => (l - (L - 1) / 2) * mix(.046, .1, ex);
const TG = [
  tag(LORA, s => [-W, layerY(4, s.ex), W], 'Frozen base'),
  tag(LORA, s => [W + .3, layerY(L - 1, s.ex), -W * .6], 'Rank-8 adapters', '#ffb860'),
  tag(LORA, s => [0, layerY(L - 1, s.ex) * .9, 0], 'Sunlight<b>1.5B</b>', '#ffe08a'),
  tag(TEACH, s => [0, layerY(L - 1, s.ex) * 1.25, 0], 'Twilight<b>4B</b>', '#8fd0ff'),
  tag(TRAIN, () => [DUO, 1.2, -1.6], 'Sunlight<b>MacBook Air</b>', '#ffe08a'),
  tag(TRAIN, () => [DUO + MINI.x, MINI.y + 5 * CM, MINI.z], 'Twilight<b>Mac mini</b>', '#8fd0ff'),
  tag(SMALL, () => [REST.x, REST.y + .06, REST.z], 'Sunlight<b>844 MB</b>', '#ffe08a'),
  Object.assign(tag(SMALL, () => [famPos[1].x, REST.y + .06, famPos[1].z], 'Twilight<b>2.4 GB</b>', '#8fd0ff', s => ease(s.q / .4) * (1 - whole)), { step: 5 }),
  tag(SMALL, () => [.1, REST.y + uy + UH, 0], 'USB drive<b>512 GB</b>', '#8fd0ff', s => vw > 800 ? ease(s.q / .4) : 0),
  ...FAMN.map((n, i) => tag(FAMILY, () => [famPos[i].x, REST.y + .06, famPos[i].z], `${n}<b>${['1.5B', '4B', '8B', '14B', '35B'][i]}</b>`, FAMC[i])),
];

// ---------- scroll and panels
const passEl = $('#pass'), gulp = $('#swallow'); let gTop = 0, gLen = 1, G0 = 0, gIn = 0, gOn = false;
const secs = $$('.ch'), panels = secs.map(s => { const el = s.firstElementChild; el.querySelectorAll('h1,h2').forEach(words); return { el } });
function words(el) { el.innerHTML = el.textContent.split(' ').map(x => `<span class="w"><span>${x}</span></span>`).join(' ') }
document.documentElement.classList.add('live');
// screens of scrolling between a chapter and the next. The sea needs longer: every dot travels
const gap = k => k === HERO ? 1.6 : k === TRAIN ? 1.3 : k === secs.length - 1 ? 1 : .8;
let tops = [], vh = 1, vw = 1, P = 0, last = 0, mx = 0, my = 0, px = 0, py = 0, spin = 0, whirl = 0, turn = 0, whole = 0;
function size() {
  vw = document.documentElement.clientWidth; vh = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(vw, vh, false); cam.aspect = vw / vh;
  back.material.uniforms.asp.value = vw / vh; tops = secs.map(s => [s.offsetTop, s.offsetHeight]);
  gTop = gulp.getBoundingClientRect().top + scrollY; gLen = Math.max(1, gulp.offsetHeight - vh);
}
addEventListener('resize', size); new ResizeObserver(size).observe($('main'));
function where() {
  const y = scrollY; let k = 0; while (k < tops.length - 1 && y >= tops[k + 1][0]) k++;
  const [t, h] = tops[k], pin = h - vh * gap(k), d = Math.max(0, y - t);
  return k + (d < pin ? d / pin * .5 : .5 + (k < tops.length - 1 ? (d - pin) / (vh * gap(k)) * .5 : 0));
}
panels.forEach((p, i) => p.el.addEventListener('focusin', () => { if (!p.el.classList.contains('on')) scrollTo(0, tops[i][0] + (tops[i][1] - vh * gap(i)) / 2) }));
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5 } });
// "SwiftUI that compiles" gives every model a turn, in the order of the .who blocks in index.html. data-score and data-base are out of data-of (60 if left out);
// a model without data-score has not been tested, so its whole school stays dark and the number is a question mark
const whos = $$('.who').map((el, i) => ({ el, n: +el.dataset.score || 0, of: +el.dataset.of || 60, does: el.dataset.does || 'compile', bc: new T.Color(...(i ? [.2, .3, .8] : [.36, .74, 1])), base: +el.dataset.base || 0, name: el.dataset.name, c: new T.Color(i ? FAMC[i] : '#ffcc57').convertLinearToSRGB(), css: FAMC[i], w: el.dataset.score ? 1.1 : .6 }));
const whoAll = whos.reduce((a, x) => a + x.w, 0), nameEl = $('#whose'), bigEl = passEl.parentNode; let whoI = -1;
$('.ch.scores').style.height = `${(gap(COMPILE) + whoAll * .8) * 100}svh`;
function scores(P) {
  let d = clamp((P - COMPILE) * 2) * whoAll, i = 0; while (i < whos.length - 1 && d >= whos[i].w) d -= whos[i++].w;
  const w = whos[i], nx = whos[i + 1], x = d / w.w, k = nx ? ease((x - .8) / .2) : 0;                        // k: on the way to the next model
  U.uPass.value = mix(mix(w.base, w.n, clamp(x / .6)), nx ? nx.base : 0, k); U.uBase.value = k > .99 && nx ? nx.base : w.base;
  U.uAll.value = mix(w.of, nx ? nx.of : 0, k); if (!nx) U.uAll.value = w.of; U.uBaseC.value.copy(w.bc); if (nx) U.uBaseC.value.lerp(nx.bc, k);
  U.uTint.value.copy(w.c); if (nx) U.uTint.value.lerp(nx.c, k); U.uDim.value = mix(+!w.n, nx ? +!nx.n : 0, k);
  if (whoI !== i) { whoI = i; nameEl.textContent = w.name; bigEl.lastElementChild.textContent = `/ ${w.of} ${w.does}`; nameEl.style.color = w.css; bigEl.classList.toggle('unknown', !w.n) }
  passEl.textContent = w.n ? Math.round(mix(w.base, w.n, clamp(x / .6))) : '?';
  const inn = clamp((P - COMPILE + .12) / .12) * (1 - clamp((P - COMPILE - .5) * 8));
  whos.forEach((o, j) => { const v = j === i ? Math.min(j ? clamp(x / .14) : 1, nx ? clamp((1 - x) / .14) : 1) : 0; o.el.style.opacity = v * inn; o.el.style.visibility = v > 0 ? '' : 'hidden'; if (j === i) nameEl.style.opacity = bigEl.style.opacity = Math.min(inn, .001 + v) });
}
function copy() {
  panels.forEach((p, i) => {
    const a = i ? clamp((P - i + .2) / .2) : 1, o = i === panels.length - 1 ? clamp(gIn / .45) : clamp((P - i - .5) / .2), vis = a > 0 && o < 1;
    p.el.classList.toggle('on', a > .6 && o < .4); p.el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return; if (i === panels.length - 1) p.el.style.opacity = 1 - clamp((o - .4) / .6); const mv = !still.matches;
    p.el.querySelectorAll('.w>span').forEach((w, j) => { const x = outE(a * 1.7 - j * .08), y = ease(o * 1.5 - j * .05); w.style.transform = mv ? `translateY(${((1 - x) - y) * 125}%)` : ''; w.style.opacity = mv ? 1 : a * (1 - o) });
    p.el.querySelectorAll('.eyebrow,.tabs,p:not(.eyebrow):not(.who p),.steps li,.big,.cmd').forEach((w, j) => { const x = outE(a * 1.5 - .3 - j * .07); w.style.opacity = x * (1 - clamp(o * 1.6)); w.style.transform = mv ? `translateY(${(1 - x) * 36 - clamp(o * 1.6) * 28}px)` : '' });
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
const SKYC = new T.Color('#2f86e8'), steps = $$('.steps li');
const v = new T.Vector3(), glowA = new T.Color(), glowB = new T.Color(), lossEl = $('#loss');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const was = gOn; gOn = gulp.offsetHeight > 0 && scrollY + vh > gTop;
  if (!gOn && scrollY > tops.at(-1)[0] + tops.at(-1)[1] + 40) return;
  if (scrollY > gTop + gLen + vh) return;
  const kf = r => still.matches ? 1 : 1 - Math.exp(-dt * r), mo = still.matches ? 0 : 1;
  P += (where() - P) * kf(7); const s = state(P); const narrow = vw <= 800, t = now / 1000;
  px += (mx - px) * kf(4); py += (my - py) * kf(4);
  U.uT.value = mo ? t : 0;
  for (const [u, k] of [['uEx', 'ex'], ['uLora', 'lora'], ['uTrain', 'train'], ['uCalm', 'calm'], ['uGrid', 'grid'], ['uQ', 'q'], ['uS', 's'], ['uFam', 'fam'], ['uSea', 'sea'], ['uMac', 'mac']]) U[u].value = s[k];
  U.uToneA.value = Math.max(s.sun, s.sky); U.uTone.value.set('#ffd873').lerp(SKYC, s.sky / Math.max(.001, s.sun + s.sky));
  // the dive into the drive: 0 on the Mac slide, 1 inside. Once the Macs have grown out of view their dots wait, unlit, where Sunlight is, ready to become the family
  const dive = P <= TRAIN + .5 ? 0 : P >= SMALL ? 1 : (x => x * x * (3 - 2 * x))((P - TRAIN - .5) * 2), grow = DS0 ** -dive;
  U.uDS.value = DS0 * grow; U.uDO.value.lerpVectors(PLUG, REST, dive); U.uMS.value = grow; U.uMO.value.copy(PLUG).multiplyScalar(-grow).add(U.uDO.value);
  if (P > TRAIN + .5 && P < SMALL) U.uMac.value = 1; else if (P <= TRAIN + .5) U.uMS.value = 1;
  if (P >= SMALL) U.uMS.value = 1;
  U.uMA.value = P > TRAIN + .5 && P < SMALL ? 1 - ease((dive - .66) / .32) : P >= SMALL && P < SMALL + .5 ? 0 : P >= SMALL + .5 && P < FAMILY ? ease((P - SMALL - .5) / .12) : 1;
  U.uFlee.value = P > FAMILY + .5 ? 1 - s.fam : 0;
  // the drive turns slowly once it is full, and finds its way back to the front when you leave
  if (mo && P > SMALL + .24 && P < SMALL + .5) turn += dt * .42 * (whole = Math.min(1, whole + dt * .8)); else { whole = 0; turn += (Math.round(turn / 6.2832) * 6.2832 - turn) * kf(3.5) }
  snow.rotation.y = -turn;
  U.uProj.value = vh * R.getPixelRatio() / (2 * Math.tan(rad(cam.fov) / 2));
  snow.material.uniforms.uDeep.value = s.deep; back.material.uniforms.deep.value = s.deep;
  const w = U.uW.value = s.sea > 0 ? clamp(P * 2 - 1) : 1; whirl = w > 0 && w < 1 ? (whirl + dt * 1.5) * (w < .12 ? Math.exp(-dt * 4) : 1) : 0;      // keeps turning while you stop to look
  U.uSpin.value = whirl * clamp(w / .1) * mo; const over = s.sea > 0 ? ease(w / .4) * (1 - ease((w - .5) / .45)) : 0;                                  // rise to look down into it, then sink beside the block
  // camera orbit, model a little right of centre on desktop and up on phones
  spin = .22 * Math.sin(t * .16) * s.spin * mo; U.uWide.value = +!narrow; water.visible = dots.visible = s.sea > 0; U.uUsb.value = ease((P - TRAIN + .2) / .2); usb.visible = P > TRAIN - .2 && P < FAMILY + 1;
  U.uOff.value.copy(REST).multiplyScalar(s.drv);        // a slow sway, so a slide always faces the right way however long you stay
  const th = rad(s.th + px * 8 * mo) + spin - turn, e = rad(clamp(s.e + over * 54 - py * 5 * mo, -10, 80)), asp = vw / vh;
  const r = (s.r + over * 2) * (narrow ? clamp(1.05 / asp, 1, 2.3) : clamp(1.5 / asp, 1, 1.6) * (1 + Math.min(1, s.mac + s.drv) * clamp(1.62 / asp - 1, 0, .3)));   // the two Macs and the USB drive need more room on squarer windows
  const fx = (famPos[0].x + famPos[4].x) / 2 * s.foc, fz = famPos[2].z * s.foc, fy = s.ty + over * .9;                         // the family slide looks closely at the row of models
  cam.position.set(fx + Math.sin(th) * Math.cos(e) * r, fy + Math.sin(e) * r, fz + Math.cos(th) * Math.cos(e) * r); cam.lookAt(fx, fy, fz); U.uCamD.value = r;
  if (gOn) { const g = clamp((scrollY - gTop) / gLen, -vh / gLen, 1); G0 = was ? G0 + (g - G0) * kf(7) : g; gIn = clamp(1 + G0 * gLen / vh) } else gIn = 0;   // gIn: how far the section has scrolled in
  const side_ = 1 - ease(gIn), sx = narrow ? 0 : (.2 - .13 * over) * side_, sy = narrow ? .16 * side_ : 0;
  cam.setViewOffset(vw, vh, -sx * vw, sy * vh, vw, vh);
  back.material.uniforms.at.value.set(.5 + sx, .5 + sy);
  // glow colour follows the chapter: sunlight for training and compiling, the family's deeper blue later
  glowA.set(s.fam > .5 ? '#7a45e0' : '#6a5ad0'); glowB.set('#ffb860');
  back.material.uniforms.glow.value.copy(glowA).lerp(glowB, Math.max(s.train * .5 * (1 - s.sky), s.lora * .25));
  U.uI.value = 1; U.uFish.value = 0;
  if (gOn) { back.material.uniforms.deep.value = mix(s.deep, .75, gIn); swallow(G0, t, mo); }
  // counters
  lossEl.textContent = (1.044 - .194 * s.calm).toFixed(3);
  // tags
  cam.updateMatrixWorld();
  for (const g of TG) {
    const q = clamp(clamp(1 - Math.abs(P - g.ch - .27) / .36) * 3.4 - .25) * (g.show ? g.show(s) : 1); g.el.style.opacity = q; if (q <= 0) continue;
    v.set(...g.pos(s)).project(cam); const X = (v.x + 1) / 2 * vw, Y = (1 - v.y) / 2 * vh, Lh = ((narrow ? 34 : 60) + (g.step || 0) * (narrow ? 13 : 7)) * outE(q);
    g.el.style.transform = `translate(${X}px,${Y}px)`; const w = g.em.offsetWidth, h = g.em.offsetHeight;
    g.line.style.cssText = `height:${Lh}px;top:${-Lh}px`; g.em.style.transform = `translate(${clamp(-w / 2, 8 - X, vw - 8 - w - X)}px,${-Lh - h}px)`;
  }
  copy(); if (P > COMPILE - 1 && P < TEACH) scores(P);
  steps.forEach((el, i) => el.classList.toggle('on', P > TEACH + .02 + i * .13)); R.render(S, cam);
}
TG.slice(-5).forEach((g, i) => g.step = i);                                       // the family's labels climb like stairs, so they fit next to each other
await document.fonts.load('500 20px Geist').catch(() => {});
size(); if (memo.get('vf-y')) { scrollTo(0, memo.get('vf-y')); memo.set('vf-y', 0) } P = where();
window.site = { get P() { return P }, get calm() { return Math.abs(where() - P) < .001 }, get tops() { return tops }, get gulp() { return [gTop, gLen, G0] }, n: C.length, info: R.info };
requestAnimationFrame(frame);
