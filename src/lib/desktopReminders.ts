const KEY = 'desktop_reminders_enabled';

/** On unless the user switched reminders off in Settings. */
export function desktopRemindersEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setDesktopRemindersEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, String(enabled));
  } catch {
    // Storage blocked: reminders stay on for this run.
  }
}
