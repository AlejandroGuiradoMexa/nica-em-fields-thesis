import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
RES = ROOT / "results"
THESIS = ROOT / "Tesis_Maestria_EM_20_06_21"
ENERGIES = [4.0, 9.0, 11.0]          # sqrt(s_NN) in GeV studied in the thesis


def save(name, data):
    RES.mkdir(exist_ok=True)
    path = RES / f"{name}.json"
    path.write_text(json.dumps(data, indent=1))
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.0f} kB)")


def load(name):
    return json.loads((RES / f"{name}.json").read_text())


def r(x, n=5):
    """Round arrays/floats for the JSON files."""
    import numpy as np
    a = np.round(np.asarray(x, float), n)
    return a.tolist()
