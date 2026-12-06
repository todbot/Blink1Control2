# Battery level: green, yellow under 50%, or the "lowbattery" pattern
# when under 20% and not plugged in
# Parse output as: JSON

$bat = Get-CimInstance Win32_Battery | Select-Object -First 1
$percent = $bat.EstimatedChargeRemaining
$unplugged = ($bat.BatteryStatus -eq 1)

if (-not $bat) {
    '{}'    # no battery
} elseif ($percent -lt 20 -and $unplugged) {
    '{"pattern": "lowbattery"}'
} elseif ($percent -lt 50) {
    '{"color": "#ffff00"}'
} else {
    '{"color": "#00ff00"}'
}
