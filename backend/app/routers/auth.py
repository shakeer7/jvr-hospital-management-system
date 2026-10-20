from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.security import verify_password, create_access_token, get_password_hash
from backend.app.core.config import settings
from backend.app.core.permissions import get_current_user
from backend.app.models.user import User, Role
from backend.app.schemas.user import LoginRequest, TokenResponse, UserOut
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == login_data.username).first()
    ip_addr = request.client.host if request.client else "unknown"

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    # Check Lockout
    if user.locked_until and user.locked_until > datetime.now(timezone.utc):
        remaining_minutes = int((user.locked_until - datetime.now(timezone.utc)).total_seconds() // 60) + 1
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is temporarily locked due to consecutive failed attempts. Try again in {remaining_minutes} minutes."
        )

    # Check Active status
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact hospital administrator."
        )

    if not verify_password(login_data.password, user.hashed_password):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=settings.LOCKOUT_DURATION_MINUTES)
            db.commit()
            log_audit(db, "ACCOUNT_LOCKED", "USER", user.id, {"username": user.username, "ip": ip_addr}, ip_address=ip_addr)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Account locked for {settings.LOCKOUT_DURATION_MINUTES} minutes due to multiple failed login attempts."
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )

    # Reset failed attempts and update last login
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(data={"sub": user.id, "username": user.username, "role": user.role.name if user.role else "Unknown"})
    log_audit(db, "USER_LOGIN_SUCCESS", "USER", user.id, {"username": user.username}, user=user, ip_address=ip_addr)

    permissions_list = [p.code for p in user.role.permissions] if user.role else []

    user_info = {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role.name if user.role else "None",
        "permissions": permissions_list
    }

    return {"access_token": token, "token_type": "bearer", "user": user_info}

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    permissions_list = [p.code for p in current_user.role.permissions] if current_user.role else []
    return {
        "id": current_user.id,
        "username": current_user.username,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone": current_user.phone,
        "role": current_user.role.name if current_user.role else "None",
        "role_id": current_user.role_id,
        "permissions": permissions_list,
        "created_at": current_user.created_at
    }

@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log_audit(db, "USER_LOGOUT", "USER", current_user.id, {"username": current_user.username}, user=current_user)
    return {"message": "Logged out successfully"}
