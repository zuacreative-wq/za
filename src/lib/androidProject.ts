import JSZip from 'jszip';
import workflowRaw from '../../.github/workflows/android-build.yml?raw';

const textGlob = import.meta.glob(
  [
    '/android-project/**/*',
    '!/android-project/**/*.so',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
) as Record<string, string>;

const binaryGlob = import.meta.glob('/android-project/**/*.so', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export interface ProjectFile {
  path: string;
  name: string;
  group: 'Kotlin Source' | 'Native C / JNI' | 'Gradle Build' | 'CI & Docs';
  content: string;
  binaryUrl?: string;
  binarySize?: number;
}

const KNOWN_BINARY_SIZES: Record<string, number> = {
  'app/src/main/jniLibs/arm64-v8a/libproot.so': 295928,
  'app/src/main/jniLibs/arm64-v8a/libproot-loader.so': 18136,
  'app/src/main/jniLibs/arm64-v8a/libandroid-shmem.so': 14432,
  'app/src/main/jniLibs/arm64-v8a/libtalloc.so': 34096,
};

function classifyGroup(path: string): ProjectFile['group'] {
  if (path.endsWith('.kt') || path.endsWith('.xml')) return 'Kotlin Source';
  if (
    path.endsWith('.c') ||
    path.endsWith('.h') ||
    path.endsWith('.so') ||
    path.endsWith('.sha256') ||
    path.endsWith('CMakeLists.txt')
  ) {
    return 'Native C / JNI';
  }
  if (path.includes('gradle') || path.endsWith('.pro') || path.endsWith('gradlew')) return 'Gradle Build';
  return 'CI & Docs';
}

function isExecutableScript(path: string): boolean {
  return path === 'gradlew' || path.endsWith('/gradlew') || path.endsWith('.sh');
}

export function getAndroidProjectFiles(): ProjectFile[] {
  const entries = new Map<string, { content: string; binaryUrl?: string; binarySize?: number }>();

  for (const [fullPath, content] of Object.entries(textGlob)) {
    const clean = fullPath.replace(/^\/android-project\//, '');
    if (clean && typeof content === 'string') {
      entries.set(clean, { content });
    }
  }

  for (const [fullPath, url] of Object.entries(binaryGlob)) {
    const clean = fullPath.replace(/^\/android-project\//, '');
    if (clean && typeof url === 'string') {
      entries.set(clean, {
        content: `[Binary ARM64 ELF shared library — included byte-for-byte in ZIP export]\nPath: ${clean}\nVerify integrity with app/src/main/jniLibs/arm64-v8a/PROOT_CHECKSUMS.sha256`,
        binaryUrl: url,
        binarySize: KNOWN_BINARY_SIZES[clean],
      });
    }
  }

  // Explicitly include dotfile workflow so it is never dropped by glob filters
  if (typeof workflowRaw === 'string' && !entries.has('.github/workflows/android-build.yml')) {
    entries.set('.github/workflows/android-build.yml', { content: workflowRaw });
  }

  return Array.from(entries.entries())
    .map(([path, entry]) => ({
      path,
      name: path.split('/').pop() ?? path,
      group: classifyGroup(path),
      content: entry.content,
      binaryUrl: entry.binaryUrl,
      binarySize: entry.binarySize,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function downloadAndroidProjectZip(files: ProjectFile[] = getAndroidProjectFiles()): Promise<void> {
  const zip = new JSZip();
  for (const f of files) {
    const zipPath = `INFIN8-Terminal-Hub/${f.path}`;
    if (f.binaryUrl) {
      const res = await fetch(f.binaryUrl);
      if (!res.ok) throw new Error(`Failed to read binary asset ${f.path}`);
      const buf = await res.arrayBuffer();
      zip.file(zipPath, buf, { unixPermissions: '644' });
    } else {
      zip.file(zipPath, f.content, {
        unixPermissions: isExecutableScript(f.path) ? '755' : '644',
      });
    }
  }
  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'infin8-terminal-hub-android-project.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
