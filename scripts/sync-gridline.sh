#!/usr/bin/env bash
# Copy the Gridline design system's built files into vendor/gridline/.
#
#   scripts/sync-gridline.sh               # from ../gridline if it exists, else a fresh clone
#   scripts/sync-gridline.sh path/to/gridline
#
# Only built output is copied (dist, tokens/build, fonts, icons, logo). Gridline's source,
# docs and site stay in its own private repo.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
src="${1:-$here/../gridline}"
tmp=""
if [ ! -f "$src/dist/gridline.js" ]; then
  tmp="$(mktemp -d)"
  echo "No Gridline checkout at $src; cloning j-harg/gridline"
  gh repo clone j-harg/gridline "$tmp/gridline" -- -q --depth 1
  src="$tmp/gridline"
fi

out="$here/vendor/gridline"
rm -rf "$out"
mkdir -p "$out/dist" "$out/tokens/build" "$out/assets"
cp "$src"/dist/gridline.{js,css,d.ts} "$out/dist/"
# from Gridline's TypeScript build on: the declarations gridline.d.ts points to, and the ES modules per entry point
[ -d "$src/dist/types" ] && cp -R "$src/dist/types" "$out/dist/"
[ -d "$src/dist/esm" ] && cp -R "$src/dist/esm" "$out/dist/"
cp "$src"/tokens/build/tokens.css "$out/tokens/build/"
cp -R "$src"/assets/fonts "$src"/assets/icons "$out/assets/"
[ -d "$src/assets/logo" ] && cp -R "$src/assets/logo" "$out/assets/"

version="$(node -p "require('$src/package.json').version")"
commit="$(git -C "$src" rev-parse --short HEAD 2>/dev/null || echo unknown)"
# a local checkout with uncommitted changes isn't what a fresh clone would give
if [ -n "$(git -C "$src" status --porcelain 2>/dev/null)" ]; then commit="$commit + uncommitted changes"; fi
printf "gridline %s (%s), synced %s\n" "$version" "$commit" "$(date -u +%Y-%m-%d)" > "$out/VERSION"
cat "$out/VERSION"

[ -n "$tmp" ] && rm -rf "$tmp"
exit 0
