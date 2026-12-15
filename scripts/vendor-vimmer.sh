#!/bin/sh
set -e
VIMMER_REF=bcec8cc4f1405363e20a92e28480a8c3620efd97
checkout=$(mktemp -d)
trap 'rm -rf "$checkout"' EXIT
git clone --quiet https://github.com/davidbrackbill/vimmer.git "$checkout"
git -C "$checkout" checkout --quiet "$VIMMER_REF"
(cd "$checkout" && bun install --frozen-lockfile && bun run web:build)
rm -rf dist/vimmer dist/vimmer-app
cp -R "$checkout/dist-web" dist/vimmer-app
sed 's|"\./|"/vimmer-app/|g' dist/vimmer-app/index.html > dist/vimmer.html
rm dist/vimmer-app/index.html
