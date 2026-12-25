#!/usr/bin/env bash
set -euo pipefail

# Reproducibly fetch, SHA-256 verify, and extract the official Termux ARM64
# proot, libtalloc, and libandroid-shmem packages into jniLibs/arm64-v8a/.
#
# Does NOT modify ELF strings or patch PT_LOAD alignment. All 4 ELFs retain
# their upstream 16 KB (0x4000) page alignment for Android 15-17 compatibility.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_DIR="$PROJECT_ROOT/app/src/main/jniLibs/arm64-v8a"
LIC_DIR="$PROJECT_ROOT/licenses"
ASSETS_LIC_DIR="$PROJECT_ROOT/app/src/main/assets/licenses"
REPO_BASE="https://packages-cf.termux.dev/apt/termux-main"

PROOT_DEB="pool/main/p/proot/proot_5.1.107.105_aarch64.deb"
PROOT_SHA256="da329490a50b9708d3be17357013cb3cd1c20b84c1849b51d437cb19ea2b1439"

TALLOC_DEB="pool/main/libt/libtalloc/libtalloc_2.6.0_aarch64.deb"
TALLOC_SHA256="9e1a28ccd53d96cf3f45ee51275f006f642cada4ee551dc38a1a96d4978d753d"

SHMEM_DEB="pool/main/liba/libandroid-shmem/libandroid-shmem_0.7_aarch64.deb"
SHMEM_SHA256="0da3a24d558b93c92bcf8d611e0826a99ff96e396b148e6cdf33b47c47c57ff6"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

download_and_verify() {
  local rel="$1"
  local expected="$2"
  local dest="$3"
  echo "Downloading $rel ..."
  curl -fsSL "$REPO_BASE/$rel" -o "$dest"
  echo "$expected  $dest" | sha256sum -c -
}

download_and_verify "$PROOT_DEB" "$PROOT_SHA256" "$TMP/proot.deb"
download_and_verify "$TALLOC_DEB" "$TALLOC_SHA256" "$TMP/libtalloc.deb"
download_and_verify "$SHMEM_DEB" "$SHMEM_SHA256" "$TMP/libandroid-shmem.deb"

mkdir -p "$TMP/x" "$OUT_DIR" "$LIC_DIR" "$ASSETS_LIC_DIR"
dpkg-deb -x "$TMP/proot.deb" "$TMP/x"
dpkg-deb -x "$TMP/libtalloc.deb" "$TMP/x"
dpkg-deb -x "$TMP/libandroid-shmem.deb" "$TMP/x"

USR="$TMP/x/data/data/com.termux/files/usr"
cp "$USR/bin/proot" "$OUT_DIR/libproot.so"
cp "$USR/libexec/proot/loader" "$OUT_DIR/libproot-loader.so"
cp "$USR/lib/libandroid-shmem.so" "$OUT_DIR/libandroid-shmem.so"
cp "$USR/lib/libtalloc.so.2.6.0" "$OUT_DIR/libtalloc.so"
chmod 0644 "$OUT_DIR"/*.so

curl -fsSL "https://raw.githubusercontent.com/termux/termux-packages/master/packages/termux-licenses/LICENSES/GPL-2.0.txt" -o "$LIC_DIR/GPL-2.0.txt"
curl -fsSL "https://raw.githubusercontent.com/termux/termux-packages/master/packages/termux-licenses/LICENSES/GPL-3.0.txt" -o "$LIC_DIR/GPL-3.0.txt"
cp "$USR/share/doc/libandroid-shmem/copyright" "$LIC_DIR/BSD-3-Clause-libandroid-shmem.txt"
cp "$LIC_DIR"/*.txt "$ASSETS_LIC_DIR/"
chmod 0644 "$LIC_DIR"/*.txt "$ASSETS_LIC_DIR"/*.txt

(cd "$OUT_DIR" && sha256sum libproot.so libproot-loader.so libandroid-shmem.so libtalloc.so > PROOT_CHECKSUMS.sha256)

echo "=== 16 KB (0x4000) PT_LOAD alignment check ==="
for lib in libproot.so libproot-loader.so libandroid-shmem.so libtalloc.so; do
  echo "--- $lib ---"
  readelf -l "$OUT_DIR/$lib" | awk '/LOAD/{getline nextline; print $0 " | " nextline}'
done

echo "Done. Updated $OUT_DIR and license notices."
