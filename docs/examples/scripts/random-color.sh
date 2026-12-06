#!/bin/sh
# A random color each time
# Parse output as: color

echo "#$(od -An -N3 -tx1 /dev/urandom | tr -d ' \n')"
