$ErrorActionPreference = 'Stop'
$kc = 'http://localhost:8080'
$googleClientId = $env:GOOGLE_CLIENT_ID
$googleClientSecret = $env:GOOGLE_CLIENT_SECRET

if (-not $googleClientId -or -not $googleClientSecret) {
    throw 'Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET environment variable.'
}

$body = @{
    username   = 'admin'
    password   = 'admin'
    grant_type = 'password'
    client_id  = 'admin-cli'
}
$tok = Invoke-RestMethod -Method Post -Uri "$kc/realms/master/protocol/openid-connect/token" -Body $body -ContentType 'application/x-www-form-urlencoded'
$h = @{ Authorization = "Bearer $($tok.access_token)" }

$idp = Invoke-RestMethod -Method Get -Uri "$kc/admin/realms/PersonalFinance/identity-provider/instances/google" -Headers $h
$idp.config.clientId = $googleClientId
$idp.config.clientSecret = $googleClientSecret
$json = $idp | ConvertTo-Json -Depth 10
Invoke-RestMethod -Method Put -Uri "$kc/admin/realms/PersonalFinance/identity-provider/instances/google" -Headers $h -Body $json -ContentType 'application/json'

$verify = Invoke-RestMethod -Method Get -Uri "$kc/admin/realms/PersonalFinance/identity-provider/instances/google" -Headers $h
Write-Host "clientId=$($verify.config.clientId)" -ForegroundColor Green
Write-Host ("clientSecretLen=" + $verify.config.clientSecret.Length) -ForegroundColor Green
