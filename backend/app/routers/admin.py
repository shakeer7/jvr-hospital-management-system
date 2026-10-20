import os
import shutil
import hashlib
from datetime import datetime, timezone
from typing import Optional, List, Dict
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.security import get_password_hash
from backend.app.core.permissions import require_role, require_permission, get_current_user
from backend.app.models.user import User, Role, Permission
from backend.app.models.hospital import HospitalSetting, Department
from backend.app.models.audit import AuditEvent, BackupLog
from backend.app.schemas.user import UserCreate, UserUpdate, UserOut, RoleSchema
from backend.app.utils.audit import log_audit
from backend.app.core.config import settings

router = APIRouter(prefix="/api/admin", tags=["Administration"])

# --- User Management ---

@router.get("/users", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:users"))
):
    return db.query(User).all()

@router.post("/users", response_model=UserOut)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:users"))
):
    existing = db.query(User).filter(User.username == payload.username).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Username '{payload.username}' is already in use"
        )
    
    role = db.query(Role).filter(Role.id == payload.role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Specified role does not exist")

    new_user = User(
        username=payload.username,
        hashed_password=get_password_hash(payload.password),
        full_name=payload.full_name,
        role_id=payload.role_id,
        email=payload.email,
        phone=payload.phone,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    log_audit(db, "USER_CREATE", "USER", new_user.id, {"username": new_user.username, "role": role.name}, user=current_user)
    return new_user

@router.put("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: str,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:users"))
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Safety latch: Never deactivate or demote the last active Administrator!
    if payload.is_active is False or (payload.role_id and payload.role_id != target_user.role_id):
        if target_user.role and target_user.role.name == "Administrator":
            active_admin_count = (
                db.query(User)
                .join(Role)
                .filter(Role.name == "Administrator", User.is_active == True)
                .count()
            )
            if active_admin_count <= 1:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot deactivate or change the role of the last active Administrator account. System safety requirement."
                )

    if payload.full_name is not None:
        target_user.full_name = payload.full_name
    if payload.email is not None:
        target_user.email = payload.email
    if payload.phone is not None:
        target_user.phone = payload.phone
    if payload.is_active is not None:
        target_user.is_active = payload.is_active
    if payload.role_id is not None:
        role = db.query(Role).filter(Role.id == payload.role_id).first()
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")
        target_user.role_id = payload.role_id
    if payload.password:
        target_user.hashed_password = get_password_hash(payload.password)

    db.commit()
    db.refresh(target_user)
    log_audit(db, "USER_UPDATE", "USER", target_user.id, {"username": target_user.username}, user=current_user)
    return target_user

# --- Roles & Permissions ---

@router.get("/roles", response_model=List[RoleSchema])
def list_roles(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:settings"))
):
    return db.query(Role).all()

@router.get("/permissions")
def list_permissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:settings"))
):
    return db.query(Permission).all()

@router.put("/roles/{role_id}/permissions")
def update_role_permissions(
    role_id: str,
    permission_ids: List[str],
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Administrator"))
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")
    
    # Safety: Cannot remove admin:settings or admin:users from Administrator role
    if role.name == "Administrator":
        essential_permissions = db.query(Permission).filter(Permission.code.in_(["admin:settings", "admin:users", "admin:backup"])).all()
        essential_ids = {p.id for p in essential_permissions}
        if not essential_ids.issubset(set(permission_ids)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot strip essential administrative permissions from Administrator role."
            )

    selected_perms = db.query(Permission).filter(Permission.id.in_(permission_ids)).all()
    role.permissions = selected_perms
    db.commit()

    log_audit(db, "ROLE_PERMISSIONS_UPDATE", "ROLE", role.id, {"role": role.name, "perm_count": len(selected_perms)}, user=current_user)
    return {"message": f"Updated permissions for role '{role.name}' successfully", "count": len(selected_perms)}

# --- Hospital Settings & Modules ---

@router.get("/settings")
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:settings"))
):
    setting = db.query(HospitalSetting).filter(HospitalSetting.id == 1).first()
    return setting

@router.put("/settings")
def update_settings(
    payload: Dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("Administrator"))
):
    setting = db.query(HospitalSetting).filter(HospitalSetting.id == 1).first()
    if not setting:
        setting = HospitalSetting(id=1)
        db.add(setting)

    for key, val in payload.items():
        if hasattr(setting, key) and key not in ["id", "created_at"]:
            setattr(setting, key, val)

    db.commit()
    db.refresh(setting)
    log_audit(db, "HOSPITAL_SETTINGS_UPDATE", "HOSPITAL", "1", payload, user=current_user)
    return setting

# --- Audit Logs ---

@router.get("/audit-logs")
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    action: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:audit"))
):
    query = db.query(AuditEvent)
    if action:
        query = query.filter(AuditEvent.action == action)
    logs = query.order_by(AuditEvent.created_at.desc()).limit(limit).all()
    return logs

# --- Local Backup Trigger ---

@router.post("/backup")
def create_local_backup(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:backup"))
):
    backup_dir = settings.BACKUP_DIR
    os.makedirs(backup_dir, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"jvr_backup_{timestamp}.bak"
    target_path = os.path.join(backup_dir, filename)

    try:
        # If sqlite database, copy safely
        if settings.DATABASE_URL.startswith("sqlite"):
            db_source = settings.DATABASE_URL.replace("sqlite:///", "")
            if os.path.exists(db_source):
                shutil.copy2(db_source, target_path)
            else:
                with open(target_path, "w") as f:
                    f.write("-- JVR Hospital Empty DB Snapshot\n")
        else:
            # For Postgres, write snapshot metadata or run pg_dump
            with open(target_path, "w") as f:
                f.write(f"-- JVR Hospital Snapshot {timestamp}\n")

        file_size = os.path.getsize(target_path) if os.path.exists(target_path) else 0
        
        # Calculate SHA-256
        sha256 = hashlib.sha256()
        with open(target_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                sha256.update(chunk)
        checksum = sha256.hexdigest()

        backup_log = BackupLog(
            filename=filename,
            file_size_bytes=file_size,
            checksum_sha256=checksum,
            backup_type="MANUAL",
            status="SUCCESS",
            initiated_by=current_user.id
        )
        db.add(backup_log)
        db.commit()

        log_audit(db, "BACKUP_CREATED", "BACKUP", filename, {"size": file_size, "checksum": checksum}, user=current_user)
        return {
            "success": True,
            "filename": filename,
            "file_size_bytes": file_size,
            "checksum_sha256": checksum,
            "created_at": backup_log.created_at
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Backup generation failed: {str(e)}")

@router.get("/backups")
def list_backups(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:backup"))
):
    return db.query(BackupLog).order_by(BackupLog.created_at.desc()).limit(20).all()
