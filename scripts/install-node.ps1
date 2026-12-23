[CmdletBinding()]
param(
    [ValidateRange(1, 999)]
    [int]$MinMajor = 20,

    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version = '22.24.0',

    [ValidatePattern('^[0-9A-Fa-f]{64}$')]
    [string]$Sha256 = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366',

    [string]$DownloadUrl = '',
    [string]$FallbackUrl = '',

    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\TSMusicBot\nodejs'),

    [switch]$PersistPath,
    [string]$LogPath = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$script:LogFile = $LogPath
$script:CleanupItems = New-Object System.Collections.ArrayList

function Add-Log {
    param(
        [ValidateSet('INFO', 'OK', 'WARN', 'ERROR')]
        [string]$Level,
        [string]$Message
    )

    Write-Host "[$Level] $Message"
    if ($script:LogFile) {
        try {
            $line = "[{0}] [node] [{1}] {2}" -f (Get-Date -Format 'HH:mm:ss'), $Level, $Message
            Add-Content -LiteralPath $script:LogFile -Value $line -Encoding UTF8 -ErrorAction Stop
        } catch {
            # Logging must never hide the actual installation result.
        }
    }
}

function Get-MajorFromVersion {
    param([string]$Text)

    if ($Text -match '^v?(\d+)\.') {
        return [int]$Matches[1]
    }
    return 0
}

function Get-NodeVersionString {
    param([string]$NodeExe)

    $output = & $NodeExe --version 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $output) {
        return $null
    }
    return ("$($output | Select-Object -First 1)").Trim()
}

