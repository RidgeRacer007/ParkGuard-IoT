#!/usr/bin/env bash
set -euo pipefail

ALIAS="${1:-local}"
ENDPOINT="${RUSTFS_ENDPOINT:-http://127.0.0.1:9000}"
ROOT_USER="${RUSTFS_ACCESS_KEY:-parkguardadmin}"
ROOT_PASS="${RUSTFS_SECRET_KEY:-parkguardadmin123}"
BUCKET="${S3_BUCKET:-parkguard-bay-snapshots}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

mcli alias set "$ALIAS" "$ENDPOINT" "$ROOT_USER" "$ROOT_PASS" >/dev/null
mcli mb --ignore-existing "$ALIAS/$BUCKET" >/dev/null

# Least-privilege ParkGuard IAM users
mcli admin user add "$ALIAS" parkguard-api "${PARKGUARD_S3_API_SECRET:-ParkGuardApi#2026}" >/dev/null 2>&1 || true
mcli admin user add "$ALIAS" watchman-viewer "${PARKGUARD_S3_WATCHMAN_SECRET:-Watchman#2026}" >/dev/null 2>&1 || true
mcli admin user add "$ALIAS" manager-admin "${PARKGUARD_S3_MANAGER_SECRET:-ManagerAdmin#2026}" >/dev/null 2>&1 || true

# IAM policies per role
mcli admin policy attach "$ALIAS" readwrite --user parkguard-api >/dev/null 2>&1 || true
mcli admin policy attach "$ALIAS" readonly --user watchman-viewer >/dev/null 2>&1 || true
mcli admin policy attach "$ALIAS" consoleAdmin --user manager-admin >/dev/null 2>&1 || true

# User Groups for operational RBAC
mcli admin group add "$ALIAS" parkguard-services parkguard-api >/dev/null 2>&1 || true
mcli admin group add "$ALIAS" parkguard-viewers watchman-viewer >/dev/null 2>&1 || true
mcli admin group add "$ALIAS" parkguard-operators parkguard-api watchman-viewer manager-admin >/dev/null 2>&1 || true

mcli admin policy attach "$ALIAS" readwrite --group parkguard-services >/dev/null 2>&1 || true
mcli admin policy attach "$ALIAS" readonly --group parkguard-viewers >/dev/null 2>&1 || true
mcli admin policy attach "$ALIAS" readwrite --group parkguard-operators >/dev/null 2>&1 || true

if [[ -f "$SCRIPT_DIR/cors.xml" ]]; then
  mcli cors set "$ALIAS/$BUCKET" "$SCRIPT_DIR/cors.xml" >/dev/null 2>&1 || true
fi

echo "=== RustFS Users ==="
mcli admin user ls "$ALIAS"
echo "=== RustFS User Groups ==="
mcli admin group ls "$ALIAS"
