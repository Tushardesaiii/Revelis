# Test the full mobile onboarding flow: OTP verify then profile update
$BASE = 'https://revelis-backend-production-528b.up.railway.app'
$PHONE = '+919876543210'

Write-Host "=== Step 1: Verify OTP to get token ==="
$verifyBody = "{`"phoneNumber`":`"$PHONE`",`"purpose`":`"signup`",`"code`":`"123456`"}"
$verifyResp = Invoke-WebRequest -Uri "$BASE/auth/verify-otp" -Method POST -Headers @{'Content-Type'='application/json'} -Body $verifyBody -UseBasicParsing
$verifyData = $verifyResp.Content | ConvertFrom-Json
$token = $verifyData.data.data.tokens.accessToken
Write-Host "Verify status: $($verifyResp.StatusCode), token obtained: $($null -ne $token)"

Write-Host ""
Write-Host "=== Step 2: GET /consumer/profile ==="
try {
    $profileResp = Invoke-WebRequest -Uri "$BASE/consumer/profile" -Method GET -Headers @{'Authorization'="Bearer $token"} -UseBasicParsing
    Write-Host "Profile GET status: $($profileResp.StatusCode)"
    Write-Host "Profile response: $($profileResp.Content.Substring(0, [Math]::Min(300, $profileResp.Content.Length)))"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        Write-Host "Profile GET error $($errResp.StatusCode.value__): $($reader.ReadToEnd())"
    }
}

Write-Host ""
Write-Host "=== Step 3: PATCH /consumer/profile (onboarding update) ==="
try {
    $patchBody = '{"fullName":"Test User","city":"Mumbai","interests":["music","nightlife"]}'
    $patchResp = Invoke-WebRequest -Uri "$BASE/consumer/profile" -Method PATCH -Headers @{'Authorization'="Bearer $token"; 'Content-Type'='application/json'} -Body $patchBody -UseBasicParsing
    Write-Host "Profile PATCH status: $($patchResp.StatusCode)"
    Write-Host "Profile PATCH response: $($patchResp.Content.Substring(0, [Math]::Min(300, $patchResp.Content.Length)))"
} catch {
    $errResp = $_.Exception.Response
    if ($errResp) {
        $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
        Write-Host "Profile PATCH error $($errResp.StatusCode.value__): $($reader.ReadToEnd())"
    }
}