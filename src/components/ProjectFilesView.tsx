import { useMemo, useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import {
  downloadAndroidProjectZip,
  formatByteSize,
  getAndroidProjectFiles,
  type ProjectFile,
} from '../lib/androidProject';

const GROUPS: Array<'All' | ProjectFile['group']> = [
  'All',
  'Kotlin Source',
  'Native C / JNI',
  'Gradle Build',
  'CI & Docs',
];

export function ProjectFilesView() {
  const files = useMemo(() => getAndroidProjectFiles(), []);
  const [group, setGroup] = useState<'All' | ProjectFile['group']>('All');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.includes('TermuxShellResolver.kt'))?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const filtered = group === 'All' ? files : files.filter((f) => f.group === group);
  const selectedFile = files.find((f) => f.path === selectedPath) ?? filtered[0];

  const handleCopy = async () => {
    if (!selectedFile) return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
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
      setZipError(err instanceof Error ? err.message : 'Unable to package project ZIP.');
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2126] pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">Android Project Source</h2>
          <p className="mt-1 text-sm text-[#8E95A2]">
            {files.length} source files ready for GitHub Actions ARM64 APK compilation (Unix 0755 preserved on scripts).
          </p>
          {zipError && <p className="mt-1.5 text-xs text-[#FF6B6B]">{zipError}</p>}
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

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter Android project files">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            role="tab"
            aria-selected={group === g}
            onClick={() => setGroup(g)}
            className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              group === g
                ? 'bg-[#1D2128] text-[#F1F3F5]'
                : 'text-[#8E95A2] hover:bg-[#111419] hover:text-[#D1D6DF]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* File list */}
        <div className="terminal-scroll max-h-[540px] overflow-y-auto rounded-lg border border-[#1E2126] bg-[#0B0D10] divide-y divide-[#171A1F]">
          {filtered.map((f) => {
            const active = selectedFile?.path === f.path;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedPath(f.path)}
                className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                  active ? 'bg-[#151920] text-[#F1F3F5]' : 'text-[#A3ABB8] hover:bg-[#101318] hover:text-[#E5E8EC]'
                }`}
              >
                <div className="truncate font-mono text-xs font-medium">{f.name}</div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#6D7582]">
                  <span className="truncate">{f.path.replace('app/src/main/java/com/infin8/termux/', '…/')}</span>
                  <span className="shrink-0 font-mono">{formatByteSize(f.binarySize ?? f.content.length)}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Code viewer */}
        {selectedFile && (
          <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#1E2126] bg-[#060708]">
            <div className="flex items-center justify-between gap-3 border-b border-[#1E2126] bg-[#0D0F12] px-4 py-2.5">
              <div className="min-w-0 truncate font-mono text-xs text-[#D1D6DF]">{selectedFile.path}</div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-[#262B33] bg-[#12151A] px-2.5 text-xs font-medium text-[#D1D6DF] hover:text-white whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="terminal-scroll max-h-[500px] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E2E6EC]">
              <code>{selectedFile.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
