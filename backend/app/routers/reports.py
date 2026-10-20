from datetime import datetime, date, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.app.core.database import get_db
from backend.app.core.permissions import require_permission, get_current_user
from backend.app.models.patient import Patient, PatientEncounter, Appointment
from backend.app.models.clinical import OPDVisit, EmergencyEncounter
from backend.app.models.bed import Ward, Bed, Admission
from backend.app.models.billing import Invoice, Payment
from backend.app.models.pharmacy import Medicine, MedicineBatch
from backend.app.models.lab import LabRequest
from backend.app.models.user import User

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])

@router.get("/dashboard-stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    today = date.today()

    # Total Patients
    total_patients = db.query(Patient).count()

    # Today's Appointments
    today_appointments = db.query(Appointment).filter(Appointment.appointment_date == today).count()

    # Current OPD Queue Waiting
    opd_waiting = (
        db.query(OPDVisit)
        .join(PatientEncounter)
        .filter(func.date(PatientEncounter.start_time) == today, OPDVisit.queue_status == "WAITING")
        .count()
    )

    # Inpatient Beds
    total_beds = db.query(Bed).count()
    occupied_beds = db.query(Bed).filter(Bed.status == "OCCUPIED").count()
    available_beds = db.query(Bed).filter(Bed.status == "AVAILABLE").count()
    active_admissions = db.query(Admission).filter(Admission.status == "ADMITTED").count()

    # Emergency Active
    emergency_active = (
        db.query(EmergencyEncounter)
        .join(PatientEncounter)
        .filter(PatientEncounter.status == "IN_PROGRESS")
        .count()
    )

    # Today's Collections
    today_collections = (
        db.query(func.coalesce(func.sum(Payment.amount_paid), 0.0))
        .filter(func.date(Payment.payment_date) == today)
        .scalar()
    ) or 0.0

    # Pending Labs
    pending_labs = db.query(LabRequest).filter(LabRequest.status.in_(["ORDERED", "SAMPLE_COLLECTED", "PROCESSING"])).count()

    # Pharmacy Low Stock Alerts
    low_stock_count = 0
    medicines = db.query(Medicine).filter(Medicine.is_active == True).all()
    for med in medicines:
        stock = sum(b.quantity_available for b in med.batches if b.expiry_date >= today)
        if stock <= med.reorder_threshold:
            low_stock_count += 1

    return {
        "total_patients": total_patients,
        "today_appointments": today_appointments,
        "opd_waiting": opd_waiting,
        "active_admissions": active_admissions,
        "total_beds": total_beds,
        "occupied_beds": occupied_beds,
        "available_beds": available_beds,
        "emergency_active": emergency_active,
        "today_collections": float(today_collections),
        "pending_labs": pending_labs,
        "low_stock_count": low_stock_count
    }

@router.get("/bed-occupancy")
def get_bed_occupancy_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("reports:view"))
):
    wards = db.query(Ward).filter(Ward.is_active == True).all()
    results = []
    for ward in wards:
        total = len(ward.beds)
        occupied = sum(1 for b in ward.beds if b.status == "OCCUPIED")
        available = sum(1 for b in ward.beds if b.status == "AVAILABLE")
        rate = (occupied / total * 100) if total > 0 else 0.0

        results.append({
            "ward_name": ward.name,
            "ward_type": ward.ward_type,
            "total_beds": total,
            "occupied_beds": occupied,
            "available_beds": available,
            "occupancy_rate_percent": round(rate, 1)
        })
    return results

@router.get("/daily-collections")
def get_daily_collections(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("reports:view"))
):
    start = start_date or (date.today() - timedelta(days=7))
    end = end_date or date.today()

    payments = (
        db.query(Payment)
        .filter(func.date(Payment.payment_date) >= start, func.date(Payment.payment_date) <= end)
        .order_by(Payment.payment_date.desc())
        .all()
    )

    by_method = {}
    total_collected = 0.0
    for pmt in payments:
        amount = float(pmt.amount_paid)
        total_collected += amount
        by_method[pmt.payment_method] = by_method.get(pmt.payment_method, 0.0) + amount

    return {
        "period": {"start": start, "end": end},
        "total_collected": total_collected,
        "by_payment_method": by_method,
        "transaction_count": len(payments)
    }
