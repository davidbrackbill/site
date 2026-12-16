#!/bin/sh
set -e
VIMMER_REF=0a49793fa3ec74a1f5917e580c5db662dbfbed69
checkout=$(mktemp -d)
trap 'rm -rf "$checkout"' EXIT
git clone --quiet https://github.com/davidbrackbill/vimmer.git "$checkout"
git -C "$checkout" checkout --quiet "$VIMMER_REF"
(cd "$checkout" && bun install --frozen-lockfile && bun run web:build)
rm -rf dist/vimmer dist/vimmer-app
cp -R "$checkout/dist-web" dist/vimmer-app
sed 's|"\./|"/vimmer-app/|g' dist/vimmer-app/index.html > dist/vimmer.html
rm dist/vimmer-app/index.html
