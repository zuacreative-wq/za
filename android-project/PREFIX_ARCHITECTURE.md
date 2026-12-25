# Custom PREFIX Architecture & Option B (`proot`) Implementation — INFIN8 Terminal Hub

## 1. Root Cause of `"E: Unable to run native upstream apt update in browser preview."`

Two distinct causes combine to produce this behavior:
1. **Browser-preview guard (`src/lib/virtualFs.ts`)**: The web preview cannot execute native ARM64 Android ELF binaries (`apt`, `dpkg`, `bash`, `proot`).
2. **Real upstream hardcoded `PREFIX` incompatibility**: Official Termux ARM64 packages hardcode `/data/data/com.termux/files/usr` (**31 bytes**) while this app uses `/data/data/com.infin8.termux/files/usr` (**38 bytes** — +7 bytes longer). Config files alone cannot rewrite compiled `DT_RUNPATH`, `.rodata` strings, or script shebangs, and in-place string patching would corrupt ELF layouts.

## 2. Bundled ARM64 `proot` Binaries (Unmodified, 16 KB `0x4000` Page-Aligned)

Extracted verbatim from official `https://packages-cf.termux.dev/apt/termux-main/` `.deb` archives (reproducible via `scripts/fetch_proot_arm64.sh`):

| APK Path (`jniLibs/arm64-v8a/`) | Upstream Package | File SHA-256 | `PT_LOAD` Align | `DT_NEEDED` | License Asset |
| --- | --- | --- | --- | --- | --- |
| `libproot.so` | `proot` 5.1.107.105 (`bin/proot`) | `cc40ca2e...6826` | `0x4000` (16 KB) | `libtalloc.so.2`, `libandroid-shmem.so`, `libc.so` | `GPL-2.0.txt` |
| `libproot-loader.so` | `proot` 5.1.107.105 (`libexec/proot/loader`) | `1da54355...09b5` | `0x4000` (16 KB) | static ELF (`aarch64`) | `GPL-2.0.txt` |
| `libandroid-shmem.so` | `libandroid-shmem` 0.7 | `84475798...e731` | `0x4000` (16 KB) | `liblog.so`, `libc.so` | `BSD-3-Clause-libandroid-shmem.txt` |
| `libtalloc.so` | `libtalloc` 2.6.0 (`libtalloc.so.2.6.0`) | `71983028...6cb5` | `0x4000` (16 KB) | `libc.so` (`SONAME: libtalloc.so.2`) | `GPL-3.0.txt` |

### Critical Engineering Fixes Applied to `PrefixIsolationManager.kt`
1. **Removed `-0` (fake root)**: Official `termux/termux-tools/scripts/pkg.in` checks `if [[ "$(id -u)" == "0" ]]` and immediately aborts with `Error: Cannot run 'pkg' command as root`. Preserving the non-root app UID allows `pkg` and `apt` to execute properly.
2. **Runtime `libtalloc.so.2` symlink (zero ELF mutation)**: Android Gradle Plugin drops versioned filenames that do not end in `.so` inside `jniLibs/`. `libtalloc.so.2.6.0` is packaged unmodified as `libtalloc.so`; at runtime, `PrefixIsolationManager` maintains `filesDir/proot-lib/libtalloc.so.2 -> nativeLibraryDir/libtalloc.so` and passes `LD_LIBRARY_PATH=${prootLibDir}:${nativeLibraryDir}` to `proot` startup only.
3. **Host vs. guest `LD_LIBRARY_PATH` separation**: Inside `proot`, `/data/data/com.termux/files/usr/bin/env` clears `PROOT_LOADER`, `PROOT_LOADER_32`, `PROOT_TMP_DIR`, and `LD_PRELOAD`, and resets `LD_LIBRARY_PATH=/data/data/com.termux/files/usr/lib` before `exec`ing the shell so guest tools (`apt`, `dpkg`, installed packages) never load host libs.
4. **Host `chdir()` fix in `TermuxShellResolver.kt`**: `termux_pty.c` calls `chdir(cwd)` before `execve(libproot.so)`. `workingDir` now stays on real host `home` while `proot -w /data/data/com.termux/files/home` sets the guest directory.
5. **Android 10–17 bind mounts & `--kill-on-exit`**: Always binds `usr`, `home`, `tmp`, `/dev`, `/proc`, `/sys`, `/system`; conditionally binds `/apex`, `/vendor`, `/system_ext`, `/product`, `/odm`, `/linkerconfig/ld.config.txt`, `/property_contexts`, and `/storage` when present on device; keeps `--link2symlink` for SELinux hardlink restrictions during `dpkg` extraction.
6. **Non-destructive `apt.conf.infin8-proot`**: Never overwrites user-modified `sources.list` or `apt.conf`. Writes a dedicated `etc/apt/apt.conf.infin8-proot` targeting `/data/data/com.termux/files/usr` and points `APT_CONFIG` to it inside `proot` sessions.

