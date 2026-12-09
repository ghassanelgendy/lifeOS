import { registerPlugin } from '@capacitor/core';

export interface IosNativeSessionConfig {
  userId: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  sessionJson: string;
}

export interface CompletedLockscreenAction {
  entity: 'task' | 'habit' | 'prayer';
  action: 'done' | 'skip';
  id: string;
  date?: string;
}

export interface LockscreenActionLabels {
  done: string;
  skip: string;
  postpone: string;
  snooze5: string;
}

export interface LifeOSIosBridgePluginType {
  configure(options: IosNativeSessionConfig): Promise<{ configured: boolean }>;
  clearSession(): Promise<void>;
  drainCompletedLockscreenActions(): Promise<{ actions: CompletedLockscreenAction[] }>;
  syncActionLabels(options: LockscreenActionLabels): Promise<void>;
}

export const LifeOSIosBridge = registerPlugin<LifeOSIosBridgePluginType>('LifeOSIosBridge');

interface SupabaseAuthLike {
  getSession(): Promise<{ data: { session: { user?: { id?: string } } | null } }>;
  onAuthStateChange(cb: (event: string, session: { user?: { id?: string } } | null) => void): unknown;
}

/** Mirrors Supabase session + backend config into iOS Keychain so lockscreen notification actions work even when terminated. */
export function installIosNativeSessionSync(
  auth: SupabaseAuthLike,
  supabaseUrl: string,
  supabaseAnonKey: string,
  bridge: Pick<LifeOSIosBridgePluginType, 'configure' | 'clearSession'> = LifeOSIosBridge,
) {
  const cleanUrl = supabaseUrl.trim().replace(/\/+$/, '');
  const cleanKey = supabaseAnonKey.trim();
  if (!cleanUrl || !cleanKey) return;

  const pushSession = (session: { user?: { id?: string } } | null) => {
    const userId = session?.user?.id;
    if (!session || !userId) return;
    void bridge
      .configure({
        userId,
        supabaseUrl: cleanUrl,
        supabaseAnonKey: cleanKey,
        sessionJson: JSON.stringify(session),
      })
      .catch(() => undefined);
  };

  void auth
    .getSession()
    .then(({ data }) => pushSession(data.session))
    .catch(() => undefined);

  auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      void bridge.clearSession().catch(() => undefined);
    } else if (session) {
      pushSession(session);
    }
  });
}
