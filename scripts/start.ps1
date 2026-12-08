param(
  [int]$Port = 2567,
  [string]$AdminPassword = "professor123"
)

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js nao encontrado. Instale o Node.js 20 ou superior." -ForegroundColor Red
  exit 1
}

$nodeVersion = (node --version)
Write-Host "Node $nodeVersion" -ForegroundColor Cyan

if (-not (Test-Path "node_modules")) {
  Write-Host "Instalando dependencias..." -ForegroundColor Yellow
  npm install
}

if (-not (Test-Path "apps/game-client/dist/index.html")) {
  Write-Host "Compilando o jogo..." -ForegroundColor Yellow
  npm run build
}

$env:PORT = "$Port"
$env:HOST = "0.0.0.0"
$env:ADMIN_PASSWORD = $AdminPassword

Write-Host ""
Write-Host "Iniciando TURBO KIDS na porta $Port..." -ForegroundColor Green
Write-Host "Painel do professor: http://localhost:$Port/admin" -ForegroundColor Green
Write-Host ""
npm start
