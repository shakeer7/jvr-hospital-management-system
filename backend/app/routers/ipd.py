from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.patient import Patient, PatientEncounter
from backend.app.models.bed import Ward, Bed, Admission, BedAssignment
from backend.app.models.user import User
from backend.app.schemas.bed import AdmissionCreate, BedTransferRequest, DischargeRequest
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/ipd", tags=["Inpatient Department (IPD)"])

def generate_admission_number(db: Session) -> str:
    year = datetime.now().year
    prefix = f"IPD-{year}-"
    last_adm = (
        db.query(Admission)
        .filter(Admission.admission_number.like(f"{prefix}%"))
        .order_by(Admission.admission_number.desc())
        .first()
    )
    if last_adm and last_adm.admission_number:
        try:
            last_seq = int(last_adm.admission_number.split("-")[-1])
            new_seq = last_seq + 1
        except ValueError:
            new_seq = 1
    else:
        new_seq = 1
    return f"{prefix}{new_seq:04d}"

# --- Wards & Beds Grid ---

@router.get("/wards")
def get_wards_and_beds(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ipd:admit"))
):
    wards = db.query(Ward).filter(Ward.is_active == True).all()
    results = []
    for ward in wards:
        beds_list = []
        for bed in ward.beds:
            # Check occupant
            active_assign = (
                db.query(BedAssignment)
                .join(Admission)
                .filter(
                    BedAssignment.bed_id == bed.id,
                    BedAssignment.assigned_to == None,
                    Admission.status == "ADMITTED"
                )
                .first()
            )
            patient_info = None
            if active_assign and active_assign.admission and active_assign.admission.patient:
                p = active_assign.admission.patient
                patient_info = {
                    "admission_id": active_assign.admission.id,
                    "admission_number": active_assign.admission.admission_number,
                    "uhid": p.uhid,
                    "name": f"{p.first_name} {p.last_name}",
                    "gender": p.gender,
                    "age": p.age_years,
                    "admitted_date": active_assign.assigned_from
                }

            beds_list.append({
                "id": bed.id,
                "bed_number": bed.bed_number,
                "status": bed.status,
                "notes": bed.notes,
                "occupant": patient_info
            })

        results.append({
            "id": ward.id,
            "name": ward.name,
            "ward_type": ward.ward_type,
            "base_rate_per_day": float(ward.base_rate_per_day),
            "beds": beds_list
        })
    return results

# --- Admissions ---

@router.get("/admissions")
def list_admissions(
    status_filter: Optional[str] = "ADMITTED",
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ipd:admit"))
):
    query = db.query(Admission)
    if status_filter:
        query = query.filter(Admission.status == status_filter)

    admissions = query.order_by(Admission.admission_date.desc()).all()
    results = []
    for adm in admissions:
        p = adm.patient
        bed = db.query(Bed).filter(Bed.id == adm.current_bed_id).first()
        ward = bed.ward if bed else None
        results.append({
            "id": adm.id,
            "admission_number": adm.admission_number,
            "patient_id": p.id if p else "",
            "uhid": p.uhid if p else "",
            "patient_name": f"{p.first_name} {p.last_name}" if p else "Unknown",
            "gender": p.gender if p else "",
            "phone": p.phone if p else "",
            "ward_name": ward.name if ward else "Unknown",
            "bed_number": bed.bed_number if bed else "Unknown",
            "admission_date": adm.admission_date,
            "discharge_date": adm.discharge_date,
            "status": adm.status,
            "admission_notes": adm.admission_notes
        })
    return results

