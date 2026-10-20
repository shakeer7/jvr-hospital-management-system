from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class BedOut(BaseModel):
    id: str
    ward_id: str
    bed_number: str
    status: str  # AVAILABLE, OCCUPIED, MAINTENANCE, RESERVED
    notes: Optional[str] = None

    class Config:
        from_attributes = True

class WardOut(BaseModel):
    id: str
    name: str
    ward_type: str
    base_rate_per_day: float
    department_id: Optional[str] = None
    is_active: bool
    beds: List[BedOut] = []

    class Config:
        from_attributes = True

class AdmissionCreate(BaseModel):
    patient_id: str
    admitting_doctor_id: Optional[str] = None
    ward_id: str
    bed_id: str
    admission_notes: Optional[str] = None

class BedTransferRequest(BaseModel):
    target_ward_id: str
    target_bed_id: str
    reason: Optional[str] = None

class DischargeRequest(BaseModel):
    discharge_summary: str
    discharge_condition: str = "Stable"

class AdmissionOut(BaseModel):
    id: str
    admission_number: str
    patient_id: str
    admitting_doctor_id: Optional[str] = None
    ward_id: str
    current_bed_id: str
    admission_date: datetime
    discharge_date: Optional[datetime] = None
    status: str
    admission_notes: Optional[str] = None
    discharge_summary: Optional[str] = None
    discharge_condition: Optional[str] = None

    class Config:
        from_attributes = True
