import { APP_HOME, APP_PREFIX, APP_BIN, APP_TMP, type FsEntry } from './shellResolver';

export type OutputTone = 'default' | 'muted' | 'success' | 'warn' | 'error' | 'accent';

export interface TerminalLine {
  id: string;
  text: string;
  tone?: OutputTone;
}

export interface CommandResult {
  lines: TerminalLine[];
  cwd: string;
  clear?: boolean;
  env: Record<string, string>;
  fs: Record<string, FsEntry>;
}

let lineCounter = 0;
export function makeLine(text: string, tone: OutputTone = 'default'): TerminalLine {
  lineCounter += 1;
  return { id: `ln-${lineCounter}`, text, tone };
}

export function createInitialFs(): Record<string, FsEntry> {
  return {
    '/': { kind: 'dir', mode: 'drwxr-xr-x' },
    '/data': { kind: 'dir', mode: 'drwxr-xr-x' },
    '/data/data': { kind: 'dir', mode: 'drwxr-xr-x' },
    '/data/data/com.infin8.termux': { kind: 'dir', mode: 'drwx------' },
    '/data/data/com.infin8.termux/files': { kind: 'dir', mode: 'drwx------' },
    [APP_HOME]: { kind: 'dir', mode: 'drwx------' },
    [`${APP_HOME}/.bashrc`]: {
      kind: 'file',
      mode: '-rw-------',
      content: 'export TERM=xterm-256color\nalias ll="ls -la"\n',
    },
    [`${APP_HOME}/notes.txt`]: {
      kind: 'file',
      mode: '-rw-r--r--',
      content: 'INFIN8 Terminal Hub\nTarget: Samsung Galaxy A07 (ARM64 / Android 17)\nPackage: com.infin8.termux\n',
    },
    [`${APP_HOME}/projects`]: { kind: 'dir', mode: 'drwxr-xr-x' },
    [`${APP_HOME}/projects/verify.sh`]: {
      kind: 'file',
      mode: '-rwxr-xr-x',
      content: '#!/data/data/com.infin8.termux/files/usr/bin/bash\necho "INFIN8 environment OK"\n',
    },
    [APP_PREFIX]: { kind: 'dir', mode: 'drwx------' },
    [APP_BIN]: { kind: 'dir', mode: 'drwx------' },
    [APP_TMP]: { kind: 'dir', mode: 'drwx------' },
    [`${APP_BIN}/bash`]: { kind: 'file', mode: '-rwxr-xr-x', content: '[ARM64 ELF placeholder in preview]' },
    [`${APP_BIN}/sh`]: { kind: 'file', mode: '-rwxr-xr-x', content: '[ARM64 ELF placeholder in preview]' },
    [`${APP_BIN}/ls`]: { kind: 'file', mode: '-rwxr-xr-x', content: '[ARM64 ELF placeholder in preview]' },
    [`${APP_BIN}/pkg`]: { kind: 'file', mode: '-rwxr-xr-x', content: '[Termux package wrapper]' },
  };
}

export function normalizePath(input: string, cwd: string): string {
  const expanded = input.startsWith('~') ? APP_HOME + input.slice(1) : input;
  const raw = expanded.startsWith('/') ? expanded : `${cwd}/${expanded}`;
  const parts = raw.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return '/' + stack.join('/');
}

function listChildren(dir: string, fs: Record<string, FsEntry>): string[] {
  const prefix = dir === '/' ? '/' : `${dir}/`;
  const names = new Set<string>();
  for (const key of Object.keys(fs)) {
    if (!key.startsWith(prefix) || key === dir) continue;
    const rest = key.slice(prefix.length);
    const first = rest.split('/')[0];
    if (first) names.add(first);
  }
  return Array.from(names).sort();
}

export function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) tokens.push(current);
  return tokens;
}

