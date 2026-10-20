# JVR Hospital Management System - Backup & Disaster Recovery Guide

## 1. Local Backup Strategy
* Database snapshots are generated using PostgreSQL `pg_dump` or SQLite binary copies.
* Dumps are stored in `D:\jvr hospital\backups\`.
* Every backup calculates and records a SHA-256 integrity checksum in the database `backup_logs` table.
* Retention policy: automated cleanup after 30 days.

## 2. Triggering Backups
* **Method 1 (GUI):** Navigate to Admin -> Database Backups -> Click "Create Backup Snapshot".
* **Method 2 (PowerShell):**
  ```powershell
  .\deployment\scripts\backup-hms.ps1
  ```

## 3. Restoring from a Snapshot
1. Identify the target backup file in `backups/`.
2. Execute the restore script with the backup path:
   ```powershell
   .\deployment\scripts\restore-hms.ps1 -BackupFilePath ".\backups\jvr_hms_backup_20261020_120000.sql"
   ```
3. Type `RESTORE` when prompted for confirmation.
