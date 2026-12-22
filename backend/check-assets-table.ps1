# Check assets table structure in PlanetScale
$env:PGPASSWORD = (Get-Content .env | Where-Object { $_ -match "^DATABASE_URL=" } | ForEach-Object { $_ -replace "^DATABASE_URL=", "" } | ForEach-Object {
    if ($_ -match "://([^:]+):([^@]+)@([^/]+)/(.+)") {
        $matches[2]
    }
})

# Read DATABASE_URL from backend/.env
$envContent = Get-Content "backend/.env" -ErrorAction SilentlyContinue
if (-not $envContent) {
    $envContent = Get-Content "backend/.env.local" -ErrorAction SilentlyContinue
}

$dbUrl = ($envContent | Where-Object { $_ -match "^DATABASE_URL=" }) -replace "^DATABASE_URL=", ""
Write-Host "DB URL found: $($null -ne $dbUrl -and $dbUrl.Length -gt 0)"

# Use node to query the database
$nodeScript = @"
const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
async function main() {
  await client.connect();
  const res = await client.query("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'assets' ORDER BY ordinal_position");
  console.log('Assets table columns:');
  res.rows.forEach(r => console.log(r.column_name, r.data_type, r.is_nullable));
  await client.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
"@

$nodeScript | node --input-type=module 2>&1