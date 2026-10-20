from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class ServiceCreate(BaseModel):
    service_code: str
    service_name: str
    category: str
    default_rate: float

class InvoiceItemCreate(BaseModel):
    item_type: str  # SERVICE, BED, MEDICINE, LAB
    item_reference_id: Optional[str] = None
    item_description: str
    unit_price: float
    quantity: float = 1.0

class InvoiceCreate(BaseModel):
    patient_id: str
    encounter_id: Optional[str] = None
    discount_amount: float = 0.0
    discount_reason: Optional[str] = None
    tax_amount: float = 0.0
    items: List[InvoiceItemCreate]

class PaymentCreate(BaseModel):
    invoice_id: str
    amount_paid: float
    payment_method: str = "CASH"  # CASH, UPI, CARD, NET_BANKING, CHEQUE
    payment_reference: Optional[str] = None
    notes: Optional[str] = None

class RefundCreate(BaseModel):
    payment_id: str
    amount_refunded: float
    reason: str
