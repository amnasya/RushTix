<#
.SYNOPSIS
  Menjalankan satu skenario k6 terhadap RushTix dan menyimpan seluruh hasilnya ke results/<runId>/.

.EXAMPLE
  # Jalankan dari PowerShell di folder project (sekali per jendela PowerShell):
  Set-ExecutionPolicy -Scope Process Bypass
  .\scripts\run-test.ps1 -Test smoke
  .\scripts\run-test.ps1 -Test load
  .\scripts\run-test.ps1 -Test spike -K6Env @{C=300} -Baseline results\20261203-150000_load_safe
  .\scripts\run-test.ps1 -Test quota -Mode naive
  # Catatan: -K6Env @{...} tidak bisa dipakai lewat "powershell -File"; gunakan cara di atas.
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('smoke', 'load', 'capacity', 'stress', 'spike', 'quota', 'soak')]
  [string]$Test,

  [ValidateSet('naive', 'safe')]
  [string]$Mode = 'safe',

  [string]$Label = '',
  [int]$PoolSize = 10,
  [int]$CacheMs = 0,
  [hashtable]$K6Env = @{},
  [string]$Baseline = '',
  # Buat ulang volume database RushTix sebelum run, agar setiap run mulai dari kondisi disk yang sama
  # (lihat CHANGELOG_FIXES #3). Hanya menghapus volume rushtix_db-data milik project ini.
  [switch]$FreshDb
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$utf8 = New-Object System.Text.UTF8Encoding $false

function Write-Utf8File([string]$Path, [string]$Content) {
  [System.IO.File]::WriteAllText((Join-Path $root $Path), $Content, $utf8)
}

# 1. Konfigurasi aplikasi. docker compose otomatis membuat ulang container app bila env berubah.
$env:PURCHASE_MODE = $Mode
$env:DB_POOL_SIZE = "$PoolSize"
$env:AVAILABILITY_CACHE_MS = "$CacheMs"
Write-Host "==> Menyiapkan stack (mode=$Mode, pool=$PoolSize, cacheMs=$CacheMs, freshDb=$FreshDb)"
if ($FreshDb) {
  cmd /c "docker compose rm -sf app db 2>&1" | Out-Null
  cmd /c "docker volume rm rushtix_db-data 2>&1" | Out-Null
}
cmd /c "docker compose up -d --build 2>&1" | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'docker compose up gagal. Pastikan Docker Desktop berjalan.' }

$deadline = (Get-Date).AddSeconds(60)
$ready = $false
while ((Get-Date) -lt $deadline) {
  try {
    $health = Invoke-RestMethod -Uri 'http://localhost:3000/api/health' -TimeoutSec 3
    if ($health.status -eq 'ok' -and $health.mode -eq $Mode) { $ready = $true; break }
  } catch { }
  Start-Sleep -Seconds 1
}
if (-not $ready) { throw "Aplikasi tidak siap dalam 60 detik (mode yang diharapkan: $Mode)." }

# 2. Folder hasil
$runId = '{0}_{1}_{2}' -f (Get-Date -Format 'yyyyMMdd-HHmmss'), $Test, $Mode
if ($Label) { $runId = "{0}_{1}" -f $runId, $Label }
$runDir = Join-Path 'results' $runId
New-Item -ItemType Directory -Force -Path $runDir | Out-Null
Write-Host "==> Run: $runId"

# 3. Sampling CPU/RAM semua container setiap 5 detik (untuk mendeteksi k6 yang jenuh)
$statsFile = Join-Path (Join-Path $root $runDir) 'docker-stats.jsonl'
$statsJob = Start-Job -ArgumentList $statsFile -ScriptBlock {
  param($file)
  $enc = New-Object System.Text.UTF8Encoding $false
  while ($true) {
    $time = (Get-Date).ToUniversalTime().ToString('o')
    $lines = docker stats --no-stream --format '{{json .}}' 2>$null
    foreach ($line in $lines) {
      if ($line -and $line.StartsWith('{')) {
        [System.IO.File]::AppendAllText($file, ('{"Time":"' + $time + '",' + $line.Substring(1) + "`n"), $enc)
      }
    }
    Start-Sleep -Seconds 5
  }
}

# 4. Jalankan k6 di container
$startedAt = (Get-Date).ToUniversalTime().ToString('o')
$envArgs = ''
foreach ($key in $K6Env.Keys) { $envArgs += " -e $key=$($K6Env[$key])" }
cmd /c "docker rm -f rushtix-k6 >nul 2>&1"
$k6Command = "docker compose run --rm --name rushtix-k6 -e RESULTS_DIR=/results/$runId$envArgs k6 run " +
  "--out csv=/results/$runId/raw.csv.gz --out experimental-prometheus-rw --tag testid=$runId " +
  "--system-tags=status,method,name,scenario,group,error_code,expected_response /scripts/$Test.js 2>&1"
Write-Host "==> $k6Command"
$logFile = Join-Path (Join-Path $root $runDir) 'k6.log'
cmd /c $k6Command | ForEach-Object {
  Write-Host $_
  [System.IO.File]::AppendAllText($logFile, "$_`n", $utf8)
}
$k6ExitCode = $LASTEXITCODE
$finishedAt = (Get-Date).ToUniversalTime().ToString('o')

Stop-Job $statsJob | Out-Null
Remove-Job $statsJob -Force | Out-Null

# 5. config.json
$gitCommit = (cmd /c "git rev-parse --short HEAD 2>nul")
$gitDirty = [bool](cmd /c "git status --porcelain -- . "":!results"" 2>nul")
$config = [ordered]@{
  runId = $runId; test = $Test; mode = $Mode; label = $Label
  poolSize = $PoolSize; cacheMs = $CacheMs; freshDb = [bool]$FreshDb; k6Env = $K6Env; baseline = $Baseline
  k6ExitCode = $k6ExitCode; startedAt = $startedAt; finishedAt = $finishedAt
  gitCommit = "$gitCommit"; gitDirty = $gitDirty
}
Write-Utf8File (Join-Path $runDir 'config.json') ($config | ConvertTo-Json -Depth 5)

# 6. Verifikasi kuota langsung di PostgreSQL
if ($Test -eq 'quota') {
  Write-Host '==> Verifikasi kuota di PostgreSQL'
  $verifyPath = Join-Path $runDir 'verify.txt'
  cmd /c "docker compose exec -T db psql -U rushtix -d rushtix < scripts\verify-quota.sql > ""$verifyPath"" 2>&1"
  Get-Content $verifyPath | Select-Object -Last 4 | ForEach-Object { Write-Host $_ }
}

# 7. Analisis
if ($Test -ne 'smoke') {
  if (Test-Path 'scripts/analyze.js') {
    $analyzeArgs = @('scripts/analyze.js', $runDir)
    if ($Baseline) { $analyzeArgs += @('--baseline', $Baseline) }
    & node @analyzeArgs
  } else {
    Write-Warning 'scripts/analyze.js belum ada, analisis dilewati.'
  }
}

Write-Host ''
Write-Host "==> Selesai. k6 exit code: $k6ExitCode (bukan 0 = ada threshold yang gagal, ini hasil yang sah)"
Write-Host "==> Hasil: $runDir"
