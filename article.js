// Write-ups: the moving water above the title, the list of sections beside the text, and the reading line at the top. The text works without any of it.
const $ = s => document.querySelector(s), art = $('.article'), line = document.createElement('div'); line.id = 'read'; line.setAttribute('aria-hidden', 'true'); document.body.append(line);
const heads = [...art.querySelectorAll('h2[id]')], toc = document.createElement('nav'); toc.className = 'toc'; toc.setAttribute('aria-label', 'On this page');
const links = heads.map(h => { const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent; toc.append(a); return a }); art.before(toc); art.parentElement.classList.add('has');
let cur = -1; function read() {
  const r = art.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .6 - r.top) / (r.height - innerHeight * .4))); line.style.transform = `scaleX(${p})`;
  let i = 0; heads.forEach((h, k) => { if (h.getBoundingClientRect().top < 160) i = k }); if (i !== cur) { links[cur]?.removeAttribute('aria-current'); links[cur = i].setAttribute('aria-current', 'true') }
}
addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();

// the surface from below, in dots, like the model pages
const c = $('#water'), g = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)'), col = getComputedStyle(document.body).getPropertyValue('--a'); let w, h, q, raf = 0, seen = true, last = 0;
function size() { q = Math.min(2, devicePixelRatio); w = c.clientWidth; h = c.clientHeight; c.width = w * q; c.height = h * q }
function draw(t) {
  g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = col; const phone = w < 800, rows = phone ? 26 : 34, cols = phone ? 44 : 96, far = h * (phone ? .5 : .6);
  for (let r = 0; r < rows; r++) { const z = 1 + (r / rows) ** 1.5 * 7, near = 1 / z;
    for (let i = 0; i < cols; i++) { const x = (i / (cols - 1) - .5) * 9, y = .2 * Math.sin(x * 1.3 + t * .5 + z) + .13 * Math.sin(x * 2.7 - t * .7 + z * 1.9), X = w * .58 + x * near * w * .34 * (phone ? 1.8 : 1), Y = far - (1.25 + y) * near * far; if (X < -4 || X > w + 4 || Y < -4) continue;
      const s = 1.1 + 2 * near; g.globalAlpha = Math.min(1, (.3 + .6 * near) * (.5 + 3 * Math.max(0, y + .12))); g.fillRect(X, Y, s, s) } }
}
const tick = n => { raf = requestAnimationFrame(tick); if (n - last < 30) return; last = n; draw(n / 1000) }, run = () => { const go = seen && !document.hidden && !still.matches; if (go && !raf) raf = requestAnimationFrame(tick); if (!go && raf) { cancelAnimationFrame(raf); raf = 0 } };
size(); draw(2); addEventListener('resize', () => { size(); draw(last / 1000 || 2) }); new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; run() }).observe(c); document.addEventListener('visibilitychange', run); still.addEventListener('change', run);
