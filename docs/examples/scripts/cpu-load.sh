#!/bin/sh
# How busy the computer is, from green (idle) to red (busy)
# Parse output as: color

load=$(LC_ALL=C uptime | sed 's/.*load average[s]*: *//; s/[, ].*//')
cpus=$(getconf _NPROCESSORS_ONLN)

LC_ALL=C awk -v load="$load" -v cpus="$cpus" 'BEGIN {
    x = load / cpus
    if (x > 1) x = 1
    r = 510 * x;        if (r > 255) r = 255
    g = 510 * (1 - x);  if (g > 255) g = 255
    printf "#%02x%02x00\n", r, g
}'
