from datetime import datetime, timezone, date
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.patient import Patient, PatientEncounter, Appointment
from backend.app.models.clinical import OPDVisit, ClinicalNote
from backend.app.models.user import User
from backend.app.models.hospital import Department
from backend.app.models.billing import Invoice, InvoiceItem, Payment
from backend.app.routers.billing import generate_invoice_number, generate_receipt_number
from backend.app.schemas.patient import AppointmentCreate, AppointmentOut
from backend.app.schemas.encounter import OPDVisitCreate, OPDConsultationUpdate
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/opd", tags=["Outpatient Department (OPD)"])

# --- Appointments ---

@router.get("/appointments")
def list_appointments(
    appointment_date: Optional[date] = Query(None),
    status_filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointment:manage"))
):
    query = db.query(Appointment)
    if appointment_date:
        query = query.filter(Appointment.appointment_date == appointment_date)
    if status_filter:
        query = query.filter(Appointment.status == status_filter)
    
    appointments = query.order_by(Appointment.token_number.asc()).all()
    results = []
    for appt in appointments:
        results.append({
            "id": appt.id,
            "patient_id": appt.patient_id,
            "patient_name": f"{appt.patient.first_name} {appt.patient.last_name}" if appt.patient else "Unknown",
            "patient_uhid": appt.patient.uhid if appt.patient else "",
            "patient_phone": appt.patient.phone if appt.patient else "",
            "appointment_date": appt.appointment_date,
            "time_slot": appt.time_slot,
            "token_number": appt.token_number,
            "status": appt.status,
            "visit_reason": appt.visit_reason
        })
    return results

@router.post("/appointments")
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("appointment:manage"))
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Calculate token number for the given date
    max_token = (
        db.query(func.max(Appointment.token_number))
        .filter(Appointment.appointment_date == payload.appointment_date)
        .scalar()
    ) or 0
    new_token = max_token + 1

    appt = Appointment(
        patient_id=payload.patient_id,
        department_id=payload.department_id,
        doctor_id=payload.doctor_id,
        appointment_date=payload.appointment_date,
        time_slot=payload.time_slot,
        token_number=new_token,
        status="SCHEDULED",
        visit_reason=payload.visit_reason
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)

    log_audit(db, "APPOINTMENT_CREATE", "APPOINTMENT", appt.id, {"token": new_token, "date": str(payload.appointment_date)}, user=current_user)
    return appt

# --- OPD Queue & Visits ---

@router.get("/queue")
def get_opd_queue(
    date_filter: Optional[date] = Query(None),
    status_filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("opd:queue"))
):
    target_date = date_filter or date.today()
    query = (
        db.query(OPDVisit, PatientEncounter, Patient)
        .join(PatientEncounter, OPDVisit.encounter_id == PatientEncounter.id)
        .join(Patient, PatientEncounter.patient_id == Patient.id)
        .filter(func.date(PatientEncounter.start_time) == target_date)
    )
    if status_filter:
        query = query.filter(OPDVisit.queue_status == status_filter)

    records = query.order_by(OPDVisit.token_number.asc()).all()
    queue_list = []
    for visit, enc, patient in records:
        inv = db.query(Invoice).filter(Invoice.encounter_id == enc.id).first()
        rcp = None
        pmt_method = "CASH"
        if inv and inv.payments:
            rcp = inv.payments[0].receipt_number
            pmt_method = inv.payments[0].payment_method
        queue_list.append({
            "visit_id": visit.id,
            "encounter_id": enc.id,
            "patient_id": patient.id,
            "uhid": patient.uhid,
            "name": f"{patient.first_name} {patient.last_name}",
            "gender": patient.gender,
            "age": patient.age_years,
            "phone": patient.phone or "",
            "token_number": visit.token_number,
            "queue_status": visit.queue_status,
            "consultation_fee": float(visit.consultation_fee),
            "symptoms": visit.symptoms,
            "diagnosis": visit.diagnosis,
            "treatment_plan": visit.treatment_plan,
            "start_time": enc.start_time,
            "invoice_number": inv.invoice_number if inv else None,
            "receipt_number": rcp,
            "payment_method": pmt_method
        })
    return queue_list

