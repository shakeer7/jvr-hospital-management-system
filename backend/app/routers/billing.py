from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.billing import ServiceCatalogue, Invoice, InvoiceItem, Payment, Refund
from backend.app.models.patient import Patient
from backend.app.models.user import User
from backend.app.schemas.billing import ServiceCreate, InvoiceCreate, PaymentCreate, RefundCreate
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/billing", tags=["Billing & Cashier"])

def generate_invoice_number(db: Session) -> str:
    year = datetime.now().year
    prefix = f"INV-{year}-"
    last_inv = (
        db.query(Invoice)
        .filter(Invoice.invoice_number.like(f"{prefix}%"))
        .order_by(Invoice.invoice_number.desc())
        .first()
    )
    if last_inv and last_inv.invoice_number:
        try:
            last_seq = int(last_inv.invoice_number.split("-")[-1])
            new_seq = last_seq + 1
        except ValueError:
            new_seq = 1
    else:
        new_seq = 1
    return f"{prefix}{new_seq:05d}"

def generate_receipt_number(db: Session) -> str:
    year = datetime.now().year
    prefix = f"RCP-{year}-"
    last_rcp = (
        db.query(Payment)
        .filter(Payment.receipt_number.like(f"{prefix}%"))
        .order_by(Payment.receipt_number.desc())
        .first()
    )
    if last_rcp and last_rcp.receipt_number:
        try:
            last_seq = int(last_rcp.receipt_number.split("-")[-1])
            new_seq = last_seq + 1
        except ValueError:
            new_seq = 1
    else:
        new_seq = 1
    return f"{prefix}{new_seq:05d}"

# --- Service Catalogue ---

@router.get("/services")
def list_services(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create"))
):
    return db.query(ServiceCatalogue).filter(ServiceCatalogue.is_active == True).all()

