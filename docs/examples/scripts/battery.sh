#!/bin/sh
# Battery level: green, yellow under 50%, or the "lowbattery" pattern
# when under 20% and not plugged in
# Parse output as: JSON

if [ "$(uname)" = Darwin ]; then
    info=$(pmset -g batt)
    percent=$(echo "$info" | grep -Eo '[0-9]+%' | head -1 | tr -d '%')
    echo "$info" | grep -q discharging && unplugged=1
else
    for bat in /sys/class/power_supply/BAT*; do
        [ -r "$bat/capacity" ] || continue
        percent=$(cat "$bat/capacity")
        [ "$(cat "$bat/status")" = Discharging ] && unplugged=1
        break
    done
fi

if [ -z "$percent" ]; then
    echo '{}'    # no battery
elif [ "$percent" -lt 20 ] && [ -n "$unplugged" ]; then
    echo '{"pattern": "lowbattery"}'
elif [ "$percent" -lt 50 ]; then
    echo '{"color": "#ffff00"}'
else
    echo '{"color": "#00ff00"}'
fi
