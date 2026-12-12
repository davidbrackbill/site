#!/bin/sh
set -e
VIMMER_REF=c9c4290e520e2d152bed5799337a90e9d18076a8
checkout=$(mktemp -d)
trap 'rm -rf "$checkout"' EXIT
git clone --quiet https://github.com/davidbrackbill/vimmer.git "$checkout"
git -C "$checkout" checkout --quiet "$VIMMER_REF"
(cd "$checkout" && bun install --frozen-lockfile && bun run web:build)
rm -rf dist/vimmer dist/vimmer-app
cp -R "$checkout/dist-web" dist/vimmer-app
sed 's|"\./|"/vimmer-app/|g' dist/vimmer-app/index.html > dist/vimmer.html
rm dist/vimmer-app/index.html
