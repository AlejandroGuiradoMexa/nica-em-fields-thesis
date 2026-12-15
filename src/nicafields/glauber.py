"""Monte Carlo sampling of nucleon positions and tagging of participants (Glauber picture)."""
import numpy as np

from .constants import NUCLEI, SIGMA_NN


def woods_saxon(r, R, a):
    """Woods-Saxon profile, normalised to 1 at r = 0 for R >> a."""
    return 1.0 / (1.0 + np.exp((r - R) / a))


def sample_nucleus(rng, species, n_events):
    """Positions (n_events, A, 3) in the rest frame, centred on the centre of mass of each nucleus."""
    p = NUCLEI[species]
    r = np.linspace(0.0, p["R"] + 12 * p["a"], 4001)
    cdf = np.cumsum(r ** 2 * woods_saxon(r, p["R"], p["a"]))
    cdf /= cdf[-1]
    rad = np.interp(rng.random((n_events, p["A"])), cdf, r)
    cos_t = 2 * rng.random((n_events, p["A"])) - 1
    phi = 2 * np.pi * rng.random((n_events, p["A"]))
    sin_t = np.sqrt(1 - cos_t ** 2)
    pos = np.stack([rad * sin_t * np.cos(phi), rad * sin_t * np.sin(phi), rad * cos_t], axis=-1)
    return pos - pos.mean(axis=1, keepdims=True)


def collide(rng, species, b):
    """Two nuclei displaced by +-b/2 along x. b: array (n_events,).

    Returns positions pa, pb (n, A, 3) and boolean participant masks (n, A). The first Z nucleons of each
    nucleus are its protons (the positions are independent draws, so any fixed subset is a random one).
    """
    b = np.asarray(b, float)
    n = len(b)
    pa, pb = sample_nucleus(rng, species, n), sample_nucleus(rng, species, n)
    pa[:, :, 0] += b[:, None] / 2
    pb[:, :, 0] -= b[:, None] / 2
    d2max = SIGMA_NN / np.pi
    part_a = np.zeros(pa.shape[:2], bool)
    part_b = np.zeros(pb.shape[:2], bool)
    for i in range(0, n, 256):
        d2 = ((pa[i:i + 256, :, None, :2] - pb[i:i + 256, None, :, :2]) ** 2).sum(-1)
        hit = d2 <= d2max
        part_a[i:i + 256] = hit.any(2)
        part_b[i:i + 256] = hit.any(1)
    return pa, pb, part_a, part_b


def min_bias_b(rng, n, b_max):
    """Impact parameters with dN/db proportional to b on [0, b_max]."""
    return b_max * np.sqrt(rng.random(n))
