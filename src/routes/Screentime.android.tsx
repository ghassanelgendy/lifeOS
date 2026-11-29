import { AndroidUsageAccessCard } from '../components/screentime/AndroidUsageAccessCard';
import WebScreentime from './Screentime.web';

/**
 * Android (M3) Screen Time screen: displays the Android Usage Access & sync status card above the
 * M3-themed Screen Time charts and app breakdown.
 */
export default function Screentime() {
  return (
    <div data-m3-page="screentime" className="space-y-4">
      <AndroidUsageAccessCard />
      <WebScreentime />
    </div>
  );
}
