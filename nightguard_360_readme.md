# NightGuard-360

![WoxHack](https://img.shields.io/badge/WoxHack-PS%203.5%20Night--Time%20Safety-38bdf8?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Working%20Prototype-6ee7b7?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-FastAPI%20%2B%20OpenCV-c4b5fd?style=for-the-badge)
![Frontend](https://img.shields.io/badge/3D%20%26%20Maps-Three.js%20%2B%20Leaflet.js-fcd34d?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-slate?style=for-the-badge)

> **Retrofit, Not Replace.**  
> A plug-and-play multi-sensor dashcam (**RGB + LWIR Thermal + 77 GHz mmWave Radar**) and crowd-sourced visibility-risk platform built for **WoxHack (SYNTA[X] Club, Woxsen University)** — **Problem Statement 3.5: Night-Time Transportation Safety**.

---

## The Problem

Standard headlights and optical dashcams fail when drivers need them most:
* **Unlit Highways & High-Beam Glare:** Night-time trucks and cars on corridors like NH-44 face dead streetlights, blinding oncoming LED beams, parked unlit lorries, pedestrians, and stray cattle.
* **Severe Urban Smog:** Winter smog in cities like Delhi-NCR drops optical visibility below 15–20 meters.
* **High-Speed Rail Fog:** Dense fog along corridors like the **Vande Bharat Express** routes forces delays or creates track-intrusion hazards.
* **The Adoption Gap:** Factory ADAS only ships on expensive new vehicles, leaving the vast majority of existing Indian cars, lorries, and locomotives unprotected.

---

## Our Solution

**NightGuard-360** upgrades any existing vehicle in under two minutes. It mounts onto the windshield and plugs into a standard **12V / 24V / USB-C power supply**—requiring zero factory modifications.

1. **Adaptive Auto-Switch:** Under normal conditions, the unit runs on an optical RGB camera. The moment it detects darkness, harsh oncoming glare, or thick fog/smog, it automatically switches to **LWIR Thermal + 77 GHz mmWave Radar Fusion**.
2. **All-Weather Obstacle Detection & Yielding Alerts:** Thermal imaging cuts through darkness and headlight glare to isolate warm bodies (pedestrians, stray animals), while 77 GHz radar penetrates dense smog and fog to calculate exact distance and Time-to-Collision (TTC)—firing an instant cabin caution alarm and warning light.
3. **Crowd-Sourced Risk Map & Safer Routes:** Every low-visibility trigger logs a lightweight geo-tagged ping (asynchronously when connectivity is available) to build **Dynamic Visibility-Risk Maps**, recommend **Safer Lit Routes**, and generate prioritized **Infrastructure Action Queues** for municipal, NHAI, and railway authorities.

---

## Key Features in This Prototype

* **3D Interactive Visualizer & Yielding Simulator (`Three.js`)**
  * **Road & Rail Simulation:** Switch live between **Passenger Car (Delhi Smog)**, **Heavy Truck (NH-44)**, and **Vande Bharat Express (Rail Fog)**. Adjust Darkness, Smog/Fog, and Headlight Glare to watch automatic `RGB → Thermal + Radar` switching. When a crossing pedestrian or stray cattle is detected, the vehicle illuminates its brake lights, **slows down, stops to let the obstacle pass**, and smoothly resumes speed.
  * **3D Retrofit Hardware Explorer:** Interactive exploded-view 3D model of the windshield-mounted unit showing the 3M/suction mount, STARVIS RGB lens, Germanium LWIR thermal lens, 77 GHz gold patch-antenna radar array, Edge AI NPU + supercapacitor PCB, cabin caution LED bar, and 12V/USB-C power plug.
* **Live Camera Auto-Switch Test (`HTML5 Canvas` / `OpenCV`)**
  * Enable your laptop webcam and **cover the lens** (darkness) or **shine a phone flashlight** (high-beam glare) to trigger live Thermal Ironbow visualization, 77 GHz Radar PPI scope, and 1-click hazard logging to the risk map.
* **Dynamic Visibility-Risk Map & Authority Queue (`Leaflet.js`)**
  * Interactive dark-mode maps for **Hyderabad NH-44/ORR**, **Delhi-NCR Smog Belt**, and **Vande Bharat Delhi–Agra Rail Line**.
  * Compare **Fastest Route vs. Safest Lit Route** and export prioritized infrastructure repair lists (streetlights, anti-glare louvers, fog beacons) as CSV.

---

## System Architecture

```text
[Existing Vehicle Windshield Unit — 100% Offline Edge Safety (<25ms)]
  ├── Optical RGB Camera ──► Scores Luminance, Glare %, Fog Contrast
  ├── Auto-Switch Engine ──► Triggers LWIR Thermal + 77 GHz Radar on Low Visibility
  └── Cabin Caution HMI  ──► Audio Alarm + Directional Warning LED (Car / Truck / Rail thresholds)
                │
                ▼ (Async lightweight GPS ping when 4G/LTE is available)
[Cloud Visibility-Risk Platform]
  ├── Dynamic Visibility-Risk Map (Color-coded dark, glare & fog corridors)
  ├── Safer Route Recommender (Fastest vs. Well-Lit Safe Corridor)
  └── Authority Infrastructure Queue (Prioritized CSV reports for NHAI / Municipal / Railways)
```

---

## Quick Start

### Option 1: One-Click Demo Launcher (Zero Setup Required)
```bash
git clone https://github.com/<your-username>/NightGuard-360.git
cd NightGuard-360
python run_demo.py
```
* Automatically launches the full **FastAPI + OpenCV** server on `http://localhost:8000` if dependencies are installed, or falls back seamlessly to a zero-dependency local server on `http://localhost:8080` and opens your browser.

### Option 2: Full-Stack Python Backend (FastAPI + OpenCV)
```bash
pip install -r requirements.txt
python run_demo.py
```
Open `http://localhost:8000` in Chrome or Edge.

---

## Repository Structure

```text
NightGuard-360/
├── README.md
├── LICENSE
├── requirements.txt                # FastAPI, Uvicorn, OpenCV, NumPy, WebSockets
├── run_demo.py                     # 1-click launcher (FastAPI or zero-setup HTTP)
├── frontend/
│   ├── index.html                  # Clean Dark Glassmorphic Command Center
│   ├── css/styles.css              # Dual-tone pastel dark UI & status beacons
│   └── js/
│       ├── scene3d.js              # Three.js 3D Yielding Simulator + Exploded Hardware
│       ├── cv_webcam.js            # Real-time webcam glare/darkness/thermal/radar CV
│       ├── risk_map.js             # Leaflet visibility-risk map, routing & CSV export
│       ├── data.js                 # Vehicle profiles, BOM specs & Indian corridors
│       └── app.js                  # State orchestration & Web Audio caution alarm
├── backend/
│   ├── app.py                      # FastAPI REST + WebSocket server
│   ├── vision_engine.py            # Python OpenCV visibility & sensor-switch engine
│   ├── route_engine.py             # Risk aggregation & infrastructure priority queue
│   └── sample_data.json            # Hyderabad, Delhi & Vande Bharat telemetry data
└── docs/
    ├── PRESENTATION.html           # Interactive full-screen pitch slides
    ├── PITCH_DECK_OUTLINE.md       # Speaking script & judge Q&A cheat sheet
    ├── ARCHITECTURE.md             # Edge-to-Cloud technical architecture
    └── HARDWARE_BOM_AND_RETROFIT.md# Tiered Indian BOM & plug-and-play install guide
```

---

## Tiered Scalability (India Context)

| Deployment Tier | Target Vehicles | Key Sensors | Est. Scaled BOM (INR) |
| :--- | :--- | :--- | :---: |
| **Tier 1: Retrofit Kit** | Existing Passenger Cars, Cabs, Small Trucks | STARVIS RGB + Near-IR CMOS + 24/77 GHz Radar + 12V/USB-C | ~₹10,900 |
| **Tier 2: Fleet & Rail Pro Pod** | Long-Haul Lorries, Buses, Vande Bharat Locomotives | STARVIS RGB + LWIR Germanium Thermal + Long-Range 77 GHz Radar | ~₹19,500 |

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.