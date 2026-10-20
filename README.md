# JVR Hospital Management System (HMS)

[![Local On-Premise](https://img.shields.io/badge/Deployment-100%25%20On--Premise-teal.svg)](#)
[![Python FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20SQLAlchemy%202.0-blue.svg)](#)
[![React TypeScript](https://img.shields.io/badge/Frontend-React%20%7C%20TypeScript%20%7C%20Vite-61dafb.svg)](#)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2016-336791.svg)](#)
[![License](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)

An enterprise-grade, modular, offline-first Hospital Management System built specifically for **JVR Hospital** (India). Engineered to run strictly on the hospital's local computer infrastructure and private Local Area Network (LAN), ensuring complete patient data sovereignty and compliance with Indian healthcare data protection standards.

---

## 🏥 Hospital Overview
* **Institution:** JVR Hospital
* **Location:** India
* **Capacity:** 25 Inpatient Beds (Male Ward, Female Ward, Semi-Private, Deluxe Private, ICU)
* **Currency:** INR (₹)
* **Time Zone:** Asia/Kolkata (IST, UTC+05:30)
* **Architecture:** Modular, LAN-Distributed, Client-Server on Docker Compose or Native Windows

---

## 🚀 Key Modules & Capabilities
1. **Administrator First-Run Setup Wizard:** 7-step guided setup for hospital profile, departments, bed capacity, pricing, staff roles, and administrative credentials.
2. **Role-Based Access Control (RBAC):** Three initial core roles (`Administrator`, `Receptionist`, `Clinical Staff`) with server-side permission enforcement on every API endpoint.
3. **Patient Registry & UHID:** Unique Hospital Identification (`JVR-YYYY-XXXXX`), smart duplicate detection, demographic records, allergy warnings, and print-ready slips.
4. **Outpatient Department (OPD):** Appointment scheduling, walk-in token generation, queue management, and physician consultation notes.
5. **Inpatient Department (IPD):** Visual ward & bed grid, double-assignment conflict prevention, admission records, bed transfers, and discharge summaries.
6. **Emergency & Triage:** Rapid patient intake, color-coded urgency classification (Red / Yellow / Green), and immediate transfer routing.
7. **Pharmacy & Stock:** Medicine catalogue, batch tracking with expiry warnings (<30 days), FEFO dispensing, and audit-logged inventory adjustments.
8. **Diagnostic Laboratory:** Test catalogue, multi-stage workflow (Ordered -> Sample Collected -> Resulted -> Verified), and printed diagnostic slips.
9. **Billing & Cashier:** Consolidated invoice generation (OPD, IPD, Pharmacy, Labs), itemized receipts, partial payments, approved discounts, and audited refunds.
10. **Reports & Analytics:** Bed occupancy rates, daily OPD census, financial collection ledgers, low stock alerts, and CSV exports.
11. **Security & Audits:** Bcrypt password hashing, session inactivity timeouts, brute-force lockout, and immutable event logs for all critical actions.
12. **Disaster Recovery:** Automated single-command backup and restore with compressed `.sql.gz` archives and SHA-256 verification.

---

## 🛠️ Technology Stack
* **Frontend:** React 18+, TypeScript, Vite, Tailwind Utility Tokens & Vanilla CSS Design System, Lucide React Icons.
* **Backend:** Python 3.9+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Passlib / Bcrypt, PyJWT.
* **Database:** PostgreSQL 16 (Local Server, persistent volume).
* **Packaging & Orchestration:** Windows Desktop App (.exe via Electron & PyInstaller), Docker Compose, Windows PowerShell automation scripts.

---

## 💻 Windows Desktop Application (.exe) & Backend Architecture

The system can run as a **Native Windows Desktop Application** (`.exe`) without needing Docker, WSL, or manual terminal commands:

### 1. How the Backend is Handled in the Windows App:
* **All-in-One Standalone Mode (Default):**
  * When you double-click `JVR Hospital.exe`, the desktop app automatically starts the packaged Python FastAPI backend (`jvr-backend.exe`) in the background.
  * The hospital database is stored securely in Windows user data (`%APPDATA%\JVRHospital\hospital_data\jvr_hospital.db`).
  * The desktop application opens directly into JVR Hospital.
  * When you close the app, the background Python server is terminated cleanly.
* **LAN Client Mode (For Other Hospital Workstations):**
  * Doctors, nurses, lab technicians, and pharmacists on other computers on the hospital LAN can also install the same `.exe`.
  * From the top menu, select **Hospital Server -> Server Connection Settings** and switch to **Client Mode**, typing the Main Server PC's IP address (e.g. `http://192.168.1.50:8000`).
  * The client app connects directly to the central hospital server and database.

### 2. Downloading the `.exe` from GitHub Releases:
1. Go to the [GitHub Repository Releases](https://github.com/shakeer7/jvr-hospital-management-system/releases).
2. Download either:
   * **`JVR-Hospital-nsis-1.0.0.exe`**: Standard Windows Installer (creates Start Menu & Desktop shortcuts).
   * **`JVR-Hospital-portable-1.0.0.exe`**: Portable single `.exe` (run directly from a USB stick or Desktop).

---

## 📂 Repository Structure
```text
jvr-hospital-management-system/
├── frontend/               # React TypeScript Vite application
├── backend/                # FastAPI application, SQLAlchemy models, API routers
├── database/               # Alembic migrations & initial seeds
├── deployment/             # Docker Compose configurations & PowerShell management scripts
│   ├── docker/
│   └── scripts/
│       ├── install-hms.ps1
│       ├── start-hms.ps1
│       ├── stop-hms.ps1
│       ├── backup-hms.ps1
│       ├── restore-hms.ps1
│       └── healthcheck.ps1
├── docs/                   # Implementation plan & comprehensive hospital guides
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── INSTALLATION.md
│   ├── USER_GUIDE.md
│   ├── ADMIN_GUIDE.md
│   ├── BACKUP_AND_RESTORE.md
│   └── TESTING.md
├── tests/                  # Integration and unit tests
├── .env.example            # Environment template
├── .gitignore
├── README.md
└── LICENSE
```

---

## 📖 Documentation Index
* [Client New PC / Laptop Setup Guide (Recommended)](docs/CLIENT_NEW_PC_SETUP_GUIDE.md)
* [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
* [System Architecture](docs/ARCHITECTURE.md)
* [Database Design & ER Schema](docs/DATABASE_DESIGN.md)
* [Installation & Deployment Guide](docs/INSTALLATION.md)
* [Administrator Guide](docs/ADMIN_GUIDE.md)
* [Staff User Guide](docs/USER_GUIDE.md)
* [Backup & Disaster Recovery](docs/BACKUP_AND_RESTORE.md)
* [Testing & QA Scenarios](docs/TESTING.md)

---

## 🔒 Security Notice
This repository contains application source code and deployment configurations only. Real patient records, production passwords, encryption keys, and database dumps must **never** be committed to source control.
