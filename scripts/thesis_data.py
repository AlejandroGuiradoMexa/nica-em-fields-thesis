"""Read the numerical tables of the thesis from its LaTeX source (Chapters/cap6.tex) into results/thesis.json,
together with the values read by eye from its figures (data/thesis_readoff.json)."""
import json
import re

from common import ROOT, THESIS, save

WEIGHTS = ["pT", "Eloss", "mult"]


def main():
    tex = (THESIS / "Chapters" / "cap6.tex").read_text(encoding="utf-8")
    out = {"readoff": json.loads((ROOT / "data" / "thesis_readoff.json").read_text())}
    # time integral of the pulse, Table 5.1
    m = re.search(r"\\sqrt\{s_\{NN\}\}\$ \[GeV\]\s*&(.*?)\\\\.*?\$C_\{E\}\$ \[s\]\s*&(.*?)\\\\", tex, re.S)
    out["integral"] = {"sqrt_s": [float(x) for x in m.group(1).split("&")], "C_E": [float(x) for x in m.group(2).split("&")]}
    # event-plane resolution, Tables 5.2 (rings 1-2) and 5.3 (rings 1-6)
    tabs = re.findall(r"\\begin\{tabular\}\{c\|c\|c\|c\|c\|c\|c\|c\|c\|c\}(.*?)\\end\{tabular\}", tex, re.S)
    assert len(tabs) == 2
    out["resolution"] = {}
    for rings, body in zip(("1-2", "1-6"), tabs):
        cent = [float(x) for x in re.search(r"Centralidad\(\\%\)\s*&(.*?)\\\\", body).group(1).split("&")]
        rows = re.findall(r"(Au-Au|Bi-Bi) a .*?&(.*?)\\\\", body, re.S)
        assert len(rows) == 6
        t = {"centrality": cent}
        for i, (system, vals) in enumerate(rows):
            v = [float(x) for x in vals.split("&")]
            assert len(v) == len(cent)
            t.setdefault(system.replace("-", ""), {})[WEIGHTS[i // 2]] = v
        out["resolution"][rings] = t
    out["samples"] = {"AuAu": {"sqrt_s": 11, "events": 1000000}, "BiBi": {"sqrt_s": 9, "events": 100000},
                      "field_events": 100000, "flow": {"sqrt_s": 11, "b": 7, "t": 100}}
    save("thesis", out)
    print(out["integral"], {k: list(v) for k, v in out["resolution"].items()})


if __name__ == "__main__":
    main()