@router.post("/services")
def create_service(
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:settings"))
):
    existing = db.query(ServiceCatalogue).filter(ServiceCatalogue.service_code == payload.service_code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Service code already exists")

    service = ServiceCatalogue(
        service_code=payload.service_code,
        service_name=payload.service_name,
        category=payload.category,
        default_rate=payload.default_rate
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    log_audit(db, "SERVICE_CATALOGUE_CREATE", "SERVICE", service.id, {"code": service.service_code}, user=current_user)
    return service

# --- Invoices ---

@router.get("/invoices")
def list_invoices(
    patient_id: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create"))
):
    query = db.query(Invoice)
    if patient_id:
        query = query.filter(Invoice.patient_id == patient_id)
    if status_filter:
        query = query.filter(Invoice.status == status_filter)

    invoices = query.order_by(Invoice.created_at.desc()).all()
    results = []
    for inv in invoices:
        p = inv.patient
        results.append({
            "id": inv.id,
            "invoice_number": inv.invoice_number,
            "patient_id": inv.patient_id,
            "patient_name": f"{p.first_name} {p.last_name}" if p else "Unknown",
            "uhid": p.uhid if p else "",
            "subtotal_amount": float(inv.subtotal_amount),
            "discount_amount": float(inv.discount_amount),
            "tax_amount": float(inv.tax_amount),
            "net_total": float(inv.net_total),
            "paid_amount": float(inv.paid_amount),
            "balance_amount": float(inv.balance_amount),
            "status": inv.status,
            "created_at": inv.created_at
        })
    return results

@router.get("/invoices/{invoice_id}")
def get_invoice_details(
    invoice_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create"))
):
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    p = inv.patient
    items = []
    for itm in inv.items:
        items.append({
            "id": itm.id,
            "item_type": itm.item_type,
            "item_description": itm.item_description,
            "unit_price": float(itm.unit_price),
            "quantity": float(itm.quantity),
            "total_price": float(itm.total_price)
        })

    payments = []
    for pmt in inv.payments:
        payments.append({
            "id": pmt.id,
            "receipt_number": pmt.receipt_number,
            "amount_paid": float(pmt.amount_paid),
            "payment_method": pmt.payment_method,
            "payment_date": pmt.payment_date,
            "reference": pmt.payment_reference
        })

    return {
        "id": inv.id,
        "invoice_number": inv.invoice_number,
        "patient": {
            "id": p.id if p else "",
            "uhid": p.uhid if p else "",
            "name": f"{p.first_name} {p.last_name}" if p else "",
            "phone": p.phone if p else "",
            "gender": p.gender if p else "",
            "age": p.age_years if p else ""
        },
        "subtotal_amount": float(inv.subtotal_amount),
        "discount_amount": float(inv.discount_amount),
        "discount_reason": inv.discount_reason,
        "tax_amount": float(inv.tax_amount),
        "net_total": float(inv.net_total),
        "paid_amount": float(inv.paid_amount),
        "balance_amount": float(inv.balance_amount),
        "status": inv.status,
        "created_at": inv.created_at,
        "items": items,
        "payments": payments
    }

@router.post("/invoices")
def create_invoice(
    payload: InvoiceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:create"))
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    if not payload.items:
        raise HTTPException(status_code=400, detail="Invoice must contain at least one line item")

    # Discount authorization check: Discounts > 0 require billing:authorize or Admin
    if payload.discount_amount > 0:
        has_auth = current_user.role and (
            current_user.role.name == "Administrator" or 
            any(p.code == "billing:authorize" for p in current_user.role.permissions)
        )
        if not has_auth:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Discounts require administrative authorization."
            )

    subtotal = sum(item.unit_price * item.quantity for item in payload.items)
    net_total = max(0.0, subtotal - payload.discount_amount + payload.tax_amount)

    inv_num = generate_invoice_number(db)
    invoice = Invoice(
        invoice_number=inv_num,
        patient_id=payload.patient_id,
        encounter_id=payload.encounter_id,
        subtotal_amount=subtotal,
        discount_amount=payload.discount_amount,
        discount_reason=payload.discount_reason,
        discount_approved_by=current_user.id if payload.discount_amount > 0 else None,
        tax_amount=payload.tax_amount,
        net_total=net_total,
        paid_amount=0.0,
        balance_amount=net_total,
        status="ISSUED",
        created_by=current_user.id
    )
    db.add(invoice)
    db.flush()

    for itm in payload.items:
        line = InvoiceItem(
            invoice_id=invoice.id,
            item_type=itm.item_type,
            item_reference_id=itm.item_reference_id,
            item_description=itm.item_description,
            unit_price=itm.unit_price,
            quantity=itm.quantity,
            total_price=itm.unit_price * itm.quantity
        )
        db.add(line)

    db.commit()
    log_audit(db, "INVOICE_CREATE", "INVOICE", invoice.id, {"invoice_number": inv_num, "net_total": net_total}, user=current_user)
    return {
        "invoice_id": invoice.id,
        "invoice_number": inv_num,
        "net_total": net_total,
        "status": invoice.status
    }

# --- Payments & Receipts ---

@router.post("/payments")
def collect_payment(
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:payment"))
):
    inv = db.query(Invoice).filter(Invoice.id == payload.invoice_id).with_for_update().first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if inv.status == "PAID":
        raise HTTPException(status_code=400, detail="This invoice has already been fully paid")

    if payload.amount_paid <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero")

    rcp_num = generate_receipt_number(db)
    payment = Payment(
        receipt_number=rcp_num,
        invoice_id=inv.id,
        patient_id=inv.patient_id,
        amount_paid=payload.amount_paid,
        payment_method=payload.payment_method,
        payment_reference=payload.payment_reference,
        received_by=current_user.id,
        payment_date=datetime.now(timezone.utc),
        notes=payload.notes
    )
    db.add(payment)

    new_paid = float(inv.paid_amount) + payload.amount_paid
    inv.paid_amount = new_paid
    inv.balance_amount = max(0.0, float(inv.net_total) - new_paid)

    if inv.balance_amount <= 0.0:
        inv.status = "PAID"
    else:
        inv.status = "PARTIALLY_PAID"

    db.commit()
    log_audit(db, "PAYMENT_COLLECTED", "PAYMENT", payment.id, {"receipt_number": rcp_num, "amount": payload.amount_paid}, user=current_user)

    return {
        "success": True,
        "receipt_number": rcp_num,
        "amount_paid": payload.amount_paid,
        "balance_remaining": float(inv.balance_amount),
        "invoice_status": inv.status
    }

# --- Refunds ---

@router.post("/refunds")
def process_refund(
    payload: RefundCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("billing:refund"))
):
    pmt = db.query(Payment).filter(Payment.id == payload.payment_id).first()
    if not pmt:
        raise HTTPException(status_code=404, detail="Original payment record not found")

    if payload.amount_refunded <= 0 or payload.amount_refunded > float(pmt.amount_paid):
        raise HTTPException(status_code=400, detail=f"Refund amount cannot exceed payment amount of ₹{pmt.amount_paid}")

    ref_num = f"REF-{datetime.now().year}-{int(datetime.now().timestamp()) % 100000:05d}"
    refund = Refund(
        refund_number=ref_num,
        payment_id=pmt.id,
        invoice_id=pmt.invoice_id,
        amount_refunded=payload.amount_refunded,
        reason=payload.reason,
        authorized_by=current_user.id,
        processed_by=current_user.id
    )
    db.add(refund)

    # Update invoice paid balance
    inv = pmt.invoice
    inv.paid_amount = max(0.0, float(inv.paid_amount) - payload.amount_refunded)
    inv.balance_amount = max(0.0, float(inv.net_total) - float(inv.paid_amount))
    inv.status = "PARTIALLY_PAID" if inv.balance_amount > 0 else "PAID"

    db.commit()
    log_audit(db, "REFUND_PROCESSED", "REFUND", refund.id, {"refund_number": ref_num, "amount": payload.amount_refunded}, user=current_user)

    return {
        "success": True,
        "refund_number": ref_num,
        "amount_refunded": payload.amount_refunded,
        "message": "Refund processed and audited successfully"
    }
