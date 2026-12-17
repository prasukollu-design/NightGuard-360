"""
NightGuard-360 — FastAPI Full-Stack Server
Serves the interactive 3D & Live Dashcam Web App alongside REST + WebSocket APIs
for real-time OpenCV visibility analysis and crowd-sourced risk mapping.
"""

from __future__ import annotations
import asyncio
import os
from typing import Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

from vision_engine import VisibilityAnalyzer, VEHICLE_PROFILES, CV2_AVAILABLE
from route_engine import RiskMapEngine

try:
    import cv2
except ImportError:
    cv2 = None

app = FastAPI(
    title="NightGuard-360 API",
    description="Plug-and-Play Multi-Sensor Night-Time Transportation Safety Platform (WoxHack PS 3.5)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

analyzer = VisibilityAnalyzer(vehicle_mode="car")
risk_engine = RiskMapEngine()

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))


class MetricsInput(BaseModel):
    vehicle_mode: str = "car"
    luminance: float = 40.0
    glare_pct: float = 5.0
    contrast_score: float = 35.0
    obstacle_distance_m: Optional[float] = None
    obstacle_label: str = "Pedestrian"


class HazardReportInput(BaseModel):
    corridor_id: str = "hyderabad_nh44"
    lat: Optional[float] = None
    lng: Optional[float] = None
    type: str = "Low-Visibility Obstacle"
    severity: str = "Critical"
    visibility_score: float = 20.0
    sensor_mode: str = "THERMAL + RADAR"
    vehicle: str = "Retrofit Dashcam Unit"
    note: str = "Auto-logged by NightGuard-360 edge sensor fusion unit."
    fix: str = "Deploy smart fog beacons and anti-glare barriers"


@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "project": "NightGuard-360",
        "opencv_enabled": CV2_AVAILABLE,
        "profiles": list(VEHICLE_PROFILES.keys()),
    }


@app.get("/api/corridors")
def list_corridors():
    return risk_engine.get_all_corridors()


@app.get("/api/corridors/{corridor_id}")
def get_corridor(corridor_id: str):
    return risk_engine.get_corridor(corridor_id)


@app.post("/api/hazards/report")
def report_hazard(report: HazardReportInput):
    corridor = risk_engine.get_corridor(report.corridor_id)
    payload = report.model_dump()
    if payload["lat"] is None:
        payload["lat"] = corridor["center"][0]
    if payload["lng"] is None:
        payload["lng"] = corridor["center"][1]
    record = risk_engine.add_hazard_ping(report.corridor_id, payload)
    return {"status": "logged", "hazard": record}


@app.get("/api/infrastructure")
def get_infrastructure_queue(corridor_id: Optional[str] = None):
    return {"queue": risk_engine.get_infrastructure_queue(corridor_id)}


@app.post("/api/analyze-metrics")
def analyze_metrics(data: MetricsInput):
    analyzer.set_vehicle_mode(data.vehicle_mode)
    obstacles = []
    if data.obstacle_distance_m is not None:
        obstacles.append({
            "id": "OBJ-1",
            "label": data.obstacle_label,
            "distance_m": data.obstacle_distance_m,
            "thermal_temp_c": 36.5,
        })
    return analyzer.analyze_metrics(data.luminance, data.glare_pct, data.contrast_score, obstacles)


@app.websocket("/ws/telemetry")
async def webcam_telemetry_ws(websocket: WebSocket):
    """Streams real-time OpenCV webcam visibility & sensor-switch telemetry."""
    await websocket.accept()
    cap = cv2.VideoCapture(0) if (CV2_AVAILABLE and cv2 is not None) else None
    try:
        while True:
            if cap is not None and cap.isOpened():
                ret, frame = cap.read()
                if ret:
                    result = analyzer.analyze_frame(frame)
                    await websocket.send_json(result)
                else:
                    await websocket.send_json(analyzer.analyze_metrics(38.0, 14.5, 24.0))
            else:
                await websocket.send_json(analyzer.analyze_metrics(38.0, 14.5, 24.0))
            await asyncio.sleep(0.25)
    except WebSocketDisconnect:
        pass
    finally:
        if cap is not None:
            cap.release()


# Serve Frontend
if os.path.isdir(FRONTEND_DIR):
    app.mount("/css", StaticFiles(directory=os.path.join(FRONTEND_DIR, "css")), name="css")
    app.mount("/js", StaticFiles(directory=os.path.join(FRONTEND_DIR, "js")), name="js")

    @app.get("/")
    def serve_index():
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
