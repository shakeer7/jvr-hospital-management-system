# JVR Hospital Management System - Disaster Recovery Restore Script
param(
    [Parameter(Mandatory=$true)]
    [string]$BackupFilePath
)

if (-not (Test-Path $BackupFilePath)) {
    Write-Error "Target backup file '$BackupFilePath' does not exist."
    exit 1
}

Write-Host "==========================================================" -ForegroundColor Red
Write-Host "          CAUTION: DATABASE RESTORATION OPERATION         " -ForegroundColor Red
Write-Host "==========================================================" -ForegroundColor Red
Write-Host "This operation will overwrite current hospital records with data from:"
Write-Host "  $BackupFilePath" -ForegroundColor Yellow

$Confirmation = Read-Host "`nType 'RESTORE' to confirm and proceed"
if ($Confirmation -ne "RESTORE") {
    Write-Host "Restoration aborted by operator." -ForegroundColor Cyan
    exit 0
}

Write-Host "`nRestoring database from snapshot..." -ForegroundColor Yellow
if ($BackupFilePath.EndsWith(".sql")) {
    cat $BackupFilePath | docker exec -i jvr_hms_postgres psql -U jvr_admin -d jvr_hms
} elseif ($BackupFilePath.EndsWith(".db")) {
    Copy-Item $BackupFilePath "jvr_hospital.db" -Force
}

Write-Host "✓ Database restoration completed successfully!" -ForegroundColor Green
