from typing import Optional, Dict, Any, List
from datetime import datetime
from pydantic import BaseModel

class OPDVisitCreate(BaseModel):
    patient_id: str
    department_id: Optional[str] = None
    doctor_id: Optional[str] = None
    consultation_fee: float = 300.00
    symptoms: Optional[str] = None
    payment_method: Optional[str] = "CASH"
    payment_reference: Optional[str] = None

class OPDConsultationUpdate(BaseModel):
    symptoms: Optional[str] = None
    diagnosis: Optional[str] = None
    treatment_plan: Optional[str] = None
    follow_up_date: Optional[datetime] = None
    queue_status: str = "COMPLETED"

class EmergencyTriageCreate(BaseModel):
    patient_id: str
    triage_level: str = "YELLOW_EMERGENT"  # RED_RESUSCITATION, YELLOW_EMERGENT, GREEN_NON_URGENT
    arrival_mode: str = "Walk-in"
    primary_complaint: str
    triage_notes: Optional[str] = None

class EmergencyDispositionUpdate(BaseModel):
    disposition: str  # ADMIT_IPD, TRANSFER_OPD, DISCHARGED, REFERRED
    notes: Optional[str] = None

class ClinicalNoteCreate(BaseModel):
    encounter_id: str
    note_type: str = "DOCTOR_NOTE"
    vital_signs: Optional[Dict[str, Any]] = None
    note_text: str
