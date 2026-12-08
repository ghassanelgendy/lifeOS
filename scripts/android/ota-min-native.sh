#!/usr/bin/env bash
# Prints the oldest app version whose native code can run the current web bundle: the higher of
# scripts/ota-native-floor and the first release containing the latest change to the Android
# project, the Capacitor config or the native plugins. Needs the full git history and tags.
set -euo pipefail
cd "$(dirname "$0")/../.."

files=$(git log -1 --format=%H -- android capacitor.config.json)
plugins=$(git log -1 --format=%H -G'"@(capacitor|capgo|capawesome)[^/"]*/' -- package.json)
latest=$(git rev-list --no-walk --topo-order $files $plugins | head -n1)
tag=$(git tag --contains "$latest" --list 'v*' --sort=v:refname | head -n1)

# Native changes that are not in any release yet need the version being built now.
if [ -n "$tag" ]; then
  detected="${tag#v}"
else
  detected=$(node -p "require('./package.json').version")
fi

floor=$(tr -d '[:space:]' < scripts/ota-native-floor)
node -e '
  const parse = (v) => {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v.trim());
    if (!m) throw new Error(`Invalid semver: ${v}`);
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const [a, b] = process.argv.slice(1);
  const pa = parse(a), pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) { console.log(pa[i] > pb[i] ? a : b); process.exit(0); }
  }
  console.log(a);
' "$detected" "$floor"
