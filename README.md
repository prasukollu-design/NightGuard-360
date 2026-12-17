# NightGuard-360

![WoxHack 2026](https://img.shields.io/badge/WoxHack-2026-7dd3fc?style=flat-square)
![Track](https://img.shields.io/badge/PS%203.5-Night--Time%20Safety-c4b5fd?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.10%2B-6ee7b7?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20OpenCV-fcd34d?style=flat-square)
![Three.js](https://img.shields.io/badge/3D-Three.js-38bdf8?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-slate?style=flat-square)

**Plug-and-Play Multi-Sensor Retrofit Dashcam & Visibility-Risk Platform**  
Built for **WoxHack (SYNTA[X] Club, School of Technology, Woxsen University)** — **Logistics & Transportation, Problem Statement 3.5: Night-Time Transportation Safety**.

---

## Overview

**Retrofit, Not Replace.** NightGuard-360 upgrades a standard aftermarket dashcam into an adaptive **RGB + LWIR Thermal + 77 GHz mmWave Radar** safety system designed to mount onto **existing cars, trucks, lorries, and locomotives** using a regular 12V / 24V / USB-C power supply—no newly manufactured ADAS vehicle required.

1. **Retrofit Any Existing Vehicle** — Mounts on the windshield (with an exterior weatherproof sensor pod option for LWIR thermal optics) and plugs into standard cabin power.
2. **Auto-Switch on Low Visibility** — Continuously monitors darkness, oncoming high-beam glare, and smog/fog contrast drop, automatically switching from RGB to **Thermal + 77 GHz Radar fusion**.
3. **Alert, Yield & Map Danger** — Triggers audible and visual cabin caution warnings tuned to vehicle braking distance, demonstrates adaptive slowing and waiting for crossing obstacles to pass, and logs lightweight geo-tagged pings to power **Dynamic Visibility-Risk Maps**, **Safer Lit Routes**, and **Priority Infrastructure Fix Queues**.

---

## Features

### 1. 3D Interactive Visualizer (`Three.js`)
* **Road & Rail Simulation:** Live 3D night-safety simulator across **Passenger Car (Delhi Smog)**, **Heavy Truck / Lorry (NH-44 Night Highway)**, and **Vande Bharat Express (Dense Fog Rail Corridor)**.
  * **Adaptive Slow-Down & Yield Physics:** When a pedestrian or stray cattle crosses ahead, Thermal + Radar locks on, rear red brake lights illuminate, a safety stop line activates, the vehicle smoothly brakes to `0 km/h`, waits for the obstacle to pass, and resumes cruise speed once clear.
  * **Scenario Presets & Environment Controls:** One-click presets (*Clear Road*, *Delhi Smog*, *High-Beam Glare*, *Vande Bharat Fog*) plus real-time sliders for **Night Darkness**, **Smog / Fog Density**, and **Headlight Glare**.
* **Retrofit Hardware 3D (Exploded View):** Interactive 3D assembly featuring a **0–100% Exploded View** slider, toggleable **Sensor FOV Cones**, **Caution LED test**, and clickable components (windshield mount, anodized heat-sink chassis, Sony STARVIS-2 RGB lens, Germanium LWIR thermal lens, 77 GHz planar patch-antenna radar array, Edge AI NPU + supercapacitor PCB, caution bar, and 12V/USB-C plug).

### 2. Live Camera Test (`WebRTC` / `HTML5 Canvas` + Optional `OpenCV`)
* Three-panel real-time view: **Optical RGB Input**, **Thermal (FLIR Ironbow) + Obstacle Lock**, and **77 GHz Radar PPI Scope**.
* Works with a **laptop webcam** (cover the lens for darkness or shine a phone flashlight to trigger anti-glare Thermal + Radar switching) or the built-in **Demo Night Feed** with **Glare Test** and **Smog Test** toggles.
* One-click **Pin Alert to Map** logs live camera alerts straight onto the risk map.

### 3. Risk Map, Safe Routes & Authority Queue (`Leaflet.js`)
* Interactive dark-mode visibility-risk maps across three corridors:
  * **Hyderabad — NH-44 & Outer Ring Road**
  * **Delhi-NCR — Severe Winter Smog Belt**
  * **Vande Bharat Express — Delhi–Agra Fog Rail Line**
* Compares **Fastest Route (Higher Risk)** against **Recommended Safe Route** with safety scores and hazard counts.
* Auto-ranks **Priority Infrastructure Fixes** (LED streetlight restoration, anti-glare median louvers, fog-guide strobes, crossing beacons) with one-click **Export Authority CSV** for municipal, NHAI, and railway engineers.

### 4. Ready-to-Present Pitch Deck
* Full-screen, arrow-key navigable HTML presentation (`docs/PRESENTATION.html`) and judge Q&A cheat sheet (`docs/PITCH_DECK_OUTLINE.md`).

---

## Architecture & Auto-Switch Logic

Collision detection and caution alerts run **100% offline on the edge** (zero internet dependency on remote highways or rail stretches), while lightweight ~300-byte GPS telemetry packets sync asynchronously to update the cloud risk map whenever signal returns.

```text
[RGB Optical Camera]
        │
        ├── Ambient luminance (darkness)
        ├── High-beam glare saturation (%)
        └── Fog / smog contrast drop (RMS std dev)
        │
        ▼
  Visibility Score = 100 - min(100, 0.42·DarknessRisk + 0.33·GlareRisk + 0.25·FogRisk)
        │
        ├── High-beam glare spike ──► LWIR Thermal + Radar (Anti-Glare)
        ├── Dense fog / smog      ──► 77 GHz Radar Primary + Thermal
        ├── Low overall score     ──► LWIR Thermal + 77 GHz Radar Fusion
        └── Clear road            ──► RGB Optical Standard (Low-Power Standby)
```

### Vehicle Profiles (Simulated Thresholds)

| Vehicle Profile | Typical Cruise | Caution Zone | Critical Zone | Radar Range | Power Interface |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Passenger Car** (Urban Smog) | 60 km/h | 45 m | 22 m | 80 m | 12V Socket / USB-C PD |
| **Heavy Truck / Lorry** (NH-44) | 75 km/h | 110 m | 55 m | 160 m | 24V Cabin Port / USB-C |
| **Vande Bharat Express** (Rail Fog) | 140 km/h | 850 m | 450 m | 1,200 m | 110V DC Loco Auxiliary Bus |

> **Optical Note:** Because laminated silica windshields attenuate 8–14 µm LWIR radiation, the **Tier 1 interior windshield kit** (~₹10,900 estimated scaled BOM) pairs **77 GHz radar** (passes cleanly through glass) with **Near-IR CMOS**, while the **Tier 2 commercial/rail pro pod** (~₹18,500–₹24,000 estimated) mounts the LWIR thermal sensor externally (grille, roof, or locomotive nose) wired to the cabin alert bar.

---

## Repository Structure

```text
NightGuard-360/
├── .gitignore
├── LICENSE                           # MIT License
├── README.md
├── requirements.txt                  # FastAPI, Uvicorn, OpenCV, NumPy, Pydantic, WebSockets
├── run_demo.py                       # One-click launcher (FastAPI or built-in HTTP server)
├── frontend/
│   ├── index.html                    # Clean 3-tab dark glassmorphic interface
│   ├── css/
│   │   └── styles.css                # Pastel dual-tone theme & status beacon animations
│   └── js/
│       ├── data.js                   # Vehicle profiles, hardware specs & corridor datasets
│       ├── scene3d.js                # Three.js 3D simulator (yielding physics) & hardware model
│       ├── cv_webcam.js              # Live webcam / synthetic glare, thermal & radar engine
│       ├── risk_map.js               # Leaflet risk map, route comparison & CSV export
│       └── app.js                    # UI controller, Web Audio caution tone & backend sync
├── backend/
│   ├── app.py                        # FastAPI REST + WebSocket server & static file host
│   ├── vision_engine.py              # Python OpenCV visibility, glare, fog & obstacle analyzer
│   ├── route_engine.py               # Hazard aggregation & infrastructure priority ranking
│   └── sample_data.json              # Hyderabad NH-44, Delhi Smog & Vande Bharat datasets
└── docs/
    ├── ARCHITECTURE.md               # Edge-to-cloud sensor fusion architecture
    ├── HARDWARE_BOM_AND_RETROFIT.md  # Retrofit installation guide & tiered INR BOM
    ├── PITCH_DECK_OUTLINE.md         # Speaking script & judge Q&A cheat sheet
    └── PRESENTATION.html             # Arrow-key navigable HTML slide deck
```

---

## Quick Start

### 1. Clone the Repository
```bash
git clone [https://github.com/](https://github.com/)<your-username>/NightGuard-360.git
cd NightGuard-360
```

### 2. Run Immediately (Zero Extra Installs)
```bash
python run_demo.py
```
* Launches the interactive web app at `http://localhost:8080` using Python's built-in HTTP server (or `http://localhost:8000` if FastAPI is installed) and opens your browser automatically.

### 3. Optional: Enable Full-Stack FastAPI + OpenCV Backend
```bash
pip install -r requirements.txt
python run_demo.py
```
* Starts `uvicorn` on `http://localhost:8000` and updates the top-right status pill to **FastAPI Online**.

**Backend API Endpoints:**
* `GET /api/health` — Backend & OpenCV status
* `GET /api/corridors` & `GET /api/corridors/{corridor_id}` — Corridor routes and logged hazards
* `POST /api/hazards/report` — Log a live hazard telemetry ping
* `GET /api/infrastructure` — Priority-ranked infrastructure repair queue
* `POST /api/analyze-metrics` — Server-side visibility & sensor-switch scoring
* `WS /ws/telemetry` — Live OpenCV webcam telemetry WebSocket stream

---

## 2-Minute Live Demo Flow

1. **3D Simulator (45s):** Open **3D Visualizer** → toggle **Sound: On** → click **Delhi Smog** or **Vande Bharat Fog** → click **Trigger Obstacle Crossing** to watch the vehicle detect the crossing pedestrian/cattle, light rear brake lights, brake to `0 km/h`, wait for it to pass, and smoothly resume.
2. **Retrofit Hardware (20s):** Switch to **Retrofit Hardware 3D** → drag **Exploded View** to 80% → click **12V/USB-C Plug** and **77 GHz Radar**.
3. **Live Camera Test (30s):** Open **Live Camera Test** → click **Use Laptop Webcam** → cover the lens or shine a phone flashlight to trigger live Thermal + Radar switching → click **Pin Alert to Map**.
4. **Risk Map & Authority Export (25s):** Open **Risk Map & Routes** to show the newly pinned alert, **Fastest vs. Recommended Safe Route**, and click **Export Authority CSV**.

---

## Tech Stack

* **Frontend:** HTML5, Tailwind CSS, Three.js + OrbitControls, Leaflet.js, Web Audio API, HTML5 Canvas
* **Backend:** Python 3.10+, FastAPI, Uvicorn, OpenCV, NumPy, Pydantic, WebSockets
* **Deployment:** Runs locally via `run_demo.py`, full-stack via `uvicorn`, or as a static site (`frontend/`) on GitHub Pages

---

## Team

* **Team Name:** `Bounty Coders`
* **Members:** `Prasanna Kollu`, `Vishnu Mirapa`, `Pareddy Ishanth Reddy`, ` Mitul Saraswat`
* **Institution:** Woxsen University, Hyderabad

---

## License

Released under the [MIT License](LICENSE).
