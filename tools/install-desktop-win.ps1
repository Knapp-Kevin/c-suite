param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('install','upgrade','uninstall')]
    [string]$Action,
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'C-Suite-Desktop'),
    [string]$SourceDir = '',
    [switch]$PurgeData,
    [switch]$SimulateFailureAfterBackup,
    [switch]$SimulateRollbackFailure
)

$ErrorActionPreference = 'Stop'
$PRODUCT_ID = 'com.csuite.boardroom'
$MARKER_FILE = '.c-suite-install.json'
$REQUIRED_ITEMS = @('runtime', 'src', 'public', 'agents', 'skills', 'presentation', 'package.json')
$ALLOWED_MANAGED = @('runtime', 'src', 'public', 'agents', 'skills', 'presentation', 'package.json', 'runtime-manifest.json', 'c-suite.exe', $MARKER_FILE)

function Get-Sha256 {
    param([string]$Path)
    return (Get-FileHash -Path $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Resolve-SafeDirectoryPath {
    param([string]$RawPath, [string]$Role)
    if ([string]::IsNullOrWhiteSpace($RawPath)) {
        throw "$Role path must not be empty"
    }
    if ($RawPath.StartsWith('\\')) {
        throw "Refusing UNC or device path for ${Role}: $RawPath"
    }
    $full = [System.IO.Path]::GetFullPath($RawPath)
    $root = [System.IO.Path]::GetPathRoot($full)
    if ($full.TrimEnd('\') -eq $root.TrimEnd('\')) {
        throw "Refusing drive root for ${Role}: $full"
    }
    $trimmed = $full.TrimEnd('\')
    $forbidden = @(
        $env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)},
        $env:USERPROFILE, $env:LOCALAPPDATA, $env:APPDATA, $env:TEMP, $env:TMP
    ) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | ForEach-Object {
        [System.IO.Path]::GetFullPath($_).TrimEnd('\')
    }
    foreach ($f in $forbidden) {
        if ($trimmed.Equals($f, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw "Refusing protected system or user root directory for ${Role}: $trimmed"
        }
    }
    Assert-NoReparseInAncestors -Path $trimmed -Role $Role
    return $trimmed
}

function Assert-IsNotReparse {
    param([string]$Path, [string]$Context)
    if (Test-Path -LiteralPath $Path) {
        $item = Get-Item -LiteralPath $Path -Force
        if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Refusing reparse point / symbolic link ($Context): $Path"
        }
    }
}

function Assert-NoReparseInAncestors {
    param([string]$Path, [string]$Role)
    $cur = $Path
    $root = [System.IO.Path]::GetPathRoot($Path).TrimEnd('\')
    while (-not [string]::IsNullOrEmpty($cur) -and -not $cur.Equals($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        if (Test-Path -LiteralPath $cur) {
            Assert-IsNotReparse -Path $cur -Context "$Role ancestor"
        }
        $parent = Split-Path -Path $cur -Parent
        if ($parent -eq $cur) { break }
        $cur = $parent
    }
}

function Assert-NoReparseTree {
    param([string]$RootDir, [string]$Role)
    Assert-IsNotReparse -Path $RootDir -Context $Role
    $items = Get-ChildItem -LiteralPath $RootDir -Recurse -Force -ErrorAction Stop
    foreach ($entry in $items) {
        if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Refusing reparse point inside ${Role}: $($entry.FullName)"
        }
    }
}

function Assert-NoPathOverlap {
    param([string]$Src, [string]$Dst)
    $s = $Src.TrimEnd('\') + '\'
    $d = $Dst.TrimEnd('\') + '\'
    if ($Src.Equals($Dst, [System.StringComparison]::OrdinalIgnoreCase) -or
        $d.StartsWith($s, [System.StringComparison]::OrdinalIgnoreCase) -or
        $s.StartsWith($d, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing overlapping source and destination paths: $Src <-> $Dst"
    }
}

function Test-StagedPayload {
    param([string]$Src)
    if (-not (Test-Path -LiteralPath $Src -PathType Container)) {
        throw "Staged source directory does not exist: $Src"
    }
    Assert-NoReparseTree -RootDir $Src -Role 'SourceDir'

    $manifestPath = Join-Path $Src 'runtime-manifest.json'
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Missing runtime-manifest.json in staged source: $Src"
    }
    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($manifest.productId -ne $PRODUCT_ID -or [int]$manifest.schemaVersion -lt 2) {
        throw "Invalid runtime-manifest.json productId or schemaVersion in $Src"
    }
    if (-not $manifest.files -or $manifest.files.Count -lt 1) {
        throw "runtime-manifest.json files inventory is missing or empty in $Src"
    }
    foreach ($req in $REQUIRED_ITEMS) {
        $reqPath = Join-Path $Src $req
        if (-not (Test-Path -LiteralPath $reqPath)) {
            throw "Missing required staged item '$req' in $Src"
        }
    }
    $expectedPaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $manifest.files) {
        $rel = [string]$entry.path
        if ([string]::IsNullOrWhiteSpace($rel) -or $rel.StartsWith('/') -or $rel.StartsWith('\') -or $rel.Contains('..') -or $rel.Contains(':')) {
            throw "Unsafe relative path in runtime-manifest.json: $rel"
        }
        $normRel = ($rel -replace '\\', '/').TrimStart('/')
        $null = $expectedPaths.Add($normRel)
        $filePath = Join-Path $Src ($rel -replace '/', '\')
        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            throw "Missing staged file listed in manifest: $rel"
        }
        Assert-IsNotReparse -Path $filePath -Context 'staged file'
        $len = (Get-Item -LiteralPath $filePath -Force).Length
        if ($len -ne [int64]$entry.bytes) {
            throw "Staged file byte length mismatch for ${rel}: expected $($entry.bytes), got $len"
        }
        $actualHash = Get-Sha256 -Path $filePath
        if ($actualHash -ne ([string]$entry.sha256).ToLowerInvariant()) {
            throw "Staged file SHA-256 mismatch for $rel"
        }
    }
    $srcPrefix = $Src.TrimEnd('\') + '\'
    foreach ($itemName in ($REQUIRED_ITEMS + @('c-suite.exe', 'c-suite'))) {
        $itemPath = Join-Path $Src $itemName
        if (-not (Test-Path -LiteralPath $itemPath)) { continue }
        $itemObj = Get-Item -LiteralPath $itemPath -Force
        if ($itemObj.PSIsContainer) {
            $files = Get-ChildItem -LiteralPath $itemPath -Recurse -File -Force
            foreach ($f in $files) {
                $relActual = ($f.FullName.Substring($srcPrefix.Length) -replace '\\', '/')
                if (-not $expectedPaths.Contains($relActual)) {
                    throw "Unexpected unmanifested file in staged payload: $relActual"
                }
            }
        } else {
            $relActual = ($itemObj.FullName.Substring($srcPrefix.Length) -replace '\\', '/')
            if (-not $expectedPaths.Contains($relActual)) {
                throw "Unexpected unmanifested file in staged payload: $relActual"
            }
        }
    }
    return $manifest
}

function Read-OwnershipMarker {
    param([string]$Dir)
    Assert-IsNotReparse -Path $Dir -Context 'InstallDir'
    $markerPath = Join-Path $Dir $MARKER_FILE
    if (-not (Test-Path -LiteralPath $markerPath -PathType Leaf)) {
        throw "Refusing operation: missing ownership marker ($MARKER_FILE) in $Dir"
    }
    Assert-IsNotReparse -Path $markerPath -Context 'ownership marker'
    $marker = Get-Content -LiteralPath $markerPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([int]$marker.schemaVersion -ne 1 -or $marker.productId -ne $PRODUCT_ID) {
        throw "Refusing operation: invalid ownership marker productId/schemaVersion in $Dir"
    }
    if (-not $marker.managedItems -or $marker.managedItems.Count -lt 1) {
        throw "Refusing operation: ownership marker has no managedItems in $Dir"
    }
    foreach ($item in $marker.managedItems) {
        if ($ALLOWED_MANAGED -notcontains [string]$item) {
            throw "Refusing operation: unexpected managedItem '$item' in ownership marker"
        }
    }
    $manifestPath = Join-Path $Dir 'runtime-manifest.json'
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Refusing operation: missing installed runtime-manifest.json in $Dir"
    }
    Assert-IsNotReparse -Path $manifestPath -Context 'installed manifest'
    $actualManifestHash = Get-Sha256 -Path $manifestPath
    if ($actualManifestHash -ne ([string]$marker.manifestSha256).ToLowerInvariant()) {
        throw "Refusing operation: installed runtime-manifest.json hash does not match ownership marker"
    }
    return $marker
}

function Copy-VerifiedToStaging {
    param([string]$Src, [string]$StagingDir, $Manifest)
    New-Item -ItemType Directory -Force -Path $StagingDir | Out-Null
    $managed = New-Object System.Collections.Generic.List[string]
    foreach ($req in $REQUIRED_ITEMS) {
        Copy-Item -LiteralPath (Join-Path $Src $req) -Destination (Join-Path $StagingDir $req) -Recurse -Force
        $managed.Add($req)
    }
    Copy-Item -LiteralPath (Join-Path $Src 'runtime-manifest.json') -Destination (Join-Path $StagingDir 'runtime-manifest.json') -Force
    $managed.Add('runtime-manifest.json')

    foreach ($binName in @('c-suite.exe', 'c-suite')) {
        $binSrc = Join-Path $Src $binName
        if (Test-Path -LiteralPath $binSrc -PathType Leaf) {
            Copy-Item -LiteralPath $binSrc -Destination (Join-Path $StagingDir $binName) -Force
            $managed.Add($binName)
        }
    }
    $managed.Add($MARKER_FILE)

    $null = Test-StagedPayload -Src $StagingDir
    $manifestSha = Get-Sha256 -Path (Join-Path $StagingDir 'runtime-manifest.json')
    $markerObj = [ordered]@{
        schemaVersion = 1
        productId = $PRODUCT_ID
        manifestSha256 = $manifestSha
        managedItems = @($managed)
        installedAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    }
    [System.IO.File]::WriteAllText(
        (Join-Path $StagingDir $MARKER_FILE),
        (($markerObj | ConvertTo-Json -Depth 4) + "`n"),
        [System.Text.UTF8Encoding]::new($false)
    )
    return @($managed)
}

function Remove-ManagedItems {
    param([string]$Dir, [string[]]$Items)
    foreach ($name in $Items) {
        if ($ALLOWED_MANAGED -notcontains $name) {
            throw "Refusing to remove unmanaged item: $name"
        }
        $target = Join-Path $Dir $name
        if (Test-Path -LiteralPath $target) {
            Assert-IsNotReparse -Path $target -Context "managed item '$name'"
            if ((Get-Item -LiteralPath $target -Force).PSIsContainer) {
                Assert-NoReparseTree -RootDir $target -Role "managed directory '$name'"
            }
            Remove-Item -LiteralPath $target -Recurse -Force
        }
    }
}

$safeInstall = Resolve-SafeDirectoryPath -RawPath $InstallDir -Role 'InstallDir'

switch ($Action) {
    'install' {
        $safeSource = Resolve-SafeDirectoryPath -RawPath $SourceDir -Role 'SourceDir'
        Assert-NoPathOverlap -Src $safeSource -Dst $safeInstall
        $manifest = Test-StagedPayload -Src $safeSource
        if (Test-Path -LiteralPath $safeInstall) {
            Assert-IsNotReparse -Path $safeInstall -Context 'InstallDir'
            if ((Get-ChildItem -LiteralPath $safeInstall -Force | Measure-Object).Count -gt 0) {
                throw "Refusing install into non-empty directory without ownership: $safeInstall"
            }
        }
        $parent = Split-Path -Path $safeInstall -Parent
        $staging = Join-Path $parent (".csuite-staging-" + [guid]::NewGuid().ToString('N'))
        try {
            $managed = Copy-VerifiedToStaging -Src $safeSource -StagingDir $staging -Manifest $manifest
            New-Item -ItemType Directory -Force -Path $safeInstall | Out-Null
            foreach ($name in $managed) {
                Move-Item -LiteralPath (Join-Path $staging $name) -Destination (Join-Path $safeInstall $name) -Force
            }
            $null = Read-OwnershipMarker -Dir $safeInstall
            Write-Output (@{ action = 'install'; installDir = $safeInstall; productId = $PRODUCT_ID; managedCount = $managed.Count; status = 'ok' } | ConvertTo-Json -Compress)
        } finally {
            if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
        }
    }
    'upgrade' {
        $safeSource = Resolve-SafeDirectoryPath -RawPath $SourceDir -Role 'SourceDir'
        Assert-NoPathOverlap -Src $safeSource -Dst $safeInstall
        if (-not (Test-Path -LiteralPath $safeInstall -PathType Container)) {
            throw "InstallDir does not exist for upgrade: $safeInstall"
        }
        $oldMarker = Read-OwnershipMarker -Dir $safeInstall
        $manifest = Test-StagedPayload -Src $safeSource

        $parent = Split-Path -Path $safeInstall -Parent
        $id = [guid]::NewGuid().ToString('N')
        $staging = Join-Path $parent (".csuite-staging-$id")
        $backup = Join-Path $parent (".csuite-backup-$id")
        $movedOld = New-Object System.Collections.Generic.List[string]
        $movedNew = New-Object System.Collections.Generic.List[string]
        $rollbackFailed = $false
        $rollbackErrors = New-Object System.Collections.Generic.List[string]
        try {
            $newManaged = Copy-VerifiedToStaging -Src $safeSource -StagingDir $staging -Manifest $manifest
            New-Item -ItemType Directory -Force -Path $backup | Out-Null
            foreach ($name in $oldMarker.managedItems) {
                $oldPath = Join-Path $safeInstall $name
                if (Test-Path -LiteralPath $oldPath) {
                    Assert-IsNotReparse -Path $oldPath -Context "installed item '$name'"
                    Move-Item -LiteralPath $oldPath -Destination (Join-Path $backup $name) -Force
                    $movedOld.Add([string]$name)
                }
            }
            if ($SimulateFailureAfterBackup) {
                throw 'Simulated upgrade failure after backup'
            }
            foreach ($name in $newManaged) {
                Move-Item -LiteralPath (Join-Path $staging $name) -Destination (Join-Path $safeInstall $name) -Force
                $movedNew.Add([string]$name)
            }
            $null = Read-OwnershipMarker -Dir $safeInstall
            Write-Output (@{ action = 'upgrade'; installDir = $safeInstall; productId = $PRODUCT_ID; managedCount = $newManaged.Count; status = 'ok' } | ConvertTo-Json -Compress)
        } catch {
            foreach ($name in $movedNew) {
                $p = Join-Path $safeInstall $name
                if (Test-Path -LiteralPath $p) {
                    try { Remove-Item -LiteralPath $p -Recurse -Force } catch { $rollbackFailed = $true; $rollbackErrors.Add("remove ${name}: $($_.Exception.Message)") }
                }
            }
            foreach ($name in $movedOld) {
                $b = Join-Path $backup $name
                $dst = Join-Path $safeInstall $name
                if ((Test-Path -LiteralPath $b) -and -not (Test-Path -LiteralPath $dst)) {
                    try {
                        if ($SimulateRollbackFailure) {
                            throw 'Simulated rollback failure'
                        }
                        Move-Item -LiteralPath $b -Destination $dst -Force
                    } catch {
                        $rollbackFailed = $true
                        $rollbackErrors.Add("restore ${name}: $($_.Exception.Message)")
                    }
                }
            }
            if ($rollbackFailed) {
                throw "Upgrade failed ($($_.Exception.Message)) and rollback could not restore all items; backup preserved at: $backup ($($rollbackErrors -join '; '))"
            }
            throw
        } finally {
            if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
            if (-not $rollbackFailed -and (Test-Path -LiteralPath $backup)) { Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue }
        }
    }
    'uninstall' {
        if (-not (Test-Path -LiteralPath $safeInstall -PathType Container)) {
            throw "InstallDir does not exist for uninstall: $safeInstall"
        }
        $marker = Read-OwnershipMarker -Dir $safeInstall
        Remove-ManagedItems -Dir $safeInstall -Items @($marker.managedItems)
        $remaining = @(Get-ChildItem -LiteralPath $safeInstall -Force)
        $removedRoot = $false
        if ($remaining.Count -eq 0) {
            Remove-Item -LiteralPath $safeInstall -Force
            $removedRoot = $true
        }
        if ($PurgeData) {
            $dataDir = Join-Path $env:LOCALAPPDATA $PRODUCT_ID
            if (Test-Path -LiteralPath $dataDir) {
                Assert-IsNotReparse -Path $dataDir -Context 'AppData'
                Remove-Item -LiteralPath $dataDir -Recurse -Force
            }
        }
        Write-Output (@{ action = 'uninstall'; installDir = $safeInstall; removedRoot = $removedRoot; preservedItems = $remaining.Count; purgedData = [bool]$PurgeData; status = 'ok' } | ConvertTo-Json -Compress)
    }
}
