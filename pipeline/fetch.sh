#!/usr/bin/env bash
# Download the pinned source data into .cache/ (a few hundred MB, git-ignored).
set -euo pipefail
export MSYS2_ARG_CONV_EXCL='*'  # Git Bash on Windows would rewrite the /patterns below as C:/ paths
cd "$(dirname "$0")/.."; mkdir -p .cache; cd .cache
sparse() { # dir url commit pattern...
  local dir=$1 url=$2 sha=$3; shift 3
  [ -f "$dir/.done-$sha" ] && return
  rm -rf "$dir"; git init -q "$dir"
  git -C "$dir" remote add origin "$url"
  git -C "$dir" config remote.origin.promisor true
  git -C "$dir" config remote.origin.partialclonefilter blob:none
  git -C "$dir" sparse-checkout set --no-cone "$@"
  git -C "$dir" fetch -q --depth 1 --filter=blob:none origin "$sha"
  git -C "$dir" checkout -q FETCH_HEAD
  touch "$dir/.done-$sha"
}
# No licence found upstream: see DATA.md before publishing anything made from this.
sparse atlas https://github.com/djlorenz/djlorenz.github.io.git afb94a2627325fc0915b66240050d67b95d12a74 '/astronomy/binary_tiles/2025/'
sparse naturalearth https://github.com/nvkelso/natural-earth-vector.git ca96624a56bd078437bca8184e78163e5039ad19 \
  /geojson/ne_10m_{land,lakes,roads,admin_0_boundary_lines_land,admin_1_states_provinces_lines}.geojson
echo "Sources ready in .cache/"
