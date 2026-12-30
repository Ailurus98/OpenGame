param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Keystore,
    [Parameter(Mandatory)][string]$KeyAlias,
    [string]$BuildTools = "$env:ANDROID_HOME\build-tools\36.0.0",
    [string]$OutputDir = "$PSScriptRoot\..\build"
)
$ErrorActionPreference = 'Stop'
$signer = Join-Path $BuildTools 'apksigner.bat'
$align = Join-Path $BuildTools 'zipalign.exe'
$aapt = Join-Path $BuildTools 'aapt.exe'
$version = (Get-Content "$PSScriptRoot\..\src-tauri\tauri.conf.json" -Raw | ConvertFrom-Json).version
$meta = & $aapt dump badging $Apk
if ($LASTEXITCODE -or $meta[0] -notlike "package: name='app.opengame.table' *versionName='$version'*" -or
    $meta -contains 'application-debuggable' -or !($meta -match "^native-code:.*'arm64-v8a'")) {
    throw 'Expected an OpenGame ARM64 release APK matching tauri.conf.json'
}
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$output = Join-Path $OutputDir "OpenGame-$version-arm64-v8a.apk"
if (Test-Path -LiteralPath $output) { throw "File already exists: $output" }
$tmp = Join-Path $OutputDir ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
    & $align -P 16 4 $Apk "$tmp\aligned.apk"
    if ($LASTEXITCODE) { throw 'APK alignment failed' }
    # Let apksigner prompt unless a noninteractive caller supplied a password.
    $options = @()
    if ($env:OPENGAME_STORE_PASSWORD) { $options += @('--ks-pass','env:OPENGAME_STORE_PASSWORD') }
    & $signer sign --ks $Keystore --ks-key-alias $KeyAlias @options --out "$tmp\signed.apk" "$tmp\aligned.apk"
    if ($LASTEXITCODE) { throw 'APK signing failed' }
    & $signer verify --verbose --print-certs "$tmp\signed.apk"
    if ($LASTEXITCODE) { throw 'APK signature verification failed' }
    & $align -c -P 16 4 "$tmp\signed.apk"
    if ($LASTEXITCODE) { throw 'APK alignment verification failed' }
    Move-Item -LiteralPath "$tmp\signed.apk" -Destination $output
    Get-FileHash -Algorithm SHA256 $output
} finally {
    foreach ($name in 'aligned.apk','signed.apk','signed.apk.idsig') {
        Remove-Item -LiteralPath (Join-Path $tmp $name) -ErrorAction SilentlyContinue
    }
    if (!(Get-ChildItem -LiteralPath $tmp -Force)) { Remove-Item -LiteralPath $tmp }
}
