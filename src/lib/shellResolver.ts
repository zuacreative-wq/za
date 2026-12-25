export interface FsEntry {
  kind: 'file' | 'dir';
  mode: string;
  content?: string;
}

export interface ShellConfig {
  preferredShell: 'auto' | 'bash' | 'zsh' | 'fish' | 'sh';
  bootstrapInstalled: boolean;
  loginBinaryPresent: boolean;
  allowSystemFallback: boolean;
  installedShells: Array<'bash' | 'zsh' | 'fish' | 'sh'>;
}

export type ShellResolution =
  | {
      status: 'resolved';
      executable: string;
      shellName: string;
      args: string[];
      env: Record<string, string>;
      isFallbackSystemShell: boolean;
      diagnostics: string[];
    }
  | {
      status: 'missing_bootstrap';
      message: string;
      searchedPaths: string[];
      remediation: string;
    };

export const APP_ID = 'com.infin8.termux';
export const APP_PREFIX = `/data/data/${APP_ID}/files/usr`;
export const APP_BIN = `${APP_PREFIX}/bin`;
export const APP_LIB = `${APP_PREFIX}/lib`;
export const APP_TMP = `${APP_PREFIX}/tmp`;
export const APP_HOME = `/data/data/${APP_ID}/files/home`;

const PRIORITY_ORDER: Array<'bash' | 'zsh' | 'fish' | 'sh'> = ['bash', 'zsh', 'fish', 'sh'];

export function resolveShell(config: ShellConfig): ShellResolution {
  const diagnostics: string[] = [];
  const searchedPaths: string[] = [];

  const loginPath = `${APP_BIN}/login`;
  if (config.bootstrapInstalled && config.loginBinaryPresent) {
    diagnostics.push(`Optional login binary present at ${loginPath} (bypassed for direct shell exec).`);
  } else {
    diagnostics.push(`Optional login binary absent at ${loginPath}; proceeding directly with shell resolution.`);
  }

  const candidates: Array<'bash' | 'zsh' | 'fish' | 'sh'> = [];
  if (config.preferredShell !== 'auto') {
    candidates.push(config.preferredShell);
  }
  for (const s of PRIORITY_ORDER) {
    if (!candidates.includes(s)) candidates.push(s);
  }

  for (const name of candidates) {
    const candidatePath = `${APP_BIN}/${name}`;
    searchedPaths.push(candidatePath);
    if (config.bootstrapInstalled && config.installedShells.includes(name)) {
      const args = name === 'sh' ? [candidatePath] : [candidatePath, '-l'];
      diagnostics.push(`Selected verified executable: ${candidatePath}`);
      return {
        status: 'resolved',
        executable: candidatePath,
        shellName: name,
        args,
        env: buildEnv(candidatePath),
        isFallbackSystemShell: false,
        diagnostics,
      };
    }
    diagnostics.push(`Skipped ${candidatePath}: missing`);
  }

  const systemSh = '/system/bin/sh';
  searchedPaths.push(systemSh);
  if (config.allowSystemFallback) {
    diagnostics.push(`Bootstrap shells missing in ${APP_BIN}; using ${systemSh} rescue fallback.`);
    return {
      status: 'resolved',
      executable: systemSh,
      shellName: 'sh (system fallback)',
      args: [systemSh],
      env: buildEnv(systemSh),
      isFallbackSystemShell: true,
      diagnostics,
    };
  }

  return {
    status: 'missing_bootstrap',
    message: `No executable Linux shell found under ${APP_BIN}.`,
    searchedPaths,
    remediation: 'Open Storage Setup to download and extract the official upstream Termux ARM64 bootstrap (bootstrap-aarch64.zip).',
  };
}

function buildEnv(shellPath: string): Record<string, string> {
  return {
    HOME: APP_HOME,
    PREFIX: APP_PREFIX,
    PATH: `${APP_BIN}:/system/bin:/system/xbin`,
    TMPDIR: APP_TMP,
    SHELL: shellPath,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    LANG: 'en_US.UTF-8',
    LD_LIBRARY_PATH: APP_LIB,
    ANDROID_ROOT: '/system',
    ANDROID_DATA: '/data',
    INFIN8_APP_ID: APP_ID,
    INFIN8_VERSION: '1.0.0',
  };
}
