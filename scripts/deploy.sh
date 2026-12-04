#!/usr/bin/env bash
# Deploy dist/ to five Cloudflare Pages projects (classic Pages, which reads _headers).
set -euo pipefail
cd "$(dirname "$0")/.."
WRANGLER="${WRANGLER:-npx wrangler}"
for pair in front:haqdaar pension:haqdaar-pension kisan:haqdaar-kisan health:haqdaar-health finance:haqdaar-finance; do
  $WRANGLER pages deploy "dist/${pair%%:*}" --project-name "${pair##*:}" --branch main --commit-dirty=true --force
done
