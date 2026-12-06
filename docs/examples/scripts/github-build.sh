#!/bin/sh
# Build light for a public GitHub repo:
# green = passed, red = failed, blue = building
# Parse output as: JSON
# Use a 5 minute check interval, GitHub only allows 60 requests an hour

repo="todbot/Blink1Control2"
workflow="linux.yml"    # file in the repo's .github/workflows
branch="main"

url="https://api.github.com/repos/$repo/actions/workflows/$workflow/runs"
json=$(curl -sSf -m 10 "$url?branch=$branch&per_page=1") || exit 1

get() { printf "%s\n" "$json" | sed -n "s/^ *\"$1\": \"\([a-z_]*\)\".*/\1/p" | head -1; }

case "$(get status)/$(get conclusion)" in
    completed/success)  echo '{"color": "#00ff00"}' ;;
    completed/failure | completed/timed_out | completed/startup_failure)
                        echo '{"color": "#ff0000"}' ;;
    completed/* | /*)   echo '{}' ;;    # cancelled, skipped, no builds
    *)                  echo '{"color": "#0000ff"}' ;;
esac
