"""Prepare the original figures of the thesis for the page: embed fonts, crop to the drawing, export PDF + SVG.

The figures were made with ROOT 6.16 in 2020-21 and are used unchanged. Bitmap figures are copied as they are.
"""
import shutil
import subprocess
import tempfile
import pathlib

from common import RES, THESIS

FIGS = {
    "T_t0_4GeV": "EM_4GeV_t0.pdf", "T_t0_9GeV": "EM_9GeV_t0.pdf", "T_t0_11GeV": "EM_11GeV_t0.pdf",
    "T_prob": "B_ProbOne.pdf",
    "T_pulse_4GeV": "Fig1-4GeV.pdf", "T_pulse_9GeV": "Fig1-9GeV.pdf", "T_pulse_11GeV": "Fig1-11GeV.pdf",
    "T_centrality_4GeV": "fig2-4GeV.pdf", "T_centrality_9GeV": "fig2-9GeV.pdf", "T_centrality_11GeV": "fig2-11GeV.pdf",
    "T_offcentre_4GeV": "fig4_AuAu-4GeV.pdf", "T_offcentre_9GeV": "fig4_AuAu-9GeV.pdf", "T_offcentre_11GeV": "fig4_AuAu-11GeV.pdf",
    "T_resolution_AuAu_1-6": "ResolucionBeBe_AuAuRINGS1-6.pdf", "T_resolution_AuAu_1-2": "ResolucionBeBe_AuAuRINGS1-2.pdf",
    "T_resolution_BiBi_1-6": "ResolucionBeBe_BiBiRINGS1-6.pdf", "T_resolution_BiBi_1-2": "ResolucionBeBe_BiBiRINGS1-2.pdf",
    "T_flow": "Comparacion_W0_MF_rapidity_pt.pdf",
}
BITMAPS = {"T_prob2d": "EM_prob2.png", "T_event_b12": "b12.png"}


def main():
    out = RES / "figures"
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        for name, src in FIGS.items():
            a, b = tmp / "a.pdf", tmp / "b.pdf"
            subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=pdfwrite", "-dPDFSETTINGS=/prepress", "-dEmbedAllFonts=true",
                            f"-sOutputFile={a}", "-c", "<</NeverEmbed []>> setdistillerparams", "-f", str(THESIS / "figures" / src)], check=True)
            subprocess.run(["pdfcrop", "--margins", "4", str(a), str(b)], check=True, capture_output=True)
            shutil.copy(b, out / f"{name}.pdf")
            subprocess.run(["pdftocairo", "-svg", str(b), str(out / f"{name}.svg")], check=True)
            print("thesis figure", name)
    for name, src in BITMAPS.items():
        shutil.copy(THESIS / "figures" / src, out / f"{name}.png")
        print("thesis bitmap", name)


if __name__ == "__main__":
    main()
