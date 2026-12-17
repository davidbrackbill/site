#!/bin/sh
set -e
(cd vimmer && bun install --frozen-lockfile && bun run web:build)
rm -rf dist/vimmer dist/vimmer-app
cp -R vimmer/dist-web dist/vimmer-app
sed 's|"\./|"/vimmer-app/|g' dist/vimmer-app/index.html > dist/vimmer.html
rm dist/vimmer-app/index.html
