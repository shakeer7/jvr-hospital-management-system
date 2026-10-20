import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Integer, Numeric, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class OPDVisit(Base):
    __tablename__ = "opd_visits"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), unique=True, nullable=False)
    token_number = Column(Integer, nullable=False)
    queue_status = Column(String(20), default="WAITING")  # WAITING, IN_CONSULTATION, COMPLETED
    consultation_fee = Column(Numeric(10, 2), default=300.00)
    symptoms = Column(Text, nullable=True)
    diagnosis = Column(Text, nullable=True)
    treatment_plan = Column(Text, nullable=True)
    follow_up_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    encounter = relationship("PatientEncounter", back_populates="opd_visit")

class EmergencyEncounter(Base):
    __tablename__ = "emergency_encounters"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), unique=True, nullable=False)
    triage_level = Column(String(30), nullable=False, default="YELLOW_EMERGENT")  # RED_RESUSCITATION, YELLOW_EMERGENT, GREEN_NON_URGENT
    arrival_mode = Column(String(50), nullable=True, default="Walk-in")  # Ambulance, Walk-in, Police
    triage_notes = Column(Text, nullable=True)
    primary_complaint = Column(Text, nullable=True)
    disposition = Column(String(50), nullable=True)  # ADMIT_IPD, TRANSFER_OPD, DISCHARGED, REFERRED
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    encounter = relationship("PatientEncounter", back_populates="emergency_encounter")

class ClinicalNote(Base):
    __tablename__ = "clinical_notes"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), nullable=False)
    author_id = Column(String, ForeignKey("users.id"), nullable=False)
    note_type = Column(String(50), default="DOCTOR_NOTE")  # DOCTOR_NOTE, NURSING_NOTE, VITALS_ENTRY
    vital_signs = Column(JSON, nullable=True)  # {bp_sys: 120, bp_dia: 80, pulse: 72, temp_f: 98.6, spo2: 99, resp_rate: 18, weight_kg: 68}
    note_text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    encounter = relationship("PatientEncounter", back_populates="clinical_notes")
    author = relationship("User")
