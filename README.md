# Electromagnetic fields in heavy-ion collisions at NICA energies

My MSc thesis in Physics (Universidad de Sonora, MexNICA collaboration; in Spanish), its LaTeX source, and a web
page that presents it in English together with an independent re-computation of its field results.

Project page: https://thesis.alejandroguirado.com (`site/`, Cloudflare Worker `nica-em-fields-thesis`), a scroll-through page with
a live 3D collision; other layouts of the same material at `/article`, `/cards` and `/paper`.

## What is here

| Folder | Content |
|---|---|
| `Tesis_Maestria_EM_20_06_21/` | LaTeX source of the thesis (`latexmk -pdf -bibtex main.tex`) and the compiled `main.pdf` |
| `src/nicafields/` | The check: nucleon sampling, Glauber participants, Liénard–Wiechert fields of charges in uniform motion |
| `scripts/` | One run script per module, the reader of the thesis tables, the figure scripts and the site builder |
| `data/thesis_readoff.json` | Values read by eye from the thesis figures, used only for the comparison |
| `results/` | JSON output of every script, and the figures (`T_*`: original thesis figures, `X_*`: the check) |
| `site/` | The main page (`index.html`, a scroll-through layout with a live 3D collision) and three other layouts of the same material (`article.html`, in the order of the thesis; `cards.html`; `paper.html`); all read only `site/data.json` |
| `site/collision.*` | Scripts of the main page: `collision.scene.js` draws it; `collision.physics.js` is the model of `src/nicafields` in JavaScript; the BeBe hits and the flow particles are labelled sketches |
| `tests/` | Unit tests of the check, run in CI; `node tests/collision_port.mjs` compares the JavaScript model with the Python package |

## The thesis in one paragraph

Fields of the protons of Au+Au and Bi+Bi collisions at 4, 9 and 11 GeV from UrQMD events and the
Liénard–Wiechert formula: magnitude against impact parameter, time evolution, dependence on the observation
point. First-harmonic event-plane resolution of the BeBe detector with UrQMD + MpdRoot. Lorentz force added to
the propagation of UrQMD: no change in the directed and elliptic flow within statistical errors.

## The check

Thesis results are shown unchanged. The check (2026) uses frozen nucleons inside Lorentz-contracted nuclei on
straight lines; it does not rerun UrQMD or MpdRoot, so it tests the field calculation only. Its numbers and the
comparison with the thesis are in `site/data.json` (key `S`) and on the page. These are educational results from
simplified tools, not results of the MPD or MexNICA collaborations.

## Reproduce

```bash
python -m venv .venv && .venv/bin/pip install -e . pytest
cd scripts
../.venv/bin/python run_moduleA.py     # kinematics, nuclei
../.venv/bin/python run_moduleB.py     # fields against the impact parameter
../.venv/bin/python run_moduleC.py     # time evolution (about 3 minutes)
../.venv/bin/python thesis_data.py     # tables of the thesis, from its LaTeX source
../.venv/bin/python thesis_figures.py  # thesis figures to cropped PDF + SVG (needs gs, pdfcrop, pdftocairo)
../.venv/bin/python plots.py && ../.venv/bin/python build_site.py
../.venv/bin/pytest ../tests
cd ../site && python3 -m http.server 8794
```

## Changes to the thesis source

The source did not compile as archived. Three fixes, none of which changes the text: two colours used by the
class and the title page are now defined in `MastersDoctoralThesis.cls`; one unclosed entry and eleven author
lists (commas instead of `and`) are corrected in `example.bib`.

The original analysis code of the thesis is in
[Magnetic-Fields-RHIC](https://github.com/AlejandroGuiradoMexa/Magnetic-Fields-RHIC) and
[FlowsAnalysisNICA](https://github.com/AlejandroGuiradoMexa/FlowsAnalysisNICA).
