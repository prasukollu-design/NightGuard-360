/**
 * NightGuard 360 — Clean Application Controller
 */

class CabinAlarmAudio {
  constructor() {
    this.ctx = null;
    this.muted = true;
    this.lastBeep = 0;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted && !this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.muted;
  }

  trigger(level) {
    if (this.muted || level === "SAFE") return;
    const now = performance.now();
    const gap = level === "WAITING" ? 650 : 1100;
    if (now - this.lastBeep < gap) return;
    this.lastBeep = now;

    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(level === "WAITING" ? 840 : 580, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.15);
    } catch (_) {}
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const alarmAudio = new CabinAlarmAudio();
  const riskMap = new RiskMapController();
  let livePingCount = 0;

  function showToast(msg, tone = "info") {
    const el = document.getElementById("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.className = `fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl border backdrop-blur-xl transition-all ${
      tone === "alert"
        ? "bg-[#2a0f18]/90 border-rose-400/50 text-rose-100"
        : "bg-[#0d1424]/95 border-sky-300/40 text-sky-100"
    }`;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add("hidden"), 3400);
  }

  function renderHardwareSpec(partKey) {
    const spec = window.NIGHTGUARD_DATA.hardwareComponents[partKey];
    if (!spec) return;
    document.getElementById("hw-spec-title").textContent = spec.title;
    document.getElementById("hw-spec-cat").textContent = spec.category;
    document.getElementById("hw-spec-cost").textContent = spec.costINR;
    document.getElementById("hw-spec-desc").textContent = spec.spec;

    document.querySelectorAll(".hw-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.part === partKey);
    });
  }

  function updateSimHud(t) {
    const pill = document.getElementById("hud-state-pill");
    const dot = document.getElementById("hud-state-dot");
    const stateEl = document.getElementById("hud-drive-state");
    const sensorEl = document.getElementById("hud-sensor-mode");
    const speedEl = document.getElementById("hud-speed");
    const visEl = document.getElementById("hud-vis-score");

    if (!pill) return;
    pill.classList.remove("hud-pill-safe", "hud-pill-caution", "hud-pill-waiting");
    dot.classList.remove("dot-safe", "dot-caution", "dot-waiting");

    if (t.driveState === "WAITING") {
      pill.classList.add("hud-pill-waiting");
      dot.classList.add("dot-waiting");
      stateEl.textContent = `Stopped & Waiting — Letting ${t.obstacleLabel || "Obstacle"} Pass (${t.obstacleDistM || 8}m)`;
      alarmAudio.trigger("WAITING");
    } else if (t.driveState === "SLOWING") {
      pill.classList.add("hud-pill-caution");
      dot.classList.add("dot-caution");
      stateEl.textContent = `Slowing Down — ${t.obstacleLabel || "Obstacle"} Detected (${t.obstacleDistM || 20}m)`;
      alarmAudio.trigger("CAUTION");
    } else if (t.driveState === "RESUMING") {
      pill.classList.add("hud-pill-safe");
      dot.classList.add("dot-safe");
      stateEl.textContent = "Path Clear — Resuming Speed";
    } else {
      pill.classList.add("hud-pill-safe");
      dot.classList.add("dot-safe");
      stateEl.textContent = "Cruising — Path Clear";
    }

    sensorEl.textContent = t.activeModeLabel;
    sensorEl.className = t.thermalActive
      ? "text-[11px] font-medium text-amber-200 mt-0.5"
      : "text-[11px] font-medium text-sky-200 mt-0.5";

    speedEl.innerHTML = `${t.speedKmh} <span class="text-[10px] font-normal text-slate-400">km/h</span>`;
    visEl.textContent = `${t.visibilityScore}%`;
  }

  // 1. Initialize 3D Visualizer
  const viz3d = new NightGuard3DVisualizer("three-viewport", {
    onHardwareSelect: (partKey) => {
      renderHardwareSpec(partKey);
      showToast(`Selected: ${window.NIGHTGUARD_DATA.hardwareComponents[partKey].title}`);
    },
    onAutoHazardDetected: (evt) => {
      const logged = riskMap.addLiveHazard(evt);
      livePingCount++;
      const badge = document.getElementById("live-ping-counter");
      if (badge) badge.textContent = `${livePingCount} Live Pings`;
      showToast(`Logged ${logged.id} (${evt.type}) to Visibility-Risk Map`, "alert");
    },
    onTelemetry: (t) => {
      if (t.viewMode === "simulation") updateSimHud(t);
    }
  });

  // 2. Initialize Live Webcam / Dashcam CV Analyzer
  const cvEngine = new LiveDashcamCV({
    onUpdate: (m) => {
      const visEl = document.getElementById("cv-vis");
      if (!visEl) return;
      visEl.textContent = `${m.visibilityScore}/100`;
      document.getElementById("cv-glare").textContent = `${m.glarePct}%`;
      document.getElementById("cv-fog").textContent = `${m.fogRisk}%`;
      const badge = document.getElementById("cv-mode-badge");
      badge.textContent = m.activeMode;
      badge.className = m.sensorSwitched
        ? "px-2.5 py-1 rounded-lg text-xs font-semibold text-center bg-amber-300/20 text-amber-200 border border-amber-300/40"
        : "px-2.5 py-1 rounded-lg text-xs font-semibold text-center bg-sky-300/15 text-sky-200";
      document.getElementById("cv-reason").textContent = m.triggerReason;
    }
  });

  // 3. Clean 3-Tab Navigation
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      tabPanels.forEach((p) => p.classList.toggle("hidden", p.id !== target));

      if (target === "tab-3d") setTimeout(() => viz3d.resize(), 60);
      if (target === "tab-cv" && !cvEngine.running) cvEngine.startSyntheticDashcam();
      if (target === "tab-map") riskMap.initMap();
    });
  });

  // 4. 3D Mode Toggle (Simulation vs. Retrofit Hardware)
  const btnModeSim = document.getElementById("btn-3d-sim");
  const btnModeHw = document.getElementById("btn-3d-hw");
  const simControls = document.getElementById("sim-controls-panel");
  const hwControls = document.getElementById("hw-controls-panel");
  const simHud = document.getElementById("sim-hud-overlay");
  const spawnBtn = document.getElementById("btn-spawn-hazard");

  btnModeSim.addEventListener("click", () => {
    viz3d.setViewMode("simulation");
    btnModeSim.classList.add("active");
    btnModeHw.classList.remove("active");
    simControls.classList.remove("hidden");
    hwControls.classList.add("hidden");
    simHud.classList.remove("hidden");
    spawnBtn.classList.remove("hidden");
  });

  btnModeHw.addEventListener("click", () => {
    viz3d.setViewMode("hardware");
    btnModeHw.classList.add("active");
    btnModeSim.classList.remove("active");
    hwControls.classList.remove("hidden");
    simControls.classList.add("hidden");
    simHud.classList.add("hidden");
    spawnBtn.classList.add("hidden");
    renderHardwareSpec("thermal_cam");
  });

  // 5. Vehicle Selector (Car / Truck / Vande Bharat)
  document.querySelectorAll(".vehicle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.vehicle;
      document.querySelectorAll(".vehicle-btn").forEach((b) => b.classList.toggle("active", b === btn));
      viz3d.setVehicleMode(mode);
      cvEngine.setVehicleMode(mode);
      const prof = window.NIGHTGUARD_DATA.vehicleProfiles[mode];
      document.getElementById("active-profile-power").textContent = prof.powerSupply.split("/")[0].trim() + " Plug";
      document.getElementById("active-profile-range").textContent = `${prof.warningDistM}m Alert Zone`;
      showToast(`Vehicle: ${prof.name}`);
    });
  });

  // 6. Environment Sliders & Scenarios
  const sDark = document.getElementById("slider-darkness");
  const sFog = document.getElementById("slider-fog");
  const sGlare = document.getElementById("slider-glare");

  function syncSliders() {
    document.getElementById("val-darkness").textContent = `${sDark.value}%`;
    document.getElementById("val-fog").textContent = `${sFog.value}%`;
    document.getElementById("val-glare").textContent = `${sGlare.value}%`;
    viz3d.setEnvironment({
      darkness: Number(sDark.value),
      fogDensity: Number(sFog.value),
      glareLevel: Number(sGlare.value)
    });
  }
  [sDark, sFog, sGlare].forEach((s) => s.addEventListener("input", syncSliders));
  syncSliders();

  document.getElementById("preset-clear").addEventListener("click", () => {
    sDark.value = 16; sFog.value = 8; sGlare.value = 5; syncSliders();
    viz3d.setSensorOverride("auto");
    showToast("Clear Road — Standard RGB Active");
  });
  document.getElementById("preset-delhi").addEventListener("click", () => {
    sDark.value = 76; sFog.value = 90; sGlare.value = 40; syncSliders();
    document.querySelector('.vehicle-btn[data-vehicle="car"]').click();
    viz3d.setSensorOverride("auto");
    showToast("Delhi Smog — Auto-switched to 77 GHz Radar + Thermal");
  });
  document.getElementById("preset-glare").addEventListener("click", () => {
    sDark.value = 86; sFog.value = 25; sGlare.value = 92; syncSliders();
    document.querySelector('.vehicle-btn[data-vehicle="truck"]').click();
    viz3d.setSensorOverride("auto");
    showToast("High-Beam Glare — Anti-Glare Thermal Engaged");
  });
  document.getElementById("preset-rail").addEventListener("click", () => {
    sDark.value = 84; sFog.value = 94; sGlare.value = 10; syncSliders();
    document.querySelector('.vehicle-btn[data-vehicle="train"]').click();
    viz3d.setSensorOverride("auto");
    showToast("Vande Bharat Fog — Long-Range Rail Radar Active");
  });

  document.querySelectorAll(".sensor-override-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".sensor-override-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      viz3d.setSensorOverride(btn.dataset.mode);
    });
  });

  spawnBtn.addEventListener("click", () => {
    const who = viz3d.triggerObstacleCrossing();
    showToast(`${who} crossing ahead — watch vehicle slow down & wait!`, "alert");
  });

  document.getElementById("btn-reset-cam").addEventListener("click", () => viz3d.resetCamera());

  // Hardware Explorer Events
  const sExplode = document.getElementById("slider-explode");
  sExplode.addEventListener("input", () => {
    document.getElementById("val-explode").textContent = `${sExplode.value}%`;
    viz3d.setExplodeFactor(Number(sExplode.value) / 100);
  });
  document.getElementById("toggle-fov").addEventListener("change", (e) => viz3d.setShowFovCones(e.target.checked));
  document.getElementById("btn-hw-alarm-test").addEventListener("click", (e) => {
    const active = viz3d.toggleHardwareAlarmTest();
    e.target.textContent = active ? "Stop LED Test" : "Test Caution LED";
    if (active) alarmAudio.trigger("WAITING");
  });
  document.querySelectorAll(".hw-chip").forEach((btn) => {
    btn.addEventListener("click", () => renderHardwareSpec(btn.dataset.part));
  });

  // Live Camera Controls
  document.getElementById("btn-start-webcam").addEventListener("click", async () => {
    const res = await cvEngine.startWebcam();
    showToast(res.ok ? "Webcam active! Cover lens or shine a flashlight to test." : "Camera unavailable — running Demo Night Feed.");
  });
  document.getElementById("btn-start-synth").addEventListener("click", () => {
    cvEngine.startSyntheticDashcam();
    showToast("Demo Night Feed active");
  });
  document.getElementById("btn-cv-glare").addEventListener("click", (e) => {
    cvEngine.forceGlareDemo = !cvEngine.forceGlareDemo;
    e.target.classList.toggle("active", cvEngine.forceGlareDemo);
  });
  document.getElementById("btn-cv-fog").addEventListener("click", (e) => {
    cvEngine.forceFogDemo = !cvEngine.forceFogDemo;
    e.target.classList.toggle("active", cvEngine.forceFogDemo);
  });
  document.getElementById("btn-cv-log-map").addEventListener("click", () => {
    const m = cvEngine.lastMetrics || { visibilityScore: 22, activeMode: "Thermal + Radar" };
    const logged = riskMap.addLiveHazard({
      type: m.glarePct > 8 ? "High-Beam Glare (Live Camera)" : "Low-Visibility Hazard (Live Camera)",
      visibilityScore: m.visibilityScore,
      sensorMode: m.activeMode,
      vehicle: "Live Camera Unit"
    });
    livePingCount++;
    document.getElementById("live-ping-counter").textContent = `${livePingCount} Live Pings`;
    showToast(`Pinned ${logged.id} to Risk Map!`, "alert");
  });

  // Map & Authority CSV
  document.getElementById("corridor-select").addEventListener("change", (e) => riskMap.renderCorridor(e.target.value));
  document.querySelectorAll(".route-pref-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".route-pref-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      riskMap.setRoutePreference(btn.dataset.pref);
    });
  });
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    riskMap.exportAuthorityCSV();
    showToast("Exported Authority CSV Report");
  });

  // Audio Toggle
  document.getElementById("btn-toggle-audio").addEventListener("click", (e) => {
    const muted = alarmAudio.toggleMute();
    e.target.textContent = muted ? "Sound: Off" : "Sound: On";
    e.target.classList.toggle("border-amber-300/50", !muted);
    e.target.classList.toggle("text-amber-200", !muted);
  });

  // Check FastAPI backend status
  fetch("/api/health")
    .then((r) => r.json())
    .then((d) => {
      const pill = document.getElementById("backend-status-pill");
      if (pill && d.status === "online") {
        pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-300"></span> FastAPI Online`;
      }
    })
    .catch(() => {});

  riskMap.renderInfrastructureTable();
});
