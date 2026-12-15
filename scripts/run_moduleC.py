"""Module C: time evolution of the field at the origin and off-centre (thesis sections 5.1.2 to 5.1.4).

Frozen nucleons on straight lines: every proton keeps its beam velocity ("all"), or only the protons that the
Glauber criterion tags as spectators contribute ("spectators"). The real answer of a transport model lies
between the two at late times, because participants are slowed down but not removed.
"""
import numpy as np

from common import ENERGIES, r, save
from nicafields import glauber, lw
from nicafields.constants import NUCLEI, beam

N_MB, N_OBS, B_MAX = 12000, 4000, 16.0
BINS = {"minbias": (0, 16), "0-5": (0, 5), "7-10": (7, 10), "12-16": (12, 16)}


def run(rng, species, en, n, obs_list=((0.0, 0.0, 0.0),), times=None):
    v, g = beam(en)
    z = NUCLEI[species]["Z"]
    b = glauber.min_bias_b(rng, n, B_MAX)
    pa, pb, ma, mb = glauber.collide(rng, species, b)
    out = {"all": np.zeros((len(obs_list), len(times), n, 3)), "spectators": np.zeros((len(obs_list), len(times), n, 3))}
    for j, obs in enumerate(obs_list):
        for i, t in enumerate(times):
            out["all"][j, i] = lw.collision_fields(pa, pb, z, v, g, t, obs)[1]
            out["spectators"][j, i] = lw.collision_fields(pa, pb, z, v, g, t, obs, ~ma, ~mb)[1]
    return b, out


def main():
    rng = np.random.default_rng(2)
    res = {"events": N_MB, "b_max": B_MAX, "bins": {k: list(v) for k, v in BINS.items()}, "pulse": {}, "integral": {}, "offcentre": {}}
    for species in ("Au", "Bi"):
        for en in ENERGIES + [100.0, 200.0]:
            v, g = beam(en)
            scale = beam(9.0)[1] / g if en > 20 else 1.0          # finer time grid for the short pulses at high energy
            times = np.arange(-10.0, 14.001, 0.1) * scale
            if en == 4.0:
                times = np.arange(-14.0, 18.001, 0.1)
            n = N_MB if en < 20 else N_MB // 3
            b, f = run(rng, species, en, n, times=times)
            key = f"{species}_{en:g}"
            entry = {"t": r(times, 4)}
            for var in ("all", "spectators"):
                fb = f[var][0]                                    # (times, events, 3)
                entry[var] = {}
                for name, (lo, hi) in BINS.items():
                    sel = (b >= lo) & (b < hi)
                    my = -fb[:, sel, 1].mean(1)
                    entry[var][name] = {"mBy": r(my), "peak": float(my.max()), "t_peak": float(times[my.argmax()]),
                                        "fwhm": float(np.ptp(times[my >= my.max() / 2])), "events": int(sel.sum())}
                mb_ = entry[var]["minbias"]
                mb_["Bx"] = r(fb[:, :, 0].mean(1)); mb_["Bz"] = r(fb[:, :, 2].mean(1))
                mb_["absB"] = r(np.sqrt((fb ** 2).sum(-1)).mean(1))
                my = np.asarray(mb_["mBy"])
                dt = times[1] - times[0]
                res["integral"].setdefault(var, {})[key] = float(my.sum() * dt)
                res["integral"].setdefault(var + "_after_overlap", {})[key] = float(my[times >= -1e-9].sum() * dt)
            if en < 20:
                res["pulse"][key] = entry
            print(key, "peak all/spec:", round(entry["all"]["minbias"]["peak"], 4), round(entry["spectators"]["minbias"]["peak"], 4),
                  "integral all/spec:", round(res["integral"]["all"][key], 3), round(res["integral"]["spectators"][key], 3))
    # off-centre observation points, Au+Au (thesis Figs. 5.12 to 5.14)
    pts = [(float(x), 0.0, 0.0) for x in range(6)] + [(0.0, float(y), 0.0) for y in range(1, 6)]
    for en in ENERGIES:
        times = np.arange(-6.0, 8.001, 0.2) if en > 4 else np.arange(-10.0, 12.001, 0.25)
        b, f = run(rng, "Au", en, N_OBS, pts, times)
        res["offcentre"][f"{en:g}"] = {"t": r(times, 3), "events": N_OBS, "points": pts,
                                       "all": r(-f["all"][:, :, :, 1].mean(2)), "spectators": r(-f["spectators"][:, :, :, 1].mean(2))}
        print("off-centre", en, "peaks:", np.round((-f["all"][:, :, :, 1].mean(2)).max(1), 3))
    save("moduleC", res)


if __name__ == "__main__":
    main()
