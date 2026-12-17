/**
 * NightGuard-360 — Live Dashcam & Real Webcam Computer Vision Analyzer
 * Runs real-time frame analysis in HTML5 Canvas (zero backend required!) so the
 * live phone-flashlight glare demo & hand-cover darkness auto-switch demo work
 * instantaneously on any laptop — plus optional Python OpenCV WebSocket sync.
 */

class LiveDashcamCV {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.video = document.getElementById("cv-video");
    this.rgbCanvas = document.getElementById("cv-rgb-canvas");
    this.thermalCanvas = document.getElementById("cv-thermal-canvas");
    this.radarCanvas = document.getElementById("cv-radar-canvas");

    this.rgbCtx = this.rgbCanvas ? this.rgbCanvas.getContext("2d", { willReadFrequently: true }) : null;
    this.thermalCtx = this.thermalCanvas ? this.thermalCanvas.getContext("2d") : null;
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext("2d") : null;

    this.running = false;
    this.usingWebcam = false;
    this.stream = null;
    this.prevLuma = null;
    this.radarAngle = 0;
    this.simTick = 0;
    this.forceGlareDemo = false;
    this.forceFogDemo = false;
    this.vehicleMode = "car";
    this.lastMetrics = null;

    this.ironbowLUT = this._buildIronbowLUT();
  }

  _buildIronbowLUT() {
    // 256-entry FLIR Ironbow palette [R, G, B]
    const stops = [
      [0, [10, 4, 38]],
      [52, [66, 10, 104]],
      [115, [147, 38, 103]],
      [172, [221, 81, 58]],
      [220, [252, 165, 10]],
      [255, [252, 255, 196]]
    ];
    const lut = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      let s0 = stops[0], s1 = stops[stops.length - 1];
      for (let k = 0; k < stops.length - 1; k++) {
        if (i >= stops[k][0] && i <= stops[k + 1][0]) {
          s0 = stops[k];
          s1 = stops[k + 1];
          break;
        }
      }
      const t = s1[0] === s0[0] ? 0 : (i - s0[0]) / (s1[0] - s0[0]);
      lut[i * 3] = Math.round(s0[1][0] + t * (s1[1][0] - s0[1][0]));
      lut[i * 3 + 1] = Math.round(s0[1][1] + t * (s1[1][1] - s0[1][1]));
      lut[i * 3 + 2] = Math.round(s0[1][2] + t * (s1[1][2] - s0[1][2]));
    }
    return lut;
  }

  setVehicleMode(mode) {
    this.vehicleMode = mode;
  }

  async startWebcam() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 270 }, audio: false });
      this.video.srcObject = this.stream;
      await this.video.play();
      this.usingWebcam = true;
      this.running = true;
      this._loop();
      return { ok: true, mode: "webcam" };
    } catch (err) {
      this.usingWebcam = false;
      this.running = true;
      this._loop();
      return { ok: false, mode: "synthetic", error: err.message };
    }
  }

  startSyntheticDashcam() {
    this.stopWebcamStreamOnly();
    this.usingWebcam = false;
    if (!this.running) {
      this.running = true;
      this._loop();
    }
  }

  stopWebcamStreamOnly() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }

  stop() {
    this.running = false;
    this.stopWebcamStreamOnly();
  }

  _drawSyntheticNightRoad(ctx, w, h) {
    this.simTick += 0.04;
    // Night road sky & smog
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, this.forceFogDemo ? "#263142" : "#060b18");
    grad.addColorStop(0.52, this.forceFogDemo ? "#475569" : "#0f172a");
    grad.addColorStop(1, "#111827");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Road perspective trapezoid
    ctx.fillStyle = "#1a202c";
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.52);
    ctx.lineTo(w * 0.64, h * 0.52);
    ctx.lineTo(w * 0.98, h);
    ctx.lineTo(w * 0.02, h);
    ctx.closePath();
    ctx.fill();

    // Moving lane dashes
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    const offset = (this.simTick * 40) % 40;
    for (let y = h * 0.54 + offset * 0.4; y < h; y += 34) {
      const p = (y - h * 0.52) / (h * 0.48);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y);
      ctx.lineTo(w * 0.5, y + 12 * p + 4);
      ctx.stroke();
    }

    // Moving dark pedestrian / animal silhouette crossing in low light
    const pedX = w * 0.52 + Math.sin(this.simTick * 0.7) * (w * 0.18);
    const pedY = h * 0.63;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(pedX - 10, pedY, 20, 44);
    ctx.beginPath();
    ctx.arc(pedX, pedY - 8, 9, 0, Math.PI * 2);
    ctx.fill();

    // Optional oncoming high-beam glare blast
    if (this.forceGlareDemo || Math.sin(this.simTick * 0.45) > 0.62) {
      const gx = w * 0.37;
      const gy = h * 0.57;
      const rad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 88);
      rad.addColorStop(0, "rgba(255,255,255,0.98)");
      rad.addColorStop(0.25, "rgba(224,242,254,0.85)");
      rad.addColorStop(1, "rgba(224,242,254,0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    }

    // Optional dense Delhi smog veil
    if (this.forceFogDemo) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.44)";
      ctx.fillRect(0, 0, w, h);
    }

    return [{ label: "Pedestrian / Obstacle", x: pedX - 18, y: pedY - 20, w: 36, h: 68, distM: Math.round(18 + (1 - Math.abs(Math.sin(this.simTick * 0.7))) * 28) }];
  }

  _loop() {
    if (!this.running) return;
    requestAnimationFrame(() => this._loop());
    if (!this.rgbCtx || !this.thermalCtx) return;

    const w = this.rgbCanvas.width;
    const h = this.rgbCanvas.height;
    let syntheticObjects = [];

    if (this.usingWebcam && this.video.readyState >= 2) {
      this.rgbCtx.drawImage(this.video, 0, 0, w, h);
    } else {
      syntheticObjects = this._drawSyntheticNightRoad(this.rgbCtx, w, h);
    }

    const frame = this.rgbCtx.getImageData(0, 0, w, h);
    const data = frame.data;
    const totalPixels = w * h;

    let sumLuma = 0;
    let sumSq = 0;
    let glareCount = 0;
    const curLuma = new Uint8Array(totalPixels);

    // Motion grid (8x5) for lightweight obstacle bounding box on webcam
    const cols = 8, rows = 5;
    const cellMotion = new Int32Array(cols * rows);

    // Thermal output buffer
    const thermalImg = this.thermalCtx.createImageData(w, h);
    const tData = thermalImg.data;

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const y = (0.299 * r + 0.587 * g + 0.114 * b) | 0;
      curLuma[p] = y;
      sumLuma += y;
      sumSq += y * y;
      if (y >= 234) glareCount++;

      // Motion detection against previous frame
      let motionBoost = 0;
      if (this.prevLuma) {
        const diff = Math.abs(y - this.prevLuma[p]);
        if (diff > 28) {
          motionBoost = 75;
          const cx = ((p % w) / w * cols) | 0;
          const cy = (((p / w) | 0) / h * rows) | 0;
          cellMotion[cy * cols + cx]++;
        }
      }

      // Thermal Ironbow false-color synthesis (emphasizes warm/skin/moving regions & cuts glare)
      const skinBoost = (r > 95 && r > g * 1.12 && r > b * 1.18) ? 70 : 0;
      let heatIdx = Math.min(255, Math.max(0, Math.round(y * 0.72 + skinBoost + motionBoost)));
      // Glare suppression in LWIR thermal spectrum
      if (y >= 235) heatIdx = 95;
      tData[i] = this.ironbowLUT[heatIdx * 3];
      tData[i + 1] = this.ironbowLUT[heatIdx * 3 + 1];
      tData[i + 2] = this.ironbowLUT[heatIdx * 3 + 2];
      tData[i + 3] = 255;
    }

    this.prevLuma = curLuma;
    this.thermalCtx.putImageData(thermalImg, 0, 0);

    // Compute visibility metrics
    const meanLuma = sumLuma / totalPixels;
    const variance = Math.max(0, sumSq / totalPixels - meanLuma * meanLuma);
    const contrast = Math.sqrt(variance);
    const glarePct = (glareCount / totalPixels) * 100;

    const darknessRisk = Math.max(0, Math.min(100, (98 - meanLuma) * 1.32));
    const glareRisk = Math.max(0, Math.min(100, glarePct * 4.5));
    const fogRisk = Math.max(0, Math.min(100, (54 - contrast) * 1.95));
    const visibilityScore = Math.max(4, Math.round(100 - Math.min(100, 0.42 * darknessRisk + 0.34 * glareRisk + 0.24 * fogRisk)));

    let activeMode = "RGB OPTICAL STANDARD";
    let triggerReason = "Clear ambient visibility";
    let sensorSwitched = false;

    if (glarePct >= 8.5) {
      activeMode = "THERMAL + RADAR (ANTI-GLARE)";
      triggerReason = "High-beam glare spike detected!";
      sensorSwitched = true;
    } else if (fogRisk >= 52) {
      activeMode = "77GHz RADAR PRIMARY + THERMAL";
      triggerReason = "Dense fog / smog contrast drop";
      sensorSwitched = true;
    } else if (visibilityScore < 58 || meanLuma < 56) {
      activeMode = "LWIR THERMAL + 77GHz RADAR";
      triggerReason = "Low-light darkness threshold breached";
      sensorSwitched = true;
    }

    // Collect obstacles (webcam motion blobs OR synthetic moving pedestrian)
    const profile = window.NIGHTGUARD_DATA.vehicleProfiles[this.vehicleMode];
    let detected = [...syntheticObjects];
    if (this.usingWebcam) {
      let bestCell = -1, bestScore = 110;
      for (let c = 0; c < cellMotion.length; c++) {
        if (cellMotion[c] > bestScore) {
          bestScore = cellMotion[c];
          bestCell = c;
        }
      }
      if (bestCell >= 0) {
        const cx = bestCell % cols;
        const cy = (bestCell / cols) | 0;
        const estDist = Math.max(6, Math.round(profile.warningDistM * (0.28 + (1 - cy / rows) * 0.72)));
        detected.push({
          label: "Warm Moving Object",
          x: (cx / cols) * w,
          y: (cy / rows) * h,
          w: w / cols * 1.4,
          h: h / rows * 1.6,
          distM: estDist
        });
      }
    }

    // Draw bounding boxes on Thermal canvas
    detected.forEach((obj) => {
      const isCrit = obj.distM <= profile.criticalDistM;
      this.thermalCtx.strokeStyle = isCrit ? "#ef4444" : "#fbbf24";
      this.thermalCtx.lineWidth = 2.5;
      this.thermalCtx.strokeRect(obj.x, obj.y, obj.w, obj.h);
      this.thermalCtx.fillStyle = isCrit ? "rgba(239,68,68,0.88)" : "rgba(245,158,11,0.88)";
      this.thermalCtx.fillRect(obj.x, Math.max(0, obj.y - 18), 148, 18);
      this.thermalCtx.fillStyle = "#ffffff";
      this.thermalCtx.font = "bold 10px monospace";
      this.thermalCtx.fillText(`${obj.label} | ${obj.distM}m`, obj.x + 4, Math.max(12, obj.y - 5));
    });

    // Draw HUD badge on Thermal canvas
    this.thermalCtx.fillStyle = sensorSwitched ? "rgba(239,68,68,0.82)" : "rgba(15,23,42,0.75)";
    this.thermalCtx.fillRect(8, 8, 220, 22);
    this.thermalCtx.fillStyle = "#ffffff";
    this.thermalCtx.font = "bold 11px monospace";
    this.thermalCtx.fillText(sensorSwitched ? `ACTIVE: ${activeMode}` : "STANDBY: LWIR THERMAL PREVIEW", 14, 23);

    // Draw Radar PPI Scope
    this._drawRadarScope(detected, profile, sensorSwitched);

    const nearest = detected.length ? detected[0] : null;
    let alarmLevel = "SAFE";
    if (nearest && sensorSwitched && nearest.distM <= profile.criticalDistM) alarmLevel = "CRITICAL";
    else if (nearest && sensorSwitched && nearest.distM <= profile.warningDistM) alarmLevel = "CAUTION";

    this.lastMetrics = {
      meanLuma: Math.round(meanLuma),
      glarePct: glarePct.toFixed(1),
      contrast: Math.round(contrast),
      fogRisk: Math.round(fogRisk),
      visibilityScore,
      activeMode,
      triggerReason,
      sensorSwitched,
      alarmLevel,
      nearest
    };

    if (this.callbacks.onUpdate) {
      this.callbacks.onUpdate(this.lastMetrics);
    }
  }

  _drawRadarScope(detected, profile, active) {
    if (!this.radarCtx) return;
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h - 18;
    const maxR = Math.min(w * 0.46, h - 30);

    ctx.fillStyle = "#040a14";
    ctx.fillRect(0, 0, w, h);

    // Range arcs
    ctx.strokeStyle = active ? "rgba(45, 212, 191, 0.32)" : "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (maxR * i) / 4, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    // FOV radial lines (120 deg sector)
    for (let deg of [-60, -30, 0, 30, 60]) {
      const rad = ((deg - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR);
      ctx.stroke();
    }

    // Animated Radar Sweep Beam
    this.radarAngle = ((this.radarAngle + 3.2) % 120);
    const sweepDeg = -60 + this.radarAngle;
    const sweepRad = ((sweepDeg - 90) * Math.PI) / 180;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
    grad.addColorStop(0, active ? "rgba(45, 212, 191, 0.55)" : "rgba(56, 189, 248, 0.2)");
    grad.addColorStop(1, "rgba(45, 212, 191, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, maxR, sweepRad - 0.22, sweepRad);
    ctx.closePath();
    ctx.fill();

    // Plot detected targets as glowing radar blips
    detected.forEach((d) => {
      const ratio = Math.min(0.95, d.distM / profile.radarRangeM);
      const normX = ((d.x + d.w / 2) / this.rgbCanvas.width) * 2 - 1;
      const angle = ((normX * 48 - 90) * Math.PI) / 180;
      const bx = cx + Math.cos(angle) * (maxR * ratio);
      const by = cy + Math.sin(angle) * (maxR * ratio);

      const isCrit = d.distM <= profile.criticalDistM;
      ctx.fillStyle = isCrit ? "#ef4444" : "#fbbf24";
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isCrit ? "rgba(239,68,68,0.55)" : "rgba(251,191,36,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`${d.distM}m`, bx + 10, by + 3);
    });

    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px monospace";
    ctx.fillText(`77GHz RANGE: ${profile.radarRangeM}m`, 10, 16);
  }
}

window.LiveDashcamCV = LiveDashcamCV;
