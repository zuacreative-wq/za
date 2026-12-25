import type { TerminalSettings } from '../types';

interface SettingsViewProps {
  settings: TerminalSettings;
  onUpdate: (patch: Partial<TerminalSettings>) => void;
  onResetWorkspace: () => void;
}

export function SettingsView({ settings, onUpdate, onResetWorkspace }: SettingsViewProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#1E2126] pb-5">
        <h2 className="text-2xl font-semibold tracking-tight text-[#F1F3F5]">Settings</h2>
        <p className="mt-1 text-sm text-[#8E95A2]">
          Configure terminal typography, keyboard toolbar, shell resolution order, and local preview state.
        </p>
      </div>

      <div className="divide-y divide-[#1E2126] rounded-lg border border-[#1E2126] bg-[#0B0D10]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <label htmlFor="font-size-range" className="text-sm font-medium text-[#F1F3F5]">
              Terminal Font Size
            </label>
            <p className="text-xs text-[#8E95A2]">Adjust monospace text density in the terminal buffer.</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="font-size-range"
              type="range"
              min={11}
              max={18}
              value={settings.fontSizePx}
              onChange={(e) => onUpdate({ fontSizePx: Number(e.target.value) })}
              className="accent-[#E5E8EC]"
            />
            <span className="w-12 text-right font-mono text-xs text-[#E5E8EC]">{settings.fontSizePx}px</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <label htmlFor="scrollback-select" className="text-sm font-medium text-[#F1F3F5]">
              Scrollback Buffer
            </label>
            <p className="text-xs text-[#8E95A2]">Maximum retained output lines per session.</p>
          </div>
          <select
            id="scrollback-select"
            value={settings.scrollbackLines}
            onChange={(e) => onUpdate({ scrollbackLines: Number(e.target.value) })}
            className="min-h-[38px] rounded-md border border-[#262B33] bg-[#060708] px-3 font-mono text-xs text-[#F1F3F5]"
          >
            <option value={250}>250 lines</option>
            <option value={500}>500 lines</option>
            <option value={1500}>1500 lines</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-medium text-[#F1F3F5]">Extra-Keys Toolbar</div>
            <p className="text-xs text-[#8E95A2]">Show ESC, TAB, CTRL, ALT, arrows, HOME, END, and shell symbols.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showExtraKeys}
            onClick={() => onUpdate({ showExtraKeys: !settings.showExtraKeys })}
            className={`min-h-[36px] rounded-md border px-3 text-xs font-medium transition-colors ${
              settings.showExtraKeys
                ? 'border-[#E5E8EC] bg-[#E5E8EC] text-[#060708]'
                : 'border-[#262B33] bg-[#060708] text-[#A3ABB8]'
            }`}
          >
            {settings.showExtraKeys ? 'Enabled' : 'Hidden'}
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div>
            <div className="text-sm font-medium text-[#F1F3F5]">Preferred Shell</div>
            <p className="text-xs text-[#8E95A2]">Auto inspects bash → zsh → fish → sh without requiring login.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['auto', 'bash', 'zsh', 'fish', 'sh'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onUpdate({ preferredShell: option })}
                className={`min-h-[36px] rounded-md border px-3 font-mono text-xs transition-colors ${
                  settings.preferredShell === option
                    ? 'border-[#E5E8EC] bg-[#E5E8EC] text-[#060708]'
                    : 'border-[#262B33] bg-[#060708] text-[#A3ABB8] hover:text-[#F1F3F5]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-medium text-[#F1F3F5]">Reset Preview Environment</div>
            <p className="text-xs text-[#8E95A2]">Restore default virtual filesystem and start a clean session.</p>
          </div>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="min-h-[38px] rounded-md border border-[#2C323C] bg-[#12151A] px-3.5 text-xs font-medium text-[#E5E8EC] hover:border-red-500/50 hover:text-red-300"
          >
            Reset Session
          </button>
        </div>
      </div>
    </div>
  );
}
