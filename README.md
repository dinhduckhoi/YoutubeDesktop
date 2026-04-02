# YouTube Desktop

A secure Electron + TypeScript desktop wrapper for YouTube with tray integration and ad/tracker blocking.

## Features

- Loads YouTube in a dedicated desktop app window
- System tray support (show/hide, reload, devtools, quit)
- Close-to-tray behavior for background use
- Adblock integration via `@ghostery/adblocker-electron`
- Secure Electron defaults:
  - `contextIsolation: true`
  - `nodeIntegration: false`
  - preload bridge with minimal API exposure
- Windows packaging via Electron Builder (`.exe`)

## Project Structure

```text
assets/               App icons
src/main/             Electron main process modules
src/preload/          Preload bridge
src/shared/           Shared types and URL policy
build/                Compiled TypeScript (generated)
dist/                 Packaged app artifacts (generated)
```

## Installation

```bash
npm install
```

## Development

```bash
npm start
```

This compiles TypeScript then launches Electron.

## Build and Distribution

Create Windows installer (`.exe`):

```bash
npm run dist
```

Create portable Windows executable:

```bash
npm run dist:portable
```

Create both installer and portable builds:

```bash
npm run dist:all
```

Artifacts are generated in `dist/`.

## Security Notes

- The renderer has no direct Node.js access.
- IPC is minimal and validates URLs before opening externally.
- The remote module is not used anywhere in this project.
  - In modern Electron versions, `enableRemoteModule` is removed/deprecated.
- Navigation is restricted to allowed YouTube-related domains.

## Screenshots

Add screenshots here:

- `docs/screenshot-main-window.png`
- `docs/screenshot-tray-menu.png`

## Disclaimer

This project is an unofficial desktop wrapper and is not affiliated with YouTube or Google.
You are responsible for complying with YouTube Terms of Service and all applicable laws/policies in your region.
