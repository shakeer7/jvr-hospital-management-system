# JVR Hospital Management System: Database Schema

## 1. Entity relationship diagram

```mermaid
erDiagram
  roles ||--o{ users : has
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  users ||--o{ audit_events : logs
  users ||--o{ backup_logs : starts
  users ||--o{ inventory_transactions : performs
  users ||--o{ lab_requests : orders
  wards ||--o{ beds : contains
  wards ||--o{ admissions : hosts
  beds ||--o{ admissions : current_bed
  admissions ||--o{ bed_assignments : tracks
  beds ||--o{ bed_assignments : used_in
  patients ||--o{ admissions : admitted
  patients ||--o{ appointments : books
  patients ||--o{ patient_encounters : has
  patient_encounters ||--o| opd_visits : opd
  patient_encounters ||--o| emergency_encounters : emergency
  medicines ||--o{ medicine_batches : stocked_as
  medicine_batches ||--o{ inventory_transactions : moves
  lab_test_catalogue ||--o{ lab_requests : defines
  patients ||--o{ lab_requests : ordered_for
  lab_requests ||--o| lab_results : produces
  patients ||--o{ invoices : billed
  invoices ||--o{ invoice_items : lists
  invoices ||--o{ payments : paid_by
  payments ||--o{ refunds : refunded
  invoices ||--o{ refunds : reverses
```

## 2. Domain models

### A. Administration and access control

| Table | Columns |
|---|---|
| `users` | id, username, hashed_password, full_name, email, phone, role_id, is_active, failed_login_attempts, locked_until, last_login_at, created_at |
| `roles` | id, name (Administrator, Receptionist, Clinical Staff), description, is_system, created_at |
| `permissions` | id, code, module, description |
| `role_permissions` | role_id, permission_id |
| `audit_events` | id, user_id, username, ip_address, action, resource_type, resource_id, details, created_at |
| `backup_logs` | id, filename, file_size_bytes, checksum_sha256, backup_type, status, initiated_by, created_at |

### B. Hospital setup and bed topology

| Table | Columns |
|---|---|
| `hospital_settings` | id, hospital_name, tagline, city, currency_symbol, timezone, is_setup_completed, active_modules |
| `departments` | id, name, code, description, is_active |
| `wards` | id, name, ward_type, base_rate_per_day, is_active |
| `beds` | id, ward_id, bed_number, status (AVAILABLE, OCCUPIED, MAINTENANCE), notes |
| `admissions` | id, admission_number, patient_id, ward_id, current_bed_id, admission_date, discharge_date, status, admission_notes, discharge_summary |
| `bed_assignments` | id, admission_id, bed_id, assigned_from, assigned_to, transfer_reason |

### C. Patient information and clinical encounters

| Table | Columns |
|---|---|
| `patients` | id, uhid (JVR-YYYY-XXXXX), first_name, last_name, gender, dob, age_years, blood_group, phone, emergency_contact_name, allergies, medical_history |
| `patient_encounters` | id, patient_id, encounter_type (OPD, IPD, EMERGENCY), status, start_time, end_time |
| `appointments` | id, patient_id, appointment_date, time_slot, token_number, status, visit_reason |
| `opd_visits` | id, encounter_id, token_number, queue_status, consultation_fee, symptoms, diagnosis, treatment_plan |
| `emergency_encounters` | id, encounter_id, triage_level (RED, YELLOW, GREEN), arrival_mode, primary_complaint, disposition |

### D. Pharmacy and diagnostic laboratory

| Table | Columns |
|---|---|
| `medicines` | id, brand_name, generic_name, dosage_form, strength, reorder_threshold |
| `medicine_batches` | id, medicine_id, batch_number, expiry_date, cost_price, mrp, quantity_received, quantity_available |
| `inventory_transactions` | id, batch_id, transaction_type, quantity_delta, unit_price, performed_by |
| `lab_test_catalogue` | id, test_code, test_name, category, sample_type, standard_rate |
| `lab_requests` | id, request_number, patient_id, test_id, ordered_by, status, sample_collected_at |
| `lab_results` | id, request_id, result_values, clinical_remarks, entered_by, verified_by, is_verified |

### E. Financial billing and payments

| Table | Columns |
|---|---|
| `invoices` | id, invoice_number, patient_id, subtotal_amount, discount_amount, net_total, paid_amount, balance_amount, status |
| `invoice_items` | id, invoice_id, item_type, item_description, unit_price, quantity, total_price |
| `payments` | id, receipt_number, invoice_id, patient_id, amount_paid, payment_method, payment_reference, payment_date |
| `refunds` | id, refund_number, payment_id, invoice_id, amount_refunded, reason, authorized_by |

## 3. Key foreign key map

