import { promises as fs } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import fg from 'fast-glob';
import type { FSWatcher } from 'chokidar';
import { parseMarkdownNote, type ParsedNote } from '@monolith/parser';

export interface VaultLoadOptions {
  includePatterns?: string[];
  excludePatterns?: string[];
}

export interface VaultNoteFile {
  path: string;
  content: string;
}

export interface VaultLoadResult {
  root: string;
  notes: ParsedNote[];
  rawNotes: VaultNoteFile[];
  attachments: string[];
}

export type VaultChangeType = 'created' | 'updated' | 'deleted';

export interface VaultChangeEvent {
  type: VaultChangeType;
  path: string;
}

const DEFAULT_INCLUDE = ['**/*.md'];
const ATTACHMENT_GLOB = ['**/*', '!**/*.md', '!**/*.canvas', '!**/.git/**'];
const CANVAS_GLOB = ['**/*.canvas'];

export const loadVault = async (
  root: string,
  options: VaultLoadOptions = {}
): Promise<VaultLoadResult> => {
  const include = options.includePatterns ?? DEFAULT_INCLUDE;
  const exclude = options.excludePatterns ?? ['**/.git/**', '**/.obsidian/**'];

  const entries = await fg(include, {
    cwd: root,
    dot: false,
    ignore: exclude
  });

  const rawNotes: VaultNoteFile[] = [];
  for (const entry of entries) {
    const absolute = join(root, entry);
    const content = await fs.readFile(absolute, 'utf8');
    rawNotes.push({
      path: toVaultId(entry),
      content
    });
  }

  const parsedNotes = rawNotes.map((file) => parseMarkdownNote(file.path, file.content));

  const attachmentPaths = await fg([...ATTACHMENT_GLOB, ...CANVAS_GLOB], {
    cwd: root,
    dot: false,
    ignore: exclude
  });

  return {
    root,
    notes: parsedNotes,
    rawNotes,
    attachments: attachmentPaths.map((path) => toVaultId(path))
  };
};

export const saveVaultNote = async (root: string, path: string, content: string): Promise<void> => {
  const normalizedPath = normalize(path);
  const absolute = join(root, normalizedPath);
  await fs.mkdir(dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, content, 'utf8');
};

let chokidarModule: typeof import('chokidar') | null = null;

const ensureChokidar = async () => {
  if (!chokidarModule) {
    chokidarModule = await import('chokidar');
  }
  return chokidarModule;
};

export const watchVault = async (
  root: string,
  handler: (event: VaultChangeEvent) => void
): Promise<FSWatcher> => {
  const chokidar = await ensureChokidar();
  const watcher = chokidar.watch(DEFAULT_INCLUDE, {
    cwd: root,
    ignoreInitial: true,
    ignored: ['**/.git/**', '**/.obsidian/**']
  });

  watcher.on('add', (path) =>
    handler({
      type: 'created',
      path: toVaultId(path)
    })
  );
  watcher.on('change', (path) =>
    handler({
      type: 'updated',
      path: toVaultId(path)
    })
  );
  watcher.on('unlink', (path) =>
    handler({
      type: 'deleted',
      path: toVaultId(path)
    })
  );

  return watcher;
};

const toVaultId = (path: string) => normalize(path).replace(/\\/g, '/');
