import path from 'node:path';

export function getAssetPath(...segments: string[]): string {
  return path.join(__dirname, '..', '..', 'assets', ...segments);
}

export function getAppIconPath(): string {
  return process.platform === 'win32' ? getAssetPath('icon.ico') : getAssetPath('icon.png');
}