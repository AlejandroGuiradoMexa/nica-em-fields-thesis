// The simple model of src/nicafields, in JavaScript: nucleon sampling, Glauber participants and the
// Liénard–Wiechert fields of charges in uniform motion. Lengths in fm, fields in units of m_pi^2 (e B / m_pi^2).
// tests/collision_port.mjs compares this file with the Python package on the same event.
export const HBARC = 0.1973269804, M_PI0 = 0.1349768, M_P = 0.938, ALPHA = 1 / 137.035999;
export const UNIT = ALPHA * (HBARC / M_PI0) ** 2;
export const NUCLEI = { Au: { A: 197, Z: 79, R: 6.38, a: 0.535 }, Bi: { A: 209, Z: 83, R: 6.75, a: 0.468 } };
export const SIGMA_NN = 3.0, R_CUT = 0.3;

/** Velocity and Lorentz factor of each nucleon at collider energy sqrt(s_NN) in GeV (thesis Eq. 1.1). */
export function beam(sqrtS) { const gamma = sqrtS / (2 * M_P); return { v: Math.sqrt(1 - 1 / gamma ** 2), gamma }; }

/** Seeded generator (mulberry32), so an event can be repeated. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const CDF = {};
function radialCdf(species) {
  if (CDF[species]) return CDF[species];
  const p = NUCLEI[species], n = 4001, rmax = p.R + 12 * p.a, r = new Float64Array(n), c = new Float64Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) { r[i] = rmax * i / (n - 1); s += r[i] * r[i] / (1 + Math.exp((r[i] - p.R) / p.a)); c[i] = s; }
  for (let i = 0; i < n; i++) c[i] /= s;
  return (CDF[species] = { r, c });
}

/** Rest-frame positions of one nucleus, Float64Array(3A), centred on its centre of mass. */
export function sampleNucleus(rand, species) {
  const { A } = NUCLEI[species], { r, c } = radialCdf(species), pos = new Float64Array(3 * A), m = [0, 0, 0];
  for (let i = 0; i < A; i++) {
    const u = rand(); let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c[mid] < u) lo = mid; else hi = mid; }
    const rad = r[lo] + (r[hi] - r[lo]) * (u - c[lo]) / Math.max(c[hi] - c[lo], 1e-300);
    const ct = 2 * rand() - 1, phi = 2 * Math.PI * rand(), st = Math.sqrt(1 - ct * ct);
    pos[3 * i] = rad * st * Math.cos(phi); pos[3 * i + 1] = rad * st * Math.sin(phi); pos[3 * i + 2] = rad * ct;
    for (let k = 0; k < 3; k++) m[k] += pos[3 * i + k] / A;
  }
  for (let i = 0; i < A; i++) for (let k = 0; k < 3; k++) pos[3 * i + k] -= m[k];
  return pos;
}

/** Tag the nucleons that pass a nucleon of the other nucleus within sqrt(sigma/pi) in the transverse plane. */
export function tagParticipants(ev) {
  const { A } = ev, d2max = SIGMA_NN / Math.PI;
  ev.partA = new Uint8Array(A); ev.partB = new Uint8Array(A);
  for (let i = 0; i < A; i++) for (let j = 0; j < A; j++) {
    const dx = ev.pa[3 * i] - ev.pb[3 * j], dy = ev.pa[3 * i + 1] - ev.pb[3 * j + 1];
    if (dx * dx + dy * dy <= d2max) { ev.partA[i] = 1; ev.partB[j] = 1; }
  }
  ev.nPart = 0; ev.specProtons = 0;
  for (let i = 0; i < A; i++) { ev.nPart += ev.partA[i] + ev.partB[i]; if (i < ev.Z) ev.specProtons += 2 - ev.partA[i] - ev.partB[i]; }
  return ev;
}

/** One collision: nucleus a (moving along +z) displaced by +b/2 along x, nucleus b by -b/2. The first Z nucleons are the protons. */
export function collide(rand, species, b) {
  const { A, Z } = NUCLEI[species], ev = { species, A, Z, b, pa: sampleNucleus(rand, species), pb: sampleNucleus(rand, species) };
  for (let i = 0; i < A; i++) { ev.pa[3 * i] += b / 2; ev.pb[3 * i] -= b / 2; }
  return tagParticipants(ev);
}

/** The same two nuclei at another impact parameter. */
export function setB(ev, b) {
  const d = (b - ev.b) / 2;
  for (let i = 0; i < ev.A; i++) { ev.pa[3 * i] += d; ev.pb[3 * i] -= d; }
  ev.b = b; return tagParticipants(ev);
}

/** Impact parameter with dN/db proportional to b on [0, bMax]. */
export const minBiasB = (rand, bMax) => bMax * Math.sqrt(rand());

/**
 * e E and e B at the point obs and time t (t = 0: full overlap) from the protons of both nuclei.
 * spectatorsOnly leaves out the participants, as the thesis does. out = [Ex, Ey, Ez, Bx, By, Bz].
 */
export function collisionFields(ev, v, gamma, t, obs = [0, 0, 0], spectatorsOnly = false, out = new Float64Array(6)) {
  let ex = 0, ey = 0, ez = 0, bx = 0, by = 0;
  for (let s = 0; s < 2; s++) {
    const pos = s ? ev.pb : ev.pa, part = s ? ev.partB : ev.partA, sign = s ? -1 : 1;
    for (let i = 0; i < ev.Z; i++) {
      if (spectatorsOnly && part[i]) continue;
      const rx = obs[0] - pos[3 * i], ry = obs[1] - pos[3 * i + 1], rz = obs[2] - (pos[3 * i + 2] / gamma + sign * v * t);
      const rest2 = rx * rx + ry * ry + (gamma * rz) ** 2;          // squared distance in the rest frame of the charge
      if (rest2 < R_CUT * R_CUT) continue;
      const w = gamma / Math.max(rest2, 1e-12) ** 1.5;
      ex += w * rx; ey += w * ry; ez += w * rz;
      bx -= sign * v * w * ry; by += sign * v * w * rx;             // v x E with v along z
    }
  }
  out[0] = UNIT * ex; out[1] = UNIT * ey; out[2] = UNIT * ez; out[3] = UNIT * bx; out[4] = UNIT * by; out[5] = 0;
  return out;
}

/** -e B_y / m_pi^2 at the origin for one charge zc at transverse distance d (x = +d), moving along +z. */
export const pointChargeBy = (zc, d, v, gamma, t) => UNIT * zc * v * gamma * d / (d * d + (gamma * v * t) ** 2) ** 1.5;
