"""Constants and nuclear parameters. Natural units (hbar = c = 1); lengths in fm, energies in GeV."""
HBARC = 0.1973269804      # GeV fm
M_PI0 = 0.1349768         # GeV, neutral pion (the thesis scales the fields with m_pi^2, with 197 MeV fm and 135 MeV)
M_P = 0.938               # GeV, proton mass as used in the thesis
ALPHA = 1 / 137.035999
#: e B / m_pi^2 for (alpha * [1/fm^2]):  alpha (hbar c / m_pi)^2
UNIT = ALPHA * (HBARC / M_PI0) ** 2
#: 1 m_pi^2 / e in tesla:  m_pi^2 / (e hbar c^2)
MPI2_TESLA = (M_PI0 * 1e9) ** 2 / (HBARC * 1e9 * 1e-15 * 299792458.0)

# Two-parameter Woods-Saxon charge densities: A, Z, radius R (fm), diffuseness a (fm).
# Au: Table I of Loizides, Nagle, Steinberg, SoftwareX 1-2, 13 (2015). Bi: De Vries et al., ADNDT 36, 495 (1987).
NUCLEI = {
    "Au": {"A": 197, "Z": 79, "R": 6.38, "a": 0.535, "name": "Au+Au"},
    "Bi": {"A": 209, "Z": 83, "R": 6.75, "a": 0.468, "name": "Bi+Bi"},
}
SIGMA_NN = 3.0            # fm^2 (30 mb): inelastic nucleon-nucleon cross section used to tag participants
R_CUT = 0.3               # fm: charges closer than this to the observation point (in their rest frame) are skipped


def beam(sqrt_s):
    """Velocity and Lorentz factor of each nucleon for a collider energy sqrt(s_NN) in GeV (thesis Eq. 1.1)."""
    gamma = sqrt_s / (2 * M_P)
    return (1 - 1 / gamma ** 2) ** 0.5, gamma
