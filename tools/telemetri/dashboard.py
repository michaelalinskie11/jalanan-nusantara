"""
DASHBOARD TELEMETRI INTERAKTIF - Jalanan Nusantara

Membuat SATU file HTML (tanpa internet, tanpa library luar) berisi:
  - peta sirkuit berwarna (biru = lebih cepat, merah = waktu hilang)
  - grafik kecepatan, selisih waktu, gas/rem yang saling tersinkron
  - arahkan mouse ke grafik -> posisi kedua mobil muncul di peta + tooltip angka
  - tabel per zona + saran otomatis
  - mode gelap otomatis mengikuti setelan laptop

Pakai:   python dashboard.py                     lap terbaru vs rekor
         python dashboard.py lap.json ghost.json
Hasil:   laporan/dashboard_<nama lap>.html  -> buka di browser, atau kirim ke teman
"""
import argparse
import json
from html import escape as html_escape
import sys
import webbrowser
from pathlib import Path

import numpy as np

import telemetri as T
from pelatih import zone_names

N_POINTS = 700


def build_payload(cur_lap, ref_lap):
    length = ref_lap["s"][-1]
    cur, d = T.on_grid(cur_lap, length)
    ref, _ = T.on_grid(ref_lap, length)
    results = T.analyse(cur, ref, d, T.find_zones(ref, d))
    names = zone_names(ref, results)
    delta = cur["t"] - ref["t"]

    # Warna peta: waktu hilang/didapat per 10 m (divergen biru-abu-merah)
    step = max(1, int(10 / (d[1] - d[0])))
    rate = np.roll(delta, -step) - delta
    rate[-step:] = rate[-step - 1]
    lim = max(float(np.percentile(np.abs(rate), 98)), 0.01)

    idx = np.linspace(0, len(d) - 1, N_POINTS).astype(int)
    # Disimpan sebagai -1..1; warnanya dihitung di browser supaya ikut tema terang/gelap.
    rate_norm = [round(float(np.clip(r / lim, -1, 1)), 3) for r in rate[idx]]

    def arr(a, nd=2):
        return [round(float(x), nd) for x in a[idx]]

    zones = []
    for r in results:
        zones.append({
            "id": r["zona"], "name": names[r["zona"]],
            "d0": round(float(d[r["a"]]), 1), "d1": round(float(d[r["b"]]), 1),
            "lost": round(float(r["lost"]), 3),
            "brake": None if r["brake_diff"] is None else round(float(r["brake_diff"]), 1),
            "vmin": [round(float(x)) for x in r["vmin"]], "vexit": [round(float(x)) for x in r["exit"]],
            "tips": r["tips"],
            "x": round(float(ref["x"][r["a"]]), 1), "z": round(float(ref["z"][r["a"]]), 1),
        })

    return {
        "cur": {"name": cur_lap["name"], "time": cur_lap["lapTime"]},
        "ref": {"name": ref_lap["name"], "time": ref_lap["lapTime"]},
        "d": arr(d, 1), "vc": arr(cur["v"], 1), "vr": arr(ref["v"], 1), "delta": arr(delta, 3),
        "tc": arr(cur["thr"]), "tr": arr(ref["thr"]),
        "timeC": arr(cur["t"], 3), "timeR": arr(ref["t"], 3),
        "xc": arr(cur["x"], 1), "zc": arr(cur["z"], 1), "xr": arr(ref["x"], 1), "zr": arr(ref["z"], 1),
        "rate": rate_norm, "rateLim": round(lim, 3), "zones": zones,
        "summary": T.summary_lines(cur_lap, ref_lap, results)[2:],
    }


