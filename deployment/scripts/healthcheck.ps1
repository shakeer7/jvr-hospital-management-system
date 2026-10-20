# JVR Hospital Management System - System Health Check Script
Write-Host "Checking JVR Hospital Management System health..." -ForegroundColor Cyan

try {
    $res = Invoke-RestMethod -Uri "http://localhost:8000/api/health" -Method Get -TimeoutSec 5
    Write-Host "`n✓ System Status:  $($res.status)" -ForegroundColor Green
    Write-Host "  • Database:     $($res.database)"
    Write-Host "  • Free Disk:    $($res.disk.free_gb) GB of $($res.disk.total_gb) GB"
    Write-Host "  • Mode:         $($res.mode)"
} catch {
    Write-Host "`n❌ Health check failed. Backend service is unreachable at http://localhost:8000/api/health" -ForegroundColor Red
}
