# JVR Hospital Management System - Testing & Quality Assurance

## 1. Automated Test Suite
The automated test suite covers the critical business rules and security invariants:
* **`test_health_check`**: Verifies system health reporting.
* **`test_setup_and_login_flow`**: Validates the 7-step onboarding wizard, password verification, lockout after failed attempts, and the administrator safety latch.
* **`test_patient_registration_and_duplicate`**: Validates sequential UHID generation and duplicate warning triggers.
* **`test_bed_assignment_and_conflict_prevention`**: Enforces that two patients can NEVER occupy the same bed concurrently.
* **`test_pharmacy_stock_and_dispense`**: Validates FEFO stock decrements and blocks dispensing expired medicine batches.
* **`test_billing_and_payment_flow`**: Validates invoice calculations, discount permissions, and partial payment balancing.

## 2. Running Automated Tests
```powershell
pytest backend/tests/ -v
```

## 3. GitHub Actions Continuous Integration
All tests and production frontend builds are executed automatically on push to GitHub via `.github/workflows/ci.yml`.
