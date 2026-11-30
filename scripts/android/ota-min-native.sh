#!/usr/bin/env bash
# Prints the oldest app version whose native code can run the current web bundle: the first release
# containing the latest change to the Android project, the Capacitor config or the native plugins.
# Needs the full git history and tags.
set -euo pipefail
cd "$(dirname "$0")/../.."

files=$(git log -1 --format=%H -- android capacitor.config.json)
plugins=$(git log -1 --format=%H -G'"@(capacitor|capgo|capawesome)[^/"]*/' -- package.json)
latest=$(git rev-list --no-walk --topo-order $files $plugins | head -n1)
tag=$(git tag --contains "$latest" --list 'v*' --sort=v:refname | head -n1)

# Native changes that are not in any release yet need the version being built now.
if [ -n "$tag" ]; then echo "${tag#v}"; else node -p "require('./package.json').version"; fi
