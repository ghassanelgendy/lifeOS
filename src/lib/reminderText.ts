/**
 * Reminder wording. Notifications are built outside the page, where the DOM translator cannot reach,
 * so every string is listed here as [English, Arabic, Egyptian]. `{0}` is the item's own text.
 */
import { useUIStore } from '../stores/useUIStore';
import type { AppLanguage } from './i18n/types';

const TEXT = {
  done: ['Done', 'تم', 'خلاص'],
  skip: ['Skip', 'تخطي', 'فوّتها'],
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
  healthTitle: ['Health reminder', 'تذكير صحي', 'تنبيه صحي'],
  healthBody: ['Open lifeOS', 'افتح lifeOS', 'افتح lifeOS'],
  gymTitle: ['Gym soon', 'موعد التمرين يقترب', 'الجيم قرّب'],
  gymBody: ['{0}', '{0}', '{0}'],
  mealsTitle: ['Log your meals', 'سجّل وجباتك', 'سجّل أكلك'],
  mealsBody: ['Tick what you ate today', 'علّم على ما تناولته اليوم', 'علّم على اللي أكلته النهارده'],
  eveTitle: ['Fasting tomorrow', 'غدًا يوم صيام', 'بكرة صيام'],
  eveBody: ['Plan your suhoor', 'جهّز لسحورك', 'جهّز السحور'],
  fastTitle: ['Did you keep your fast?', 'هل أتممت صيامك؟', 'كمّلت صيامك؟'],
  fastBody: ['It is Maghrib', 'حان وقت المغرب', 'المغرب أذّن'],
  allEaten: ['All eaten', 'تناولت الكل', 'أكلت كله'],
  fastKept: ['Fast kept', 'أتممت الصيام', 'صمت الحمد لله'],
  notGoing: ['Not going', 'لن أذهب', 'مش رايح'],
  in30: ['In 30 min', 'بعد 30 دقيقة', 'كمان نص ساعة'],
  restTitle: ['Rest over', 'انتهت الراحة', 'الراحة خلصت'],
  restBody: ['Time for the next set of {0}', 'حان وقت المجموعة التالية من {0}', 'يلا على السِت اللي بعده من {0}'],
  gym: ['Gym', 'التمرين', 'الجيم'],
  meals: ['Meals', 'الوجبات', 'الأكل'],
  fasting: ['Fasting', 'الصيام', 'الصيام'],
  healthChannel: ['Gym, meals and fasting', 'التمرين والوجبات والصيام', 'الجيم والأكل والصيام'],
  healthChannelInfo: ['Reminders from your health plan', 'تذكيرات من خطتك الصحية', 'تنبيهات من خطة صحتك'],
} satisfies Record<string, [string, string, string]>;

export type ReminderTextKey = keyof typeof TEXT;

export const reminderLanguage = (): AppLanguage => useUIStore.getState()?.language ?? 'en';

export function reminderText(key: ReminderTextKey, value = '', lang: AppLanguage = reminderLanguage()): string {
  const text = TEXT[key][lang === 'ar-EG' ? 2 : lang === 'ar' ? 1 : 0];
  return text.replace('{0}', () => value);
}
