from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.patient import Patient, PatientEncounter
from backend.app.models.clinical import EmergencyEncounter
from backend.app.models.user import User
from backend.app.schemas.encounter import EmergencyTriageCreate, EmergencyDispositionUpdate
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/emergency", tags=["Emergency Department"])

@router.get("/queue")
def list_emergency_queue(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("emergency:manage"))
):
    encounters = (
        db.query(EmergencyEncounter, PatientEncounter, Patient)
        .join(PatientEncounter, EmergencyEncounter.encounter_id == PatientEncounter.id)
        .join(Patient, PatientEncounter.patient_id == Patient.id)
        .filter(PatientEncounter.status == "IN_PROGRESS")
        .order_by(
            # Sort RED first, then YELLOW, then GREEN
            EmergencyEncounter.triage_level.asc(),
            PatientEncounter.start_time.asc()
        )
        .all()
    )

    results = []
    for em, enc, patient in encounters:
        results.append({
            "emergency_id": em.id,
            "encounter_id": enc.id,
            "patient_id": patient.id,
            "uhid": patient.uhid,
            "name": f"{patient.first_name} {patient.last_name}",
            "gender": patient.gender,
            "age": patient.age_years,
            "phone": patient.phone,
            "triage_level": em.triage_level,
            "arrival_mode": em.arrival_mode,
            "primary_complaint": em.primary_complaint,
            "triage_notes": em.triage_notes,
            "start_time": enc.start_time
        })
    return results

@router.post("/intake")
def emergency_intake(
    payload: EmergencyTriageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("emergency:manage"))
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    encounter = PatientEncounter(
        patient_id=patient.id,
        encounter_type="EMERGENCY",
        status="IN_PROGRESS",
        start_time=datetime.now(timezone.utc)
    )
    db.add(encounter)
    db.flush()

    em_encounter = EmergencyEncounter(
        encounter_id=encounter.id,
        triage_level=payload.triage_level,
        arrival_mode=payload.arrival_mode,
        primary_complaint=payload.primary_complaint,
        triage_notes=payload.triage_notes
    )
    db.add(em_encounter)
    db.commit()

    log_audit(db, "EMERGENCY_INTAKE", "EMERGENCY", em_encounter.id, {"triage": payload.triage_level, "uhid": patient.uhid}, user=current_user)
    return {
        "emergency_id": em_encounter.id,
        "encounter_id": encounter.id,
        "triage_level": em_encounter.triage_level,
        "patient_name": f"{patient.first_name} {patient.last_name}",
        "message": "Emergency triage recorded. Proceed with immediate clinical stabilization."
    }

@router.put("/cases/{emergency_id}/disposition")
def update_emergency_disposition(
    emergency_id: str,
    payload: EmergencyDispositionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("emergency:manage"))
):
    em = db.query(EmergencyEncounter).filter(EmergencyEncounter.id == emergency_id).first()
    if not em:
        raise HTTPException(status_code=404, detail="Emergency record not found")

    em.disposition = payload.disposition
    if em.encounter:
        em.encounter.status = "COMPLETED"
        em.encounter.end_time = datetime.now(timezone.utc)

    db.commit()
    log_audit(db, "EMERGENCY_DISPOSITION", "EMERGENCY", em.id, {"disposition": payload.disposition}, user=current_user)
    return {"message": f"Emergency case disposition updated to {payload.disposition}"}
