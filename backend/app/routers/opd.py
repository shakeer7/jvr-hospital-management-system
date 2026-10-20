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
        queue_list.append({
            "visit_id": visit.id,
            "encounter_id": enc.id,
            "patient_id": patient.id,
            "uhid": patient.uhid,
            "name": f"{patient.first_name} {patient.last_name}",
            "gender": patient.gender,
            "age": patient.age_years,
            "token_number": visit.token_number,
            "queue_status": visit.queue_status,
            "consultation_fee": float(visit.consultation_fee),
            "symptoms": visit.symptoms,
            "diagnosis": visit.diagnosis,
            "treatment_plan": visit.treatment_plan,
            "start_time": enc.start_time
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
    db.commit()

    log_audit(db, "OPD_VISIT_REGISTERED", "OPD_VISIT", opd_visit.id, {"token": next_token, "uhid": patient.uhid}, user=current_user)
    return {
        "visit_id": opd_visit.id,
        "encounter_id": encounter.id,
        "token_number": next_token,
        "queue_status": "WAITING",
        "patient_name": f"{patient.first_name} {patient.last_name}",
        "uhid": patient.uhid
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
