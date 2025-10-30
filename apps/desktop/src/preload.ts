import { contextBridge, ipcRenderer } from 'electron';
import type { NoteSummary } from '@monolith/indexer';

type RefreshCallback = (payload: { notes: NoteSummary[] }) => void;

const refreshListeners = new Set<RefreshCallback>();

ipcRenderer.on('vault:refresh', (_event, payload) => {
  for (const listener of refreshListeners) {
    listener(payload);
  }
});

contextBridge.exposeInMainWorld('monolith', {
  getVersion: async () => ipcRenderer.invoke('app:get-version'),
  vault: {
    getDefaultPath: () => ipcRenderer.invoke('vault:get-default-path'),
    load: (path?: string) => ipcRenderer.invoke('vault:load', path),
    listNotes: () => ipcRenderer.invoke('vault:list'),
    getNote: (id: string) => ipcRenderer.invoke('vault:get-note', id),
    search: (query: string) => ipcRenderer.invoke('vault:search', query),
    getBacklinks: (id: string) => ipcRenderer.invoke('vault:backlinks', id),
    saveNote: (payload: { id: string; content: string }) =>
      ipcRenderer.invoke('vault:save-note', payload),
    onDidRefresh: (callback: RefreshCallback) => {
      refreshListeners.add(callback);
      return () => refreshListeners.delete(callback);
    }
  }
});
