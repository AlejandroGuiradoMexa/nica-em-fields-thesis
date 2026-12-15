import numpy as np

from nicafields import glauber, lw
from nicafields.constants import ALPHA, HBARC, M_PI0, MPI2_TESLA, NUCLEI, UNIT, beam


def test_beam_kinematics():
    v, g = beam(9.0)
    assert abs(g - 9.0 / (2 * 0.938)) < 1e-12
    assert abs(v - np.sqrt(1 - (2 * 0.938 / 9.0) ** 2)) < 1e-12      # thesis Eq. (1.1)


def test_units():
    assert abs(UNIT - ALPHA * (HBARC / M_PI0) ** 2) < 1e-15
    assert 3.0e14 < MPI2_TESLA < 3.2e14                              # m_pi^2/e is about 3.1e14 T


def test_single_charge_matches_closed_form():
    v, g = beam(9.0)
    pos = np.array([[[2.0, 0.0, 0.0]]])
    for t in (0.0, 0.3, 1.0):
        e, b = lw.fields(pos, +1, v, g, t)
        assert np.allclose(-b[0, 1], lw.point_charge_by(1, 2.0, v, g, t), rtol=1e-12)
        assert abs(b[0, 0]) < 1e-15 and b[0, 2] == 0
        assert np.allclose(b[0], np.cross([0, 0, v], e[0]), atol=1e-15)   # B = v x E


def test_time_integral_of_a_point_charge():
    # integral of B_y dt for uniform motion: 2 alpha Z / d (in 1/fm) times (hbar c/m_pi)^2, independent of the energy
    for s in (4.0, 11.0, 200.0):
        v, g = beam(s)
        t = np.linspace(-400, 400, 800001) / g
        f = lw.point_charge_by(79, 5.0, v, g, t)
        assert abs(np.sum(f) * (t[1] - t[0]) - 2 * UNIT * 79 / 5.0) < 1e-4


def test_static_limit_is_coulomb():
    e, b = lw.fields(np.array([[[0.0, 3.0, 4.0]]]), +1, 0.0, 1.0, 0.0)
    assert np.allclose(e[0], UNIT * np.array([0, -3.0, -4.0]) / 125.0)
    assert np.allclose(b, 0)


def test_woods_saxon_sampling():
    rng = np.random.default_rng(1)
    pos = glauber.sample_nucleus(rng, "Au", 400)
    assert pos.shape == (400, 197, 3)
    assert np.abs(pos.mean(1)).max() < 1e-12
    r = np.linspace(0, 6.38 + 12 * 0.535, 20001)
    w = r ** 2 * glauber.woods_saxon(r, 6.38, 0.535)
    rms_exact = np.sqrt((w * r ** 2).sum() / w.sum())
    rms = np.sqrt((pos ** 2).sum(-1).mean())
    assert abs(rms - rms_exact) / rms_exact < 0.01


def test_participants():
    rng = np.random.default_rng(2)
    _, _, a0, b0 = glauber.collide(rng, "Au", np.zeros(40))
    _, _, a1, b1 = glauber.collide(rng, "Au", np.full(40, 30.0))
    assert a0.mean() > 0.9 and b0.mean() > 0.9        # central: almost every nucleon takes part
    assert not a1.any() and not b1.any()              # far apart: none


def test_symmetry_of_the_mean_field():
    rng = np.random.default_rng(3)
    v, g = beam(9.0)
    z = NUCLEI["Au"]["Z"]
    pa, pb, _, _ = glauber.collide(rng, "Au", np.full(3000, 8.0))
    e, b = lw.collision_fields(pa, pb, z, v, g, 0.0)
    assert b[:, 1].mean() < -0.05                     # B_y points along -y for nucleus a at x > 0 moving along +z
    assert abs(b[:, 0].mean()) < 0.1 * abs(b[:, 1].mean())
    assert abs(e[:, 0].mean()) < 0.1 * abs(b[:, 1].mean())


def test_min_bias_distribution():
    b = glauber.min_bias_b(np.random.default_rng(4), 200000, 16.0)
    assert abs(np.mean(b) - 2 * 16.0 / 3) < 0.05
