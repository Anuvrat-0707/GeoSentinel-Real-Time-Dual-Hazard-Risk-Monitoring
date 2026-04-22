# start_servers.ps1
# Script to launch the FloodSight Atlas servers in independent windows

Write-Host "Starting FastAPI Backend Engine on Port 8001..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit -Command `"cd '$PSScriptRoot'; .\satellite_ai\Scripts\activate.ps1; python -m uvicorn backend.main:app --host 0.0.0.0 --port 8001`""

Write-Host "Starting Vite React Frontend on Port 5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit -Command `"cd '$PSScriptRoot\frontend'; npm run dev`""

Start-Sleep -Seconds 3

Write-Host "Opening Application in Default Browser..." -ForegroundColor Yellow
Start-Process "http://localhost:5173"
