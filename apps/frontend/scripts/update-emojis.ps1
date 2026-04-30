$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$tmpCsv = Join-Path $root 'emojis.csv'
$outPath = Join-Path $root 'public/data/emojis.json'

Invoke-WebRequest -Uri "https://raw.githubusercontent.com/datasets/emojis/main/data/emojis.csv" -OutFile $tmpCsv

$rows = Import-Csv -Path $tmpCsv | Where-Object { $_.Status -eq 'fully-qualified' }
$items = foreach ($r in $rows) {
  $tokens = @()
  $tokens += ($r.Name -split '[^a-zA-Z0-9]+' | Where-Object { $_.Length -gt 1 } | ForEach-Object { $_.ToLowerInvariant() })
  $tokens += ($r.Group -split '[^a-zA-Z0-9]+' | Where-Object { $_.Length -gt 1 } | ForEach-Object { $_.ToLowerInvariant() })
  $tokens += ($r.Subgroup -split '[^a-zA-Z0-9]+' | Where-Object { $_.Length -gt 1 } | ForEach-Object { $_.ToLowerInvariant() })

  [PSCustomObject]@{
    emoji = $r.Representation
    name = $r.Name
    group = $r.Group
    subgroup = $r.Subgroup
    keywords = @($tokens | Select-Object -Unique)
  }
}

New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null
$items | ConvertTo-Json -Depth 5 | Out-File -FilePath $outPath -Encoding utf8

Remove-Item $tmpCsv -Force
Write-Host "Updated emoji dataset at $outPath"
