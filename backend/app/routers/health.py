import shutil
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from backend.app.core.database import get_db

router = APIRouter(prefix="/api/health", tags=["System Health"])

@router.get("")
def health_check(db: Session = Depends(get_db)):
    db_status = "UP"
    try:
        db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"DOWN: {str(e)}"

    disk_info = {"total_gb": 0, "free_gb": 0}
    try:
        total, used, free = shutil.disk_usage(".")
        disk_info["total_gb"] = round(total / (2**30), 2)
        disk_info["free_gb"] = round(free / (2**30), 2)
    except Exception:
        pass

    return {
        "status": "HEALTHY" if db_status == "UP" else "DEGRADED",
        "database": db_status,
        "disk": disk_info,
        "mode": "on-premise-lan"
    }
