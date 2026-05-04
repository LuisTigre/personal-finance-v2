$userToken = (Invoke-RestMethod -Method Post `
  -Uri 'http://localhost:8080/realms/PersonalFinance/protocol/openid-connect/token' `
  -ContentType 'application/x-www-form-urlencoded' `
  -Body 'grant_type=password&client_id=personal-finance-api&client_secret=personal-finance-secret&username=alice@example.com&password=password').access_token
Write-Host "Token OK"

$envId = "3658c3e1-94eb-404e-bb0a-488c205b2e36"
$txId  = "aaaaaaaa-0000-0000-0000-000000000001"
$headers = @{ Authorization = "Bearer $userToken"; 'Content-Type' = 'application/json' }

# Fetch before
$before = (Invoke-RestMethod -Method Get `
  -Uri "http://localhost:8081/api/v1/environments/$envId/transactions/$txId" `
  -Headers @{ Authorization = "Bearer $userToken" }).transaction
Write-Host "BEFORE: isReviewed=$($before.isReviewed)"

# PUT review=true
$reviewResp = Invoke-RestMethod -Method Put `
  -Uri "http://localhost:8081/api/v1/environments/$envId/transactions/$txId/review" `
  -Headers $headers `
  -Body '{"isReviewed":true}'
Write-Host "PUT response: isReviewed=$($reviewResp.isReviewed)"

# Fetch after
$after = (Invoke-RestMethod -Method Get `
  -Uri "http://localhost:8081/api/v1/environments/$envId/transactions/$txId" `
  -Headers @{ Authorization = "Bearer $userToken" }).transaction
Write-Host "AFTER: isReviewed=$($after.isReviewed)"

if ($after.isReviewed -eq $true) {
  Write-Host "`n SUCCESS: Backend correctly persists review status!" -ForegroundColor Green
} else {
  Write-Host "`n FAILED: isReviewed still false after PUT!" -ForegroundColor Red
}
