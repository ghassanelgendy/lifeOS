import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { isAndroidNative } from '../lib/androidAuth';
import { shouldShowPermissionsOnboarding } from '../lib/androidPermissions/permissions';
import { DEMO_MODE } from '../lib/demo/demoMode';

/** Android APK: after a user's first sign-in, show the permissions screen once. No-op elsewhere. */
export function AndroidOnboardingGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const show = shouldShowPermissionsOnboarding({
    isAndroid: isAndroidNative(),
    demoMode: DEMO_MODE,
    userId: user?.id,
  });
  return show ? <Navigate to="/permissions" replace /> : <>{children}</>;
}
