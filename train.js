// Train center. The Mac mini posts status.json to the repo's `status` branch every couple of minutes; this page only reads it.
const $ = id => document.getElementById(id), N = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('src');
const API = 'https://api.github.com/repos/viperdevAI/viperfish/contents/status.json?ref=status', RAW = 'https://raw.githubusercontent.com/viperdevAI/viperfish/status/status.json';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e };
let S = null, pick = null, dc = null, sel = -2, failed = false, got = 0, misses = 0;

async function get(url, headers) { const r = await fetch(url, { headers, cache: 'no-cache' }); if (!r.ok) throw Error(r.status); const s = await r.json(); if (!s.t || !s.runs) throw Error('bad data'); return s }
async function load() {
  try { S = LOCAL ? await get(LOCAL) : await get(API, { Accept: 'application/vnd.github.raw+json' }).catch(() => get(RAW)); failed = false; got = Date.now() / 1000; misses = 0 }     // GitHub's API is fresher but limits each visitor; the raw copy can lag 5 minutes
  catch { failed = true; if (++misses < 6) setTimeout(load, 5000) }      // a laptop that just woke up has no internet for a moment: ask again soon
  draw();
}
const dur = s => s < 90 ? 'about a minute' : s < 5400 ? `about ${Math.round(s / 60)} min` : `about ${N(s / 3600, 1)} hours`;
const ago = s => s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`;
const WORD = { running: 'Running', paused: 'Paused', finished: 'Finished', failed: 'Stopped by a problem', stopped: 'Not running', offline: 'Mac mini offline' };
const list = (dl, rows) => dl.replaceChildren(...rows.filter(r => r[1] != null && r[1] !== false).map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v))));

function draw() {
  const now = Date.now() / 1000;
  if (S) krill(now);
  if (!S) { if (failed) { $('state').dataset.s = 'offline'; $('state').lastChild.textContent = 'No data'; $('doing').textContent = 'Could not reach the training data. Trying again in a moment.' } return }
  const age = now - S.t, off = age > 1500 && (got - S.t > 1500 || misses > 5), r = S.runs[0], st = off ? 'offline' : r.state;
  $('state').dataset.s = st; $('state').lastChild.textContent = `${WORD[st]} · updated ${ago(age)}`;
  $('title').textContent = `${S.model} ${r.id}`;
  $('doing').textContent = r.state === 'finished' ? 'Training is finished.' : [r.doing, r.stage !== r.doing && r.stage].filter(Boolean).join(' · ').replace(' · Train', '') || 'Waiting to start.';
  $('prog').hidden = !r.of; if (r.of) {
    const p = Math.min(100, r.n / r.of * 100); $('bar').firstChild.style.width = p + '%'; $('bar').setAttribute('aria-valuenow', Math.round(p));
    $('count').textContent = `${N(r.n)} of ${N(r.of)}${r.unit ? ' ' + r.unit : r.training && r.stage === 'Train' ? ' steps' : ''}`;
    const left = r.eta && r.eta - age; $('eta').textContent = off || !r.eta ? '' : left > 0 ? `${dur(left)} left in this step` : 'almost done with this step';
  }
  $('note').hidden = !(r.note && !off); $('note').textContent = r.note || '';
  $('stages').replaceChildren(...r.stages.map(([n, s]) => { const li = el('li', s, n, el('small', '', { done: 'Done', now: r.state === 'running' ? 'Now' : 'Here', next: 'Next', skipped: 'Skipped' }[s])); if (s === 'now') li.setAttribute('aria-current', 'step'); return li }));

  lessons(off ? [] : r.latest || []);

  const g = S.gpu, mem = Math.min(24, g.mem || 0), load = off ? 0 : g.load || 0, on = load >= 5;
  if (!$('vcus').children.length) for (let i = 0; i < 4; i++) { const b = el('button'); b.type = 'button'; b.onclick = () => focus(sel === i ? -1 : i); $('vcus').append(b) }
  [...$('vcus').children].forEach((b, i) => {
    const m = mem / 4, cells = el('span', 'cells', ...Array.from({ length: 6 }, (_, k) => { const f = el('b'); f.style.width = Math.max(0, Math.min(1, m - k)) * 100 + '%'; return el('i', '', f) }));
    b.replaceChildren(el('strong', '', `VCU ${i + 1}`, el('span', '', off ? 'Offline' : on ? 'Working' : 'Idle')), cells, el('em', '', N(m, 1)), ' of 6 GB'); b.setAttribute('aria-pressed', sel === i);
  });
  list($('totals'), [['GPU in use', g.load == null ? null : `${g.load}%`], ['Memory in use', `${N(mem, 1)} of 24 GB`], ['Chip temperature', g.temp == null ? null : `${g.temp} °C`], ['Fan speed', g.fan == null ? null : `${N(g.fan)} rpm`]]);
  pins.slice(0, 4).forEach((p, i) => p.replaceChildren(`VCU ${i + 1}`, el('b', '', `${N(mem / 4, 1)} / 6 GB`)));
  dc?.set({ load: load / 100, mem: mem / 24, fan: off ? 0 : g.fan ?? 1500, temp: g.temp, off });

  if (!pick) pick = (S.runs.find(x => x.training) || r).id;
  $('runs').replaceChildren(...S.runs.map(x => { const b = el('button', '', x.id); b.type = 'button'; b.setAttribute('aria-pressed', x.id === pick); b.onclick = () => { pick = x.id; draw() }; return b }));
  const q = S.runs.find(x => x.id === pick) || r, t = q.training; chart(q);
  const L = q.lessons, last = t?.val.at(-1);
  list($('facts'), [['Steps', t && `${N(t.step)} of ${N(t.total)}`], ['Latest validation loss', last && N(last[1], 3)], ['Speed', t?.tok_s && `${N(t.tok_s)} tokens/s`], ['Working SwiftUI lessons', L?.ui != null && N(L.ui)], ['New Swift functions', L?.fn != null && N(L.fn)]]);
  $('log').replaceChildren(...r.events.map(([t, x]) => { const d = new Date(t * 1000), tm = el('time', '', d.toLocaleString('en-US', d.toDateString() === new Date().toDateString() ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' })); tm.dateTime = d.toISOString(); return el('li', '', tm, el('span', '', x)) }));
}

function krill(now) {
  const k = S.krill; $('krill').hidden = !k; if (!k) return;
  const off = now - S.t > 1500, run = k.state === 'running', p = Math.max(0, Math.min(100, ((run ? now : S.t) - k.start) / (k.end - k.start) * 100));
  $('kstate').dataset.s = off ? 'offline' : run ? 'running' : k.state === 'finished' ? 'finished' : 'stopped';
  $('kstate').lastChild.textContent = `${off ? 'Mac mini offline' : run ? 'Running' : k.state === 'finished' ? 'Finished' : 'Not running'} · updated ${ago(now - S.t)}`;
  $('kbar').firstChild.style.width = (k.state === 'finished' ? 100 : p) + '%'; $('kbar').setAttribute('aria-valuenow', Math.round(p));
  $('kleft').textContent = run && !off ? `${dur(Math.max(0, k.end - now))} left` : ''; $('know').textContent = run && !off ? `Training now: ${k.now}` : '';
  const pc = v => v == null ? '–' : `${v}%`;
  $('krows').replaceChildren(...k.rows.map(r => el('tr', '', el('th', '', r.name), el('td', '', N(r.steps)), el('td', '', r.chain == null ? '–' : String(r.chain)), el('td', '', pc(r.c4)), el('td', '', pc(r.c8)), el('td', '', pc(r.c20)))));
}

const how = x => el('span', 'how', el('i'), x.result === 'works' ? x.fixes ? `Works after ${x.fixes === 1 ? 'one repair' : x.fixes + ' repairs'}` : 'Works on the first try' : x.result === 'repairing' ? 'Being repaired' : 'Left out, it didn’t work');
const about = x => el('span', 'uses', ...(x.uses.length ? x.uses.flatMap((u, i) => [...(i ? [' and '] : []), el('code', '', u)]) : ['Plain Swift']));
let newest = '';
function lessons(a) {
  $('lesson').hidden = !a.length; if (!a.length) return;
  const key = JSON.stringify(a[0]); if (key !== newest) { newest = key; const h = el('h3', '', a[0].name), w = how(a[0]); w.dataset.r = a[0].result; $('newest').replaceChildren(h, about(a[0]), w) }
  $('older').replaceChildren(...a.slice(1).map(x => { const w = how(x); w.dataset.r = x.result; return el('li', '', el('b', '', x.name), about(x), w) }));
}

let shown = '';
function chart(q) {
  const box = $('chart'), t = q.training, W = box.clientWidth, key = JSON.stringify([q.id, t, W]); if (key === shown) return; shown = key;
  $('losstext').textContent = t ? 'Lower means fewer mistakes. Validation uses lessons the model never trains on. Each version has its own lessons, so don’t compare the numbers between versions.' : '';
  if (!t || t.loss.length + t.val.length < 2) { box.replaceChildren(el('p', 'empty', `The curve appears here once ${q.id} starts training.`)); return }
  const H = 280, l = 38, rt = 14, tp = 10, bt = 28, all = [...t.loss, ...t.val].map(p => p[1]), lo = Math.floor(Math.min(...all) * 10) / 10, hi = Math.max(lo + .1, Math.ceil(Math.max(...all) * 10) / 10), X = i => l + (W - l - rt) * i / t.total, Y = v => tp + (H - tp - bt) * (hi - v) / (hi - lo);
  const path = p => p.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), ticks = Array.from({ length: Math.round((hi - lo) * 10) + 1 }, (_, k) => lo + k / 10).filter((_, k, a) => a.length < 7 || k % 2 === 0), xs = [0, .5, 1].map(f => Math.round(t.total * f));
  box.innerHTML = `<div class="key"><span><i style="background:var(--loss)"></i>Training</span><span><i style="background:var(--val)"></i>Validation</span></div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Loss for ${q.id}: validation from ${t.val[0]?.[1]} to ${t.val.at(-1)?.[1]}">
    ${ticks.map(v => `<path d="M${l} ${Y(v)}H${W - rt}" stroke="#ffffff14"/><text x="0" y="${Y(v) + 4}">${v.toFixed(1)}</text>`).join('')}${xs.map((x, k) => `<text x="${X(x)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][k]}">${k ? N(x) : 'Step 0'}</text>`).join('')}
    <path d="${path(t.loss)}" fill="none" stroke="var(--loss)" stroke-width="2" stroke-linejoin="round"/><path d="${path(t.val)}" fill="none" stroke="var(--val)" stroke-width="2.5" stroke-linejoin="round"/><path class="x" stroke="#ffffff66" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = box.querySelector('svg'), x = box.querySelector('.x'), tip = box.querySelector('.tip'), near = (p, i) => p.reduce((a, b) => Math.abs(b[0] - i) < Math.abs(a[0] - i) ? b : a);
  const move = e => { const i = Math.max(0, Math.min(t.step, (e.clientX - svg.getBoundingClientRect().left - l) / (W - l - rt) * t.total)), a = t.loss.length && near(t.loss, i), b = t.val.length && near(t.val, i), s = (a || b)[0]; x.setAttribute('d', `M${X(s)} ${tp}V${H - bt}`); x.setAttribute('visibility', 'visible');
    tip.innerHTML = `Step ${N(s)}<br>${a ? `Training <b>${a[1].toFixed(3)}</b><br>` : ''}${b ? `Validation <b>${b[1].toFixed(3)}</b>` : ''}`; tip.hidden = false; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X(s) + (X(s) > W / 2 ? -tip.offsetWidth - 12 : 12))) + 'px' };
  svg.onpointermove = svg.onpointerdown = move; svg.onpointerleave = () => { tip.hidden = true; x.setAttribute('visibility', 'hidden') };
}
const zoomed = i => { sel = i; document.querySelectorAll('.zoom button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === i)); if (S) draw() };      // -2 = the whole Mac mini, -1 = all four, 0 to 3 = one VCU
const focus = i => dc ? dc.view(i) : zoomed(i), pins = [...document.querySelectorAll('.tags em')];
document.querySelectorAll('.zoom button').forEach(b => b.onclick = () => focus(+b.dataset.v)); zoomed(-2);

load(); setInterval(() => document.hidden || load(), 90000); setInterval(() => document.hidden || draw(), 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() }); addEventListener('resize', () => S && draw());
import('./datacenter.js?v=8').then(m => { dc = m.create($('dc'), { onPick: i => focus(sel === i ? -1 : i), onZoom: zoomed, tags: pins }); window.__dc = dc; if (S) setTimeout(draw) }).catch(e => { console.error(e); document.querySelector('.rack').hidden = true });      // no WebGL: the numbers still work
