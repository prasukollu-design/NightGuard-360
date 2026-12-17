# WoxHack Final Pitch Script & Judge Q&A Cheat Sheet

## 8-Slide Structure (4–5 Minutes Total)
1. **Title & Hook:** *NightGuard-360 — Retrofit, Not Replace.* Why 60%+ of fatal highway & winter-fog incidents happen when optical vision fails.
2. **The Real-World Problem (India Context):** Pitch-dark NH-44 stretches, blinding oncoming LED high-beams, Delhi AQI 450+ smog walls, and Vande Bharat winter fog delays. Existing ADAS only ships on ₹20L+ brand-new cars.
3. **Our Solution (Plug-and-Play Hardware):** Windshield-mounted multi-sensor dashcam plugging into a regular 12V/USB-C socket on **any existing vehicle**.
4. **How Auto-Switch Sensor Fusion Works:** RGB monitors visibility → drops below threshold → switches seamlessly to **LWIR Thermal (kills darkness & glare)** + **77 GHz Radar (penetrates smog & fog)** → fires cabin caution alarm & light.
5. **Multi-Sector Scalability:** Passenger Cars (Delhi Smog) • Heavy Trucks/Lorries (NH-44) • Vande Bharat Express (Fog Rail Corridors).
6. **Edge-to-Cloud Platform (PS 3.5 Complete Coverage):** Crowd-sourced Dynamic Visibility-Risk Maps + Fastest vs. Safest Lit Routes + Auto-prioritized Authority Infrastructure Queue (NHAI / Municipal / Railways).
7. **LIVE DEMO (2 Minutes):**
   - Step 1: 3D Exploded Hardware Model → highlight 12V plug & windshield mount.
   - Step 2: 3D Driving/Rail Simulator → click *Delhi Smog* & *Vande Bharat Fog* → spawn sudden obstacle → show Thermal/Radar lock + alarm.
   - Step 3: Live Webcam CV → **shine phone flashlight into webcam** → instant `ANTI-GLARE THERMAL+RADAR` trigger → log pin to map.
   - Step 4: Show live red pin on Risk Map + Safest Route + export Authority CSV.
8. **Business Model & Impact:** Tiered ₹10.9k consumer/truck kit & ₹19k fleet/rail pod + SaaS visibility telemetry API for insurers, NHAI, and Indian Railways.

## Tough Judge Questions & Crisp Answers
- **Q: "Isn't LWIR thermal blocked by standard laminated glass windshields?"**
  - *A:* Great engineering catch! Standard silica glass absorbs 8–14 µm LWIR. That's why our **Tier 1 interior windshield kit** pairs **77 GHz Radar (which penetrates glass/plastic cleanly)** with **Near-IR CMOS**, while our **Tier 2 LWIR Thermal pod** uses a clip-on exterior grille/roof/locomotive-nose module connected via a single weatherproof power/data cable into the cabin display!
- **Q: "What if there is no mobile network on remote highways or rail tracks?"**
  - *A:* All obstacle detection, sensor switching, and cabin caution alarms execute **100% offline on the edge NPU (<25ms)**. Only the tiny 300-byte GPS risk-map telemetry syncs asynchronously when signal returns.
- **Q: "How do you prevent false alarms in busy Indian traffic?"**
  - *A:* Alerts only escalate when **both** conditions hold: (1) low-visibility mode is active AND (2) Radar Doppler velocity confirms a closing obstacle inside the vehicle's dynamic Time-to-Collision (TTC) envelope.
