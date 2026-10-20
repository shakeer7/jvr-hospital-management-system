# JVR Hospital Management System (HMS)
## Comprehensive Implementation Plan & Technical Architecture

* **Hospital:** JVR Hospital
* **Location:** India
* **Currency:** Indian Rupee (INR - ₹)
* **Time Zone:** Asia/Kolkata (IST, UTC+05:30)
* **Hospital Capacity:** Small hospital (initially 11–30 beds)
* **Deployment Model:** 100% On-Premise Local Server & Hospital LAN (Zero Cloud Dependency)
* **Document Version:** 1.0.0
* **Date:** 2026-10-20

---

## 1. Executive Summary & Architectural Overview

The **JVR Hospital Management System (HMS)** is a secure, modular, offline-first, on-premise healthcare information management platform engineered specifically for JVR Hospital. 

### Core Architectural Principles
1. **Data Sovereignty & Local Privacy:** Patient records, clinical documentation, and financial transactions never leave the hospital's local network. The application operates without relying on public cloud APIs or internet connectivity.
2. **Defensive Server-Side Security:** Authentication and authorization are enforced on every backend route using role-based access control (RBAC). UI restrictions serve as user experience enhancements, while the API guarantees data isolation.
3. **Transaction Safety:** High-stakes operations—such as inpatient bed allocation, pharmacy inventory adjustments, invoice generation, and refunds—are executed within ACID database transactions with row-level locking where necessary to prevent race conditions (e.g., double-assigning a bed).
4. **Configurable Modularity:** Hospital departments, bed layouts, consultation rates, billing line items, staff permissions, and module toggles can be configured dynamically by an authorized administrator through an intuitive Setup Wizard and Administration Portal.

---

## 2. Technology Stack & Rationale

| Layer | Recommended Technology | Technical Rationale |
| :--- | :--- | :--- |
| **Frontend** | React 18+ with TypeScript & Vite | Component-driven architecture, type safety, fast local builds, zero lag for clinical and billing workflows. |
| **Styling & UI** | Vanilla CSS Design System with Tailwind utility tokens | Clean, professional healthcare design system with high contrast, accessibility, responsive desktop/tablet layouts, and fast rendering. |
| **Icons & Visuals** | Lucide React | Lightweight, consistent medical and operational icon library. |
| **Backend API** | Python 3.9+ with FastAPI & Pydantic v2 | High-performance asynchronous API framework, automatic OpenAPI documentation, strict request/response data validation, and clean dependency injection for RBAC. |
| **ORM & Database Engine**| SQLAlchemy 2.0 & Alembic | Robust database abstraction, unit-of-work transaction management, explicit relationships, and version-controlled database migrations. |
| **Database** | PostgreSQL 16 (Local Server) | Production-grade relational database with robust ACID compliance, JSONB configuration support, point-in-time backups, and high concurrency on LAN. |
| **Authentication** | Secure JWT in HTTP-Only Cookies / Bearer Tokens | Secure password hashing via `bcrypt` (work factor 12), token expiration, inactivity session timeouts, and brute-force protection. |
| **Deployment / Container**| Docker & Docker Compose (Windows-ready) | Isolated, repeatable runtime environment bundling frontend, backend, and PostgreSQL with host-mounted persistent storage volumes. |
| **Host Automation** | PowerShell 5.1+ / 7+ Scripts | Dedicated Windows-friendly scripts for 1-click startup, graceful shutdown, automated database backups (`pg_dump`), health checks, and point-in-time restores. |

---

## 3. System Architecture & Local LAN Network Topology

```
                  +----------------------------------------------+
                  |            Hospital Local Network (LAN)       |
                  |             (Subnet: e.g. 192.168.1.0/24)    |
                  +----------------------------------------------+
                                         |
     +-----------------------------------+-----------------------------------+
     |                                   |                                   |
+----+--------------------+     +--------+---------------+         +---------+---------------+
|   Reception & Billing   |     |    Doctor / Clinical   |         |   Pharmacy & Laboratory |
|     Workstation(s)      |     |     Workstation(s)     |         |     Workstation(s)      |
| Browser (LAN: Port 80)  |     | Browser (LAN: Port 80) |         | Browser (LAN: Port 80)  |
+-------------------------+     +------------------------+         +-------------------------+
                                         |
                                         v
+--------------------------------------------------------------------------------------------+
|                          JVR HOSPITAL LOCAL SERVER (Host Machine)                          |
|                                                                                            |
|   +------------------------------------------------------------------------------------+   |
|   | Docker Compose Runtime Stack                                                       |   |
|   |                                                                                    |   |
|   |  +--------------------+     Reverse Proxy / Static Files     +------------------+  |   |
|   |  |   Nginx Gateway    | <----------------------------------> |  React Frontend  |  |   |
|   |  |   (Port 80/8080)   |                                      |  (Vite Build)    |  |   |
|   |  +---------+----------+                                      +------------------+  |   |
|   |            |                                                                       |   |
|   |            | Proxies /api/* to FastAPI                                             |   |
|   |            v                                                                       |   |
|   |  +--------------------+     SQLAlchemy 2.0 / Pool            +------------------+  |   |
|   |  |  FastAPI Backend   | <----------------------------------> |  PostgreSQL 16   |  |   |
|   |  |  (Python Service)  |                                      |  (Port 5432)     |  |   |
|   |  +---------+----------+                                      +--------+---------+  |   |
|   |            |                                                          |            |   |
|   +------------|----------------------------------------------------------|------------+   |
|                |                                                          |                |
|                v Storage Bind Mounts                                      v Persistent Vol |
|   +---------------------------------------+              +------------------------------+  |
|   | Local Config & Media:                 |              | Local Database Files:        |  |
|   | d:\jvr hospital\storage\              |              | d:\jvr hospital\db_data\     |  |
|   +---------------------------------------+              +------------------------------+  |
|                                                                  |                         |
|   +---------------------------------------+                      v Host Automated Backups  |
|   | Automated Backup Archive:             | <--------------------+ (Powershell / pg_dump)  |
|   | d:\jvr hospital\backups\              |                                                |
|   +---------------------------------------+                                                |
+--------------------------------------------------------------------------------------------+
```

