$ErrorActionPreference = "Stop"

$BackendRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ActivateScript = Join-Path $BackendRoot ".venv\Scripts\Activate.ps1"
$RequirementsPath = Join-Path $BackendRoot "requirements.txt"

if (-not (Test-Path $ActivateScript)) {
  throw "Backend virtual environment not found at $ActivateScript"
}

if (-not (Test-Path $RequirementsPath)) {
  throw "Backend requirements file not found at $RequirementsPath"
}

Set-Location $BackendRoot
. $ActivateScript

Write-Host "Checking backend dependencies..."
& python -c "import fastapi, uvicorn" *> $null

if ($LASTEXITCODE -ne 0) {
  Write-Host "Installing backend requirements..."
  & python -m pip install -r $RequirementsPath

  if ($LASTEXITCODE -ne 0) {
    throw "Backend dependency installation failed."
  }
}

Write-Host "Starting Doing Steel Internal Hub backend on http://0.0.0.0:8000"
& python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
