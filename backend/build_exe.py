"""
Build Script to Package the FastAPI Python Backend into a Standalone Windows Executable (.exe)
using PyInstaller.
"""
import sys
import os
import subprocess
from pathlib import Path

def build_backend_exe():
    root_dir = Path(__file__).resolve().parent.parent
    backend_dir = root_dir / "backend"
    run_server_py = backend_dir / "run_server.py"
    dist_dir = backend_dir / "dist"
    build_dir = backend_dir / "build"

    print("============================================================")
    print(" Building JVR Hospital Backend Windows Executable (.exe)")
    print(f" Source:     {run_server_py}")
    print(f" Output Dir: {dist_dir}")
    print("============================================================")

    # PyInstaller Arguments
    args = [
        sys.executable,
        "-m", "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--name", "jvr-backend",
        "--distpath", str(dist_dir),
        "--workpath", str(build_dir),
        "--paths", str(root_dir),
        # Hidden imports critical for Uvicorn and FastAPI dynamically imported modules
        "--hidden-import", "uvicorn",
        "--hidden-import", "uvicorn.logging",
        "--hidden-import", "uvicorn.loops",
        "--hidden-import", "uvicorn.loops.auto",
        "--hidden-import", "uvicorn.protocols",
        "--hidden-import", "uvicorn.protocols.http",
        "--hidden-import", "uvicorn.protocols.http.auto",
        "--hidden-import", "uvicorn.protocols.websockets",
        "--hidden-import", "uvicorn.protocols.websockets.auto",
        "--hidden-import", "uvicorn.lifespan",
        "--hidden-import", "uvicorn.lifespan.on",
        "--hidden-import", "passlib.handlers.bcrypt",
        "--hidden-import", "sqlite3",
        "--hidden-import", "greenlet",
        "--hidden-import", "reportlab",
        "--hidden-import", "pydantic_settings",
        # Include data folders
        "--add-data", f"{backend_dir}{os.pathsep}backend",
    ]

    # Include frontend/dist if built
    frontend_dist = root_dir / "frontend" / "dist"
    if frontend_dist.exists():
        args.extend(["--add-data", f"{frontend_dist}{os.pathsep}frontend_dist"])

    args.append(str(run_server_py))

    print(f"Executing: {' '.join(args)}")
    result = subprocess.run(args, cwd=str(root_dir))
    if result.returncode == 0:
        print("\n[SUCCESS] jvr-backend.exe created successfully in backend/dist/")
    else:
        print(f"\n[ERROR] PyInstaller failed with exit code {result.returncode}")
        sys.exit(result.returncode)

if __name__ == "__main__":
    build_backend_exe()