---

## 4. Database Design & Entity-Relationship Schema

The database schema is organized into 9 normalized functional domains:

```
[Users & Roles]       [Hospital Settings]     [Patients & Records]
      |                        |                       |
      v                        v                       v
[Audit Events]        [Departments & Beds]    [Encounters & OPD/IPD]
      ^                        ^                       ^
      |                        |                       |
[Billing & Invoices]  <--------+--------->    [Pharmacy & Laboratory]
```

### 4.1 Detailed Table Definitions

#### A. Core Administration & Security
1. **`users`**: `id` (UUID, PK), `username` (VARCHAR, Unique), `password_hash` (VARCHAR), `full_name` (VARCHAR), `email` (VARCHAR, Nullable), `phone` (VARCHAR), `role_id` (FK -> `roles.id`), `is_active` (BOOLEAN, default True), `failed_login_attempts` (INT, default 0), `locked_until` (TIMESTAMPTZ, Nullable), `last_login_at` (TIMESTAMPTZ), `created_at`, `updated_at`.
2. **`roles`**: `id` (UUID, PK), `name` (VARCHAR, Unique - e.g., 'Administrator', 'Receptionist', 'Clinical Staff'), `description` (TEXT), `is_system` (BOOLEAN, default False), `created_at`.
3. **`permissions`**: `id` (UUID, PK), `code` (VARCHAR, Unique - e.g., 'patient:create', 'opd:queue', 'ipd:admit', 'billing:create', 'pharmacy:dispense', 'lab:verify', 'admin:settings'), `module` (VARCHAR), `description` (TEXT).
4. **`role_permissions`**: `role_id` (FK -> `roles.id`, Composite PK), `permission_id` (FK -> `permissions.id`, Composite PK).
5. **`audit_events`**: `id` (BIGSERIAL, PK), `user_id` (FK -> `users.id`, Nullable for system events), `ip_address` (VARCHAR), `action` (VARCHAR - e.g., 'PATIENT_CREATE', 'BED_TRANSFER', 'REFUND_ISSUED'), `resource_type` (VARCHAR), `resource_id` (VARCHAR), `details` (JSONB), `created_at` (TIMESTAMPTZ).

