# Render one still per scene (at fraction $Frac of each scene) and tile them into a contact sheet.
# Usage: .\tools\sheet.ps1 -Comp Lighter -Slug gas-lighter -Frac 0.7
param([string]$Comp, [string]$Slug, [double]$Frac = 0.7, [string]$Out = "")
$tm = Get-Content "public\$Slug\timings.json" -Raw -Encoding utf8 | ConvertFrom-Json
$t = 0; $frames = @(); $n = $tm.scenes.Count
for ($i = 0; $i -lt $n; $i++) { $d = $tm.scenes[$i].duration + $(if ($i -eq $n - 1) { 1.8 } else { 0.3 }); $frames += [int](($t + $d * $Frac) * 30); $t += $d }
$dir = "out\stills\$Comp-seq"; Remove-Item -Recurse -Force $dir -ErrorAction SilentlyContinue; New-Item -ItemType Directory $dir | Out-Null
$k = 0
foreach ($f in $frames) { npx remotion still src/index.ts $Comp "$dir/s$('{0:d2}' -f $k).png" --frame=$f --gl=angle --log=error --scale=0.5 2>&1 | Select-Object -Last 2; $k++ }
if (-not $Out) { $Out = "out\stills\$Comp-sheet.png" }
ffmpeg -y -v error -framerate 1 -i "$dir\s%02d.png" -vf "scale=270:480,tile=7x2:padding=4" -frames:v 1 $Out
"frames: " + ($frames -join ',')
