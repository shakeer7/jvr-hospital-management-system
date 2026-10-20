# JVR Hospital Management System - Installation & Deployment Guide

## 1. Local Server Prerequisites
* **Operating System:** Windows 10/11 Pro or Windows Server 2019/2022.
* **Docker:** Docker Desktop for Windows (with WSL2 engine enabled).
* **RAM & CPU:** Minimum 4 GB RAM (8 GB recommended), Dual-core 2.0 GHz+ CPU.
* **Storage:** 20 GB free disk space.
* **Network:** Static IP assigned to host server (e.g., `192.168.1.50`).

## 2. 1-Click Installation via PowerShell
1. Open Windows PowerShell as Administrator.
2. Navigate to the project root directory:
   ```powershell
   cd "D:\jvr hospital"
   ```
3. Run the automated installation script:
   ```powershell
   .\deployment\scripts\install-hms.ps1
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:80
   ```
   You will automatically be presented with the 7-step Onboarding Setup Wizard.

## 3. LAN Workstation Access
Other hospital workstations connected to the same local router/switch can access the system directly:
```
http://<SERVER_LAN_IP>:80
```
(For example: `http://192.168.1.50:80`).
