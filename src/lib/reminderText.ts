/**
 * Reminder wording. Notifications are built outside the page, where the DOM translator cannot reach,
 * so every string is listed here as [English, Arabic, Egyptian]. `{0}` is the item's own text.
 */
import { useUIStore } from '../stores/useUIStore';
import type { AppLanguage } from './i18n/types';

const TEXT = {
  done: ['Done', 'تم', 'خلاص'],
  postpone: ['Postpone 1h', 'تأجيل ساعة', 'أجّلها ساعة'],
  snooze5: ['+5 mins', 'بعد 5 دقائق', 'كمان 5 دقايق'],
  taskTitle: ['Task Reminder', 'تذكير بمهمة', 'فكّرني بالمهمة'],
  taskBody: ['Ready to tackle {0}', 'حان وقت مهمة {0}', 'يلا عشان وراك مهمة {0}'],
  habitTitle: ['Habit Reminder', 'تذكير بعادة {0}', 'تذكير بالعادات {0}'],
  habitBody: ['Time to focus on {0}', 'حان وقت {0}', 'يلا عشان دة وقت {0}'],
  eventTitle: ['Calendar Event', 'موعد {0}', 'ميعاد {0}'],
  eventBody: ['{0} is starting', 'يبدأ الآن: {0}', '{0} هيبدأ دلوقتي'],
  prayerTitle: ['{0} Prayer', 'صلاة {0}', 'صلاة {0}'],
  prayerBody: ['Time for {0}', 'حان وقت صلاة {0}', 'جه وقت صلاة {0}'],
  Fajr: ['Fajr', 'الفجر', 'الفجر'],
  Dhuhr: ['Dhuhr', 'الظهر', 'الضهر'],
  Asr: ['Asr', 'العصر', 'العصر'],
  Maghrib: ['Maghrib', 'المغرب', 'المغرب'],
  Isha: ['Isha', 'العشاء', 'العشا'],
  testTitle: ['Test Notification', 'إشعار تجريبي', 'تجربة إشعار'],
  testBody: ['lifeOS notifications are working!', 'إشعارات lifeOS تعمل', 'إشعارات lifeOS شغالة'],
  tasksChannel: ['Tasks and events', 'المهام والمواعيد', 'المهام والمواعيد'],
  tasksChannelInfo: ['Task reminders and calendar events', 'تذكيرات المهام ومواعيد التقويم', 'تنبيهات المهام ومواعيد النتيجة'],
  habitsChannel: ['Habits', 'العادات', 'العادات'],
  habitsChannelInfo: ['Habit and Quran wird reminders', 'تذكيرات العادات وورد القرآن', 'تنبيهات العادات وورد القرآن'],
  prayersChannel: ['Prayers', 'الصلوات', 'الصلوات'],
  prayersChannelInfo: ['Prayer time alerts', 'تنبيهات مواقيت الصلاة', 'تنبيهات مواعيد الصلاة'],
  financeChannel: ['Finance', 'المالية', 'الفلوس'],
  financeChannelInfo: ['Bank messages waiting to be added', 'رسائل البنك في انتظار الإضافة', 'رسايل البنك المستنية تتضاف'],
} satisfies Record<string, [string, string, string]>;

export type ReminderTextKey = keyof typeof TEXT;

export const reminderLanguage = (): AppLanguage => useUIStore.getState()?.language ?? 'en';

export function reminderText(key: ReminderTextKey, value = '', lang: AppLanguage = reminderLanguage()): string {
  const text = TEXT[key][lang === 'ar-EG' ? 2 : lang === 'ar' ? 1 : 0];
  return text.replace('{0}', () => value);
}
