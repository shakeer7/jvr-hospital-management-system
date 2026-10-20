import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Numeric, Text, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class ServiceCatalogue(Base):
    __tablename__ = "service_catalogue"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    service_code = Column(String(50), unique=True, nullable=False, index=True)
    service_name = Column(String(150), nullable=False)
    category = Column(String(50), nullable=False)  # CONSULTATION, NURSING, BED_CHARGE, PROCEDURE, LAB, PHARMACY
    default_rate = Column(Numeric(10, 2), default=0.00)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    invoice_number = Column(String(50), unique=True, nullable=False, index=True)  # INV-2026-00001
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), nullable=True)
    subtotal_amount = Column(Numeric(10, 2), default=0.00)
    discount_amount = Column(Numeric(10, 2), default=0.00)
    discount_reason = Column(Text, nullable=True)
    discount_approved_by = Column(String, ForeignKey("users.id"), nullable=True)
    tax_amount = Column(Numeric(10, 2), default=0.00)
    net_total = Column(Numeric(10, 2), default=0.00)
    paid_amount = Column(Numeric(10, 2), default=0.00)
    balance_amount = Column(Numeric(10, 2), default=0.00)
    status = Column(String(30), default="ISSUED")  # DRAFT, ISSUED, PARTIALLY_PAID, PAID, CANCELLED
    created_by = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    patient = relationship("Patient")
    creator = relationship("User", foreign_keys=[created_by])
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="invoice")

class InvoiceItem(Base):
    __tablename__ = "invoice_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    invoice_id = Column(String, ForeignKey("invoices.id"), nullable=False)
    item_type = Column(String(50), nullable=False)  # SERVICE, BED, MEDICINE, LAB
    item_reference_id = Column(String(100), nullable=True)
    item_description = Column(String(200), nullable=False)
    unit_price = Column(Numeric(10, 2), default=0.00)
    quantity = Column(Numeric(10, 2), default=1.00)
    total_price = Column(Numeric(10, 2), default=0.00)

    invoice = relationship("Invoice", back_populates="items")

class Payment(Base):
    __tablename__ = "payments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    receipt_number = Column(String(50), unique=True, nullable=False, index=True)  # RCP-2026-00001
    invoice_id = Column(String, ForeignKey("invoices.id"), nullable=False)
    patient_id = Column(String, ForeignKey("patients.id"), nullable=False)
    amount_paid = Column(Numeric(10, 2), nullable=False)
    payment_method = Column(String(30), default="CASH")  # CASH, UPI, CARD, NET_BANKING, CHEQUE
    payment_reference = Column(String(100), nullable=True)  # Transaction ID / UTR
    received_by = Column(String, ForeignKey("users.id"), nullable=False)
    payment_date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes = Column(Text, nullable=True)

    invoice = relationship("Invoice", back_populates="payments")
    patient = relationship("Patient")
    receiver = relationship("User")

class Refund(Base):
    __tablename__ = "refunds"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    refund_number = Column(String(50), unique=True, nullable=False, index=True)  # REF-2026-00001
    payment_id = Column(String, ForeignKey("payments.id"), nullable=False)
    invoice_id = Column(String, ForeignKey("invoices.id"), nullable=False)
    amount_refunded = Column(Numeric(10, 2), nullable=False)
    reason = Column(Text, nullable=False)
    authorized_by = Column(String, ForeignKey("users.id"), nullable=False)
    processed_by = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    payment = relationship("Payment")
    invoice = relationship("Invoice")
