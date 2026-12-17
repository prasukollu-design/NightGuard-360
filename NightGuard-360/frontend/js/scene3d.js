/**
 * NightGuard 360 — Interactive 3D Safety Visualizer (Three.js)
 * Two Clean Modes:
 *   1. "simulation": Live Night / Smog / Glare / Rail Fog Simulator with
 *      Auto-Switching RGB -> LWIR Thermal + 77 GHz Radar AND realistic
 *      Slow-Down, Wait-to-Pass, and Resume yielding physics with rear brake lights.
 *   2. "hardware": Interactive 3D Plug-and-Play Windshield Retrofit Dashcam
 *      with smooth Exploded View, FOV sensor cones, and clickable parts.
 */

class NightGuard3DVisualizer {
  constructor(containerId, callbacks = {}) {
    this.container = document.getElementById(containerId);
    this.callbacks = callbacks;

    this.viewMode = "simulation"; // "simulation" | "hardware"
    this.vehicleMode = "car";     // "car" | "truck" | "train"
    this.sensorOverride = "auto"; // "auto" | "rgb" | "fusion"

    // Environment controls
    this.darkness = 72;
    this.fogDensity = 55;
    this.glareLevel = 25;

    // Hardware explorer controls
    this.explodeFactor = 0.0;
    this.showFovCones = true;
    this.hwAlarmTest = false;

    // Vehicle motion & yielding physics
    this.currentSpeed = 20;
    this.targetSpeed = 20;
    this.driveState = "CRUISING"; // "CRUISING" | "SLOWING" | "WAITING" | "RESUMING"
    this.resumeGraceTimer = 0;

    // Sensor state
    this.thermalActive = false;
    this.radarActive = false;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastHazardLogTime = -20;

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.hwClickables = [];

    // Active crossing obstacle tracking
    this.activeCrossingIdx = 0;
    this.nextAutoCrossingIn = 3.2;

    this._initRenderer();
    this._initScenes();
    this._buildHardwareScene();
    this._buildSimulationScene();
    this._setupEvents();
    this._setCameraForMode("simulation");

    // Start animation asynchronously so caller variables finish initializing first
    requestAnimationFrame(() => this._animate());
  }

  _initRenderer() {
    const w = this.container.clientWidth || 820;
    const h = this.container.clientHeight || 540;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 400);

