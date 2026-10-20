from typing import Optional, List
from datetime import date, datetime
from pydantic import BaseModel, Field

class PatientBase(BaseModel):
    first_name: str = Field(..., min_length=1)
    last_name: str = Field(..., min_length=1)
    gender: str  # Male, Female, Other
    dob: Optional[date] = None
    age_years: Optional[int] = None
    blood_group: Optional[str] = None
    phone: str = Field(..., min_length=5)
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = "Local"
    pincode: Optional[str] = None
    national_id_type: Optional[str] = None
    national_id_masked: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None

class PatientCreate(PatientBase):
    pass

class PatientUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[date] = None
    age_years: Optional[int] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None
    is_active: Optional[bool] = None

class PatientOut(PatientBase):
    id: str
    uhid: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class AppointmentCreate(BaseModel):
    patient_id: str
    department_id: Optional[str] = None
    doctor_id: Optional[str] = None
    appointment_date: date
    time_slot: Optional[str] = "10:00 AM"
    visit_reason: Optional[str] = None

class AppointmentOut(BaseModel):
    id: str
    patient_id: str
    department_id: Optional[str] = None
    doctor_id: Optional[str] = None
    appointment_date: date
    time_slot: Optional[str] = None
    token_number: Optional[int] = None
    status: str
    visit_reason: Optional[str] = None
    patient: Optional[PatientOut] = None
    created_at: datetime

    class Config:
        from_attributes = True
