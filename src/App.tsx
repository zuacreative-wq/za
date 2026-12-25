import { useEffect, useState } from 'react';
import { X, Plus, Copy, ClipboardPaste, Trash2, Keyboard, HardDrive, PackageCheck, FileCode2, Settings, Info } from 'lucide-react';
import type { NavTab, TerminalSessionModel, TerminalSettings } from './types';
import { APP_HOME, resolveShell } from './lib/shellResolver';
import { completeToken, createInitialFs, executeCommand, makeLine } from './lib/virtualFs';
import { TerminalView } from './components/TerminalView';
import { StorageView } from './components/StorageView';
import { ApkBuildView } from './components/ApkBuildView';
import { ProjectFilesView } from './components/ProjectFilesView';
import { SettingsView } from './components/SettingsView';
import { AboutView } from './components/AboutView';

const SETTINGS_KEY = 'infin8_terminal_settings_v2';

const DEFAULT_SETTINGS: TerminalSettings = {
  fontSizePx: 14,
  scrollbackLines: 1500,
  showExtraKeys: true,
  preferredShell: 'auto',
  bootstrapInstalled: true,
  loginBinaryPresent: false,
  allowSystemFallback: true,
  installedShells: ['bash', 'zsh', 'sh'],
};

function loadSettings(): TerminalSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let sessionSeq = 0;
let pidSeq = 4120;

function createSession(settings: TerminalSettings): TerminalSessionModel {
  sessionSeq += 1;
  pidSeq += 17;
  const resolution = resolveShell(settings);
  const env =
    resolution.status === 'resolved'
      ? { ...resolution.env }
      : { HOME: APP_HOME, PATH: '/system/bin' };

  const bannerLines =
    resolution.status === 'resolved'
      ? [
          makeLine('Welcome to INFIN8 Terminal Hub (com.infin8.termux)', 'success'),
          makeLine(
            resolution.isFallbackSystemShell
              ? `Shell: ${resolution.executable} (rescue fallback)`
              : `Shell: ${resolution.executable} (arm64-v8a · live echo active)`,
            resolution.isFallbackSystemShell ? 'warn' : 'muted'
          ),
          makeLine("Try: echo INFIN8 · pwd · ls · whoami · pkg update · help", 'muted'),
          makeLine(''),
        ]
      : [
          makeLine('INFIN8 Terminal Hub: Startup shell missing', 'error'),
          makeLine(resolution.message, 'warn'),
          makeLine(resolution.remediation, 'default'),
        ];

  return {
    id: `sess-${sessionSeq}-${Date.now()}`,
    title: `Session ${sessionSeq}`,
    pid: pidSeq,
    cwd: APP_HOME,
    shellName: resolution.status === 'resolved' ? resolution.shellName : 'missing',
    resolution,
    lines: bannerLines,
    history: [],
    env,
    fs: createInitialFs(),
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    running: resolution.status === 'resolved',
  };
}

