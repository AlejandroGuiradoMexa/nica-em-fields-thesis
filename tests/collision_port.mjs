// Compares site/collision.physics.js with the Python package on the event stored in site/data.json.
// Run: node tests/collision_port.mjs   (needs .venv with nicafields installed)
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as P from "../site/collision.physics.js";
const root = fileURLToPath(new URL("..", import.meta.url));
const D = JSON.parse(readFileSync(root + "site/data.json")), e = D.A.event, A = 197, Z = 79;
const ev = { species: "Au", A, Z, b: e.b, pa: new Float64Array(3 * A), pb: new Float64Array(3 * A) };
for (let i = 0; i < 2 * A; i++) { const p = e.nucleus[i] ? ev.pb : ev.pa, j = i % A; p[3 * j] = e.x[i]; p[3 * j + 1] = e.y[i]; p[3 * j + 2] = e.z_rest[i]; }
P.tagParticipants(ev);
let fail = 0; const ok = (name, c, info = "") => { console.log((c ? "ok   " : "FAIL ") + name + " " + info); if (!c) fail++; };
const partJs = [...ev.partA, ...ev.partB].join(""), partPy = e.participant.join("");
ok("participants as in data.json", partJs === partPy, `(${ev.nPart})`);
const py = String.raw`
import json, sys, numpy as np
from nicafields import lw
from nicafields.constants import beam
e = json.load(open(sys.argv[1]))["A"]["event"]; A = 197
pos = np.stack([e["x"], e["y"], e["z_rest"]], -1); pa, pb = pos[:A], pos[A:]
part = np.array(e["participant"], bool); out = []
for s in (4.0, 9.0, 11.0):
    v, g = beam(s)
    for t in (-3.0, -0.4, 0.0, 1.7):
        for obs in ((0, 0, 0), (2.5, -1.0, 0.3)):
            for spec in (False, True):
                E, B = lw.collision_fields(pa, pb, 79, v, g, t, obs, ~part[:A] if spec else None, ~part[A:] if spec else None)
                out.append([*E, *B])
print(json.dumps(out))`;
const ref = JSON.parse(execFileSync(root + ".venv/bin/python", ["-c", py, root + "site/data.json"]).toString());
let k = 0, worst = 0;
for (const s of [4, 9, 11]) { const { v, gamma } = P.beam(s);
  for (const t of [-3, -0.4, 0, 1.7]) for (const obs of [[0, 0, 0], [2.5, -1, 0.3]]) for (const spec of [false, true]) {
    const f = P.collisionFields(ev, v, gamma, t, obs, spec), r = ref[k++];
    for (let i = 0; i < 6; i++) worst = Math.max(worst, Math.abs(f[i] - r[i]) / Math.max(1e-6, Math.abs(r[i])));
  } }
ok("fields equal to the Python package", worst < 1e-9, `(${k} cases, largest relative difference ${worst.toExponential(1)})`);
// one charge against the closed form
{ const { v, gamma } = P.beam(9), one = { A: 1, Z: 1, pa: new Float64Array([3, 0, 0]), pb: new Float64Array([1e9, 0, 0]), partA: [0], partB: [0] };
  const f = P.collisionFields(one, v, gamma, 0.7), c = P.pointChargeBy(1, 3, v, gamma, 0.7);
  ok("one charge against the closed form", Math.abs(-f[4] - c) < 1e-12 * c); }
// sampling: mean field against the Python scan (statistical)
{ const rand = P.rng(11), { v, gamma } = P.beam(9), n = 4000; let s = 0, s2 = 0, np = 0;
  for (let i = 0; i < n; i++) { const c = P.collide(rand, "Au", 10), f = P.collisionFields(c, v, gamma, 0); s -= f[4]; s2 += f[4] * f[4]; np += c.nPart; }
  const m = s / n, err = Math.sqrt((s2 / n - m * m) / n), refm = D.B.scan["9"].overlap.mBy[10], referr = D.B.scan["9"].overlap.mBy_err[10];
  ok("mean -eBy at b = 10 fm, 9 GeV, overlap", Math.abs(m - refm) < 4 * Math.hypot(err, referr), `(js ${m.toFixed(4)} ± ${err.toFixed(4)}, python ${refm} ± ${referr})`);
  const refn = D.A.npart.npart[10]; ok("mean participants at b = 10 fm", Math.abs(np / n - refn) < 2.5, `(js ${(np / n).toFixed(1)}, python ${refn})`); }
process.exit(fail ? 1 : 0);
