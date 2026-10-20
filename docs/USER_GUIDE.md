# JVR Hospital Management System - Staff User Guide

## 1. Reception & Billing Staff Workflows
* **Register Patient:** Navigate to Patients -> Register New Patient. Enter mandatory details. The system generates a unique UHID (`JVR-YYYY-XXXXX`).
* **Duplicate Detection:** If a patient with matching phone and name exists, a warning is raised to prevent redundant files.
* **OPD Token Queue:** Navigate to OPD -> Register Walk-in OPD Token. Select patient and issue waiting token.
* **Billing & Receipts:** Navigate to Billing -> Generate New Bill. Select billable items, collect payment (Cash/UPI/Card), and print the official receipt.

## 2. Clinical Staff Workflows
* **OPD Consultation:** Navigate to OPD Waiting Queue -> Click Consult on patient token. Record clinical symptoms, examination findings, diagnosis, and treatment plan.
* **Inpatient Ward Management:** Navigate to IPD -> View Bed Grid. Green beds indicate availability; red indicates active occupancy. Click "Admit Patient" to assign an empty bed.
* **Emergency Triage:** Navigate to Emergency. Triage cases by priority (Red = Immediate Resuscitation, Yellow = Emergent, Green = Non-urgent). Update case disposition when stabilized.
* **Pharmacy Dispensing:** Navigate to Pharmacy -> Batches -> Dispense. The system blocks expired batches and decrements available inventory in real time.
* **Laboratory Results:** Navigate to Laboratory. Update sample collection, enter measured parameters, and perform verified sign-off.
