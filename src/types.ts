import type { FsEntry, ShellResolution } from './lib/shellResolver';
import type { TerminalLine } from './lib/virtualFs';

export type NavTab = 'terminal' | 'sessions' | 'storage' | 'apk' | 'files' | 'settings' | 'about';

export interface TerminalSessionModel {
  id: string;
  title: string;
  pid: number;
  cwd: string;
  shellName: string;
  resolution: ShellResolution;
  lines: TerminalLine[];
  history: string[];
  env: Record<string, string>;
  fs: Record<string, FsEntry>;
  createdAt: string;
  running: boolean;
}

export interface TerminalSettings {
  fontSizePx: number;
  scrollbackLines: number;
  showExtraKeys: boolean;
  preferredShell: 'auto' | 'bash' | 'zsh' | 'fish' | 'sh';
  bootstrapInstalled: boolean;
  loginBinaryPresent: boolean;
  allowSystemFallback: boolean;
  installedShells: Array<'bash' | 'zsh' | 'fish' | 'sh'>;
}
