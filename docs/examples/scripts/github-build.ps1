# Build light for a public GitHub repo:
# green = passed, red = failed, blue = building
# Parse output as: JSON
# Use a 5 minute check interval, GitHub only allows 60 requests an hour

$repo = 'todbot/Blink1Control2'
$workflow = 'linux.yml'    # file in the repo's .github/workflows
$branch = 'main'

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'
$url = "https://api.github.com/repos/$repo/actions/workflows/$workflow/runs"
$run = (Invoke-RestMethod "${url}?branch=$branch&per_page=1" -TimeoutSec 10).workflow_runs | Select-Object -First 1

if (-not $run) {
    '{}'    # no builds
} elseif ($run.status -ne 'completed') {
    '{"color": "#0000ff"}'
} elseif ($run.conclusion -eq 'success') {
    '{"color": "#00ff00"}'
} elseif ($run.conclusion -in 'failure', 'timed_out', 'startup_failure') {
    '{"color": "#ff0000"}'
} else {
    '{}'    # cancelled, skipped
}
