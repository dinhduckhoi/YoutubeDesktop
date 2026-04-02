import { Menu, Tray } from 'electron';

import { getAppIconPath } from './assets';
import { focusOrCreateMainWindow, hideMainWindow, toggleMainWindowVisibility } from './window-manager';

export interface TrayController {
  dispose(): void;
}

export interface CreateTrayOptions {
  preloadPath: string;
  shouldHideOnClose: () => boolean;
  onQuit(): void;
  onReload(): void;
  onToggleDevTools(): void;
}

let trayInstance: Tray | null = null;

function buildContextMenu(options: CreateTrayOptions) {
  return Menu.buildFromTemplate([
    {
      label: 'Show App',
      click: () => {
        focusOrCreateMainWindow({
          preloadPath: options.preloadPath,
          iconPath: getAppIconPath(),
          shouldHideOnClose: options.shouldHideOnClose,
        });
      },
    },
    {
      label: 'Hide App',
      click: () => {
        hideMainWindow();
      },
    },
    { type: 'separator' },
    {
      label: 'Reload',
      click: () => {
        options.onReload();
      },
    },
    {
      label: 'Toggle DevTools',
      click: () => {
        options.onToggleDevTools();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        options.onQuit();
      },
    },
  ]);
}

function setTrayTooltip(tray: Tray): void {
  tray.setToolTip('YouTube Desktop');
}

function attachTrayEvents(tray: Tray, options: CreateTrayOptions): void {
  tray.on('click', () => {
    toggleMainWindowVisibility({
      preloadPath: options.preloadPath,
      iconPath: getAppIconPath(),
      shouldHideOnClose: options.shouldHideOnClose,
    });
  });

  tray.on('double-click', () => {
    focusOrCreateMainWindow({
      preloadPath: options.preloadPath,
      iconPath: getAppIconPath(),
      shouldHideOnClose: options.shouldHideOnClose,
    });
  });
}

export function initializeTray(options: CreateTrayOptions): TrayController {
  if (trayInstance !== null && !trayInstance.isDestroyed()) {
    return {
      dispose: () => {
        trayInstance?.destroy();
        trayInstance = null;
      },
    };
  }

  const tray = new Tray(getAppIconPath());
  trayInstance = tray;

  setTrayTooltip(tray);
  tray.setContextMenu(buildContextMenu(options));
  attachTrayEvents(tray, options);

  return {
    dispose: () => {
      if (trayInstance !== null && !trayInstance.isDestroyed()) {
        trayInstance.destroy();
      }

      trayInstance = null;
    },
  };
}

export function getTray(): Tray | null {
  return trayInstance;
}

export function disposeTray(): void {
  trayInstance?.destroy();
  trayInstance = null;
}