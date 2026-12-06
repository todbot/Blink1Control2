# How busy the computer is, from green (idle) to red (busy)
# Parse output as: color

$x = (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average / 100
$r = [int][Math]::Min(255, 510 * $x)
$g = [int][Math]::Min(255, 510 * (1 - $x))
'#{0:x2}{1:x2}00' -f $r, $g
