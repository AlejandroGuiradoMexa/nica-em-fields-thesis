"""Lienard-Wiechert fields of point charges in uniform motion along the beam axis.

For a charge with velocity v = s v z (s = +-1) the fields at separation R = r_obs - r_charge(t) are
    e E = alpha R (1 - v^2) / (R^2 - |R x v|^2)^(3/2),   e B = v x E
(thesis Eq. 3.4; the present time, not the retarded time, enters for uniform motion). Lengths in fm; the
result is multiplied by (hbar c / m_pi)^2 so the fields come out in units of m_pi^2.
"""
import numpy as np

from .constants import R_CUT, UNIT


def fields(pos, sign, v, gamma, t, obs=(0.0, 0.0, 0.0), mask=None, r_cut=R_CUT):
    """Sum of the fields of charges at rest-frame positions pos (..., N, 3), moving with velocity sign*v along z.

    At time t the charges sit at z = z_rest / gamma + sign v t (t = 0: the two nuclei overlap completely).
    mask (..., N) selects the charges that contribute. Returns (eE, eB), arrays (..., 3) in units of m_pi^2.
    """
    rx = obs[0] - pos[..., 0]
    ry = obs[1] - pos[..., 1]
    rz = obs[2] - (pos[..., 2] / gamma + sign * v * t)
    # (R^2 - |R x v|^2) = (1 - v^2)(Rx^2 + Ry^2) + Rz^2 = [Rx^2 + Ry^2 + gamma^2 Rz^2] / gamma^2
    rest2 = rx ** 2 + ry ** 2 + (gamma * rz) ** 2          # squared distance in the rest frame of the charge
    w = gamma / np.maximum(rest2, 1e-12) ** 1.5            # (1 - v^2) / (R^2 - |R x v|^2)^(3/2)
    w = np.where(rest2 < r_cut ** 2, 0.0, w)
    if mask is not None:
        w = w * mask
    ex, ey, ez = (w * rx).sum(-1), (w * ry).sum(-1), (w * rz).sum(-1)
    e = UNIT * np.stack([ex, ey, ez], -1)
    b = UNIT * sign * v * np.stack([-ey, ex, np.zeros_like(ex)], -1)   # v x E with v along z
    return e, b


def collision_fields(pa, pb, z, v, gamma, t, obs=(0.0, 0.0, 0.0), mask_a=None, mask_b=None):
    """Fields of the protons (first z nucleons) of nucleus a (moving along +z) and b (along -z)."""
    ma = None if mask_a is None else mask_a[..., :z]
    mb = None if mask_b is None else mask_b[..., :z]
    ea, ba = fields(pa[..., :z, :], +1, v, gamma, t, obs, ma)
    eb, bb = fields(pb[..., :z, :], -1, v, gamma, t, obs, mb)
    return ea + eb, ba + bb


def point_charge_by(zc, d, v, gamma, t):
    """-e B_y / m_pi^2 at the origin for one charge zc at transverse distance d (x = +d), moving along +z."""
    return UNIT * zc * v * gamma * d / (d ** 2 + (gamma * v * t) ** 2) ** 1.5
