$port = 8081
Write-Host "Checking port $port..." -ForegroundColor Cyan

$connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
if ($connections) {
    $processIds = $connections | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($processId in $processIds) {
        $proc = Get-Process -Id $processId -ErrorAction SilentlyContinue
        if ($proc) {
            Write-Host "Killing process '$($proc.Name)' (PID: $processId) using port $port..." -ForegroundColor Yellow
            Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
        }
    }
    # Small delay to ensure the port is released
    Start-Sleep -Seconds 1
} else {
    Write-Host "Port $port is already free." -ForegroundColor Green
}

Write-Host "Starting Spring Boot backend..." -ForegroundColor Cyan
.\mvnw spring-boot:run
