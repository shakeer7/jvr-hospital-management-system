from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.security import get_password_hash
from backend.app.models.hospital import HospitalSetting, Department
from backend.app.models.bed import Ward, Bed
from backend.app.models.billing import ServiceCatalogue
from backend.app.models.user import User, Role
from backend.app.schemas.setup import SetupWizardPayload
from backend.app.utils.seed_data import seed_initial_permissions_and_roles
from backend.app.utils.audit import log_audit

router = APIRouter(prefix="/api/setup", tags=["Setup Wizard"])

@router.get("/status")
def get_setup_status(db: Session = Depends(get_db)):
    # Ensure baseline roles/permissions exist
    seed_initial_permissions_and_roles(db)
    
    setting = db.query(HospitalSetting).filter(HospitalSetting.id == 1).first()
    has_admin = db.query(User).join(Role).filter(Role.name == "Administrator", User.is_active == True).first() is not None

    is_completed = bool(setting and setting.is_setup_completed and has_admin)
    return {
        "is_setup_completed": is_completed,
        "hospital_name": setting.hospital_name if setting else "JVR Hospital",
        "currency_symbol": setting.currency_symbol if setting else "₹",
        "active_modules": setting.active_modules if setting else {}
    }

@router.post("/initialize")
def initialize_hospital(payload: SetupWizardPayload, db: Session = Depends(get_db)):
    setting = db.query(HospitalSetting).filter(HospitalSetting.id == 1).first()
    has_admin = db.query(User).join(Role).filter(Role.name == "Administrator", User.is_active == True).first() is not None

    if setting and setting.is_setup_completed and has_admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hospital setup has already been completed. Changes must be made via the Administrator settings."
        )

    try:
        # 1. Ensure Roles & Permissions are initialized
        seed_initial_permissions_and_roles(db)
        admin_role = db.query(Role).filter(Role.name == "Administrator").first()

        # 2. Update Hospital Settings
        if not setting:
            setting = HospitalSetting(id=1)
            db.add(setting)

        setting.hospital_name = payload.profile.hospital_name
        setting.tagline = payload.profile.tagline
        setting.address_line1 = payload.profile.address_line1
        setting.address_line2 = payload.profile.address_line2
        setting.city = payload.profile.city
        setting.state = payload.profile.state
        setting.pincode = payload.profile.pincode
        setting.phone_primary = payload.profile.phone_primary
        setting.phone_emergency = payload.profile.phone_emergency
        setting.email = payload.profile.email
        setting.currency_code = payload.profile.currency_code
        setting.currency_symbol = payload.profile.currency_symbol
        setting.timezone = payload.profile.timezone
        setting.date_format = payload.profile.date_format
        setting.tax_id = payload.profile.tax_id
        setting.active_modules = payload.modules
        setting.is_setup_completed = True

        # 3. Create Departments
        for dept_input in payload.departments:
            existing = db.query(Department).filter(Department.name == dept_input.name).first()
            if not existing:
                dept = Department(
                    name=dept_input.name,
                    code=dept_input.code,
                    description=dept_input.description
                )
                db.add(dept)

        # 4. Create Wards and Beds
        for ward_input in payload.wards:
            existing_ward = db.query(Ward).filter(Ward.name == ward_input.name).first()
            if not existing_ward:
                ward = Ward(
                    name=ward_input.name,
                    ward_type=ward_input.ward_type,
                    base_rate_per_day=ward_input.base_rate_per_day
                )
                db.add(ward)
                db.flush()  # get ward.id

                # Generate beds
                for i in range(1, ward_input.bed_count + 1):
                    prefix = ward_input.name[:3].upper().replace(" ", "")
                    bed_num = f"{prefix}-{i:02d}"
                    bed = Bed(ward_id=ward.id, bed_number=bed_num, status="AVAILABLE")
                    db.add(bed)

        # 5. Create Service Charges
        for sc in payload.service_charges:
            existing_sc = db.query(ServiceCatalogue).filter(ServiceCatalogue.service_code == sc.service_code).first()
            if not existing_sc:
                serv = ServiceCatalogue(
                    service_code=sc.service_code,
                    service_name=sc.service_name,
                    category=sc.category,
                    default_rate=sc.default_rate
                )
                db.add(serv)

        # 6. Create or Update Administrator Account
        admin_user = db.query(User).filter(User.username == payload.admin_account.username).first()
        if not admin_user:
            admin_user = User(
                username=payload.admin_account.username,
                hashed_password=get_password_hash(payload.admin_account.password),
                full_name=payload.admin_account.full_name,
                email=payload.admin_account.email,
                phone=payload.admin_account.phone,
                role_id=admin_role.id,
                is_active=True
            )
            db.add(admin_user)
        else:
            admin_user.hashed_password = get_password_hash(payload.admin_account.password)
            admin_user.full_name = payload.admin_account.full_name
            admin_user.role_id = admin_role.id
            admin_user.is_active = True

        db.commit()

        log_audit(db, "SETUP_WIZARD_COMPLETED", "HOSPITAL", "1", {"hospital": setting.hospital_name}, user=admin_user)
        return {
            "success": True,
            "message": "JVR Hospital setup completed successfully! You can now log in.",
            "admin_username": admin_user.username
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Setup initialization failed: {str(e)}"
        )
