#!/usr/bin/env bash
# Đưa gói lên VPS và cài: bash deploy/upload-bundle.sh [đường-dẫn-gói.tar.gz]
# Không chỉ gói → dùng gói mới nhất trong D:/VideWeb02/backup/payroll
set -euo pipefail
OUT=${BUNDLE_DIR:-/d/VideWeb02/backup/payroll}
B=${1:-$(ls -1t "$OUT"/payroll-bundle-*.tar.gz | head -1)}
HOST=${VPS_HOST:-root@42.96.2.64}
O=(-i "$HOME/.ssh/payroll_deploy" -o UserKnownHostsFile="$HOME/.ssh/payroll_known_hosts")
echo ">> Gói: $B → $HOST:/opt/payroll"
scp "${O[@]}" "$B" "$HOST:/tmp/payroll-bundle.tar.gz"
ssh "${O[@]}" "$HOST" 'set -e; mkdir -p /opt && tar -xzf /tmp/payroll-bundle.tar.gz -C /opt && rm /tmp/payroll-bundle.tar.gz && bash /opt/payroll/setup-server.sh'
