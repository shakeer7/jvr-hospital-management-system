# JVR Hospital Management System - Stop Script
Write-Host "Gracefully stopping JVR Hospital Management System services..." -ForegroundColor Yellow
docker compose down
Write-Host "Services stopped safely. Local database volume preserved." -ForegroundColor Green
