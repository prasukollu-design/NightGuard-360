# NightGuard-360 — Plug-and-Play Multi-Sensor Night Safety Ecosystem

> **WoxHack Hackathon (SYNTA[X] Club, School of Technology, Woxsen University)**  
> **Track:** Logistics & Transportation — **Problem Statement 3.5: Night-Time Transportation Safety**

**Retrofit, Not Replace.** NightGuard-360 transforms an everyday windshield-mounted dashcam into an **intelligent multi-sensor safety unit (RGB + LWIR Thermal + 77 GHz mmWave Radar)** that installs in **any existing car, truck, lorry, or locomotive** using a standard 12V/24V/USB-C power supply—requiring zero factory modifications.

When ambient visibility drops due to **pitch darkness, blinding oncoming high-beam glare, dense urban smog (e.g., Delhi), or winter rail fog (e.g., Vande Bharat corridors)**, the edge unit automatically switches from optical RGB to **Thermal + Radar Sensor Fusion**, alerts the driver with a cabin **caution alarm & warning light**, and crowd-sources lightweight geo-tagged pings to build **Dynamic Visibility-Risk Maps**, **Safer Lit Routes**, and **Authority Infrastructure Action Queues**.

---

## Key Features Built in This Prototype

1. **Interactive 3D Multi-Sensor Visualizer (`Three.js`)**
   - **3D Road & Rail Sensor Simulator:** Live night-time simulation across **Passenger Car (Delhi Smog)**, **Heavy Truck/Lorry (NH-44 Highway)**, and **Vande Bharat Express (Fog Rail Corridor)** with real-time Darkness, Fog/Smog, and High-Beam Glare controls, automatic RGB → LWIR Thermal (Ironbow glow) + 77 GHz Volumetric Radar Cone switching, moving pedestrians/cattle/stalled vehicles, Time-to-Collision (TTC) tracking, and audio/visual caution alarms.
   - **3D Windshield Retrofit Hardware Explorer:** Exploded-view 3D engineering assembly of the plug-and-play windshield dashcam unit (suction/3M mount, STARVIS RGB lens, Germanium LWIR thermal lens, 77 GHz gold patch-antenna radar array, Edge AI NPU + heat-safe supercapacitor PCB, caution LED bar, and 12V/USB-C plug-and-play power cable).
2. **Live Laptop Webcam / Dashcam CV Auto-Switch Engine**
   - Real-time luminance, high-beam glare saturation %, fog contrast scoring, FLIR Ironbow thermal spectrum preview, motion bounding-box lock, and animated 77 GHz Radar PPI scope.
   - Supports **live phone-flashlight glare testing** and **hand-cover darkness testing** straight in the browser (plus a full Python OpenCV + FastAPI backend).
3. **Dynamic Crowd-Sourced Visibility-Risk Map (`Leaflet.js`)**
   - Interactive dark-mode maps across **Hyderabad NH-44/ORR**, **Delhi-NCR Smog Belt**, and **Vande Bharat Delhi–Agra Fog Rail Line**.
   - Live hazard pin ingestion directly from the 3D simulator and webcam CV analyzer.
   - **Fastest Route vs. Safest Lit Route** comparator with safety scores.
4. **Authority Infrastructure Action Queue & Analytics (`Chart.js`)**
   - Auto-prioritized action list for municipal, NHAI, and Indian Railways engineers (streetlight restoration, anti-glare median louvers, fog beacons, cattle crossing barriers) with **1-click CSV export**.
5. **Ready-to-Present Pitch Deck (`docs/PRESENTATION.html`)**
   - Keyboard-navigable browser slide deck ready for the hackathon demo.

---

## Repository Structure

```text
NightGuard-360/
├── README.md
├── LICENSE
├── .gitignore
├── requirements.txt
├── run_demo.py                     # One-click demo launcher (FastAPI or zero-dependency HTTP)
├── frontend/
│   ├── index.html                  # Main unified Command Center & Cockpit
│   ├── css/
│   │   └── styles.css              # Dark glassmorphic styling & alarm animations
│   └── js/
│       ├── data.js                 # Vehicle profiles, hardware BOM specs, corridor datasets
│       ├── scene3d.js              # Three.js 3D Road/Rail Simulator + 3D Hardware Explorer
│       ├── cv_webcam.js            # Live WebRTC/Canvas CV glare/darkness/thermal/radar engine
│       ├── risk_map.js             # Leaflet risk map, route comparison, Chart.js & CSV export
│       └── app.js                  # State orchestration, Web Audio alarm & backend sync
├── backend/
│   ├── app.py                      # FastAPI REST + WebSocket server + static file host
│   ├── vision_engine.py            # Python OpenCV visibility/glare/fog/obstacle analyzer
│   ├── route_engine.py             # Dynamic risk scoring & infrastructure priority engine
│   └── sample_data.json            # Realistic Hyderabad, Delhi & Vande Bharat sample data
└── docs/
    ├── ARCHITECTURE.md             # Edge-to-Cloud sensor fusion architecture
    ├── HARDWARE_BOM_AND_RETROFIT.md# Tiered Indian BOM & plug-and-play installation guide
    ├── PITCH_DECK_OUTLINE.md       # 8-slide speaking script + live judge demo choreography
    └── PRESENTATION.html           # Interactive full-screen HTML slide deck
```

---

## Quick Start (Zero Friction!)

### Option A: One-Click Launcher (Recommended)
```bash
python run_demo.py
```
- If `fastapi` & `uvicorn` are installed, launches the full-stack server at `http://localhost:8000`.
- Otherwise, automatically launches a zero-dependency local server at `http://localhost:8080` and opens your browser!

### Option B: Full-Stack Python OpenCV + FastAPI Mode
```bash
pip install -r requirements.txt
cd backend
uvicorn app:app --reload --port 8000
```
Open `http://localhost:8000` in Chrome or Edge.

### Option C: Instant Static Preview / GitHub Pages
Simply open `frontend/index.html` in a modern browser (or deploy `frontend/` to GitHub Pages). Every 3D visualizer, webcam glare analyzer, risk map, and CSV export runs seamlessly!

---

## 2-Minute Live Judge Demo Script

1. **Hook (20s):** Open Tab 1 → Click **3D Windshield Retrofit Hardware (Exploded)**, slide Exploded View to 80%, and point out the **Windshield Mount + 12V Power Plug** (*"Works on any existing vehicle—zero OEM changes needed"*).
2. **Multi-Sector 3D Simulation (40s):** Switch back to **3D Road / Rail Sensor Simulation** → Click **Delhi Dense Smog**, then **NH-44 High-Beam**, then **Vande Bharat Fog** → Turn **Audio Alarm: ON** and click **+ Spawn Sudden Hazard** to show Thermal + 77 GHz Radar lock, TTC calculation, and flashing cabin caution alarm.
3. **Live Physical Proof (30s):** Open Tab 2 (**Live Webcam CV Analyzer**) → Enable Laptop Webcam → **Cover the webcam** (darkness) and **shine a phone flashlight into the lens** (high-beam glare) to trigger real-time `AUTO-SWITCH: THERMAL + RADAR` → Click **Log Live Alert to Risk Map**.
4. **Platform Impact (30s):** Open Tab 3 (**Dynamic Visibility-Risk Map**) to show the newly logged red pin and **Fastest vs. Safest Route** comparison, then Tab 4 (**Authority Queue**) to export the CSV report for NHAI/Railways.
