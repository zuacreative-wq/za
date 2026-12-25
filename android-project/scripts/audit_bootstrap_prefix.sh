#!/usr/bin/env bash
# Reproducible ELF & prefix audit for official upstream Termux bootstrap-aarch64.zip.
# Usage: ./scripts/audit_bootstrap_prefix.sh /path/to/bootstrap-aarch64.zip
set -euo pipefail

ARCHIVE="${1:-}"
if [ -z "$ARCHIVE" ] || [ ! -f "$ARCHIVE" ]; then
  echo "Usage: $0 /path/to/bootstrap-aarch64.zip" >&2
  exit 1
fi

WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

echo "=== SHA-256 ==="
sha256sum "$ARCHIVE"

unzip -q -o "$ARCHIVE" -d "$WORKDIR" \
  bin/bash bin/apt bin/dpkg bin/pkg bin/termux-setup-package-manager \
  "lib/libapt-pkg*" "etc/apt/*" "etc/tls/*" || true

for bin in "$WORKDIR/bin/bash" "$WORKDIR/bin/apt" "$WORKDIR/bin/dpkg" "$WORKDIR/lib/libapt-pkg.so"; do
  if [ -f "$bin" ]; then
    echo "=== $bin ==="
    readelf -l "$bin" | grep -i "interpreter" || true
    readelf -d "$bin" | grep -E "NEEDED|RPATH|RUNPATH" || true
    count=$(strings "$bin" | grep -c "/data/data/com.termux" || true)
    echo "Hardcoded /data/data/com.termux occurrences: $count"
  fi
done

if [ -f "$WORKDIR/bin/pkg" ]; then
  echo "=== bin/pkg shebang ==="
  head -n 3 "$WORKDIR/bin/pkg"
  echo "Hardcoded /data/data/com.termux lines in bin/pkg: $(grep -c '/data/data/com.termux' "$WORKDIR/bin/pkg" || true)"
fi

UPSTREAM_LEN=$(printf '/data/data/com.termux/files/usr' | wc -c)
CUSTOM_LEN=$(printf '/data/data/com.infin8.termux/files/usr' | wc -c)
echo "=== Prefix Byte Lengths ==="
echo "upstream (/data/data/com.termux/files/usr):        $UPSTREAM_LEN bytes"
echo "custom   (/data/data/com.infin8.termux/files/usr): $CUSTOM_LEN bytes"
if [ "$UPSTREAM_LEN" != "$CUSTOM_LEN" ]; then
  echo "WARNING: Length mismatch (+$((CUSTOM_LEN - UPSTREAM_LEN)) bytes). In-place ELF string replacement is UNSAFE."
fi
