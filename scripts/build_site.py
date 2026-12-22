"""Bundle results/*.json into site/data.json, copy the figures (PDF + SVG) to site/figures/ and the thesis PDF to site/.

The pages read only data.json. Every number in their text is produced here from the results (the summary S),
so no number is typed by hand into the HTML.
"""
import json
import re
import shutil
import subprocess
import sys

import numpy as np

from common import ENERGIES, RES, ROOT, THESIS, load

SITE = ROOT / "site"
EN = [f"{e:g}" for e in ENERGIES]


def f3(x):
    return f"{x:.3f}"


def fv(v, d=4):
    """v/c with enough decimals to show that it is below 1 (0.999956, never 1.0000)."""
    if not 0 <= v < 1:
        raise ValueError(f"v/c must be in [0, 1): {v}")
    d = max(d, int(np.ceil(-np.log10(1 - v))) + 1)
    return f"{v:.{d}f}"


def sci(x, d=1):
    e = int(np.floor(np.log10(abs(x))))
    return f"{x / 10 ** e:.{d}f}×10<sup>{e}</sup>"


def summary(a, b, c, t):
    ntests = int(re.search(r"(\d+) tests? collected", subprocess.run(
        [sys.executable, "-m", "pytest", "--collect-only", "-q", str(ROOT / "tests")], capture_output=True, text=True).stdout).group(1))
    rd, tesla = t["readoff"], a["mpi2_tesla"]
    s = {"ntests": ntests, "figs": sorted(f.stem for f in (RES / "figures").glob("*.pdf")), "tesla": sci(tesla, 2)}
    s["nfig_thesis"] = sum(f.startswith("T_") for f in s["figs"])
    s["events_mb"] = f"{c['events']:,}".replace(",", " "); s["events_b"] = f"{b['events_per_b']:,}".replace(",", " ")
    s["events_dist"] = f"{b['dist']['events']:,}".replace(",", " ")
    s["events_off"] = f"{c['offcentre']['9']['events']:,}".replace(",", " ")
    s["r_cut"] = b["r_cut_fm"]; s["sigma_mb"] = f"{a['sigma_nn_fm2'] * 10:.0f}"; s["b_max"] = f"{c['b_max']:g}"
    s["nuc"] = {k: {q: v[q] for q in ("A", "Z", "R", "a")} for k, v in a["nuclei"].items()}

    pk = {e: {v: c["pulse"][f"Au_{e}"][v] for v in ("all", "spectators")} for e in EN}
    th = {e: rd["pulse"][e] for e in EN}
    ratio = [th[e]["minbias"] / pk[e]["all"]["minbias"]["peak"] for e in EN]
    ratio_s = [th[e]["minbias"] / pk[e]["spectators"]["minbias"]["peak"] for e in EN]
    s["ratio_all"] = f"{min(ratio):.2f} to {max(ratio):.2f}"; s["ratio_spec"] = f"{min(ratio_s):.2f} to {max(ratio_s):.2f}"
    s["diff_all_pct"] = f"{100 * (1 - max(ratio)):.0f}–{100 * (1 - min(ratio)):.0f}"
    s["th_peak"] = {e: f"{th[e]['minbias']:.3f}" for e in EN}; s["th_tpeak"] = {e: f"{th[e]['t_peak']:g}" for e in EN}
    s["th_peak_T"] = {e: sci(th[e]["minbias"] * tesla) for e in EN}
    s["ck_peak"] = {e: f3(pk[e]["all"]["minbias"]["peak"]) for e in EN}
    s["ck_peak_spec"] = {e: f3(pk[e]["spectators"]["minbias"]["peak"]) for e in EN}
    s["fwhm"] = {e: f"{pk[e]['all']['minbias']['fwhm']:.1f}" for e in EN}
    s["cross"] = {f"{r['sqrt_s']:g}": f"{r['crossing_time_fm']:.2f}" for r in a["energies"]}
    bi = [c["pulse"][f"Bi_{e}"]["all"]["minbias"]["peak"] / pk[e]["all"]["minbias"]["peak"] for e in EN]
    s["bi_au"] = f"{min(bi):.2f}" if f"{min(bi):.2f}" == f"{max(bi):.2f}" else f"{min(bi):.2f} to {max(bi):.2f}"
    s["tenth_T"] = sci(0.1 * tesla); s["field_T_range"] = f"{sci(th['4']['minbias'] * tesla)} to {sci(th['11']['minbias'] * tesla)}"

    # fields against b
    i10 = b["b"].index(10.0)
    s["start_b10"] = {e: f3(b["scan"][e]["start"]["mBy"][i10]) for e in EN}
    s["overlap_b10"] = {e: f3(b["scan"][e]["overlap"]["mBy"][i10]) for e in EN}
    s["th_b10"] = {e: f3(rd["t0_vs_b"][e][rd["t0_vs_b"]["b"].index(10)]) for e in EN}
    s["ex_overlap"] = f3(b["scan"]["9"]["overlap"]["aEx"][i10]); s["bx_overlap"] = f3(b["scan"]["9"]["overlap"]["aBx"][i10])
    s["ex_start"] = f3(b["scan"]["9"]["start"]["aEx"][i10]); s["by_start"] = f3(b["scan"]["9"]["start"]["aBy"][i10])
    s["b0_mean"] = f3(abs(b["scan"]["9"]["overlap"]["mBy"][0])); s["b0_abs"] = f3(b["scan"]["9"]["overlap"]["aBy"][0])
    d = b["dist"]
    s["mode10"] = f"{-d['10']['mode_By']:.2f}"; s["mean10"] = f3(-d["10"]["mean_By"]); s["mean0"] = f3(abs(d["0"]["mean_By"]))
    r2 = b["ref200"]
    s["ref200"] = f"{r2['mBy']:.2f} ± {r2['mBy_err']:.2f}"; s["ref200_spec"] = f"{r2['mBy_spectators']:.2f}"; s["ref200_n"] = f"{r2['events']:,}".replace(",", " ")

    # time integral: whole pulse, and the window covered by the thesis curves (from -t_start to 10 fm - t_start)
    I, T = c["integral"], t["integral"]
    win = {}
    for e in EN:
        p = c["pulse"][f"Au_{e}"]
        tt, y = np.asarray(p["t"]), np.asarray(p["all"]["minbias"]["mBy"])
        sel = (tt >= -th[e]["t_peak"] - 1e-9) & (tt <= 10 - th[e]["t_peak"] + 1e-9)
        win[e] = float(y[sel].sum() * (tt[1] - tt[0]))
    keys = [f"Au_{x:g}" for x in T["sqrt_s"]]
    s["int_all"] = f"{min(I['all'][k] for k in keys):.2f} to {max(I['all'][k] for k in keys):.2f}"
    s["int_spec"] = f"{min(I['spectators'][k] for k in keys):.2f} to {max(I['spectators'][k] for k in keys):.2f}"
    s["int_th"] = f"{min(T['C_E']):.3f} to {max(T['C_E']):.3f}"
    s["int_win"] = {e: f3(win[e]) for e in EN}
    pt = 2 * (1 / 137.035999) * (0.1973269804 / 0.1349768) ** 2
    s["int-table"] = [[f"{x:g}", f3(ce), f3(I["all"][k]), f3(I["spectators"][k]), f3(win[f"{x:g}"]) if f"{x:g}" in win else "–"]
                      for x, ce, k in zip(T["sqrt_s"], T["C_E"], keys)]
    s["pt_int"] = f"{pt * 79 / 5:.3f}"

    s["kin-table"] = [[f"{r['sqrt_s']:g}", fv(r['v']), f"{r['gamma']:.2f}", f"{r['au_thickness_fm']:.2f}", f"{r['crossing_time_fm']:.2f}"] for r in a["energies"]]
    s["peak-table"] = [[e, f3(th[e]["minbias"]), f3(pk[e]["all"]["minbias"]["peak"]), f3(pk[e]["spectators"]["minbias"]["peak"]),
                        f3(th[e]["0-5"]), f3(pk[e]["all"]["0-5"]["peak"]), f3(th[e]["12-16"]), f3(pk[e]["all"]["12-16"]["peak"]),
                        f"{th[e]['t_peak']:g}", s["cross"][e], s["fwhm"][e]] for e in EN]

    # event-plane resolution (thesis tables)
    res = t["resolution"]
    wl = {"pT": "$p_T$", "Eloss": "energy per cell", "mult": "hits per cell"}
    s["res-table"] = [[f"{rings.replace('-', '–')}, {sy[:2]}+{sy[2:]}, {wl[w]}"] + [f"{v:.2f}" for v in res[rings][sy][w]]
                      for rings in ("1-6", "1-2") for sy in ("AuAu", "BiBi") for w in ("pT", "Eloss", "mult")]
    s["res_cent"] = [f"{x:g}" for x in res["1-6"]["centrality"]]
    best = {(rings, sy, w): max(zip(res[rings][sy][w], res[rings]["centrality"])) for rings in res for sy in ("AuAu", "BiBi") for w in wl}
    s["res_best_pt"] = f"{best[('1-6', 'BiBi', 'pT')][0]:.1f}"; s["res_best_pt_au"] = f"{best[('1-6', 'AuAu', 'pT')][0]:.1f}"
    s["res_best_mult16"] = f"{best[('1-6', 'AuAu', 'mult')][0]:.1f}"; s["res_best_mult12"] = f"{best[('1-2', 'AuAu', 'mult')][0]:.1f}"
    s["res_best_mult12_bi"] = f"{best[('1-2', 'BiBi', 'mult')][0]:.1f}"; s["res_best_mult16_bi"] = f"{best[('1-6', 'BiBi', 'mult')][0]:.1f}"
    s["res_best_el16"] = f"{best[('1-6', 'AuAu', 'Eloss')][0]:.1f}"; s["res_best_el12"] = f"{best[('1-2', 'AuAu', 'Eloss')][0]:.1f}"
    s["res_best_cent"] = f"{min(v[1] for k, v in best.items() if k[2] != 'pT'):g}–{max(v[1] for k, v in best.items() if k[2] != 'pT'):g}"
    s["n_au"] = "1 000 000"; s["n_bi"] = "100 000"

    j = lambda seq: ", ".join(seq)
    s["cmp-table"] = [
        ["Largest $\\langle -eB_y\\rangle$ at the origin, minimum-bias Au+Au at 4, 9 and 11 GeV", j(s["th_peak"][e] for e in EN) + " (read from Figs. 5.6–5.8)",
         f"{j(s['ck_peak'][e] for e in EN)} with all protons; {j(s['ck_peak_spec'][e] for e in EN)} with spectators only"],
        ["The same for $b$ = 12–16 fm", j(f3(th[e]["12-16"]) for e in EN) + " (Figs. 5.9–5.11)", j(f3(pk[e]["all"]["12-16"]["peak"]) for e in EN) + " with all protons"],
        ["$\\langle -eB_y\\rangle$ at $b$ = 10 fm at the first instant of the thesis curves", j(s["th_b10"][e] for e in EN) + " (Figs. 5.1–5.3)",
         f"{j(s['start_b10'][e] for e in EN)} at $t=-t_\\text{{start}}$; {j(s['overlap_b10'][e] for e in EN)} at full overlap"],
        ["Time integral of the pulse, 4 to 200 GeV (fm)", f"{s['int_th']}, rising with the energy (Table 5.1)",
         f"{s['int_all']} over the whole pulse, almost independent of the energy; {j(s['int_win'][e] for e in EN)} at 4, 9, 11 GeV in the window the thesis curves cover"],
        ["Field of Bi+Bi relative to Au+Au", "“approximately the same magnitude and behaviour” (Sec. 5.1.2)", f"peak ratio {s['bi_au']}"],
        ["Au+Au at 200 GeV, $b$ = 10 fm: largest $\\langle -eB_y\\rangle$", "not computed in the thesis", f"{s['ref200']} here; “of order 5” in the transport calculation of [4]"],
        ["0.1 $m_\\pi^2$ in SI units", "“approximately $10^{12}$ T” (abstract)", f"{s['tenth_T']} T, from $m_\\pi^2/e$ = {s['tesla']} T"],
    ]
    s["kpis"] = [[f"{s['th_peak']['4']}–{s['th_peak']['11']} $m_\\pi^2$", f"largest mean field in the thesis, 4 to 11 GeV: {s['field_T_range']} T"],
                 [f"{s['diff_all_pct']} %", "by which an independent re-computation on this page exceeds those values"],
                 [f"{s['fwhm']['4']} → {s['fwhm']['11']} fm", "duration of the pulse (FWHM) from 4 to 11 GeV"],
                 [f"{s['res_best_mult12']}–{s['res_best_mult12_bi']} %", "best event-plane resolution of BeBe with hits per cell as the weight (inner rings)"]]
    s["statsA"] = [[f"{a['energies'][0]['v']:.3f} → {a['energies'][2]['v']:.3f}", "v/c from 4 to 11 GeV"], [f"{a['energies'][0]['gamma']:.2f} → {a['energies'][2]['gamma']:.2f}", "Lorentz factor"],
                   [f"{a['energies'][0]['au_thickness_fm']:.1f} → {a['energies'][2]['au_thickness_fm']:.1f} fm", "thickness of the contracted Au nucleus"],
                   [f"{s['cross']['4']} → {s['cross']['11']} fm", "time from first contact to full overlap, R/(γv)"]]
    s["statsB"] = [[j(s["th_b10"][e] for e in EN), "thesis, b = 10 fm, first instant"], [j(s["start_b10"][e] for e in EN), "check at the same instant"],
                   [j(s["overlap_b10"][e] for e in EN), "check at full overlap"], [s["ref200"], "check at 200 GeV, b = 10 fm ([4]: of order 5)"]]
    s["statsC"] = [[j(s["th_peak"][e] for e in EN), "thesis peak, minimum bias"], [j(s["ck_peak"][e] for e in EN), "check, all protons"],
                   [j(s["ck_peak_spec"][e] for e in EN), "check, spectators only"], [j(s["fwhm"][e] for e in EN) + " fm", "FWHM of the pulse in the check"]]
    s["statsD"] = [[f"{s['res_best_pt_au']}–{s['res_best_pt']} %", "best value with w = pT, rings 1–6"], [f"{s['res_best_mult12']}–{s['res_best_mult12_bi']} %", "hits per cell, rings 1–2"],
                   [f"{s['res_best_mult16']}–{s['res_best_mult16_bi']} %", "hits per cell, rings 1–6"], [f"{s['res_best_cent']} %", "centrality of the best values with measurable weights"]]
    return s


def main():
    a, b, c, t = load("moduleA"), load("moduleB"), load("moduleC"), load("thesis")
    data = {"A": a, "B": b, "C": c, "T": t, "S": summary(a, b, c, t)}
    (SITE / "data.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    figs = SITE / "figures"
    figs.mkdir(exist_ok=True)
    for f in sorted((RES / "figures").glob("*.*")):
        shutil.copy(f, figs / f.name)
    shutil.copy(THESIS / "main.pdf", SITE / "thesis.pdf")
    print(f"site/data.json: {(SITE / 'data.json').stat().st_size / 1024:.0f} kB; {len(data['S']['figs'])} figures")
    for k in ("cmp-table", "kpis", "peak-table", "int-table"):
        print(k, json.dumps(data["S"][k], ensure_ascii=False, indent=0)[:1500])


if __name__ == "__main__":
    main()
