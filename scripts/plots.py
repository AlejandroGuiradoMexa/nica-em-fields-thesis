"""Static figures of the check (matplotlib, Latin Modern fonts): PDF with embedded fonts and SVG, in results/figures/.

The figures named T_* are the original figures of the thesis (scripts/thesis_figures.py); the ones made here are X_*.
"""
import logging

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib import font_manager

from common import ENERGIES, RES, ROOT, load

logging.getLogger("fontTools").setLevel(logging.ERROR)
FIG = RES / "figures"
for f in (ROOT / "site" / "fonts").glob("lmroman10-*.otf"):
    font_manager.fontManager.addfont(str(f))
plt.rcParams.update({
    "font.family": "Latin Modern Roman", "mathtext.fontset": "cm", "font.size": 9, "axes.labelsize": 9,
    "legend.fontsize": 7, "xtick.labelsize": 8, "ytick.labelsize": 8, "xtick.direction": "in", "ytick.direction": "in",
    "xtick.top": True, "ytick.right": True, "axes.linewidth": 0.7, "lines.linewidth": 1.2, "legend.frameon": False,
    "pdf.fonttype": 42, "svg.fonttype": "path", "savefig.bbox": "tight", "savefig.pad_inches": 0.03,
})
C = {"k": "#111111", "b": "#1f5fa8", "r": "#c0392b", "g": "#2e8b57", "o": "#d4820a", "m": "#777777"}
FIELD = r"field (units of $m_\pi^2$)"
BY = r"$\langle -eB_y\rangle / m_\pi^2$"


def save(fig, name):
    FIG.mkdir(parents=True, exist_ok=True)
    fig.savefig(FIG / f"{name}.pdf")
    fig.savefig(FIG / f"{name}.svg")
    plt.close(fig)
    print("figure", name)


def fig_velocity(a):
    fig, ax = plt.subplots(figsize=(3.4, 2.6))
    ax.plot(a["curve"]["sqrt_s"], a["curve"]["v"], color=C["b"])
    for e in a["energies"][:3]:
        ax.plot(e["sqrt_s"], e["v"], "o", ms=4, color=C["r"])
        ax.annotate(rf"$\gamma={e['gamma']:.2f}$", (e["sqrt_s"], e["v"]), textcoords="offset points", xytext=(5, -10), fontsize=7)
    ax.set_xlabel(r"$\sqrt{s_{NN}}$ (GeV)"); ax.set_ylabel(r"nucleon velocity $v/c$"); ax.set_xlim(0, 30); ax.set_ylim(0, 1.05)
    save(fig, "X_velocity")


def fig_nucleus(a):
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.6))
    w, n = a["woods_saxon"], a["nuclei"]
    for k, c in (("Au", C["b"]), ("Bi", C["r"])):
        axes[0].plot(w["r"], w[k], color=c, label=rf"{k}: $R={n[k]['R']}$ fm, $a={n[k]['a']}$ fm")
    axes[0].set_xlabel(r"$r$ (fm)"); axes[0].set_ylabel(r"$\rho(r)/\rho_0$"); axes[0].legend(); axes[0].set_xlim(0, 10)
    r = a["radial"]
    axes[1].bar(r["r"], r["sampled"], width=r["r"][1] - r["r"][0], color=C["b"], alpha=0.45, label="sampled nucleons (Au)")
    axes[1].plot(r["r_fine"], r["exact"], color=C["r"], label=r"$r^2\rho(r)$, normalised")
    axes[1].set_xlabel(r"$r$ (fm)"); axes[1].set_ylabel(r"probability density of $r$ (1/fm)"); axes[1].legend(); axes[1].set_xlim(0, 10)
    fig.subplots_adjust(wspace=0.28)
    save(fig, "X_woods_saxon")


def fig_event(a):
    e = {k: np.asarray(v) if isinstance(v, list) else v for k, v in a["event"].items()}
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 3.0), gridspec_kw={"width_ratios": [1.45, 1]})
    for ax, (hx, hy) in zip(axes, ((e["x"], e["y"]), (e["z_rest"] / e["gamma"], e["x"]))):
        for name, sel, c in (("target, spectators", (e["nucleus"] == 1) & (e["participant"] == 0), C["b"]),
                             ("projectile, spectators", (e["nucleus"] == 0) & (e["participant"] == 0), C["r"]),
                             ("participants", e["participant"] == 1, C["m"])):
            p = e["proton"] == 1
            ax.scatter(hx[sel & p], hy[sel & p], s=9, color=c, label=name, lw=0)
            ax.scatter(hx[sel & ~p], hy[sel & ~p], s=9, facecolors="none", edgecolors=c, lw=0.6)
    axes[0].set_xlabel(r"$x$ (fm)"); axes[0].set_ylabel(r"$y$ (fm)"); axes[0].set_aspect("equal"); axes[0].set_xlim(-13, 13); axes[0].set_ylim(-9, 9)
    axes[0].legend(loc="upper center", ncol=3, bbox_to_anchor=(0.5, 1.13), columnspacing=1.0, handletextpad=0.2)
    axes[1].set_xlabel(r"$z$ (fm), contracted by $\gamma$"); axes[1].set_ylabel(r"$x$ (fm)"); axes[1].set_xlim(-6, 6); axes[1].set_ylim(-13, 13)
    fig.subplots_adjust(wspace=0.25)
    save(fig, "X_event")