export default function App() {
  const [settings, setSettings] = useState<TerminalSettings>(loadSettings);
  const [initialSession] = useState<TerminalSessionModel>(() => createSession(loadSettings()));
  const [sessions, setSessions] = useState<TerminalSessionModel[]>([initialSession]);
  const [activeId, setActiveId] = useState<string | null>(initialSession.id);
  const [activeTab, setActiveTab] = useState<NavTab>('terminal');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage restrictions
    }
  }, [settings]);

  useEffect(() => {
    if (!activeId && sessions.length > 0) {
      setActiveId(sessions[0].id);
    } else if (activeId && !sessions.some((s) => s.id === activeId)) {
      setActiveId(sessions[sessions.length - 1]?.id ?? null);
    }
  }, [activeId, sessions]);

  const activeSession = sessions.find((s) => s.id === activeId);

  const handleUpdateSettings = (patch: Partial<TerminalSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleCreateSession = () => {
    const next = createSession(settings);
    setSessions((prev) => [...prev, next]);
    setActiveId(next.id);
    setActiveTab('terminal');
    setDrawerOpen(false);
  };

  const handleRunCommand = (sessionId: string, rawCommand: string) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        if (rawCommand === '^C') {
          return {
            ...s,
            lines: [...s.lines, makeLine('^C', 'warn')].slice(-settings.scrollbackLines),
          };
        }
        const promptLine = makeLine(`$ ${rawCommand}`, 'accent');
        const result = executeCommand(rawCommand, {
          cwd: s.cwd,
          env: s.env,
          fs: s.fs,
          history: s.history,
          shellName: s.shellName,
        });
        const nextLines = result.clear
          ? []
          : [...s.lines, promptLine, ...result.lines].slice(-settings.scrollbackLines);
        const nextHistory =
          rawCommand.trim().length > 0 ? [...s.history, rawCommand.trim()] : s.history;
        return {
          ...s,
          cwd: result.cwd,
          env: result.env,
          fs: result.fs,
          lines: nextLines,
          history: nextHistory,
        };
      })
    );
  };

  const handleClearSession = (sessionId: string) => {
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, lines: [] } : s)));
  };

  const handleTabComplete = (sessionId: string, partial: string): string => {
    const s = sessions.find((item) => item.id === sessionId);
    if (!s) return partial;
    return completeToken(partial, s.cwd, s.fs);
  };

  const handleCloseSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleCopyOutput = async () => {
    if (!activeSession) return;
    try {
      await navigator.clipboard.writeText(activeSession.lines.map((l) => l.text).join('\n'));
    } catch {
      // Clipboard blocked
    }
    setDrawerOpen(false);
  };

  const handlePaste = async () => {
    if (!activeSession) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) handleRunCommand(activeSession.id, text.trim());
    } catch {
      // Clipboard blocked
    }
    setDrawerOpen(false);
  };

  const handleResetWorkspace = () => {
    const fresh = createSession(settings);
    setSessions([fresh]);
    setActiveId(fresh.id);
    setActiveTab('terminal');
    setDrawerOpen(false);
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-black text-[#E6EDF3]">
      {activeTab === 'terminal' ? (
        <TerminalView
          session={activeSession}
          settings={settings}
          onRunCommand={handleRunCommand}
          onClearSession={handleClearSession}
          onTabComplete={handleTabComplete}
          onCreateSession={handleCreateSession}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
      ) : (
        <div className="flex h-full flex-col bg-[#060708]">
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#1E2126] bg-[#0A0A0A] px-3">
            <button
              type="button"
              onClick={() => setActiveTab('terminal')}
              className="rounded px-2.5 py-1.5 font-mono text-xs font-medium text-[#4ADE80] hover:bg-[#171717]"
            >
              ← Terminal
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] hover:bg-[#171717]"
            >
              Menu
            </button>
          </header>
          <main className="terminal-scroll flex-1 overflow-y-auto p-4 lg:p-6">
            <div className="mx-auto max-w-6xl">
              {activeTab === 'storage' && (
                <StorageView
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onLaunchTestSession={handleCreateSession}
                />
              )}
              {activeTab === 'apk' && <ApkBuildView onOpenSource={() => setActiveTab('files')} />}
              {activeTab === 'files' && <ProjectFilesView />}
              {activeTab === 'settings' && (
                <SettingsView
                  settings={settings}
                  onUpdate={handleUpdateSettings}
                  onResetWorkspace={handleResetWorkspace}
                />
              )}
              {activeTab === 'about' && <AboutView />}
            </div>
          </main>
        </div>
      )}

      {/* Termux-style slide-over sessions & menu drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/60"
          />
          <aside
            aria-label="Terminal sessions drawer"
            className="flex h-full w-[280px] flex-col border-l border-[#222222] bg-[#0D0F12] font-mono text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#1E2126] px-4 py-3.5">
              <div>
                <div className="text-sm font-semibold text-white">INFIN8 Terminal</div>
                <div className="mt-0.5 text-[11px] text-[#7D8590]">com.infin8.termux · v1.0.0</div>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#1B1F26] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="terminal-scroll flex-1 overflow-y-auto py-2">
              <div className="px-4 py-1.5 text-[11px] text-[#7D8590]">Sessions</div>
              {sessions.map((s) => {
                const selected = s.id === activeId && activeTab === 'terminal';
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between px-4 py-2.5 ${
                      selected ? 'bg-[#161B22]' : 'hover:bg-[#12161C]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(s.id);
                        setActiveTab('terminal');
                        setDrawerOpen(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className={selected ? 'font-medium text-[#4ADE80]' : 'text-[#E6EDF3]'}>
                        {s.title}
                      </div>
                      <div className="truncate text-[10px] text-[#7D8590]">{s.shellName}</div>
                    </button>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Close ${s.title}`}
                        onClick={() => handleCloseSession(s.id)}
                        className="ml-2 rounded p-1 text-[#7D8590] hover:bg-[#232933] hover:text-[#FF6B6B]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="mt-2 flex gap-2 border-b border-[#1E2126] px-4 pb-3">
                <button
                  type="button"
                  onClick={handleCreateSession}
                  className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded border border-[#2C333D] bg-[#161B22] px-2 text-[11px] font-medium text-[#4ADE80] hover:bg-[#1E242E]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  NEW SESSION
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateSettings({ showExtraKeys: !settings.showExtraKeys });
                    setDrawerOpen(false);
                  }}
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded border border-[#2C333D] bg-[#161B22] px-2.5 text-[11px] text-[#E6EDF3] hover:bg-[#1E242E]"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  KEYS
                </button>
              </div>

              <div className="border-b border-[#1E2126] py-1.5">
                <button
                  type="button"
                  onClick={handleCopyOutput}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#8B949E]" />
                  Copy Output
                </button>
                <button
                  type="button"
                  onClick={handlePaste}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-[#8B949E]" />
                  Paste & Run
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeSession) handleClearSession(activeSession.id);
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <Trash2 className="h-3.5 w-3.5 text-[#8B949E]" />
                  Clear Screen
                </button>
              </div>

              <div className="py-1.5">
                <button
                  type="button"
                  onClick={() => { setActiveTab('storage'); setDrawerOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <HardDrive className="h-3.5 w-3.5 text-[#8B949E]" />
                  Storage & pkg Diagnostics
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('apk'); setDrawerOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <PackageCheck className="h-3.5 w-3.5 text-[#8B949E]" />
                  APK Build &amp; USB Install
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('files'); setDrawerOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[#8B949E]" />
                  Android Source (.zip)
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('settings'); setDrawerOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#8B949E]" />
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab('about'); setDrawerOpen(false); }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[#E6EDF3] hover:bg-[#161B22]"
                >
                  <Info className="h-3.5 w-3.5 text-[#8B949E]" />
                  About
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
