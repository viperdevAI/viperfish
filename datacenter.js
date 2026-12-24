// Four VCUs in a rack: a two-fan, X-fronted card in the style of a founders edition, with the Viperfish mark. Fan speed and glow follow the real Mac.
import * as T from 'three';
const CW = 3.04, CH = 1.37, CD = .42, FR = .585, FX = .82;
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t };
const star = (g, x, y, r, a, b) => { g.beginPath(); for (let i = 0; i < 16; i++) { const q = i * Math.PI / 8 - Math.PI / 2, d = i % 2 ? r * .6 : i % 4 ? r * .88 : r; g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d) } g.closePath(); g.fillStyle = a; g.fill();
  g.fillStyle = b; for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); for (const [u, v] of [[0, 0], [.22, .37], [.37, .37], [.37, .22]]) g.lineTo(x + sx * u * r, y + sy * v * r); g.fill() } };

export function create(canvas, onPick) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 60); sc.background = new T.Color('#04070d'); sc.fog = new T.Fog('#04070d', 11, 24);
  { // soft boxes for the metal to reflect
    const e = new T.Scene(); e.background = new T.Color('#0a1420'); const box = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) };
    box(0, 7, 3, 9, 2.5, '#dcecff', 9); box(-7, 1, 4, 2, 7, '#8fd0ff', 5); box(7, 1, 4, 2, 7, '#5b8cff', 4); box(0, -5, 5, 8, 1, '#46ffd6', 1.2); box(0, 1, 9, 5, .7, '#ffffff', 4);
    const p = new T.PMREMGenerator(R); sc.environment = p.fromScene(e, .03).texture; p.dispose() }
  const key = new T.DirectionalLight('#e6f2ff', 2.2); key.position.set(3, 6, 7); sc.add(key);
  const std = (color, metalness, roughness, x) => new T.MeshStandardMaterial({ color, metalness, roughness, ...x });
  const M = { frame: std('#39414b', 1, .36), silver: std('#dfe6ee', .85, .28), black: std('#0c0f13', .5, .55), fin: std('#2a3038', .9, .45), blade: std('#171b21', .35, .42, { side: 2 }), rack: std('#141a22', .8, .5), gold: std('#d9a441', 1, .3), glow: new T.MeshBasicMaterial({ color: '#46ffd6' }), led: new T.MeshBasicMaterial({ color: '#8fd0ff' }) };
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o };
  const rr = (s, w, h, r) => { s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s };

  // shared parts
  const face = rr(new T.Shape(), CW / 2, CH / 2, .07); for (const x of [-FX, FX]) face.holes.push(new T.Path().absarc(x, 0, FR + .035, 0, 7, true));
  const frameG = new T.ExtrudeGeometry(face, { depth: CD - .06, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 48 });
  const limb = new T.Shape([[.012, .03], [.265, .585], [.405, .585], [.375, .47]].map(p => new T.Vector2(...p))), limbG = new T.ExtrudeGeometry(limb, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 });
  const bl = new T.Shape(); bl.moveTo(.15, -.05); bl.bezierCurveTo(.3, -.14, .45, -.08, .56, .1); bl.lineTo(.53, .27); bl.bezierCurveTo(.42, .13, .28, .08, .14, .09); const bladeG = new T.ExtrudeGeometry(bl, { depth: .012, bevelEnabled: false, curveSegments: 14 }); bladeG.rotateX(-.42);
  const ringG = new T.TorusGeometry(FR + .012, .022, 10, 72), rimG = new T.TorusGeometry(FR - .02, .008, 6, 72), hubG = new T.CylinderGeometry(.17, .185, .09, 40).rotateX(Math.PI / 2), finG = new T.BoxGeometry(.012, CH - .14, .16);
  const hubT = tex(256, 256, g => { g.fillStyle = '#0d1116'; g.fillRect(0, 0, 256, 256); star(g, 128, 128, 104, '#1f2a38', '#a9d8ff') }), hubF = new T.CircleGeometry(.155, 40), hubM = new T.MeshBasicMaterial({ map: hubT });
  const topT = tex(1024, 96, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#dff1ff'; g.font = '600 62px Geist, system-ui, sans-serif'; g.textBaseline = 'middle'; g.letterSpacing = '16px'; g.fillText('VIPERFISH', 20, 50) });
  const haloT = tex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#ffffff55'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) });
  const halo = (p, c, w, h, x, y, z, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: haloT, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); p.add(m); return m };

  const cards = [], fans = [], glows = [];
  for (let i = 0; i < 4; i++) {
    const bay = new T.Group(), c = new T.Group(); bay.add(c); sc.add(bay); c.userData.i = i;
    const f = add(c, frameG, M.frame, 0, 0, -CD / 2); f.userData.i = i;
    add(c, new T.BoxGeometry(CW - .12, CH - .1, .05), M.black, 0, 0, -CD / 2 - .03);
    const fins = new T.InstancedMesh(finG, M.fin, 74), mx = new T.Matrix4(); for (let k = 0; k < 74; k++) fins.setMatrixAt(k, mx.makeTranslation(-CW / 2 + .06 + k * (CW - .12) / 73, 0, -.13)); c.add(fins);
    for (const x of [-FX, FX]) {
      add(c, ringG, M.silver, x, 0, CD / 2 - .02); glows.push(add(c, rimG, M.led, x, 0, CD / 2 - .035));
      const fan = new T.Group(); fan.position.set(x, 0, .07); c.add(fan); fans.push({ g: fan, v: 0, a: x > 0 ? .3 : 0 });
      const b = new T.InstancedMesh(bladeG, M.blade, 7); for (let k = 0; k < 7; k++) b.setMatrixAt(k, mx.makeRotationZ(k * Math.PI * 2 / 7)); fan.add(b); add(fan, hubG, M.black, 0, 0, .04); add(fan, hubF, hubM, 0, 0, .087);
    }
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const l = add(c, limbG, M.silver, 0, 0, CD / 2 - .035); l.scale.set(sx, sy, 1) }
    halo(c, '#46ffd6', .5, .5, 0, 0, CD / 2 + .045, .55); add(c, new T.CircleGeometry(.03, 20), M.glow, 0, 0, CD / 2 + .03);
    const n = tex(256, 96, (g, w, h) => { g.fillStyle = '#e8f3ff'; g.font = '600 58px Geist, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`VCU ${i + 1}`, w / 2, h / 2) }); add(c, new T.PlaneGeometry(.34, .1275), new T.MeshBasicMaterial({ map: n, transparent: true }), 0, -.53, CD / 2 - .003);
    const fishy = tex(256, 256, g => star(g, 128, 128, 120, '#0a1420', '#a9d8ff')); add(c, new T.PlaneGeometry(.21, .21), new T.MeshBasicMaterial({ map: fishy, transparent: true }), 0, .5, CD / 2 - .003);
    const top = add(c, new T.PlaneGeometry(1.5, .14), new T.MeshBasicMaterial({ map: topT, blending: T.AdditiveBlending, transparent: true }), -.55, CH / 2 + .027, .02); top.rotation.x = -Math.PI / 2;
    add(c, new T.BoxGeometry(1.0, .09, .04), M.gold, -.5, -CH / 2 - .05, -.12); add(c, new T.BoxGeometry(.035, CH + .16, CD + .06), M.silver, -CW / 2 - .05, -.02, -.02);      // slot contacts and bracket
    const strip = tex(1024, 112, () => { }), sm = add(bay, new T.PlaneGeometry(CW, .3325), new T.MeshBasicMaterial({ map: strip }), 0, -CH / 2 - .36, .3); sm.userData.i = i;
    add(bay, new T.BoxGeometry(CW + .5, .4, 1.1), M.rack, 0, -CH / 2 - .36, -.26); glows.push(add(bay, new T.BoxGeometry(CW + .2, .014, .014), M.led, 0, -CH / 2 - .15, .3)); const hl = halo(bay, '#5bb8ff', CW * 1.25, CH * 2.1, 0, 0, -.62, .3);
    const hit = add(bay, new T.BoxGeometry(CW, CH + .5, .5), new T.MeshBasicMaterial({ visible: false }), 0, -.15, 0); hit.userData.i = i; cards.push({ bay, c, strip, hit, hl });
  }
  // rack posts, and more racks in the dark behind
  const posts = new T.Group(); sc.add(posts); const lights = []; { const g = new T.PlaneGeometry(1.7, 6.4), m = new T.MeshBasicMaterial({ map: tex(170, 640, (g, w, h) => { g.fillStyle = '#070c14'; g.fillRect(0, 0, w, h); for (let y = 12; y < h - 20; y += 26) { g.fillStyle = '#0c1420'; g.fillRect(10, y, w - 20, 20); for (let k = 0; k < 9; k++) if (Math.sin(y * 7.1 + k * 3.7) > .1) { g.fillStyle = ['#46ffd6', '#5b8cff', '#8fd0ff'][(y + k) % 3]; g.fillRect(20 + k * 9, y + 8, 4, 3) } } }) }); for (let i = -6; i <= 6; i++) add(sc, g, m, i * 1.95, .3, -5 - Math.abs(i % 2) * .02) }
  const floor = add(sc, new T.PlaneGeometry(40, 20), std('#0a1018', .7, .32)); floor.rotation.x = -Math.PI / 2;

  let tall = null, cur = { load: 0, mem: 0, fan: 0 }, foc = -1, w = 0, h = 0; const at = new T.Vector3(), pos = new T.Vector3(), tAt = new T.Vector3(), tPos = new T.Vector3(); let mxp = 0, myp = 0, sx = 0, sy = 0;
  function lay() {
    const t = w / h < 1; if (t !== tall) { tall = t; posts.clear(); const row = 1.98; cards.forEach((k, i) => t ? k.bay.position.set(0, (1.5 - i) * row, 0) : k.bay.position.set((i % 2 - .5) * 3.95, (.5 - (i >> 1)) * row, 0)); cards.forEach((k, i) => k.c.rotation.set(-.05, t ? -.1 : i % 2 ? -.17 : .17, 0));
      const H = t ? 8.6 : 4.5, X = t ? [-1.86, 1.86] : [-3.9, 0, 3.9]; for (const x of X) { add(posts, new T.BoxGeometry(.16, H, .9), M.rack, x, -.05, -.25); add(posts, new T.BoxGeometry(.02, H - .3, .02), M.led, x, -.05, .215) } add(posts, new T.BoxGeometry((t ? 1.86 : 3.9) * 2 + .16, .2, .95), M.rack, 0, H / 2 - .02, -.25); floor.position.y = -H / 2 - .1 }
    const f = Math.tan(cam.fov * Math.PI / 360), fit = (W, H) => Math.max(H / 2 / f, W / 2 / f / cam.aspect);
    if (foc < 0) { tAt.set(0, tall ? -.05 : -.22, 0); tPos.set(0, tall ? .25 : .55, fit(tall ? 4.2 : 8.5, tall ? 8.9 : 4.9) + .45) } else { const p = cards[foc].bay.position; tAt.set(p.x, p.y - .16, 0); tPos.set(p.x + .5, p.y + .55, fit(3.7, 2.2) + .3) }
  }
  function size() { const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || W === w && H === h) return; const first = !w; w = W; h = H; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); lay(); if (first) { at.copy(tAt); pos.copy(tPos) } }
  const still = matchMedia('(prefers-reduced-motion: reduce)'); let seen = true, last = 0, raf = 0, clock = 0;
  function render(dt) {
    const v = cur.fan ? .35 + 1.15 * Math.min(1, cur.fan / 4900) + .25 * cur.load : 0;       // turns a second, slowed down so the blades stay visible
    for (const f of fans) { f.v += (v - f.v) * Math.min(1, dt * 1.5); if (!still.matches) f.a -= f.v * dt * Math.PI * 2; f.g.rotation.z = f.a }
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 5); at.lerp(tAt, k); pos.lerp(tPos, k); sx += (mxp - sx) * k; sy += (myp - sy) * k; cam.position.set(pos.x + sx * .9, pos.y + sy * .45, pos.z); cam.lookAt(at);
    clock += dt; const e = .25 + .75 * cur.load, p = still.matches ? 1 : 1 + .06 * Math.sin(clock * 2.2); M.led.color.set('#8fd0ff').multiplyScalar(e * p); M.glow.color.set('#46ffd6').multiplyScalar(cur.off ? .1 : e * p); for (const c of cards) c.hl.material.opacity = .34 * e * p;
    R.render(sc, cam);
  }
  function tick(t) { raf = requestAnimationFrame(tick); if (t - last < 30) return; const dt = Math.min(.1, (t - last) / 1000); last = t; size(); if (w) render(dt) }      // 30 fps is plenty, and kind to phones
  const run = () => { const go = seen && !document.hidden; if (go && !raf) raf = requestAnimationFrame(tick); if (!go && raf) { cancelAnimationFrame(raf); raf = 0 } };
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; run() }).observe(canvas); document.addEventListener('visibilitychange', run); run();
  const ray = new T.Raycaster(); canvas.addEventListener('click', e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const hit = ray.intersectObjects(cards.map(c => c.hit))[0]; if (hit) onPick(hit.object.userData.i) });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = canvas.getBoundingClientRect(); mxp = (e.clientX - b.left) / b.width * 2 - 1; myp = 1 - (e.clientY - b.top) / b.height * 2 }); canvas.addEventListener('pointerleave', () => mxp = myp = 0);
  function strips() { cards.forEach((c, i) => { const g = c.strip.image.getContext('2d'), m = cur.mem * 6; g.fillStyle = '#050a12'; g.fillRect(0, 0, 1024, 112); g.textBaseline = 'middle'; g.fillStyle = '#e8f3ff'; g.font = '600 50px Geist, system-ui, sans-serif'; g.fillText(`VCU ${i + 1}`, 28, 58);
      for (let k = 0; k < 6; k++) { g.fillStyle = '#1a2533'; g.fillRect(230 + k * 66, 34, 58, 44); g.fillStyle = '#8fd0ff'; g.fillRect(230 + k * 66, 34, 58 * Math.max(0, Math.min(1, m - k)), 44) } g.fillStyle = '#e8f3ff'; g.font = '500 44px Geist, system-ui, sans-serif'; g.fillText(`${m.toFixed(1)} / 6 GB`, 650, 58); g.fillStyle = cur.off ? '#ff8a7a' : cur.load > .05 ? '#46ffd6' : '#6f7d8c'; g.beginPath(); g.arc(976, 56, 14, 0, 7); g.fill(); c.strip.needsUpdate = true }) }
  document.fonts?.ready.then(strips);
  return { set(d) { cur = d; strips() }, focus(i) { foc = i; lay() }, debug: () => ({ w, h, fan: fans[0].a, calls: R.info.render.calls, tris: R.info.render.triangles }) };
}
