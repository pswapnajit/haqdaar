#!/usr/bin/env bash
# Build the four desks and the Haqdaar front into dist/.
#   bash scripts/build.sh           # for https://haqdaar*.pages.dev
#   bash scripts/build.sh --local   # front calls the desks on localhost:8081-8084
set -euo pipefail
cd "$(dirname "$0")/.."
ROUTER="${HAQDAAR_ROUTER:-https://haqdaar-llm.alibi-line.workers.dev/v1}"
for d in pension kisan health finance; do
  node kit/make_desk.mjs "desks/$d/desk.json" --out "dist/$d" --router "$ROUTER"
done
node kit/make_front.mjs --out dist/front --router "$ROUTER" "$@"
