# Switches to the Soul Collector branch, gets the latest, and starts its Storybook.
# Stops without touching anything if you have uncommitted changes to tracked files.
$ErrorActionPreference = 'Stop'
Write-Host "== Checking for unsaved work..." -ForegroundColor Cyan
$changes = git status --porcelain --untracked-files=no
if ($changes) {
  Write-Host "You have changes that aren't committed yet:" -ForegroundColor Yellow
  $changes
  Write-Host "Stopped so nothing gets lost. Tell Claude what these are." -ForegroundColor Yellow
  exit 1
}
Write-Host "== Switching to game/soul-collector" -ForegroundColor Cyan
git checkout game/soul-collector
if ($LASTEXITCODE) { exit 1 }
Write-Host "== Getting the latest from GitHub" -ForegroundColor Cyan
git pull
if ($LASTEXITCODE) { exit 1 }
Write-Host "== Installing packages (first time can take a few minutes)" -ForegroundColor Cyan
pnpm.cmd install
if ($LASTEXITCODE) { exit 1 }
Write-Host "== Starting Storybook: open http://localhost:6013 when it says ready" -ForegroundColor Green
pnpm.cmd run storybook --filter=soul-collector
