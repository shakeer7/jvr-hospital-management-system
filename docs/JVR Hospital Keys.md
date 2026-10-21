# JVR Hospital Management System: Primary and Foreign Keys

Keys are inferred from the column names in the schema spec. Confirm them before writing migrations.

## 1. ERD with keys only

```mermaid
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
```

## 2. Key reference by table

| Table | Primary key | Foreign keys | Unique (non-key) |
|---|---|---|---|
| `roles` | id | none | name |
| `users` | id | role_id -> roles.id | username, email |
| `permissions` | id | none | code |
| `role_permissions` | (role_id, permission_id) | role_id -> roles.id, permission_id -> permissions.id | none |
| `audit_events` | id | user_id -> users.id | none |
| `backup_logs` | id | initiated_by -> users.id | none |
| `hospital_settings` | id | none | none |
| `departments` | id | none | code |
| `wards` | id | none | name |
| `beds` | id | ward_id -> wards.id | (ward_id, bed_number) |
| `admissions` | id | patient_id -> patients.id, ward_id -> wards.id, current_bed_id -> beds.id | admission_number |
| `bed_assignments` | id | admission_id -> admissions.id, bed_id -> beds.id | none |
| `patients` | id | none | uhid |
| `patient_encounters` | id | patient_id -> patients.id | none |
| `appointments` | id | patient_id -> patients.id | none |
| `opd_visits` | id | encounter_id -> patient_encounters.id | encounter_id (1:1) |
| `emergency_encounters` | id | encounter_id -> patient_encounters.id | encounter_id (1:1) |
| `medicines` | id | none | none |
| `medicine_batches` | id | medicine_id -> medicines.id | (medicine_id, batch_number) |
| `inventory_transactions` | id | batch_id -> medicine_batches.id, performed_by -> users.id | none |
| `lab_test_catalogue` | id | none | test_code |
| `lab_requests` | id | patient_id -> patients.id, test_id -> lab_test_catalogue.id, ordered_by -> users.id | request_number |
| `lab_results` | id | request_id -> lab_requests.id, entered_by -> users.id, verified_by -> users.id | request_id (1:1) |
| `invoices` | id | patient_id -> patients.id | invoice_number |
| `invoice_items` | id | invoice_id -> invoices.id | none |
| `payments` | id | invoice_id -> invoices.id, patient_id -> patients.id | receipt_number |
| `refunds` | id | payment_id -> payments.id, invoice_id -> invoices.id, authorized_by -> users.id | refund_number |

## 3. Suggested delete rules

| Relationship | Rule | Reason |
|---|---|---|
| role_permissions -> roles, permissions | CASCADE | Pure join rows |
| bed_assignments -> admissions | RESTRICT | Keep bed history |
| invoice_items -> invoices | CASCADE | Items belong to the invoice |
| payments, refunds -> invoices | RESTRICT | Financial records must not vanish |
| All patient-linked clinical tables -> patients | RESTRICT | Soft delete patients instead |
| audit_events -> users | SET NULL | Keep the log, username column stays |