#### B. Hospital Profile & Infrastructure
6. **`hospital_settings`**: `id` (INT, PK default 1), `hospital_name` (VARCHAR), `tagline` (VARCHAR), `address_line1`, `address_line2`, `city`, `state`, `pincode`, `phone_primary`, `phone_emergency`, `email`, `logo_path` (VARCHAR, Nullable), `currency_code` (VARCHAR default 'INR'), `currency_symbol` (VARCHAR default '₹'), `timezone` (VARCHAR default 'Asia/Kolkata'), `date_format` (VARCHAR default 'DD/MM/YYYY'), `tax_identification_number` (VARCHAR - e.g. GSTIN), `is_setup_completed` (BOOLEAN default False), `active_modules` (JSONB), `created_at`, `updated_at`.
7. **`departments`**: `id` (UUID, PK), `name` (VARCHAR, Unique - e.g., 'General Medicine', 'Orthopedics', 'Pediatrics', 'Obstetrics & Gynecology', 'Emergency', 'Radiology'), `code` (VARCHAR, Unique), `is_active` (BOOLEAN default True), `created_at`.
8. **`wards`**: `id` (UUID, PK), `name` (VARCHAR - e.g., 'General Ward Male', 'General Ward Female', 'ICU', 'Pediatric Ward', 'Deluxe Private'), `department_id` (FK -> `departments.id`, Nullable), `ward_type` (VARCHAR - General, Semi-Private, Private, ICU, Emergency), `base_rate_per_day` (NUMERIC(10, 2)), `is_active` (BOOLEAN default True).
9. **`beds`**: `id` (UUID, PK), `ward_id` (FK -> `wards.id`), `bed_number` (VARCHAR - e.g., 'GW-01', 'ICU-03'), `status` (VARCHAR - 'AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'RESERVED'), `notes` (TEXT), `created_at`, Unique Constraint on (`ward_id`, `bed_number`).

#### C. Patient Management & Encounters
10. **`patients`**: `id` (UUID, PK), `uhid` (VARCHAR, Unique, Indexed - Unique Hospital Identifier, e.g. `JVR-2026-00001`), `first_name` (VARCHAR), `last_name` (VARCHAR), `gender` (VARCHAR - 'Male', 'Female', 'Other'), `dob` (DATE, Nullable), `age_years` (INT), `age_months` (INT), `blood_group` (VARCHAR), `phone` (VARCHAR, Indexed), `emergency_contact_name` (VARCHAR), `emergency_contact_phone` (VARCHAR), `address` (TEXT), `city` (VARCHAR), `pincode` (VARCHAR), `national_id_type` (VARCHAR - e.g. 'Aadhaar', 'Voter ID', 'Passport'), `national_id_masked` (VARCHAR), `allergies` (TEXT), `created_by` (FK -> `users.id`), `created_at`, `updated_at`.
11. **`patient_encounters`**: `id` (UUID, PK), `patient_id` (FK -> `patients.id`), `encounter_type` (VARCHAR - 'OPD', 'IPD', 'EMERGENCY'), `status` (VARCHAR - 'PLANNED', 'IN_PROGRESS', 'DISCHARGED', 'CANCELLED'), `attending_staff_id` (FK -> `users.id`, Nullable), `department_id` (FK -> `departments.id`), `start_time` (TIMESTAMPTZ), `end_time` (TIMESTAMPTZ, Nullable), `created_at`.
12. **`appointments`**: `id` (UUID, PK), `patient_id` (FK -> `patients.id`), `department_id` (FK -> `departments.id`), `doctor_id` (FK -> `users.id`, Nullable), `appointment_date` (DATE), `time_slot` (VARCHAR), `token_number` (INT), `status` (VARCHAR - 'SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'), `visit_reason` (TEXT), `created_at`.
13. **`opd_visits`**: `id` (UUID, PK), `encounter_id` (FK -> `patient_encounters.id`, Unique), `token_number` (INT), `queue_status` (VARCHAR - 'WAITING', 'IN_CONSULTATION', 'COMPLETED'), `consultation_fee` (NUMERIC(10,2)), `symptoms` (TEXT), `diagnosis` (TEXT), `clinical_notes` (TEXT), `follow_up_date` (DATE, Nullable), `created_at`.
14. **`admissions`**: `id` (UUID, PK), `encounter_id` (FK -> `patient_encounters.id`, Unique), `admission_number` (VARCHAR, Unique - e.g. `IPD-2026-0001`), `admission_date` (TIMESTAMPTZ), `discharge_date` (TIMESTAMPTZ, Nullable), `admitting_doctor_id` (FK -> `users.id`), `discharge_summary` (TEXT), `discharge_condition` (VARCHAR), `status` (VARCHAR - 'ADMITTED', 'DISCHARGED', 'TRANSFERRED').
15. **`bed_assignments`**: `id` (UUID, PK), `admission_id` (FK -> `admissions.id`), `bed_id` (FK -> `beds.id`), `assigned_from` (TIMESTAMPTZ), `assigned_to` (TIMESTAMPTZ, Nullable - Null indicates active occupant), `reason_for_transfer` (TEXT, Nullable). *DB Constraint: Only one row with `assigned_to IS NULL` per `bed_id`.*
16. **`emergency_encounters`**: `id` (UUID, PK), `encounter_id` (FK -> `patient_encounters.id`, Unique), `triage_level` (VARCHAR - 'RED_RESUSCITATION', 'YELLOW_EMERGENT', 'GREEN_NON_URGENT'), `arrival_mode` (VARCHAR - 'Ambulance', 'Walk-in', 'Police/Accident'), `triage_notes` (TEXT), `disposition` (VARCHAR - 'ADMIT_IPD', 'TRANSFER_OPD', 'DISCHARGE', 'REFERRED'), `created_at`.
17. **`clinical_notes`**: `id` (UUID, PK), `encounter_id` (FK -> `patient_encounters.id`), `author_id` (FK -> `users.id`), `note_type` (VARCHAR - 'DOCTOR_PROGRESS_NOTE', 'NURSING_NOTE', 'VITALS_ENTRY'), `vital_signs` (JSONB - BP, Pulse, Temp, SpO2, RespRate, Weight), `note_text` (TEXT), `created_at`.

#### D. Pharmacy & Inventory
18. **`suppliers`**: `id` (UUID, PK), `name` (VARCHAR), `contact_person` (VARCHAR), `phone` (VARCHAR), `email` (VARCHAR), `gstin` (VARCHAR), `address` (TEXT), `is_active` (BOOLEAN default True).
19. **`medicines`**: `id` (UUID, PK), `brand_name` (VARCHAR), `generic_name` (VARCHAR), `dosage_form` (VARCHAR - Tablet, Capsule, Syrup, Injection, Ointment), `strength` (VARCHAR - e.g. '500mg'), `manufacturer` (VARCHAR), `hsn_code` (VARCHAR), `reorder_threshold` (INT default 50), `is_active` (BOOLEAN default True), `created_at`.
20. **`medicine_batches`**: `id` (UUID, PK), `medicine_id` (FK -> `medicines.id`), `batch_number` (VARCHAR), `expiry_date` (DATE), `cost_price` (NUMERIC(10,2)), `mrp` (NUMERIC(10,2)), `quantity_received` (INT), `quantity_available` (INT), `created_at`, Unique Constraint (`medicine_id`, `batch_number`).
21. **`inventory_transactions`**: `id` (BIGSERIAL, PK), `batch_id` (FK -> `medicine_batches.id`), `transaction_type` (VARCHAR - 'PURCHASE_RECEIPT', 'DISPENSED', 'STOCK_ADJUSTMENT', 'RETURN', 'EXPIRED_SCRAP'), `quantity_delta` (INT - positive for inward, negative for outward), `unit_price` (NUMERIC(10,2)), `reference_id` (VARCHAR - e.g. invoice_id or purchase_order_no), `notes` (TEXT), `performed_by` (FK -> `users.id`), `created_at` (TIMESTAMPTZ).
22. **`prescriptions`**: `id` (UUID, PK), `encounter_id` (FK -> `patient_encounters.id`), `prescribed_by` (FK -> `users.id`), `status` (VARCHAR - 'PENDING', 'PARTIALLY_DISPENSED', 'DISPENSED', 'CANCELLED'), `created_at`.
23. **`prescription_items`**: `id` (UUID, PK), `prescription_id` (FK -> `prescriptions.id`), `medicine_id` (FK -> `medicines.id`), `dosage_instructions` (VARCHAR - e.g., '1-0-1 after food'), `duration_days` (INT), `quantity_prescribed` (INT), `quantity_dispensed` (INT default 0).

#### E. Laboratory
24. **`lab_test_catalogue`**: `id` (UUID, PK), `test_code` (VARCHAR, Unique - e.g. 'CBC', 'LFT', 'RBS', 'LIPID'), `test_name` (VARCHAR), `category` (VARCHAR - Hematology, Biochemistry, Microbiology, Pathology), `standard_rate` (NUMERIC(10,2)), `sample_type` (VARCHAR - Blood, Urine, Sputum, Swab), `normal_ranges` (JSONB - text or range values), `is_active` (BOOLEAN default True).
25. **`lab_requests`**: `id` (UUID, PK), `request_number` (VARCHAR, Unique - e.g. `LAB-2026-0001`), `encounter_id` (FK -> `patient_encounters.id`), `patient_id` (FK -> `patients.id`), `ordered_by` (FK -> `users.id`), `status` (VARCHAR - 'ORDERED', 'SAMPLE_COLLECTED', 'PROCESSING', 'RESULTED', 'VERIFIED'), `sample_collected_at` (TIMESTAMPTZ, Nullable), `sample_collected_by` (FK -> `users.id`, Nullable), `created_at`.
26. **`lab_results`**: `id` (UUID, PK), `request_id` (FK -> `lab_requests.id`), `test_id` (FK -> `lab_test_catalogue.id`), `result_values` (JSONB - parameter, measured value, units, flag), `clinical_interpretation` (TEXT), `entered_by` (FK -> `users.id`), `entered_at` (TIMESTAMPTZ), `verified_by` (FK -> `users.id`, Nullable), `verified_at` (TIMESTAMPTZ, Nullable), `is_verified` (BOOLEAN default False).

#### F. Billing & Financial Accounting
27. **`service_catalogue`**: `id` (UUID, PK), `service_name` (VARCHAR), `service_code` (VARCHAR, Unique), `category` (VARCHAR - 'CONSULTATION', 'NURSING', 'BED_CHARGE', 'PROCEDURE', 'SURGERY', 'AMBULANCE'), `default_rate` (NUMERIC(10,2)), `is_active` (BOOLEAN default True).
28. **`invoices`**: `id` (UUID, PK), `invoice_number` (VARCHAR, Unique, Indexed - e.g. `INV-2026-00001`), `patient_id` (FK -> `patients.id`), `encounter_id` (FK -> `patient_encounters.id`, Nullable), `subtotal_amount` (NUMERIC(10,2)), `discount_amount` (NUMERIC(10,2) default 0.00), `discount_reason` (TEXT, Nullable), `discount_approved_by` (FK -> `users.id`, Nullable), `tax_amount` (NUMERIC(10,2) default 0.00), `net_total_amount` (NUMERIC(10,2)), `paid_amount` (NUMERIC(10,2) default 0.00), `balance_amount` (NUMERIC(10,2) default 0.00), `status` (VARCHAR - 'DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'), `created_by` (FK -> `users.id`), `created_at`, `updated_at`.
29. **`invoice_items`**: `id` (UUID, PK), `invoice_id` (FK -> `invoices.id`), `item_type` (VARCHAR - 'SERVICE', 'BED', 'MEDICINE', 'LAB'), `item_reference_id` (VARCHAR, Nullable), `item_description` (VARCHAR), `unit_price` (NUMERIC(10,2)), `quantity` (NUMERIC(10,2)), `total_price` (NUMERIC(10,2)).
30. **`payments`**: `id` (UUID, PK), `receipt_number` (VARCHAR, Unique - e.g. `RCP-2026-00001`), `invoice_id` (FK -> `invoices.id`), `patient_id` (FK -> `patients.id`), `payment_method` (VARCHAR - 'CASH', 'UPI', 'CARD', 'NET_BANKING', 'CHEQUE'), `payment_reference` (VARCHAR, Nullable - Transaction ID/UTR), `amount_paid` (NUMERIC(10,2)), `received_by` (FK -> `users.id`), `payment_date` (TIMESTAMPTZ), `notes` (TEXT).
31. **`refunds`**: `id` (UUID, PK), `refund_number` (VARCHAR, Unique - e.g. `REF-2026-00001`), `payment_id` (FK -> `payments.id`), `invoice_id` (FK -> `invoices.id`), `amount_refunded` (NUMERIC(10,2)), `reason` (TEXT), `authorized_by` (FK -> `users.id`), `processed_by` (FK -> `users.id`), `created_at` (TIMESTAMPTZ).

#### G. System Maintenance
32. **`backup_logs`**: `id` (BIGSERIAL, PK), `filename` (VARCHAR), `file_size_bytes` (BIGINT), `checksum_sha256` (VARCHAR), `backup_type` (VARCHAR - 'MANUAL', 'AUTOMATED'), `status` (VARCHAR - 'SUCCESS', 'FAILED'), `initiated_by` (FK -> `users.id`), `error_message` (TEXT, Nullable), `created_at` (TIMESTAMPTZ).

---

## 5. User Roles, Access Control & Permission Matrix

The application specifies **three core initial roles**, designed to map naturally to small hospital operations, with strict server-side permission enforcement:

### 5.1 Role Definitions
* **`Administrator`**: Complete system governance. System setup, module toggling, department/bed configuration, user credential and activation lifecycle, permission overrides, audit log inspection, backup/restore execution, financial adjustment approvals. (Protected by a safety latch ensuring at least one active administrator account always exists).
* **`Receptionist`**: Patient registration, demographic editing, UHID generation, appointment booking, OPD queue scheduling, standard billing invoice generation, payment receipts collection, visit slip printing. No access to clinical notes, medical diagnosis alteration, system configuration, or database operations.
* **`Clinical Staff`**: Doctors, duty medical officers, and nursing personnel. Consultation notes recording, diagnosis, vitals recording, OPD/IPD encounter management, admission and discharge notes, lab test requisitioning and result review, prescription entry, bed occupancy monitoring, emergency triage handling.

### 5.2 Server-Side RBAC Enforcement Matrix

| Feature / Action | Permission Code | Administrator | Receptionist | Clinical Staff |
| :--- | :--- | :---: | :---: | :---: |
| Run Setup Wizard / Initial Config | `admin:setup` | **Yes** | No | No |
| Toggle Modules & Settings | `admin:settings` | **Yes** | No | No |
| Manage Staff Users & Passwords | `admin:users` | **Yes** | No | No |
| View System Audit Logs | `audit:view` | **Yes** | No | No |
| Trigger Database Backup / Restore | `admin:backup` | **Yes** | No | No |
| Register New Patient & Generate UHID | `patient:create` | **Yes** | **Yes** | **Yes** |
| Search & View Patient Demographics | `patient:read` | **Yes** | **Yes** | **Yes** |
| Update Patient Demographics | `patient:update` | **Yes** | **Yes** | No |
| Book / Reschedule Appointments | `appointment:manage` | **Yes** | **Yes** | **Yes** |
| Manage OPD Token Queue | `opd:queue` | **Yes** | **Yes** | **Yes** |
| Record Consultation Notes & Diagnosis| `clinical:consultation` | **Yes** | No | **Yes** |
| Record Vitals & Clinical Progress | `clinical:vitals` | **Yes** | No | **Yes** |
| Create Emergency Triage Record | `emergency:create` | **Yes** | No | **Yes** |
| Admit Patient to IPD Ward & Bed | `ipd:admit` | **Yes** | **Yes** (Admission Desk) | **Yes** |
| Transfer Patient Bed / Discharge | `ipd:transfer_discharge`| **Yes** | No | **Yes** |
| Dispense Medicines from Pharmacy | `pharmacy:dispense` | **Yes** | No | **Yes** |
| Pharmacy Stock Adjustment / Receipts | `pharmacy:stock` | **Yes** | No | Configurable |
| Order Laboratory Test | `lab:order` | **Yes** | No | **Yes** |
| Enter Laboratory Results | `lab:entry` | **Yes** | No | **Yes** |
| Verify / Finalize Laboratory Results | `lab:verify` | **Yes** | No | **Yes** (Authorized) |
| Generate Invoice & Record Payment | `billing:create` | **Yes** | **Yes** | No |
| Authorize Billing Discount / Refund | `billing:authorize` | **Yes** | No (Requires Admin) | No |
| View Financial Daily Collections | `report:financial` | **Yes** | Summary Only | No |
| Export Analytical Reports (CSV/Print) | `report:export` | **Yes** | Permitted Only | Permitted Only |

---

## 6. End-to-End Hospital Workflows

### 6.1 Workflow A: Outpatient (OPD) Consultation & Billing
```
[Patient Arrival] 
       |
       v
[Receptionist Searches UHID or Registers New Patient]
       |
       +---> [Assign Department & Doctor -> Generate OPD Token]
       |
       +---> [Collect Consultation Fee -> Generate Receipt & Invoice]
       |
       v
[Patient Enters Waiting Queue]
       |
       v
[Doctor / Clinical Staff calls Token into Consultation Room]
       |
       +---> [Review Past Medical History & Allergies]
       |
       +---> [Record Vitals, Symptoms, Diagnosis, and Advice]
       |
       +---> [Create Electronic Prescription (linked to Pharmacy)]
       |
       +---> [Optional: Order Lab Tests (linked to Laboratory)]
       |
       v
[Consultation Marked 'COMPLETED']
       |
       +---> If Pharmacy prescribed: Patient proceeds to Pharmacy Counter
       |
       +---> If Lab tests ordered: Patient proceeds to Phlebotomy / Sample Collection
```

### 6.2 Workflow B: Inpatient (IPD) Admission, Bed Allocation & Discharge
```
[Clinical Staff recommends Admission from OPD or Emergency]
       |
       v
[Reception / Admission Desk opens IPD Admission Module]
       |
       +---> [Select Ward & Available Bed (Row-level locked to prevent double-booking)]
       |
       +---> [Assign Primary Consultant & Admission Diagnosis]
       |
       v
[Patient Bed Status updated from 'AVAILABLE' to 'OCCUPIED']
       |
       v
[Clinical Staff records Daily Rounds, Vitals, Medications Administered]
       |
       +---> Optional: Patient transferred to ICU/Step-down bed (Audit trail preserved)
       |
       v
[Attending Doctor creates Discharge Summary & Signs Off]
       |
       v
[Billing Module aggregates IPD Charges: Bed Days + Nursing + Pharmacy + Labs]
       |
       v
[Patient Clears Final Invoice -> Receipt Issued]
       |
       v
[Bed Marked 'MAINTENANCE' / 'AVAILABLE' for next patient]
```

### 6.3 Workflow C: Pharmacy Dispensing & Stock Auditing
```
[Doctor writes Prescription OR Walk-in Customer arrives]
       |
       v
[Pharmacist / Clinical Staff views Patient Prescription]
       |
       v
[System displays FEFO (First-Expired, First-Out) Batch Selection]
       |
       +---> Warning triggered if batch is within 30 days of expiry
       |
       v
[Pharmacist verifies batch & confirms dispensing quantity]
       |
       v
[Database Transaction:]
       |
       +---> 1. Decrements available stock in `medicine_batches`
       |
       +---> 2. Creates immutable record in `inventory_transactions`
       |
       +---> 3. Emits 'LOW_STOCK' alert if quantity < `reorder_threshold`
       |
       +---> 4. Generates pharmacy line item on Patient Bill
```

### 6.4 Workflow D: Laboratory Test Requisition & Multi-Step Verification
```
[Doctor Orders Test (e.g. CBC / Serum Creatinine)]
       |
       v
[Lab Desk sees New Request -> Collects Sample -> Status 'SAMPLE_COLLECTED']
       |
       v
[Technician runs test -> Inputs measured parameters -> Status 'PROCESSING'/'RESULTED']
       |
       v
[Pathologist / Senior Clinical Staff reviews values vs Reference Ranges]
       |
       +---> Clicks 'VERIFY & SIGN OFF' (Records Verifier User ID & Timestamp)
       |
       v
[Report finalized -> Status 'VERIFIED' -> Print-ready Lab Slip generated]
```

---

## 7. Screens & Navigation Hierarchy

### 7.1 Administrator Setup Wizard (First-Run Experience)
* **Step 1: Hospital Profile**: Name, Tagline, Address, Phone numbers, Emergency helpline, Email, Logo uploader, Currency (₹ default), Time Zone (`Asia/Kolkata` default), Date format (`DD/MM/YYYY`).
* **Step 2: Departments & Services**: Checkbox selector with pre-populated defaults (General Medicine, Emergency, Orthopedics, Pediatrics, OB/GYN, Pharmacy, Laboratory, General Surgery).
* **Step 3: Module Activation**: Toggles for OPD, IPD, Emergency, Pharmacy, Laboratory, Billing, Reports. Clearly shows dependencies (e.g., Pharmacy Billing requires Billing & Pharmacy).
* **Step 4: Staff Roles & Permissions**: Review default permissions for Administrator, Receptionist, and Clinical Staff. Customize permissions per role before initial launch.
* **Step 5: Hospital Configuration**: Set initial bed/ward capacity (e.g., 20 General Beds, 5 Private Beds, 5 ICU Beds), standard OPD consultation rates, service catalogue charges.
* **Step 6: Security & Admin Credentials**: Configure primary administrator username, strong password, session inactivity timeout (e.g. 15 or 30 minutes), local backup target directory.
* **Step 7: Review & Final Confirmation**: Read-only validation card of all selections with a 'Confirm & Initialize Hospital' button. Executes inside an atomic transaction. Redirects to `/login`.

### 7.2 Main Application Screen Structure
* **Top Navigation Bar**: Hospital Logo & Name, Live Clock (IST), Active Module breadcrumbs, Global Patient Search shortcut (`Ctrl+K`), User Profile chip (Username + Role Badge), Session Timeout countdown, Logout button.
* **Left-Side Navigation Sidebar**:
  1. **Dashboard** (Role-tailored metrics & daily queues)
  2. **Patients** (Registration, Search, Demographics, Visit History, Slips)
  3. **Outpatient (OPD)** (Queue Board, Appointments, Tokens, Doctor Consultations)
  4. **Inpatient (IPD)** (Ward Bed Grid, Current Admissions, Bed Transfers, Discharge)
  5. **Emergency** (Triage Board, Red/Yellow/Green prioritization, Quick intake)
  6. **Pharmacy** (Catalogue, Batch Stock, Dispensing, Expiry/Low-stock Alerts)
  7. **Laboratory** (Test Directory, Pending Requests, Result Entry, Verification)
  8. **Billing & Cashier** (Invoices, Receipts, Payment Collection, Daily Summary)
  9. **Reports** (Clinical statistics, Bed occupancy, Financial collections, CSV export)
  10. **Administration** (Settings, Users, Roles & Permissions, Audit Logs, Backups, System Health)

---

## 8. Security, Data Privacy & Reliability Architecture

1. **Server-Side Authorization**: Every API endpoint declares strict permission dependencies (e.g., `Depends(require_permission("billing:create"))`). Frontend route guards prevent unauthorized navigation, but backend checks are inviolable.
2. **Password Security**: Passwords hashed using `bcrypt` with salt work factor 12. Password complexity enforced (minimum 8 characters, numbers, letters). Passwords are never returned in API payloads or printed in logs.
3. **Session Management**: Session tokens with configurable inactivity timeout (default 30 minutes). After timeout, client tokens expire and require re-authentication.
4. **Brute-Force & Rate Limiting**: Consecutive failed login attempts increment a counter. 5 failed attempts trigger a 15-minute temporary lockout on the targeted username to prevent dictionary attacks.
5. **Audit Logging**: Sensitive events (patient creation, consultation updates, bed assignments, stock adjustments, invoice generation, discount approvals, refunds, user password changes, system configuration changes) write immutable records to the `audit_events` table including user ID, IP address, action, and JSON diffs.
6. **Indian DPDP Act & Healthcare Compliance Alignment**:
   - Strict data minimization: Only clinically and administratively necessary patient information collected.
   - Purpose limitation: Patient data is accessible solely for clinical care and hospital billing.
   - On-premise air-gap capability: Zero outbound telemetry, zero third-party analytics trackers, zero external cloud dependencies.
7. **Legal & Medical Disclaimer**:
   - The application explicitly states in the user interface and documentation: *This software is an administrative and clinical-record management tool. It is not a medical device and does not make clinical decisions or replace qualified healthcare professional judgment.*

---

## 9. Local Installation, Packaging & Backup Strategy

### 9.1 Local Deployment Topology
* The host computer at JVR Hospital acts as the local server.
* The application runs inside Docker Compose or directly on native Windows services with PostgreSQL 16.
* LAN clients connect via local IP: `http://192.168.x.x:80` or hostname `http://jvr-server:80`.
* Persistent volumes are mapped to local directories outside the container:
  - Database data: `./db_data/`
  - Uploads & branding: `./storage/`
  - Database backups: `./backups/`

### 9.2 Windows Automation Scripts
* `deployment/scripts/install-hms.ps1`: Validates prerequisites (Docker, ports 80/5432 availability), copies `.env.example` to `.env`, initializes containers, runs Alembic migrations, seeds initial permission tables.
* `deployment/scripts/start-hms.ps1`: Starts all containers in background mode and verifies service health.
* `deployment/scripts/stop-hms.ps1`: Gracefully stops containers, ensuring all in-flight database transactions commit cleanly.
* `deployment/scripts/backup-hms.ps1`: Executes `pg_dump` with gzip compression, generates SHA-256 checksum, logs record in `backup_logs`, and maintains a 30-day retention policy.
* `deployment/scripts/restore-hms.ps1`: Validates target backup checksum, prompts for explicit administrator confirmation, cleanly restores database to the selected point in time.
* `deployment/scripts/healthcheck.ps1`: Performs non-destructive ping against backend `/api/health`, verifies PostgreSQL connection pool status, and reports available disk space on host drive.

---

## 10. GitHub Repository Structure

The project will be organized cleanly in the repository named `jvr-hospital-management-system`:

```text
jvr-hospital-management-system/
├── .gitignore
├── .env.example
├── README.md
├── LICENSE
├── docker-compose.yml
├── deployment/
│   ├── docker/
│   │   ├── frontend.Dockerfile
│   │   ├── backend.Dockerfile
│   │   └── nginx.conf
│   └── scripts/
│       ├── install-hms.ps1
│       ├── start-hms.ps1
│       ├── stop-hms.ps1
│       ├── backup-hms.ps1
│       ├── restore-hms.ps1
│       └── healthcheck.ps1
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   ├── security.py
│   │   │   └── permissions.py
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── hospital.py
│   │   │   ├── patient.py
│   │   │   ├── encounter.py
│   │   │   ├── bed.py
│   │   │   ├── pharmacy.py
│   │   │   ├── lab.py
│   │   │   ├── billing.py
│   │   │   └── audit.py
│   │   ├── schemas/
│   │   │   ├── user.py
│   │   │   ├── patient.py
│   │   │   ├── billing.py
│   │   │   ├── pharmacy.py
│   │   │   └── lab.py
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── setup.py
│   │   │   ├── admin.py
│   │   │   ├── patients.py
│   │   │   ├── opd.py
│   │   │   ├── ipd.py
│   │   │   ├── emergency.py
│   │   │   ├── pharmacy.py
│   │   │   ├── lab.py
│   │   │   ├── billing.py
│   │   │   └── reports.py
│   │   └── utils/
│   │       ├── audit.py
│   │       └── pdf_generator.py
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   ├── alembic.ini
│   ├── requirements.txt
│   └── tests/
│       ├── test_auth.py
│       ├── test_patients.py
│       ├── test_ipd_beds.py
│       ├── test_billing.py
│       └── test_pharmacy.py
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── index.css
│       ├── App.tsx
│       ├── main.tsx
│       ├── api/
│       │   └── client.ts
│       ├── context/
│       │   ├── AuthContext.tsx
│       │   └── HospitalContext.tsx
│       ├── components/
│       │   ├── common/
│       │   │   ├── Header.tsx
│       │   │   ├── Sidebar.tsx
│       │   │   ├── Modal.tsx
│       │   │   └── Table.tsx
│       │   ├── setup/
│       │   └── billing/
│       └── pages/
│           ├── DashboardPage.tsx
│           ├── SetupWizardPage.tsx
│           ├── LoginPage.tsx
│           ├── PatientsPage.tsx
│           ├── OpdPage.tsx
│           ├── IpdPage.tsx
│           ├── EmergencyPage.tsx
│           ├── PharmacyPage.tsx
│           ├── LabPage.tsx
│           ├── BillingPage.tsx
│           ├── ReportsPage.tsx
│           └── AdminSettingsPage.tsx
└── docs/
    ├── IMPLEMENTATION_PLAN.md
    ├── ARCHITECTURE.md
    ├── DATABASE_DESIGN.md
    ├── INSTALLATION.md
    ├── USER_GUIDE.md
    ├── ADMIN_GUIDE.md
    ├── BACKUP_AND_RESTORE.md
    └── TESTING.md
```

---

## 11. Testing & Quality Assurance Strategy

The application will incorporate automated unit and integration tests, alongside manual verification checklists for all 20 required clinical and administrative scenarios:

### 11.1 The 20 Required Validation Scenarios
1. **Administrator Login**: Successful authentication, JWT issuance, session initialized.
2. **Staff Login**: Successful authentication for Receptionist and Clinical Staff with role-appropriate menu visibility.
3. **Invalid Credentials**: Proper error message, failure count increment, zero password leakage.
4. **Access Denied**: Server-side 403 Forbidden when Receptionist attempts to access admin settings or clinical notes.
5. **Staff Deactivation**: Instant invalidation of existing sessions when an account is marked inactive by Admin.
6. **Initial Setup Wizard**: Full 7-step onboarding transaction, saving hospital profile, departments, beds, and administrator account.
7. **Hospital Configuration Persistence**: Verified settings (hospital name, branding, bed layout) remain unchanged following complete server restart.
8. **Module Toggling**: Disabling a module (e.g. Laboratory) hides UI and disables API endpoints without dropping historical data.
9. **Patient Registration & Duplicate Detection**: Registration generates sequential UHID (`JVR-YYYY-XXXXX`); duplicate detection warns on matching phone + name.
10. **Appointment Booking**: Scheduling with token assignment, date validation, and OPD queue appearance.
11. **Bed Assignment Conflict Prevention**: Database-level check ensuring no two concurrent patients can occupy the same bed simultaneously.
12. **Invoice & Payment Calculations**: Line item summation, discount authorization checks, tax calculations, balance tracking, and receipt printing.
13. **Pharmacy Stock Updates**: Real-time decrement of batch quantities upon dispensing, preventing negative inventory.
14. **Medicine Expiry Alerts**: Visual flagging for batches expiring within 30 days and blocking of expired medicine dispensing.
15. **Laboratory Result Authorization**: Two-step entry and verification workflow; unverified results cannot be marked finalized.
16. **Audit Log Generation**: Verification that actions (patient creation, bed transfer, refunds, price edits) generate timestamped audit records.
17. **Backup Creation**: Verification that `backup-hms.ps1` produces a valid, non-empty, compressed `.sql.gz` dump with matching checksum.
18. **Database Restoration**: Testing clean restoration from a backup dump using `restore-hms.ps1`.
19. **Application Restart**: Docker container restart test verifying zero state degradation.
20. **Database Migration**: Verification that Alembic migrations run cleanly up and down on a fresh schema.

---

## 12. Development Milestones & Phased Execution

* **Milestone 1: Project Foundation & Architecture**
  - Git repository initialization (private GitHub repository `jvr-hospital-management-system`).
  - Core directory scaffolding, `.gitignore`, `.env.example`, Docker Compose environment.
  - FastAPI server setup, PostgreSQL database connection pool, Alembic migration framework.
  - React + TypeScript + Vite frontend scaffolding with medical design system and routing.

* **Milestone 2: Security, Authentication & Setup Wizard**
  - Database schema for users, roles, permissions, audit events, and hospital settings.
  - Password hashing, JWT token authentication, login lockout protection, and RBAC middleware.
  - Complete 7-step Setup Wizard for initial hospital onboarding with transactional commit.
  - Role-specific dashboard layouts for Administrator, Receptionist, and Clinical Staff.

* **Milestone 3: Core Clinical & Patient Modules**
  - Patient registration, UHID generator, duplicate detection, and demographic search.
  - Outpatient Department (OPD) queue, appointments, and token management.
  - Inpatient Department (IPD) ward and bed visual grid, admission, transfer, and discharge.
  - Emergency triage module with priority classification (Red, Yellow, Green).

* **Milestone 4: Operational Modules (Pharmacy, Laboratory & Billing)**
  - Pharmacy medicine catalogue, batch tracking with expiry alerts, and stock dispensing.
  - Laboratory test catalogue, sample status tracking, result entry, and sign-off verification.
  - Billing engine: consultation fees, bed charges, itemized invoice generation, payment receipts, discounts, and refunds.

* **Milestone 5: Auditing, Reporting & Hardening**
  - Comprehensive audit event logger for all mutation endpoints.
  - Reporting engine: daily OPD footfall, bed occupancy rates, pharmacy expiry, and daily revenue collections.
  - Data validation, input sanitization, and defensive error handlers.

* **Milestone 6: Packaging, Windows Automation Scripts & Documentation**
  - PowerShell operational scripts (`install-hms.ps1`, `start-hms.ps1`, `stop-hms.ps1`, `backup-hms.ps1`, `restore-hms.ps1`, `healthcheck.ps1`).
  - Complete documentation suite (`README.md`, `INSTALLATION.md`, `ADMIN_GUIDE.md`, `USER_GUIDE.md`, `BACKUP_AND_RESTORE.md`, `TESTING.md`).

* **Milestone 7: Automated Testing, Clean Verification & Release**
  - Automated test suite execution across all 20 required validation scenarios.
  - Verification of clean installation from scratch.
  - Git commit tagging and synchronization with private GitHub repository.

---

## 13. Proposed Initial Hospital Configuration (Customizable Prior to Development)

The following default configuration is proposed for JVR Hospital. **You may request changes to any of these parameters before development commences:**

### 13.1 Hospital Profile
* **Hospital Name:** JVR Hospital
* **Tagline:** Healthcare with Compassion and Excellence
* **Country:** India
* **Currency:** INR (₹)
* **Time Zone:** Asia/Kolkata (IST)
* **Date Format:** DD/MM/YYYY (e.g., 20/10/2026)
* **Default Language:** English

### 13.2 Initial Application Roles
1. **`Administrator`** (Full access, setup wizard, staff user management, audit logs, backup controls)
2. **`Receptionist`** (Patient registration, appointment booking, OPD queue tokens, billing & receipts)
3. **`Clinical Staff`** (Consultations, vital signs, clinical notes, IPD admissions, lab order/result entry, pharmacy dispensing)
*(Note: System supports future expansion to separate Doctor, Nurse, Pharmacist, and Lab Technician roles)*

### 13.3 Initial Departments
* General Medicine
* Emergency & Trauma
* General Surgery
* Pediatrics
* Obstetrics & Gynecology (OB/GYN)
* Orthopedics
* Pharmacy Services
* Diagnostic Laboratory

### 13.4 Initial Ward & Bed Layout (Total: 25 Beds)
* **General Ward - Male:** 8 Beds (Beds GW-M-01 to GW-M-08) — Rate: ₹500/day
* **General Ward - Female:** 8 Beds (Beds GW-F-01 to GW-F-08) — Rate: ₹500/day
* **Semi-Private Rooms:** 4 Beds (Beds SP-01 to SP-04) — Rate: ₹1,200/day
* **Private Deluxe Rooms:** 2 Beds (Beds PR-01 to PR-02) — Rate: ₹2,500/day
* **Intensive Care Unit (ICU):** 3 Beds (Beds ICU-01 to ICU-03) — Rate: ₹4,000/day

### 13.5 Default Standard Consultation & Service Charges
* General OPD Consultation: ₹300
* Specialist / Follow-up OPD Consultation: ₹500
* Emergency Triage Consultation: ₹600
* Daily Nursing Care Fee: ₹250
* Standard Patient Registration Card Fee: ₹50 (One-time)

### 13.6 Patient Registration Fields
* Mandatory: First Name, Last Name, Gender, Age / DOB, Mobile Phone Number, Emergency Contact.
* Optional: Address, City, Blood Group, Aadhaar / National ID (Masked), Known Allergies, Medical History.

### 13.7 Supported Modules (All proposed enabled initially)
1. Dashboard
2. Patient Management
3. Outpatient Department (OPD)
4. Inpatient Department (IPD)
5. Emergency Department
6. Pharmacy & Inventory
7. Diagnostic Laboratory
8. Billing & Payments
9. Reports & Audits
10. Administration & System Health

---

## 14. Key Decisions & Assumptions Requiring Your Input

Before we proceed to Milestone 1, please review and confirm the following:
1. **Initial Staff Roles**: Are the three initial roles (`Administrator`, `Receptionist`, `Clinical Staff`) sufficient for your initial launch, or would you like separate pre-configured roles for Doctor, Nurse, Pharmacist, and Lab Technician right from the start?
2. **Initial Bed Configuration**: Is the proposed 25-bed breakdown across General, Semi-Private, Private, and ICU suitable, or would you like to adjust the bed count and ward types?
3. **Billing Rates & Currency**: Are the default charges (OPD ₹300, Emergency ₹600, Bed rates) aligned with your expectations, or should we initialize with different values?
4. **License Preference**: Would you prefer the private GitHub repository to include a standard proprietary internal license (e.g., "Copyright (c) 2026 JVR Hospital. All Rights Reserved - Proprietary and Confidential") or an open-source license (such as MIT or Apache 2.0)?
5. **Approval to Proceed**: Do you approve this Implementation Plan as presented, or do you have specific modifications you would like incorporated?
