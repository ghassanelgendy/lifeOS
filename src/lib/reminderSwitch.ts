/**
 * "Reminders off" on this phone. The operating system permission stays granted, so without a saved
 * choice the next re-sync would schedule everything again.
 */
const KEY = 'lifeos_reminders_off';
export const REMINDERS_CHANGED = 'lifeos:remindersChanged';

export function remindersOff(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setRemindersOff(off: boolean): void {
  try {
    if (off) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: the choice lasts until the app closes.
  }
  announceReminderChange();
}

/** Asks the scheduler to run again (switch flipped, permission just granted). */
export function announceReminderChange(): void {
  window.dispatchEvent(new Event(REMINDERS_CHANGED));
}
