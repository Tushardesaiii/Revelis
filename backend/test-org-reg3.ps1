$BASE = 'https://revelis-backend-production-528b.up.railway.app'
$body = '{"email":"testorg999@example.com","password":"Test@1234567","fullName":"Test Organizer","organizationName":"Test Events Co","phoneNumber":"+919876543211"}'
$headers = @{ 'Content-Type' = 'application/json' }

try {
    $r = Invoke-WebRequest -Uri "$BASE/auth/organizer/register" -Method POST -Headers $headers -Body $body -UseBasicParsing
    Write-Host "Status: $($r.StatusCode)"
    Write-Host "Body: $($r.Content)"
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