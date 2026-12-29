# Plays simulated matches side by side and prints what the rules reward. Takes about half a minute.
#   duel    CPU against CPU: is it fair, close and full of lead changes?
#   escape  blood won or lost getting off the wall, against three kinds of attacker:
#           2 quick shot, 3 full blast, 4 along the wall, 9 swim
#   aim     does the aim line tell the truth? What each kind of forecast shot went on to do, in the
#           Basin and in the Centrifuge, where shots bend
#   vessel  how a casual person does in each vessel at the difficulty set in web/run.js, bringing
#           about as much blood as a winner would
#   solo    simple players against the rival: 0 idle, 1 swims, 2 rams, 3 only fires, 4 casual person
param([int]$Rounds = 8)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$exe = Join-Path ([IO.Path]::GetTempPath()) 'blood-for-blood-balance.exe'
Push-Location $root
try { & blood build duel.balance.main --release -o $exe; if ($LASTEXITCODE -ne 0) { throw 'build failed' } } finally { Pop-Location }
$jobs = @('duel 0 0', 'duel 0 100', 'escape 2 0', 'escape 3 0', 'escape 4 0', 'escape 9 0', 'aim 0 0', 'aim 4 0')
$jobs = $jobs | ForEach-Object { "$_ $Rounds" }
$jobs += 0..3 | ForEach-Object { "solo $_ 0 $Rounds 45" }
$jobs += 25, 45, 65, 80, 95 | ForEach-Object { "solo 4 0 $Rounds $_" }
# Vessel, rival skill, blood carried in.
$jobs += '0 45 500', '1 60 550', '2 65 550', '3 80 550', '4 45 580', '5 80 580', '6 55 580', '7 48 600' | ForEach-Object {
    $vessel, $skill, $carried = $_ -split ' '
    "vessel $vessel 0 $Rounds $skill $carried"
}
$running = $jobs | ForEach-Object {
    $info = New-Object Diagnostics.ProcessStartInfo $exe, $_
    $info.UseShellExecute = $false
    $info.RedirectStandardOutput = $true
    [Diagnostics.Process]::Start($info)
}
$running | ForEach-Object { $_.StandardOutput.ReadToEnd().Trim(); $_.WaitForExit() }
Remove-Item -LiteralPath $exe
