$env:DEMO_MODE = '1'
if (-not $env:DEMO_PASSWORD) { $env:DEMO_PASSWORD = 'Learningshala-local-2026!' }
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'Open http://localhost:3000 after the server starts.'
Write-Host 'Email: rahul@learningshala.test'
Write-Host 'Default local demo password: Learningshala-local-2026!'
if (-not (Test-Path -LiteralPath 'node_modules/next')) { npm install }
npm run dev
