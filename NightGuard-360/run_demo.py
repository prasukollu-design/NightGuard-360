"""
One-Click Demo Launcher for NightGuard-360 (WoxHack)
Starts the FastAPI server if dependencies are installed, or falls back cleanly
to Python's built-in HTTP server so the interactive 3D & Webcam prototype
runs immediately on any laptop.
"""
import os
import sys
import time
import threading
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.join(ROOT, "frontend")
BACKEND = os.path.join(ROOT, "backend")


def open_browser(url: str) -> None:
    time.sleep(1.4)
    webbrowser.open(url)


def main() -> None:
    try:
        import fastapi  # noqa: F401
        import uvicorn
        sys.path.insert(0, BACKEND)
        print("\n[NightGuard-360] Starting Full-Stack FastAPI + OpenCV Server on http://localhost:8000 ...")
        threading.Thread(target=open_browser, args=("http://localhost:8000",), daemon=True).start()
        uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=False)
    except ImportError:
        import http.server
        import socketserver
        os.chdir(FRONTEND)
        port = 8080
        print("\n[NightGuard-360] FastAPI not installed — launching zero-dependency standalone server on http://localhost:8080 ...")
        print("[Tip] Run `pip install -r requirements.txt` anytime to enable the Python OpenCV backend.")
        threading.Thread(target=open_browser, args=(f"http://localhost:{port}",), daemon=True).start()
        handler = http.server.SimpleHTTPRequestHandler
        with socketserver.TCPServer(("", port), handler) as httpd:
            httpd.serve_forever()


if __name__ == "__main__":
    main()