@router.post("/admit")
def admit_patient(
    payload: AdmissionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ipd:admit"))
):
    # 1. Verify Patient
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # 2. Check if patient is already admitted
    active_adm = db.query(Admission).filter(Admission.patient_id == payload.patient_id, Admission.status == "ADMITTED").first()
    if active_adm:
        raise HTTPException(status_code=400, detail=f"Patient is already actively admitted under {active_adm.admission_number}")

    # 3. Check Target Bed Availability (Row conflict prevention)
    bed = db.query(Bed).filter(Bed.id == payload.bed_id).with_for_update().first()
    if not bed:
        raise HTTPException(status_code=404, detail="Bed not found")
    if bed.status != "AVAILABLE":
        raise HTTPException(status_code=409, detail=f"Bed '{bed.bed_number}' is not available (Status: {bed.status}). Cannot assign two patients to the same bed.")

    adm_number = generate_admission_number(db)
    now = datetime.now(timezone.utc)

    # 4. Create Encounter
    encounter = PatientEncounter(
        patient_id=patient.id,
        encounter_type="IPD",
        status="IN_PROGRESS",
        attending_staff_id=payload.admitting_doctor_id,
        start_time=now
    )
    db.add(encounter)
    db.flush()

    # 5. Create Admission
    admission = Admission(
        admission_number=adm_number,
        patient_id=patient.id,
        admitting_doctor_id=payload.admitting_doctor_id,
        ward_id=payload.ward_id,
        current_bed_id=payload.bed_id,
        admission_date=now,
        status="ADMITTED",
        admission_notes=payload.admission_notes
    )
    db.add(admission)
    db.flush()

    # 6. Create Bed Assignment & update Bed status
    assignment = BedAssignment(
        admission_id=admission.id,
        bed_id=bed.id,
        assigned_from=now
    )
    db.add(assignment)
    bed.status = "OCCUPIED"

    db.commit()
    log_audit(db, "IPD_PATIENT_ADMITTED", "ADMISSION", admission.id, {"admission_number": adm_number, "bed": bed.bed_number}, user=current_user)

    ward = db.query(Ward).filter(Ward.id == payload.ward_id).first()
    return {
        "success": True,
        "admission_id": admission.id,
        "admission_number": adm_number,
        "bed_number": bed.bed_number,
        "ward_name": ward.name if ward else "Inpatient Ward",
        "patient_name": f"{patient.first_name} {patient.last_name}",
        "uhid": patient.uhid,
        "gender": patient.gender,
        "age": patient.age_years,
        "phone": patient.phone,
        "admission_date": now.isoformat(),
        "notes": payload.admission_notes
    }

@router.post("/admissions/{admission_id}/transfer")
def transfer_bed(
    admission_id: str,
    payload: BedTransferRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ipd:transfer"))
):
    admission = db.query(Admission).filter(Admission.id == admission_id).first()
    if not admission or admission.status != "ADMITTED":
        raise HTTPException(status_code=404, detail="Active admission not found")

    new_bed = db.query(Bed).filter(Bed.id == payload.target_bed_id).with_for_update().first()
    if not new_bed or new_bed.status != "AVAILABLE":
        raise HTTPException(status_code=409, detail=f"Target bed '{new_bed.bed_number if new_bed else ''}' is not available")

    old_bed = db.query(Bed).filter(Bed.id == admission.current_bed_id).first()
    now = datetime.now(timezone.utc)

    # Close previous bed assignment
    curr_assignment = (
        db.query(BedAssignment)
        .filter(BedAssignment.admission_id == admission.id, BedAssignment.assigned_to == None)
        .first()
    )
    if curr_assignment:
        curr_assignment.assigned_to = now
        curr_assignment.transfer_reason = payload.reason

    if old_bed:
        old_bed.status = "AVAILABLE"

    # Assign new bed
    new_assignment = BedAssignment(
        admission_id=admission.id,
        bed_id=new_bed.id,
        assigned_from=now
    )
    db.add(new_assignment)
    new_bed.status = "OCCUPIED"
    admission.current_bed_id = new_bed.id
    admission.ward_id = payload.target_ward_id

    db.commit()
    log_audit(db, "IPD_BED_TRANSFER", "ADMISSION", admission.id, {"from_bed": old_bed.bed_number if old_bed else "", "to_bed": new_bed.bed_number}, user=current_user)

    return {"message": f"Transferred successfully to bed {new_bed.bed_number}"}

@router.post("/admissions/{admission_id}/discharge")
def discharge_patient(
    admission_id: str,
    payload: DischargeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ipd:discharge"))
):
    admission = db.query(Admission).filter(Admission.id == admission_id).first()
    if not admission or admission.status != "ADMITTED":
        raise HTTPException(status_code=404, detail="Active admission not found")

    now = datetime.now(timezone.utc)
    admission.status = "DISCHARGED"
    admission.discharge_date = now
    admission.discharge_summary = payload.discharge_summary
    admission.discharge_condition = payload.discharge_condition

    # Free the bed
    bed = db.query(Bed).filter(Bed.id == admission.current_bed_id).first()
    if bed:
        bed.status = "AVAILABLE"

    # Close active bed assignment
    active_assign = db.query(BedAssignment).filter(BedAssignment.admission_id == admission.id, BedAssignment.assigned_to == None).first()
    if active_assign:
        active_assign.assigned_to = now

    db.commit()
    log_audit(db, "IPD_PATIENT_DISCHARGED", "ADMISSION", admission.id, {"admission_number": admission.admission_number}, user=current_user)

    return {"message": "Patient discharged successfully", "admission_number": admission.admission_number}
