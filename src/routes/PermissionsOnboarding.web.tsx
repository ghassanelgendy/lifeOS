import { Navigate } from 'react-router-dom';

/** Only the Android APK has permissions to set up (see PermissionsOnboarding.android.tsx). */
export default function PermissionsOnboarding() {
  return <Navigate to="/" replace />;
}
