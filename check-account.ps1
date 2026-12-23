$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:VOE_ACCOUNT = Read-Host 'VOE account'
try { node worker/run.mjs --interactive } finally { Remove-Item Env:VOE_ACCOUNT -ErrorAction SilentlyContinue }
