# INFIN8 Terminal Hub

An ARM64-first Android terminal application (`com.infin8.termux`) designed for Termux-compatible Linux userspace execution on modern Android devices (primary target: Samsung Galaxy A07, Android 17, `arm64-v8a`).

## Key Architecture

- **Application ID**: `com.infin8.termux` (never reuses `com.termux`)
- **Version**: `1.0.0` (code `1`)
- **ABI**: `arm64-v8a`
- **Native PTY Bridge**: `app/src/main/cpp/termux_pty.c` compiled via CMake/NDK into `libinfin8_pty.so` (`open("/dev/ptmx")`, `grantpt`, `unlockpt`, `ptsname_r`, `fork`, `setsid`, `TIOCSCTTY`, `TIOCSWINSZ`, `execve`, signal cleanup)
- **Critical Missing-`login` Fix**: `TermuxShellResolver.kt` never hardcodes `/data/data/com.infin8.termux/files/usr/bin/login`. It inspects the installed filesystem and resolves `bash` → `zsh` → `fish` → `sh` (with `/system/bin/sh` rescue fallback when bootstrap is missing), populates `HOME`, `PREFIX`, `PATH`, `TMPDIR`, `TERM`, and `LD_LIBRARY_PATH`, and surfaces clear remediation instructions instead of crashing or silently exiting.
- **Bootstrap Integration**: `BootstrapInstaller.kt` fetches the official upstream Termux ARM64 archive (`bootstrap-aarch64.zip`) from `termux/termux-packages` releases, applies zip-slip validation, processes `SYMLINKS.txt`, sets `0755` permissions, and atomically swaps `usr-staging` into `usr`.
- **Scoped Storage**: Uses Android Storage Access Framework (`ACTION_OPEN_DOCUMENT_TREE`) without requesting unrestricted `/sdcard` access.

## Screens

1. **Terminal** — Interactive PTY view, scrollback buffer, shell metadata bar, extra-keys toolbar (`ESC`, `TAB`, `CTRL`, `ALT`, arrows, `HOME`, `END`, `|`, `/`, `-`, `~`)
2. **Sessions** — Multi-session manager (create, switch, close active PTY sessions)
3. **Storage** — Private `PREFIX`/`HOME` inspection, ARM64 bootstrap installer, SAF folder grant
4. **Settings** — Font size, extra-keys toolbar visibility, preferred shell order
5. **About** — App identity, ABI target, and GPL-3.0 upstream notices

## Build & Verify

See [BUILD_INSTRUCTIONS.md](./BUILD_INSTRUCTIONS.md) and [TEST_REPORT.md](./TEST_REPORT.md).
