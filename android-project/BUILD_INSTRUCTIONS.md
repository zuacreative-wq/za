# Build Instructions — INFIN8 Terminal Hub

## Requirements

- **JDK**: 17 (Temurin recommended)
- **Gradle**: 8.9
- **Android SDK**: `platforms;android-35`, `build-tools;35.0.0`, `platform-tools`
- **Android NDK**: `27.2.12479018`
- **CMake**: `3.22.1`

## Build via GitHub Actions (Recommended)

1. Push this directory to a GitHub repository (either as the repo root or under `android-project/`).
2. Ensure `.github/workflows/android-build.yml` is present in the repository root.
3. Run the **Build INFIN8 Terminal Hub APK** workflow from the Actions tab (or push to `main`).
4. The workflow automatically:
   - Installs Android SDK components without the obsolete `tools` package.
   - Builds the debug APK (`assembleDebug`).
   - Optionally builds a signed release APK when `INFIN8_KEYSTORE_BASE64`, `INFIN8_KEYSTORE_PASSWORD`, `INFIN8_KEY_ALIAS`, and `INFIN8_KEY_PASSWORD` secrets are defined.
   - Verifies package ID is `com.infin8.termux` using `aapt2 dump badging`.
   - Verifies `lib/arm64-v8a/libinfin8_pty.so` exists inside the APK.
   - Uploads the downloadable artifact `infin8-terminal-hub-arm64-debug`.

## Local Build

```bash
# Generate binary gradle-wrapper.jar once if not present:
gradle wrapper --gradle-version 8.9

# Build ARM64 debug APK:
./gradlew assembleDebug

# Output path:
# app/build/outputs/apk/debug/app-debug.apk
```

## Installing on Target Device (Samsung Galaxy A07, ARM64)

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.infin8.termux/.ui.MainActivity
```

## Upstream Termux Bootstrap Note

On first launch, open **Storage Setup** and tap **Install ARM64 Bootstrap**. The app downloads the official upstream Termux `bootstrap-aarch64.zip` release from GitHub. No fake binaries are bundled.
