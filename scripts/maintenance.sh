#!/bin/sh
# Run from a scheduler. No deployment credentials or private exports required.
set -eu
cd "$(dirname "$0")/.."
mkdir -p private
status=0
npm run check > private/health-check.log 2>&1 || { cat private/health-check.log; status=1; }
if [ "$(date -u +%d)" -le 7 ] || [ "${1:-}" = links ]; then
  npm run links
  python -c 'import json,sys; rows=json.load(open("private/links.json")); failures=[x["url"] for x in rows if x.get("result") in ("broken","incorrect destination","temporarily unavailable")]; print("Check these destinations",failures); sys.exit(bool(failures))' || status=1
fi
if [ -f private/ordering.xlsx ]; then
  npm run import -- private/ordering.xlsx --audit || status=1
  npm run test:workbook || status=1
  npm run scorecard || status=1
fi
if [ -n "${TEST_URL:-}" ]; then
  npm run smoke || status=1
  AUDIT_NAME=scheduled-http npm run test:routes || status=1
fi
exit "$status"
