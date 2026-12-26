// The live collision of collision.html: one scene from the first section to the last. Scrolling selects the section,
// and each section sets the camera, the time and what is shown. Fields come from collision.physics.js (the simple
// model of the check); the BeBe hits and the flow particles are sketches drawn from assumed distributions.
// Coordinates as in the thesis: beam along z, impact parameter along x, so the mean magnetic field is along y.
import * as T from 'three';
import * as P from './collision.physics.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lp = (a, b, t) => a + (b - a) * t, ss = t => t * t * (3 - 2 * t);
const D2R = Math.PI / 180, TAU = 2 * Math.PI;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const sgn = (x, d = 3) => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(d), num = (x, d = 3) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d);

/* ---------- numbers in the text ---------- */
let D = null;
const math = () => { if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false }); };
fetch('data.json').then(r => r.json()).then(d => {
  D = d;
  $$('[data-k]').forEach(el => {
    const v = el.dataset.k.split('.').reduce((a, k) => (a == null ? undefined : a[k]), d);
    el.innerHTML = v == null ? '?' : el.dataset.f != null ? Number(v).toFixed(+el.dataset.f) : v;
  });
  $('#kin').innerHTML += d.S['kin-table'].slice(0, 3).map(r => '<tr>' + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('');
  math();
}).catch(() => {});
addEventListener('load', math);

/* ---------- state ---------- */
const SPECIES = 'Au', NUC = P.NUCLEI[SPECIES], A = NUC.A, Z = NUC.Z, RAD = NUC.R;
const st = { energy: 9, b: 8, rings: '1-6', paused: false, ch: 'hero', p: 0 };
let kin = P.beam(st.energy), seed = 3, ev = P.collide(P.rng(seed), SPECIES, st.b), evV = 0;
const C = { a: css('--a'), b: css('--b'), field: css('--field'), efield: css('--efield'), ink: css('--ink'), paper: css('--paper'), sketch: css('--sketch'), soft: css('--soft'), blue: css('--blue') };

// What each section shows. az, el in degrees (az = 0 looks down the beam, az = -90 looks at the beam from the side).
const CH = {
  hero:      { az: -62, el: 22, dist: 64, time: 'loop', color: 'pn', spec: true, B: 1, plane: 1, badge: 'live', ctl: ['energy', 'b', 'event', 'pause'] },
  question:  { az: -90, el: 5, dist: 56, time: 'apart', color: 'pn', badge: 'live', ctl: ['energy'] },
  nucleus:   { az: -52, el: 14, dist: 38, time: 'zero', color: 'pn', only: 'a', boost: [.4, .8], badge: 'live', ctl: ['energy', 'event'] },
  impact:    { az: 0, el: 0, dist: 60, time: 'zero', color: 'part', badge: 'live', ctl: ['b', 'event'] },
  charge:    { az: -56, el: 17, dist: 32, time: 'zero', only: 'none', charge: 1, boost: [.22, .78], badge: 'live', ctl: ['energy'] },
  instant:   { az: -60, el: 24, dist: 58, time: 'zero', color: 'pn', spec: false, B: 1, E: 1, plane: 1, chart: 'scatter', auto: 1, badge: 'live', ctl: ['energy', 'b', 'event', 'pause'] },
  pulse:     { az: -68, el: 20, dist: 60, time: 'scrub', color: 'part', spec: true, B: 1, plane: 1, chart: 'pulse', badge: 'live', ctl: ['energy', 'b', 'event'] },
  offcentre: { az: 0, el: 0, dist: 60, time: 'zero', color: 'part', spec: true, map: 1, probe: 1, nuc: .5, chart: 'probe', badge: 'live', ctl: ['energy', 'b', 'event'] },
  plane:     { az: 25, el: 11, dist: 500, at: [0, 0, 45], world: 1, badge: 'sketch', ctl: ['rings', 'event', 'pause'] },
  flow:      { az: 0, el: 0, dist: 56, time: 'zero', color: 'part', only: 'part', flow: 1, badge: 'sketch', ctl: ['pause'] },
  check:     { az: -62, el: 22, dist: 64, time: 'loop', color: 'part', spec: true, B: 1, plane: 1, chart: 'check', minbias: 1, badge: 'live', ctl: ['energy', 'pause'] },
};
const secs = $$('.ch'), frame = $('#frame');

/* ---------- renderer ---------- */
let R;
try { R = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { frame.classList.add('nogl'); }
if (R) start();

function start() {
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.setClearColor(new T.Color(C.paper));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 6000);
  scene.add(cam);
  scene.add(new T.HemisphereLight(0xffffff, 0xcfcac0, 1.9));
  const key = new T.DirectionalLight(0xffffff, 1.7); key.position.set(-.5, .9, 1); cam.add(key);
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .62, metalness: 0, ...o });
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), S3 = new T.Vector3(), YA = new T.Vector3(0, 1, 0), XA = new T.Vector3(1, 0, 0), ZA = new T.Vector3(0, 0, 1);

  /* nucleons: one instanced mesh, nucleus a first */
  const NN = 2 * A, RN = .62;
  const nuc = new T.InstancedMesh(new T.SphereGeometry(1, 22, 14), std(0xffffff), NN);
  nuc.frustumCulled = false; scene.add(nuc);
  const show = new Float32Array(NN).fill(1), colNow = new Float32Array(3 * NN), colTo = new Float32Array(3 * NN);
  const PAL = { ap: new T.Color(C.a), an: new T.Color('#a9bde3'), bp: new T.Color(C.b), bn: new T.Color('#ecc0a6'), pp: new T.Color('#5b5852'), pn: new T.Color('#aaa69e') };
  function targetColors(mode) {
    for (let i = 0; i < NN; i++) {
      const s = i >= A, j = i % A, prot = j < Z, part = (s ? ev.partB : ev.partA)[j];
      const c = mode === 'part' && part ? (prot ? PAL.pp : PAL.pn) : s ? (prot ? PAL.bp : PAL.bn) : (prot ? PAL.ap : PAL.an);
      colTo[3 * i] = c.r; colTo[3 * i + 1] = c.g; colTo[3 * i + 2] = c.b;
    }
  }
  targetColors('pn'); colNow.set(colTo);
  nuc.instanceColor = new T.InstancedBufferAttribute(colNow, 3);

  /* reaction plane, beam axis */
  const plane = new T.Mesh(new T.PlaneGeometry(22, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
  const planeEdge = new T.LineSegments(new T.EdgesGeometry(plane.geometry), new T.LineBasicMaterial({ color: 0xb9b4aa, transparent: true, opacity: 0 }));
  scene.add(plane, planeEdge);
  const axis = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, -900), new T.Vector3(0, 0, 900)]), new T.LineBasicMaterial({ color: 0x9a958c }));
  scene.add(axis);

  /* arrows */
  class Arrow {
    constructor(color, r = .2, mat) {
      this.r = r; this.g = new T.Group(); const m = mat || std(color, { depthTest: false, transparent: true });   // drawn over the nucleons, or the field at the centre would be hidden inside them
      this.shaft = new T.Mesh(new T.CylinderGeometry(r, r, 1, 18).translate(0, .5, 0), m);
      this.head = new T.Mesh(new T.ConeGeometry(r * 2.7, r * 7, 22).translate(0, r * 3.5, 0), m);
      this.shaft.renderOrder = 8; this.head.renderOrder = 9; this.g.add(this.shaft, this.head); this.tip = new T.Vector3(); scene.add(this.g);
    }
    set(o, v, k = 1) {   // from the point o along the vector v; k scales the whole arrow in and out
      const len = Math.hypot(v[0], v[1], v[2]);
      this.g.visible = len > .03 && k > .02; if (!this.g.visible) return;
      this.g.position.set(o[0], o[1], o[2]); this.g.quaternion.setFromUnitVectors(YA, V.set(v[0] / len, v[1] / len, v[2] / len));
      const hl = Math.min(this.r * 7, len * .5); this.shaft.scale.set(k, len - hl, k); this.head.position.y = len - hl; this.head.scale.set(k, hl / (this.r * 7), k);
      this.tip.set(o[0] + v[0], o[1] + v[1], o[2] + v[2]);
    }
  }
  const arB = new Arrow(C.field, .24), arE = new Arrow(C.efield, .18), arP = new Arrow(C.field, .2), arV = new Arrow(C.ink, .12);
  const KF = 44, FMAX = 19;                         // fm of arrow per m_pi^2, and the longest arrow
  const fvec = (f, i) => { let x = f[i] * KF, y = f[i + 1] * KF, z = f[i + 2] * KF; const l = Math.hypot(x, y, z); if (l > FMAX) { x *= FMAX / l; y *= FMAX / l; z *= FMAX / l; } return [x, y, z]; };

  /* map of the magnetic field in the transverse plane */
  const MG = 15, MSTEP = 1.5, MN = MG * MG;
  const mapGeo = new T.LatheGeometry([[0, -.5], [.06, -.5], [.06, .12], [.19, .12], [0, .5]].map(p => new T.Vector2(p[0], p[1])), 10).rotateZ(-Math.PI / 2);
  const fmap = new T.InstancedMesh(mapGeo, new T.MeshBasicMaterial({ color: C.field, depthTest: false }), MN);
  fmap.renderOrder = 5; fmap.frustumCulled = false; scene.add(fmap);
  const probeDot = new T.Mesh(new T.SphereGeometry(.34, 18, 12), new T.MeshBasicMaterial({ color: C.blue, depthTest: false })); probeDot.renderOrder = 6; scene.add(probeDot);
  const probe = [3, 0, 0];

  /* one moving charge: electric field lines, magnetic loops */
  const charge = new T.Group(); scene.add(charge);
  charge.add(new T.Mesh(new T.SphereGeometry(.75, 28, 18), std(C.a)));
  const NL = 54, lines = new T.InstancedMesh(new T.CylinderGeometry(.045, .045, 1, 8).translate(0, .5, 0), std(C.efield), NL); lines.frustumCulled = false; charge.add(lines);
  const ldir = []; for (let i = 0; i < NL; i++) { const z = 1 - 2 * (i + .5) / NL, r = Math.sqrt(1 - z * z), a = i * 2.39996323; ldir.push([r * Math.cos(a), r * Math.sin(a), z]); }
  const loopMat = std(C.field, { transparent: true, opacity: 0 }), loops = new T.Group(); charge.add(loops);
  [2.6, 4.6, 6.6].forEach(r => {
    loops.add(new T.Mesh(new T.TorusGeometry(r, .06, 8, 96), loopMat));
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + r, c = new T.Mesh(new T.ConeGeometry(.2, .62, 14), loopMat); c.position.set(r * Math.cos(a), r * Math.sin(a), 0); c.rotation.z = a + Math.PI; loops.add(c); }
  });

  /* flow sketch: particles leaving the overlap region, more of them in the reaction plane */
  const V2S = .15, NPF = 260, fl = new T.InstancedMesh(new T.SphereGeometry(.24, 12, 8), std(C.ink), NPF); fl.frustumCulled = false; scene.add(fl);
  const fr = P.rng(21), fp = [];
  while (fp.length < NPF) { const phi = TAU * fr(); if (fr() * (1 + 2 * V2S) > 1 + 2 * V2S * Math.cos(2 * phi)) continue; const pz = .9 * (fr() - .5), n = Math.hypot(1, pz); fp.push({ x: Math.cos(phi) / n, y: Math.sin(phi) / n, z: pz / n, ph: fr(), sp: .75 + .5 * fr() }); }
  const curve = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 180 }, (_, i) => { const a = i * TAU / 180, r = 11 * (1 + 2 * V2S * Math.cos(2 * a)); return new T.Vector3(r * Math.cos(a), r * Math.sin(a), 0); })),
    new T.LineBasicMaterial({ color: C.sketch, transparent: true, opacity: 0 })); scene.add(curve);

  /* BeBe: two hodoscopes of 162 hexagonal cells (rings 2 to 7 of a honeycomb), 2 m from the collision. Lengths in cm. */
  const HS = 5 / Math.sqrt(3), ZB = 200, cells = [], cellAt = {};
  for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) { const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (d < 2 || d > 7) continue; cellAt[q + ',' + r] = cells.length; cells.push({ x: 1.5 * HS * q, y: 5 * (r + q / 2), ring: d - 1 }); }
  const NC = cells.length, bebe = new T.Group(); scene.add(bebe);
  const hexGeo = new T.CylinderGeometry(HS * .93, HS * .93, 2, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
  const panels = [1, -1].map(s => { const m = new T.InstancedMesh(hexGeo, std(0xffffff, { roughness: .8 }), NC); cells.forEach((c, i) => { M4.makeTranslation(c.x, c.y, s * ZB); m.setMatrixAt(i, M4); m.setColorAt(i, new T.Color(1, 1, 1)); }); m.frustumCulled = false; bebe.add(m); return m; });
  const NT = 150, tracks = new T.InstancedMesh(new T.CylinderGeometry(.22, .22, 1, 6).translate(0, .5, 0), new T.MeshBasicMaterial({ color: C.ink, transparent: true, opacity: .3, depthWrite: false }), 2 * NT); tracks.frustumCulled = false; bebe.add(tracks);
  const ip = new T.Mesh(new T.SphereGeometry(2.2, 20, 14), std(C.ink)); bebe.add(ip);
  const bar = (len, h, color) => [1, -1].map(s => { const m = new T.Mesh(new T.BoxGeometry(len, h, 3.6), new T.MeshBasicMaterial({ color })); m.position.z = s * ZB; bebe.add(m); return m; });
  bar(98, .5, C.ink); const estBars = bar(86, 1.1, C.field);
  const CELL = ['#f7f5ef', '#edb24c', '#dd6f2b', '#b5341c'].map(c => new T.Color(c)), OFF = new T.Color('#d6d2c9'), tc = new T.Color();
  const V1S = .24, br = P.rng(5); let bev = null, bevT = 9, psiNow = 0;
  function bebeEvent() {
    const hits = [], count = [new Uint8Array(NC), new Uint8Array(NC)];
    for (let k = 0; k < 2; k++) { const s = k ? -1 : 1, n = 70 + Math.floor(45 * br());
      for (let i = 0; i < n; i++) { const eta = 2.3 + 1.7 * br(), rr = ZB * Math.tan(2 * Math.atan(Math.exp(-eta))); let phi;
        do { phi = TAU * br(); } while (br() * (1 + 2 * V1S) > 1 + 2 * V1S * s * Math.cos(phi));
        const x = rr * Math.cos(phi), y = rr * Math.sin(phi), fq = x / (1.5 * HS), fr2 = y / 5 - fq / 2;
        let q = Math.round(fq), r = Math.round(fr2), z = Math.round(-fq - fr2); const dq = Math.abs(q - fq), dr = Math.abs(r - fr2), dz = Math.abs(z + fq + fr2);
        if (dq > dr && dq > dz) q = -r - z; else if (dr > dz) r = -q - z;
        const c = cellAt[q + ',' + r]; if (c == null || hits.length >= 2 * NT) continue; count[k][c]++; hits.push({ k, x, y }); } }
    bev = { hits, count }; bevT = 0; bebePsi();
  }
  function bebePsi() {   // first-harmonic event plane from the lit cells, hits per cell as weight; the backward side enters with the opposite sign
    if (!bev) return; let qx = 0, qy = 0, n = [0, 0]; const rmax = st.rings === '1-2' ? 2 : 6;
    for (let k = 0; k < 2; k++) cells.forEach((c, i) => { if (c.ring > rmax || !bev.count[k][i]) return; const w = bev.count[k][i] * (k ? -1 : 1), ph = Math.atan2(c.y, c.x); qx += w * Math.cos(ph); qy += w * Math.sin(ph); n[k] += bev.count[k][i]; });
    bev.psi = Math.atan2(qy, qx); bev.n = n;
  }

  /* ---------- labels over the picture ---------- */
  const ov = $('#ov'), svg = ov.querySelector('svg'), pool = [];
  let W = 1, H = 1;
  const proj = p => { V.set(p[0], p[1], p[2]).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H, V.z < 1]; };
  function labels(list) {
    while (pool.length < list.length) { const s = document.createElement('span'), l = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3); ov.append(s); svg.append(l, c); pool.push({ s, l, c, t: '' }); }
    pool.forEach((o, i) => {
      const L = list[i]; if (!L) { o.s.style.opacity = 0; o.l.style.display = o.c.style.display = 'none'; return; }
      if (o.t !== L.text) { o.s.innerHTML = L.text; o.t = L.text; }
      let ax, ay, tr, x1, y1, ok;
      if (L.a) { const a = proj(L.a), b = proj(L.b); ok = a[2] && b[2]; x1 = b[0]; y1 = b[1]; ax = a[0]; ay = a[1]; o.c.style.display = 'none'; o.s.style.transform = `translate(${(a[0] + b[0]) / 2}px,${Math.min(a[1], b[1]) - 14}px) translate(-50%,-50%)`; }
      else { const p = proj(L.at), dx = L.dx ?? 26, dy = L.dy ?? -22; ok = p[2]; x1 = p[0]; y1 = p[1]; ax = p[0] + dx; ay = p[1] + dy; o.c.style.display = ''; o.c.setAttribute('cx', x1); o.c.setAttribute('cy', y1); o.s.style.transform = `translate(${ax}px,${ay}px) translate(${dx >= 0 ? 0 : -100}%,-50%)`; }
      o.s.style.opacity = ok ? 1 : 0; o.l.style.display = ok ? '' : 'none'; if (!ok) o.c.style.display = 'none';
      o.l.setAttribute('x1', x1); o.l.setAttribute('y1', y1); o.l.setAttribute('x2', ax); o.l.setAttribute('y2', ay);
    });
  }

  /* ---------- inset chart ---------- */
  const cv = $('#chart'), cx = cv.getContext('2d');
  const ticks = (a, b, n) => { const raw = (b - a) / n, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].find(k => k * m >= raw) * m, out = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) out.push(Math.abs(v) < 1e-12 ? 0 : v); return out; };
  function drawChart(c) {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio, 2); if (!w) return;
    if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, w, h);
    const l = 38, r = 12, t = 24 + 12 * c.legend.length + (c.legend.length ? 4 : 0), b = 26, X = x => l + (x - c.x[0]) / (c.x[1] - c.x[0]) * (w - l - r), Y = y => h - b - (y - c.y[0]) / (c.y[1] - c.y[0]) * (h - t - b);
    cx.font = '9.5px "JetBrains Mono", monospace'; cx.lineWidth = 1; cx.textBaseline = 'middle';
    cx.strokeStyle = '#e4e1da'; cx.fillStyle = C.soft; cx.textAlign = 'right';
    ticks(c.y[0], c.y[1], 3).forEach(v => { cx.beginPath(); cx.moveTo(l, Y(v)); cx.lineTo(w - r, Y(v)); cx.stroke(); cx.fillText(String(+v.toFixed(3)).replace('-', '−'), l - 5, Y(v)); });
    cx.textAlign = 'center'; ticks(c.x[0], c.x[1], 4).forEach(v => cx.fillText(String(+v.toFixed(3)).replace('-', '−'), X(v), h - b + 9));
    cx.fillText(c.xl, (l + w - r) / 2, h - 6);
    cx.strokeStyle = '#b9b4aa'; cx.beginPath();
    if (c.y[0] < 0 && c.y[1] > 0) { cx.moveTo(l, Y(0)); cx.lineTo(w - r, Y(0)); } if (c.x[0] < 0 && c.x[1] > 0) { cx.moveTo(X(0), t); cx.lineTo(X(0), h - b); } cx.stroke();
    cx.save(); cx.beginPath(); cx.rect(l, t - 4, w - l - r, h - t - b + 4); cx.clip();
    (c.hline || []).forEach(o => { cx.setLineDash([4, 3]); cx.strokeStyle = o.color; cx.beginPath(); cx.moveTo(l, Y(o.y)); cx.lineTo(w - r, Y(o.y)); cx.stroke(); cx.setLineDash([]); });
    (c.series || []).forEach(s => { if (!s.x) return; cx.strokeStyle = s.color; cx.lineWidth = s.w || 1.5; cx.beginPath(); let on = false;
      for (let i = 0; i < s.x.length; i++) { if (s.until != null && s.x[i] > s.until) break; on ? cx.lineTo(X(s.x[i]), Y(s.y[i])) : cx.moveTo(X(s.x[i]), Y(s.y[i])); on = true; } cx.stroke(); });
    (c.dots || []).forEach(s => { cx.fillStyle = s.color; s.pts.forEach(p => { cx.beginPath(); cx.arc(X(p[0]), Y(p[1]), s.r || 1.6, 0, TAU); cx.fill(); }); });
    if (c.cursor != null) { cx.strokeStyle = C.blue; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(X(c.cursor), t - 4); cx.lineTo(X(c.cursor), h - b); cx.stroke(); }
    cx.restore();
    cx.textAlign = 'left'; cx.fillStyle = C.ink; cx.fillText(c.title, 10, 13);
    c.legend.forEach((g, i) => { cx.fillStyle = g[1]; cx.fillText(g[0], 10, 27 + 12 * i); });
  }

  /* ---------- curves of the current event ---------- */
  const tSpan = () => 3 + 2.6 * RAD / (kin.gamma * kin.v), T0 = () => 15 / kin.v;
  const F = new Float64Array(6);
  function pulseAt(obs, spec) { const n = 161, ts = tSpan(), x = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = -ts + 2 * ts * i / (n - 1); y[i] = -P.collisionFields(ev, kin.v, kin.gamma, x[i], obs, spec, F)[4]; } return { x, y }; }
  let cache = { v: -1 }, probeV = 0;
  function curves() { if (cache.v !== evV) cache = { v: evV, origin: pulseAt([0, 0, 0], true), pv: -1 }; if (cache.pv !== probeV) { cache.probe = pulseAt(probe, true); cache.pv = probeV; } return cache; }
  const scat = []; let scatKey = '';
  function scatter() { const k = st.energy + '/' + st.b; if (k !== scatKey) { scat.length = 0; scatKey = k; } P.collisionFields(ev, kin.v, kin.gamma, 0, [0, 0, 0], false, F); scat.push([F[3], F[4]]); if (scat.length > 600) scat.shift(); }
  const binOf = b => b <= 5 ? '0-5' : b >= 7 && b <= 10 ? '7-10' : b >= 12 ? '12-16' : null;

  /* ---------- events and controls ---------- */
  function changed() { evV++; targetColors(CH[st.ch].color || 'pn'); if (st.ch === 'instant') scatter(); }
  function newEvent(b = st.b) { ev = P.collide(P.rng(++seed), SPECIES, b); changed(); }
  const ctl = { energy: $('#c-energy'), b: $('#c-b'), rings: $('#c-rings'), event: $('#c-event'), pause: $('#c-pause') };
  ctl.energy.querySelectorAll('button').forEach(bn => bn.onclick = () => { st.energy = +bn.dataset.v; kin = P.beam(st.energy); ctl.energy.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === bn)); changed(); });
  const bIn = ctl.b.querySelector('input'), bOut = ctl.b.querySelector('output');
  bIn.oninput = () => { st.b = +bIn.value; bOut.textContent = st.b.toFixed(1) + ' fm'; P.setB(ev, st.b); changed(); };
  ctl.rings.querySelectorAll('button').forEach(bn => bn.onclick = () => { st.rings = bn.dataset.v; ctl.rings.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === bn)); bebePsi(); $('#t-res').src = `figures/T_resolution_AuAu_${st.rings}.svg`; });
  ctl.event.onclick = () => { if (st.ch === 'plane') bebeEvent(); else newEvent(); };
  ctl.pause.onclick = () => { st.paused = !st.paused; ctl.pause.textContent = st.paused ? 'Play' : 'Pause'; ctl.pause.setAttribute('aria-pressed', st.paused); };
  const still = () => st.paused || reduce;

  /* ---------- camera ---------- */
  const camNow = { az: CH.hero.az, el: CH.hero.el, ld: Math.log(CH.hero.dist), at: [0, 0, 0] }, user = { az: 0, el: 0, z: 0 };
  let drag = null;
  frame.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; if (CH[st.ch].probe) { setProbe(e); return; } drag = { x: e.clientX, y: e.clientY }; frame.classList.add('held'); try { frame.setPointerCapture(e.pointerId); } catch (_) {} });
  frame.addEventListener('pointermove', e => { if (CH[st.ch].probe) { if (e.pointerType === 'mouse' || e.buttons) setProbe(e); return; } if (!drag) return; user.az -= (e.clientX - drag.x) * .35; user.el = cl(user.el + (e.clientY - drag.y) * .3, -80, 80); drag = { x: e.clientX, y: e.clientY }; });
  const drop = () => { drag = null; frame.classList.remove('held'); }; frame.addEventListener('pointerup', drop); frame.addEventListener('pointercancel', drop);
  frame.addEventListener('keydown', e => { const k = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (!k) return; e.preventDefault(); if (CH[st.ch].probe) { probe[0] = cl(probe[0] - k[0] / 16, -10, 10); probe[1] = cl(probe[1] + k[1] / 12, -10, 10); probeV++; } else { user.az += k[0]; user.el = cl(user.el + k[1], -80, 80); } });
  $('#zin').onclick = () => user.z = cl(user.z - .25, -1.2, .8); $('#zout').onclick = () => user.z = cl(user.z + .25, -1.2, .8); $('#zre').onclick = () => { user.az = user.el = user.z = 0; };
  const ray = new T.Raycaster(), zPlane = new T.Plane(new T.Vector3(0, 0, 1), 0), ndc = new T.Vector2();
  function setProbe(e) { const r = frame.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); if (ray.ray.intersectPlane(zPlane, V2)) { probe[0] = cl(V2.x, -10, 10); probe[1] = cl(V2.y, -10, 10); probeV++; } }
  new ResizeObserver(() => { W = frame.clientWidth; H = frame.clientHeight; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }).observe(frame);

  /* ---------- which section ---------- */
  const narrow = matchMedia('(max-width:899px)');
  function locate() {
    const y = innerHeight * (narrow.matches ? .78 : .5); let cur = secs[0], p = 0;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top <= y) { cur = s; p = cl((y - r.top) / r.height); } }
    st.p = p; if (cur.dataset.s !== st.ch) enter(cur.dataset.s, cur);
  }
  function enter(id, sec) {
    const was = CH[st.ch], c = CH[id]; st.ch = id;
    $('#fig').textContent = `Fig. ${String(secs.indexOf(sec) + 1).padStart(2, '0')} · ${sec.dataset.n}`;
    const bd = $('#badge'); bd.dataset.kind = c.badge; bd.textContent = c.badge === 'sketch' ? 'Sketch · not a result' : 'Computed live';
    Object.entries(ctl).forEach(([k, el]) => el.hidden = !c.ctl.includes(k));
    frame.classList.toggle('probe', !!c.probe); cv.classList.toggle('on', !!c.chart);
    user.az = user.el = user.z = 0;
    if (was.minbias && !c.minbias) P.setB(ev, st.b);
    if (c.minbias) newEvent(P.minBiasB(P.rng(seed * 7 + 1), 16)); else changed();
    if (c.time === 'loop') loopPh = cl((tNow + T0()) / (2 * T0()), 0, .98);
    if (id === 'plane' && !bev) bebeEvent();
  }
  addEventListener('scroll', locate, { passive: true }); addEventListener('resize', locate);

  /* ---------- frame ---------- */
  let tNow = -6, loopPh = reduce ? .44 : .12, last = performance.now(), gam = kin.gamma, world = 0, autoT = 0, clock = 0;
  const vis = { B: 0, E: 0, plane: 0, map: 0, charge: 0, flow: 0, nuc: 1, boost: 1 };
  enter('hero', secs[0]); locate();

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += still() ? 0 : dt;
    const c = CH[st.ch], k = 1 - Math.exp(-dt * 7), ease = (key, to) => vis[key] += (to - vis[key]) * k;

    // time
    if (c.time === 'loop') { if (!still()) { loopPh += dt / 7.5; if (loopPh >= 1) { loopPh = 0; if (c.minbias) newEvent(P.minBiasB(P.rng(seed * 7 + 1), 16)); } } tNow = lp(-T0(), T0(), loopPh); }
    else { const to = c.time === 'apart' ? -7.5 / kin.v : c.time === 'scrub' ? lp(-tSpan(), tSpan(), cl((st.p - .1) / .8)) : 0; tNow += (to - tNow) * (1 - Math.exp(-dt * 9)); }
    if (c.auto && !still()) { autoT += dt; if (autoT > 1) { autoT = 0; newEvent(); } }

    // what is shown
    ease('B', c.B ? 1 : 0); ease('E', c.E ? 1 : 0); ease('plane', c.plane ? 1 : 0); ease('map', c.map ? 1 : 0); ease('charge', c.charge ? 1 : 0); ease('flow', c.flow ? 1 : 0); ease('nuc', c.nuc || 1);
    ease('boost', c.boost ? ss(cl((st.p - c.boost[0]) / (c.boost[1] - c.boost[0]))) : 1);
    world += ((c.world ? 1 : 0) - world) * (1 - Math.exp(-dt * 5));
    gam += (kin.gamma - gam) * k; const gc = lp(1, gam, vis.boost), fmS = 1 - ss(cl(world * 2.2));

    // nucleons
    for (let i = 0; i < NN; i++) {
      const s = i >= A, j = i % A, pos = s ? ev.pb : ev.pa, part = (s ? ev.partB : ev.partA)[j];
      const want = c.world || c.only === 'none' ? 0 : c.only === 'a' ? (s ? 0 : 1) : c.only === 'part' ? part : 1;
      show[i] += (want - show[i]) * k; const r = RN * show[i] * vis.nuc * fmS;
      M4.compose(V.set(pos[3 * j], pos[3 * j + 1], pos[3 * j + 2] / gc + (s ? -1 : 1) * kin.v * tNow), Q.identity(), S3.set(r, r, r / gc)); nuc.setMatrixAt(i, M4);
    }
    for (let i = 0; i < 3 * NN; i++) colNow[i] += (colTo[i] - colNow[i]) * k;
    nuc.instanceMatrix.needsUpdate = true; nuc.instanceColor.needsUpdate = true; nuc.visible = fmS > .01;

    // field at the centre
    const spec = c.spec !== false; P.collisionFields(ev, kin.v, kin.gamma, tNow, [0, 0, 0], spec, F);
    const f0 = Array.from(F);
    arB.set([0, 0, 0], fvec(F, 3), vis.B * fmS); arE.set([0, 0, 0], fvec(F, 0), vis.E * fmS);
    plane.material.opacity = .3 * vis.plane * fmS; planeEdge.material.opacity = vis.plane * fmS; plane.visible = planeEdge.visible = vis.plane * fmS > .01;

    // map and observation point
    fmap.visible = probeDot.visible = vis.map > .02;
    let fProbe = null;
    if (fmap.visible) {
      for (let i = 0; i < MN; i++) { const x = (i % MG - (MG - 1) / 2) * MSTEP, y = (Math.floor(i / MG) - (MG - 1) / 2) * MSTEP; P.collisionFields(ev, kin.v, kin.gamma, tNow, [x, y, 0], true, F);
        const m = Math.hypot(F[3], F[4]), len = 1.38 * Math.min(1, Math.sqrt(m / .3)) * vis.map; M4.compose(V.set(x, y, 0), Q.setFromAxisAngle(ZA, Math.atan2(F[4], F[3])), S3.set(len, len, len)); fmap.setMatrixAt(i, M4); }
      fmap.instanceMatrix.needsUpdate = true; probeDot.position.set(probe[0], probe[1], 0);
      P.collisionFields(ev, kin.v, kin.gamma, tNow, probe, true, F); fProbe = Array.from(F);
    }
    arP.set(probe, fProbe ? fvec(fProbe, 3) : [0, 0, 0], vis.map);

    // one charge
    charge.visible = vis.charge > .02;
    const vc = Math.sqrt(1 - 1 / (gc * gc));
    if (charge.visible) {
      charge.scale.setScalar(vis.charge);
      ldir.forEach((d, i) => { const n = Math.hypot(d[0], d[1], d[2] / gc); V.set(d[0] / n, d[1] / n, d[2] / gc / n); M4.compose(V2.copy(V).multiplyScalar(1), Q.setFromUnitVectors(YA, V), S3.set(1, 9, 1)); lines.setMatrixAt(i, M4); });
      lines.instanceMatrix.needsUpdate = true; loopMat.opacity = cl(vc * 1.05) * vis.charge; loops.visible = loopMat.opacity > .03;
    }
    arV.set([0, 0, 0], [0, 0, 9 * vc], vis.charge * (vc > .04 ? 1 : 0));

    // flow sketch
    fl.visible = curve.visible = vis.flow > .02;
    if (fl.visible) { fp.forEach((q, i) => { const tau = (clock * .16 * q.sp + q.ph) % 1, r = 2 + 15 * tau, s = vis.flow * Math.sqrt(Math.sin(Math.PI * tau)); M4.compose(V.set(q.x * r, q.y * r, q.z * r), Q.identity(), S3.set(s, s, s)); fl.setMatrixAt(i, M4); }); fl.instanceMatrix.needsUpdate = true; curve.material.opacity = vis.flow; }

    // BeBe
    const bS = ss(cl(world * 2.2 - 1.2)); bebe.visible = bS > .01;
    if (bebe.visible) {
      bebe.scale.setScalar(.3 + .7 * bS);
      if (!still()) { bevT += dt; if (bevT > 3 && st.ch === 'plane') bebeEvent(); } else bevT = Math.max(bevT, 1.2);
      const grow = ss(cl(bevT / .55)), lit = cl((bevT - .5) / .3), rmax = st.rings === '1-2' ? 2 : 6;
      panels.forEach((m, kk) => { cells.forEach((cc, i) => { const n = Math.min(3, bev.count[kk][i]); tc.copy(cc.ring > rmax ? OFF : CELL[0]); if (n) tc.lerp(CELL[n], lit * (cc.ring > rmax ? .35 : 1)); m.setColorAt(i, tc); }); m.instanceColor.needsUpdate = true; });
      for (let i = 0; i < 2 * NT; i++) { const hgt = bev.hits[i]; if (!hgt) { M4.makeScale(0, 0, 0); tracks.setMatrixAt(i, M4); continue; } const z = hgt.k ? -ZB : ZB, len = Math.hypot(hgt.x, hgt.y, z);
        M4.compose(V.set(0, 0, 0), Q.setFromUnitVectors(YA, V2.set(hgt.x / len, hgt.y / len, z / len)), S3.set(1, len * grow, 1)); tracks.setMatrixAt(i, M4); }
      tracks.instanceMatrix.needsUpdate = true; tracks.material.opacity = .3 * (1 - .55 * cl((bevT - 1) / 1));
      let dpsi = bev.psi - psiNow; dpsi = Math.atan2(Math.sin(dpsi), Math.cos(dpsi)); psiNow += dpsi * (lit > 0 ? k : 0);
      estBars.forEach(m => m.rotation.z = psiNow);
    }

    // camera
    const at = c.only === 'a' ? [ev.b / 2, 0, 0] : c.at || [0, 0, 0], fit = Math.max(1, 1.02 / cam.aspect);
    let daz = c.az - camNow.az; daz -= 360 * Math.round(daz / 360); const kc = 1 - Math.exp(-dt * 4.2);
    camNow.az += daz * kc; camNow.el += (c.el - camNow.el) * kc; camNow.ld += (Math.log(c.dist) - camNow.ld) * kc; for (let i = 0; i < 3; i++) camNow.at[i] += (at[i] - camNow.at[i]) * kc;
    const az = (camNow.az + user.az) * D2R, el = cl(camNow.el + user.el, -88, 88) * D2R, dist = Math.exp(camNow.ld + user.z) * fit;
    cam.position.set(camNow.at[0] + dist * Math.cos(el) * Math.sin(az), camNow.at[1] + dist * Math.sin(el), camNow.at[2] + dist * Math.cos(el) * Math.cos(az));
    cam.lookAt(camNow.at[0], camNow.at[1], camNow.at[2]); cam.updateMatrixWorld();
    R.render(scene, cam);

    // labels, read-out, chart
    const head = `√s = ${st.energy} GeV · γ = ${kin.gamma.toFixed(2)} · v = ${kin.v.toFixed(3)} c`, tl = `t = ${num(tNow, 1)} fm`, by = (f, w = 'centre') => `−eB<sub>y</sub> at the ${w} = <b>${num(-f[4])}</b> m<sub>π</sub>²`;
    const evl = `b = ${ev.b.toFixed(1)} fm · ${ev.nPart} participants · ${ev.specProtons} spectator protons`;
    let L = [], Rd = [], ch = null; const id = st.ch, cur = c.chart ? curves() : null, ts = tSpan();
    if (id === 'hero') { L = [{ at: arB.tip.toArray(), text: 'magnetic field', dx: 28, dy: 18 }, { at: [-9, 0, -20], text: 'reaction plane', dx: -24, dy: 22 }]; Rd = [head, `b = ${ev.b.toFixed(1)} fm · ${tl}`, by(f0)]; }
    if (id === 'question') { const z0 = kin.v * tNow, hw = RAD / gam; L = [{ a: [0, RAD + 1.6, z0 - hw], b: [0, RAD + 1.6, z0 + hw], text: `2R/γ = ${(2 * hw).toFixed(2)} fm` }, { a: [0, -RAD - 3.4, -z0], b: [0, -RAD - 3.4, -z0 + kin.v * 3], text: `${(kin.v * 3).toFixed(2)} fm in 3 fm/c` }]; Rd = [head]; }
    if (id === 'nucleus') { const x0 = ev.b / 2, hw = RAD / gc; L = [{ a: [x0, RAD + 1.4, -hw], b: [x0, RAD + 1.4, hw], text: `${(2 * hw).toFixed(1)} fm along the beam` }]; Rd = [vis.boost < .02 ? 'At rest · γ = 1' : `γ = ${gc.toFixed(2)} · v = ${vc.toFixed(3)} c`, '79 protons · 118 neutrons']; }
    if (id === 'impact') { L = [{ a: [-ev.b / 2, -RAD - 2.2, 0], b: [ev.b / 2, -RAD - 2.2, 0], text: `b = ${ev.b.toFixed(1)} fm` }]; Rd = [evl]; }
    if (id === 'charge') { L = [{ at: [0, 9.6, 0], text: 'electric field', dx: 22, dy: -16 }]; if (vc > .3) L.push({ at: [-4.6, 0, 0], text: 'magnetic field', dx: -24, dy: 26 }, { at: arV.tip.toArray(), text: 'velocity', dx: 22, dy: 16 }); Rd = [vis.boost < .02 ? 'At rest · γ = 1 · no magnetic field' : `γ = ${gc.toFixed(2)} · v = ${vc.toFixed(3)} c`]; }
    if (id === 'instant') {
      L = [{ at: arB.tip.toArray(), text: 'eB', dx: 24, dy: 16 }, { at: arE.tip.toArray(), text: 'eE', dx: 24, dy: -16 }];
      let mx = 0, my = 0; scat.forEach(p => { mx += p[0] / scat.length; my -= p[1] / scat.length; });
      Rd = [head, `b = ${ev.b.toFixed(1)} fm · full overlap · all protons`, `this event: eB<sub>x</sub> = ${sgn(f0[3])} · −eB<sub>y</sub> = <b>${num(-f0[4])}</b>`, `mean of ${scat.length}: ⟨eB<sub>x</sub>⟩ = ${sgn(mx)} · ⟨−eB<sub>y</sub>⟩ = <b>${num(my)}</b>`];
      const ref = D && Number.isInteger(st.b) && D.B.scan[st.energy].overlap.mBy[st.b]; if (ref != null && ref !== false) Rd.push(`<i>Python model, ${D.S.events_b} events: ${num(ref)}</i>`);
      ch = { title: 'eBy against eBx (mπ²), one dot per event', legend: [], x: [-.5, .5], y: [-.5, .5], xl: 'eBx', dots: [{ pts: scat, color: C.field }, { pts: scat.length ? [[mx, -my]] : [], color: C.ink, r: 3.2 }] };
    }
    if (id === 'pulse') {
      L = [{ at: arB.tip.toArray(), text: 'eB', dx: 24, dy: 16 }]; Rd = [head, `${evl}`, `${tl} · ${by(f0)}`];
      const bin = binOf(ev.b), mean = D && bin && D.C.pulse[`${SPECIES}_${st.energy}`], ym = Math.max(.05, ...cur.origin.y, ...(mean ? mean.spectators[bin].mBy : []));
      ch = { title: '−eBy at the centre (mπ²), spectator protons', legend: [['this event', C.field]].concat(mean ? [[`model mean, b ${bin.replace('-', '–')} fm`, C.soft]] : []), x: [-ts, ts], y: [0, ym * 1.12], xl: 't (fm), 0 = full overlap', cursor: tNow,
        series: [mean && { x: mean.t, y: mean.spectators[bin].mBy, color: '#a9a49b', w: 1.5 }, { ...cur.origin, color: C.field, w: 2, until: tNow }].filter(Boolean) };
    }
    if (id === 'offcentre') {
      L = [{ at: probe, text: `x = ${num(probe[0], 1)}, y = ${num(probe[1], 1)} fm`, dx: 26, dy: -24 }]; Rd = [head, evl, by(f0, 'origin'), by(fProbe || f0, 'point')];
      const all = [...cur.origin.y, ...cur.probe.y], lo = Math.min(0, ...all), hi = Math.max(.05, ...all), pad = .08 * (hi - lo);
      ch = { title: '−eBy (mπ²), this event', legend: [['at the point', C.field], ['at the origin', C.soft]], x: [-ts, ts], y: [lo - (lo < 0 ? pad : 0), hi + pad], xl: 't (fm)', series: [{ ...cur.origin, color: '#a9a49b', w: 1.5 }, { ...cur.probe, color: C.field, w: 2 }] };
    }
    if (id === 'plane' && bev) {
      const dd = Math.atan2(Math.sin(psiNow), Math.cos(psiNow)) / D2R;
      L = [{ at: [0, -39, ZB], text: W < 480 ? 'BeBe · 162 cells' : 'BeBe · 162 cells · 2 m from the collision', dx: W < 480 ? 12 : 22, dy: 30 }, { at: [0, 0, 0], text: 'collision', dx: -22, dy: 26 }, { at: [-49, 0, -ZB], text: 'true reaction plane', dx: -20, dy: 24 }, { at: [43 * Math.cos(psiNow), 43 * Math.sin(psiNow), ZB], text: 'estimated plane', dx: 22, dy: 20 }];
      Rd = [`Sketch · assumed v<sub>1</sub> = ${V1S}`, `${bev.n[0]} + ${bev.n[1]} hits in ${st.rings === '1-2' ? 'rings 1–2' : 'rings 1–6'}`, `Ψ<sub>1</sub> − Ψ<sub>RP</sub> = <b>${sgn(dd, 0)}°</b>`];
    }
    if (id === 'flow') { L = [{ at: [11 * (1 + 2 * V2S), 0, 0], text: 'more particles in the plane', dx: -18, dy: -34 }, { at: [0, 11 * (1 - 2 * V2S), 0], text: 'fewer out of it', dx: 24, dy: -22 }]; Rd = [`Sketch · assumed v<sub>2</sub> = ${V2S}`, `${ev.nPart} participants at b = ${ev.b.toFixed(1)} fm`]; }
    if (id === 'check') {
      L = [{ at: arB.tip.toArray(), text: 'eB', dx: 24, dy: 16 }]; Rd = [head, `minimum bias · ${evl}`, `${tl} · ${by(f0)}`];
      const mean = D && D.C.pulse[`${SPECIES}_${st.energy}`], th = D && parseFloat(D.S.th_peak[st.energy]), tx = mean ? [mean.t[0], mean.t[mean.t.length - 1]] : [-ts, ts];
      ch = { title: '−eBy at the centre (mπ²), minimum bias', legend: [['model mean, spectators', C.field], ['peak read from the thesis', C.efield], ['this event', C.soft]], x: [Math.max(tx[0], -ts * 1.25), Math.min(tx[1], ts * 1.25)], y: [0, Math.max(.06, (th || 0) * 1.35)], xl: 't (fm), 0 = full overlap', cursor: tNow,
        hline: th ? [{ y: th, color: C.efield }] : [], series: [{ ...cur.origin, color: '#a9a49b', w: 1.2, until: tNow }, mean && { x: mean.t, y: mean.spectators.minbias.mBy, color: C.field, w: 2 }].filter(Boolean) };
    }
    labels(world > .05 && world < .95 ? [] : L);
    const html = Rd.map(x => `<div>${x}</div>`).join(''); if (html !== tick.rd) { $('#read').innerHTML = html; tick.rd = html; }
    if (ch) drawChart(ch);
  }
  requestAnimationFrame(tick);
}
