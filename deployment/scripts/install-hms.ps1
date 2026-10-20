# JVR Hospital Management System - Installation Script
# Operating System: Windows PowerShell (5.1+ / 7+)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "       JVR Hospital Management System (HMS) - Setup       " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Check Docker Installation
Write-Host "`n[1/5] Checking Docker installation..." -ForegroundColor Yellow
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error "Docker is not installed or not in PATH. Please install Docker Desktop for Windows."
    exit 1
}
Write-Host "✓ Docker found: $(docker --version)" -ForegroundColor Green

# 2. Check Configuration File
Write-Host "`n[2/5] Checking environment configuration (.env)..." -ForegroundColor Yellow
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "✓ Generated new .env configuration file from template" -ForegroundColor Green
    } else {
        Write-Error ".env.example not found!"
        exit 1
    }
} else {
    Write-Host "✓ .env file already exists" -ForegroundColor Green
}

# 3. Create persistent host directories
Write-Host "`n[3/5] Initializing local storage and backup folders..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "storage" | Out-Null
New-Item -ItemType Directory -Force -Path "backups" | Out-Null
Write-Host "✓ Storage and backup folders initialized" -ForegroundColor Green

# 4. Build and Launch Containers
Write-Host "`n[4/5] Building and launching local Docker containers..." -ForegroundColor Yellow
docker compose up -d --build

# 5. Verify Health
Write-Host "`n[5/5] Verifying application readiness..." -ForegroundColor Yellow
Start-Sleep -Seconds 5
docker compose ps

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host "  JVR Hospital Management System installed successfully!  " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "Hospital Workstation Access:" -ForegroundColor Cyan
Write-Host "  • Browser URL: http://localhost:80" -ForegroundColor White
Write-Host "  • LAN URL:     http://<HOST_IP_ADDRESS>:80" -ForegroundColor White
Write-Host "  • Setup:       Complete the 7-step onboarding wizard at /setup" -ForegroundColor White
