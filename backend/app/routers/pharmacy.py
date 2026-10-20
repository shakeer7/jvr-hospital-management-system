from datetime import datetime, timezone, date, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.pharmacy import (
    Supplier, Medicine, MedicineBatch, InventoryTransaction, Prescription, PrescriptionItem
)
from backend.app.models.user import User
from backend.app.schemas.pharmacy import (
    SupplierCreate, MedicineCreate, MedicineBatchCreate,
    DispenseItemRequest, StockAdjustmentRequest, PrescriptionCreate
)
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/pharmacy", tags=["Pharmacy"])

# --- Medicines & Catalogue ---

@router.get("/medicines")
def list_medicines(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view"))
):
    query = db.query(Medicine).filter(Medicine.is_active == True)
    if search:
        s = f"%{search.strip()}%"
        query = query.filter(or_(Medicine.brand_name.ilike(s), Medicine.generic_name.ilike(s)))
    
    medicines = query.order_by(Medicine.brand_name.asc()).all()
    results = []
    for med in medicines:
        total_stock = sum(b.quantity_available for b in med.batches if b.expiry_date >= date.today())
        results.append({
            "id": med.id,
            "brand_name": med.brand_name,
            "generic_name": med.generic_name,
            "dosage_form": med.dosage_form,
            "strength": med.strength,
            "manufacturer": med.manufacturer,
            "reorder_threshold": med.reorder_threshold,
            "total_available_stock": total_stock,
            "is_low_stock": total_stock <= med.reorder_threshold
        })
    return results

@router.post("/medicines")
def create_medicine(
    payload: MedicineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:stock"))
):
    med = Medicine(
        brand_name=payload.brand_name.strip(),
        generic_name=payload.generic_name.strip(),
        dosage_form=payload.dosage_form,
        strength=payload.strength,
        manufacturer=payload.manufacturer,
        hsn_code=payload.hsn_code,
        reorder_threshold=payload.reorder_threshold
    )
    db.add(med)
    db.commit()
    log_audit(db, "MEDICINE_CREATE", "MEDICINE", med.id, {"brand": med.brand_name}, user=current_user)
    return {
        "id": med.id,
        "brand_name": med.brand_name,
        "generic_name": med.generic_name,
        "dosage_form": med.dosage_form,
        "strength": med.strength,
        "manufacturer": med.manufacturer,
        "hsn_code": med.hsn_code,
        "reorder_threshold": med.reorder_threshold
    }

# --- Batches & Expiry ---

@router.get("/batches")
def list_batches(
    medicine_id: Optional[str] = None,
    expiring_soon_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view"))
):
    query = db.query(MedicineBatch, Medicine).join(Medicine, MedicineBatch.medicine_id == Medicine.id)
    if medicine_id:
        query = query.filter(MedicineBatch.medicine_id == medicine_id)
    
    today = date.today()
    if expiring_soon_only:
        threshold_date = today + timedelta(days=30)
        query = query.filter(MedicineBatch.expiry_date <= threshold_date, MedicineBatch.quantity_available > 0)

    batches = query.order_by(MedicineBatch.expiry_date.asc()).all()
    results = []
    for batch, med in batches:
        is_expired = batch.expiry_date < today
        days_to_expiry = (batch.expiry_date - today).days
        is_near_expiry = not is_expired and days_to_expiry <= 30

        results.append({
            "id": batch.id,
            "medicine_id": med.id,
            "medicine_name": f"{med.brand_name} ({med.strength})",
            "dosage_form": med.dosage_form,
            "batch_number": batch.batch_number,
            "expiry_date": batch.expiry_date,
            "cost_price": float(batch.cost_price),
            "mrp": float(batch.mrp),
            "quantity_available": batch.quantity_available,
            "is_expired": is_expired,
            "is_near_expiry": is_near_expiry,
            "days_to_expiry": days_to_expiry
        })
    return results

