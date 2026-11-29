import HabitsWeb from './Habits.web';

/**
 * Android (M3) Habits screen: applies Material 3 tonal cards, dynamic colour roles, 48dp touch
 * targets and completion haptics across habit lists and streak cards.
 */
export default function Habits() {
  return (
    <div data-m3-page="habits">
      <HabitsWeb />
    </div>
  );
}
