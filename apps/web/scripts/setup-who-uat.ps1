# Run from the local repository. Installs only into a dedicated UAT R library,
# never installs R itself or changes PATH permanently. No database access.
[CmdletBinding()]
param([switch]$InstallAnthro, [switch]$WritePreview, [string]$RscriptPath)
$ErrorActionPreference = 'Stop'
if (-not $RscriptPath) {
    $cmd = Get-Command Rscript.exe -ErrorAction SilentlyContinue
    if ($cmd) { $RscriptPath = $cmd.Source }
    else {
        $r = Get-ChildItem (Join-Path $env:ProgramFiles 'R') -Filter Rscript.exe -Recurse -ErrorAction SilentlyContinue |
            Where-Object { $_.FullName -match '[\\/]bin[\\/]Rscript\.exe$' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($r) { $RscriptPath = $r.FullName }
    }
}
if (-not $RscriptPath -or -not (Test-Path -LiteralPath $RscriptPath -PathType Leaf)) {
    throw 'Rscript unavailable. Install R for Windows from https://cran.r-project.org/bin/windows/base/ then rerun with -RscriptPath if needed.'
}
$RscriptPath = (Resolve-Path -LiteralPath $RscriptPath).Path
& $RscriptPath --version
if ($LASTEXITCODE -ne 0) { throw 'Rscript verification failed.' }
$lib = Join-Path $env:LOCALAPPDATA 'sim-klinik-integrated-uat\who-r-library'
$null = New-Item -ItemType Directory -Force -Path $lib
$oldLib = $env:R_LIBS_USER
$oldRscript = $env:FARISMED_RSCRIPT
$oldPreview = $env:FARISMED_WHO_UAT_PREVIEW
$temp = $null
try {
    $env:R_LIBS_USER = $lib
    $env:FARISMED_RSCRIPT = $RscriptPath
    if ($InstallAnthro) {
        $temp = Join-Path ([System.IO.Path]::GetTempPath()) ('farismed-who-' + [guid]::NewGuid().ToString('N'))
        $null = New-Item -ItemType Directory -Path $temp
        $archive = Join-Path $temp 'anthro_1.1.0.tar.gz'
        try { Invoke-WebRequest -UseBasicParsing -Uri 'https://cran.r-project.org/src/contrib/anthro_1.1.0.tar.gz' -OutFile $archive }
        catch { Invoke-WebRequest -UseBasicParsing -Uri 'https://cran.r-project.org/src/contrib/Archive/anthro/anthro_1.1.0.tar.gz' -OutFile $archive }
        $expected = '191672c4fa15ee0089eba241837c8d8dd95b52a5b94c2110d87ce15c84a8cce7'
        if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'CRAN archive SHA256 differs; refusing installation.' }
        # survey and dependencies come from CRAN; anthro itself is pinned and hash verified.
        & $RscriptPath --vanilla -e 'if (!requireNamespace("survey", quietly=TRUE)) install.packages("survey", repos="https://cloud.r-project.org", lib=Sys.getenv("R_LIBS_USER")); stopifnot(requireNamespace("survey", quietly=TRUE))'
        if ($LASTEXITCODE -ne 0) { throw 'survey dependency installation failed.' }
        & $RscriptPath --vanilla -e 'install.packages(commandArgs(TRUE)[1], repos=NULL, type="source", lib=Sys.getenv("R_LIBS_USER")); stopifnot(as.character(packageVersion("anthro"))=="1.1.0")' $archive
        if ($LASTEXITCODE -ne 0) { throw 'Pinned anthro installation failed.' }
    }
    & $RscriptPath --vanilla -e 'stopifnot(as.character(packageVersion("anthro"))=="1.1.0"); print(packageVersion("anthro"))'
    if ($LASTEXITCODE -ne 0) { throw 'Official anthro 1.1.0 not available. Run with -InstallAnthro.' }
    $script = Join-Path $PSScriptRoot 'prepare-who-growth.mjs'
    if ($WritePreview) {
        $env:FARISMED_WHO_UAT_PREVIEW = '1'
        & node $script --write-preview
    } else { & node $script }
    if ($LASTEXITCODE -ne 0) { throw 'WHO oracle validation failed. Preview must remain disabled.' }
} finally {
    $env:R_LIBS_USER = $oldLib
    $env:FARISMED_RSCRIPT = $oldRscript
    $env:FARISMED_WHO_UAT_PREVIEW = $oldPreview
    if ($temp -and (Test-Path -LiteralPath $temp)) { Remove-Item -LiteralPath $temp -Recurse -Force }
}
