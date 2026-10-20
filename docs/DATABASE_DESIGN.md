# JVR Hospital Management System - Database Design & Schema Reference

## 1. Relational Entity Domain Models

### A. Administration & Access Control
* `users`: `id`, `username`, `hashed_password`, `full_name`, `email`, `phone`, `role_id`, `is_active`, `failed_login_attempts`, `locked_until`, `last_login_at`, `created_at`
* `roles`: `id`, `name` ('Administrator', 'Receptionist', 'Clinical Staff'), `description`, `is_system`, `created_at`
* `permissions`: `id`, `code`, `module`, `description`
* `role_permissions`: `role_id`, `permission_id`
* `audit_events`: `id`, `user_id`, `username`, `ip_address`, `action`, `resource_type`, `resource_id`, `details`, `created_at`
* `backup_logs`: `id`, `filename`, `file_size_bytes`, `checksum_sha256`, `backup_type`, `status`, `initiated_by`, `created_at`

### B. Hospital Setup & Bed Topology
* `hospital_settings`: `id`, `hospital_name`, `tagline`, `city`, `currency_symbol`, `timezone`, `is_setup_completed`, `active_modules`
* `departments`: `id`, `name`, `code`, `description`, `is_active`
* `wards`: `id`, `name`, `ward_type`, `base_rate_per_day`, `is_active`
* `beds`: `id`, `ward_id`, `bed_number`, `status` ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE'), `notes`
* `admissions`: `id`, `admission_number`, `patient_id`, `ward_id`, `current_bed_id`, `admission_date`, `discharge_date`, `status`, `admission_notes`, `discharge_summary`
* `bed_assignments`: `id`, `admission_id`, `bed_id`, `assigned_from`, `assigned_to`, `transfer_reason`

### C. Patient Information & Clinical Encounters
* `patients`: `id`, `uhid` (`JVR-YYYY-XXXXX`), `first_name`, `last_name`, `gender`, `dob`, `age_years`, `blood_group`, `phone`, `emergency_contact_name`, `allergies`, `medical_history`
* `patient_encounters`: `id`, `patient_id`, `encounter_type` ('OPD', 'IPD', 'EMERGENCY'), `status`, `start_time`, `end_time`
* `appointments`: `id`, `patient_id`, `appointment_date`, `time_slot`, `token_number`, `status`, `visit_reason`
* `opd_visits`: `id`, `encounter_id`, `token_number`, `queue_status`, `consultation_fee`, `symptoms`, `diagnosis`, `treatment_plan`
* `emergency_encounters`: `id`, `encounter_id`, `triage_level` ('RED', 'YELLOW', 'GREEN'), `arrival_mode`, `primary_complaint`, `disposition`

### D. Pharmacy & Diagnostic Laboratory
* `medicines`: `id`, `brand_name`, `generic_name`, `dosage_form`, `strength`, `reorder_threshold`
* `medicine_batches`: `id`, `medicine_id`, `batch_number`, `expiry_date`, `cost_price`, `mrp`, `quantity_received`, `quantity_available`
* `inventory_transactions`: `id`, `batch_id`, `transaction_type`, `quantity_delta`, `unit_price`, `performed_by`
* `lab_test_catalogue`: `id`, `test_code`, `test_name`, `category`, `sample_type`, `standard_rate`
* `lab_requests`: `id`, `request_number`, `patient_id`, `test_id`, `ordered_by`, `status`, `sample_collected_at`
* `lab_results`: `id`, `request_id`, `result_values`, `clinical_remarks`, `entered_by`, `verified_by`, `is_verified`

### E. Financial Billing & Payments
* `invoices`: `id`, `invoice_number`, `patient_id`, `subtotal_amount`, `discount_amount`, `net_total`, `paid_amount`, `balance_amount`, `status`
* `invoice_items`: `id`, `invoice_id`, `item_type`, `item_description`, `unit_price`, `quantity`, `total_price`
* `payments`: `id`, `receipt_number`, `invoice_id`, `patient_id`, `amount_paid`, `payment_method`, `payment_reference`, `payment_date`
* `refunds`: `id`, `refund_number`, `payment_id`, `invoice_id`, `amount_refunded`, `reason`, `authorized_by`