HTML = r"""<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Telemetri · __TITLE__</title>
<style>
.viz-root{color-scheme:light;--surface:#ffffff;--panel:#fafafa;--ink:#191919;--ink2:#666666;--grid:#e8e8e8;
  --axis:#bbbbbb;--lap:#257de0;--best:#f47230;--zone:#f1f1f1;--road:#e3e3e3;--pos:#c42f30;--neg:#1b64be}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme="light"])) .viz-root{color-scheme:dark;--surface:#191919;
  --panel:#202020;--ink:#efefef;--ink2:#9c9c9c;--grid:#2e2e2e;--axis:#555555;--lap:#338ced;--best:#e76624;--zone:#262626;--road:#333333;
  --pos:#eb6263;--neg:#338ced}}
:root[data-theme="dark"] .viz-root{color-scheme:dark;--surface:#191919;--panel:#202020;--ink:#efefef;--ink2:#9c9c9c;
  --grid:#2e2e2e;--axis:#555555;--lap:#338ced;--best:#e76624;--zone:#262626;--road:#333333;--pos:#eb6263;--neg:#338ced}
*{box-sizing:border-box}
body{margin:0}
.viz-root{background:var(--surface);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;
  min-height:100vh;padding:24px 28px}
h1{font-size:22px;margin:0 0 2px}
.sub{color:var(--ink2);margin:0 0 18px}
.stats{display:flex;gap:28px;flex-wrap:wrap;margin-bottom:18px}
.stat .k{color:var(--ink2);font-size:12px}
.stat .v{font-size:26px;font-weight:650;font-variant-numeric:tabular-nums}
.legend{display:flex;gap:18px;color:var(--ink2);font-size:13px;margin:0 0 6px}
.sw{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:6px}
.grid{display:grid;grid-template-columns:minmax(300px,1fr) minmax(380px,1.6fr);gap:22px}
@media (max-width:900px){.grid{grid-template-columns:1fr}}
.card{background:var(--panel);border-radius:10px;padding:14px 16px}
.card h2{font-size:14px;margin:0 0 8px;font-weight:600}
svg text{fill:var(--ink2);font-size:11px}
.tip{position:fixed;pointer-events:none;background:var(--surface);color:var(--ink);border:1px solid var(--axis);
  border-radius:8px;padding:8px 10px;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.15);display:none;
  font-variant-numeric:tabular-nums;z-index:10}
.tip b{font-weight:600}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:13px}
th,td{padding:6px 8px;text-align:right;border-bottom:1px solid var(--grid)}
th:first-child,td:first-child,th:last-child,td:last-child{text-align:left}
th{color:var(--ink2);font-weight:500}
tbody tr{cursor:pointer}
tbody tr:hover{background:var(--zone)}
.coach li{margin-bottom:4px}
.toggle{float:right;background:none;border:1px solid var(--axis);color:var(--ink2);border-radius:6px;padding:4px 10px;cursor:pointer}
.foot{color:var(--ink2);font-size:12px;margin-top:18px}
</style></head>
<body><div class="viz-root">
<button class="toggle" id="theme">Ganti tema</button>
<h1>Telemetri Jalanan Nusantara</h1>
__CATATAN__<p class="sub">Arahkan mouse ke grafik untuk melihat posisi kedua mobil di peta. Klik baris zona untuk melompat ke zona itu.</p>
<div class="stats" id="stats"></div>
<div class="grid">
  <div>
    <div class="card"><h2>Di mana waktumu hilang?</h2><svg id="map" width="100%"></svg>
      <div class="legend" style="margin-top:6px">
        <span><span class="sw" style="background:var(--neg)"></span>lebih cepat dari rekor</span>
        <span><span class="sw" style="background:var(--pos)"></span>waktu hilang</span>
      </div>
    </div>
    <div class="card coach" style="margin-top:16px"><h2>Saran pelatih</h2><ul id="coach" style="margin:0;padding-left:18px"></ul></div>
  </div>
  <div class="card">
    <div class="legend"><span><span class="sw" style="background:var(--lap)"></span>Lap ini</span>
      <span><span class="sw" style="background:var(--best)"></span>Rekor</span>
      <span><span class="sw" style="background:var(--zone);height:10px"></span>Zona pengereman</span></div>
    <svg id="speed" width="100%"></svg><svg id="delta" width="100%"></svg><svg id="thr" width="100%"></svg>
  </div>
</div>
<div class="card" style="margin-top:22px"><h2>Detail per zona</h2>
<table><thead><tr><th>Zona</th><th>Waktu vs rekor</th><th>Titik rem</th><th>V-min ini / rekor</th><th>V-keluar ini / rekor</th><th>Diagnosis</th></tr></thead>
<tbody id="ztable"></tbody></table></div>
<p class="foot" id="foot"></p>
<div class="tip" id="tip"></div>
</div>
<script>
const D = __DATA__;
const NS = "http://www.w3.org/2000/svg";
const $ = id => document.getElementById(id);
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const fmt = s => { const m = Math.floor(s / 60); return m + ":" + (s - m * 60).toFixed(3).padStart(6, "0"); };
const n = D.d.length, L = D.d[n - 1];

// ---- Ringkasan
const gap = D.cur.time - D.ref.time;
$("stats").innerHTML = [["Lap ini", fmt(D.cur.time)], ["Rekor", fmt(D.ref.time)],
  ["Selisih", (gap >= 0 ? "+" : "") + gap.toFixed(3) + " s"],
  ["Kecepatan puncak", Math.max(...D.vc).toFixed(0) + " km/j"]]
  .map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");
$("coach").innerHTML = D.summary.filter(s => s.trim()).map(s => `<li>${s.trim()}</li>`).join("");
$("foot").textContent = `Lap ini: ${D.cur.name} · Rekor: ${D.ref.name} · Dibuat oleh tools/telemetri/dashboard.py`;

// ---- Grafik garis tersinkron
const charts = [];
function lineChart(svgId, h, series, yMin, yMax, ticks, opts = {}) {
  const svg = $(svgId), W = svg.clientWidth || 700, m = {l: 46, r: 14, t: 24, b: opts.xAxis ? 30 : 8};
  svg.setAttribute("height", h); svg.setAttribute("viewBox", `0 0 ${W} ${h}`);
  const x = v => m.l + v / L * (W - m.l - m.r), y = v => m.t + (yMax - v) / (yMax - yMin) * (h - m.t - m.b);
  D.zones.forEach(z => el("rect", {x: x(z.d0), y: m.t, width: Math.max(1, x(z.d1) - x(z.d0)), height: h - m.t - m.b,
    fill: "var(--zone)"}, svg));
  ticks.forEach(t => { el("line", {x1: m.l, x2: W - m.r, y1: y(t[0]), y2: y(t[0]), stroke: "var(--grid)"}, svg);
    el("text", {x: m.l - 6, y: y(t[0]) + 4, "text-anchor": "end"}, svg).textContent = t[1]; });
  if (opts.zero) el("line", {x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), stroke: "var(--axis)"}, svg);
  if (opts.label) el("text", {x: m.l, y: 14, style: "fill:var(--ink);font-weight:600"}, svg).textContent = opts.label;
  if (opts.xAxis) for (let v = 0; v <= L; v += 100) el("text", {x: x(v), y: h - 10, "text-anchor": "middle"}, svg).textContent = v;
  if (opts.fill) { // area di atas/bawah nol
    let up = `M${x(0)},${y(0)}`, dn = up;
    for (let i = 0; i < n; i++) { up += `L${x(D.d[i])},${y(Math.max(0, opts.fill[i]))}`; dn += `L${x(D.d[i])},${y(Math.min(0, opts.fill[i]))}`; }
    up += `L${x(L)},${y(0)}Z`; dn += `L${x(L)},${y(0)}Z`;
    el("path", {d: up, fill: "var(--pos)", opacity: .22}, svg); el("path", {d: dn, fill: "var(--neg)", opacity: .22}, svg);
  }
  series.forEach(s => el("path", {d: s.data.map((v, i) => (i ? "L" : "M") + x(D.d[i]).toFixed(1) + "," + y(v).toFixed(1)).join(""),
    fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round"}, svg));
  const cross = el("line", {y1: m.t, y2: h - m.b, stroke: "var(--ink2)", "stroke-width": 1, visibility: "hidden"}, svg);
  const dots = series.map(s => el("circle", {r: 4.5, fill: s.color, stroke: "var(--surface)", "stroke-width": 2, visibility: "hidden"}, svg));
  const hit = el("rect", {x: m.l, y: 0, width: W - m.l - m.r, height: h, fill: "transparent"}, svg);
  hit.addEventListener("mousemove", e => { const r = svg.getBoundingClientRect();
    const dv = (e.clientX - r.left - m.l) / (W - m.l - m.r) * L; showAt(nearest(dv), e.clientX, e.clientY); });
  hit.addEventListener("mouseleave", hide);
  charts.push({x, y, cross, dots, series});
}
function ghostIndex(t) { let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D.timeR[mid] < t) lo = mid; else hi = mid; }
  return Math.abs(D.timeR[lo] - t) < Math.abs(D.timeR[hi] - t) ? lo : hi; }
function nearest(dv) { let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D.d[mid] < dv) lo = mid; else hi = mid; }
  return Math.abs(D.d[lo] - dv) < Math.abs(D.d[hi] - dv) ? lo : hi; }

const vmax = Math.ceil(Math.max(...D.vc, ...D.vr) / 20) * 20 + 10;
lineChart("speed", 230, [{data: D.vr, color: "var(--best)"}, {data: D.vc, color: "var(--lap)"}], 0, vmax,
  [0, 40, 80, 120].filter(v => v < vmax).map(v => [v, v]), {label: "Kecepatan (km/j)"});
const dmax = Math.max(...D.delta.map(Math.abs)) * 1.15 || 1;
const dstep = dmax > 2 ? 1 : dmax > 1 ? 0.5 : 0.25;
const dticks = []; for (let v = -Math.floor(dmax / dstep) * dstep; v <= dmax; v += dstep) dticks.push([v, (v > 0 ? "+" : "") + v.toFixed(2)]);
lineChart("delta", 150, [{data: D.delta, color: "var(--ink)"}], Math.min(-0.1, Math.min(...D.delta) * 1.15), dmax, dticks,
  {zero: true, fill: D.delta, label: "Selisih waktu (s) · + = tertinggal"});
lineChart("thr", 165, [{data: D.tr, color: "var(--best)"}, {data: D.tc, color: "var(--lap)"}], -1.15, 1.15,
  [[-1, "Rem"], [0, "0"], [1, "Gas"]], {xAxis: true, label: "Input gas/rem · sumbu x = jarak dari start (m)"});

// ---- Peta
const map = $("map");
const xs = [...D.xr, ...D.xc], zs = [...D.zr, ...D.zc];
const minX = Math.min(...xs) - 18, maxX = Math.max(...xs) + 18, minZ = Math.min(...zs) - 18, maxZ = Math.max(...zs) + 18;
const MW = map.clientWidth || 420, MH = MW * (maxZ - minZ) / (maxX - minX);
map.setAttribute("height", MH); map.setAttribute("viewBox", `0 0 ${MW} ${MH}`);
const mx = v => (v - minX) / (maxX - minX) * MW, mz = v => MH - (v - minZ) / (maxZ - minZ) * MH;
// Warna divergen: titik tengah abu-abu netral, dipilih terpisah untuk tema terang & gelap.
const DIV = {light: {mid: "#efefef", pos: "#c42f30", neg: "#1b64be"}, dark: {mid: "#383838", pos: "#eb6263", neg: "#338ced"}};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, f) => "rgb(" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * f)).join(",") + ")";
const segs = [];
for (let i = 0; i < n - 1; i++) segs.push(el("line", {x1: mx(D.xr[i]), y1: mz(D.zr[i]), x2: mx(D.xr[i + 1]), y2: mz(D.zr[i + 1]),
  "stroke-width": 7, "stroke-linecap": "round"}, map));
function isDark() { const t = document.documentElement.dataset.theme;
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
function paintMap() { const p = DIV[isDark() ? "dark" : "light"];
  segs.forEach((s, i) => { const f = D.rate[i]; s.setAttribute("stroke", f >= 0 ? mix(p.mid, p.pos, f) : mix(p.mid, p.neg, -f)); }); }
paintMap();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintMap);
el("rect", {x: mx(D.xr[0]) - 5, y: mz(D.zr[0]) - 5, width: 10, height: 10, fill: "var(--ink)"}, map);
el("text", {x: mx(D.xr[0]), y: mz(D.zr[0]) + 20, "text-anchor": "middle"}, map).textContent = "START";
const cx0 = D.xr.reduce((a, b) => a + b) / n, cz0 = D.zr.reduce((a, b) => a + b) / n;
D.zones.forEach(z => { const vx = z.x - cx0, vz = z.z - cz0, k = Math.hypot(vx, vz) || 1;
  el("text", {x: mx(z.x) + vx / k * 16, y: mz(z.z) - vz / k * 16 + 4, "text-anchor": "middle", "font-weight": 600,
    style: "fill:var(--ink)"}, map).textContent = "Z" + z.id; });
const carR = el("circle", {r: 6, fill: "var(--best)", stroke: "var(--surface)", "stroke-width": 2, visibility: "hidden"}, map);
const carC = el("circle", {r: 6, fill: "var(--lap)", stroke: "var(--surface)", "stroke-width": 2, visibility: "hidden"}, map);

// ---- Hover tersinkron
function showAt(i, cx, cy) {
  charts.forEach(c => { const px = c.x(D.d[i]); c.cross.setAttribute("x1", px); c.cross.setAttribute("x2", px);
    c.cross.setAttribute("visibility", "visible");
    c.dots.forEach((dot, j) => { dot.setAttribute("cx", px); dot.setAttribute("cy", c.y(c.series[j].data[i])); dot.setAttribute("visibility", "visible"); }); });
  // Ghost rekor ditaruh di posisinya pada DETIK yang sama (seperti ghost car di game)
  const g = ghostIndex(D.timeC[i]);
  for (const [dot, k, x, z] of [[carR, g, D.xr, D.zr], [carC, i, D.xc, D.zc]]) {
    dot.setAttribute("cx", mx(x[k])); dot.setAttribute("cy", mz(z[k])); dot.setAttribute("visibility", "visible"); }
  const zone = D.zones.find(z => D.d[i] >= z.d0 && D.d[i] <= z.d1);
  const tip = $("tip"), dl = D.delta[i], gap = D.d[g] - D.d[i];
  tip.innerHTML = `<b>${D.d[i].toFixed(0)} m</b>${zone ? " · " + zone.name : ""}<br>
    <span class="sw" style="background:var(--lap)"></span>Lap ini: <b>${D.vc[i].toFixed(0)} km/j</b><br>
    <span class="sw" style="background:var(--best)"></span>Rekor: <b>${D.vr[i].toFixed(0)} km/j</b><br>
    Selisih: <b>${dl >= 0 ? "+" : ""}${dl.toFixed(2)} s</b> ${dl > 0 ? "(tertinggal)" : "(unggul)"}<br>
    Ghost rekor: <b>${Math.abs(gap).toFixed(0)} m ${gap >= 0 ? "di depan" : "di belakang"}</b>`;
  tip.style.display = "block";
  if (cx !== undefined) { const tw = tip.offsetWidth; tip.style.left = (cx + 16 + tw > innerWidth ? cx - tw - 16 : cx + 16) + "px";
    tip.style.top = (cy + 12) + "px"; }
}
function hide() { charts.forEach(c => { c.cross.setAttribute("visibility", "hidden"); c.dots.forEach(d => d.setAttribute("visibility", "hidden")); });
  carR.setAttribute("visibility", "hidden"); carC.setAttribute("visibility", "hidden"); $("tip").style.display = "none"; }

// ---- Tabel zona
$("ztable").innerHTML = D.zones.map(z => `<tr data-d="${(z.d0 + z.d1) / 2}">
  <td><b>Z${z.id}</b> ${z.name}</td>
  <td>${z.lost > 0.02 ? "−" + z.lost.toFixed(2) + " s" : z.lost < -0.02 ? "+" + (-z.lost).toFixed(2) + " s" : "sama"}</td>
  <td>${z.brake === null ? "–" : Math.abs(z.brake) < 3 ? "sama" : Math.abs(z.brake).toFixed(0) + " m " + (z.brake < 0 ? "lebih awal" : "lebih telat")}</td>
  <td>${z.vmin[0]} / ${z.vmin[1]}</td><td>${z.vexit[0]} / ${z.vexit[1]}</td>
  <td>${z.tips.length ? z.tips.join("; ") : "–"}</td></tr>`).join("");
document.querySelectorAll("#ztable tr").forEach(tr => tr.addEventListener("click", () => {
  const i = nearest(+tr.dataset.d); const r = $("speed").getBoundingClientRect();
  showAt(i, r.left + charts[0].x(D.d[i]), r.top + 30); $("speed").scrollIntoView({behavior: "smooth", block: "center"}); }));

// ---- Tema
$("theme").addEventListener("click", () => { document.documentElement.dataset.theme = isDark() ? "light" : "dark"; paintMap(); });
if (location.hash === "#terang" || location.hash === "#gelap") {   // mis. dashboard.html#terang
  document.documentElement.dataset.theme = location.hash === "#terang" ? "light" : "dark"; paintMap(); }
</script></body></html>
"""


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Dashboard telemetri interaktif (HTML)")
    ap.add_argument("lap", nargs="?")
    ap.add_argument("pembanding", nargs="?")
    ap.add_argument("--folder")
    ap.add_argument("--out", default="laporan")
    ap.add_argument("--buka", action="store_true", help="langsung buka di browser")
    ap.add_argument("--nama", help="nama file output (default: dashboard_<nama lap>.html)")
    ap.add_argument("--catatan", default="", help="kalimat pengantar di atas dashboard (mis. untuk demo web)")
    args = ap.parse_args()

    folder = T.find_folder(args.folder)
    if args.lap:
        cur_path = Path(args.lap)
    else:
        hist = sorted((folder / "riwayat").glob("lap_*.json"), key=lambda p: p.stat().st_mtime)
        if not hist:
            sys.exit(f"Belum ada rekaman lap di {folder / 'riwayat'}.")
        cur_path = hist[-1]
    ref_path = Path(args.pembanding) if args.pembanding else next(folder.glob("terbaik_*.json"), None)
    if ref_path is None:
        sys.exit(f"Belum ada rekor di {folder}")

    payload = build_payload(T.load_lap(cur_path), T.load_lap(ref_path))
    html = HTML.replace("__DATA__", json.dumps(payload, ensure_ascii=False)).replace("__TITLE__", cur_path.stem)
    catatan = f'<p class="sub">{html_escape(args.catatan)}</p>' if args.catatan else ""
    html = html.replace("__CATATAN__", catatan)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    path = (out / (args.nama or f"dashboard_{cur_path.stem}.html")).resolve()
    path.write_text(html, encoding="utf-8")
    print(f"Dashboard: {path}  ({path.stat().st_size / 1024:.0f} KB)")
    if args.buka:
        webbrowser.open(path.as_uri())


if __name__ == "__main__":
    main()