| Child column | Parent |
|---|---|
| users.role_id | roles.id |
| role_permissions.role_id, permission_id | roles.id, permissions.id |
| audit_events.user_id, backup_logs.initiated_by | users.id |
| beds.ward_id | wards.id |
| admissions.patient_id, ward_id, current_bed_id | patients.id, wards.id, beds.id |
| bed_assignments.admission_id, bed_id | admissions.id, beds.id |
| patient_encounters.patient_id | patients.id |
| opd_visits.encounter_id, emergency_encounters.encounter_id | patient_encounters.id |
| appointments.patient_id | patients.id |
| medicine_batches.medicine_id | medicines.id |
| inventory_transactions.batch_id, performed_by | medicine_batches.id, users.id |
| lab_requests.patient_id, test_id, ordered_by | patients.id, lab_test_catalogue.id, users.id |
| lab_results.request_id, entered_by, verified_by | lab_requests.id, users.id |
| invoices.patient_id | patients.id |
| invoice_items.invoice_id | invoices.id |
| payments.invoice_id, patient_id | invoices.id, patients.id |
| refunds.payment_id, invoice_id, authorized_by | payments.id, invoices.id, users.id |

erDiagram
  roles { int id PK }
  users { int id PK
          int role_id FK }
  permissions { int id PK }
  role_permissions { int role_id PK,FK
                     int permission_id PK,FK }
  audit_events { int id PK
                 int user_id FK }
  backup_logs { int id PK
                int initiated_by FK }
  wards { int id PK }
  beds { int id PK
         int ward_id FK }
  patients { int id PK }
  admissions { int id PK
               int patient_id FK
               int ward_id FK
               int current_bed_id FK }
  bed_assignments { int id PK
                    int admission_id FK
                    int bed_id FK }
  patient_encounters { int id PK
                       int patient_id FK }
  appointments { int id PK
                 int patient_id FK }
  opd_visits { int id PK
               int encounter_id FK }
  emergency_encounters { int id PK
                         int encounter_id FK }
  medicines { int id PK }
  medicine_batches { int id PK
                     int medicine_id FK }
  inventory_transactions { int id PK
                           int batch_id FK
                           int performed_by FK }
  lab_test_catalogue { int id PK }
  lab_requests { int id PK
                 int patient_id FK
                 int test_id FK
                 int ordered_by FK }
  lab_results { int id PK
                int request_id FK
                int entered_by FK
                int verified_by FK }
  invoices { int id PK
             int patient_id FK }
  invoice_items { int id PK
                  int invoice_id FK }
  payments { int id PK
             int invoice_id FK
             int patient_id FK }
  refunds { int id PK
            int payment_id FK
            int invoice_id FK
            int authorized_by FK }
  roles ||--o{ users : has
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  users ||--o{ audit_events : logs
  users ||--o{ backup_logs : starts
  users ||--o{ inventory_transactions : performs
  users ||--o{ lab_requests : orders
  users ||--o{ lab_results : enters
  users ||--o{ refunds : authorizes
  wards ||--o{ beds : contains
  wards ||--o{ admissions : hosts
  beds ||--o{ admissions : current_bed
  beds ||--o{ bed_assignments : used_in
  admissions ||--o{ bed_assignments : tracks
  patients ||--o{ admissions : admitted
  patients ||--o{ appointments : books
  patients ||--o{ patient_encounters : has
  patients ||--o{ lab_requests : ordered_for
  patients ||--o{ invoices : billed
  patients ||--o{ payments : pays
  patient_encounters ||--o| opd_visits : opd
  patient_encounters ||--o| emergency_encounters : emergency
  medicines ||--o{ medicine_batches : stocked_as
  medicine_batches ||--o{ inventory_transactions : moves
  lab_test_catalogue ||--o{ lab_requests : defines
  lab_requests ||--o| lab_results : produces
  invoices ||--o{ invoice_items : lists
  invoices ||--o{ payments : paid_by
  invoices ||--o{ refunds : reverses
  payments ||--o{ refunds : refunded


## 4. Design notes

- `departments` is not referenced by any table yet. Add `department_id` to `users`, `appointments` or `opd_visits` if visits or staff must belong to a department.
- `lab_requests` links one test per request. If an order can hold several tests, add an order header table.
- `invoice_items` has no foreign key to `opd_visits`, `admissions`, `lab_requests` or `medicine_batches`. Consider a `source_type` and `source_id` pair for traceability.
- `admissions` has no link to `patient_encounters`. Linking IPD encounters to admissions would unify the clinical timeline.
- `admissions.current_bed_id` duplicates what open rows in `bed_assignments` (assigned_to is null) already say. Keep them in sync in one transaction.
