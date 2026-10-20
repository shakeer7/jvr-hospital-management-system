from typing import Optional, List
from datetime import date, datetime
from pydantic import BaseModel, Field

class SupplierCreate(BaseModel):
    name: str
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    gstin: Optional[str] = None
    address: Optional[str] = None

class MedicineCreate(BaseModel):
    brand_name: str
    generic_name: str
    dosage_form: str
    strength: str
    manufacturer: Optional[str] = None
    hsn_code: Optional[str] = None
    reorder_threshold: int = 50

class MedicineBatchCreate(BaseModel):
    medicine_id: str
    batch_number: str
    expiry_date: date
    cost_price: float
    mrp: float
    quantity_received: int
    supplier_id: Optional[str] = None

class DispenseItemRequest(BaseModel):
    batch_id: str
    quantity: int

class StockAdjustmentRequest(BaseModel):
    batch_id: str
    quantity_delta: int  # positive to add, negative to write-off
    reason: str

class PrescriptionItemCreate(BaseModel):
    medicine_id: str
    dosage_instructions: str
    duration_days: int = 5
    quantity_prescribed: int

class PrescriptionCreate(BaseModel):
    encounter_id: str
    notes: Optional[str] = None
    items: List[PrescriptionItemCreate]
