#!/usr/bin/env bash
# The last step of the cx and road data workflows: rebuild /riders/ from both sports' results as they now are, and push.
# Those workflows can run at once, and both end here. So this pulls first, and if the other one pushes meanwhile it
# drops its own commit and builds again, rather than merging two versions of the same files.
#
#   riders/pipeline/publish.sh              from stored data only
#   riders/pipeline/publish.sh --rankings   ask DataRide for the headline riders' rankings first (once a day; about 80 seconds)
set -euo pipefail
cd "$(dirname "$0")/../.."

for try in 1 2 3; do
  git pull --quiet --rebase --autostash
  if [ "${1:-}" = "--rankings" ]; then
    uv run riders/pipeline/update.py || echo "::warning::The rankings couldn't be read; the stored ones are used"
  fi
  uv run riders/pipeline/update.py --offline
  git add public/riders riders/cache riders/state
  if git diff --cached --quiet; then
    echo "Rider pages: nothing changed"
    exit 0
  fi
  publish=false
  git diff --cached --quiet -- public/riders || publish=true
  git -c user.name="riders-bot" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
    commit --quiet -m "riders: data update $(date -u +%Y-%m-%d)"
  if git push --quiet; then
    if [ "$publish" = true ]; then echo "publish=true" >> "${GITHUB_OUTPUT:-/dev/stdout}"; fi
    exit 0
  fi
  echo "Something else was pushed first; building again (try $try)"
  git reset --quiet --keep HEAD~1  # --keep: never touches anything else not yet committed
done
echo "::error::The rider pages couldn't be pushed after 3 tries"
exit 1
