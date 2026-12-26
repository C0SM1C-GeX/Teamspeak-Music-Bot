# Build a self-contained Windows x64 launcher with the .NET Framework compiler.
param([string]$OutputPath)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$node = (Get-Command node.exe).Source
$abi = & $node -p "process.versions.modules"
if ((& $node -p "process.platform + '-' + process.arch") -ne 'win32-x64' -or !(Test-Path $compiler)) {
    throw 'Packaging requires Windows x64, x64 Node.js and .NET Framework 4.5+.'
}

$work = Join-Path ([IO.Path]::GetTempPath()) ('tsmb-' + [guid]::NewGuid().ToString('N'))
$app = Join-Path $work 'app'
$output = if ($OutputPath) { [IO.Path]::GetFullPath($OutputPath) } else { Join-Path $root 'bin\TSMusicBot.exe' }
New-Item -ItemType Directory -Path $app | Out-Null
Push-Location $root
try {
    Write-Host '[1/4] Building the backend and web console...'
    & $node node_modules\typescript\bin\tsc --outDir "$app\dist" --declaration false --declarationMap false --sourceMap false
    if ($LASTEXITCODE) { throw 'Backend build failed.' }
    Get-ChildItem "$app\dist" -Recurse -File -Filter '*.test.js' | Remove-Item
    & npm.cmd --prefix web run build -- --outDir "$app\web\dist"
    if ($LASTEXITCODE) { throw 'Web build failed.' }

    Write-Host '[2/4] Preparing clean production dependencies...'
    Copy-Item package.json,package-lock.json,LICENSE -Destination $app
    & npm.cmd ci --prefix $app --omit=dev --ignore-scripts --prefer-offline --no-audit --no-fund --no-bin-links
    if ($LASTEXITCODE) { throw 'Production dependency install failed.' }
    Copy-Item -LiteralPath $node -Destination "$app\node.exe"
    Copy-Item -LiteralPath (Join-Path (Split-Path $node) 'LICENSE') -Destination "$app\LICENSE-node.txt"
    # Only these three binaries come from the developer's working installation.
    $binaries = @(
        'ffmpeg-static\ffmpeg.exe',
        "@discordjs\opus\prebuild\node-v$abi-napi-v3-win32-x64-unknown-unknown\opus.node",
        'better-sqlite3\build\Release\better_sqlite3.node'
    )
    foreach ($binary in $binaries) {
        $dest = Join-Path "$app\node_modules" $binary
        New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null
        Copy-Item -LiteralPath "node_modules\$binary" -Destination $dest
    }

    Write-Host '[3/4] Checking packaged native modules and compressing files...'
    Push-Location $app
    try {
        & .\node.exe -e "new (require('@discordjs/opus').OpusEncoder)(48000, 2); require('better-sqlite3')(':memory:').close()"
        if ($LASTEXITCODE) { throw 'Opus or SQLite failed to load. Check the Node.js ABI.' }
        & .\node_modules\ffmpeg-static\ffmpeg.exe -version | Out-Null
        if ($LASTEXITCODE) { throw 'FFmpeg check failed.' }
    } finally { Pop-Location }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($app, "$work\payload.zip",
        [IO.Compression.CompressionLevel]::Optimal, $false, [Text.Encoding]::UTF8)

    Write-Host '[4/4] Compiling the Windows launcher...'
    $version = (Get-Content -LiteralPath "$app\package.json" -Raw | ConvertFrom-Json).version
    $numericVersion = ([version]($version -split '[-+]')[0]).ToString()
    Push-Location $work
    try {
        @"
using System.Reflection;
[assembly: AssemblyVersion("$numericVersion")]
[assembly: AssemblyFileVersion("$numericVersion")]
[assembly: AssemblyInformationalVersion("$version")]
"@ | Set-Content -LiteralPath Version.cs -Encoding UTF8
        & $compiler /nologo /target:exe /platform:x64 /optimize+ /codepage:65001 /out:TSMusicBot.exe /resource:payload.zip,payload.zip /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll "$PSScriptRoot\WindowsLauncher.cs" Version.cs
        if ($LASTEXITCODE) { throw 'Launcher compilation failed.' }
        New-Item -ItemType Directory -Path (Split-Path $output) -Force | Out-Null
        Copy-Item TSMusicBot.exe -Destination $output -Force
        Write-Host "Built $output"
        & $node "$PSScriptRoot\copy-to-sandbox.mjs" $output
        if ($LASTEXITCODE) { throw 'Sandbox copy failed.' }
    } finally { Pop-Location }
} finally {
    Pop-Location
    Remove-Item -LiteralPath $work -Recurse -Force
}
