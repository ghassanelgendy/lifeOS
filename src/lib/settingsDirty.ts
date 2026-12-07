/** Set while a change to the app settings has not reached the server; then the server copy is older. */
const KEY = 'lifeos_settings_dirty';

export function settingsDirty(userId: string): boolean {
  try {
    return localStorage.getItem(KEY) === userId;
  } catch {
    return false;
  }
}

export function setSettingsDirty(userId: string, dirty: boolean): void {
  try {
    if (dirty) localStorage.setItem(KEY, userId);
    else if (localStorage.getItem(KEY) === userId) localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable.
  }
}
