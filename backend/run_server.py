"""
JVR Hospital Management System - Windows Server Launcher
Entry point for PyInstaller executable bundling and standalone execution.
"""
import sys
import os
from pathlib import Path

# Fix sys.path for PyInstaller frozen execution and standalone runs
current_dir = Path(__file__).resolve().parent
project_root = current_dir.parent
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

if getattr(sys, 'frozen', False):
    # Running inside PyInstaller frozen bundle
    bundle_dir = Path(sys.executable).parent
    os.chdir(bundle_dir)
else:
    bundle_dir = project_root

import uvicorn
from backend.app.main import app
from backend.app.core.config import settings

def main():
    host = os.environ.get("HOST", settings.HOST)
    port = int(os.environ.get("PORT", settings.PORT))
    
    print(f"============================================================")
    print(f"  JVR Hospital Management System - Backend Server")
    print(f"  Local Access:   http://localhost:{port}")
    print(f"  LAN Access:     http://0.0.0.0:{port}")
    print(f"  API Docs:       http://localhost:{port}/api/docs")
    print(f"============================================================")
    
    # Run uvicorn server with app instance directly (ensures frozen compatibility)
    uvicorn.run(
        app,
        host=host,
        port=port,
        log_level="info",
        access_log=True
    )

if __name__ == "__main__":
    main()
