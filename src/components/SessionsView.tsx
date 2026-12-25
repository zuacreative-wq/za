import { useState } from 'react';
import { Plus, Trash2, Edit2, Check, ArrowUpRight } from 'lucide-react';
import type { TerminalSessionModel } from '../types';

interface SessionsViewProps {
  sessions: TerminalSessionModel[];
  activeId: string | null;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onClose: (id: string) => void;
}

export function SessionsView({
  sessions,
  activeId,
  onCreate,
  onSelect,
  onRename,
  onClose,
}: SessionsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2126] pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">Session Manager</h2>
          <p className="mt-1 text-sm text-[#8E95A2]">
            Manage concurrent interactive shells, isolated working directories, and command histories.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#E5E8EC] px-4 py-2 text-sm font-medium text-[#060708] transition-colors hover:bg-white whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Session
        </button>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-lg border border-[#1E2126] bg-[#0B0D10] p-10 text-center">
          <p className="text-base font-medium text-[#F1F3F5]">No open sessions</p>
          <p className="mt-1 text-sm text-[#8E95A2]">Create a session to launch a new resolved shell.</p>
          <button
            type="button"
            onClick={onCreate}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#E5E8EC] px-4 py-2 text-sm font-medium text-[#060708] hover:bg-white"
          >
            New Session
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#1E2126] rounded-lg border border-[#1E2126] bg-[#0B0D10]">
          {sessions.map((s) => {
            const isActive = s.id === activeId;
            const isEditing = editingId === s.id;
            return (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors ${
                  isActive ? 'bg-[#12151B]' : 'hover:bg-[#0F1216]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (draftTitle.trim()) onRename(s.id, draftTitle.trim());
                        setEditingId(null);
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        aria-label="Session title"
                        autoFocus
                        className="min-w-0 rounded border border-[#323842] bg-[#060708] px-2.5 py-1 text-sm text-[#F1F3F5] focus:border-[#E5E8EC] focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="Save session title"
                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded border border-[#323842] bg-[#161A21] text-[#F1F3F5]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#F1F3F5]">{s.title}</span>
                      {isActive && (
                        <span className="text-xs text-emerald-400">Active</span>
                      )}
                    </div>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#8E95A2]">
                    <span>{s.shellName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{s.cwd}</span>
                    <span aria-hidden="true">·</span>
                    <span>PID {s.pid}</span>
                    <span aria-hidden="true">·</span>
                    <span>{s.lines.length} lines</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelect(s.id)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#262B33] bg-[#12151A] px-3 text-xs font-medium text-[#E5E8EC] transition-colors hover:border-[#3E4552] hover:bg-[#191D24] whitespace-nowrap"
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${s.title}`}
                    onClick={() => {
                      setEditingId(s.id);
                      setDraftTitle(s.title);
                    }}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-[#262B33] bg-[#12151A] text-[#A3ABB8] transition-colors hover:text-[#F1F3F5]"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${s.title}`}
                    onClick={() => onClose(s.id)}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-[#262B33] bg-[#12151A] text-[#A3ABB8] transition-colors hover:border-red-500/50 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
