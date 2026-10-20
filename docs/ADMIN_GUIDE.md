# JVR Hospital Management System - Administrator Guide

## 1. Initial Setup Wizard Execution
On fresh installation, navigating to `http://localhost:80` launches the guided 7-step wizard:
* **Step 1:** Hospital Profile & Branding (Name, Logo, Phone, Address, Currency ₹).
* **Step 2:** Clinical Departments & Specialties.
* **Step 3:** Module Activation (Toggle OPD, IPD, Pharmacy, Labs, Billing).
* **Step 4:** Staff Roles Review.
* **Step 5:** Wards & Bed Configuration (25 Beds across Male, Female, Semi-Private, Deluxe, ICU).
* **Step 6:** Administrator Account Setup & Password Creation.
* **Step 7:** Review and Atomic Database Commit.

## 2. Staff User Governance
Administrators can manage staff accounts at `/admin`:
* Create new staff users with pre-assigned roles (`Receptionist`, `Clinical Staff`).
* Reset staff passwords upon request.
* Deactivate inactive staff members immediately revoking active sessions.
* **Safety Latch:** The system strictly prohibits deactivating or removing the last active Administrator account.

## 3. Disaster Recovery & Backups
* Administrators can trigger an on-demand snapshot directly from the Admin portal or via `.\deployment\scripts\backup-hms.ps1`.
* Every backup calculates and logs a cryptographic SHA-256 integrity checksum.
