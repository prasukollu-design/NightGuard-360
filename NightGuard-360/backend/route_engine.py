"""
NightGuard-360 — Dynamic Visibility-Risk Map & Authority Recommendation Engine
Manages crowd-sourced low-visibility hazard pings, computes route safety comparisons,
and generates prioritized infrastructure fixes for municipal, NHAI, and railway authorities.
"""

from __future__ import annotations
import json
import os
import time
from typing import Dict, Any, List

DATA_PATH = os.path.join(os.path.dirname(__file__), "sample_data.json")


class RiskMapEngine:
    def __init__(self) -> None:
        with open(DATA_PATH, "r", encoding="utf-8") as f:
            self.data: Dict[str, Any] = json.load(f)
        self.live_events: List[Dict[str, Any]] = []

    def get_all_corridors(self) -> Dict[str, Any]:
        return self.data["corridors"]

    def get_corridor(self, corridor_id: str) -> Dict[str, Any]:
        return self.data["corridors"].get(corridor_id, self.data["corridors"]["hyderabad_nh44"])

    def add_hazard_ping(self, corridor_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        corridor = self.get_corridor(corridor_id)
        new_id = f"HZ-LIVE-{len(self.live_events) + 1:03d}"
        record = {
            "id": new_id,
            "lat": float(payload.get("lat", corridor["center"][0])),
            "lng": float(payload.get("lng", corridor["center"][1])),
            "type": payload.get("type", "Low-Visibility Obstacle"),
            "severity": payload.get("severity", "Critical"),
            "visibility_score": float(payload.get("visibility_score", 22)),
            "sensor_mode": payload.get("sensor_mode", "THERMAL + RADAR"),
            "vehicle": payload.get("vehicle", "Retrofit Dashcam Unit"),
            "reports": 1,
            "note": payload.get("note", "Auto-logged by NightGuard-360 Edge Unit during low-visibility event."),
            "fix": payload.get("fix", "Inspect lighting & deploy smart reflective/fog beacons"),
            "timestamp": time.time(),
        }
        corridor["hazards"].insert(0, record)
        self.live_events.insert(0, record)
        return record

    def get_infrastructure_queue(self, corridor_id: str | None = None) -> List[Dict[str, Any]]:
        severity_weight = {"Critical": 3, "High": 2, "Medium": 1}
        items: List[Dict[str, Any]] = []

        corridors = (
            [self.get_corridor(corridor_id)]
            if corridor_id
            else list(self.data["corridors"].values())
        )

        for c in corridors:
            for h in c["hazards"]:
                priority_score = min(
                    100,
                    int(
                        severity_weight.get(h["severity"], 1) * 24
                        + (100 - h["visibility_score"]) * 0.35
                        + min(25, h.get("reports", 1))
                    ),
                )
                items.append({
                    "id": h["id"],
                    "corridor": c["name"],
                    "hazard_type": h["type"],
                    "severity": h["severity"],
                    "visibility_score": h["visibility_score"],
                    "reports": h.get("reports", 1),
                    "priority_score": priority_score,
                    "recommended_action": h["fix"],
                    "coordinates": [h["lat"], h["lng"]],
                })

        items.sort(key=lambda x: x["priority_score"], reverse=True)
        return items
