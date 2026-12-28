#!/usr/bin/env bash
# Keeps every inlayer package on one version. `check` (the default) exits 1 when the npm, pub and
# Maven versions differ; `sync` writes the @inlayer/web version into pubspec.yaml,
# gradle.properties and the KMP README's setup snippet, and renames a leading `## Unreleased` in
# the Flutter CHANGELOG to that version (or adds a "no changes" entry when there is none)
# (the Version Packages PR runs it after `changeset version`).
set -euo pipefail
cd "$(dirname "$0")/.."

pubspec=packages/flutter/pubspec.yaml
gradle=packages/kmp/gradle.properties
changelog=packages/flutter/CHANGELOG.md
kmpreadme=packages/kmp/README.md
web=$(node -p "require('./packages/web/package.json').version")

case "${1:-check}" in
  sync)
    sed -i.bak "s/^version: .*/version: $web/" "$pubspec"
    sed -i.bak "s/^VERSION_NAME=.*/VERSION_NAME=$web/" "$gradle"
    sed -i.bak "1s/^## Unreleased$/## $web/" "$changelog"
    # pub.dev refuses a version its CHANGELOG doesn't mention, so a release with no Flutter changes gets a line.
    if ! grep -q "^## $web\$" "$changelog"; then
      printf '## %s\n\n- No Flutter changes; released to match @inlayer/web %s.\n\n' "$web" "$web" | cat - "$changelog" > "$changelog.new"
      mv "$changelog.new" "$changelog"
    fi
    sed -i.bak "s|dev.axonpack:inlayer:[^\"]*\"|dev.axonpack:inlayer:$web\"|" "$kmpreadme"
    rm "$pubspec.bak" "$gradle.bak" "$changelog.bak" "$kmpreadme.bak"
    ;;
  check)
    versions="packages/web/package.json $web
packages/react-native/package.json $(node -p "require('./packages/react-native/package.json').version")
$pubspec $(sed -n 's/^version: //p' "$pubspec")
$gradle $(sed -n 's/^VERSION_NAME=//p' "$gradle")"
    if [ "$(cut -d' ' -f2 <<<"$versions" | sort -u | wc -l)" -ne 1 ]; then
      echo "The packages must share one version:" >&2
      echo "$versions" >&2
      exit 1
    fi
    ;;
  *)
    echo "Usage: scripts/versions.sh [check|sync]" >&2
    exit 2
    ;;
esac
