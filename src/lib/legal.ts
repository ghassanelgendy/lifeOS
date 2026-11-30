/**
 * Text of the public privacy policy and account-deletion pages. It describes what the code does:
 * update it whenever data collection, a third-party service or deletion changes.
 */

export const APP_DEVELOPER = 'Ghassan Elgendy';

/** Public address for privacy and deletion requests. */
export const PRIVACY_CONTACT_EMAIL = 'privacy@life-os.social';

export const POLICY_UPDATED = '30 November 2026';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      `lifeOS is a personal planning app developed by ${APP_DEVELOPER}. This policy covers the lifeOS web, Android, iOS and desktop apps and the lifeOS Companion browser extension.`,
    ],
  },
  {
    heading: 'Data you give us',
    items: [
      'Account: email address, name, password (handled by our sign-in provider) or your Google account details if you sign in with Google.',
      'Content: tasks, habits, calendar events, notes, prayer and Quran tracking, focus sessions, food and health entries, finance entries, settings, and anything you share with other users.',
      'Images you attach to tasks or notes. Each one is stored at a hard-to-guess web link; anyone who has the link can open it.',
      'AI provider keys, if you add your own.',
    ],
  },
  {
    heading: 'Bank SMS (Android)',
    paragraphs: [
      'Only if you allow it. lifeOS reads new incoming SMS, including while closed, and the last 60 days of the inbox if you ask it to import them. It keeps only messages from a named sender (not a phone number) that mention an amount of money, and processes them on your phone.',
      'The Android app uploads transaction details only: amount, date and time, bank and sender name, merchant or person named, account or card digits, direction and category. It does not upload the message text.',
      'SMS data is used only to provide budgeting features. It is not sold, used for ads, or used for credit decisions.',
    ],
  },
  {
    heading: 'Bank messages sent by a shortcut or automation',
    paragraphs: [
      'If you set up an iOS Shortcut or another automation that sends a bank message to lifeOS, the full message text is received and stored with the transaction, and may be sent to an AI provider to read it. Remove the automation to stop this.',
    ],
  },
  {
    heading: 'Health, sleep and screen time',
    items: [
      'Health Connect (Android, only if you allow it): steps, sleep, weight and workouts, read also in the background.',
      'App usage access (Android, only if you allow it): which apps you use, for how long and when.',
      'Data you import or sync from other sources, such as sleep records, body composition scans, desktop screen time tools, and time spent per website measured by the browser extension.',
      'Health Connect data is used only to show it to you and for features you ask for. It is not sold, used for ads, or used for credit decisions.',
    ],
  },
  {
    heading: 'Location, microphone and notifications',
    items: [
      'Location, if you allow it, sets your prayer times and is saved with your settings. If precise location is unavailable during setup, an approximate location may be looked up from your IP address.',
      'The microphone is used for Quran recitation tracking, processed on your device, and for voice input, which your device or browser speech service may process on its servers.',
      'Notification details are stored so reminders can be delivered.',
    ],
  },
  {
    heading: 'AI features',
    paragraphs: [
      'When you use an AI feature, what you type and the data the feature needs are sent to an AI provider. This can include tasks, events, habits, notes, finance, health, sleep and screen time data. Providers: Dahl (inference.dahl.global), Bynara (router.bynara.id), Groq, OpenAI, or a provider you configure. Their own terms apply to what they receive.',
    ],
  },
  {
    heading: 'Analytics',
    paragraphs: [
      'We use Google Analytics and Vercel Analytics to understand how the app is used. They receive pages visited, device and browser information, your IP address, an account identifier (Google Analytics), and events such as creating a task, logging a habit or prayer, or adding a transaction (type and category, not the amount). Transactions imported from SMS by the Android app are not sent as events.',
    ],
  },
  {
    heading: 'Services that process data',
    items: [
      'Supabase: database, sign-in and server functions.',
      'Vercel: web hosting and the AI request relay.',
      'Cloudflare R2: image attachments.',
      'Resend: account emails.',
      'Google: sign-in, analytics and web fonts.',
      'Your browser or phone push service: notifications.',
      'OpenStreetMap Nominatim, Open-Meteo and ipwho.is: location and city lookup.',
      'Open Food Facts and USDA FoodData Central: food searches.',
      'tilawa.dev: Quran recognition model downloads.',
    ],
  },
  {
    heading: 'Sharing',
    paragraphs: [
      'We do not sell your data. It is shared only with the services listed above to run the app, with people you choose to share items with, with anyone holding a calendar feed or attachment link you created, or when the law requires it.',
    ],
  },
  {
    heading: 'Security and retention',
    paragraphs: [
      'Data is sent over encrypted connections, and database access rules limit each account to its own data and what is shared with it. We keep your data until you delete it or delete your account. Copies in provider backups and logs are removed on their normal schedule.',
    ],
  },
  {
    heading: 'Your choices',
    items: [
      'Turn off any permission in your phone settings at any time.',
      'Edit or delete your items in the app.',
      'Delete your account and its data in Settings, or see the account deletion page.',
      'Ask for a copy or correction of your data using the contact below.',
    ],
  },
  { heading: 'Children', paragraphs: ['lifeOS is not directed at children under 13.'] },
  { heading: 'Changes and contact', paragraphs: ['We will post changes on this page and update the date above.', `Email ${PRIVACY_CONTACT_EMAIL}.`] },
];

export const DELETION_SECTIONS: LegalSection[] = [
  {
    heading: 'Delete your account in the app',
    items: [
      'Sign in to lifeOS, on the web or in the app.',
      'Open Settings and find the account and security section.',
      'Tap "Delete my account", type DELETE and your email, then confirm.',
    ],
  },
  {
    heading: 'If you cannot sign in',
    paragraphs: [`Email ${PRIVACY_CONTACT_EMAIL} from the address on your account and ask for deletion.`],
  },
  {
    heading: 'What is deleted',
    paragraphs: [
      'Your account and its data: tasks, habits, calendar, notes, finance and imported transactions, health, sleep, screen time, settings and uploaded images. This cannot be undone. Copies in provider backups and logs are removed on their normal schedule.',
    ],
  },
];
