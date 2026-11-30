import TasksWeb from './Tasks.web';

/**
 * Android (M3) Tasks screen: wraps the shared Tasks workspace with M3 token mapping and swipeable
 * haptic rows (SwipeableRow.android.tsx). New tasks come from the navigation bar's `+`.
 */
export default function Tasks() {
  return (
    <div data-m3-page="tasks" className="relative flex h-full min-h-0 flex-col">
      <TasksWeb />
    </div>
  );
}