export function executeCommand(
  rawLine: string,
  state: { cwd: string; env: Record<string, string>; fs: Record<string, FsEntry>; history: string[]; shellName: string }
): CommandResult {
  const trimmed = rawLine.trim();
  const fs = { ...state.fs };
  const env = { ...state.env };
  let cwd = state.cwd;

  if (!trimmed) {
    return { lines: [], cwd, env, fs };
  }

  // Handle chained && commands cleanly
  if (trimmed.includes('&&')) {
    const segments = trimmed.split('&&');
    const allLines: TerminalLine[] = [];
    let currentCwd = cwd;
    let currentEnv = env;
    let currentFs = fs;
    for (const seg of segments) {
      const res = executeCommand(seg, { ...state, cwd: currentCwd, env: currentEnv, fs: currentFs });
      allLines.push(...res.lines);
      currentCwd = res.cwd;
      currentEnv = res.env;
      currentFs = res.fs;
      if (res.clear) return { ...res, lines: allLines };
    }
    return { lines: allLines, cwd: currentCwd, env: currentEnv, fs: currentFs };
  }

  const tokens = tokenizeCommand(trimmed);
  const cmd = tokens[0];
  const args = tokens.slice(1).map((t) =>
    t.replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, key) => env[key] ?? '')
  );

  switch (cmd) {
    case 'clear':
      return { lines: [], cwd, clear: true, env, fs };

    case 'pwd':
      return { lines: [makeLine(cwd)], cwd, env, fs };

    case 'echo':
      return { lines: [makeLine(args.join(' '))], cwd, env, fs };

    case 'whoami':
      return { lines: [makeLine('u0_a312')], cwd, env, fs };

    case 'id':
      return { lines: [makeLine('uid=10312(u0_a312) gid=10312(u0_a312) groups=10312(u0_a312),3003(inet)')], cwd, env, fs };

    case 'uname':
      if (args.includes('-a')) {
        return {
          lines: [makeLine('Linux localhost 6.6.30-android17-exynos #1 SMP PREEMPT aarch64 Android (browser preview)')],
          cwd,
          env,
          fs,
        };
      }
      return { lines: [makeLine('Linux')], cwd, env, fs };

    case 'bash':
      if (args.includes('--version')) {
        return {
          lines: [
            makeLine('GNU bash, version 5.2.37(1)-release (aarch64-unknown-linux-android)', 'accent'),
            makeLine('Browser preview emulation — real ARM64 binary runs via libinfin8_pty.so on Android.', 'muted'),
          ],
          cwd,
          env,
          fs,
        };
      }
      return { lines: [makeLine(`bash: interactive shell already active (${state.shellName})`, 'muted')], cwd, env, fs };

    case 'which': {
      const target = args[0];
      if (!target) return { lines: [], cwd, env, fs };
      const binPath = `${APP_BIN}/${target}`;
      if (fs[binPath]) return { lines: [makeLine(binPath)], cwd, env, fs };
      return { lines: [makeLine(`which: no ${target} in (${env.PATH ?? ''})`, 'warn')], cwd, env, fs };
    }

    case 'env':
      return {
        lines: Object.entries(env).map(([k, v]) => makeLine(`${k}=${v}`)),
        cwd,
        env,
        fs,
      };

    case 'export': {
      const out: TerminalLine[] = [];
      for (const a of args) {
        const eq = a.indexOf('=');
        if (eq > 0) {
          env[a.slice(0, eq)] = a.slice(eq + 1);
        } else {
          out.push(makeLine(`export: invalid syntax '${a}'`, 'warn'));
        }
      }
      return { lines: out, cwd, env, fs };
    }

    case 'ls': {
      const showAll = args.some((a) => a.startsWith('-') && a.includes('a'));
      const longFmt = args.some((a) => a.startsWith('-') && a.includes('l'));
      const pathArg = args.find((a) => !a.startsWith('-'));
      const target = pathArg ? normalizePath(pathArg, cwd) : cwd;
      const entry = fs[target];
      if (!entry) {
        return { lines: [makeLine(`ls: cannot access '${pathArg ?? target}': No such file or directory`, 'error')], cwd, env, fs };
      }
      if (entry.kind === 'file') {
        return { lines: [makeLine(target.split('/').pop() ?? target)], cwd, env, fs };
      }
      let names = listChildren(target, fs);
      if (!showAll) names = names.filter((n) => !n.startsWith('.'));
      if (longFmt) {
        const lines = names.map((name) => {
          const full = target === '/' ? `/${name}` : `${target}/${name}`;
          const item = fs[full];
          const size = item.kind === 'dir' ? 4096 : (item.content?.length ?? 0);
          return makeLine(
            `${item.mode}  u0_a312  ${String(size).padStart(5, ' ')}  ${name}${item.kind === 'dir' ? '/' : ''}`,
            item.kind === 'dir' ? 'accent' : 'default'
          );
        });
        return { lines, cwd, env, fs };
      }
      return {
        lines: names.length > 0
          ? [makeLine(names.map((n) => (fs[target === '/' ? `/${n}` : `${target}/${n}`]?.kind === 'dir' ? `${n}/` : n)).join('  '))]
          : [],
        cwd,
        env,
        fs,
      };
    }

    case 'cd': {
      const targetRaw = args[0] ?? APP_HOME;
      const next = normalizePath(targetRaw, cwd);
      const entry = fs[next];
      if (!entry) {
        return { lines: [makeLine(`bash: cd: ${targetRaw}: No such file or directory`, 'error')], cwd, env, fs };
      }
      if (entry.kind !== 'dir') {
        return { lines: [makeLine(`bash: cd: ${targetRaw}: Not a directory`, 'error')], cwd, env, fs };
      }
      return { lines: [], cwd: next, env, fs };
    }

    case 'mkdir': {
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        return { lines: [makeLine('mkdir: missing operand', 'error')], cwd, env, fs };
      }
      const out: TerminalLine[] = [];
      for (const raw of targets) {
        const dest = normalizePath(raw, cwd);
        if (fs[dest]) {
          out.push(makeLine(`mkdir: cannot create directory '${raw}': File exists`, 'error'));
        } else {
          fs[dest] = { kind: 'dir', mode: 'drwxr-xr-x' };
        }
      }
      return { lines: out, cwd, env, fs };
    }

    case 'cat': {
      if (args.length === 0) return { lines: [makeLine('cat: missing file operand', 'warn')], cwd, env, fs };
      const target = normalizePath(args[0], cwd);
      const entry = fs[target];
      if (!entry) return { lines: [makeLine(`cat: ${args[0]}: No such file or directory`, 'error')], cwd, env, fs };
      if (entry.kind === 'dir') return { lines: [makeLine(`cat: ${args[0]}: Is a directory`, 'error')], cwd, env, fs };
      return {
        lines: (entry.content ?? '').split('\n').filter((l, i, arr) => i < arr.length - 1 || l !== '').map((l) => makeLine(l)),
        cwd,
        env,
        fs,
      };
    }

    case 'rm': {
      const recursive = args.some((a) => a.startsWith('-') && (a.includes('r') || a.includes('R')));
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) return { lines: [makeLine('rm: missing operand', 'error')], cwd, env, fs };
      const out: TerminalLine[] = [];
      for (const raw of targets) {
        const dest = normalizePath(raw, cwd);
        if (!fs[dest]) {
          out.push(makeLine(`rm: cannot remove '${raw}': No such file or directory`, 'error'));
          continue;
        }
        if (fs[dest].kind === 'dir' && !recursive) {
          out.push(makeLine(`rm: cannot remove '${raw}': Is a directory`, 'error'));
          continue;
        }
        for (const k of Object.keys(fs)) {
          if (k === dest || k.startsWith(`${dest}/`)) delete fs[k];
        }
      }
      return { lines: out, cwd, env, fs };
    }

    case 'cp': {
      if (args.length < 2) return { lines: [makeLine('cp: missing file operand', 'error')], cwd, env, fs };
      const src = normalizePath(args[0], cwd);
      const dst = normalizePath(args[1], cwd);
      if (!fs[src]) return { lines: [makeLine(`cp: cannot stat '${args[0]}': No such file or directory`, 'error')], cwd, env, fs };
      fs[dst] = { ...fs[src] };
      return { lines: [], cwd, env, fs };
    }

    case 'mv': {
      if (args.length < 2) return { lines: [makeLine('mv: missing file operand', 'error')], cwd, env, fs };
      const src = normalizePath(args[0], cwd);
      const dst = normalizePath(args[1], cwd);
      if (!fs[src]) return { lines: [makeLine(`mv: cannot stat '${args[0]}': No such file or directory`, 'error')], cwd, env, fs };
      fs[dst] = { ...fs[src] };
      delete fs[src];
      return { lines: [], cwd, env, fs };
    }

    case 'chmod': {
      if (args.length < 2) return { lines: [makeLine('chmod: missing operand', 'error')], cwd, env, fs };
      const target = normalizePath(args[1], cwd);
      if (!fs[target]) return { lines: [makeLine(`chmod: cannot access '${args[1]}': No such file or directory`, 'error')], cwd, env, fs };
      const prefixChar = fs[target].kind === 'dir' ? 'd' : '-';
      fs[target] = {
        ...fs[target],
        mode: args[0].includes('x') || args[0] === '755' ? `${prefixChar}rwxr-xr-x` : `${prefixChar}rw-r--r--`,
      };
      return { lines: [], cwd, env, fs };
    }

    case 'grep': {
      if (args.length < 2) return { lines: [makeLine('usage: grep <pattern> <file>', 'warn')], cwd, env, fs };
      const pattern = args[0];
      const target = normalizePath(args[1], cwd);
      const entry = fs[target];
      if (!entry || entry.kind !== 'file') {
        return { lines: [makeLine(`grep: ${args[1]}: No such file`, 'error')], cwd, env, fs };
      }
      const matches = (entry.content ?? '')
        .split('\n')
        .filter((l) => l.includes(pattern))
        .map((l) => makeLine(l, 'success'));
      return { lines: matches, cwd, env, fs };
    }

    case 'find': {
      const base = args[0] ? normalizePath(args[0], cwd) : cwd;
      const matches = Object.keys(fs)
        .filter((k) => k === base || k.startsWith(base === '/' ? '/' : `${base}/`))
        .sort()
        .map((k) => makeLine(k));
      return { lines: matches, cwd, env, fs };
    }

    case 'tar':
      return {
        lines: [makeLine(`tar: preview simulation only — real GNU tar executes on Android ARM64 bootstrap.`, 'muted')],
        cwd,
        env,
        fs,
      };

    case 'pkg':
      if (args[0] === 'update') {
        return {
          lines: [
            makeLine('[browser preview] Cannot execute native ARM64 proot/apt/dpkg binaries inside a web browser.', 'warn'),
            makeLine(`Current PREFIX: ${APP_PREFIX} (38 bytes)`, 'accent'),
            makeLine('Upstream PREFIX: /data/data/com.termux/files/usr (31 bytes — length mismatch +7)', 'muted'),
            makeLine('Real readelf audit (bootstrap-2026.02.12-r1+apt.android-7, SHA-256 ea2aeba8...93f4f3):', 'accent'),
            makeLine('  - bash: 13 hardcoded hits · DT_RUNPATH=/data/data/com.termux/files/usr/lib', 'muted'),
            makeLine('  - dpkg: 7 hardcoded hits  · libapt-pkg.so: 27 hardcoded hits', 'muted'),
            makeLine('  - bin/pkg shebang: #!/data/data/com.termux/files/usr/bin/bash (aborts if id -u == 0)', 'muted'),
            makeLine('Option B (PrefixIsolationManager.kt): proot 5.1.107.105 + loader + libandroid-shmem + libtalloc bundled (16 KB aligned).', 'success'),
            makeLine('Pending: push to GitHub Actions to build/verify APK, then run pkg update/install/remove on Galaxy A07.', 'muted'),
          ],
          cwd,
          env,
          fs,
        };
      }
      return {
        lines: [
          makeLine('usage: pkg update (browser preview reports readelf audit; native apt runs on Android)', 'muted'),
          makeLine(`PREFIX: ${APP_PREFIX}`, 'accent'),
        ],
        cwd,
        env,
        fs,
      };

    case 'history':
      return {
        lines: state.history.map((h, idx) => makeLine(` ${String(idx + 1).padStart(3, ' ')}  ${h}`)),
        cwd,
        env,
        fs,
      };

    case 'date':
      return { lines: [makeLine(new Date().toUTCString())], cwd, env, fs };

    case 'help':
      return {
        lines: [
          makeLine('INFIN8 Terminal Hub — Interactive Browser Preview Shell', 'accent'),
          makeLine('Supported preview commands:'),
          makeLine('  pwd, ls [-la], cd, mkdir, rm [-r], cp, mv, cat, echo, chmod'),
          makeLine('  grep, find, tar, bash --version, uname -a, which, env, export'),
          makeLine('  whoami, id, date, history, pkg, clear, help'),
          makeLine('Note: real Linux PTY execution runs inside libinfin8_pty.so on Android.', 'muted'),
        ],
        cwd,
        env,
        fs,
      };

    default:
      return {
        lines: [makeLine(`bash: ${cmd}: command not found (type 'help' for preview commands)`, 'error')],
        cwd,
        env,
        fs,
      };
  }
}

export function completeToken(partial: string, cwd: string, fs: Record<string, FsEntry>): string {
  const commands = [
    'pwd', 'ls', 'cd', 'mkdir', 'rm', 'cp', 'mv', 'cat', 'echo', 'chmod',
    'grep', 'find', 'tar', 'bash', 'uname', 'which', 'env', 'export',
    'whoami', 'id', 'date', 'history', 'pkg', 'clear', 'help',
  ];
  const parts = partial.split(' ');
  const last = parts[parts.length - 1];
  if (parts.length === 1) {
    const match = commands.find((c) => c.startsWith(last));
    if (match) return match;
  }
  const names = listChildren(cwd, fs);
  const pathMatch = names.find((n) => n.startsWith(last));
  if (pathMatch) {
    parts[parts.length - 1] = pathMatch;
    return parts.join(' ');
  }
  return partial;
}
