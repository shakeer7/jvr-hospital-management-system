from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from backend.app.models.audit import AuditEvent
from backend.app.models.user import User

def log_audit(
    db: Session,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    user: Optional[User] = None,
    ip_address: Optional[str] = None
):
    try:
        event = AuditEvent(
            user_id=user.id if user else None,
            username=user.username if user else "System",
            ip_address=ip_address,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id else None,
            details=details
        )
        db.add(event)
        db.commit()
    except Exception as e:
        db.rollback()
        # Fail-safe: auditing should not crash the main transaction, but log locally
        print(f"Warning: Audit logging failed: {e}")
