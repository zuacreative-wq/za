import { useState } from 'react';
import { FolderOpen, RefreshCw } from 'lucide-react';
import type { TerminalSettings } from '../types';
import { APP_BIN, APP_HOME, APP_LIB, APP_PREFIX, resolveShell } from '../lib/shellResolver';

interface StorageViewProps {
  settings: TerminalSettings;
  onUpdateSettings: (patch: Partial<TerminalSettings>) => void;
  onLaunchTestSession: () => void;
}

export function StorageView({
  settings,
  onUpdateSettings,
  onLaunchTestSession,
}: StorageViewProps) {
  const [safFolder, setSafFolder] = useState<string | null>(null);
  const resolution = resolveShell(settings);

  const toggleShell = (shell: 'bash' | 'zsh' | 'fish' | 'sh') => {
    const exists = settings.installedShells.includes(shell);
    const next = exists
      ? settings.installedShells.filter((s) => s !== shell)
      : [...settings.installedShells, shell];
    onUpdateSettings({ installedShells: next });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2126] pb-5">
        <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">Storage & Bootstrap Setup</h2>
        <p className="mt-1 text-sm text-[#8E95A2]">
          Android scoped-storage architecture, app-private Linux paths, and live verification of the missing-login shell startup fix.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Private Linux Filesystem */}
        <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F3F5]">Private App Filesystem</h3>
          <p className="text-sm text-[#8E95A2]">
            All Linux bootstrap binaries and user files stay inside Android app-private storage so no unrestricted <code className="text-[#D1D6DF]">/sdcard</code> access is required.
          </p>
          <dl className="divide-y divide-[#1A1D22] font-mono text-xs">
            {[
              ['PREFIX', APP_PREFIX],
              ['BIN', APP_BIN],
              ['LIB', APP_LIB],
              ['HOME', APP_HOME],
            ].map(([label, path]) => (
              <div key={label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between">
                <dt className="text-[#8E95A2]">{label}</dt>
                <dd className="break-all text-[#E5E8EC]">{path}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-[#1A1D22] pt-3">
            <p className="text-xs font-medium text-[#D1D6DF]">Upstream Bootstrap Source</p>
            <p className="mt-1 font-mono text-xs break-all text-[#8E95A2]">
              termux/termux-packages · bootstrap-aarch64.zip (ARM64)
            </p>
          </div>
        </section>

        {/* Storage Access Framework Flow */}
        <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#F1F3F5]">Scoped Storage (SAF)</h3>
          <p className="text-sm text-[#8E95A2]">
            On Android, <code className="text-[#D1D6DF]">StorageAccessHelper.kt</code> requests only explicit user-selected directory trees via <code className="text-[#D1D6DF]">ACTION_OPEN_DOCUMENT_TREE</code>.
          </p>
          <div className="rounded-md border border-[#1E2126] bg-[#060708] p-4 font-mono text-xs text-[#A3ABB8]">
            {safFolder ? `Linked SAF tree: ${safFolder}` : 'No external folder granted (private storage only)'}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setSafFolder('content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FINFIN8')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#E5E8EC] px-4 py-2 text-sm font-medium text-[#060708] hover:bg-white whitespace-nowrap"
            >
              <FolderOpen className="h-4 w-4" />
              Simulate SAF Grant
            </button>
            {safFolder && (
              <button
                type="button"
                onClick={() => setSafFolder(null)}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[#262B33] bg-[#12151A] px-4 py-2 text-sm font-medium text-[#D1D6DF] hover:text-white whitespace-nowrap"
              >
                Revoke
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Missing-login Startup Resolver Simulator */}
      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#F1F3F5]">Shell Startup Resolver Verification</h3>
            <p className="mt-1 text-sm text-[#8E95A2]">
              Test the exact fix for <code className="text-[#D1D6DF]">exec(&quot;/data/data/com.infin8.termux/files/usr/bin/login&quot;): No such file or directory</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchTestSession}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#E5E8EC] px-4 py-2 text-sm font-medium text-[#060708] hover:bg-white whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4" />
            Launch Session with Config
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#1E2126] bg-[#060708] p-3.5">
            <input
              type="checkbox"
              checked={settings.bootstrapInstalled}
              onChange={(e) => onUpdateSettings({ bootstrapInstalled: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#E5E8EC]"
            />
            <div>
              <div className="text-sm font-medium text-[#F1F3F5]">Bootstrap installed</div>
              <div className="text-xs text-[#8E95A2]">Uncheck to simulate missing userspace</div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#1E2126] bg-[#060708] p-3.5">
            <input
              type="checkbox"
              checked={settings.loginBinaryPresent}
              onChange={(e) => onUpdateSettings({ loginBinaryPresent: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#E5E8EC]"
            />
            <div>
              <div className="text-sm font-medium text-[#F1F3F5]">login binary present</div>
              <div className="text-xs text-[#8E95A2]">Leave off to verify fix works without it</div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-[#1E2126] bg-[#060708] p-3.5">
            <input
              type="checkbox"
              checked={settings.allowSystemFallback}
              onChange={(e) => onUpdateSettings({ allowSystemFallback: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#E5E8EC]"
            />
            <div>
              <div className="text-sm font-medium text-[#F1F3F5]">Allow /system/bin/sh fallback</div>
              <div className="text-xs text-[#8E95A2]">Use Android system shell if bootstrap absent</div>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#8E95A2]">Installed shells in bin/:</span>
          {(['bash', 'zsh', 'fish', 'sh'] as const).map((sh) => {
            const active = settings.installedShells.includes(sh);
            return (
              <button
                key={sh}
                type="button"
                onClick={() => toggleShell(sh)}
                aria-pressed={active}
                className={`min-h-[34px] rounded-md border px-3 font-mono text-xs transition-colors ${
                  active
                    ? 'border-[#E5E8EC] bg-[#E5E8EC] text-[#060708]'
                    : 'border-[#262B33] bg-[#060708] text-[#8E95A2] hover:text-[#F1F3F5]'
                }`}
              >
                {sh}
              </button>
            );
          })}
        </div>

        <div className="rounded-md border border-[#1E2126] bg-[#060708] p-4 font-mono text-xs space-y-1.5">
          {resolution.status === 'resolved' ? (
            <>
              <div className={resolution.isFallbackSystemShell ? 'text-amber-400' : 'text-emerald-400'}>
                Result: RESOLVED → {resolution.executable} ({resolution.shellName})
              </div>
              {resolution.diagnostics.map((d, idx) => (
                <div key={idx} className="text-[#A3ABB8]">{d}</div>
              ))}
            </>
          ) : (
            <>
              <div className="text-red-400">Result: MISSING_BOOTSTRAP → {resolution.message}</div>
              <div className="text-[#A3ABB8]">Searched: {resolution.searchedPaths.join(', ')}</div>
              <div className="text-[#D1D6DF]">{resolution.remediation}</div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
