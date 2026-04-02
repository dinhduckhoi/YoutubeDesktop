import type { Session } from 'electron';

export function configureSessionSecurity(session: Session): void {
  session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
}