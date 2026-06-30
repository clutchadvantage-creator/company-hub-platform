$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PackageJsonPath = Join-Path $RepoRoot "package.json"
$NodeModulesPath = Join-Path $RepoRoot "node_modules"

if (-not (Test-Path $PackageJsonPath)) {
  throw "package.json was not found in $RepoRoot"
}

Set-Location $RepoRoot

if (-not (Test-Path $NodeModulesPath)) {
  Write-Host "Installing frontend dependencies..."
  & npm install

  if ($LASTEXITCODE -ne 0) {
    throw "Frontend dependency installation failed."
  }
}

Write-Host "Building frontend..."
& npm run build

if ($LASTEXITCODE -ne 0) {
  throw "Frontend build failed."
}
