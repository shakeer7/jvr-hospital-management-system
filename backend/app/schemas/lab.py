from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel

class LabTestCreate(BaseModel):
    test_code: str
    test_name: str
    category: str
    sample_type: str
    standard_rate: float
    normal_range: Optional[str] = None
    units: Optional[str] = None

class LabRequestCreate(BaseModel):
    encounter_id: str
    patient_id: str
    test_id: str
    notes: Optional[str] = None

class LabResultEntry(BaseModel):
    result_values: Dict[str, Any]
    clinical_remarks: Optional[str] = None

class LabResultVerify(BaseModel):
    verified: bool = True