@router.post("/register-visit")
def register_opd_visit(
    payload: OPDVisitCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("opd:queue"))
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Compute today's next token number
    today = date.today()
    max_token = (
        db.query(func.max(OPDVisit.token_number))
        .join(PatientEncounter)
        .filter(func.date(PatientEncounter.start_time) == today)
        .scalar()
    ) or 0
    next_token = max_token + 1

    # Create Patient Encounter
    encounter = PatientEncounter(
        patient_id=payload.patient_id,
        encounter_type="OPD",
        status="IN_PROGRESS",
        department_id=payload.department_id,
        attending_staff_id=payload.doctor_id,
        start_time=datetime.now(timezone.utc)
    )
    db.add(encounter)
    db.flush()

    # Create OPD Visit
    opd_visit = OPDVisit(
        encounter_id=encounter.id,
        token_number=next_token,
        queue_status="WAITING",
        consultation_fee=payload.consultation_fee,
        symptoms=payload.symptoms
    )
    db.add(opd_visit)

    # Auto-generate Official Invoice & Payment for the consultation
    fee = float(payload.consultation_fee or 0)
    invoice_number = None
    receipt_number = None
    if fee > 0:
        inv_num = generate_invoice_number(db)
        invoice = Invoice(
            invoice_number=inv_num,
            patient_id=patient.id,
            encounter_id=encounter.id,
            subtotal_amount=fee,
            discount_amount=0.0,
            tax_amount=0.0,
            net_total=fee,
            paid_amount=fee,
            balance_amount=0.0,
            status="PAID",
            created_by=current_user.id
        )
        db.add(invoice)
        db.flush()

        line = InvoiceItem(
            invoice_id=invoice.id,
            item_type="SERVICE",
            item_description="General OPD Consultation & Registration Fee",
            unit_price=fee,
            quantity=1,
            total_price=fee
        )
        db.add(line)

        rcp_num = generate_receipt_number(db)
        pmt = Payment(
            receipt_number=rcp_num,
            invoice_id=invoice.id,
            patient_id=patient.id,
            amount_paid=fee,
            payment_method=payload.payment_method or "CASH",
            payment_reference=payload.payment_reference,
            received_by=current_user.id,
            payment_date=datetime.now(timezone.utc),
            notes="OPD Walk-in Registration Consultation Fee"
        )
        db.add(pmt)
        invoice_number = inv_num
        receipt_number = rcp_num

    db.commit()

    log_audit(db, "OPD_VISIT_REGISTERED", "OPD_VISIT", opd_visit.id, {"token": next_token, "uhid": patient.uhid, "invoice": invoice_number}, user=current_user)
    return {
        "visit_id": opd_visit.id,
        "encounter_id": encounter.id,
        "token_number": next_token,
        "queue_status": "WAITING",
        "patient_name": f"{patient.first_name} {patient.last_name}",
        "uhid": patient.uhid,
        "gender": patient.gender,
        "age": patient.age_years,
        "phone": patient.phone,
        "consultation_fee": fee,
        "symptoms": payload.symptoms,
        "invoice_number": invoice_number,
        "receipt_number": receipt_number,
        "payment_method": payload.payment_method or "CASH",
        "payment_reference": payload.payment_reference or "",
        "start_time": encounter.start_time.isoformat()
    }

@router.put("/visits/{visit_id}/consultation")
def update_consultation_notes(
    visit_id: str,
    payload: OPDConsultationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("opd:consult"))
):
    visit = db.query(OPDVisit).filter(OPDVisit.id == visit_id).first()
    if not visit:
        raise HTTPException(status_code=404, detail="OPD visit not found")

    if payload.symptoms is not None:
        visit.symptoms = payload.symptoms
    if payload.diagnosis is not None:
        visit.diagnosis = payload.diagnosis
    if payload.treatment_plan is not None:
        visit.treatment_plan = payload.treatment_plan
    if payload.follow_up_date is not None:
        visit.follow_up_date = payload.follow_up_date
    if payload.queue_status:
        visit.queue_status = payload.queue_status

    if payload.queue_status == "COMPLETED" and visit.encounter:
        visit.encounter.status = "COMPLETED"
        visit.encounter.end_time = datetime.now(timezone.utc)

    db.commit()
    log_audit(db, "OPD_CONSULTATION_UPDATE", "OPD_VISIT", visit.id, {"status": visit.queue_status}, user=current_user)
    return {"message": "Consultation updated successfully", "visit_id": visit.id}
