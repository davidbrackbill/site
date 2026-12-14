#!/bin/sh
set -e
VIMMER_REF=015f8febaed4ddcd15606f7c993a81af585e2900
checkout=$(mktemp -d)
trap 'rm -rf "$checkout"' EXIT
git clone --quiet https://github.com/davidbrackbill/vimmer.git "$checkout"
git -C "$checkout" checkout --quiet "$VIMMER_REF"
(cd "$checkout" && bun install --frozen-lockfile && bun run web:build)
rm -rf dist/vimmer dist/vimmer-app
cp -R "$checkout/dist-web" dist/vimmer-app
sed 's|"\./|"/vimmer-app/|g' dist/vimmer-app/index.html > dist/vimmer.html
rm dist/vimmer-app/index.html