    if (typeof THREE.OrbitControls !== "undefined") {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.maxDistance = 52;
      this.controls.minDistance = 2.8;
      this.controls.maxPolarAngle = Math.PI * 0.48;
    } else {
      this.controls = null;
    }
  }

  _initScenes() {
    this.simScene = new THREE.Scene();
    this.simScene.background = new THREE.Color(0x090f1e);
    this.simScene.fog = new THREE.FogExp2(0x090f1e, 0.014);

    this.hwScene = new THREE.Scene();
    this.hwScene.background = new THREE.Color(0x080d1a);
    this.hwScene.fog = new THREE.FogExp2(0x080d1a, 0.014);
  }

  // =========================================================================
  // 1. DETAILED 3D WINDSHIELD RETROFIT HARDWARE EXPLORER
  // =========================================================================
  _buildHardwareScene() {
    const s = this.hwScene;

    // Soft Pastel Dual-Tone Studio Lighting
    s.add(new THREE.HemisphereLight(0xbae6fd, 0x1e1b4b, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(7, 11, 9);
    s.add(key);
    const skyRim = new THREE.DirectionalLight(0x7dd3fc, 1.0);
    skyRim.position.set(-8, 5, -6);
    s.add(skyRim);
    const lavFill = new THREE.PointLight(0xc4b5fd, 0.9, 25);
    lavFill.position.set(3, -1, 7);
    s.add(lavFill);

    // Subtle Studio Floor Grid
    const grid = new THREE.GridHelper(26, 26, 0x2a3b5c, 0x131c31);
    grid.position.y = -3.7;
    s.add(grid);

    this.hwRoot = new THREE.Group();
    s.add(this.hwRoot);

    // Curved Translucent Windshield Glass Reference
    const glassGeo = new THREE.PlaneGeometry(10.8, 6.0, 16, 8);
    const pos = glassGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, -0.024 * x * x);
    }
    glassGeo.computeVertexNormals();
    const windshield = new THREE.Mesh(
      glassGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.13,
        roughness: 0.08,
        metalness: 0.1,
        side: THREE.DoubleSide
      })
    );
    windshield.position.set(0, 0.85, 2.3);
    windshield.rotation.x = -0.45;
    this.hwRoot.add(windshield);

    const frameLine = new THREE.LineSegments(
      new THREE.EdgesGeometry(glassGeo),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32 })
    );
    frameLine.position.copy(windshield.position);
    frameLine.rotation.copy(windshield.rotation);
    this.hwRoot.add(frameLine);

    this.hwParts = {};
    const registerPart = (key, group, basePos, explodeOffset) => {
      group.position.copy(basePos);
      group.userData = { partKey: key, basePos: basePos.clone(), explodeOffset: explodeOffset.clone() };
      group.traverse((child) => {
        if (child.isMesh) {
          child.userData.partKey = key;
          this.hwClickables.push(child);
        }
      });
      this.hwRoot.add(group);
      this.hwParts[key] = group;
    };

    // 1. Windshield Mount
    const mountGrp = new THREE.Group();
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
    const suctionPad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.22, 32), padMat);
    suctionPad.rotation.x = Math.PI / 2 - 0.45;
    suctionPad.position.set(0, 1.92, 1.52);
    mountGrp.add(suctionPad);
    const ring3m = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.055, 12, 32), new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.45 }));
    ring3m.position.set(0, 2.0, 1.64);
    ring3m.rotation.x = -0.45;
    mountGrp.add(ring3m);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 1.32, 16), padMat);
    arm.position.set(0, 1.3, 0.9);
    arm.rotation.x = 0.65;
    mountGrp.add(arm);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 20), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.22 }));
    ball.position.set(0, 0.86, 0.42);
    mountGrp.add(ball);
    registerPart("mount", mountGrp, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.0, 0.85));

    // 2. Anodized Chassis + Cooling Fins
    const chassisGrp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x131b2e, roughness: 0.35, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.55 });
    chassisGrp.add(new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.42, 1.88), bodyMat));
    for (let i = -8; i <= 8; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.62), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 }));
      fin.position.set(i * 0.23, 0.78, 0);
      chassisGrp.add(fin);
    }
    const accent = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.07, 1.92), trimMat);
    accent.position.set(0, -0.56, 0);
    chassisGrp.add(accent);
    registerPart("chassis", chassisGrp, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0));

    // 3. RGB Wide-Angle Camera
    const rgbGrp = new THREE.Group();
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 });
    const rgbBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.64, 32), barrelMat);
    rgbBarrel.rotation.x = Math.PI / 2;
    rgbGrp.add(rgbBarrel);
    const rgbRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 12, 32), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x7dd3fc, emissiveIntensity: 0.7 }));
    rgbRing.position.z = 0.31;
    rgbGrp.add(rgbRing);
    const rgbLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, metalness: 0.2, roughness: 0.05, clearcoat: 1.0 })
    );
    rgbLens.rotation.x = Math.PI / 2;
    rgbLens.position.z = 0.14;
    rgbGrp.add(rgbLens);
    registerPart("rgb_cam", rgbGrp, new THREE.Vector3(-1.35, 0.05, 1.04), new THREE.Vector3(-1.15, 0.2, 2.25));

    // 4. LWIR Thermal Imager (Germanium Lens)
    const thermalGrp = new THREE.Group();
    const thBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.76, 32), barrelMat);
    thBarrel.rotation.x = Math.PI / 2;
    thermalGrp.add(thBarrel);
    const thRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.045, 14, 32), new THREE.MeshStandardMaterial({ color: 0xfcd34d, metalness: 0.9, roughness: 0.18 }));
    thRing.position.z = 0.36;
    thermalGrp.add(thRing);
    const geLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.44),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.45, metalness: 0.94, roughness: 0.08 })
    );
    geLens.rotation.x = Math.PI / 2;
    geLens.position.z = 0.18;
    thermalGrp.add(geLens);
    registerPart("thermal_cam", thermalGrp, new THREE.Vector3(0, 0.05, 1.06), new THREE.Vector3(0, 0.3, 2.75));

    // 5. 77 GHz mmWave Radar Planar Patch Array
    const radarGrp = new THREE.Group();
    radarGrp.add(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.94, 0.14), new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 })));
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, metalness: 0.95, roughness: 0.14 });
    for (let gx = -1.5; gx <= 1.5; gx += 1) {
      for (let gy = -1; gy <= 1; gy += 1) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), goldMat);
        patch.position.set(gx * 0.25, gy * 0.26, 0.09);
        radarGrp.add(patch);
      }
    }
    const radome = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 1.0, 0.16),
      new THREE.MeshPhysicalMaterial({ color: 0x1e293b, transparent: true, opacity: 0.42, roughness: 0.18 })
    );
    radome.position.z = 0.2;
    radarGrp.add(radome);
    registerPart("radar_module", radarGrp, new THREE.Vector3(1.42, 0.05, 0.98), new THREE.Vector3(1.25, 0.2, 2.25));

    // 6. Edge AI NPU PCB + Supercapacitors
    const npuGrp = new THREE.Group();
    npuGrp.add(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.44), new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 })));
    const soc = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.28 }));
    soc.position.set(-0.4, 0.14, 0);
    npuGrp.add(soc);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.35, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 }));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.1, 0.28, 0);
    npuGrp.add(pipe);
    for (let cx of [1.1, 1.5]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.62, 16), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.5, roughness: 0.28 }));
      cap.rotation.x = Math.PI / 2;
      cap.position.set(cx, 0.22, 0);
      npuGrp.add(cap);
    }
    registerPart("npu_board", npuGrp, new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, -2.05, -0.4));

    // 7. Cabin Caution LED Bar & Speaker
    const alertGrp = new THREE.Group();
    alertGrp.add(new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.12, 0.14), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })));
    this.hwAlertLedMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x6ee7b7, emissiveIntensity: 1.1 });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.16), this.hwAlertLedMat);
    ledBar.position.set(0, 0.26, -0.06);
    alertGrp.add(ledBar);
    const miniOled = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.12), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.75 }));
    miniOled.position.set(-0.7, -0.18, -0.05);
    alertGrp.add(miniOled);
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
    spk.rotation.x = Math.PI / 2;
    spk.position.set(1.1, -0.18, -0.06);
    alertGrp.add(spk);
    registerPart("alert_bar", alertGrp, new THREE.Vector3(0, 0, -0.95), new THREE.Vector3(0, 0.1, -2.4));

    // 8. Plug-and-Play 12V / USB-C Cable
    const cableGrp = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.22, -0.25, 0),
      new THREE.Vector3(2.95, -0.35, -0.1),
      new THREE.Vector3(3.32, -1.25, -0.42),
      new THREE.Vector3(2.8, -2.4, -0.68),
      new THREE.Vector3(3.12, -3.1, -0.78)
    ]);
    cableGrp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.072, 12, false), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })));
    const usbc = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.22), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.7, roughness: 0.25 }));
    usbc.position.set(2.34, -0.25, 0);
    cableGrp.add(usbc);
    const plugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.82, 20), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 }));
    plugBody.position.set(3.2, -3.4, -0.8);
    plugBody.rotation.z = 0.22;
    cableGrp.add(plugBody);
    const plugTip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 16), goldMat);
    plugTip.position.set(3.3, -3.82, -0.8);
    plugTip.rotation.z = 0.22;
    cableGrp.add(plugTip);
    registerPart("power_cable", cableGrp, new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.7, -0.35, 0));

    // 9. Soft Pastel Sensor FOV Cones
    this.hwFovGroup = new THREE.Group();
    const addCone = (color, r, h, x, op) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 28, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.05, 1.2 + h / 2);
      return m;
    };
    this.hwFovGroup.add(addCone(0x7dd3fc, 1.45, 4.4, -1.35, 0.13));
    this.hwFovGroup.add(addCone(0xfcd34d, 1.8, 6.0, 0, 0.15));
    this.hwFovGroup.add(addCone(0x6ee7b7, 1.2, 8.0, 1.42, 0.14));
    this.hwRoot.add(this.hwFovGroup);
  }

  // =========================================================================
  // 2. LIVE 3D ROAD & VANDE BHARAT RAIL SIMULATOR (WITH SLOW-DOWN & YIELD!)
  // =========================================================================
  _buildSimulationScene() {
    const s = this.simScene;

    // Crisp, well-balanced lighting so vehicles & road are ALWAYS clearly visible
    this.simHemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.85);
    s.add(this.simHemi);
    this.simDirLight = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    this.simDirLight.position.set(14, 24, 12);
    s.add(this.simDirLight);

    // Ground
    this.groundMat = new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -70);
    s.add(ground);

    // Subtle ground grid lines for depth perception
    this.simGrid = new THREE.GridHelper(200, 50, 0x1e293b, 0x111a2e);
    this.simGrid.position.set(0, 0.0, -70);
    s.add(this.simGrid);

    // --- ROAD ENVIRONMENT (Car & Truck) ---
    this.roadEnv = new THREE.Group();
    this.roadMat = new THREE.MeshStandardMaterial({ color: 0x1b2436, roughness: 0.82 });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 240), this.roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0.01, -70);
    this.roadEnv.add(roadMesh);

    // Center lane dashes
    this.laneDashes = [];
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    for (let i = 0; i < 24; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 3.2), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.03, 14 - i * 8);
      this.roadEnv.add(dash);
      this.laneDashes.push(dash);
    }

    // Soft pastel amber road edge shoulders
    for (let ex of [-6.4, 6.4]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 240), new THREE.MeshBasicMaterial({ color: 0xfcd34d }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(ex, 0.03, -70);
      this.roadEnv.add(edge);
    }

    // Streetlamps (some unlit to illustrate dark patches)
    this.streetProps = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -7.8 : 7.8;
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 7.2, 8), poleMat);
      pole.position.y = 3.6;
      lamp.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), poleMat);
      arm.position.set(side < 0 ? 1.0 : -1.0, 7.1, 0);
      lamp.add(arm);
      const isLit = i % 3 !== 0;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.32), new THREE.MeshBasicMaterial({ color: isLit ? 0xfef3c7 : 0x1e293b }));
      bulb.position.set(side < 0 ? 1.85 : -1.85, 6.98, 0);
      lamp.add(bulb);
      lamp.position.set(side, 0, 12 - i * 16);
      this.roadEnv.add(lamp);
      this.streetProps.push(lamp);
    }
    s.add(this.roadEnv);

    // --- RAILWAY ENVIRONMENT (Vande Bharat Express) ---
    this.railEnv = new THREE.Group();
    this.railEnv.visible = false;
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 240), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.95 }));
    ballast.position.set(0, 0.08, -70);
    this.railEnv.add(ballast);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
    for (let rx of [-1.28, 1.28]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 240), railMat);
      rail.position.set(rx, 0.3, -70);
      this.railEnv.add(rail);
    }
    this.railSleepers = [];
    const slMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    for (let i = 0; i < 60; i++) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.12, 0.36), slMat);
      sl.position.set(0, 0.22, 16 - i * 3.0);
      this.railEnv.add(sl);
      this.railSleepers.push(sl);
    }
    this.railMasts = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 8.8, 0.24), poleMat);
      post.position.set(-4.3, 4.4, 0);
      m.add(post);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.16), poleMat);
      beam.position.set(-1.6, 8.1, 0);
      m.add(beam);
      m.position.set(0, 0, 14 - i * 20);
      this.railEnv.add(m);
      this.railMasts.push(m);
    }
    s.add(this.railEnv);

    // --- EGO VEHICLE GROUP ---
    this.egoGroup = new THREE.Group();
    this.egoGroup.position.set(2.2, 0, 4.5);
    s.add(this.egoGroup);

    this.brakeLightMaterials = [];
    this._buildEgoModels();

    // Glowing Safety Stop Line on the Road ahead of Vehicle (visible when braking/waiting)
    this.stopLineMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
    this.stopLineMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.45), this.stopLineMat);
    this.stopLineMesh.rotation.x = -Math.PI / 2;
    this.stopLineMesh.position.set(0, 0.06, -5.2);
    this.egoGroup.add(this.stopLineMesh);

    // --- 77 GHz VOLUMETRIC RADAR CONE + SWEEP RINGS ---
    this.radarGroup = new THREE.Group();
    this.radarConeMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.radarConeMesh = new THREE.Mesh(new THREE.ConeGeometry(7.8, 34, 36, 1, true), this.radarConeMat);
    this.radarConeMesh.rotation.x = Math.PI / 2;
    this.radarConeMesh.position.set(0, 1.1, -18.8);
    this.radarGroup.add(this.radarConeMesh);

    this.radarRings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.12, 32, 1, Math.PI * 0.15, Math.PI * 0.7),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.16, -2.5);
      ring.userData.phase = r / 3;
      this.radarGroup.add(ring);
      this.radarRings.push(ring);
    }
    this.egoGroup.add(this.radarGroup);

    // --- ONCOMING HIGH-BEAM GLARE VEHICLE (Opposite Lane) ---
    this.oncomingCar = new THREE.Group();
    const oncBody = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 4.2), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 }));
    oncBody.position.y = 0.85;
    this.oncomingCar.add(oncBody);

    this.glareMeshes = [];
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, depthWrite: false });
    for (let gx of [-0.68, 0.68]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), bulbMat);
      b.position.set(gx, 0.82, 2.15);
      this.oncomingCar.add(b);
      const h = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 16), haloMat);
      h.position.set(gx, 0.82, 2.22);
      this.oncomingCar.add(h);
      this.glareMeshes.push(h);
    }
    this.oncomingCar.position.set(-2.8, 0, -58);
    s.add(this.oncomingCar);

    // --- ARTICULATED CROSSING HAZARDS (Pedestrian & Stray Cattle) ---
    this.hazards = [];
    this._createCrossingHazards();

    // Target Lock Laser Beam
    this.laserMat = new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.9 });
    this.laserLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      this.laserMat
    );
    this.laserLine.visible = false;
    s.add(this.laserLine);
  }

  _buildEgoModels() {
    const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });

    // Helper for Rear Brake Lights
    const addBrakeLights = (parent, xs, y, z) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
      this.brakeLightMaterials.push(mat);
      for (const x of xs) {
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), mat);
        light.position.set(x, y, z);
        parent.add(light);
      }
    };

    // 1. PASSENGER CAR (Sleek Pastel Sky Finish)
    this.carModel = new THREE.Group();
    const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.4), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.55, roughness: 0.25 }));
    carBody.position.y = 0.68;
    this.carModel.add(carBody);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 2.25), darkGlass);
    cabin.position.set(0, 1.28, 0.22);
    this.carModel.add(cabin);
    // Retrofit windshield dashcam indicator
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.22), new THREE.MeshStandardMaterial({ color: 0xfcd34d, emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
    pod.position.set(0, 1.44, -0.78);
    this.carModel.add(pod);
    this._addWheels(this.carModel, [[-1.02, 0.36, -1.35], [1.02, 0.36, -1.35], [-1.02, 0.36, 1.35], [1.02, 0.36, 1.35]], 0.36);
    this._addHeadlights(this.carModel, [-0.72, 0.72], 0.72, -2.22);
    addBrakeLights(this.carModel, [-0.72, 0.72], 0.76, 2.22);
    this.egoGroup.add(this.carModel);

    // 2. HEAVY TRUCK / LORRY
    this.truckModel = new THREE.Group();
    this.truckModel.visible = false;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.15, 2.2), new THREE.MeshStandardMaterial({ color: 0xfcd34d, metalness: 0.4, roughness: 0.32 }));
    cab.position.set(0, 1.55, -1.55);
    this.truckModel.add(cab);
    const tGlass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 0.15), darkGlass);
    tGlass.position.set(0, 2.05, -2.62);
    this.truckModel.add(tGlass);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.55, 5.4), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.28 }));
    cargo.position.set(0, 1.95, 2.4);
    this.truckModel.add(cargo);
    const tPod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.24), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x7dd3fc, emissiveIntensity: 1.0 }));
    tPod.position.set(0, 2.38, -2.66);
    this.truckModel.add(tPod);
    this._addWheels(this.truckModel, [[-1.25, 0.48, -1.6], [1.25, 0.48, -1.6], [-1.25, 0.48, 1.4], [1.25, 0.48, 1.4], [-1.25, 0.48, 3.6], [1.25, 0.48, 3.6]], 0.48);
    this._addHeadlights(this.truckModel, [-0.88, 0.88], 0.9, -2.68);
    addBrakeLights(this.truckModel, [-0.95, 0.95], 0.95, 5.12);
    this.egoGroup.add(this.truckModel);

    // 3. VANDE BHARAT EXPRESS
    this.trainModel = new THREE.Group();
    this.trainModel.visible = false;
    const vbWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.3, roughness: 0.24 });
    const vbBlue = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.25 });
    const vbOrange = new THREE.MeshStandardMaterial({ color: 0xfb923c, metalness: 0.4, roughness: 0.28 });

    const coach = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.2, 9.2), vbWhite);
    coach.position.set(0, 2.1, 2.2);
    this.trainModel.add(coach);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.55, 3.4, 4), vbWhite);
    nose.rotation.y = Math.PI / 4;
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1.38, 1.0, 1.38);
    nose.position.set(0, 1.85, -3.9);
    this.trainModel.add(nose);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.45, 9.3), vbBlue);
    stripe.position.set(0, 1.65, 2.2);
    this.trainModel.add(stripe);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.18, 9.3), vbOrange);
    accent.position.set(0, 1.32, 2.2);
    this.trainModel.add(accent);
    const locoGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 0.6), darkGlass);
    locoGlass.position.set(0, 2.75, -2.6);
    locoGlass.rotation.x = 0.45;
    this.trainModel.add(locoGlass);
    const locoPod = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.44), new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x6ee7b7, emissiveIntensity: 1.0 }));
    locoPod.position.set(0, 1.35, -5.55);
    this.trainModel.add(locoPod);
    this._addHeadlights(this.trainModel, [-0.8, 0.8], 1.25, -5.45);
    addBrakeLights(this.trainModel, [-1.1, 1.1], 1.2, 6.82);
    this.egoGroup.add(this.trainModel);
  }

  _addWheels(parent, coords, radius) {
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    for (const [x, y, z] of coords) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.32, 16), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, y, z);
      parent.add(w);
    }
  }

  _addHeadlights(parent, xs, y, z) {
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    for (const x of xs) {
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.1), hlMat);
      bulb.position.set(x, y, z);
      parent.add(bulb);
    }
    const spot = new THREE.SpotLight(0xfef9c3, 2.6, 56, Math.PI / 4.2, 0.55, 1.2);
    spot.position.set(0, y + 0.2, z);
    spot.target.position.set(0, 0.2, z - 34);
    parent.add(spot);
    parent.add(spot.target);
  }

  _createCrossingHazards() {
    // 1. Articulated Crossing Pedestrian
    const pedGrp = new THREE.Group();
    const pedNorm = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
    const pedTherm = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.88, 14), pedNorm);
    torso.position.y = 1.18;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), pedNorm);
    head.position.y = 1.82;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.8, 8), pedNorm);
    legL.position.set(-0.12, 0.4, 0);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.8, 8), pedNorm);
    legR.position.set(0.12, 0.4, 0);
    pedGrp.add(torso, head, legL, legR);

    const pedWireMat = new THREE.LineBasicMaterial({ color: 0xfcd34d });
    const pedBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 2.15, 1.15)), pedWireMat);
    pedBox.position.y = 1.08;
    pedBox.visible = false;
    pedGrp.add(pedBox);
    pedGrp.position.set(7.5, 0, -52);
    this.simScene.add(pedGrp);

    this.hazards.push({
      type: "pedestrian",
      label: "Pedestrian",
      tempC: 36.8,
      group: pedGrp,
      meshes: [torso, head, legL, legR],
      legs: [legL, legR],
      normalMat: pedNorm,
      thermalMat: pedTherm,
      bbox: pedBox,
      wireMat: pedWireMat,
      state: "idle", // "idle" | "crossing"
      dir: -1,
      walkSpeed: 2.85
    });

    // 2. Articulated Stray Cattle / Animal
    const cowGrp = new THREE.Group();
    const cowNorm = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
    const cowTherm = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.84, 0.82), cowNorm);
    cBody.position.y = 1.06;
    const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 0.45), cowNorm);
    cHead.position.set(1.06, 1.26, 0);
    const cLegs = [];
    for (const [lx, lz] of [[-0.65, -0.26], [-0.65, 0.26], [0.65, -0.26], [0.65, 0.26]]) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.74, 8), cowNorm);
      lg.position.set(lx, 0.37, lz);
      cowGrp.add(lg);
      cLegs.push(lg);
    }
    cowGrp.add(cBody, cHead);

    const cowWireMat = new THREE.LineBasicMaterial({ color: 0xfcd34d });
    const cowBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.5, 1.8, 1.35)), cowWireMat);
    cowBox.position.y = 0.9;
    cowBox.visible = false;
    cowGrp.add(cowBox);
    cowGrp.position.set(-7.8, 0, -68);
    this.simScene.add(cowGrp);

    this.hazards.push({
      type: "cattle",
      label: "Stray Cattle",
      tempC: 38.4,
      group: cowGrp,
      meshes: [cBody, cHead, ...cLegs],
      legs: cLegs,
      normalMat: cowNorm,
      thermalMat: cowTherm,
      bbox: cowBox,
      wireMat: cowWireMat,
      state: "idle",
      dir: 1,
      walkSpeed: 2.35
    });
  }

  // =========================================================================
  // PUBLIC CONTROLS API
  // =========================================================================
  setViewMode(mode) {
    this.viewMode = mode;
    this._setCameraForMode(mode);
  }

  setVehicleMode(mode) {
    this.vehicleMode = mode;
    this.carModel.visible = mode === "car";
    this.truckModel.visible = mode === "truck";
    this.trainModel.visible = mode === "train";

    this.roadEnv.visible = mode !== "train";
    this.railEnv.visible = mode === "train";
    this.oncomingCar.visible = mode !== "train";

    this.egoGroup.position.x = mode === "train" ? 0 : 2.2;
    const scaleZ = mode === "train" ? 1.7 : mode === "truck" ? 1.25 : 1.0;
    this.radarConeMesh.scale.set(mode === "train" ? 0.75 : 1.0, scaleZ, mode === "train" ? 0.75 : 1.0);
    this.radarConeMesh.position.z = -18.8 * scaleZ;

    // Reset obstacles cleanly when switching vehicle type
    this.hazards.forEach((h) => {
      h.state = "idle";
      h.group.position.z = -62;
      h.group.position.x = h.dir < 0 ? 7.8 : -7.8;
      h.bbox.visible = false;
    });
    this.nextAutoCrossingIn = 1.8;
    this._setCameraForMode(this.viewMode);
  }

  setEnvironment({ darkness, fogDensity, glareLevel }) {
    if (darkness !== undefined) this.darkness = darkness;
    if (fogDensity !== undefined) this.fogDensity = fogDensity;
    if (glareLevel !== undefined) this.glareLevel = glareLevel;
  }

  setSensorOverride(mode) {
    this.sensorOverride = mode;
  }

  setExplodeFactor(val) {
    this.explodeFactor = Math.max(0, Math.min(1, val));
  }

  setShowFovCones(flag) {
    this.showFovCones = flag;
    if (this.hwFovGroup) this.hwFovGroup.visible = flag;
  }

  toggleHardwareAlarmTest() {
    this.hwAlarmTest = !this.hwAlarmTest;
    return this.hwAlarmTest;
  }

  /**
   * Immediately triggers a crossing Pedestrian or Stray Cattle ahead so judges
   * see the full cycle: Detect -> Alarm -> Slow Down -> Wait -> Pass -> Resume!
   */
  triggerObstacleCrossing() {
    // Alternate between Pedestrian & Stray Cattle
    const h = this.hazards[this.activeCrossingIdx % this.hazards.length];
    this.activeCrossingIdx++;

    // Reset the other hazard to idle so the crossing is clean and focused
    this.hazards.forEach((other) => {
      if (other !== h) {
        other.state = "idle";
        other.group.position.z = -75;
        other.group.position.x = other.dir < 0 ? 8.5 : -8.5;
        other.bbox.visible = false;
      }
    });

    const startSide = h.type === "pedestrian" ? 1 : -1;
    h.dir = -startSide;
    h.state = "crossing";
    // Place nicely ahead so vehicle smoothly brakes and stops right before it
    const spawnDist = this.vehicleMode === "train" ? 36 : 27;
    h.group.position.z = this.egoGroup.position.z - spawnDist;
    h.group.position.x = this.egoGroup.position.x + startSide * 5.2;
    // Face walking direction
    h.group.rotation.y = h.dir > 0 ? 0 : Math.PI;
    this.lastHazardLogTime = -20;
    return h.label;
  }

  resetCamera() {
    this._setCameraForMode(this.viewMode);
  }

  _setCameraForMode(mode) {
    if (mode === "hardware") {
      this.camera.position.set(4.6, 2.7, 7.4);
      if (this.controls) {
        this.controls.target.set(0, 0, 0.2);
        this.controls.update();
      } else {
        this.camera.lookAt(0, 0, 0.2);
      }
    } else {
      const targetX = this.vehicleMode === "train" ? 0 : 1.4;
      this.camera.position.set(targetX + 5.6, 5.4, 14.2);
      if (this.controls) {
        this.controls.target.set(targetX, 1.0, -10);
        this.controls.update();
      } else {
        this.camera.lookAt(targetX, 1.0, -10);
      }
    }
  }

  _setupEvents() {
    window.addEventListener("resize", () => this.resize());
    this.renderer.domElement.addEventListener("click", (e) => {
      if (this.viewMode !== "hardware") return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const hits = this.raycaster.intersectObjects(this.hwClickables, false);
      if (hits.length > 0 && hits[0].object.userData.partKey && this.callbacks.onHardwareSelect) {
        this.callbacks.onHardwareSelect(hits[0].object.userData.partKey);
      }
    });
  }

  resize() {
    if (!this.container || !this.renderer) return;
    const w = this.container.clientWidth || 820;
    const h = this.container.clientHeight || 540;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // =========================================================================
  // MAIN RENDER LOOP
  // =========================================================================
  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.controls) this.controls.update();

    if (this.viewMode === "hardware") {
      this._updateHardware(dt);
      this.renderer.render(this.hwScene, this.camera);
    } else {
      this._updateSimulation(dt);
      this.renderer.render(this.simScene, this.camera);
    }
  }

  _updateHardware(dt) {
    Object.values(this.hwParts).forEach((grp) => {
      const target = grp.userData.basePos.clone().addScaledVector(grp.userData.explodeOffset, this.explodeFactor);
      grp.position.lerp(target, 0.12);
    });

    if (this.hwFovGroup && this.hwFovGroup.visible) {
      this.hwFovGroup.children.forEach((cone, idx) => {
        cone.material.opacity = 0.09 + 0.05 * Math.sin(this.elapsed * 2.8 + idx * 1.4);
      });
    }

    if (this.hwAlertLedMat) {
      if (this.hwAlarmTest) {
        const flash = Math.sin(this.elapsed * 14) > 0;
        this.hwAlertLedMat.color.setHex(flash ? 0xfb7185 : 0xfcd34d);
        this.hwAlertLedMat.emissive.setHex(flash ? 0xfb7185 : 0xfcd34d);
        this.hwAlertLedMat.emissiveIntensity = flash ? 2.2 : 0.7;
      } else {
        this.hwAlertLedMat.color.setHex(0x6ee7b7);
        this.hwAlertLedMat.emissive.setHex(0x6ee7b7);
        this.hwAlertLedMat.emissiveIntensity = 1.0;
      }
    }
  }

  _updateSimulation(dt) {
    const profile = window.NIGHTGUARD_DATA.vehicleProfiles[this.vehicleMode];
    const cruiseVisSpeed = this.vehicleMode === "train" ? 32 : this.vehicleMode === "truck" ? 17 : 21;

    // 1. Visibility & Auto-Switch Sensor Fusion Logic
    const combinedRisk = Math.min(100, this.darkness * 0.42 + this.fogDensity * 0.34 + this.glareLevel * 0.38);
    const visibilityScore = Math.max(8, Math.round(100 - combinedRisk));

    let activeModeLabel = "RGB Optical";
    if (this.sensorOverride === "fusion") {
      this.thermalActive = true;
      this.radarActive = true;
      activeModeLabel = "Thermal + 77 GHz Radar";
    } else if (this.sensorOverride === "rgb") {
      this.thermalActive = false;
      this.radarActive = false;
      activeModeLabel = "RGB Optical (Manual)";
    } else {
      if (this.glareLevel >= 55) {
        this.thermalActive = true;
        this.radarActive = true;
        activeModeLabel = "Thermal + Radar (Anti-Glare)";
      } else if (this.fogDensity >= 55) {
        this.thermalActive = true;
        this.radarActive = true;
        activeModeLabel = "77 GHz Radar + Thermal (Fog)";
      } else if (visibilityScore < 58) {
        this.thermalActive = true;
        this.radarActive = true;
        activeModeLabel = "LWIR Thermal + Radar";
      } else {
        this.thermalActive = false;
        this.radarActive = false;
        activeModeLabel = "RGB Optical Standard";
      }
    }

    // 2. Scene Palette (Clean Dark Night vs. Soft Pastel Indigo/Violet LWIR Thermal)
    const fogExp = this.thermalActive
      ? 0.007 + (this.fogDensity / 100) * 0.005
      : 0.01 + (this.fogDensity / 100) * 0.04;

    if (this.thermalActive) {
      this.simScene.background.setHex(0x0f0a28);
      this.simScene.fog.color.setHex(0x160f38);
      this.simScene.fog.density = fogExp;
      this.groundMat.color.setHex(0x19123a);
      this.roadMat.color.setHex(0x281c54);
      this.simHemi.intensity = 1.05;
    } else {
      const lightFrac = 1 - this.darkness / 100;
      const r = Math.round(12 + lightFrac * 32 + (this.fogDensity / 100) * 38);
      const g = Math.round(18 + lightFrac * 40 + (this.fogDensity / 100) * 42);
      const b = Math.round(34 + lightFrac * 56 + (this.fogDensity / 100) * 46);
      const col = new THREE.Color(`rgb(${r},${g},${b})`);
      this.simScene.background.copy(col);
      this.simScene.fog.color.copy(col);
      this.simScene.fog.density = fogExp;
      this.groundMat.color.setHex(0x0d1424);
      this.roadMat.color.setHex(0x1b2436);
      this.simHemi.intensity = 0.42 + lightFrac * 0.78;
    }

    // 3. Auto-trigger periodic realistic crossings so the demo is alive!
    const anyCrossing = this.hazards.some((h) => h.state === "crossing");
    if (!anyCrossing) {
      this.nextAutoCrossingIn -= dt;
      if (this.nextAutoCrossingIn <= 0) {
        this.triggerObstacleCrossing();
        this.nextAutoCrossingIn = 5.5;
      }
    }

    // 4. Evaluate Active Crossing Obstacle & Compute Smooth Braking / Yielding Physics
    let blockingHazard = null;
    let blockingDz = 9999;

    const egoZ = this.egoGroup.position.z;
    const egoX = this.egoGroup.position.x;
    const stopStandoffZ = this.vehicleMode === "train" ? 13.5 : this.vehicleMode === "truck" ? 10.5 : 8.8;
    const cautionStartZ = this.vehicleMode === "train" ? 42.0 : 30.0;
    const corridorHalfWidth = this.vehicleMode === "train" ? 3.8 : 4.1;

    this.hazards.forEach((h) => {
      // Update material (glowing warm yellow/amber in Thermal mode)
      h.meshes.forEach((m) => {
        m.material = this.thermalActive ? h.thermalMat : h.normalMat;
      });

      if (h.state === "crossing") {
        // Obstacle moves along road relative to vehicle's CURRENT speed (stops approaching when vehicle stops!)
        h.group.position.z += this.currentSpeed * dt;
        // Obstacle walks steadily across the road/track
        h.group.position.x += h.dir * h.walkSpeed * dt;

        // Subtle articulated leg walking animation
        const swing = Math.sin(this.elapsed * 8.5) * 0.35;
        if (h.legs.length >= 2) {
          h.legs[0].rotation.x = swing;
          h.legs[1].rotation.x = -swing;
          if (h.legs.length === 4) {
            h.legs[2].rotation.x = -swing;
            h.legs[3].rotation.x = swing;
          }
        }

        const dz = egoZ - h.group.position.z;
        const dx = Math.abs(h.group.position.x - egoX);
        const headingIntoLane = (h.group.position.x - egoX) * h.dir < 0;

        // Detect while inside forward lane OR stepping into forward lane
        if (dz > 2.5 && dz < cautionStartZ && (dx < corridorHalfWidth || (headingIntoLane && dx < corridorHalfWidth + 1.8))) {
          if (dz < blockingDz) {
            blockingDz = dz;
            blockingHazard = h;
          }
          h.bbox.visible = this.thermalActive || this.radarActive || dz < 16;
          h.wireMat.color.setHex(dz <= stopStandoffZ + 4 ? 0xfb7185 : 0xfcd34d);
        } else {
          h.bbox.visible = false;
        }

        // Mark crossing complete once well past the far side of the road/track
        if (Math.abs(h.group.position.x - egoX) > 9.5 || h.group.position.z > 14) {
          h.state = "idle";
          h.bbox.visible = false;
          h.group.position.z = -75;
          this.nextAutoCrossingIn = 4.2;
        }
      }
    });

    // 5. Smooth Vehicle Speed Controller (Cruise -> Slow Down -> Wait at 0 km/h -> Resume!)
    const prevDriveState = this.driveState;
    if (blockingHazard) {
      if (blockingDz <= stopStandoffZ + 1.5) {
        // FULL STOP & WAIT until the obstacle finishes passing!
        this.targetSpeed = 0;
        this.driveState = "WAITING";
      } else {
        // Smooth proportional braking curve down toward standoff line
        const frac = Math.max(0.08, (blockingDz - stopStandoffZ) / (cautionStartZ - stopStandoffZ));
        this.targetSpeed = cruiseVisSpeed * frac * 0.65;
        this.driveState = "SLOWING";
      }
      this.resumeGraceTimer = 1.6;
    } else {
      this.targetSpeed = cruiseVisSpeed;
      if (this.resumeGraceTimer > 0) {
        this.resumeGraceTimer -= dt;
        this.driveState = "RESUMING";
      } else {
        this.driveState = "CRUISING";
      }
    }

    // Smooth deceleration (stronger braking) vs gentle acceleration
    const accelRate = this.targetSpeed < this.currentSpeed ? 4.4 : 1.75;
    this.currentSpeed += (this.targetSpeed - this.currentSpeed) * Math.min(1, dt * accelRate);
    if (this.targetSpeed === 0 && this.currentSpeed < 0.35) this.currentSpeed = 0;

    // Illuminate Rear Brake Lights & Ground Safety Stop Line when braking/waiting
    const isBraking = this.driveState === "SLOWING" || this.driveState === "WAITING";
    this.brakeLightMaterials.forEach((mat) => {
      mat.color.setHex(isBraking ? 0xff2e4c : 0x5c1420);
    });
    const targetStopOp = this.driveState === "WAITING" ? 0.65 : this.driveState === "SLOWING" ? 0.28 : 0.0;
    this.stopLineMat.opacity += (targetStopOp - this.stopLineMat.opacity) * Math.min(1, dt * 6);

    // 6. Move Road / Railway Scenery at Vehicle's ACTUAL currentSpeed (freezes smoothly when waiting!)
    if (this.vehicleMode !== "train") {
      this.laneDashes.forEach((d) => {
        d.position.z += this.currentSpeed * dt;
        if (d.position.z > 16) d.position.z -= 192;
      });
      this.streetProps.forEach((p) => {
        p.position.z += this.currentSpeed * dt;
        if (p.position.z > 16) p.position.z -= 192;
      });

      this.oncomingCar.visible = this.glareLevel > 15;
      if (this.oncomingCar.visible) {
        // Oncoming car keeps moving in opposite lane even when we wait!
        this.oncomingCar.position.z += (this.currentSpeed + 18) * dt;
        if (this.oncomingCar.position.z > 18) this.oncomingCar.position.z = -95;
        const glareScale = this.thermalActive ? 0.32 : 0.6 + (this.glareLevel / 100) * 1.9;
        this.glareMeshes.forEach((m) => {
          m.scale.setScalar(glareScale);
          m.material.opacity = this.thermalActive ? 0.1 : 0.22 + (this.glareLevel / 100) * 0.52;
        });
      }
    } else {
      this.railSleepers.forEach((sl) => {
        sl.position.z += this.currentSpeed * dt;
        if (sl.position.z > 18) sl.position.z -= 180;
      });
      this.railMasts.forEach((m) => {
        m.position.z += this.currentSpeed * dt;
        if (m.position.z > 18) m.position.z -= 200;
      });
    }

    // 7. Radar Cone & Sweep Rings Animation
    this.radarGroup.visible = this.radarActive;
    if (this.radarActive) {
      const coneCol = this.driveState === "WAITING" ? 0xfb7185 : this.driveState === "SLOWING" ? 0xfcd34d : 0x6ee7b7;
      this.radarConeMat.color.setHex(coneCol);
      this.radarRings.forEach((ring) => {
        ring.material.color.setHex(coneCol);
        ring.userData.phase = (ring.userData.phase + dt * 0.65) % 1;
        const p = ring.userData.phase;
        const maxR = this.vehicleMode === "train" ? 50 : 32;
        ring.scale.setScalar(1.2 + p * maxR * 0.25);
        ring.position.z = -2.5 - p * maxR;
        ring.material.opacity = (1 - p) * 0.65;
      });
    }

    // 8. Laser Lock Line to Crossing Obstacle
    const distScale = this.vehicleMode === "train" ? 18.0 : this.vehicleMode === "truck" ? 2.6 : 1.5;
    const realDistM = blockingHazard ? Math.max(4, Math.round((blockingDz - 3.5) * distScale)) : null;

    if (blockingHazard && (this.radarActive || this.thermalActive)) {
      this.laserLine.visible = true;
      this.laserLine.geometry.setFromPoints([
        new THREE.Vector3(egoX, 1.45, egoZ - 2.0),
        new THREE.Vector3(blockingHazard.group.position.x, 1.1, blockingHazard.group.position.z)
      ]);
      this.laserMat.color.setHex(this.driveState === "WAITING" ? 0xfb7185 : 0xfcd34d);
    } else {
      this.laserLine.visible = false;
    }

    // Auto-log hazard to Risk Map once when entering WAITING in low visibility
    if (
      prevDriveState !== "WAITING" &&
      this.driveState === "WAITING" &&
      blockingHazard &&
      this.thermalActive &&
      this.elapsed - this.lastHazardLogTime > 10
    ) {
      this.lastHazardLogTime = this.elapsed;
      if (this.callbacks.onAutoHazardDetected) {
        try {
          this.callbacks.onAutoHazardDetected({
            type: `${blockingHazard.label} Crossing`,
            visibilityScore,
            sensorMode: activeModeLabel,
            vehicle: profile.name,
            distanceM: realDistM
          });
        } catch (err) {
          console.error(err);
        }
      }
    }

    const displayKmh = Math.round((this.currentSpeed / cruiseVisSpeed) * profile.speedKmh);

    if (this.callbacks.onTelemetry) {
      try {
        this.callbacks.onTelemetry({
          viewMode: this.viewMode,
          visibilityScore,
          activeModeLabel,
          thermalActive: this.thermalActive,
          radarActive: this.radarActive,
          driveState: this.driveState,
          speedKmh: displayKmh,
          cruiseKmh: profile.speedKmh,
          obstacleLabel: blockingHazard ? blockingHazard.label : null,
          obstacleDistM: realDistM
        });
      } catch (err) {
        console.error(err);
      }
    }
  }
}

window.NightGuard3DVisualizer = NightGuard3DVisualizer;
