import { useUIStore } from '../stores/useUIStore';

let applying = false;

/** True while a value that came from the server is being put in the store (it must not be re-saved). */
export const applyingRemoteUi = () => applying;

export function applyRemoteUiPatch(patch: Partial<ReturnType<typeof useUIStore.getState>>): void {
  applying = true;
  try {
    useUIStore.setState(patch);
  } finally {
    applying = false;
  }
}
