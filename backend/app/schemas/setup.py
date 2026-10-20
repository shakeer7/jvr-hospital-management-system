from typing import Optional, List, Dict
from pydantic import BaseModel, Field

class HospitalProfileStep(BaseModel):
    hospital_name: str = Field(..., min_length=2)
    tagline: Optional[str] = "Healthcare with Compassion and Excellence"
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = "Bengaluru"
    state: Optional[str] = "Karnataka"
    pincode: Optional[str] = None
    phone_primary: Optional[str] = None
    phone_emergency: Optional[str] = None
    email: Optional[str] = None
    currency_code: str = "INR"
    currency_symbol: str = "₹"
    timezone: str = "Asia/Kolkata"
    date_format: str = "DD/MM/YYYY"
    tax_id: Optional[str] = None

class DepartmentInput(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class WardInput(BaseModel):
    name: str
    ward_type: str
    base_rate_per_day: float
    bed_count: int = 5

class ServiceChargeInput(BaseModel):
    service_code: str
    service_name: str
    category: str
    default_rate: float

class AdminAccountInput(BaseModel):
    username: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    email: Optional[str] = None
    phone: Optional[str] = None

class SetupWizardPayload(BaseModel):
    profile: HospitalProfileStep
    departments: List[DepartmentInput]
    modules: Dict[str, bool]
    wards: List[WardInput]
    service_charges: List[ServiceChargeInput]
    admin_account: AdminAccountInput

class HospitalStatusResponse(BaseModel):
    is_setup_completed: bool
    hospital_name: str
    currency_symbol: str
    active_modules: Dict[str, bool]
