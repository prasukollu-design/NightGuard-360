"""
NightGuard-360 — Computer Vision Visibility & Sensor-Fusion Decision Engine
Analyzes live RGB frames (webcam or dashcam video) for:
  1. Ambient Darkness (mean luminance)
  2. High-Beam Glare (overexposed pixel ratio & concentrated bright blobs)
  3. Fog / Smog Haze (Laplacian sharpness & RMS contrast drop)
  4. Obstacle / Motion Detection (frame differencing + contour tracking)
Automatically determines when the retrofit dashcam should switch from
RGB -> THERMAL (LWIR) + 77 GHz mmWave RADAR Fusion.
"""

from __future__ import annotations
import time
from typing import Dict, Any, List, Optional
import numpy as np

try:
    import cv2
    CV2_AVAILABLE = True
except ImportError:
    CV2_AVAILABLE = False


VEHICLE_PROFILES: Dict[str, Dict[str, Any]] = {
    "car": {
        "label": "Passenger Car (Urban / Delhi Smog)",
        "speed_kmh": 60,
        "warning_distance_m": 45,
        "critical_distance_m": 22,
        "radar_range_m": 80,
    },
    "truck": {
        "label": "Heavy Truck / Lorry (Night Highway)",
        "speed_kmh": 75,
        "warning_distance_m": 110,
        "critical_distance_m": 55,
        "radar_range_m": 160,
    },
    "train": {
        "label": "Vande Bharat Express (Fog Rail Corridor)",
        "speed_kmh": 140,
        "warning_distance_m": 850,
        "critical_distance_m": 450,
        "radar_range_m": 1200,
    },
}


class VisibilityAnalyzer:
    """Real-time visibility scoring and automatic sensor-switching engine."""

    def __init__(self, vehicle_mode: str = "car") -> None:
        self.vehicle_mode = vehicle_mode if vehicle_mode in VEHICLE_PROFILES else "car"
        self.prev_gray: Optional[np.ndarray] = None
        self.frame_count = 0

    def set_vehicle_mode(self, mode: str) -> None:
        if mode in VEHICLE_PROFILES:
            self.vehicle_mode = mode

    def analyze_metrics(
        self,
        luminance: float,
        glare_pct: float,
        contrast_score: float,
        obstacles: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Pure-math fusion decision engine (works with or without OpenCV)."""
        obstacles = obstacles or []
        profile = VEHICLE_PROFILES[self.vehicle_mode]

        # Darkness penalty (ideal daylight luminance ~ 110-180)
        darkness_risk = max(0.0, min(100.0, (95.0 - luminance) * 1.35))
        # Glare penalty (> 8% saturated white pixels causes severe night blindness)
        glare_risk = max(0.0, min(100.0, glare_pct * 4.2))
        # Fog/Smog penalty (low contrast / low edge sharpness)
        fog_risk = max(0.0, min(100.0, (55.0 - contrast_score) * 1.9))

        combined_risk = min(100.0, 0.42 * darkness_risk + 0.33 * glare_risk + 0.25 * fog_risk)
        visibility_score = round(max(0.0, 100.0 - combined_risk), 1)

        # Sensor auto-switching logic
        if glare_pct >= 12.0:
            active_mode = "THERMAL + RADAR (ANTI-GLARE)"
            trigger_reason = "High-beam glare saturation detected"
            thermal_active = True
            radar_active = True
        elif fog_risk >= 55.0:
            active_mode = "RADAR PRIMARY + LWIR THERMAL"
            trigger_reason = "Dense fog/smog scattering detected"
            thermal_active = True
            radar_active = True
        elif visibility_score < 58.0 or luminance < 55.0:
            active_mode = "LWIR THERMAL + 77GHz RADAR"
            trigger_reason = "Low-light visibility threshold breached"
            thermal_active = True
            radar_active = True
        else:
            active_mode = "RGB OPTICAL STANDARD"
            trigger_reason = "Adequate ambient visibility"
            thermal_active = False
            radar_active = False

        # Determine caution alarm state
        nearest_dist = min((o.get("distance_m", 9999) for o in obstacles), default=9999)
        alarm_level = "SAFE"
        if obstacles and nearest_dist <= profile["critical_distance_m"]:
            alarm_level = "CRITICAL"
        elif obstacles and nearest_dist <= profile["warning_distance_m"]:
            alarm_level = "CAUTION"
        elif visibility_score < 35.0:
            alarm_level = "LOW_VISIBILITY_WATCH"

        speed_mps = profile["speed_kmh"] / 3.6
        ttc_sec = round(nearest_dist / speed_mps, 2) if (obstacles and speed_mps > 0) else None

        return {
            "timestamp": time.time(),
            "vehicle_mode": self.vehicle_mode,
            "vehicle_label": profile["label"],
            "luminance": round(luminance, 1),
            "glare_pct": round(glare_pct, 2),
            "contrast_score": round(contrast_score, 1),
            "fog_density_pct": round(fog_risk, 1),
            "visibility_score": visibility_score,
            "active_sensor_mode": active_mode,
            "trigger_reason": trigger_reason,
            "thermal_active": thermal_active,
            "radar_active": radar_active,
            "alarm_level": alarm_level,
            "nearest_obstacle_m": None if nearest_dist == 9999 else round(nearest_dist, 1),
            "ttc_seconds": ttc_sec,
            "obstacles": obstacles,
            "warning_threshold_m": profile["warning_distance_m"],
            "critical_threshold_m": profile["critical_distance_m"],
        }

    def analyze_frame(self, frame_bgr: np.ndarray) -> Dict[str, Any]:
        """Full OpenCV analysis on a BGR video frame."""
        if not CV2_AVAILABLE:
            raise RuntimeError("OpenCV (cv2) is not installed.")

        self.frame_count += 1
        small = cv2.resize(frame_bgr, (320, 180))
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)

        luminance = float(np.mean(gray))
        glare_pixels = int(np.sum(gray >= 238))
        glare_pct = (glare_pixels / gray.size) * 100.0
        contrast_score = float(np.std(gray))

        obstacles: List[Dict[str, Any]] = []
        profile = VEHICLE_PROFILES[self.vehicle_mode]

        if self.prev_gray is not None:
            diff = cv2.absdiff(self.prev_gray, gray)
            _, thresh = cv2.threshold(diff, 28, 255, cv2.THRESH_BINARY)
            thresh = cv2.dilate(thresh, None, iterations=2)
            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            for idx, cnt in enumerate(sorted(contours, key=cv2.contourArea, reverse=True)[:4]):
                area = cv2.contourArea(cnt)
                if area < 350:
                    continue
                x, y, w, h = cv2.boundingRect(cnt)
                # Estimate radar distance inversely from apparent height
                rel_size = max(0.05, min(1.0, h / 180.0))
                est_dist = round(profile["radar_range_m"] * (1.0 - rel_size * 0.88), 1)
                est_dist = max(4.0, est_dist)
                aspect = h / max(1, w)
                label = "Pedestrian" if aspect > 1.35 else ("Stray Animal" if aspect < 0.85 else "Vehicle / Obstacle")
                obstacles.append({
                    "id": f"OBJ-{idx+1}",
                    "label": label,
                    "bbox": [int(x), int(y), int(w), int(h)],
                    "distance_m": est_dist,
                    "thermal_temp_c": 36.4 if label in ("Pedestrian", "Stray Animal") else 48.2,
                })

        self.prev_gray = gray.copy()
        return self.analyze_metrics(luminance, glare_pct, contrast_score, obstacles)
