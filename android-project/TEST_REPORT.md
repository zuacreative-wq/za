# Test Report — INFIN8 Terminal Hub

## 1. Root Cause of `"E: Unable to run native upstream apt update in browser preview."`

1. **Browser-preview guard (`src/lib/virtualFs.ts`)**: Web preview cannot execute native ARM64 ELF binaries.
2. **Real upstream hardcoded `PREFIX` incompatibility**: Official Termux ARM64 bootstrap binaries (`bootstrap-2026.02.12-r1+apt.android-7`, SHA-256 `ea2aeba8819e517db711f8c32369e89e7c52cee73e07930ff91185e1ab93f4f3`) hardcode `/data/data/com.termux/files/usr` (**31 bytes**) while this app uses `/data/data/com.infin8.termux/files/usr` (**38 bytes** — +7 bytes longer).

## 2. Actual `readelf` / `strings` / `sha256sum` Audit Evidence

### Bootstrap Archive (`bootstrap-aarch64.zip`, 30 MB)
| Artifact | ELF Interpreter | `DT_RUNPATH` | `/data/data/com.termux` hits |
| --- | --- | --- | --- |
| `bin/bash` | `/system/bin/linker64` | `/data/data/com.termux/files/usr/lib` | **13** |
| `bin/apt` | `/system/bin/linker64` | `/data/data/com.termux/files/usr/lib` | **1** (`RUNPATH`; links `libapt-pkg.so`) |
| `bin/dpkg` | `/system/bin/linker64` | `/data/data/com.termux/files/usr/lib` | **7** |
| `lib/libapt-pkg.so` | shared library | `/data/data/com.termux/files/usr/lib` | **27** |
| `bin/pkg` | shell script | n/a | Shebang `#!/data/data/com.termux/files/usr/bin/bash`; aborts if `id -u == 0` |
| `etc/apt/sources.list` | config | n/a | `https://packages-cf.termux.dev/apt/termux-main/` |
| `etc/tls/cert.pem` | CA bundle | n/a | 225,076 bytes present |

### Bundled ARM64 `proot` Binaries (`app/src/main/jniLibs/arm64-v8a/`)
| File | Source Package (`.deb` SHA-256 verified) | File SHA-256 | `PT_LOAD` Align |
| --- | --- | --- | --- |
| `libproot.so` | `proot_5.1.107.105_aarch64.deb` (`da329490...1439`) | `cc40ca2e...6826` | `0x4000` (16 KB) |
| `libproot-loader.so` | `proot_5.1.107.105_aarch64.deb` | `1da54355...09b5` | `0x4000` (16 KB) |
| `libandroid-shmem.so` | `libandroid-shmem_0.7_aarch64.deb` (`0da3a24d...7ff6`) | `84475798...e731` | `0x4000` (16 KB) |
| `libtalloc.so` | `libtalloc_2.6.0_aarch64.deb` (`9e1a28cc...753d`) | `71983028...6cb5` | `0x4000` (16 KB) |

Licenses bundled under `licenses/` and `app/src/main/assets/licenses/`: `GPL-2.0.txt`, `GPL-3.0.txt`, `BSD-3-Clause-libandroid-shmem.txt`.

## 3. Verification Tier Separation

| Tier | Status | Evidence / Remaining Work |
| --- | --- | --- |
| **Linux binary audit (`readelf` / `strings` / `sha256sum`)** | Verified | Bootstrap archive & all 3 `proot` `.deb` packages downloaded, SHA-256 verified, and audited directly |
| **Browser preview (`localhost:3000`)** | Verified | Inline single-echo prompt, extra keys, drawer, diagnostics, lossless `.so` ZIP export, unit tests (cannot run native ARM64 binaries) |
| **GitHub Actions APK build** | Pending | Workflow fixed to gate signed release builds on step outputs, link `libinfin8_pty.so` with 16 KB (`0x4000`) alignment, verify `unzip -t`, `aapt2` (`com.infin8.termux`), all 5 ARM64 `.so` libs, 3 license assets, `apksigner`, and emit `.sha256` checksums — push to GitHub to run |
| **Android emulator** | Not run | No JDK, Android SDK/NDK, or emulator exists in this web container |
| **Physical Samsung Galaxy A07 (Android 17, ARM64)** | Pending | Follow the step-by-step test procedure in `PREFIX_ARCHITECTURE.md` section 4 (`id -u != 0`, `pkg update`, `pkg install`, `pkg remove`, persistence check) |
