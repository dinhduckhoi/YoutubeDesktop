import { BrowserWindow, shell } from 'electron';

import { isAllowedYoutubeUrl } from '../shared/url-policy';

const YOUTUBE_HOME_URL = 'https://www.youtube.com';

export interface CreateWindowOptions {
  preloadPath: string;
  iconPath: string;
  shouldHideOnClose: () => boolean;
}

const openWindows = new Set<BrowserWindow>();

function openInDefaultBrowser(url: string): void {
  void shell.openExternal(url);
}

function getPrimaryWindow(): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((currentWindow) => !currentWindow.isDestroyed());
}

function revealWindow(window: BrowserWindow): void {
  if (window.isDestroyed()) {
    return;
  }

  if (window.isMinimized()) {
    window.restore();
  }

  if (!window.isVisible()) {
    window.show();
  }

  window.focus();
}

function wireWindowVisibility(window: BrowserWindow): void {
  const showWindow = () => {
    if (window.isDestroyed()) {
      return;
    }

    if (!window.isVisible()) {
      window.show();
    }

    window.focus();
  };

  window.once('ready-to-show', showWindow);
  window.webContents.once('dom-ready', showWindow);
  window.webContents.once('did-finish-load', showWindow);
}

function registerWindowSecurityHandlers(window: BrowserWindow, options: CreateWindowOptions): void {
  const { webContents } = window;

  // YouTube performs frequent dynamic navigations; adblock internals attach
  // additional lifecycle listeners over time. Raise this threshold to avoid
  // false-positive leak warnings while preserving listener behavior.
  webContents.setMaxListeners(50);

  webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  webContents.on('will-navigate', (event, url) => {
    if (!isAllowedYoutubeUrl(url)) {
      event.preventDefault();
      openInDefaultBrowser(url);
    }
  });

  webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedYoutubeUrl(url)) {
      const childWindow = createMainWindow(options);

      void childWindow.loadURL(url);

      return { action: 'deny' };
    }

    openInDefaultBrowser(url);
    return { action: 'deny' };
  });

  webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl) => {
    if (errorCode !== -3) {
      console.error('Failed to load page:', { errorCode, errorDescription, validatedUrl });
    }
  });

  webContents.on('render-process-gone', (_event, details) => {
    console.error('Renderer process exited:', details);
  });
}

function registerCloseToTrayHandler(window: BrowserWindow, options: CreateWindowOptions): void {
  window.on('close', (event) => {
    if (options.shouldHideOnClose() && !window.isDestroyed()) {
      event.preventDefault();
      window.hide();
    }
  });
}

export function createMainWindow(options: CreateWindowOptions): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1024,
    minHeight: 720,
    show: false,
    backgroundColor: '#0f0f0f',
    title: 'YouTube Desktop',
    icon: options.iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: options.preloadPath,
    },
  });

  openWindows.add(window);

  wireWindowVisibility(window);

  window.on('closed', () => {
    openWindows.delete(window);
  });

  registerCloseToTrayHandler(window, options);
  registerWindowSecurityHandlers(window, options);

  void window.loadURL(YOUTUBE_HOME_URL);

  return window;
}

export function focusOrCreateMainWindow(options: CreateWindowOptions): BrowserWindow {
  const existingWindow = getPrimaryWindow();

  if (existingWindow !== undefined) {
    revealWindow(existingWindow);
    return existingWindow;
  }

  return createMainWindow(options);
}

export function getMainWindow(): BrowserWindow | undefined {
  return getPrimaryWindow();
}

export function hideMainWindow(): void {
  const mainWindow = getPrimaryWindow();

  if (mainWindow !== undefined && !mainWindow.isDestroyed()) {
    mainWindow.hide();
  }
}

export function toggleMainWindowVisibility(options: CreateWindowOptions): BrowserWindow {
  const mainWindow = getPrimaryWindow();

  if (mainWindow === undefined) {
    return createMainWindow(options);
  }

  if (mainWindow.isVisible()) {
    mainWindow.hide();
    return mainWindow;
  }

  revealWindow(mainWindow);
  return mainWindow;
}

export function reloadMainWindow(): void {
  const mainWindow = getPrimaryWindow();

  if (mainWindow !== undefined && !mainWindow.isDestroyed()) {
    mainWindow.reload();
  }
}

export function toggleMainWindowDevTools(): void {
  const mainWindow = getPrimaryWindow();

  if (mainWindow !== undefined && !mainWindow.isDestroyed()) {
    mainWindow.webContents.toggleDevTools();
  }
}

export function getOpenWindowCount(): number {
  return openWindows.size;
}