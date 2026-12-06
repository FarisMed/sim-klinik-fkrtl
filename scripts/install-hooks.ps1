$ErrorActionPreference = 'Stop'
$root = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0) { throw 'Not a Git repository' }
Set-Location $root
git config --local core.hooksPath .githooks
if ($LASTEXITCODE -ne 0) { throw 'Hook installation failed' }
git config --local --get core.hooksPath
