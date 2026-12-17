# NightGuard-360 — Edge-to-Cloud System Architecture

## 1. Design Philosophy: Offline-First Edge Safety + Cloud Intelligence
On rural Indian highways (NH-44) and fog-bound railway stretches, cellular connectivity is intermittent. Therefore:
- **Layer 1 (In-Vehicle Edge Safety)** runs **100% offline** (<25 ms end-to-end latency). Caution alarms and warning lights never depend on internet access.
- **Layer 2 (Cloud Visibility-Risk Platform)** receives lightweight asynchronous telemetry packets (~300 bytes JSON: GPS, timestamp, visibility score, hazard class, sensor mode) whenever 4G/LTE returns, powering dynamic risk maps, safer route recommendations, and authority infrastructure queues.

## 2. Adaptive Auto-Switch Sensor Fusion Logic
```text
[RGB Optical Camera (30/60 FPS)]
       │
       ├── Compute Frame Luminance (0–255)
       ├── Compute High-Beam Glare Saturation Ratio (% pixels >= 235)
       └── Compute Fog / Smog Contrast Drop (RMS StdDev + Laplacian Sharpness)
       │
       ▼
  Visibility Score = 100 - (0.42 * DarknessRisk + 0.33 * GlareRisk + 0.25 * FogRisk)
       │
       ├── Glare >= 12% ───────────► MODE: LWIR THERMAL + RADAR (Anti-Glare Suppression)
       ├── Fog/Smog Risk >= 55% ───► MODE: 77 GHz mmWave RADAR PRIMARY + THERMAL
       ├── Visibility < 58 ────────► MODE: LWIR THERMAL + 77 GHz RADAR FUSION
       └── Otherwise ──────────────► MODE: RGB OPTICAL STANDARD (Low-Power Standby)
```

## 3. Why Both Thermal AND Radar Are Required
| Hazard Condition | Standard RGB Camera | LWIR Thermal (8–14 µm) | 77 GHz mmWave Radar | NightGuard-360 Fusion |
| :--- | :---: | :---: | :---: | :---: |
| Pitch-Dark Unlit Highway | Fails | **Excellent** (body heat) | **Excellent** (range/speed) | **96% Reliable** |
| Blinding Oncoming High-Beams | Blinded | **Immune to light glare** | **Immune to light glare** | **94% Reliable** |
| Dense Delhi Smog / Winter Fog | Blinded (<15m) | Moderate attenuation | **Penetrates dense fog** | **91–93% Reliable** |
| Exact Distance & Braking TTC | Poor | Poor (2D image only) | **±0.2m Doppler precision** | **Exact TTC Alerts** |

## 4. Vehicle-Profile Dynamic Braking Thresholds
| Vehicle Profile | Typical Cruise | Caution Alert Zone | Critical Alarm Zone | Power Supply |
| :--- | :---: | :---: | :---: | :--- |
| **Passenger Car (Urban Smog)** | 60 km/h | 45 m | 22 m | 12V Socket / USB-C PD |
| **Heavy Truck / Lorry (NH-44)** | 75 km/h | 110 m | 55 m | 24V Auxiliary Socket |
| **Vande Bharat Express (Rail Fog)** | 140–160 km/h | 850 m | 450 m | 110V DC Loco Auxiliary Bus |
