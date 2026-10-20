# JVR Hospital Management System - Start Script
Write-Host "Starting JVR Hospital Management System services..." -ForegroundColor Cyan
docker compose up -d
Start-Sleep -Seconds 3
docker compose ps
Write-Host "`nServices started. Access at http://localhost:80" -ForegroundColor Green
