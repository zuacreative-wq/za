# Third-Party Notices

## Termux Project (Runtime Bootstrap)
- Project: https://github.com/termux/termux-app
- Bootstrap packages: https://github.com/termux/termux-packages
- License: GNU General Public License v3.0 (GPL-3.0)
- Notice: INFIN8 Terminal Hub uses a distinct application ID (`com.infin8.termux`) and installs legitimate upstream Termux ARM64 bootstrap archives (`bootstrap-2026.02.12-r1+apt.android-7`, SHA-256 `ea2aeba8819e517db711f8c32369e89e7c52cee73e07930ff91185e1ab93f4f3`) directly from official GitHub Releases at runtime.

## Bundled ARM64 Prefix Isolation Binaries (`app/src/main/jniLibs/arm64-v8a/`)
All four binaries are extracted unmodified from official Termux `termux-main` ARM64 `.deb` packages (`https://packages-cf.termux.dev/apt/termux-main/`). Exact SHA-256 checksums are pinned in `app/src/main/jniLibs/arm64-v8a/PROOT_CHECKSUMS.sha256` and reproducible via `scripts/fetch_proot_arm64.sh`:

1. **`proot` 5.1.107.105** (`libproot.so`, `libproot-loader.so`)
   - Source: https://github.com/termux/proot/archive/v5.1.107.105.zip
   - `.deb` SHA-256: `da329490a50b9708d3be17357013cb3cd1c20b84c1849b51d437cb19ea2b1439`
   - License: GNU General Public License v2.0 (`licenses/GPL-2.0.txt`, `app/src/main/assets/licenses/GPL-2.0.txt`)
   - `libproot.so` SHA-256: `cc40ca2e090178eee6a5a2fa59105cf394e8c83230315abc8aa2aacc56136826`
   - `libproot-loader.so` SHA-256: `1da54355333cca3fb6ee10e3b82a24df24fb230c99241ce83809bf9e240609b5`
   - Note: `libexec/proot/loader32` (32-bit ARM EABI5) is intentionally excluded because this app targets `arm64-v8a` only.

2. **`libtalloc` 2.6.0** (`libtalloc.so`, unmodified `libtalloc.so.2.6.0`)
   - Source: https://talloc.samba.org/talloc/doc/html/index.html
   - `.deb` SHA-256: `9e1a28ccd53d96cf3f45ee51275f006f642cada4ee551dc38a1a96d4978d753d`
   - License: GNU General Public License v3.0 notice per Termux packaging (`licenses/GPL-3.0.txt`, `app/src/main/assets/licenses/GPL-3.0.txt`)
   - `libtalloc.so` SHA-256: `71983028b0c38e5e3efe635a3c249724d6af73dfee7c40731430b397599e6cb5`

3. **`libandroid-shmem` 0.7** (`libandroid-shmem.so`)
   - Source: https://github.com/termux/libandroid-shmem
   - `.deb` SHA-256: `0da3a24d558b93c92bcf8d611e0826a99ff96e396b148e6cdf33b47c47c57ff6`
   - License: BSD 3-Clause (`licenses/BSD-3-Clause-libandroid-shmem.txt`, `app/src/main/assets/licenses/BSD-3-Clause-libandroid-shmem.txt`)
   - `libandroid-shmem.so` SHA-256: `84475798e07c8174dbbfaec70a827fdb02f19ffa69a589380c13e7507fd0e731`

## AndroidX / Jetpack Compose / Kotlin Coroutines
- License: Apache License 2.0
