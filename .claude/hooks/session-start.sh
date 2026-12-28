#!/bin/bash
# يثبّت أدوات الفحص في جلسات Claude السحابية فقط. الموقع نفسه لا يحتاج تثبيتاً.
set -euo pipefail
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then exit 0; fi
cd "${CLAUDE_PROJECT_DIR:-.}"

# يُعاد التثبيت فقط إن تغيّر أحد هذه الملفات منذ آخر تثبيت ناجح.
hashes=node_modules/.session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  npm install --no-audit --no-fund --loglevel=error
  sha256sum .claude/hooks/session-start.sh package.json package-lock.json > "$hashes" || rm -f "$hashes"
fi
