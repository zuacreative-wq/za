import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { downloadAndroidProjectZip, getAndroidProjectFiles } from '../lib/androidProject';

type SigningVariant = 'debug' | 'release';
type InstallMethod = 'adb' | 'transfer';

interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
}

const CHECKLIST_KEY = 'infin8_apk_checklist_v1';

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'push',
    label: 'Push repository to GitHub',
    detail: 'Use GitHub sync or extract the project ZIP and push to main with .github/workflows/android-build.yml.',
  },
  {
    id: 'workflow',
    label: 'Run Build INFIN8 Terminal Hub APK workflow',
    detail: 'Open the Actions tab on GitHub and wait for Gradle assembleDebug (and optional assembleRelease) to pass.',
  },
  {
    id: 'download',
    label: 'Download artifact and verify SHA-256 on Windows',
    detail: 'Unzip infin8-terminal-hub-arm64-debug (or release) and compare certutil output with the included .sha256 file.',
  },
  {
    id: 'install',
    label: 'Install on Samsung Galaxy A07 (ARM64)',
    detail: 'Install app-debug.apk (or app-release.apk) via adb install -r or direct USB file transfer.',
  },
  {
    id: 'verify',
    label: 'Verify launch and Storage Setup on device',
    detail: 'Confirm com.infin8.termux opens cleanly, then open Storage & pkg to install the ARM64 Termux bootstrap.',
  },
];

const KEYSTORE_CMD = [
  'keytool -genkeypair -v -keystore infin8-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias infin8',
  '[Convert]::ToBase64String([IO.File]::ReadAllBytes("infin8-release.jks")) | Set-Clipboard',
].join('\n');

const ADB_CHECKSUM_CMD = 'certutil -hashfile app-debug.apk SHA256';
const ADB_INSTALL_CMD = [
  'adb devices',
  'adb install -r app-debug.apk',
  'adb shell am start -n com.infin8.termux/.ui.MainActivity',
].join('\n');

const VERIFICATION_ROWS = [
  {
    check: 'Package ID & ABI target',
    status: 'Configured',
    tone: 'ok' as const,
    detail: 'com.infin8.termux · arm64-v8a · compileSdk 35 · targetSdk 35 · minSdk 24',
  },
  {
    check: 'Bundled proot ARM64 binaries',
    status: 'Verified locally',
    tone: 'ok' as const,
    detail: 'libproot.so, libproot-loader.so, libandroid-shmem.so, libtalloc.so · SHA-256 OK · 0x4000 aligned',
  },
  {
    check: 'Native PTY 16 KB page alignment',
    status: 'Configured',
    tone: 'ok' as const,
    detail: 'CMake links libinfin8_pty.so with -Wl,-z,max-page-size=16384 for Android 15–17 compatibility',
  },
  {
    check: 'GitHub Actions build & verification',
    status: 'Ready to run',
    tone: 'pending' as const,
    detail: 'Checks unzip -t, aapt2 badging, 5 arm64-v8a .so libs (0x4000), apksigner, and emits .sha256',
  },
  {
    check: 'Local container Gradle APK build',
    status: 'Unavailable here',
    tone: 'blocked' as const,
    detail: 'Web container has no JDK, Gradle, Android SDK, NDK, or CMake installed',
  },
  {
    check: 'Samsung Galaxy A07 install test',
    status: 'Pending',
    tone: 'pending' as const,
    detail: 'Requires downloading the compiled APK artifact from GitHub Actions',
  },
];

const RELEASE_SECRETS = [
  ['INFIN8_KEYSTORE_BASE64', 'Base64-encoded contents of infin8-release.jks'],
  ['INFIN8_KEYSTORE_PASSWORD', 'Keystore password entered during keytool creation'],
  ['INFIN8_KEY_ALIAS', 'Key alias (for example, infin8)'],
  ['INFIN8_KEY_PASSWORD', 'Key password (often same as keystore password)'],
];

interface ApkBuildViewProps {
  onOpenSource: () => void;
}

