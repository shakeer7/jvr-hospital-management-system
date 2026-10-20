import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Date, Text, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Patient(Base):
    __tablename__ = "patients"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    uhid = Column(String(50), unique=True, nullable=False, index=True)  # e.g., JVR-2026-00001
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    gender = Column(String(20), nullable=False)  # Male, Female, Other
    dob = Column(Date, nullable=True)
    age_years = Column(Integer, nullable=True)
    blood_group = Column(String(10), nullable=True)
    phone = Column(String(25), nullable=False, index=True)
    emergency_contact_name = Column(String(100), nullable=True)
    emergency_contact_phone = Column(String(25), nullable=True)
    address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True, default="Local")
    pincode = Column(String(20), nullable=True)
    national_id_type = Column(String(50), nullable=True)  # Aadhaar, Voter ID, Passport
    national_id_masked = Column(String(50), nullable=True)
    allergies = Column(Text, nullable=True)
    medical_history = Column(Text, nullable=True)
    created_by = Column(String, ForeignKey("users.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    encounters = relationship("PatientEncounter", back_populates="patient", cascade="all, delete-orphan")
    admissions = relationship("Admission", back_populates="patient")
    appointments = relationship("Appointment", back_populates="patient")

class PatientEncounter(Base):
    __tablename__ = "patient_encounters"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    encounter_type = Column(String(20), nullable=False)  # OPD, IPD, EMERGENCY
    status = Column(String(20), default="IN_PROGRESS")  # PLANNED, IN_PROGRESS, COMPLETED, CANCELLED
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    attending_staff_id = Column(String, ForeignKey("users.id"), nullable=True)
    start_time = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    end_time = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="encounters")
    opd_visit = relationship("OPDVisit", back_populates="encounter", uselist=False)
    emergency_encounter = relationship("EmergencyEncounter", back_populates="encounter", uselist=False)
    clinical_notes = relationship("ClinicalNote", back_populates="encounter")
    prescriptions = relationship("Prescription", back_populates="encounter")
    lab_requests = relationship("LabRequest", back_populates="encounter")

class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    doctor_id = Column(String, ForeignKey("users.id"), nullable=True)
    appointment_date = Column(Date, nullable=False)
    time_slot = Column(String(50), nullable=True)
    token_number = Column(Integer, nullable=True)
    status = Column(String(20), default="SCHEDULED")  # SCHEDULED, CHECKED_IN, COMPLETED, CANCELLED
    visit_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient", back_populates="appointments")
