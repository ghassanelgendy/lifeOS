import { HealthConnectCard } from '../components/health/HealthConnectCard';
import WebHealth from './Health.web';

/** Android: the web screen with the Health Connect sync card above it. */
export default function Health() {
  return (
    <div className="space-y-4">
      <div className="mx-auto w-full max-w-7xl px-3 sm:px-6">
        <HealthConnectCard />
      </div>
      <WebHealth />
    </div>
  );
}