@router.post("/batches")
def receive_stock_batch(
    payload: MedicineBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:stock"))
):
    med = db.query(Medicine).filter(Medicine.id == payload.medicine_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")

    existing = db.query(MedicineBatch).filter(
        MedicineBatch.medicine_id == payload.medicine_id,
        MedicineBatch.batch_number == payload.batch_number.strip()
    ).first()

    if existing:
        raise HTTPException(status_code=409, detail=f"Batch '{payload.batch_number}' already exists for this medicine")

    batch = MedicineBatch(
        medicine_id=payload.medicine_id,
        batch_number=payload.batch_number.strip(),
        expiry_date=payload.expiry_date,
        cost_price=payload.cost_price,
        mrp=payload.mrp,
        quantity_received=payload.quantity_received,
        quantity_available=payload.quantity_received,
        supplier_id=payload.supplier_id
    )
    db.add(batch)
    db.flush()

    # Log inward transaction
    txn = InventoryTransaction(
        batch_id=batch.id,
        transaction_type="PURCHASE_RECEIPT",
        quantity_delta=payload.quantity_received,
        unit_price=payload.cost_price,
        performed_by=current_user.id
    )
    db.add(txn)
    db.commit()

    log_audit(db, "STOCK_RECEIPT", "BATCH", batch.id, {"batch": batch.batch_number, "qty": payload.quantity_received}, user=current_user)
    return {"message": "Stock batch received successfully", "batch_id": batch.id}

# --- Dispensing ---

@router.post("/dispense")
def dispense_medicine(
    payload: DispenseItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:dispense"))
):
    batch = db.query(MedicineBatch).filter(MedicineBatch.id == payload.batch_id).with_for_update().first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    # Safety: Cannot dispense expired batch
    if batch.expiry_date < date.today():
        raise HTTPException(status_code=400, detail=f"Cannot dispense expired medicine (Expired on {batch.expiry_date}). System safety lock.")

    # Stock check
    if batch.quantity_available < payload.quantity:
        raise HTTPException(status_code=400, detail=f"Insufficient stock in batch {batch.batch_number} (Available: {batch.quantity_available}, Requested: {payload.quantity})")

    batch.quantity_available -= payload.quantity

    # Record Outward transaction
    txn = InventoryTransaction(
        batch_id=batch.id,
        transaction_type="DISPENSED",
        quantity_delta=-payload.quantity,
        unit_price=batch.mrp,
        performed_by=current_user.id
    )
    db.add(txn)
    db.commit()

    log_audit(db, "PHARMACY_DISPENSED", "BATCH", batch.id, {"qty": payload.quantity, "remaining": batch.quantity_available}, user=current_user)
    return {
        "success": True,
        "batch_number": batch.batch_number,
        "dispensed_quantity": payload.quantity,
        "remaining_quantity": batch.quantity_available,
        "total_amount": float(batch.mrp) * payload.quantity
    }

# --- Stock Adjustments ---

@router.post("/adjust-stock")
def adjust_stock(
    payload: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:stock"))
):
    batch = db.query(MedicineBatch).filter(MedicineBatch.id == payload.batch_id).with_for_update().first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    new_stock = batch.quantity_available + payload.quantity_delta
    if new_stock < 0:
        raise HTTPException(status_code=400, detail="Stock adjustment cannot result in negative inventory.")

    batch.quantity_available = new_stock

    txn = InventoryTransaction(
        batch_id=batch.id,
        transaction_type="STOCK_ADJUSTMENT",
        quantity_delta=payload.quantity_delta,
        unit_price=batch.cost_price,
        notes=payload.reason,
        performed_by=current_user.id
    )
    db.add(txn)
    db.commit()

    log_audit(db, "STOCK_ADJUSTMENT", "BATCH", batch.id, {"delta": payload.quantity_delta, "reason": payload.reason, "new_stock": new_stock}, user=current_user)
    return {"message": "Stock adjusted successfully", "new_available_quantity": new_stock}

# --- Suppliers ---

@router.get("/suppliers")
def list_suppliers(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:view"))
):
    return db.query(Supplier).filter(Supplier.is_active == True).all()

@router.post("/suppliers")
def create_supplier(
    payload: SupplierCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("pharmacy:stock"))
):
    sup = Supplier(
        name=payload.name,
        contact_person=payload.contact_person,
        phone=payload.phone,
        email=payload.email,
        gstin=payload.gstin,
        address=payload.address
    )
    db.add(sup)
    db.commit()
    db.refresh(sup)
    log_audit(db, "SUPPLIER_CREATE", "SUPPLIER", sup.id, {"name": sup.name}, user=current_user)
    return sup
