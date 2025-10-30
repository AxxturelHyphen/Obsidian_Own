import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('monolith', {
  getVersion: async () => ipcRenderer.invoke('app:get-version')
});
