export interface KeySpec {
  label: string;
  value: string;
  sequence: string;
  isModifier?: boolean;
}

export const EXTRA_KEY_ROW_1: KeySpec[] = [
  { label: 'ESC', value: 'ESC', sequence: '\x1b' },
  { label: 'CTRL', value: 'CTRL', sequence: '', isModifier: true },
  { label: 'ALT', value: 'ALT', sequence: '', isModifier: true },
  { label: 'TAB', value: 'TAB', sequence: '\t' },
  { label: '-', value: '-', sequence: '-' },
  { label: '|', value: '|', sequence: '|' },
  { label: '↑', value: 'UP', sequence: '\x1b[A' },
];

export const EXTRA_KEY_ROW_2: KeySpec[] = [
  { label: '←', value: 'LEFT', sequence: '\x1b[D' },
  { label: '↓', value: 'DOWN', sequence: '\x1b[B' },
  { label: '→', value: 'RIGHT', sequence: '\x1b[C' },
  { label: 'HOME', value: 'HOME', sequence: '\x1b[H' },
  { label: 'END', value: 'END', sequence: '\x1b[F' },
  { label: 'PGUP', value: 'PGUP', sequence: '\x1b[5~' },
  { label: 'PGDN', value: 'PGDN', sequence: '\x1b[6~' },
];

interface ExtraKeysToolbarProps {
  ctrlActive: boolean;
  altActive: boolean;
  onToggleCtrl: () => void;
  onToggleAlt: () => void;
  onKey: (value: string, sequence: string) => void;
}

export function ExtraKeysToolbar({
  ctrlActive,
  altActive,
  onToggleCtrl,
  onToggleAlt,
  onKey,
}: ExtraKeysToolbarProps) {
  const renderRow = (keys: KeySpec[]) => (
    <div className="grid grid-cols-7 gap-[2px]">
      {keys.map((item) => {
        const active =
          (item.value === 'CTRL' && ctrlActive) || (item.value === 'ALT' && altActive);
        return (
          <button
            key={item.label}
            type="button"
            title={`${item.label}${item.sequence ? ` (${JSON.stringify(item.sequence)})` : ''}`}
            aria-label={item.value}
            aria-pressed={item.isModifier ? active : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (item.value === 'CTRL') onToggleCtrl();
              else if (item.value === 'ALT') onToggleAlt();
              else onKey(item.value, item.sequence);
            }}
            className={`flex h-[38px] items-center justify-center rounded-[3px] border font-mono text-[11px] font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#4ADE80] ${
              active
                ? 'border-[#4ADE80] bg-[#4ADE80] font-semibold text-black'
                : 'border-[#222222] bg-[#141414] text-[#E6EDF3] hover:bg-[#1E1E1E] active:bg-[#2A2A2A]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      role="toolbar"
      aria-label="Termux extra keys"
      className="shrink-0 space-y-[2px] border-t border-[#1D1D1D] bg-[#0A0A0A] px-[2px] py-[2px]"
    >
      {renderRow(EXTRA_KEY_ROW_1)}
      {renderRow(EXTRA_KEY_ROW_2)}
    </div>
  );
}