def fig_scan(b, t, en):
    s = b["scan"][en]
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.7), sharey=True)
    for ax, when, title in zip(axes, ("overlap", "start"), ("full overlap", rf"$t=-{s['t_start']}$ fm, where the thesis curves start")):
        d = s[when]
        ax.plot(b["b"], d["mBy"], "o-", ms=3, color=C["k"], label=r"$\langle -eB_y\rangle$")
        ax.plot(b["b"], d["aBy"], "--", color=C["g"], label=r"$\langle |eB_y|\rangle$")
        ax.plot(b["b"], d["aBx"], color=C["r"], label=r"$\langle |eB_x|\rangle$")
        ax.plot(b["b"], d["aEx"], ":", color=C["b"], label=r"$\langle |eE_x|\rangle$")
        ax.plot(b["b"], d["aEy"], "-.", color=C["o"], label=r"$\langle |eE_y|\rangle$")
        if when == "start":
            ax.plot(t["readoff"]["t0_vs_b"]["b"], t["readoff"]["t0_vs_b"][en], "D", ms=5, mfc="none", color=C["r"], label=r"thesis $\langle -eB_y\rangle$ (read off)")
        ax.set_xlabel(r"impact parameter $b$ (fm)"); ax.set_title(title, fontsize=9); ax.set_xlim(-0.3, 14.3)
    axes[0].set_ylabel(FIELD); axes[0].set_ylim(bottom=0); axes[1].legend(ncol=2)
    axes[0].text(0.04, 0.92, rf"Au+Au, $\sqrt{{s_{{NN}}}}={en}$ GeV", transform=axes[0].transAxes, fontsize=8)
    fig.subplots_adjust(wspace=0.06)
    save(fig, f"X_fields_vs_b_{en}GeV")


def fig_dist(b):
    d = b["dist"]
    fig, ax = plt.subplots(figsize=(3.4, 2.6))
    for k, lbl, ls in (("0", "$b=0$", "-"), ("10", "$b=10$ fm", "--")):
        ax.plot(d["centres"], d[k]["Bx"], ls, color=C["b"], label=rf"$eB_x$, {lbl}")
        ax.plot(d["centres"], d[k]["By"], ls, color=C["r"], label=rf"$eB_y$, {lbl}")
    ax.set_xlabel(FIELD); ax.set_ylabel("probability density"); ax.set_xlim(-0.5, 0.5); ax.legend()
    save(fig, "X_distributions")


def fig_pulse(c, en):
    p = c["pulse"][f"Au_{en}"]
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.7), sharey=True)
    for var, ls in (("all", "-"), ("spectators", "--")):
        m = p[var]["minbias"]
        lab = (lambda s: s) if var == "all" else (lambda s: None)
        axes[0].plot(p["t"], m["absB"], ls, color=C["b"], label=lab(r"$\langle |eB|\rangle$"))
        axes[0].plot(p["t"], m["mBy"], ls, color=C["r"], label=lab(r"$\langle -eB_y\rangle$"))
        axes[0].plot(p["t"], m["Bx"], ls, color=C["k"], lw=0.8, label=lab(r"$\langle eB_x\rangle$"))
        axes[0].plot(p["t"], m["Bz"], ls, color=C["g"], lw=0.8, label=lab(r"$\langle eB_z\rangle$"))
        for k, col in (("0-5", C["k"]), ("7-10", C["r"]), ("12-16", C["g"])):
            axes[1].plot(p["t"], p[var][k]["mBy"], ls, color=col, label=lab(rf"$b={k.replace('-', '$–$')}$ fm"))
    for ax in axes:
        ax.set_xlabel(r"$t$ (fm), $t=0$ at full overlap"); ax.legend(); ax.set_xlim(p["t"][0], p["t"][-1])
    axes[0].set_ylabel(FIELD); axes[0].set_ylim(bottom=0)
    axes[0].text(0.04, 0.92, rf"Au+Au, $\sqrt{{s_{{NN}}}}={en}$ GeV", transform=axes[0].transAxes, fontsize=8)
    axes[1].text(0.04, 0.92, "solid: all protons; dashed: spectators only", transform=axes[1].transAxes, fontsize=7)
    fig.subplots_adjust(wspace=0.06)
    save(fig, f"X_pulse_{en}GeV")


