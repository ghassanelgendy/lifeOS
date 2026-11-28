import { HealthConnectCard } from '../components/health/HealthConnectCard';
import WebSleep from './Sleep.web';

/** Android: the web screen with the Health Connect sync card above it. */
export default function Sleep() {
  return (
    <div className="space-y-4">
      <div className="mx-auto w-full max-w-7xl px-3 sm:px-6">
        <HealthConnectCard />
      </div>
      <WebSleep />
    </div>
  );
}
