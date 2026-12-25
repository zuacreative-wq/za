export function AboutView() {
  const tiers = [
    ['Browser Preview (localhost:3000)', 'Verified', 'Inline single-echo prompt, extra-keys toolbar, drawer, diagnostics, unit tests — cannot execute ARM64 ELF binaries'],
    ['Linux Binary Audit (readelf / strings)', 'Verified', 'Inspected bootstrap-aarch64.zip + proot 5.1.107.105, libtalloc 2.6.0, libandroid-shmem 0.7 (all 16 KB aligned, SHA-256 verified)'],
    ['GitHub Actions APK Build', 'Pending', 'Push repo to build debug (+ optional signed release) APK with unzip -t, aapt2 com.infin8.termux, 5 aligned 0x4000 ARM64 .so libs, apksigner, and SHA-256'],
    ['Android Emulator', 'Not run', 'No JDK, Android SDK/NDK, or emulator available inside this web container'],
    ['Physical Device (Galaxy A07 / Android 17)', 'Pending', 'Run PREFIX_ARCHITECTURE.md test procedure: id -u != 0, pkg update, pkg install, pkg remove, and persistence check'],
  ];

  const options = [
    ['Option A · Rebuild Termux repo', 'Custom prefix fork & mirror', 'Native speed, but requires full CI build farm + GPG repo infra'],
    ['Option B · proot prefix sandbox', 'Bundled & pending device test', 'Keeps com.infin8.termux ID; unmodified ARM64 proot + loader + shmem + talloc bundled under jniLibs/arm64-v8a/'],
    ['Option C · Revert to com.termux', 'Not applied', 'Native upstream compatibility, but collides with official Termux installs & risks user data'],
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2126] pb-5">
        <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">About INFIN8 Terminal Hub</h2>
        <p className="mt-1 text-sm text-[#8E95A2]">
          Application identity, real ELF binary audit findings, architecture trade-offs, and honest verification tier separation.
        </p>
      </div>

      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 font-mono text-xs">
          <div>
            <dt className="text-[#8E95A2]">Application ID</dt>
            <dd className="mt-1 text-[#F1F3F5]">com.infin8.termux</dd>
          </div>
          <div>
            <dt className="text-[#8E95A2]">Version</dt>
            <dd className="mt-1 text-[#F1F3F5]">1.0.0 (code 1)</dd>
          </div>
          <div>
            <dt className="text-[#8E95A2]">Target Device</dt>
            <dd className="mt-1 text-[#F1F3F5]">Galaxy A07 · Android 17</dd>
          </div>
          <div>
            <dt className="text-[#8E95A2]">Bootstrap SHA-256</dt>
            <dd className="mt-1 truncate text-[#F1F3F5]" title="ea2aeba8819e517db711f8c32369e89e7c52cee73e07930ff91185e1ab93f4f3">ea2aeba8…93f4f3</dd>
          </div>
        </dl>
      </section>

      <section className="overflow-hidden rounded-lg border border-[#1E2126] bg-[#0B0D10]">
        <div className="border-b border-[#1E2126] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F1F3F5]">Custom PREFIX Architecture Options</h3>
          <p className="mt-0.5 text-xs text-[#8E95A2]">
            In-place ELF string patching is unsafe because /data/data/com.infin8.termux/files/usr (38 bytes) is 7 bytes longer than upstream /data/data/com.termux/files/usr (31 bytes).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2126] bg-[#0D0F12] text-[#8E95A2]">
              <tr>
                <th className="px-5 py-2.5 font-medium">Option</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Trade-offs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A1F]">
              {options.map(([name, status, note]) => (
                <tr key={name}>
                  <td className="px-5 py-3 font-medium text-[#E5E8EC] whitespace-nowrap">{name}</td>
                  <td className={`px-5 py-3 whitespace-nowrap font-mono ${status.includes('Bundled') ? 'text-emerald-400' : 'text-[#A3ABB8]'}`}>
                    {status}
                  </td>
                  <td className="px-5 py-3 text-[#8E95A2]">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-[#1E2126] bg-[#0B0D10]">
        <div className="border-b border-[#1E2126] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F1F3F5]">Verification Tiers (Browser vs. Emulator vs. Device)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E2126] bg-[#0D0F12] text-[#8E95A2]">
              <tr>
                <th className="px-5 py-2.5 font-medium">Tier</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Evidence / Remaining Work</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A1F]">
              {tiers.map(([tier, status, detail]) => {
                const isVerified = status === 'Verified';
                return (
                  <tr key={tier}>
                    <td className="px-5 py-3 font-medium text-[#E5E8EC] whitespace-nowrap">{tier}</td>
                    <td className={`px-5 py-3 whitespace-nowrap font-mono ${isVerified ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {status}
                    </td>
                    <td className="px-5 py-3 text-[#8E95A2]">{detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-5 text-sm text-[#8E95A2] space-y-2">
        <h3 className="text-sm font-semibold text-[#F1F3F5]">Third-Party & License Notices</h3>
        <p>
          INFIN8 Terminal Hub is distributed under <span className="font-mono text-xs text-[#D1D6DF]">GPL-3.0</span> for compatibility with upstream Termux packages (<span className="font-mono text-xs text-[#D1D6DF]">termux/termux-packages</span>). Bundled ARM64 isolation binaries include <span className="font-mono text-xs text-[#D1D6DF]">proot</span> (GPL-2.0), <span className="font-mono text-xs text-[#D1D6DF]">libtalloc</span> (GPL-3.0 notice), and <span className="font-mono text-xs text-[#D1D6DF]">libandroid-shmem</span> (BSD-3-Clause) with full texts in <span className="font-mono text-xs text-[#D1D6DF]">assets/licenses/</span>.
        </p>
      </section>
    </div>
  );
}
