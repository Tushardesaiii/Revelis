# Test organizer registration end-to-end
$BASE = 'https://revelis-backend-production-528b.up.railway.app'
$TS = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$EMAIL = "testorg$TS@example.com"

Write-Host "=== Organizer Registration Test ==="
Write-Host "Email: $EMAIL"

$body = "{`"email`":`"$EMAIL`",`"password`":`"Test@1234567`",`"fullName`":`"Test Organizer`",`"organizationName`":`"Test Events Co $TS`",`"phoneNumber`":`"+919876543211`"}"

try {
    $resp = Invoke-WebRequest -Uri "$BASE/auth/organizer/register" -Method POST -Headers @{'Content-Type'='application/json'} -Body $body -UseBasicParsing -ErrorAction Stop
    Write-Host "Register status: $($resp.StatusCode)"
    $data = $resp.Content | ConvertFrom-Json
    $token = $data.data.tokens.accessToken
    Write-Host "Token obtained: $($null -ne $token)"
    Write-Host "User isPlatformAdmin: $($data.data.user.isPlatformAdmin)"
    
    Write-Host ""
    Write-Host "=== GET /tenants after registration ==="
    $tenantsResp = Invoke-WebRequest -Uri "$BASE/tenants?limit=50&isActive=true" -Method GET -Headers @{'Authorization'="Bearer $token"} -UseBasicParsing
    Write-Host "Tenants status: $($tenantsResp.StatusCode)"
    $tenantsData = $tenantsResp.Content | ConvertFrom-Json
    Write-Host "Tenants count: $($tenantsData.meta.total)"
    if ($tenantsData.data.Count -gt 0) {
        Write-Host "First tenant name: $($tenantsData.data[0].tenant.name)"
        Write-Host "First tenant approvalStatus: $($tenantsData.data[0].tenant.approvalStatus)"
        Write-Host "First tenant role: $($tenantsData.data[0].role)"
    }
} catch [System.Net.WebException] {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $stream = $errResp.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $errBody = $reader.ReadToEnd()
        Write-Host "HTTP Error $([int]$errResp.StatusCode): $errBody"
    } else {
        Write-Host "Network error: $($_.Exception.Message)"
    }
} catch {
    Write-Host "Error: $($_.Exception.Message)"
    Write-Host "Full error: $_"
}