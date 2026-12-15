#!/bin/sh
# Run from a scheduler. No deployment credentials or private exports required.
set -eu
cd "$(dirname "$0")/.."
mkdir -p private
npm run check > private/health-check.log 2>&1 || { cat private/health-check.log; exit 1; }
if [ "$(date -u +%d)" -le 7 ] || [ "${1:-}" = links ]; then
  npm run links
  python -c 'import json,sys; rows=json.load(open("private/links.json")); failures=[x["url"] for x in rows if x.get("result") in ("broken","incorrect destination","temporarily unavailable")]; print("Check these destinations",failures); sys.exit(bool(failures))'
fi
