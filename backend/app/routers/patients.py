from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.patient import Patient, PatientEncounter, Appointment
from backend.app.models.user import User
from backend.app.schemas.patient import PatientCreate, PatientUpdate, PatientOut
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/patients", tags=["Patients"])

def generate_uhid(db: Session) -> str:
    current_year = datetime.now().year
    prefix = f"JVR-{current_year}-"
    # Find max sequence for current year
    last_patient = (
        db.query(Patient)
        .filter(Patient.uhid.like(f"{prefix}%"))
        .order_by(Patient.uhid.desc())
        .first()
    )
    if last_patient and last_patient.uhid:
        try:
            last_seq = int(last_patient.uhid.split("-")[-1])
            new_seq = last_seq + 1
        except ValueError:
            new_seq = 1
    else:
        new_seq = 1
    return f"{prefix}{new_seq:05d}"

@router.get("", response_model=List[PatientOut])
def list_patients(
    query: Optional[str] = Query(None, description="Search by name, phone, or UHID"),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:read"))
):
    stmt = db.query(Patient)
    if query:
        search_filter = f"%{query.strip()}%"
        stmt = stmt.filter(
            or_(
                Patient.uhid.ilike(search_filter),
                Patient.first_name.ilike(search_filter),
                Patient.last_name.ilike(search_filter),
                Patient.phone.ilike(search_filter)
            )
        )
    return stmt.order_by(Patient.created_at.desc()).limit(limit).all()

@router.post("/check-duplicate")
def check_duplicate_patient(
    phone: str,
    first_name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:read"))
):
    matches = (
        db.query(Patient)
        .filter(
            Patient.phone == phone.strip(),
            Patient.first_name.ilike(f"%{first_name.strip()}%")
        )
        .all()
    )
    return {
        "is_duplicate_suspected": len(matches) > 0,
        "count": len(matches),
        "matches": [
            {
                "id": m.id,
                "uhid": m.uhid,
                "name": f"{m.first_name} {m.last_name}",
                "phone": m.phone,
                "gender": m.gender,
                "age_years": m.age_years
            } for m in matches
        ]
    }

@router.post("", response_model=PatientOut)
def register_patient(
    payload: PatientCreate,
    force_duplicate: bool = Query(False, description="Proceed even if duplicate suspected"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:create"))
):
    if not force_duplicate:
        duplicate = db.query(Patient).filter(
            Patient.phone == payload.phone.strip(),
            Patient.first_name.ilike(payload.first_name.strip())
        ).first()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Potential duplicate patient detected (UHID: {duplicate.uhid}). Confirm to register anyway."
            )

    uhid = generate_uhid(db)
    patient = Patient(
        uhid=uhid,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        gender=payload.gender,
        dob=payload.dob,
        age_years=payload.age_years,
        blood_group=payload.blood_group,
        phone=payload.phone.strip(),
        emergency_contact_name=payload.emergency_contact_name,
        emergency_contact_phone=payload.emergency_contact_phone,
        address=payload.address,
        city=payload.city,
        pincode=payload.pincode,
        national_id_type=payload.national_id_type,
        national_id_masked=payload.national_id_masked,
        allergies=payload.allergies,
        medical_history=payload.medical_history,
        created_by=current_user.id
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)

    log_audit(db, "PATIENT_REGISTER", "PATIENT", patient.id, {"uhid": patient.uhid, "name": f"{patient.first_name} {patient.last_name}"}, user=current_user)
    return patient

@router.get("/{patient_id}", response_model=PatientOut)
def get_patient(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:read"))
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    return patient

@router.put("/{patient_id}", response_model=PatientOut)
def update_patient(
    patient_id: str,
    payload: PatientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:update"))
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    update_data = payload.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(patient, field, value)

    patient.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(patient)

    log_audit(db, "PATIENT_UPDATE", "PATIENT", patient.id, {"uhid": patient.uhid}, user=current_user)
    return patient

@router.get("/{patient_id}/encounters")
def get_patient_encounters(
    patient_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("patient:read"))
):
    encounters = (
        db.query(PatientEncounter)
        .filter(PatientEncounter.patient_id == patient_id)
        .order_by(PatientEncounter.start_time.desc())
        .all()
    )
    return encounters
