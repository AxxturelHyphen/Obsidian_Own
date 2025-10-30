import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVault, saveVaultNote, watchVault } from '@monolith/fs';
import { VaultIndexer } from '@monolith/indexer';

const indexer = new VaultIndexer();
let currentVaultPath: string | null = null;
let watcher: Awaited<ReturnType<typeof watchVault>> | null = null;
let mainWindow: BrowserWindow | null = null;

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = fileURLToPath(new URL('../../..', import.meta.url));
const defaultVaultPath = join(projectRoot, 'docs', 'seed_vault');
const environmentVaultPath = process.env.MONOLITH_VAULT_PATH ?? null;

const loadVaultSnapshot = async (candidatePath?: string) => {
  const vaultPath = candidatePath ?? currentVaultPath ?? environmentVaultPath ?? defaultVaultPath;
  const snapshot = await loadVault(vaultPath);
  currentVaultPath = vaultPath;
  indexer.indexNotes(snapshot.notes);
  return {
    path: currentVaultPath,
    notes: indexer.listNotes(),
    initialNote: snapshot.notes[0] ?? null
  };
};

const refreshWatcher = async (vaultPath: string) => {
  if (watcher) {
    await watcher.close().catch(console.error);
  }
  watcher = await watchVault(vaultPath, async () => {
    await loadVaultSnapshot(vaultPath);
    mainWindow?.webContents.send('vault:refresh', {
      notes: indexer.listNotes()
    });
  });
};

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      preload: join(__dirname, 'preload.js')
    }
  });

  mainWindow = window;

  const url = process.env.DESKTOP_DEV_SERVER ?? `file://${join(__dirname, 'renderer/index.html')}`;
  window.loadURL(url).catch((error) => {
    console.error('Failed to load renderer', error);
  });
};

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    watcher?.close().catch(console.error);
    watcher = null;
    mainWindow = null;
    app.quit();
  }
});

ipcMain.handle('app:get-version', () => app.getVersion());

ipcMain.handle('vault:get-default-path', () => defaultVaultPath);

ipcMain.handle('vault:load', async (_event, requestedPath?: string) => {
  const snapshot = await loadVaultSnapshot(requestedPath);
  await refreshWatcher(snapshot.path);
  return snapshot;
});

ipcMain.handle('vault:list', () => indexer.listNotes());

ipcMain.handle('vault:get-note', (_event, id: string) => indexer.getNote(id));

ipcMain.handle('vault:search', (_event, query: string) => indexer.search(query));

ipcMain.handle('vault:backlinks', (_event, id: string) => ({
  backlinks: indexer.getBacklinks(id),
  unlinked: indexer.getUnlinkedMentions(id)
}));

ipcMain.handle('vault:save-note', async (_event, payload: { id: string; content: string }) => {
  if (!currentVaultPath) {
    throw new Error('No vault loaded');
  }
  const targetPath = payload.id;
  await saveVaultNote(currentVaultPath, targetPath, payload.content);
  await loadVaultSnapshot(currentVaultPath);
  return {
    note: indexer.getNote(payload.id),
    metadata: indexer.listNotes()
  };
});
