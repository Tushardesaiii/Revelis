$BASE = 'https://revelis-backend-production-528b.up.railway.app'
$TS = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$EMAIL = "testorg$TS@example.com"
$body = "{`"email`":`"$EMAIL`",`"password`":`"Test@1234567`",`"confirmPassword`":`"Test@1234567`",`"fullName`":`"Test Organizer`",`"organizationName`":`"Test Events Co $TS`",`"phoneNumber`":`"+919876543211`"}"
$headers = @{ 'Content-Type' = 'application/json' }

Write-Host "Registering: $EMAIL"
try {
    $r = Invoke-WebRequest -Uri "$BASE/auth/organizer/register" -Method POST -Headers $headers -Body $body -UseBasicParsing
    Write-Host "Status: $($r.StatusCode)"
    $data = $r.Content | ConvertFrom-Json
    $token = $data.data.tokens.accessToken
    Write-Host "Token: $($null -ne $token)"
    Write-Host "User isPlatformAdmin: $($data.data.user.isPlatformAdmin)"

    Write-Host ""
    Write-Host "=== GET /tenants ==="
    $tr = Invoke-WebRequest -Uri "$BASE/tenants?limit=50&isActive=true" -Method GET -Headers @{'Authorization'="Bearer $token"} -UseBasicParsing
    Write-Host "Tenants status: $($tr.StatusCode)"
    $td = $tr.Content | ConvertFrom-Json
    Write-Host "Total tenants: $($td.meta.total)"
    if ($td.data.Count -gt 0) {
        Write-Host "Tenant name: $($td.data[0].tenant.name)"
        Write-Host "Approval status: $($td.data[0].tenant.approvalStatus)"
        Write-Host "Role: $($td.data[0].role)"
    }
} catch {
    $resp = $_.Exception.Response
    if ($resp) {
        $code = [int]$resp.StatusCode
        $stream = $resp.GetResponseStream()
        $reader = [System.IO.StreamReader]::new($stream)
        $errBody = $reader.ReadToEnd()
        Write-Host "HTTP $code : $errBody"
    } else {
        Write-Host "Error: $($_.Exception.Message)"
    }
}