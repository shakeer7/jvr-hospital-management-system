# JVR Hospital Management System - Automated Local Backup Script
$ErrorActionPreference = "Stop"

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupDir = "backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$BackupFile = "$BackupDir\jvr_hms_backup_$Timestamp.sql"
Write-Host "Creating point-in-time database snapshot: $BackupFile..." -ForegroundColor Cyan

# Check if running under Docker or SQLite local
if (docker ps --filter "name=jvr_hms_postgres" --format "{{.Names}}" | Select-String "jvr_hms_postgres") {
    docker exec -t jvr_hms_postgres pg_dump -U jvr_admin -d jvr_hms > $BackupFile
    Write-Host "✓ Dump extracted from PostgreSQL container" -ForegroundColor Green
} else {
    # Fallback to local snapshot copy
    if (Test-Path "jvr_hospital.db") {
        Copy-Item "jvr_hospital.db" "$BackupDir\jvr_hms_backup_$Timestamp.db"
        $BackupFile = "$BackupDir\jvr_hms_backup_$Timestamp.db"
    }
}

if (Test-Path $BackupFile) {
    $Hash = (Get-FileHash -Path $BackupFile -Algorithm SHA256).Hash
    $Size = (Get-Item $BackupFile).Length
    Write-Host "`n✓ Backup completed successfully!" -ForegroundColor Green
    Write-Host "  • Location: $BackupFile"
    Write-Host "  • File Size: $([Math]::Round($Size / 1KB, 2)) KB"
    Write-Host "  • SHA-256:  $Hash" -ForegroundColor Yellow
} else {
    Write-Error "Backup file was not generated."
}
