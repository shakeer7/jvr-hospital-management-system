# JVR Hospital Management System (HMS)
## Complete Setup Guide for Brand New Client Computer / Laptop

This guide is written specifically for setting up **JVR Hospital Management System** on a **brand new Windows laptop or desktop computer** (Windows 10 or Windows 11) with zero pre-installed developer tools.

---

## 📋 System Requirements
* **Operating System:** Windows 10 (64-bit) or Windows 11 (64-bit)
* **RAM:** 4 GB minimum (8 GB recommended)
* **Disk Space:** At least 500 MB free space
* **Network:** Local Hospital Wi-Fi router or Ethernet LAN cable (No internet required after initial download)
* **Printer:** Any standard USB/LAN thermal receipt printer (80mm/58mm) or standard A4/A5 laser/inkjet printer.

---

## 🚀 Option 1: 1-Click Windows Application (.exe) — Recommended
*(No Python, no Docker, and no technical commands required!)*

### Step 1: Download the Application
1. On the new laptop, open **Microsoft Edge** or **Google Chrome**.
2. Go to the official GitHub releases page:
   **[https://github.com/shakeer7/jvr-hospital-management-system/releases](https://github.com/shakeer7/jvr-hospital-management-system/releases)**
3. Under the latest release (e.g. `v1.0.0`), download:
   * **`JVR-Hospital-nsis-1.0.0.exe`** (Standard Windows Installer with Desktop Icon)  
   * *(Or `JVR-Hospital-portable-1.0.0.exe` if you want to run directly from a USB pen drive without installation).*

### Step 2: Install and Launch
1. Double-click the downloaded `JVR-Hospital-nsis-1.0.0.exe` file.
2. If Windows SmartScreen appears showing *"Windows protected your PC"*:
   * Click **"More info"**
   * Click **"Run anyway"**
3. Choose the installation folder (default is `C:\Program Files\JVR Hospital` or user directory) and click **Next** -> **Install**.
4. A **"JVR Hospital HMS"** shortcut will be created on your Windows Desktop.
5. Double-click the shortcut to open the application.

### Step 3: First-Run Hospital Setup Wizard
When you open the application for the first time:
1. The **7-Step Setup Wizard** will appear automatically.
2. Follow the on-screen steps:
   * **Hospital Profile:** Confirm hospital name (*JVR Hospital*), address, phone, and GSTIN.
   * **Clinical Departments:** Select active departments (OPD, IPD, Emergency, Pharmacy, Lab, Billing).
   * **Bed Management:** Confirm the 25 inpatient beds across General, Semi-Private, Deluxe, and ICU wards.
   * **Consultation & Rates:** Set default OPD consultation fee (e.g., `₹300`) and emergency fees.
   * **Admin Credentials:** Create your master Administrator username and secure password.
3. Click **Finish Setup**. You are now logged in and the hospital system is live!

---

## 🌐 Connecting Other Hospital Computers on the Local Network (LAN)

If the hospital has multiple computers (e.g., Reception, Doctor Consultation Room, Pharmacy, Inpatient Nursing Station, Lab):

### Step 1: Find the Main Server Laptop's IP Address
1. On the main laptop where JVR Hospital was installed:
2. Press `Win + R`, type `cmd`, and press Enter.
3. In the black window, type:
   ```cmd
   ipconfig
   ```
4. Look for **IPv4 Address** under your Wi-Fi or Ethernet adapter (e.g., `192.168.1.45`).

### Step 2: Connect from Any Other Hospital Computer
On the other computers connected to the same hospital Wi-Fi or network switch:

#### Method A: Using the Windows App (.exe) in Client Mode
1. Download and run `JVR-Hospital-nsis-1.0.0.exe` on the other computer.
2. In the top menu, click **Hospital Server -> Server Connection Settings**.
3. Select **Client Mode (Connect to LAN Server IP)**.
4. Enter the Main Server IP address:
   ```text
   http://192.168.1.45:8000
   ```
5. Click Save. This computer will now directly connect to the main laptop's central database!

#### Method B: Using Any Web Browser (No installation needed on other PCs)
1. Open Google Chrome or Microsoft Edge on the doctor's or pharmacist's computer.
2. In the address bar, type:
   ```text
   http://192.168.1.45:8000
   ```
3. Press Enter. The complete JVR Hospital system will load immediately!

---

## 🖨️ Printer Setup (OPD Bills, Token Receipts & Admission Slips)

1. Connect your receipt or laser printer to the computer via USB or network cable.
2. Open Windows **Settings** -> **Bluetooth & Devices** -> **Printers & scanners**.
3. Ensure your printer is installed and set as the **Default Printer**.
4. In JVR Hospital:
   * When registering an OPD walk-in: Click **"Pay, Issue Token & Print Bill"**.
   * When admitting an IPD patient: Click **"Confirm Admission & Print Slip"**.
   * The Windows Print dialog will appear with pre-formatted printable slips. Click **Print** (or press Enter).

---

## 💾 Daily Backup Procedure (Protecting Patient Data)

Hospital records must be backed up daily to an external USB flash drive:

### 1-Click Manual Backup
1. In the JVR Hospital Desktop App, click the top menu:  
   **Hospital Server -> Open Central Hospital Database Folder**
2. Windows File Explorer will open showing `jvr_hospital.db`.
3. Copy `jvr_hospital.db` and paste it onto your **external USB backup drive** or external hard disk.

### How to Restore if the Laptop is Replaced
1. Install JVR Hospital on the replacement computer.
2. Click **Hospital Server -> Open Central Hospital Database Folder**.
3. Close the JVR Hospital application.
4. Copy your backed-up `jvr_hospital.db` from the USB drive into that folder (replace existing).
5. Open JVR Hospital — all patient records, bills, bed allocations, and staff accounts are fully restored!

---

## ❓ Frequently Asked Questions (FAQ)

### Q1: Does the hospital need an active Internet connection to run?
**No.** After the initial one-time download of the `.exe`, JVR Hospital runs 100% offline on your local computer and private hospital network.

### Q2: What if two receptionists register patients at the same time?
The system uses atomic database transactions and automatic sequential numbering. Token numbers and invoices will never collide or duplicate.

### Q3: What default staff accounts exist for testing?
* **Administrator:** `admin` / Password: `jvr_hospital_admin_2026`
* **Receptionist:** `receptionist1` / Password: `Reception@123`
* **Clinical Doctor:** `doctor_sharma` / Password: `Doctor@123`
