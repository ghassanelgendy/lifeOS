import { HealthConnectCard } from '../components/health/HealthConnectCard';
import WebHealth from './Health.web';

/** Android (M3): Bio-Metrics / Health screen with the Health Connect sync card and M3 theme. */
export default function Health() {
  return (
    <div data-m3-page="health" className="space-y-4">
      <HealthConnectCard />
      <WebHealth />
    </div>
  );
}
