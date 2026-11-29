import CalendarWeb from './Calendar.web';

/**
 * Android (M3) Calendar screen: Material 3 tonal surfaces, dynamic colour roles, and 360dp-safe
 * month grid & day agenda.
 */
export default function Calendar() {
  return (
    <div data-m3-page="calendar">
      <CalendarWeb />
    </div>
  );
}
