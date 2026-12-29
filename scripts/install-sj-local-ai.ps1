[CmdletBinding()]
param(
    [switch]$PullBaseModel
)

$ErrorActionPreference = "Stop"
$ModelName = "sj-auto-expert"
$BaseModel = "qwen3.5:4b"
$Api = "http://127.0.0.1:11434"
$Modelfile = Join-Path $PSScriptRoot "..\models\SJ-Auto-Expert.Modelfile"

Write-Host "SJ Maintenance - Local Automotive AI setup" -ForegroundColor Cyan

$ollamaCommand = Get-Command "ollama.exe" -ErrorAction SilentlyContinue
if (-not $ollamaCommand) {
    $ollamaCommand = Get-Command "ollama" -ErrorAction SilentlyContinue
}
if (-not $ollamaCommand) {
    throw "Ollama CLI was not found. Install Ollama for Windows, open it once, then run this script again."
}
$OllamaPath = $ollamaCommand.Source
if (-not (Test-Path -LiteralPath $Modelfile -PathType Leaf)) {
    throw "Modelfile not found at: $Modelfile. Run this script from a cloned SJ Maintenance repository."
}

try {
    $null = Invoke-RestMethod -Uri "$Api/api/tags" -Method Get -TimeoutSec 3
} catch {
    Write-Host "Ollama is not responding. Starting the local server..." -ForegroundColor Yellow
    Start-Process -FilePath $OllamaPath -ArgumentList "serve" -WindowStyle Hidden
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        try {
            $null = Invoke-RestMethod -Uri "$Api/api/tags" -Method Get -TimeoutSec 2
            $ready = $true
            break
        } catch { }
    }
    if (-not $ready) {
        throw "Ollama did not become available at $Api. Check the Ollama Windows application and logs."
    }
}

$installed = (& $OllamaPath list 2>$null | Out-String)
if ($LASTEXITCODE -ne 0) {
    throw "Could not read the installed Ollama model list."
}
if ($installed -notmatch [regex]::Escape($BaseModel)) {
    if (-not $PullBaseModel) {
        Write-Host "Required base model is missing: $BaseModel" -ForegroundColor Yellow
        Write-Host "To download its model weights, rerun with: .\scripts\install-sj-local-ai.ps1 -PullBaseModel"
        exit 2
    }
    Write-Host "Downloading $BaseModel. This may require several GB of disk space and network data." -ForegroundColor Yellow
    & $OllamaPath pull $BaseModel
    if ($LASTEXITCODE -ne 0) {
        throw "Ollama could not download $BaseModel."
    }
}

Write-Host "Creating $ModelName from the local base model..."
& $OllamaPath create $ModelName -f $Modelfile
if ($LASTEXITCODE -ne 0) {
    throw "Ollama failed to create $ModelName."
}

$models = Invoke-RestMethod -Uri "$Api/api/tags" -Method Get -TimeoutSec 10
$names = @($models.models | ForEach-Object { [string]$_.name })
if ($names -notcontains "$($ModelName):latest" -and $names -notcontains $ModelName) {
    throw "The create command returned success, but $ModelName was not found in the local model list."
}

Write-Host ""
Write-Host "Local automotive model is ready: $($ModelName):latest" -ForegroundColor Green
Write-Host "Open SJ Maintenance > AI settings, enable Local AI and refresh the model list."
Write-Host "No model weights were uploaded to GitHub by this script."
