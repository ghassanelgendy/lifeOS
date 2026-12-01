// Writes latest.json, the manifest installed desktop apps read to find updates.
// Usage: node scripts/desktop-update-manifest.mjs <dir with packages and .sig files> <tag>
import fs from 'node:fs';
import path from 'node:path';

const [dir, tag] = process.argv.slice(2);
if (!dir || !tag) {
  console.error('Usage: node scripts/desktop-update-manifest.mjs <dir> <tag>');
  process.exit(1);
}

const REPO = process.env.GITHUB_REPOSITORY || 'ghassanelgendy/lifeOS';

// An app updates with the same kind of package it was installed from. The plain `os-arch`
// entry is the fallback for an app that cannot tell which one that was.
const TARGETS = [
  { suffix: '.AppImage', keys: ['linux-x86_64-appimage', 'linux-x86_64'] },
  { suffix: '.deb', keys: ['linux-x86_64-deb'] },
  { suffix: '-setup.exe', keys: ['windows-x86_64-nsis', 'windows-x86_64'] },
  { suffix: '.msi', keys: ['windows-x86_64-msi'] },
];

const files = fs.readdirSync(dir);
const platforms = {};
for (const { suffix, keys } of TARGETS) {
  const file = files.find((f) => f.endsWith(suffix));
  if (!file || !files.includes(`${file}.sig`)) {
    console.error(`Missing ${suffix} package or its signature in ${dir}`);
    process.exit(1);
  }
  const entry = {
    signature: fs.readFileSync(path.join(dir, `${file}.sig`), 'utf8').trim(),
    url: `https://github.com/${REPO}/releases/download/${tag}/${encodeURIComponent(file)}`,
  };
  for (const key of keys) platforms[key] = entry;
}

const manifest = { version: tag.replace(/^v/, ''), pub_date: new Date().toISOString(), platforms };
fs.writeFileSync('latest.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote latest.json for ${manifest.version}: ${Object.keys(platforms).join(', ')}`);