## 3. Unresolved Dependencies & Runtime Risks (Must Verify on Device)

- **Android 17 SELinux symlink check**: `filesDir/proot-lib/libtalloc.so.2 -> nativeLibraryDir/libtalloc.so` relies on Bionic `linker64` following a symlink from writable app storage to the read-only `nativeLibraryDir` target inode. Verify on Samsung Galaxy A07; if SELinux denies opening the symlink, switch CI to `patchelf --replace-needed libtalloc.so.2 libtalloc.so` and re-verify `0x4000` `PT_LOAD` alignment.
- **`libandroid-shmem.so` hardcoded tmp path**: Contains `/data/data/com.termux/files/usr/tmp/ashv_key_%d`, which resolves inside `proot` via the `usr` bind mount, but has not yet been tested on hardware.
- **32-bit guest binaries unsupported**: `libexec/proot/loader32` (`arm` EABI5) is intentionally excluded (`abiFilters = arm64-v8a`).
- **Bootstrap not executed in this container**: Native `pkg update`, `pkg install`, and `pkg remove` require building the APK via GitHub Actions and running on Android.

## 4. Real-Device Test Procedure (Samsung Galaxy A07 / Android 17 / ARM64)

1. Push the project (including `app/src/main/jniLibs/arm64-v8a/*.so`, `PROOT_CHECKSUMS.sha256`, `app/src/main/assets/licenses/*.txt`, and `.github/workflows/android-build.yml`) to GitHub.
2. Run **Build INFIN8 Terminal Hub APK** in GitHub Actions. Confirm all checks pass: SHA-256 verification, `0x4000` alignment, `package: name='com.infin8.termux'`, `libinfin8_pty.so`, all 4 `proot` `.so` libraries, and all 3 license assets.
3. Download artifact `infin8-terminal-hub-arm64-debug`, install on the device (`adb install -r <apk>` or side-load).
4. Launch **INFIN8 Terminal Hub**, open the menu → **Storage Setup**:
   - Confirm `proot sandbox: READY (Option B bundled)` and all 5 flags (`proot=true loader=true shmem=true talloc=true link=true`).
   - Tap **Install ARM64 Bootstrap** and wait for SHA-256 verification and extraction.
5. Open a terminal session and verify:
   ```sh
   id -u                                   # MUST be non-zero (e.g., 10312), NOT 0
   echo "$PREFIX"                          # /data/data/com.termux/files/usr
   echo "$INFIN8_REAL_PREFIX"              # /data/data/com.infin8.termux/files/usr
   echo "$APT_CONFIG"                      # /data/data/com.termux/files/usr/etc/apt/apt.conf.infin8-proot
   echo "$LD_LIBRARY_PATH"                 # /data/data/com.termux/files/usr/lib
   ls -la "$PREFIX/etc/tls/cert.pem"
   ```
   If any line fails or `proot` crashes with `CANNOT LINK EXECUTABLE`, capture `adb logcat -d | grep -E "INFIN8|linker|proot|avc:"`.
6. Run package manager verification:
   ```sh
   pkg update
   pkg install -y tree
   tree --version
   tree "$HOME"
   pkg remove -y tree
   ```
7. Restart the app and confirm files created in `$HOME` persist untouched.
