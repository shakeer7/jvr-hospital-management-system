from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Integer, BigInteger, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    username = Column(String(50), nullable=True)
    ip_address = Column(String(50), nullable=True)
    action = Column(String(100), nullable=False)  # PATIENT_CREATE, BED_TRANSFER, INVOICE_CREATE, etc.
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String(100), nullable=True)
    details = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    user = relationship("User")

class BackupLog(Base):
    __tablename__ = "backup_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    filename = Column(String(255), nullable=False)
    file_size_bytes = Column(BigInteger, default=0)
    checksum_sha256 = Column(String(64), nullable=True)
    backup_type = Column(String(30), default="MANUAL")  # MANUAL, AUTOMATED
    status = Column(String(30), default="SUCCESS")  # SUCCESS, FAILED
    initiated_by = Column(String, ForeignKey("users.id"), nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User")
