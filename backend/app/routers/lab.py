from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.lab import LabTestCatalogue, LabRequest, LabResult
from backend.app.models.patient import Patient, PatientEncounter
from backend.app.models.user import User
from backend.app.schemas.lab import LabTestCreate, LabRequestCreate, LabResultEntry, LabResultVerify
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/lab", tags=["Laboratory"])

def generate_lab_request_number(db: Session) -> str:
    year = datetime.now().year
    prefix = f"LAB-{year}-"
    last_req = (
        db.query(LabRequest)
        .filter(LabRequest.request_number.like(f"{prefix}%"))
        .order_by(LabRequest.request_number.desc())
        .first()
    )
    if last_req and last_req.request_number:
        try:
            last_seq = int(last_req.request_number.split("-")[-1])
            new_seq = last_seq + 1
        except ValueError:
            new_seq = 1
    else:
        new_seq = 1
    return f"{prefix}{new_seq:04d}"

# --- Test Catalogue ---

@router.get("/tests")
def list_tests(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:order"))
):
    return db.query(LabTestCatalogue).filter(LabTestCatalogue.is_active == True).all()

@router.post("/tests")
def create_test(
    payload: LabTestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("admin:settings"))
):
    existing = db.query(LabTestCatalogue).filter(LabTestCatalogue.test_code == payload.test_code).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Test code '{payload.test_code}' already exists")

    test = LabTestCatalogue(
        test_code=payload.test_code,
        test_name=payload.test_name,
        category=payload.category,
        sample_type=payload.sample_type,
        standard_rate=payload.standard_rate,
        normal_range=payload.normal_range,
        units=payload.units
    )
    db.add(test)
    db.commit()
    db.refresh(test)
    log_audit(db, "LAB_TEST_CATALOGUE_CREATE", "LAB_TEST", test.id, {"code": test.test_code}, user=current_user)
    return test

# --- Lab Requests ---

@router.get("/requests")
def list_requests(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:order"))
):
    query = (
        db.query(LabRequest, LabTestCatalogue, Patient)
        .join(LabTestCatalogue, LabRequest.test_id == LabTestCatalogue.id)
        .join(Patient, LabRequest.patient_id == Patient.id)
    )
    if status_filter:
        query = query.filter(LabRequest.status == status_filter)

    records = query.order_by(LabRequest.created_at.desc()).all()
    results = []
    for req, test, patient in records:
        result_data = None
        if req.result:
            result_data = {
                "id": req.result.id,
                "values": req.result.result_values,
                "remarks": req.result.clinical_remarks,
                "is_verified": req.result.is_verified,
                "entered_at": req.result.entered_at,
                "verified_at": req.result.verified_at
            }

        results.append({
            "id": req.id,
            "request_number": req.request_number,
            "encounter_id": req.encounter_id,
            "patient_id": patient.id,
            "patient_name": f"{patient.first_name} {patient.last_name}",
            "uhid": patient.uhid,
            "test_code": test.test_code,
            "test_name": test.test_name,
            "sample_type": test.sample_type,
            "status": req.status,
            "sample_collected_at": req.sample_collected_at,
            "created_at": req.created_at,
            "result": result_data
        })
    return results

@router.post("/requests")
def order_lab_test(
    payload: LabRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:order"))
):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    test = db.query(LabTestCatalogue).filter(LabTestCatalogue.id == payload.test_id).first()
    if not test:
        raise HTTPException(status_code=404, detail="Lab test not found")

    req_num = generate_lab_request_number(db)
    lab_req = LabRequest(
        request_number=req_num,
        encounter_id=payload.encounter_id,
        patient_id=payload.patient_id,
        test_id=payload.test_id,
        ordered_by=current_user.id,
        status="ORDERED",
        notes=payload.notes
    )
    db.add(lab_req)
    db.commit()
    db.refresh(lab_req)

    log_audit(db, "LAB_TEST_ORDERED", "LAB_REQUEST", lab_req.id, {"request_number": req_num, "test": test.test_name}, user=current_user)
    return {"message": "Lab test ordered successfully", "request_number": req_num, "request_id": lab_req.id}

@router.post("/requests/{request_id}/collect-sample")
def collect_sample(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:entry"))
):
    req = db.query(LabRequest).filter(LabRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Lab request not found")

    req.status = "SAMPLE_COLLECTED"
    req.sample_collected_at = datetime.now(timezone.utc)
    req.sample_collected_by = current_user.id
    db.commit()

    log_audit(db, "LAB_SAMPLE_COLLECTED", "LAB_REQUEST", req.id, {"request_number": req.request_number}, user=current_user)
    return {"message": "Sample collection logged", "status": req.status}

@router.post("/requests/{request_id}/results")
def enter_lab_results(
    request_id: str,
    payload: LabResultEntry,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:entry"))
):
    req = db.query(LabRequest).filter(LabRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Lab request not found")

    result = db.query(LabResult).filter(LabResult.request_id == request_id).first()
    now = datetime.now(timezone.utc)

    if not result:
        result = LabResult(
            request_id=request_id,
            result_values=payload.result_values,
            clinical_remarks=payload.clinical_remarks,
            entered_by=current_user.id,
            entered_at=now,
            is_verified=False
        )
        db.add(result)
    else:
        if result.is_verified:
            raise HTTPException(status_code=400, detail="Cannot alter verified laboratory results without administrator override")
        result.result_values = payload.result_values
        result.clinical_remarks = payload.clinical_remarks
        result.entered_by = current_user.id
        result.entered_at = now

    req.status = "RESULTED"
    db.commit()

    log_audit(db, "LAB_RESULT_ENTERED", "LAB_REQUEST", req.id, {"request_number": req.request_number}, user=current_user)
    return {"message": "Results entered successfully", "result_id": result.id}

@router.post("/requests/{request_id}/verify")
def verify_lab_results(
    request_id: str,
    payload: LabResultVerify,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("lab:verify"))
):
    req = db.query(LabRequest).filter(LabRequest.id == request_id).first()
    if not req or not req.result:
        raise HTTPException(status_code=404, detail="Lab result not found for this request")

    if not payload.verified:
        req.result.is_verified = False
        req.status = "RESULTED"
    else:
        req.result.is_verified = True
        req.result.verified_by = current_user.id
        req.result.verified_at = datetime.now(timezone.utc)
        req.status = "VERIFIED"

    db.commit()
    log_audit(db, "LAB_RESULT_VERIFIED", "LAB_REQUEST", req.id, {"verifier": current_user.username, "verified": payload.verified}, user=current_user)
    return {"message": "Lab result verified and authorized", "status": req.status}
