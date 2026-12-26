// Page logic shared by article.html (article), cards.html and paper.html: loads data.json, fills the numbers in the text, draws the figures,
// selects the thesis figures, and switches the figures of the check between interactive and static (PDF/SVG).
// Each page defines S = { layout(extra), col, cfg, style } before loading this file.
(function () {
  const { P, fmt } = window.Figs;
  const $ = id => document.getElementById(id);
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  const FMT = { f0: x => fmt(x, 0), f1: x => fmt(x, 1), f2: x => fmt(x, 2), f3: x => fmt(x, 3) };
  const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  const math = el => { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false }); };

  const state = { A2: "profile", A3: "transverse", Ben: "9", Bwhen: "overlap", en: "9", sys: "Au", variant: "all", axis: "x", Dsys: "AuAu", Drings: "1-6" };
  Object.assign(state, window.STATE0 || {});      // a page may start with other controls selected

  // Static figures of the check: plot id -> figure name for the current controls
  const STATIC = {
    "plot-A1": () => "X_velocity", "plot-A2": () => "X_woods_saxon", "plot-A3": () => "X_event",
    "plot-B1": () => `X_fields_vs_b_${state.Ben}GeV`, "plot-B2": () => "X_distributions",
    "plot-C1": () => `X_pulse_${state.en}GeV`, "plot-C2": () => `X_pulse_${state.en}GeV`, "plot-C3": () => `X_offcentre_${state.en}GeV`,
    "plot-C4": () => "X_integral", "plot-D1": () => "X_resolution",
  };
  Object.keys(STATIC).forEach(id => {
    if (!$(id)) return;
    const fig = document.createElement("figure"); fig.className = "rootfig"; fig.id = id + "-root";
    fig.innerHTML = `<a target="_blank" rel="noopener"><img alt="figure"></a><figcaption>Static figure (matplotlib) · click for the PDF</figcaption>`;
    $(id).after(fig);
  });
  let staticMode = false;
  function updateFigures() {
    Object.entries(STATIC).forEach(([id, f]) => {
      const plot = $(id), fig = $(id + "-root"); if (!plot || !fig) return;
      const name = staticMode ? f() : null;
      plot.classList.toggle("has-root", !!name); fig.classList.toggle("has", !!name);
      if (name) { const img = fig.querySelector("img"); if (!img.src.endsWith(name + ".svg")) { img.src = `figures/${name}.svg`; img.alt = name; fig.querySelector("a").href = `figures/${name}.pdf`; } }
    });
    if (!staticMode && window.Plotly) document.querySelectorAll(".plot").forEach(p => { if (p.data) Plotly.Plots.resize(p); });
  }
  // Original thesis figures: <a class="tfig" data-t="T_pulse_{en}GeV"><img></a>
  function updateThesis() {
    document.querySelectorAll("a.tfig").forEach(a => {
      const name = a.dataset.t.replace("{Ben}", state.Ben).replace("{en}", state.en).replace("{Dsys}", state.Dsys).replace("{Drings}", state.Drings);
      const img = a.querySelector("img"), ext = a.dataset.ext || "svg";
      if (!img.src.endsWith(`${name}.${ext}`)) { img.src = `figures/${name}.${ext}`; a.href = `figures/${name}.${ext === "svg" ? "pdf" : ext}`; }
    });
  }
  function setView(v) {
    staticMode = v === "root"; document.body.classList.toggle("root-mode", staticMode);
    document.querySelectorAll("#view button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
    try { localStorage.setItem("view", v); } catch (e) {}
    updateFigures();
  }
  document.querySelectorAll("#view button").forEach(b => b.onclick = () => setView(b.dataset.v));
  // segmented controls: every .seg[data-s] sets state[data-s]; several controls may share a state key
  function bindSegs(redraw) {
    document.querySelectorAll(".seg[data-s]").forEach(el => el.querySelectorAll("button").forEach(b => b.onclick = () => {
      state[el.dataset.s] = b.dataset.c;
      document.querySelectorAll(`.seg[data-s="${el.dataset.s}"] button`).forEach(x => x.classList.toggle("on", x.dataset.c === b.dataset.c));
      redraw(); updateThesis(); if (staticMode) updateFigures();
    }));
  }

  fetch("data.json").then(r => r.json()).then(D => {
    document.querySelectorAll("[data-k]").forEach(el => {
      const v = get(D, el.dataset.k);
      if (v === undefined || v === null) { el.textContent = "?"; return; }
      el.innerHTML = el.dataset.f ? FMT[el.dataset.f](v) : v;
    });
    if ($("figlist")) $("figlist").innerHTML = D.S.figs.map(f => `<a href="figures/${f}.pdf" target="_blank" rel="noopener">${f}</a>`).join("");
    if ($("kpis")) $("kpis").innerHTML = (D.S.kpis || []).map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join("");
    ["A", "B", "C", "D"].forEach(m => { if ($("stats-" + m)) $("stats-" + m).innerHTML = (D.S["stats" + m] || []).map(([v, l]) => stat(v, l)).join(""); });
    // tables: text tables get no class, numeric tables get class="num" on every column after the first
    const TABLES = { "cmp-table": false, "kin-table": true, "peak-table": true, "int-table": true, "res-table": true };
    Object.entries(TABLES).forEach(([t, numeric]) => { if ($(t)) $(t).innerHTML += (D.S[t] || []).map(r => "<tr>" + r.map((c, i) => `<td${numeric && i ? ' class="num"' : ""}>${c}</td>`).join("") + "</tr>").join(""); });

    const draw = {
      A1: () => P.velocity(S, D), A2: () => P.nucleus(S, D, state.A2), A3: () => P.event(S, D, state.A3),
      B1: () => P.scan(S, D, state.Ben, state.Bwhen), B2: () => P.dist(S, D),
      C1: () => P.pulse(S, D, state), C2: () => P.bins(S, D, state), C3: () => P.offcentre(S, D, state, state.axis), C4: () => P.integral(S, D),
      D1: () => P.resolution(S, D, { sys: state.Dsys, rings: state.Drings }),
    };
    window.redraw = () => Object.entries(draw).forEach(([k, f]) => { try { if ($("plot-" + k)) f(); } catch (e) { console.error(k, e); } });
    bindSegs(window.redraw);
    window.redraw(); updateThesis();

    let v0 = "live";
    try { v0 = new URLSearchParams(location.search).get("view") || localStorage.getItem("view") || "live"; } catch (e) {}
    if (!document.querySelector("#view")) v0 = "live";      // a page without the Interactive/PDF switch
    setView(v0 === "root" ? "root" : "live");
    math(document.body);
  });
  window.addEventListener("load", () => math(document.body));

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.05 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));

  // Hero (Web page only): two Lorentz-contracted nuclei passing each other in the reaction plane (z horizontal,
  // x vertical). The ring at the centre grows with the field of a pair of point charges, B ~ 1/(d² + (γvt)²)^(3/2).
  const cv = $("wave");
  if (cv) {
    const ctx = cv.getContext("2d"), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    // fixed pseudo-random nucleon positions inside a unit disc
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dots = []; while (dots.length < 150) { const x = 2 * rnd() - 1, y = 2 * rnd() - 1; if (x * x + y * y < 1) dots.push([x, y, rnd() < 0.4]); }
    function frame(now) {
      const dpr = devicePixelRatio, w = cv.width = cv.clientWidth * dpr, h = cv.height = cv.clientHeight * dpr;
      ctx.clearRect(0, 0, w, h);
      const narrow = cv.clientWidth < 700, x0 = narrow ? 0.04 * w : 0.62 * w, x1 = narrow ? 0.96 * w : 0.985 * w, y0 = 0.06 * h, y1 = (narrow ? 0.96 : 0.66) * h;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.min((y1 - y0) * 0.3, (x1 - x0) * 0.2), gam = 3.2, sep = 0.62 * R;
      const T = 7, ph = reduce ? 0.5 : ((now - t0) / 1000 % T) / T, s = (ph - 0.5) * 2;      // s from -1 to 1, overlap at 0
      const zoff = s * (x1 - x0) * 0.46;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      [[-1, css("--accent")], [1, css("--accent-2")]].forEach(([sg, col]) => {
        dots.forEach(([a, b, p]) => {
          ctx.globalAlpha = p ? 0.95 : 0.4; ctx.fillStyle = col; ctx.beginPath();
          ctx.arc(cx + sg * zoff + a * R / gam, cy + sg * sep + b * R, (p ? 2.6 : 2) * dpr, 0, 2 * Math.PI); ctx.fill();
        });
      });
      const u = zoff / (R / gam) * 0.55, field = 1 / Math.pow(1 + u * u, 1.5);
      ctx.globalAlpha = 0.25 + 0.75 * field; ctx.strokeStyle = css("--accent-3"); ctx.fillStyle = css("--accent-3"); ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.arc(cx, cy, (4 + 16 * field) * dpr, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 2.4 * dpr, 0, 2 * Math.PI); ctx.fill();
      // the pulse as a trace under the nuclei
      ctx.globalAlpha = 0.9; ctx.beginPath();
      const by = y1 - 0.04 * (y1 - y0), amp = 0.16 * (y1 - y0);
      for (let i = 0; i <= 120; i++) {
        const si = -1 + 2 * i / 120, ui = si * (x1 - x0) * 0.46 / (R / gam) * 0.55, px = x0 + (x1 - x0) * i / 120, py = by - amp / Math.pow(1 + ui * ui, 1.5);
        if (si > s) break; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
      if (!reduce) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
