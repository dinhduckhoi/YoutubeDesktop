import { contextBridge, ipcRenderer } from 'electron';

import { IPC_CHANNELS, type YouTubeDesktopAPI } from '../shared/ipc';

async function openExternal(rawUrl: string): Promise<boolean> {
  return await ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL, rawUrl);
}

const api: YouTubeDesktopAPI = {
  getVersion: async () => {
    return await ipcRenderer.invoke(IPC_CHANNELS.GET_APP_VERSION);
  },
  openExternal,
};

contextBridge.exposeInMainWorld('youtubeDesktop', api);