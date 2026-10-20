import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Numeric, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Ward(Base):
    __tablename__ = "wards"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), nullable=False)
    ward_type = Column(String(50), nullable=False)  # General, Semi-Private, Private, ICU, Emergency
    base_rate_per_day = Column(Numeric(10, 2), default=500.00)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    beds = relationship("Bed", back_populates="ward", cascade="all, delete-orphan")

class Bed(Base):
    __tablename__ = "beds"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    ward_id = Column(String, ForeignKey("wards.id"), nullable=False)
    bed_number = Column(String(50), nullable=False)
    status = Column(String(20), default="AVAILABLE")  # AVAILABLE, OCCUPIED, MAINTENANCE, RESERVED
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (UniqueConstraint("ward_id", "bed_number", name="uq_ward_bed"),)

    ward = relationship("Ward", back_populates="beds")
    assignments = relationship("BedAssignment", back_populates="bed")

class Admission(Base):
    __tablename__ = "admissions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    admission_number = Column(String(50), unique=True, nullable=False, index=True)
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    admitting_doctor_id = Column(String, ForeignKey("users.id"), nullable=True)
    ward_id = Column(String, ForeignKey("wards.id"), nullable=False)
    current_bed_id = Column(String, ForeignKey("beds.id"), nullable=False)
    admission_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    discharge_date = Column(DateTime, nullable=True)
    status = Column(String(20), default="ADMITTED")  # ADMITTED, DISCHARGED, TRANSFERRED
    admission_notes = Column(Text, nullable=True)
    discharge_summary = Column(Text, nullable=True)
    discharge_condition = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="admissions")
    bed_assignments = relationship("BedAssignment", back_populates="admission")

class BedAssignment(Base):
    __tablename__ = "bed_assignments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    admission_id = Column(String, ForeignKey("admissions.id"), nullable=False)
    bed_id = Column(String, ForeignKey("beds.id"), nullable=False)
    assigned_from = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    assigned_to = Column(DateTime, nullable=True)
    transfer_reason = Column(Text, nullable=True)

    admission = relationship("Admission", back_populates="bed_assignments")
    bed = relationship("Bed", back_populates="assignments")
