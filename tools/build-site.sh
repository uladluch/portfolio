#!/usr/bin/env bash
# Assembles luch.dev into _site/: the static files at the repository root, assets/,
# generated case study pages and the Antigravity Android App Links file.
set -euo pipefail
cd "$(dirname "$0")/.."

# Only what is committed goes out: a draft or an unreleased picture lying in the
# folder must not turn up on luch.dev with the next deploy.
loose=$(git status --porcelain --untracked-files=all -- \
  ':(glob)*.html' ':(glob)*.css' ':(glob)*.js' ':(glob)*.svg' ':(glob)*.html.md' \
  llms.txt robots.txt sitemap.xml assets portfolio tools/assetlinks.json tools/video-ranges.js \
  | grep -v '\.DS_Store$' || true)
if [ -n "$loose" ]; then
  printf 'Not committed, so not built (commit it or move it away):\n%s\n' "$loose" >&2
  exit 1
fi

rm -rf _site
mkdir -p _site/.well-known
find . -maxdepth 1 -type f \
  \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' \
     -o -name '*.html.md' -o -name 'llms.txt' -o -name 'robots.txt' -o -name 'sitemap.xml' \) \
  -exec cp {} _site/ \;
cp -R assets _site/assets
find _site -name .DS_Store -delete
# Generated case study pages (committed output of tools/build.js)
[ -d portfolio ] && cp -R portfolio _site/portfolio || true

# Exact reviewed copy of TPAppsorg/antigravity_mobile/AntigravityAndroid/play/assetlinks.json:
# the Android app dev.luch.antigravity verifies its links by it, so a changed file fails here.
cp tools/assetlinks.json _site/.well-known/assetlinks.json
echo "c544206400634e97ef3c2176f0b846faa06670a09d3a6791a3084b064910b78f  _site/.well-known/assetlinks.json" | shasum -a 256 --check --strict
