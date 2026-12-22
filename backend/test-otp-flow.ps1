# Test the full mobile OTP flow: send-otp then verify-otp
$BASE = 'https://revelis-backend-production-528b.up.railway.app'
$PHONE = '+919876543210'

Write-Host "=== Step 1: Send OTP ==="
try {
    $sendBody = "{`"phoneNumber`":`"$PHONE`",`"purpose`":`"signup`"}"
    $sendResp = Invoke-WebRequest -Uri "$BASE/auth/send-otp" -Method POST -Headers @{'Content-Type'='application/json'} -Body $sendBody -UseBasicParsing
    Write-Host "Send OTP status: $($sendResp.StatusCode)"
    Write-Host "Send OTP response: $($sendResp.Content)"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        Write-Host "Send OTP error $($errResp.StatusCode.value__): $($reader.ReadToEnd())"
    } else {
        Write-Host "Send OTP error: $($_.Exception.Message)"
    }
}

Write-Host ""
Write-Host "=== Step 2: Verify OTP (bypass mode - any code) ==="
try {
    $verifyBody = "{`"phoneNumber`":`"$PHONE`",`"purpose`":`"signup`",`"code`":`"123456`"}"
    $verifyResp = Invoke-WebRequest -Uri "$BASE/auth/verify-otp" -Method POST -Headers @{'Content-Type'='application/json'} -Body $verifyBody -UseBasicParsing
    Write-Host "Verify OTP status: $($verifyResp.StatusCode)"
    $verifyData = $verifyResp.Content | ConvertFrom-Json
    Write-Host "Has tokens: $($null -ne $verifyData.data.data.tokens)"
    Write-Host "User name: $($verifyData.data.data.user.fullName)"
    Write-Host "Access token (first 30): $($verifyData.data.data.tokens.accessToken.Substring(0, [Math]::Min(30, $verifyData.data.data.tokens.accessToken.Length)))"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        Write-Host "Verify OTP error $($errResp.StatusCode.value__): $($reader.ReadToEnd())"
    } else {
        Write-Host "Verify OTP error: $($_.Exception.Message)"
    }
}