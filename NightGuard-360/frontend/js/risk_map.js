/**
 * NightGuard 360 — Dynamic Visibility-Risk Map & Authority Action Engine
 */

class RiskMapController {
  constructor() {
    this.map = null;
    this.currentCorridorId = "hyderabad_nh44";
    this.routePreference = "both";
    this.layerGroup = null;
    this.corridors = JSON.parse(JSON.stringify(window.NIGHTGUARD_DATA.corridors));
  }

  initMap() {
    if (this.map) {
      setTimeout(() => this.map.invalidateSize(), 150);
      return;
    }
    const c = this.corridors[this.currentCorridorId];
    this.map = L.map("risk-map", { zoomControl: true }).setView(c.center, c.zoom);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO | NightGuard 360",
      maxZoom: 19
    }).addTo(this.map);

    this.layerGroup = L.layerGroup().addTo(this.map);
    this.renderCorridor(this.currentCorridorId);
  }

  renderCorridor(corridorId) {
    this.currentCorridorId = corridorId;
    const c = this.corridors[corridorId];
    if (!c) return;

    if (this.map && this.layerGroup) {
      this.layerGroup.clearLayers();
      this.map.setView(c.center, c.zoom);

      if (this.routePreference === "both" || this.routePreference === "fastest") {
        L.polyline(c.fastest_route.coords, {
          color: "#fb7185",
          weight: 4.5,
          opacity: 0.78,
          dashArray: "9, 8"
        })
          .bindPopup(`<b>${c.fastest_route.name}</b><br/>ETA: ${c.fastest_route.eta_min} min | Safety: <b style="color:#fda4af">${c.fastest_route.safety_score}/100</b>`)
          .addTo(this.layerGroup);
      }

      if (this.routePreference === "both" || this.routePreference === "safest") {
        L.polyline(c.safest_route.coords, {
          color: "#6ee7b7",
          weight: 5.5,
          opacity: 0.92
        })
          .bindPopup(`<b>${c.safest_route.name}</b><br/>ETA: ${c.safest_route.eta_min} min | Safety: <b style="color:#6ee7b7">${c.safest_route.safety_score}/100</b>`)
          .addTo(this.layerGroup);
      }

      c.hazards.forEach((h) => {
        const color = h.severity === "Critical" ? "#fb7185" : h.severity === "High" ? "#fcd34d" : "#7dd3fc";

        L.circle([h.lat, h.lng], {
          radius: corridorId === "vande_bharat_rail" ? 3600 : 720,
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 1
        }).addTo(this.layerGroup);

        L.circleMarker([h.lat, h.lng], {
          radius: h.isLive ? 9.5 : 7,
          color: "#ffffff",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95
        })
          .bindPopup(`
            <div style="min-width:200px;font-size:12px;line-height:1.45;">
              <div style="font-weight:700;color:${color};margin-bottom:4px;">${h.id} — ${h.type}</div>
              <div><b>Severity:</b> ${h.severity} | <b>Visibility:</b> ${h.visibility_score}%</div>
              <div><b>Sensors:</b> ${h.sensor_mode}</div>
              <div style="margin-top:6px;padding:6px;border-radius:8px;background:rgba(110,231,183,0.12);border:1px solid rgba(110,231,183,0.3);color:#a7f3d0;">
                <b>Fix:</b> ${h.fix}
              </div>
            </div>
          `)
          .addTo(this.layerGroup);
      });
    }

    this._updateRouteCards(c);
    this.renderInfrastructureTable();
  }

  setRoutePreference(pref) {
    this.routePreference = pref;
    this.renderCorridor(this.currentCorridorId);
  }

  addLiveHazard(payload) {
    const c = this.corridors[this.currentCorridorId];
    const anchor = c.fastest_route.coords[Math.floor(Math.random() * c.fastest_route.coords.length)];
    const jitter = this.currentCorridorId === "vande_bharat_rail" ? 0.04 : 0.008;
    const newHazard = {
      id: `LIVE-${Math.floor(100 + Math.random() * 899)}`,
      lat: Number((anchor[0] + (Math.random() - 0.5) * jitter).toFixed(4)),
      lng: Number((anchor[1] + (Math.random() - 0.5) * jitter).toFixed(4)),
      type: payload.type || "Low-Visibility Obstacle",
      severity: "Critical",
      visibility_score: payload.visibilityScore || 24,
      sensor_mode: payload.sensorMode || "Thermal + 77 GHz Radar",
      vehicle: payload.vehicle || "Retrofit Unit",
      reports: 1,
      note: "Auto-logged while yielding for obstacle in low visibility.",
      fix: "Inspect lighting & install smart warning beacon",
      isLive: true
    };
    c.hazards.unshift(newHazard);
    this.renderCorridor(this.currentCorridorId);

    fetch("/api/hazards/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        corridor_id: this.currentCorridorId,
        lat: newHazard.lat,
        lng: newHazard.lng,
        type: newHazard.type,
        severity: newHazard.severity,
        visibility_score: newHazard.visibility_score,
        sensor_mode: newHazard.sensor_mode,
        vehicle: newHazard.vehicle,
        note: newHazard.note,
        fix: newHazard.fix
      })
    }).catch(() => {});

    return newHazard;
  }

  _updateRouteCards(c) {
    const f = c.fastest_route;
    const s = c.safest_route;
    const el = document.getElementById("route-comparison-cards");
    if (!el) return;
    el.innerHTML = `
      <div class="glass-soft p-3.5 border-l-4 border-rose-400">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-semibold text-rose-300">Fastest Route (Higher Risk)</span>
          <span class="px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-400/15 text-rose-200">${f.safety_score}/100</span>
        </div>
        <div class="text-xs font-semibold text-white mt-1">${f.name}</div>
        <div class="text-[11px] text-slate-400 mt-1">${f.eta_min} min • ${f.distance_km} km • ${f.hazards_count} hazards</div>
      </div>
      <div class="glass-soft p-3.5 border-l-4 border-emerald-300">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-semibold text-emerald-200">Recommended Safe Route</span>
          <span class="px-2 py-0.5 text-[11px] font-bold rounded-md bg-emerald-300/15 text-emerald-200">${s.safety_score}/100</span>
        </div>
        <div class="text-xs font-semibold text-white mt-1">${s.name}</div>
        <div class="text-[11px] text-slate-400 mt-1">${s.eta_min} min (+${s.eta_min - f.eta_min}m) • ${s.distance_km} km • Avoids ${Math.max(1, f.hazards_count - s.hazards_count)} dark zones</div>
      </div>
    `;
  }

  getAllInfrastructureItems() {
    const sevWeight = { Critical: 3, High: 2, Medium: 1 };
    const rows = [];
    Object.values(this.corridors).forEach((c) => {
      c.hazards.forEach((h) => {
        const priority = Math.min(100, Math.round((sevWeight[h.severity] || 1) * 24 + (100 - h.visibility_score) * 0.35 + Math.min(25, h.reports)));
        rows.push({
          id: h.id,
          corridor: c.name.split("—")[0].trim(),
          type: h.type,
          severity: h.severity,
          visibility: h.visibility_score,
          reports: h.reports,
          priority,
          fix: h.fix,
          isLive: !!h.isLive
        });
      });
    });
    rows.sort((a, b) => b.priority - a.priority);
    return rows;
  }

  renderInfrastructureTable() {
    const tbody = document.getElementById("infra-table-body");
    if (!tbody) return;
    const rows = this.getAllInfrastructureItems().slice(0, 10);
    tbody.innerHTML = rows.map((r) => {
      const badge = r.severity === "Critical"
        ? "bg-rose-400/15 text-rose-200 border border-rose-300/30"
        : r.severity === "High"
        ? "bg-amber-300/15 text-amber-200 border border-amber-300/30"
        : "bg-sky-300/15 text-sky-200 border border-sky-300/30";
      return `
        <tr class="border-b border-white/5 hover:bg-white/[0.03] transition">
          <td class="py-2.5 px-3 font-mono text-xs ${r.isLive ? "text-emerald-200 font-bold" : "text-slate-300"}">${r.id}</td>
          <td class="py-2.5 px-3 text-xs text-slate-300">${r.corridor}</td>
          <td class="py-2.5 px-3 text-xs font-medium text-white">${r.type}</td>
          <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge}">${r.severity}</span></td>
          <td class="py-2.5 px-3 text-xs text-sky-200">${r.fix}</td>
        </tr>
      `;
    }).join("");
  }

  exportAuthorityCSV() {
    const rows = this.getAllInfrastructureItems();
    const header = ["ID", "Corridor", "Hazard_Type", "Severity", "Visibility_Score", "Priority_Score", "Recommended_Fix"];
    const lines = [header.join(",")].concat(
      rows.map((r) => [r.id, `"${r.corridor}"`, `"${r.type}"`, r.severity, r.visibility, r.priority, `"${r.fix}"`].join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NightGuard360_Infrastructure_Queue.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
}

window.RiskMapController = RiskMapController;
