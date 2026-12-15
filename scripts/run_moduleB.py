"""Module B: event-by-event fields at one instant against the impact parameter (thesis section 5.1.1).

Two instants are computed: full overlap of the two nuclei (t = 0 here), and the earlier instant at which the
thesis curves start (t = -t_start, with t_start the time of the maximum read from the thesis figures).
"""
import json

import numpy as np

from common import ENERGIES, ROOT, r, save
from nicafields import glauber, lw
from nicafields.constants import NUCLEI, R_CUT, beam

N_B, N_DIST, N_REF = 4000, 20000, 20000


def moments(e, b):
    sem = lambda x: float(x.std(ddof=1) / np.sqrt(len(x)))
    return {"mBy": float(-b[:, 1].mean()), "mBy_err": sem(b[:, 1]), "aBx": float(np.abs(b[:, 0]).mean()), "aBy": float(np.abs(b[:, 1]).mean()),
            "aEx": float(np.abs(e[:, 0]).mean()), "aEy": float(np.abs(e[:, 1]).mean())}


def main():
    rng = np.random.default_rng(1)
    read = json.loads((ROOT / "data" / "thesis_readoff.json").read_text())
    z = NUCLEI["Au"]["Z"]
    bs = np.arange(0, 15, 1.0)
    out = {"b": bs.tolist(), "events_per_b": N_B, "r_cut_fm": R_CUT, "scan": {}}
    for en in ENERGIES:
        v, g = beam(en)
        t_start = read["pulse"][f"{en:g}"]["t_peak"]
        rows = {"overlap": [], "start": []}
        for b in bs:
            pa, pb, _, _ = glauber.collide(rng, "Au", np.full(N_B, b))
            rows["overlap"].append(moments(*lw.collision_fields(pa, pb, z, v, g, 0.0)))
            rows["start"].append(moments(*lw.collision_fields(pa, pb, z, v, g, -t_start)))
        out["scan"][f"{en:g}"] = {"t_start": t_start, **{k: {q: r([x[q] for x in rows[k]]) for q in rows[k][0]} for k in rows}}
        print(en, "max <-eBy> at overlap:", max(out["scan"][f"{en:g}"]["overlap"]["mBy"]))
    # distributions at 9 GeV, b = 0 and 10 fm (thesis Figs. 5.4 and 5.5)
    v, g = beam(9.0)
    edges = np.linspace(-0.5, 0.5, 101)
    out["dist"] = {"sqrt_s": 9.0, "events": N_DIST, "centres": r((edges[1:] + edges[:-1]) / 2, 4)}
    for b in (0.0, 10.0):
        pa, pb, _, _ = glauber.collide(rng, "Au", np.full(N_DIST, b))
        _, bf = lw.collision_fields(pa, pb, z, v, g, 0.0)
        hx, _ = np.histogram(bf[:, 0], edges, density=True)
        hy, _ = np.histogram(bf[:, 1], edges, density=True)
        out["dist"][f"{b:g}"] = {"Bx": r(hx, 4), "By": r(hy, 4), "mean_By": float(bf[:, 1].mean()), "median_By": float(np.median(bf[:, 1])),
                                 "mean_Bx": float(bf[:, 0].mean()), "rms_Bx": float(np.sqrt(np.mean(np.clip(bf[:, 0], -2, 2) ** 2))),
                                 "mode_By": float(((edges[1:] + edges[:-1]) / 2)[np.argmax(hy)])}
    # reference point: Au+Au at 200 GeV, b = 10 fm (Voronyuk et al. quote e B_y ~ 5 m_pi^2)
    v, g = beam(200.0)
    pa, pb, ma, mb = glauber.collide(rng, "Au", np.full(N_REF, 10.0))
    _, bf = lw.collision_fields(pa, pb, z, v, g, 0.0)
    _, bs_ = lw.collision_fields(pa, pb, z, v, g, 0.0, mask_a=~ma, mask_b=~mb)
    out["ref200"] = {"b": 10.0, "events": N_REF, "mBy": float(-bf[:, 1].mean()), "mBy_err": float(bf[:, 1].std(ddof=1) / np.sqrt(N_REF)),
                     "mBy_spectators": float(-bs_[:, 1].mean())}
    print("200 GeV, b = 10:", out["ref200"])
    save("moduleB", out)


if __name__ == "__main__":
    main()