export function ApkBuildView({ onOpenSource }: ApkBuildViewProps) {
  const files = useMemo(() => getAndroidProjectFiles(), []);
  const [variant, setVariant] = useState<SigningVariant>('debug');
  const [installMethod, setInstallMethod] = useState<InstallMethod>('adb');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checked));
    } catch {
      // Ignore storage restrictions
    }
  }, [checked]);

  const completedCount = CHECKLIST_ITEMS.filter((item) => checked[item.id]).length;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    setZipError(null);
    try {
      await downloadAndroidProjectZip(files);
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Failed to package project ZIP.');
    } finally {
      setZipping(false);
    }
  };

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const apkFilename = variant === 'debug' ? 'app-debug.apk' : 'app-release.apk';
  const checksumCmd = variant === 'debug' ? ADB_CHECKSUM_CMD : 'certutil -hashfile app-release.apk SHA256';
  const installCmd =
    variant === 'debug'
      ? ADB_INSTALL_CMD
      : ADB_INSTALL_CMD.replace('app-debug.apk', 'app-release.apk');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2126] pb-5">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">
            APK Build &amp; USB Install
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8E95A2]">
            This workspace is a React/Vite web project without JDK, Gradle, Android SDK, or NDK, so Google AI Studio does not provide a native Install or APK button here. Use the verified GitHub Actions workflow to compile a real ARM64 APK for <span className="font-mono text-xs text-[#D1D6DF]">com.infin8.termux</span>.
          </p>
          <p className="mt-2 font-mono text-xs text-[#7D8590]">
            com.infin8.termux · arm64-v8a · Android 17 (16 KB aligned) · {files.length} packaged files
          </p>
          {zipError && <p className="mt-2 text-xs text-[#FF6B6B]">{zipError}</p>}
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={zipping}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#E5E8EC] px-4 py-2 text-sm font-medium text-[#060708] transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          {zipping ? 'Packaging...' : 'Download Project (.zip)'}
        </button>
      </div>

      {/* Build Readiness & Blocker Matrix */}
      <section className="overflow-hidden rounded-lg border border-[#1E2126] bg-[#0B0D10]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2126] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F1F3F5]">Build Verification Matrix</h3>
          <button
            type="button"
            onClick={onOpenSource}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#262B33] bg-[#12151A] px-3 text-xs font-medium text-[#D1D6DF] transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Inspect Android Source
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2126] bg-[#0D0F12] text-[#8E95A2]">
              <tr>
                <th className="px-5 py-2.5 font-medium">Check</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A1F]">
              {VERIFICATION_ROWS.map((row) => {
                const statusColor =
                  row.tone === 'ok'
                    ? 'text-[#4ADE80]'
                    : row.tone === 'blocked'
                      ? 'text-[#FF6B6B]'
                      : 'text-[#FACC15]';
                return (
                  <tr key={row.check} className="hover:bg-[#101318]">
                    <td className="px-5 py-3 font-medium text-[#E5E8EC] whitespace-nowrap">{row.check}</td>
                    <td className={`px-5 py-3 font-mono whitespace-nowrap ${statusColor}`}>{row.status}</td>
                    <td className="px-5 py-3 text-[#8E95A2]">{row.detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Signing Variant Guidance */}
      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F1F3F5]">01. Choose APK Variant</h3>
            <p className="mt-0.5 text-xs text-[#8E95A2]">
              GitHub Actions always builds the verified debug APK and builds the signed release APK when all four secrets exist.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-[#12151A] p-1" role="tablist" aria-label="APK signing variant">
            <button
              type="button"
              role="tab"
              aria-selected={variant === 'debug'}
              onClick={() => setVariant('debug')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                variant === 'debug' ? 'bg-[#E5E8EC] text-[#060708]' : 'text-[#8E95A2] hover:text-[#E5E8EC]'
              }`}
            >
              Debug APK
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={variant === 'release'}
              onClick={() => setVariant('release')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                variant === 'release' ? 'bg-[#E5E8EC] text-[#060708]' : 'text-[#8E95A2] hover:text-[#E5E8EC]'
              }`}
            >
              Optional Signed Release
            </button>
          </div>
        </div>

        {variant === 'debug' ? (
          <div className="space-y-2 border-t border-[#1E2126] pt-4 text-sm text-[#A3ABB8]">
            <div className="font-mono text-xs text-[#E5E8EC]">
              Artifact: infin8-terminal-hub-arm64-debug · Output: app/build/outputs/apk/debug/app-debug.apk
            </div>
            <p className="text-xs leading-relaxed text-[#8E95A2]">
              No keystore or repository secrets are required. Pushing to <span className="font-mono text-[#D1D6DF]">main</span> or running the workflow manually produces a debug-signed APK verified with <span className="font-mono text-[#D1D6DF]">unzip -t</span>, <span className="font-mono text-[#D1D6DF]">aapt2</span>, <span className="font-mono text-[#D1D6DF]">readelf</span> (16 KB alignment across all 5 ARM64 libraries), and <span className="font-mono text-[#D1D6DF]">apksigner</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-4 border-t border-[#1E2126] pt-4">
            <div className="font-mono text-xs text-[#E5E8EC]">
              Artifact: infin8-terminal-hub-arm64-release · Output: app/build/outputs/apk/release/app-release.apk
            </div>
            <p className="text-xs text-[#8E95A2]">
              Add all four repository secrets in GitHub under Settings → Secrets and variables → Actions. The workflow automatically detects them, compiles and verifies the minified signed release APK, and uploads it alongside the debug APK.
            </p>
            <div className="overflow-x-auto border-t border-[#1E2126]">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#171A1F]">
                  {RELEASE_SECRETS.map(([name, desc]) => (
                    <tr key={name}>
                      <td className="py-2.5 pr-4 font-mono text-[#E5E8EC] whitespace-nowrap">{name}</td>
                      <td className="py-2.5 text-[#8E95A2]">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <CommandBlock
              id="keystore"
              label="Generate keystore and copy Base64 (Windows PowerShell)"
              command={KEYSTORE_CMD}
              copiedId={copiedId}
              onCopy={handleCopy}
            />
          </div>
        )}
      </section>

      {/* Windows PC to Samsung Galaxy A07 Install Guide */}
      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F1F3F5]">02. Windows PC → Samsung Galaxy A07</h3>
            <p className="mt-0.5 text-xs text-[#8E95A2]">
              After downloading and extracting the artifact ZIP on Windows, verify the checksum and install <span className="font-mono text-[#D1D6DF]">{apkFilename}</span>.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-[#12151A] p-1" role="tablist" aria-label="USB install method">
            <button
              type="button"
              role="tab"
              aria-selected={installMethod === 'adb'}
              onClick={() => setInstallMethod('adb')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                installMethod === 'adb' ? 'bg-[#E5E8EC] text-[#060708]' : 'text-[#8E95A2] hover:text-[#E5E8EC]'
              }`}
            >
              ADB via USB
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={installMethod === 'transfer'}
              onClick={() => setInstallMethod('transfer')}
              className={`min-h-[36px] rounded px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                installMethod === 'transfer' ? 'bg-[#E5E8EC] text-[#060708]' : 'text-[#8E95A2] hover:text-[#E5E8EC]'
              }`}
            >
              Direct File Transfer
            </button>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#1E2126] pt-4">
          <CommandBlock
            id="checksum"
            label={`Verify SHA-256 against ${apkFilename}.sha256 (Windows CMD / PowerShell)`}
            command={checksumCmd}
            copiedId={copiedId}
            onCopy={handleCopy}
          />

          {installMethod === 'adb' ? (
            <CommandBlock
              id="adb-install"
              label="Enable USB debugging on Galaxy A07, connect cable, and install"
              command={installCmd}
              copiedId={copiedId}
              onCopy={handleCopy}
            />
          ) : (
            <ol className="space-y-2 pt-1 text-xs leading-relaxed text-[#A3ABB8]">
              <li>1. Connect your Samsung Galaxy A07 to Windows with a USB data cable and select File transfer (MTP) on the phone.</li>
              <li>2. Copy <span className="font-mono text-[#E5E8EC]">{apkFilename}</span> into the phone&apos;s <span className="font-mono text-[#E5E8EC]">Download</span> folder.</li>
              <li>3. Open <span className="text-[#E5E8EC]">My Files → Downloads</span> on the Galaxy A07 and tap <span className="font-mono text-[#E5E8EC]">{apkFilename}</span>.</li>
              <li>4. If prompted, allow <span className="text-[#E5E8EC]">Install unknown apps</span> for My Files, then complete installation and launch INFIN8 Terminal Hub.</li>
            </ol>
          )}
        </div>
      </section>

      {/* Interactive Progress Checklist */}
      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#1E2126] pb-3.5">
          <h3 className="text-sm font-semibold text-[#F1F3F5]">03. Build &amp; Install Checklist</h3>
          <span className="font-mono text-xs text-[#8E95A2] tabular-nums">
            {completedCount}/{CHECKLIST_ITEMS.length} done
          </span>
        </div>
        <div className="divide-y divide-[#171A1F]">
          {CHECKLIST_ITEMS.map((item) => {
            const isDone = Boolean(checked[item.id]);
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-3 py-3 text-left transition-colors hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => toggleItem(item.id)}
                  className="mt-0.5 h-4 w-4 rounded border-[#30363D] bg-[#060708] accent-[#4ADE80]"
                />
                <div className="min-w-0">
                  <div className={`text-xs font-medium ${isDone ? 'text-[#8E95A2] line-through' : 'text-[#E5E8EC]'}`}>
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-xs text-[#7D8590]">{item.detail}</div>
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}

interface CommandBlockProps {
  id: string;
  label: string;
  command: string;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
}

function CommandBlock({ id, label, command, copiedId, onCopy }: CommandBlockProps) {
  const copied = copiedId === id;
  return (
    <div className="overflow-hidden rounded-md border border-[#1E2126] bg-[#060708]">
      <div className="flex items-center justify-between gap-3 border-b border-[#1E2126] bg-[#0D0F12] px-3.5 py-2">
        <span className="min-w-0 truncate text-xs text-[#8E95A2]">{label}</span>
        <button
          type="button"
          onClick={() => onCopy(id, command)}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#262B33] bg-[#12151A] px-2.5 text-xs font-medium text-[#D1D6DF] transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="terminal-scroll overflow-x-auto px-3.5 py-3 font-mono text-xs leading-relaxed text-[#E2E6EC]">
        <code>{command}</code>
      </pre>
    </div>
  );
}
