from sqlalchemy.orm import Session
from backend.app.models.user import Role, Permission
from backend.app.models.hospital import HospitalSetting

INITIAL_PERMISSIONS = [
    # Patient Management
    {"code": "patient:create", "module": "patients", "description": "Register new patient"},
    {"code": "patient:read", "module": "patients", "description": "Search and view patients"},
    {"code": "patient:update", "module": "patients", "description": "Update patient demographics"},
    
    # Appointments & OPD
    {"code": "appointment:manage", "module": "opd", "description": "Book and manage appointments"},
    {"code": "opd:queue", "module": "opd", "description": "Manage outpatient queue and tokens"},
    {"code": "opd:consult", "module": "opd", "description": "Record OPD consultation notes and vitals"},
    
    # Inpatient (IPD)
    {"code": "ipd:admit", "module": "ipd", "description": "Admit patient to ward and bed"},
    {"code": "ipd:transfer", "module": "ipd", "description": "Transfer patient bed"},
    {"code": "ipd:discharge", "module": "ipd", "description": "Discharge inpatient and prepare summary"},
    
    # Emergency
    {"code": "emergency:manage", "module": "emergency", "description": "Emergency triage and intake"},
    
    # Pharmacy
    {"code": "pharmacy:view", "module": "pharmacy", "description": "View medicines and stock"},
    {"code": "pharmacy:dispense", "module": "pharmacy", "description": "Dispense prescribed medicines"},
    {"code": "pharmacy:stock", "module": "pharmacy", "description": "Manage batches, stock adjustment & receipts"},
    
    # Laboratory
    {"code": "lab:order", "module": "laboratory", "description": "Order diagnostic tests"},
    {"code": "lab:entry", "module": "laboratory", "description": "Collect samples and enter results"},
    {"code": "lab:verify", "module": "laboratory", "description": "Verify and authorize lab test results"},
    
    # Billing
    {"code": "billing:create", "module": "billing", "description": "Create invoices and add billable items"},
    {"code": "billing:payment", "module": "billing", "description": "Collect payments and issue receipts"},
    {"code": "billing:authorize", "module": "billing", "description": "Authorize discounts and waiver"},
    {"code": "billing:refund", "module": "billing", "description": "Issue refund for cancelled transactions"},
    
    # Reports
    {"code": "reports:view", "module": "reports", "description": "View operational and financial reports"},
    {"code": "reports:export", "module": "reports", "description": "Export reports to CSV / Print"},
    
    # Administration
    {"code": "admin:settings", "module": "admin", "description": "Modify hospital configuration and modules"},
    {"code": "admin:users", "module": "admin", "description": "Manage staff accounts and permissions"},
    {"code": "admin:backup", "module": "admin", "description": "Perform database backup and restore"},
    {"code": "admin:audit", "module": "admin", "description": "Inspect system audit logs"}
]

def seed_initial_permissions_and_roles(db: Session):
    # 1. Seed Permissions
    for perm_data in INITIAL_PERMISSIONS:
        existing = db.query(Permission).filter(Permission.code == perm_data["code"]).first()
        if not existing:
            perm = Permission(
                code=perm_data["code"],
                module=perm_data["module"],
                description=perm_data["description"]
            )
            db.add(perm)
    db.commit()

    all_permissions = db.query(Permission).all()
    perm_dict = {p.code: p for p in all_permissions}

    # 2. Seed Initial Roles
    # Administrator
    admin_role = db.query(Role).filter(Role.name == "Administrator").first()
    if not admin_role:
        admin_role = Role(
            name="Administrator",
            description="Full hospital system administration and configuration privileges",
            is_system=True
        )
        admin_role.permissions = all_permissions
        db.add(admin_role)
    else:
        admin_role.permissions = all_permissions

    # Receptionist
    receptionist_role = db.query(Role).filter(Role.name == "Receptionist").first()
    receptionist_perm_codes = [
        "patient:create", "patient:read", "patient:update",
        "appointment:manage", "opd:queue", "ipd:admit",
        "billing:create", "billing:payment", "reports:view"
    ]
    receptionist_perms = [perm_dict[code] for code in receptionist_perm_codes if code in perm_dict]
    if not receptionist_role:
        receptionist_role = Role(
            name="Receptionist",
            description="Patient intake, appointment booking, OPD queue, and billing receipts",
            is_system=True
        )
        receptionist_role.permissions = receptionist_perms
        db.add(receptionist_role)

    # Clinical Staff
    clinical_role = db.query(Role).filter(Role.name == "Clinical Staff").first()
    clinical_perm_codes = [
        "patient:read", "appointment:manage", "opd:queue", "opd:consult",
        "ipd:admit", "ipd:transfer", "ipd:discharge", "emergency:manage",
        "pharmacy:view", "pharmacy:dispense",
        "lab:order", "lab:entry", "lab:verify", "reports:view"
    ]
    clinical_perms = [perm_dict[code] for code in clinical_perm_codes if code in perm_dict]
    if not clinical_role:
        clinical_role = Role(
            name="Clinical Staff",
            description="Clinical consultations, vital signs, inpatient wards, pharmacy, and laboratory",
            is_system=True
        )
        clinical_role.permissions = clinical_perms
        db.add(clinical_role)

    # 3. Seed HospitalSetting singleton if missing
    setting = db.query(HospitalSetting).filter(HospitalSetting.id == 1).first()
    if not setting:
        setting = HospitalSetting(
            id=1,
            hospital_name="JVR Hospital",
            tagline="Healthcare with Compassion and Excellence",
            currency_code="INR",
            currency_symbol="₹",
            timezone="Asia/Kolkata",
            is_setup_completed=False
        )
        db.add(setting)

    db.commit()
