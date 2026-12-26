// Interactive figures shared by article.html (article), cards.html (Web) and paper.html (Paper).
// Each page passes its own style: S.layout(extra) -> Plotly layout, S.col -> named colours, S.cfg -> Plotly config.
// Every number drawn comes from data.json, built by scripts/build_site.py from results/*.json.
(function () {
  const fmt = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? "–" : Number(x).toFixed(d);
  const P = {};
  const LEG = { orientation: "h", y: -0.24, x: 0, xanchor: "left", yanchor: "top", font: { size: 11 } };
  const M = { l: 62, r: 12, t: 8, b: 92 };
  const FIELD = "field (units of m<sub>π</sub>²)";
  const line = (c, w = 1.8, dash) => ({ color: c, width: w, dash });

  // A: beam velocity against the collision energy (thesis Eq. 1.1)
  P.velocity = (S, D) => {
    const c = D.A.curve, e = D.A.energies.filter(r => r.sqrt_s < 100);
    Plotly.react("plot-A1", [
      { x: c.sqrt_s, y: c.v, mode: "lines", name: "v/c", line: line(S.col.c1, 2) },
      { x: e.map(r => r.sqrt_s), y: e.map(r => r.v), mode: "markers", name: "4, 9 and 11 GeV", text: e.map(r => "γ = " + fmt(r.gamma, 2)), marker: { color: S.col.c2, size: 9 } },
    ], S.layout({ xaxis: { title: { text: "√s<sub>NN</sub> (GeV)" }, range: [0, 30] }, yaxis: { title: { text: "nucleon velocity v/c" }, range: [0, 1.05] }, legend: LEG, margin: M }), S.cfg);
  };

  // A: Woods-Saxon profiles, or the radial distribution of the sampled nucleons
  P.nucleus = (S, D, what) => {
    let tr, y;
    if (what === "sampled") {
      const r = D.A.radial; y = "probability density of r (1/fm)";
      tr = [{ x: r.r, y: r.sampled, type: "bar", name: "sampled nucleons (Au)", marker: { color: S.col.c1, opacity: 0.55 } },
            { x: r.r_fine, y: r.exact, mode: "lines", name: "r² ρ(r), normalised", line: line(S.col.c2, 2) }];
    } else {
      const w = D.A.woods_saxon, n = D.A.nuclei; y = "ρ(r) / ρ₀";
      tr = ["Au", "Bi"].map((k, i) => ({ x: w.r, y: w[k], mode: "lines", name: `${k}: R = ${n[k].R}, a = ${n[k].a} fm`, line: line(i ? S.col.c2 : S.col.c1, 2) }));
    }
    Plotly.react("plot-A2", tr, S.layout({ xaxis: { title: { text: "r (fm)" }, range: [0, 10] }, yaxis: { title: { text: y } }, legend: LEG, margin: M, bargap: 0 }), S.cfg);
  };

  // A: one sampled collision
  P.event = (S, D, view) => {
    const e = D.A.event, side = view === "side";
    const groups = [["target, spectators", 1, 0, S.col.c1, 0.9], ["projectile, spectators", 0, 0, S.col.c2, 0.9], ["participants", null, 1, S.col.muted, 0.55]];
    const tr = groups.map(([name, nuc, part, col, op]) => {
      const idx = e.x.map((_, i) => i).filter(i => e.participant[i] === part && (nuc === null || e.nucleus[i] === nuc));
      return { x: idx.map(i => side ? e.z_rest[i] / e.gamma : e.x[i]), y: idx.map(i => side ? e.x[i] : e.y[i]), mode: "markers", name,
        marker: { color: col, opacity: op, size: 6, symbol: idx.map(i => e.proton[i] ? "circle" : "circle-open") } };
    });
    Plotly.react("plot-A3", tr, S.layout({
      xaxis: { title: { text: side ? "z (fm), contracted by γ" : "x (fm)" }, range: side ? [-6, 6] : [-13, 13] },
      yaxis: { title: { text: side ? "x (fm)" : "y (fm)" }, range: side ? [-13, 13] : [-9, 9], scaleanchor: side ? undefined : "x" }, legend: LEG, margin: M }), S.cfg);
  };

  // B: event-averaged fields at the origin against the impact parameter
  P.scan = (S, D, en, when) => {
    const s = D.B.scan[en][when], b = D.B.b;
    const tr = [
      { x: b, y: s.mBy, name: "⟨−eB<sub>y</sub>⟩", mode: "lines+markers", line: line(S.col.data, 2), marker: { size: 5 } },
      { x: b, y: s.aBy, name: "⟨|eB<sub>y</sub>|⟩", mode: "lines", line: line(S.col.c3, 1.6, "dash") },
      { x: b, y: s.aBx, name: "⟨|eB<sub>x</sub>|⟩", mode: "lines", line: line(S.col.c2, 1.6) },
      { x: b, y: s.aEx, name: "⟨|eE<sub>x</sub>|⟩", mode: "lines", line: line(S.col.c1, 1.6, "dot") },
      { x: b, y: s.aEy, name: "⟨|eE<sub>y</sub>|⟩", mode: "lines", line: line(S.col.c4, 1.6, "dashdot") },
    ];
    if (when === "start") tr.push({ x: D.T.readoff.t0_vs_b.b, y: D.T.readoff.t0_vs_b[en], name: "thesis ⟨−eB<sub>y</sub>⟩ (read from its figure)", mode: "markers",
      marker: { color: S.col.c2, size: 9, symbol: "diamond-open", line: { width: 2 } } });
    Plotly.react("plot-B1", tr, S.layout({ xaxis: { title: { text: "impact parameter b (fm)" }, range: [-0.3, 14.3] }, yaxis: { title: { text: FIELD }, rangemode: "tozero" }, legend: LEG, margin: Object.assign({}, M, { b: 110 }) }), S.cfg);
  };

  // B: distributions of B_x and B_y over events
  P.dist = (S, D) => {
    const d = D.B.dist, tr = [];
    [["0", "b = 0", undefined], ["10", "b = 10 fm", "dash"]].forEach(([k, lbl, dash]) => {
      tr.push({ x: d.centres, y: d[k].Bx, mode: "lines", name: `eB<sub>x</sub>, ${lbl}`, line: line(S.col.c1, 1.8, dash) });
      tr.push({ x: d.centres, y: d[k].By, mode: "lines", name: `eB<sub>y</sub>, ${lbl}`, line: line(S.col.c2, 1.8, dash) });
    });
    Plotly.react("plot-B2", tr, S.layout({ xaxis: { title: { text: FIELD }, range: [-0.5, 0.5] }, yaxis: { title: { text: "probability density" } }, legend: LEG, margin: M }), S.cfg);
  };

  // C: time evolution at the origin, components
  P.pulse = (S, D, st) => {
    const p = D.C.pulse[`${st.sys}_${st.en}`], m = p[st.variant].minbias;
    Plotly.react("plot-C1", [
      { x: p.t, y: m.absB, name: "⟨|eB|⟩", mode: "lines", line: line(S.col.c1, 2) },
      { x: p.t, y: m.mBy, name: "⟨−eB<sub>y</sub>⟩", mode: "lines", line: line(S.col.c2, 2) },
      { x: p.t, y: m.Bx, name: "⟨eB<sub>x</sub>⟩", mode: "lines", line: line(S.col.data, 1.4) },
      { x: p.t, y: m.Bz, name: "⟨eB<sub>z</sub>⟩", mode: "lines", line: line(S.col.c3, 1.4, "dot") },
    ], S.layout({ xaxis: { title: { text: "t (fm), t = 0 at full overlap" } }, yaxis: { title: { text: FIELD }, rangemode: "tozero" }, legend: LEG, margin: M }), S.cfg);
  };

  // C: time evolution in bins of impact parameter
  P.bins = (S, D, st) => {
    const p = D.C.pulse[`${st.sys}_${st.en}`], cols = { "0-5": S.col.data, "7-10": S.col.c2, "12-16": S.col.c3 };
    const tr = Object.keys(cols).map(k => ({ x: p.t, y: p[st.variant][k].mBy, name: `b = ${k.replace("-", "–")} fm`, mode: "lines", line: line(cols[k], 2) }));
    Plotly.react("plot-C2", tr, S.layout({ xaxis: { title: { text: "t (fm), t = 0 at full overlap" } }, yaxis: { title: { text: "⟨−eB<sub>y</sub>⟩ (units of m<sub>π</sub>²)" }, rangemode: "tozero" }, legend: LEG, margin: M }), S.cfg);
  };

  // C: observation point moved in the transverse plane
  P.offcentre = (S, D, st, axis) => {
    const o = D.C.offcentre[st.en], pal = [S.col.data, S.col.c2, S.col.c3, S.col.c1, S.col.c4, S.col.muted];
    const idx = axis === "x" ? [0, 1, 2, 3, 4, 5] : [0, 6, 7, 8, 9, 10];
    const tr = idx.map((j, k) => ({ x: o.t, y: o[st.variant][j], name: `${axis} = ${k} fm`, mode: "lines", line: line(pal[k], 1.8, k ? ["dash", "dot", "dashdot", "longdash", "longdashdot"][k - 1] : undefined) }));
    Plotly.react("plot-C3", tr, S.layout({ xaxis: { title: { text: "t (fm), t = 0 at full overlap" } }, yaxis: { title: { text: "⟨−eB<sub>y</sub>⟩ (units of m<sub>π</sub>²)" }, rangemode: "tozero" }, legend: LEG, margin: M }), S.cfg);
  };

  // C: time integral of the pulse against the collision energy
  P.integral = (S, D) => {
    const T = D.T.integral, I = D.C.integral, k = T.sqrt_s.map(e => "Au_" + e);
    Plotly.react("plot-C4", [
      { x: T.sqrt_s, y: T.C_E, name: "thesis, Table 5.1", mode: "markers", marker: { color: S.col.c2, size: 10, symbol: "diamond" } },
      { x: T.sqrt_s, y: k.map(q => I.all[q]), name: "check, all protons", mode: "lines+markers", line: line(S.col.c1, 1.6), marker: { size: 7 } },
      { x: T.sqrt_s, y: k.map(q => I.spectators[q]), name: "check, spectators", mode: "lines+markers", line: line(S.col.c3, 1.6, "dash"), marker: { size: 7 } },
      { x: T.sqrt_s, y: k.map(q => I.all_after_overlap[q]), name: "check, all, t > 0 only", mode: "lines+markers", line: line(S.col.muted, 1.4, "dot"), marker: { size: 6 } },
    ], S.layout({ xaxis: { title: { text: "√s<sub>NN</sub> (GeV)" }, type: "log", range: [0.45, 2.45], dtick: 1 }, yaxis: { title: { text: "∫⟨−eB<sub>y</sub>⟩ dt / m<sub>π</sub>² (fm)" }, rangemode: "tozero" }, legend: LEG, margin: Object.assign({}, M, { b: 124 }) }), S.cfg);
  };

  // D: event-plane resolution from the thesis tables
  P.resolution = (S, D, st) => {
    const t = D.T.resolution[st.rings], r = t[st.sys];
    const w = [["pT", "w = p<sub>T</sub>", S.col.c2, "square"], ["Eloss", "w = energy deposited per cell", S.col.data, "circle"], ["mult", "w = hits per cell", S.col.c1, "star"]];
    Plotly.react("plot-D1", w.map(([k, name, c, sym]) => ({ x: t.centrality, y: r[k], name, mode: "lines+markers", line: line(c, 1.2), marker: { color: c, size: 9, symbol: sym } })),
      S.layout({ xaxis: { title: { text: "centrality (%)" }, range: [0, 100] }, yaxis: { title: { text: "event-plane resolution (%)" }, range: [0, 45] }, legend: LEG, margin: M }), S.cfg);
  };

  window.Figs = { P, fmt };
})();
