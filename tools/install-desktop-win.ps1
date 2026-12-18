param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('install','upgrade','uninstall')]
    [string]$Action,
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'C-Suite-Desktop'),
    [string]$SourceDir = '',
    [switch]$PurgeData
)

$ErrorActionPreference = 'Stop'

function Copy-StagedTree {
    param([string]$Src, [string]$Dst)
    if (-not (Test-Path (Join-Path $Src 'runtime-manifest.json'))) {
        throw "Missing runtime-manifest.json in staged source: $Src"
    }
    New-Item -ItemType Directory -Force -Path $Dst | Out-Null
    $items = @('runtime', 'src', 'public', 'agents', 'skills', 'presentation', 'package.json', 'runtime-manifest.json')
    foreach ($item in $items) {
        $srcPath = Join-Path $Src $item
        if (-not (Test-Path $srcPath)) {
            throw "Missing staged item: $srcPath"
        }
        $dstPath = Join-Path $Dst $item
        if (Test-Path $dstPath) {
            Remove-Item -Path $dstPath -Recurse -Force
        }
        Copy-Item -Path $srcPath -Destination $dstPath -Recurse -Force
    }
    foreach ($binName in @('c-suite.exe', 'c-suite')) {
        $binSrc = Join-Path $Src $binName
        if (Test-Path $binSrc) {
            Copy-Item -Path $binSrc -Destination (Join-Path $Dst $binName) -Force
        }
    }
}

switch ($Action) {
    'install' {
        if (-not $SourceDir) { throw '-SourceDir is required for install' }
        Copy-StagedTree -Src $SourceDir -Dst $InstallDir
        Write-Output (@{ action = 'install'; installDir = $InstallDir; status = 'ok' } | ConvertTo-Json -Compress)
    }
    'upgrade' {
        if (-not $SourceDir) { throw '-SourceDir is required for upgrade' }
        if (-not (Test-Path $InstallDir)) { throw "InstallDir does not exist for upgrade: $InstallDir" }
        Copy-StagedTree -Src $SourceDir -Dst $InstallDir
        Write-Output (@{ action = 'upgrade'; installDir = $InstallDir; status = 'ok' } | ConvertTo-Json -Compress)
    }
    'uninstall' {
        if (Test-Path $InstallDir) {
            Remove-Item -Path $InstallDir -Recurse -Force
        }
        if ($PurgeData) {
            $dataDir = Join-Path $env:LOCALAPPDATA 'com.csuite.boardroom'
            if (Test-Path $dataDir) {
                Remove-Item -Path $dataDir -Recurse -Force
            }
        }
        Write-Output (@{ action = 'uninstall'; installDir = $InstallDir; purgedData = [bool]$PurgeData; status = 'ok' } | ConvertTo-Json -Compress)
    }
}
