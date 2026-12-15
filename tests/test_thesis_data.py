import json
import pathlib

RES = pathlib.Path(__file__).resolve().parents[1] / "results"


def test_thesis_tables_were_read_completely():
    t = json.loads((RES / "thesis.json").read_text())
    assert t["integral"]["sqrt_s"] == [4.0, 9.0, 11.0, 100.0, 200.0]
    assert t["integral"]["C_E"][0] == 0.377 and t["integral"]["C_E"][-1] == 0.585
    for rings in ("1-2", "1-6"):
        tab = t["resolution"][rings]
        assert tab["centrality"] == [5, 20, 30, 40, 50, 60, 70, 80, 90]
        for system in ("AuAu", "BiBi"):
            assert set(tab[system]) == {"pT", "Eloss", "mult"}
            assert all(len(v) == 9 and 0 < min(v) and max(v) < 100 for v in tab[system].values())
    assert t["resolution"]["1-6"]["AuAu"]["pT"][1] == 38.01
    assert t["resolution"]["1-2"]["BiBi"]["mult"][2] == 34.47
