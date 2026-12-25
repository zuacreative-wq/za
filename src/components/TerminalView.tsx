import { useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type { TerminalSessionModel, TerminalSettings } from '../types';
import { ExtraKeysToolbar } from './ExtraKeysToolbar';
import { APP_HOME } from '../lib/shellResolver';

interface TerminalViewProps {
  session: TerminalSessionModel | undefined;
  settings: TerminalSettings;
  onRunCommand: (sessionId: string, command: string) => void;
  onClearSession: (sessionId: string) => void;
  onTabComplete: (sessionId: string, partial: string) => string;
  onCreateSession: () => void;
  onOpenDrawer: () => void;
}

const TONE_CLASS: Record<string, string> = {
  default: 'text-[#E6EDF3]',
  muted: 'text-[#8B949E]',
  success: 'text-[#4ADE80]',
  warn: 'text-[#FACC15]',
  error: 'text-[#FF6B6B]',
  accent: 'text-white',
};

function shortCwd(cwd: string): string {
  if (cwd === APP_HOME) return '~';
  if (cwd.startsWith(`${APP_HOME}/`)) return `~/${cwd.slice(APP_HOME.length + 1)}`;
  return cwd;
}

export function TerminalView({
  session,
  settings,
  onRunCommand,
  onClearSession,
  onTabComplete,
  onCreateSession,
  onOpenDrawer,
}: TerminalViewProps) {
  const [buffer, setBuffer] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [multilineAcc, setMultilineAcc] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [ctrlActive, setCtrlActive] = useState(false);
  const [altActive, setAltActive] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [session?.lines.length, session?.id, buffer, multilineAcc]);

  useEffect(() => {
    setBuffer('');
    setCursorPos(0);
    setMultilineAcc('');
    setHistoryIndex(-1);
  }, [session?.id]);

  // Keep subtle terminal input focused on click unless user is selecting text to copy
  const handleTerminalClick = () => {
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    inputRef.current?.focus();
  };

  if (!session) {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center bg-black px-6 text-center font-mono">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open terminal menu"
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded text-[#9CA3AF] hover:bg-[#161616] hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>
        <p className="text-sm text-[#E6EDF3]">No active terminal session.</p>
        <button
          type="button"
          onClick={onCreateSession}
          className="mt-4 rounded border border-[#2F2F2F] bg-[#141414] px-4 py-2 text-xs text-[#4ADE80] hover:bg-[#1E1E1E]"
        >
          NEW SESSION
        </button>
      </div>
    );
  }

  const promptPath = shortCwd(session.cwd);
  const promptPrefix = multilineAcc ? '> ' : '$ ';

  const commitLine = (line: string) => {
    if (line.endsWith('\\') && !line.endsWith('\\\\')) {
      const stripped = line.slice(0, -1);
      setMultilineAcc((prev) => `${prev}${stripped} `);
      setBuffer('');
      setCursorPos(0);
      return;
    }
    const full = `${multilineAcc}${line}`;
    setMultilineAcc('');
    setBuffer('');
    setCursorPos(0);
    setHistoryIndex(-1);
    setCtrlActive(false);
    setAltActive(false);
    onRunCommand(session.id, full);
  };

  const applyControlChar = (key: string) => {
    const lower = key.toLowerCase();
    setCtrlActive(false);
    if (lower === 'c') {
      setMultilineAcc('');
      setBuffer('');
      setCursorPos(0);
      onRunCommand(session.id, '^C');
    } else if (lower === 'l') {
      onClearSession(session.id);
    } else if (lower === 'd') {
      onRunCommand(session.id, 'echo "^D (session stays active)"');
    } else if (lower === 'u') {
      setBuffer('');
      setCursorPos(0);
    } else if (lower === 'a') {
      setCursorPos(0);
    } else if (lower === 'e') {
      setCursorPos(buffer.length);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.length === 1) {
      e.preventDefault();
      applyControlChar(e.key);
      return;
    }

    if (ctrlActive && e.key.length === 1) {
      e.preventDefault();
      applyControlChar(e.key);
      return;
    }

    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        commitLine(buffer);
        break;
      case 'Tab': {
        e.preventDefault();
        const completed = onTabComplete(session.id, buffer);
        setBuffer(completed);
        setCursorPos(completed.length);
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (session.history.length === 0) return;
        const nextIdx = historyIndex < session.history.length - 1 ? historyIndex + 1 : historyIndex;
        const entry = session.history[session.history.length - 1 - nextIdx] ?? '';
        setHistoryIndex(nextIdx);
        setBuffer(entry);
        setCursorPos(entry.length);
        break;
      }
      case 'ArrowDown': {
        e.preventDefault();
        if (historyIndex <= 0) {
          setHistoryIndex(-1);
          setBuffer('');
          setCursorPos(0);
        } else {
          const nextIdx = historyIndex - 1;
          const entry = session.history[session.history.length - 1 - nextIdx] ?? '';
          setHistoryIndex(nextIdx);
          setBuffer(entry);
          setCursorPos(entry.length);
        }
        break;
      }
      case 'ArrowLeft':
        e.preventDefault();
        setCursorPos((p) => Math.max(0, p - 1));
        break;
      case 'ArrowRight':
        e.preventDefault();
        setCursorPos((p) => Math.min(buffer.length, p + 1));
        break;
      case 'Home':
        e.preventDefault();
        setCursorPos(0);
        break;
      case 'End':
        e.preventDefault();
        setCursorPos(buffer.length);
        break;
      case 'PageUp':
        e.preventDefault();
        if (scrollRef.current) scrollRef.current.scrollTop -= 320;
        break;
      case 'PageDown':
        e.preventDefault();
        if (scrollRef.current) scrollRef.current.scrollTop += 320;
        break;
      case 'Escape':
        setCtrlActive(false);
        setAltActive(false);
        break;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (altActive) {
      setAltActive(false);
      return;
    }
    const val = e.target.value;
    setBuffer(val);
    setCursorPos(e.target.selectionStart ?? val.length);
  };

  const handleExtraKey = (value: string, _sequence: string) => {
    inputRef.current?.focus();
    switch (value) {
      case 'ESC':
        setCtrlActive(false);
        setAltActive(false);
        break;
      case 'TAB': {
        const completed = onTabComplete(session.id, buffer);
        setBuffer(completed);
        setCursorPos(completed.length);
        break;
      }
      case 'UP': {
        if (session.history.length === 0) return;
        const nextIdx = historyIndex < session.history.length - 1 ? historyIndex + 1 : historyIndex;
        const entry = session.history[session.history.length - 1 - nextIdx] ?? '';
        setHistoryIndex(nextIdx);
        setBuffer(entry);
        setCursorPos(entry.length);
        break;
      }
      case 'DOWN': {
        if (historyIndex <= 0) {
          setHistoryIndex(-1);
          setBuffer('');
          setCursorPos(0);
        } else {
          const nextIdx = historyIndex - 1;
          const entry = session.history[session.history.length - 1 - nextIdx] ?? '';
          setHistoryIndex(nextIdx);
          setBuffer(entry);
          setCursorPos(entry.length);
        }
        break;
      }
      case 'LEFT':
        setCursorPos((p) => Math.max(0, p - 1));
        break;
      case 'RIGHT':
        setCursorPos((p) => Math.min(buffer.length, p + 1));
        break;
      case 'HOME':
        setCursorPos(0);
        break;
      case 'END':
        setCursorPos(buffer.length);
        break;
      case 'PGUP':
        if (scrollRef.current) scrollRef.current.scrollTop -= 320;
        break;
      case 'PGDN':
        if (scrollRef.current) scrollRef.current.scrollTop += 320;
        break;
      default: {
        const next = buffer.slice(0, cursorPos) + value + buffer.slice(cursorPos);
        setBuffer(next);
        setCursorPos(cursorPos + value.length);
        break;
      }
    }
  };

  const beforeCursor = buffer.slice(0, cursorPos);
  const atCursor = buffer[cursorPos] ?? ' ';
  const afterCursor = buffer.slice(cursorPos + 1);

  return (
    <div className="relative flex h-full w-full flex-col bg-black">
      {/* Subtle floating Termux menu button (occupies zero vertical bar space) */}
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Open sessions menu"
        className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded bg-black/60 text-[#9CA3AF] transition-colors hover:bg-[#171717] hover:text-white"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Scrollable full-screen terminal viewport */}
      <div
        ref={scrollRef}
        data-testid="terminal-output"
        onClick={handleTerminalClick}
        className="terminal-scroll flex-1 cursor-text overflow-y-auto px-2.5 py-2 pr-11 font-mono select-text"
        style={{ fontSize: `${settings.fontSizePx}px`, lineHeight: 1.4 }}
      >
        {session.lines.map((line) => {
          // Format echoed prompt lines in classic Termux green/white styling
          if (line.text.startsWith('$ ')) {
            return (
              <div key={line.id} className="whitespace-pre-wrap break-words">
                <span className="text-[#4ADE80]">$ </span>
                <span className="text-white">{line.text.slice(2)}</span>
              </div>
            );
          }
          return (
            <div key={line.id} className={`whitespace-pre-wrap break-words ${TONE_CLASS[line.tone ?? 'default']}`}>
              {line.text || '\u00A0'}
            </div>
          );
        })}

        {/* Active inline prompt line (immediate single-echo display, no duplication) */}
        {session.resolution.status === 'resolved' ? (
          <div className="whitespace-pre-wrap break-words" data-testid="active-prompt-line">
            {!multilineAcc && <span className="text-[#4ADE80]">{promptPath} </span>}
            <span className="text-white font-semibold">{promptPrefix}</span>
            <span className="text-white">{beforeCursor}</span>
            <span className="inline-block min-w-[0.6ch] bg-[#E6EDF3] text-black align-bottom">
              {atCursor}
            </span>
            <span className="text-white">{afterCursor}</span>
          </div>
        ) : (
          <div className="mt-2 text-[#FF6B6B]">
            Bootstrap missing — open menu → Storage & pkg to inspect resolver.
          </div>
        )}

        {/* Hidden single input sink bound to buffer for full IME, backspace, paste, and hardware keys */}
        <input
          ref={inputRef}
          id="terminal-cmd-input"
          aria-label="Terminal input"
          type="text"
          value={buffer}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onSelect={(e) => setCursorPos(e.currentTarget.selectionStart ?? buffer.length)}
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={session.resolution.status !== 'resolved'}
          className="fixed -left-[9999px] h-px w-px opacity-0"
        />
      </div>

      {/* Compact 2-row Termux extra-keys toolbar */}
      {settings.showExtraKeys && (
        <ExtraKeysToolbar
          ctrlActive={ctrlActive}
          altActive={altActive}
          onToggleCtrl={() => setCtrlActive((v) => !v)}
          onToggleAlt={() => setAltActive((v) => !v)}
          onKey={handleExtraKey}
        />
      )}
    </div>
  );
}
