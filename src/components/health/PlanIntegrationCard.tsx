import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Input } from '../ui';
import { Card, SectionTitle } from '../ui/Card';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { useAuth } from '../../hooks/useAuth';
import { usePlanAnchors, usePlanSupport, useSetPlanHabit, type PlanHabitChange } from '../../hooks/usePlanHabits';
import { isPlanTime, planHabitId, PLAN_SOURCES, planPrefs, type PlanSource } from '../../lib/planHabits';
import { announceReminderChange } from '../../lib/reminderSwitch';
import { isOnline } from '../../lib/offlineSync';
import type { Habit } from '../../types/schema';

const COPY: Record<PlanSource, { title: string; about: string }> = {
  gym: { title: 'Gym', about: 'Due on your training days' },
  meals: { title: 'Meals', about: 'Done when every planned meal is ticked' },
  fasting: { title: 'Fasting', about: 'Due on your fasting days' },
};

/** Lets the user have gym, meals and fasting appear as habits or tasks. Hidden without database support. */
export function PlanIntegrationCard() {
  const supported = usePlanSupport();
  const { user } = useAuth();
  const anchors = usePlanAnchors(supported);
  const set = useSetPlanHabit();
  if (!supported || !user) return null;
  const offline = !isOnline();
  const busy = set.isPending || offline || !anchors.data;

  const change = async (next: PlanHabitChange) => {
    // The phone is asked for permission only when reminders are switched on.
    if (next.remind && Capacitor.isNativePlatform()) {
      const { display } = await LocalNotifications.requestPermissions();
      if (display === 'granted') announceReminderChange();
    }
    set.mutate(next);
  };

  return (
    <section aria-label="Show in my day">
      <SectionTitle>Show in my day</SectionTitle>
      <Card className="divide-y divide-separator">
        {PLAN_SOURCES.map((source) => {
          const row = anchors.data?.find((h) => h.id === planHabitId(user.id, source));
          const on = !!row && !row.is_archived;
          return (
            <div key={source} className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-body font-medium text-ink">{COPY[source].title}</p>
                  <p className="text-caption text-ink-3">{COPY[source].about}</p>
                </div>
                <Switch
                  label={COPY[source].title}
                  checked={on}
                  disabled={busy}
                  onChange={(enabled) => void change({ source, enabled })}
                />
              </div>
              {on && <Options source={source} row={row} busy={busy} change={(c) => void change(c)} />}
            </div>
          );
        })}
      </Card>
      {offline && <p className="pt-2 text-label text-ink-3">Connect to the internet to change this.</p>}
      {!Capacitor.isNativePlatform() && <p className="pt-2 text-caption text-ink-3">Reminders arrive in the phone and desktop apps.</p>}
      {(set.isError || anchors.isError) && <p role="alert" className="pt-2 text-label text-danger">Not changed. Try again.</p>}
    </section>
  );
}

function Options({ source, row, busy, change }: {
  source: PlanSource;
  row: Habit;
  busy: boolean;
  change: (next: PlanHabitChange) => void;
}) {
  const prefs = planPrefs(row);
  return (
    <div className="space-y-3">
      <Segmented<'habit' | 'task'>
        label="Show as"
        value={row.show_in_tasks ? 'task' : 'habit'}
        onChange={(surface) => { if (!busy) change({ source, surface }); }}
        options={[{ value: 'habit', label: 'Habit' }, { value: 'task', label: 'Task' }]}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-body text-ink-2">Reminders</span>
        <Switch label="Reminders" checked={row.notify_enabled} disabled={busy} onChange={(remind) => change({ source, remind })} />
      </div>
      {row.notify_enabled && source === 'gym' && (
        <Input
          key={prefs.gymLeadMin}
          label="Remind me before the gym (minutes)"
          type="number"
          inputMode="numeric"
          min={0}
          max={240}
          defaultValue={prefs.gymLeadMin}
          disabled={busy}
          onBlur={(e) => {
            const gymLeadMin = Math.min(240, Math.max(0, Math.round(Number(e.target.value))));
            if (e.target.value !== '' && gymLeadMin !== prefs.gymLeadMin) change({ source, prefs: { gymLeadMin } });
          }}
        />
      )}
      {row.notify_enabled && source === 'meals' && (
        <TimeField label="Time to log meals" value={row.notify_time?.slice(0, 5) ?? '21:00'} disabled={busy}
          onSave={(notifyTime) => change({ source, notifyTime })} />
      )}
      {row.notify_enabled && source === 'fasting' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-body text-ink-2">Evening reminder before a fast</span>
            <Switch label="Evening reminder before a fast" checked={prefs.fastingEve} disabled={busy}
              onChange={(fastingEve) => change({ source, prefs: { fastingEve } })} />
          </div>
          {prefs.fastingEve && (
            <TimeField label="Evening reminder time" value={prefs.fastingEveTime} disabled={busy}
              onSave={(fastingEveTime) => change({ source, prefs: { fastingEveTime } })} />
          )}
        </>
      )}
    </div>
  );
}

function TimeField({ label, value, disabled, onSave }: {
  label: string;
  value: string;
  disabled: boolean;
  onSave: (time: string) => void;
}) {
  return (
    <Input key={value} label={label} type="time" defaultValue={value} disabled={disabled}
      onBlur={(e) => { if (isPlanTime(e.target.value) && e.target.value !== value) onSave(e.target.value); }} />
  );
}
