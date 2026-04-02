export const IPC_CHANNELS = {
  GET_APP_VERSION: 'app:get-version',
  OPEN_EXTERNAL: 'app:open-external',
} as const;

export interface YouTubeDesktopAPI {
  getVersion(): Promise<string>;
  openExternal(rawUrl: string): Promise<boolean>;
}