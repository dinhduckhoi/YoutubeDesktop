import { app, Menu, session } from 'electron';
import path from 'node:path';

import { getAppIconPath } from './assets';
import { startAdblockerInitialization, type AdblockerHandle } from './adblocker';
import { registerIpcHandlers } from './ipc';
import { configureSessionSecurity } from './security';
import { focusOrCreateMainWindow, reloadMainWindow, toggleMainWindowDevTools } from './window-manager';
import { disposeTray, initializeTray } from './tray';

const APP_NAME = 'YouTube Desktop';
const IS_ADBLOCK_ENABLED = process.env.YT_DESKTOP_ADBLOCK !== '0';
const IS_ADBLOCK_DEBUG_ENABLED = process.env.YT_DESKTOP_ADBLOCK_DEBUG === '1';

app.disableHardwareAcceleration();

let adblockerHandle: AdblockerHandle | null = null;
let appReadyPromise: Promise<void> | null = null;
let isQuitting = false;
let trayController: ReturnType<typeof initializeTray> | null = null;

function getPreloadPath(): string {
  return path.join(__dirname, '..', 'preload', 'preload.js');
}

function getMainWindowOptions() {
  return {
    preloadPath: getPreloadPath(),
    iconPath: getAppIconPath(),
    shouldHideOnClose: () => !isQuitting,
  };
}

function getAdblockerCachePath(): string {
  return path.join(app.getPath('userData'), 'adblocker-cache-v2.bin');
}

async function initializeApplication(): Promise<void> {
  app.setName(APP_NAME);
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.github.youtube-desktop');
  }

  Menu.setApplicationMenu(null);

  configureSessionSecurity(session.defaultSession);
  registerIpcHandlers();

  if (IS_ADBLOCK_ENABLED) {
    void startAdblockerInitialization(session.defaultSession, getAdblockerCachePath(), {
      debug: IS_ADBLOCK_DEBUG_ENABLED,
    })
      .then((adblockerResult) => {
        adblockerHandle = adblockerResult.handle;
        console.info('[adblock] ready with strategy:', adblockerResult.strategy);
      })
      .catch((error) => {
        console.error('[adblock] initialization failed; app will continue without blocking:', error);
      });
  } else {
    console.info('[adblock] disabled via YT_DESKTOP_ADBLOCK=0');
  }

  const mainWindow = focusOrCreateMainWindow(getMainWindowOptions());

  trayController = initializeTray({
    preloadPath: getPreloadPath(),
    shouldHideOnClose: () => !isQuitting,
    onQuit: () => {
      isQuitting = true;
      disposeTray();
      app.quit();
    },
    onReload: () => {
      reloadMainWindow();
    },
    onToggleDevTools: () => {
      toggleMainWindowDevTools();
    },
  });

  if (process.platform === 'darwin' && app.dock !== undefined) {
    app.dock.setIcon(getAppIconPath());
  }
}

function registerLifecycleEvents(): void {
  app.on('activate', () => {
    focusOrCreateMainWindow(getMainWindowOptions());
  });

  app.on('window-all-closed', () => {
    if (!isQuitting) {
      return;
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    adblockerHandle?.disable();
    adblockerHandle = null;

    trayController?.dispose();
    trayController = null;
  });

  app.on('second-instance', () => {
    focusOrCreateMainWindow(getMainWindowOptions());
  });
}

function registerProcessGuards(): void {
  process.on('unhandledRejection', (error) => {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes('Script failed to execute')) {
      // Known non-fatal renderer script injection rejection from third-party pages.
      // Keep this as debug-level noise so actual blocker failures remain visible.
      console.debug('[adblock] non-fatal renderer script rejection:', message);
      return;
    }

    console.error('Unhandled rejection:', error);
  });

  process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
  });
}

function bootstrap(): void {
  registerLifecycleEvents();
  registerProcessGuards();

  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  appReadyPromise = app.whenReady().then(async () => {
    await initializeApplication();
  });
}

bootstrap();

export function getAppReadyPromise(): Promise<void> | null {
  return appReadyPromise;
}
