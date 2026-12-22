# Step 1: Login and get token
$loginBody = '{"email":"admin@revelis.app","password":"Admin@Revelis2026"}'
$loginResp = Invoke-WebRequest -Uri 'https://revelis-backend-production-528b.up.railway.app/auth/login' -Method POST -Headers @{'Content-Type'='application/json'} -Body $loginBody -UseBasicParsing
$loginData = $loginResp.Content | ConvertFrom-Json
$token = $loginData.data.tokens.accessToken
Write-Host "Login status: $($loginResp.StatusCode)"

# Step 2: Call GET /auth/me with that token
$headers = @{ 'Authorization' = "Bearer $token" }
try {
    $meResp = Invoke-WebRequest -Uri 'https://revelis-backend-production-528b.up.railway.app/auth/me' -Method GET -Headers $headers -UseBasicParsing
    Write-Host "Me status: $($meResp.StatusCode)"
    Write-Host "Me response: $($meResp.Content)"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        $errBody = $reader.ReadToEnd()
        Write-Host "Me error status: $($errResp.StatusCode.value__)"
        Write-Host "Me error body: $errBody"
    } else {
        Write-Host "Me error: $($_.Exception.Message)"
    }
}

# Step 3: Also show the login response user object
Write-Host ""
Write-Host "Login user object:"
Write-Host ($loginData.data.user | ConvertTo-Json -Depth 5)