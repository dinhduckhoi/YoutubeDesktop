import { app, ipcMain, shell } from 'electron';

import { IPC_CHANNELS } from '../shared/ipc';
import { isSafeExternalUrl } from '../shared/url-policy';

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.GET_APP_VERSION, () => {
    return app.getVersion();
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL, async (_event, rawUrl: string) => {
    if (!isSafeExternalUrl(rawUrl)) {
      return false;
    }

    await shell.openExternal(rawUrl);
    return true;
  });
}