import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Text, JSON
from backend.app.core.database import Base

class HospitalSetting(Base):
    __tablename__ = "hospital_settings"

    id = Column(Integer, primary_key=True, default=1)
    hospital_name = Column(String(150), nullable=False, default="JVR Hospital")
    tagline = Column(String(255), nullable=True, default="Healthcare with Compassion and Excellence")
    address_line1 = Column(String(255), nullable=True)
    address_line2 = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    pincode = Column(String(20), nullable=True)
    phone_primary = Column(String(25), nullable=True)
    phone_emergency = Column(String(25), nullable=True)
    email = Column(String(100), nullable=True)
    logo_path = Column(String(255), nullable=True)
    currency_code = Column(String(10), default="INR")
    currency_symbol = Column(String(10), default="₹")
    timezone = Column(String(50), default="Asia/Kolkata")
    date_format = Column(String(20), default="DD/MM/YYYY")
    tax_id = Column(String(50), nullable=True)  # GSTIN
    is_setup_completed = Column(Boolean, default=False)
    active_modules = Column(JSON, default=lambda: {
        "dashboard": True,
        "patients": True,
        "opd": True,
        "ipd": True,
        "emergency": True,
        "pharmacy": True,
        "laboratory": True,
        "billing": True,
        "reports": True,
        "admin": True
    })
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

class Department(Base):
    __tablename__ = "departments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(20), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
