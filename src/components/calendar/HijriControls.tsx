import { useUIStore } from '../../stores/useUIStore';
import { cn } from '../ui/cn';

const OFFSETS: [number, string][] = [[-2, '-2 days'], [-1, '-1 day'], [0, '±0 days'], [1, '+1 day'], [2, '+2 days']];

/** Shows or hides Hijri dates, and shifts them to match the local moon sighting. */
export function HijriControls({ className, onClassName, offClassName }: {
  className: string;
  onClassName: string;
  offClassName: string;
}) {
  const show = useUIStore((s) => s.calendarShowHijri);
  const setShow = useUIStore((s) => s.setCalendarShowHijri);
  const offset = useUIStore((s) => s.calendarHijriOffset);
  const setOffset = useUIStore((s) => s.setCalendarHijriOffset);
  return (
    <>
      <button type="button" aria-pressed={show} onClick={() => setShow(!show)}
        className={cn(className, show ? onClassName : offClassName)}>
        Hijri
      </button>
      {show && (
        <select aria-label="Hijri date adjustment in days" title="Hijri date adjustment in days"
          value={offset} onChange={(e) => setOffset(Number(e.target.value))}
          className={cn(className, offClassName, 'bg-secondary')} dir="ltr">
          {OFFSETS.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
        </select>
      )}
    </>
  );
}
