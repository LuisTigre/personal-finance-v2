$port = 8081
$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Checking port $port..." -ForegroundColor Cyan

$connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
if ($connections) {
    $processIds = $connections | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 }
    foreach ($processId in $processIds) {
        $proc = Get-Process -Id $processId -ErrorAction SilentlyContinue
        if ($proc) {
            Write-Host "Killing process '$($proc.Name)' (PID: $processId) using port $port..." -ForegroundColor Yellow
            Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
        }
    }
} else {
    Write-Host "Port $port is already free." -ForegroundColor Green
}

Write-Host "Starting Spring Boot backend..." -ForegroundColor Cyan
Push-Location $scriptRoot
try {
    .\mvnw spring-boot:run
} finally {
    Pop-Location
}
