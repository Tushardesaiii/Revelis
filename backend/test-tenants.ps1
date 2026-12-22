# Step 1: Login and get token
$loginBody = '{"email":"admin@revelis.app","password":"Admin@Revelis2026"}'
$loginResp = Invoke-WebRequest -Uri 'https://revelis-backend-production-528b.up.railway.app/auth/login' -Method POST -Headers @{'Content-Type'='application/json'} -Body $loginBody -UseBasicParsing
$loginData = $loginResp.Content | ConvertFrom-Json
$token = $loginData.data.tokens.accessToken
Write-Host "Login status: $($loginResp.StatusCode)"
Write-Host "Token (first 50 chars): $($token.Substring(0, [Math]::Min(50, $token.Length)))"

# Step 2: Call GET /tenants with that token
$headers = @{ 'Authorization' = "Bearer $token" }
try {
    $tenantsResp = Invoke-WebRequest -Uri 'https://revelis-backend-production-528b.up.railway.app/tenants?limit=50&isActive=true' -Method GET -Headers $headers -UseBasicParsing
    Write-Host "Tenants status: $($tenantsResp.StatusCode)"
    Write-Host "Tenants response: $($tenantsResp.Content)"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        $errBody = $reader.ReadToEnd()
        Write-Host "Tenants error status: $($errResp.StatusCode.value__)"
        Write-Host "Tenants error body: $errBody"
    } else {
        Write-Host "Tenants error: $($_.Exception.Message)"
    }
}