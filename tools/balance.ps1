# Plays simulated matches side by side and prints what the rules reward. Takes about half a minute.
#   duel    CPU against CPU: is it fair, close and full of lead changes?
#   escape  blood won or lost getting off the wall, against three kinds of attacker:
#           2 quick shot, 3 full blast, 4 along the wall, 9 swim
#   aim     does the aim line tell the truth? What each kind of forecast shot went on to do
#   solo    simple players against the rival: 0 idle, 1 swims, 2 rams, 3 only fires, 4 casual person
param([int]$Rounds = 8)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$exe = Join-Path ([IO.Path]::GetTempPath()) 'blood-for-blood-balance.exe'
Push-Location $root
try { & blood build duel.balance.main --release -o $exe; if ($LASTEXITCODE -ne 0) { throw 'build failed' } } finally { Pop-Location }
$jobs = @('duel 0 0', 'duel 0 100', 'escape 2 0', 'escape 3 0', 'escape 4 0', 'escape 9 0', 'aim 0 0')
$jobs = $jobs | ForEach-Object { "$_ $Rounds" }
$jobs += 0..3 | ForEach-Object { "solo $_ 0 $Rounds 45" }
$jobs += 25, 45, 65, 80, 95 | ForEach-Object { "solo 4 0 $Rounds $_" }
$running = $jobs | ForEach-Object {
    $info = New-Object Diagnostics.ProcessStartInfo $exe, $_
    $info.UseShellExecute = $false
    $info.RedirectStandardOutput = $true
    [Diagnostics.Process]::Start($info)
}
$running | ForEach-Object { $_.StandardOutput.ReadToEnd().Trim(); $_.WaitForExit() }
Remove-Item -LiteralPath $exe
