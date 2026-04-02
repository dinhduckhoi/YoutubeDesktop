import type { YouTubeDesktopAPI } from '../shared/ipc';

declare global {
  interface Window {
    youtubeDesktop: YouTubeDesktopAPI;
  }
}

export {};