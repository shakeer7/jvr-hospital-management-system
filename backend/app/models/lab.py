import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Numeric, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class LabTestCatalogue(Base):
    __tablename__ = "lab_test_catalogue"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    test_code = Column(String(50), unique=True, nullable=False, index=True)
    test_name = Column(String(150), nullable=False)
    category = Column(String(100), nullable=False)  # Hematology, Biochemistry, Pathology, Microbiology
    sample_type = Column(String(50), nullable=False)  # Blood, Serum, Urine, Swab
    standard_rate = Column(Numeric(10, 2), default=300.00)
    normal_range = Column(Text, nullable=True)
    units = Column(String(30), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class LabRequest(Base):
    __tablename__ = "lab_requests"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    request_number = Column(String(50), unique=True, nullable=False, index=True)
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), nullable=False)
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    test_id = Column(String, ForeignKey("lab_test_catalogue.id"), nullable=False)
    ordered_by = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(String(30), default="ORDERED")  # ORDERED, SAMPLE_COLLECTED, RESULTED, VERIFIED, CANCELLED
    sample_collected_at = Column(DateTime, nullable=True)
    sample_collected_by = Column(String, ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    encounter = relationship("PatientEncounter", back_populates="lab_requests")
    test = relationship("LabTestCatalogue")
    ordered_by_user = relationship("User", foreign_keys=[ordered_by])
    result = relationship("LabResult", back_populates="request", uselist=False, cascade="all, delete-orphan")

class LabResult(Base):
    __tablename__ = "lab_results"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    request_id = Column(String, ForeignKey("lab_requests.id"), unique=True, nullable=False)
    result_values = Column(JSON, nullable=False)  # {"parameter": "Hemoglobin", "value": "13.5", "units": "g/dL", "status": "NORMAL"}
    clinical_remarks = Column(Text, nullable=True)
    entered_by = Column(String, ForeignKey("users.id"), nullable=False)
    entered_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    verified_by = Column(String, ForeignKey("users.id"), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    is_verified = Column(Boolean, default=False)

    request = relationship("LabRequest", back_populates="result")
    technician = relationship("User", foreign_keys=[entered_by])
    verifier = relationship("User", foreign_keys=[verified_by])
