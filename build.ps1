# Checks, tests and lints the game, then compiles it to web/duel.wasm.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
foreach ($step in @('check'), @('test', '--release'), @('lint'), @('build', 'duel.wasm.root', '--release', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', 'web/duel.wasm')) {
    & blood @step
    if ($LASTEXITCODE -ne 0) { throw "blood $($step -join ' ') failed" }
}
"web/duel.wasm: $((Get-Item web/duel.wasm).Length) bytes"
