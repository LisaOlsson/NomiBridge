#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"

rm -rf "$dist_root"
mkdir -p "$dist_root/server" "$dist_root/.openai"
# Embed only the revision of an identifiable clean checkout; an archive or dirty tree
# must not be presented as a verified Git revision.
revision=unknown
if root=$(git -C "$project_root" rev-parse --show-toplevel 2>/dev/null) && [[ "$root" == "$project_root" ]] &&
   status=$(git -C "$project_root" status --porcelain --untracked-files=normal 2>/dev/null) && [[ -z "$status" ]] &&
   head=$(git -C "$project_root" rev-parse --verify HEAD 2>/dev/null) && [[ "$head" =~ ^[0-9a-f]{40}$ ]]; then
  revision="$head"
fi
sed "s/const SOURCE_REVISION = 'unknown';/const SOURCE_REVISION = '$revision';/" \
  "$project_root/worker/index.js" > "$dist_root/server/index.js"
cp "$project_root/.openai/hosting.json" "$dist_root/.openai/hosting.json"

echo "Built $dist_root"