def fig_offcentre(c, en):
    o = c["offcentre"][en]
    fig, axes = plt.subplots(1, 2, figsize=(7.0, 2.7), sharey=True)
    cols = [C["k"], C["r"], C["g"], C["b"], C["o"], C["m"]]
    for ax, axis, idx in zip(axes, "xy", ([0, 1, 2, 3, 4, 5], [0, 6, 7, 8, 9, 10])):
        for k, j in enumerate(idx):
            ax.plot(o["t"], o["all"][j], color=cols[k], ls=["-", "--", ":", "-.", (0, (5, 1)), (0, (3, 1, 1, 1))][k], label=rf"${axis}={k}$ fm")
        ax.set_xlabel(r"$t$ (fm), $t=0$ at full overlap"); ax.legend(ncol=2); ax.set_xlim(o["t"][0], o["t"][-1])
    axes[0].set_ylabel(BY); axes[0].set_ylim(bottom=0)
    axes[0].text(0.04, 0.92, rf"Au+Au, $\sqrt{{s_{{NN}}}}={en}$ GeV, all protons", transform=axes[0].transAxes, fontsize=8)
    fig.subplots_adjust(wspace=0.06)
    save(fig, f"X_offcentre_{en}GeV")


def fig_integral(c, t):
    T, I = t["integral"], c["integral"]
    k = [f"Au_{e:g}" for e in T["sqrt_s"]]
    fig, ax = plt.subplots(figsize=(3.4, 2.6))
    ax.semilogx(T["sqrt_s"], T["C_E"], "D", color=C["r"], ms=5, label="thesis, Table 5.1")
    ax.semilogx(T["sqrt_s"], [I["all"][q] for q in k], "o-", ms=3, color=C["b"], label="check: all protons, whole pulse")
    ax.semilogx(T["sqrt_s"], [I["spectators"][q] for q in k], "s--", ms=3, color=C["g"], label="check: spectators only, whole pulse")
    ax.semilogx(T["sqrt_s"], [I["all_after_overlap"][q] for q in k], "^:", ms=3, color=C["m"], label="check: all protons, after full overlap")
    ax.set_xlabel(r"$\sqrt{s_{NN}}$ (GeV)"); ax.set_ylabel(r"$\int\langle -eB_y\rangle\,dt\,/\,m_\pi^2$ (fm)"); ax.set_ylim(bottom=0); ax.legend()
    save(fig, "X_integral")


def fig_resolution(t):
    fig, axes = plt.subplots(2, 2, figsize=(7.0, 4.6), sharex=True, sharey=True)
    for i, rings in enumerate(("1-6", "1-2")):
        for j, (sysk, lbl) in enumerate((("AuAu", r"Au+Au, $\sqrt{s_{NN}}=11$ GeV"), ("BiBi", r"Bi+Bi, $\sqrt{s_{NN}}=9$ GeV"))):
            ax, tab = axes[i, j], t["resolution"][rings]
            for k, name, col, mk in (("pT", r"$w=p_T$", C["r"], "s"), ("Eloss", r"$w=$ energy per cell", C["k"], "o"), ("mult", r"$w=$ hits per cell", C["b"], "*")):
                ax.plot(tab["centrality"], tab[sysk][k], mk + "-", ms=4, lw=0.7, color=col, label=name)
            ax.text(0.97, 0.9, f"{lbl}\nBeBe rings {rings.replace('-', '–')}", transform=ax.transAxes, fontsize=8, ha="right", va="top")
    axes[0, 0].legend(loc="upper left"); axes[0, 0].set_ylim(0, 48); axes[0, 0].set_xlim(0, 100)
    for ax in axes[1]:
        ax.set_xlabel("centrality (%)")
    for ax in axes[:, 0]:
        ax.set_ylabel("event-plane resolution (%)")
    fig.subplots_adjust(wspace=0.05, hspace=0.06)
    save(fig, "X_resolution")


if __name__ == "__main__":
    a, b, c, t = load("moduleA"), load("moduleB"), load("moduleC"), load("thesis")
    fig_velocity(a); fig_nucleus(a); fig_event(a); fig_dist(b); fig_integral(c, t); fig_resolution(t)
    for e in ENERGIES:
        fig_scan(b, t, f"{e:g}"); fig_pulse(c, f"{e:g}"); fig_offcentre(c, f"{e:g}")
