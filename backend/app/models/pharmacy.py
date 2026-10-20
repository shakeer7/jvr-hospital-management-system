import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Date, Numeric, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(150), nullable=False)
    contact_person = Column(String(100), nullable=True)
    phone = Column(String(25), nullable=True)
    email = Column(String(100), nullable=True)
    gstin = Column(String(50), nullable=True)
    address = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    brand_name = Column(String(150), nullable=False, index=True)
    generic_name = Column(String(150), nullable=False)
    dosage_form = Column(String(50), nullable=False)  # Tablet, Capsule, Syrup, Injection, Ointment, Drops
    strength = Column(String(50), nullable=False)  # e.g., 500mg, 10ml, 5mg/ml
    manufacturer = Column(String(150), nullable=True)
    hsn_code = Column(String(50), nullable=True)
    reorder_threshold = Column(Integer, default=50)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    batches = relationship("MedicineBatch", back_populates="medicine", cascade="all, delete-orphan")

class MedicineBatch(Base):
    __tablename__ = "medicine_batches"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    medicine_id = Column(String, ForeignKey("medicines.id"), nullable=False)
    batch_number = Column(String(50), nullable=False)
    expiry_date = Column(Date, nullable=False, index=True)
    cost_price = Column(Numeric(10, 2), default=0.00)
    mrp = Column(Numeric(10, 2), default=0.00)
    quantity_received = Column(Integer, default=0)
    quantity_available = Column(Integer, default=0)
    supplier_id = Column(String, ForeignKey("suppliers.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (UniqueConstraint("medicine_id", "batch_number", name="uq_medicine_batch"),)

    medicine = relationship("Medicine", back_populates="batches")
    transactions = relationship("InventoryTransaction", back_populates="batch")

class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    batch_id = Column(String, ForeignKey("medicine_batches.id"), nullable=False)
    transaction_type = Column(String(50), nullable=False)  # PURCHASE_RECEIPT, DISPENSED, STOCK_ADJUSTMENT, RETURN, EXPIRED_SCRAP
    quantity_delta = Column(Integer, nullable=False)  # positive for inward, negative for outward
    unit_price = Column(Numeric(10, 2), default=0.00)
    reference_id = Column(String(100), nullable=True)  # invoice or receipt id
    notes = Column(Text, nullable=True)
    performed_by = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    batch = relationship("MedicineBatch", back_populates="transactions")
    performer = relationship("User")

class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    encounter_id = Column(String, ForeignKey("patient_encounters.id"), nullable=False)
    prescribed_by = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(String(30), default="PENDING")  # PENDING, PARTIALLY_DISPENSED, DISPENSED, CANCELLED
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    encounter = relationship("PatientEncounter", back_populates="prescriptions")
    items = relationship("PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan")
    doctor = relationship("User")

class PrescriptionItem(Base):
    __tablename__ = "prescription_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    prescription_id = Column(String, ForeignKey("prescriptions.id"), nullable=False)
    medicine_id = Column(String, ForeignKey("medicines.id"), nullable=False)
    dosage_instructions = Column(String(100), nullable=False)  # e.g., '1-0-1 after food'
    duration_days = Column(Integer, default=5)
    quantity_prescribed = Column(Integer, nullable=False)
    quantity_dispensed = Column(Integer, default=0)

    prescription = relationship("Prescription", back_populates="items")
    medicine = relationship("Medicine")
