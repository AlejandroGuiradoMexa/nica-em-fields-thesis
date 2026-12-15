"""Module A: beam kinematics and nuclear geometry (thesis chapters 1 and 2)."""
import numpy as np

from common import ENERGIES, r, save
from nicafields import glauber
from nicafields.constants import M_P, MPI2_TESLA, NUCLEI, SIGMA_NN, beam


def main():
    rng = np.random.default_rng(20210620)
    s = np.concatenate([np.linspace(2 * M_P, 3, 60), np.linspace(3, 30, 136)[1:]])
    out = {"curve": {"sqrt_s": r(s, 4), "v": r([beam(x)[0] for x in s], 5)}, "energies": [], "nuclei": NUCLEI,
           "sigma_nn_fm2": SIGMA_NN, "mpi2_tesla": MPI2_TESLA}
    for e in ENERGIES + [200.0]:
        v, g = beam(e)
        out["energies"].append({"sqrt_s": e, "v": v, "gamma": g, "one_minus_v": 1 - v,
                                "au_thickness_fm": 2 * NUCLEI["Au"]["R"] / g, "crossing_time_fm": NUCLEI["Au"]["R"] / (g * v)})
    rr = np.linspace(0, 10, 201)
    out["woods_saxon"] = {"r": r(rr, 3), **{k: r(glauber.woods_saxon(rr, p["R"], p["a"]), 5) for k, p in NUCLEI.items()}}
    # radial distribution of sampled nucleons against r^2 rho(r)
    pos = glauber.sample_nucleus(rng, "Au", 2000)
    h, edges = np.histogram(np.sqrt((pos ** 2).sum(-1)).ravel(), bins=50, range=(0, 10), density=True)
    w = rr ** 2 * glauber.woods_saxon(rr, NUCLEI["Au"]["R"], NUCLEI["Au"]["a"])
    out["radial"] = {"r": r((edges[1:] + edges[:-1]) / 2, 3), "sampled": r(h, 5), "r_fine": r(rr, 3), "exact": r(w / (w.sum() * (rr[1] - rr[0])), 5)}
    # one event for the display, and participant counts against b
    b_ev, e_ev = 8.0, 9.0
    v, g = beam(e_ev)
    pa, pb, ma, mb = glauber.collide(rng, "Au", np.array([b_ev]))
    z = NUCLEI["Au"]["Z"]
    out["event"] = {"b": b_ev, "sqrt_s": e_ev, "gamma": g,
                    "x": r(np.concatenate([pa[0, :, 0], pb[0, :, 0]]), 3), "y": r(np.concatenate([pa[0, :, 1], pb[0, :, 1]]), 3),
                    "z_rest": r(np.concatenate([pa[0, :, 2], pb[0, :, 2]]), 3),
                    "nucleus": [0] * 197 + [1] * 197, "participant": np.concatenate([ma[0], mb[0]]).astype(int).tolist(),
                    "proton": ([1] * z + [0] * (197 - z)) * 2}
    bs = np.arange(0, 17, 1.0)
    npart, nspec_p = [], []
    for b in bs:
        _, _, ma, mb = glauber.collide(rng, "Au", np.full(500, b))
        npart.append((ma.sum(1) + mb.sum(1)).mean())
        nspec_p.append(((~ma[:, :z]).sum(1) + (~mb[:, :z]).sum(1)).mean())
    out["npart"] = {"b": r(bs, 1), "npart": r(npart, 2), "spectator_protons": r(nspec_p, 2), "events_per_b": 500}
    save("moduleA", out)


if __name__ == "__main__":
    main()