function Add-DirectoryToUserPath {
    param([string]$Directory)

    $normalized = $Directory.Trim().Trim('"').TrimEnd('\')
    $environmentKey = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
    if ($null -eq $environmentKey) {
        throw 'Cannot open the current user Environment registry key.'
    }

    try {
        $current = ''
        $valueKind = [Microsoft.Win32.RegistryValueKind]::ExpandString
        try {
            $valueKind = $environmentKey.GetValueKind('Path')
            $current = [string]$environmentKey.GetValue(
                'Path',
                '',
                [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames
            )
        } catch [System.IO.IOException] {
            # The user has no Path value yet.
        }

        $entries = @(
            $current -split ';' |
                ForEach-Object { $_.Trim() } |
                Where-Object { $_ -ne '' }
        )
        foreach ($entry in $entries) {
            $candidate = $entry.Trim().Trim('"').TrimEnd('\')
            if ($candidate.Equals($normalized, [StringComparison]::OrdinalIgnoreCase)) {
                Add-Log 'INFO' "Node.js is already in the user PATH: $normalized"
                return
            }
        }

        $updated = (@($normalized) + $entries) -join ';'
        if ($valueKind -eq [Microsoft.Win32.RegistryValueKind]::String) {
            $environmentKey.SetValue('Path', $updated, [Microsoft.Win32.RegistryValueKind]::String)
        } else {
            $environmentKey.SetValue('Path', $updated, [Microsoft.Win32.RegistryValueKind]::ExpandString)
        }
        Add-Log 'INFO' "Added Node.js to the user PATH: $normalized"

        # Notify Explorer so newly opened terminals inherit the updated PATH.
        if (-not ('TsmbNativeMethods' -as [type])) {
            Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class TsmbNativeMethods {
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam,
        uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
}
'@
        }
        $broadcastResult = [UIntPtr]::Zero
        [void][TsmbNativeMethods]::SendMessageTimeout(
            [IntPtr]0xffff, 0x001A, [UIntPtr]::Zero, 'Environment',
            0x0002, 5000, [ref]$broadcastResult
        )
    } finally {
        $environmentKey.Close()
    }
}

try {
    if ([string]::IsNullOrWhiteSpace($InstallDir)) {
        throw 'InstallDir is empty.'
    }
    $InstallDir = [System.IO.Path]::GetFullPath($InstallDir)
    $managedNode = Join-Path $InstallDir 'node.exe'

    # Reuse a complete managed installation left by an earlier setup run.
    if (Test-Path -LiteralPath $managedNode -PathType Leaf) {
        $existingVersion = $null
        try {
            $existingVersion = Get-NodeVersionString -NodeExe $managedNode
        } catch {
            $existingVersion = $null
        }
        if ($existingVersion -and (Get-MajorFromVersion $existingVersion) -ge $MinMajor) {
            Add-Log 'OK' "Using existing managed Node.js $existingVersion at $InstallDir"
            if ($PersistPath) {
                Add-DirectoryToUserPath -Directory $InstallDir
            }
            exit 0
        }
        Add-Log 'WARN' 'The existing managed Node.js is invalid or outdated; reinstalling.'
    }

    if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') {
        throw "Automatic Node.js installation supports Windows x64 only (found $env:PROCESSOR_ARCHITECTURE)."
    }
    if (-not $DownloadUrl) {
        $DownloadUrl = "https://nodejs.org/dist/v$Version/node-v$Version-win-x64.zip"
    }
    if (-not $FallbackUrl) {
        $FallbackUrl = "https://cdn.npmmirror.com/binaries/node/v$Version/node-v$Version-win-x64.zip"
    }
    $urls = @(
        @($DownloadUrl, $FallbackUrl) |
            Where-Object { -not [string]::IsNullOrWhiteSpace($_) } |
            Select-Object -Unique
    )

    $downloadDir = Join-Path ([System.IO.Path]::GetTempPath()) (
        'tsmb-node-download-' + [Guid]::NewGuid().ToString('N')
    )
    $archivePath = Join-Path $downloadDir "node-v$Version-win-x64.zip"
    New-Item -ItemType Directory -Path $downloadDir -Force | Out-Null
    [void]$script:CleanupItems.Add($downloadDir)

    try {
        [Net.ServicePointManager]::SecurityProtocol = (
            [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        )
    } catch {
        # Newer runtimes may not allow changing the default protocols.
    }

    Add-Log 'INFO' "Installing Node.js v$Version to $InstallDir"
    $verified = $false
    $failures = @()
    foreach ($url in $urls) {
        try {
            if (Test-Path -LiteralPath $archivePath) {
                Remove-Item -LiteralPath $archivePath -Force
            }
            Add-Log 'INFO' "Downloading $url"
            Invoke-WebRequest -Uri $url -OutFile $archivePath -UseBasicParsing -TimeoutSec 600
            if (-not (Test-Path -LiteralPath $archivePath -PathType Leaf)) {
                throw 'The download did not create an archive file.'
            }
            if ((Get-Item -LiteralPath $archivePath).Length -le 0) {
                throw 'The downloaded archive is empty.'
            }

            $actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
            $expectedHash = $Sha256.ToLowerInvariant()
            if ($actualHash -ne $expectedHash) {
                throw "SHA-256 checksum mismatch: expected $expectedHash, got $actualHash"
            }
            $verified = $true
            break
        } catch {
            $failure = "$url -> $($_.Exception.Message)"
            $failures += $failure
            Add-Log 'WARN' "Download attempt failed: $failure"
            if (Test-Path -LiteralPath $archivePath) {
                Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue
            }
        }
    }
    if (-not $verified) {
        throw "Could not obtain a verified Node.js archive. $($failures -join ' | ')"
    }

    $parentDir = Split-Path -Parent $InstallDir
    if ([string]::IsNullOrWhiteSpace($parentDir)) {
        throw "Invalid InstallDir: $InstallDir"
    }
    if (-not (Test-Path -LiteralPath $parentDir -PathType Container)) {
        New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
    }
    $extractDir = Join-Path $parentDir ('.nodejs-extract-' + [Guid]::NewGuid().ToString('N'))
    [void]$script:CleanupItems.Add($extractDir)

    # Expand-Archive in Windows PowerShell 5.1 fails on the official archive's
    # deep npm paths. Windows' bundled bsdtar handles them correctly.
    $tarExe = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (-not (Test-Path -LiteralPath $tarExe -PathType Leaf)) {
        throw "Windows tar.exe was not found at $tarExe; it is required to extract Node.js."
    }
    New-Item -ItemType Directory -Path $extractDir -Force | Out-Null
    Add-Log 'INFO' 'Extracting Node.js archive...'
    $previousErrorAction = $ErrorActionPreference
    $tarExitCode = 1
    $tarOutput = @()
    try {
        $ErrorActionPreference = 'Continue'
        $tarOutput = & $tarExe -xf $archivePath -C $extractDir 2>&1
        $tarExitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousErrorAction
    }
    if ($tarExitCode -ne 0) {
        $details = (($tarOutput | Out-String).Trim())
        throw "Failed to extract Node.js archive (tar exit $tarExitCode): $details"
    }
    $expandedRoot = Join-Path $extractDir "node-v$Version-win-x64"
    $expandedNode = Join-Path $expandedRoot 'node.exe'
    if (-not (Test-Path -LiteralPath $expandedNode -PathType Leaf)) {
        throw "The Node.js archive did not contain the expected executable: $expandedNode"
    }

    $downloadedVersion = Get-NodeVersionString -NodeExe $expandedNode
    if (-not $downloadedVersion -or $downloadedVersion -ne "v$Version") {
        throw "Extracted Node.js reported '$downloadedVersion'; expected v$Version."
    }
    if ((Get-MajorFromVersion $downloadedVersion) -lt $MinMajor) {
        throw "Downloaded Node.js $downloadedVersion is older than the required major version $MinMajor."
    }

    $backupDir = $null
    if (Test-Path -LiteralPath $InstallDir) {
        $backupDir = Join-Path $parentDir ('.nodejs-backup-' + [Guid]::NewGuid().ToString('N'))
        Move-Item -LiteralPath $InstallDir -Destination $backupDir -ErrorAction Stop
    }
    try {
        Move-Item -LiteralPath $expandedRoot -Destination $InstallDir -ErrorAction Stop
    } catch {
        if ($backupDir -and -not (Test-Path -LiteralPath $InstallDir)) {
            Move-Item -LiteralPath $backupDir -Destination $InstallDir -ErrorAction SilentlyContinue
        }
        throw
    }
    if ($backupDir -and (Test-Path -LiteralPath $backupDir)) {
        Remove-Item -LiteralPath $backupDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (-not (Test-Path -LiteralPath (Join-Path $InstallDir 'node.exe') -PathType Leaf)) {
        throw "Node.js installation did not create $InstallDir\node.exe"
    }

    if ($PersistPath) {
        Add-DirectoryToUserPath -Directory $InstallDir
    }
    Add-Log 'OK' "Node.js $downloadedVersion installed at $InstallDir"
    exit 0
} catch {
    Add-Log 'ERROR' $_.Exception.Message
    exit 1
} finally {
    foreach ($item in $script:CleanupItems) {
        if (Test-Path -LiteralPath $item) {
            Remove-Item -LiteralPath $item -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}
