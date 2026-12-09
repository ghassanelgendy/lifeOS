import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { supabase } from '../lib/supabase';
import { performNotificationAction } from '../lib/offlineSync';

/**
 * Handles Web Push notification action clicks routed back into the SPA via URL query params:
 * `?notifEntity=task|habit|prayer&notifAction=done|skip&notifId=...&notifDate=...&notifHabitId=...`
 */
export function useNotificationUrlAction() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id || !location.search) return;
    const params = new URLSearchParams(location.search);
    const entity = params.get('notifEntity');
    const action = params.get('notifAction');
    const id = params.get('notifId');
    if (!entity || !action || !id) return;
    if (entity !== 'task' && entity !== 'habit' && entity !== 'prayer') return;
    if (action !== 'done' && action !== 'skip') return;

    const date = params.get('notifDate') ?? undefined;
    const habitId = params.get('notifHabitId') ?? undefined;

    params.delete('notifEntity');
    params.delete('notifAction');
    params.delete('notifId');
    params.delete('notifDate');
    params.delete('notifHabitId');
    const cleanSearch = params.toString();
    navigate(`${location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`, { replace: true });

    void performNotificationAction(supabase, {
      entity,
      action,
      id,
      date,
      habitId,
      userId: user.id,
    })
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ['tasks'] });
        void queryClient.invalidateQueries({ queryKey: ['habits'] });
        void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
        void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
        void queryClient.invalidateQueries({ queryKey: ['prayer-tracker'] });
      })
      .catch(() => undefined);
  }, [location.pathname, location.search, navigate, queryClient, user?.id]);
}

export function NotificationUrlActionHandler() {
  useNotificationUrlAction();
  return null;
}
