import { HealthConnectCard } from '../components/health/HealthConnectCard';
import WebSleep from './Sleep.web';

/** Android (M3): Sleep screen with the Health Connect sync card and M3 theme. */
export default function Sleep() {
  return (
    <div data-m3-page="sleep" className="space-y-4">
      <HealthConnectCard />
      <WebSleep />
    </div>
  );
}
