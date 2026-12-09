/**
 * Text of the public privacy policy, terms of service and account-deletion pages. It describes
 * what the code does: update it whenever data collection, a third-party service or deletion changes,
 * and update the Arabic copy in `legalAr.ts` at the same time.
 */

export const APP_DEVELOPER = 'Ghassan Elgendy';

/** Public address for privacy, terms and deletion requests. */
export const PRIVACY_CONTACT_EMAIL = 'privacy@life-os.social';

export const POLICY_UPDATED = '5 December 2026';
export const TERMS_UPDATED = '1 December 2026';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      `lifeOS is a personal planning app developed by ${APP_DEVELOPER}. This policy covers https://www.life-os.social, the lifeOS web, Android, iOS and desktop apps, and the lifeOS Companion browser extension.`,
    ],
  },
  {
    heading: 'Data you give us',
    items: [
      'Account: email address, name, password (handled by our sign-in provider), or—if you sign in with Google—your Google email address, display name and profile picture.',
      'Content: tasks, habits, calendar events, notes, prayer and Quran tracking, focus sessions, food, workout and health entries, finance entries, AI chat history, settings, and anything you share with other users.',
      'Images you attach to tasks or notes. Each one is stored at a hard-to-guess web link; anyone who has the link can open it.',
      'AI provider keys, if you add your own.',
      'Offline media you download (such as Quran recitations and exercise demonstration images) is stored locally on your device.',
    ],
  },
  {
    heading: 'Google Sign-In',
    paragraphs: [
      'If you choose to sign in with Google, lifeOS receives your email address, name and profile picture from Google solely to create and authenticate your account and display your profile.',
      'We do not sell Google account data, use it for advertising, or share it with third parties except the infrastructure providers listed below needed to run sign-in. Our use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.',
    ],
  },
  {
    heading: 'Bank SMS (Android)',
    paragraphs: [
      'Only if you allow it. lifeOS reads new incoming SMS, including while closed, and whichever historical range you pick (up to your entire inbox) if you ask it to import them. It keeps only messages from a named sender (not a phone number) that mention an amount of money, and processes them on your phone.',
      'The Android app uploads transaction details (amount, date and time, bank and sender name, merchant or person named, account or card digits, direction and category) to your Finance ledger.',
      'Improving SMS reading turns on when you agree to bank SMS access, and you can turn it off in Settings. While it is on, non-personal financial SMS (sender name and message wording, excluding phone-number personal chats) and your corrections are saved under your account to train SMS parsing and categorization models. Turning sharing off stops collection and deletes your training samples and corpus entries.',
      'Bank messages the app is unsure about, including ones in another currency, stay on this phone, encrypted, until you add or dismiss them or sign out. You can export masked copies of bank messages as test samples; they leave the phone only if you share them yourself.',
      'SMS data is used only to provide budgeting features and improve SMS parsing. It is not sold, used for ads, or used for credit decisions.',
    ],
  },
  {
    heading: 'Bank messages sent by a shortcut or automation',
    paragraphs: [
      'If you set up an iOS Shortcut or another automation that sends a bank message to lifeOS, the sender name and full message text are received, stored with the transaction and in your SMS training corpus (including messages skipped by the parser), and may be sent to an AI provider to read it. Remove the automation to stop this.',
    ],
  },
  {
    heading: 'Health, sleep and screen time',
    items: [
      'Health Connect (Android, only if you allow it): steps, sleep, weight and workouts, read also in the background.',
      'App usage access (Android, only if you allow it): which apps you use, for how long and when.',
      'Data you import or sync from other sources, such as sleep records, body composition scans, desktop screen time tools, and time spent per website measured by the browser extension.',
      'When you change an app\'s category, the app name or package ID and your choice are saved with your settings and synced to your devices. The category Android itself gives an app is read on your phone and not uploaded.',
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
      'Vercel: web hosting, the AI request relay and the calendar feed proxy.',
      'Cloudflare R2: image attachments.',
      'Resend: account emails.',
      'Google: sign-in, analytics and web fonts.',
      'Your browser or phone push service: notifications.',
      'OpenStreetMap Nominatim, Open-Meteo and ipwho.is: location and city lookup.',
      'Open Food Facts and USDA FoodData Central: food searches.',
      'AlQuran Cloud (api.alquran.cloud) and EveryAyah (everyayah.com): Quran text, tafsir and recitation audio.',
      'GitHub (raw.githubusercontent.com): exercise demonstration images (free-exercise-db).',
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

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: 'About lifeOS',
    paragraphs: [
      `lifeOS is a personal planning application operated by ${APP_DEVELOPER} at https://www.life-os.social and through the lifeOS web, Android, iOS and desktop apps and the lifeOS Companion browser extension.`,
      'By creating an account or using lifeOS, you agree to these Terms of Service and our Privacy Policy (/privacy). If you do not agree, do not use the service.',
    ],
  },
  {
    heading: 'Eligibility and your account',
    items: [
      'You must be at least 13 years old (or the minimum age required in your country) to use lifeOS.',
      'You can use offline mode without an account; cloud sync and backup require an account created with email and password or Google Sign-In.',
      'You are responsible for keeping your sign-in credentials and any custom AI provider API keys confidential, and for activity that occurs under your account.',
    ],
  },
  {
    heading: 'Your content and data',
    paragraphs: [
      'You keep ownership of the content you create and upload in lifeOS, including tasks, notes, habits, prayer logs, finance entries, health and workout logs, and file attachments.',
      'You grant lifeOS only the limited permission needed to store, sync, back up, display and process your content to provide the features you choose to use—including making items accessible to people you explicitly share them with or anyone holding a calendar feed or attachment link you create. Our handling of your personal data is described in our Privacy Policy (/privacy).',
    ],
  },
  {
    heading: 'Acceptable use',
    items: [
      'Do not use lifeOS for illegal activity, to infringe others’ rights, or to upload malware or abusive content.',
      'Do not attempt to disrupt, reverse-engineer or gain unauthorized access to the service, its infrastructure or other users’ accounts.',
      'Do not abuse rate limits, server endpoints or shared AI relays.',
    ],
  },
  {
    heading: 'AI features and third-party services',
    paragraphs: [
      'Optional AI features send your prompts and the account data needed to answer them to third-party AI providers (such as Dahl, Bynara, Groq, OpenAI, or a provider you configure). AI outputs can be inaccurate and should not be relied on as professional advice.',
      'Third-party integrations and data sources used by lifeOS—including Google Sign-In, Supabase, Android Health Connect, external calendar feeds, Quran audio and text sources, and exercise media—are governed by their own terms and policies.',
    ],
  },
  {
    heading: 'Health, finance and religious information',
    paragraphs: [
      'lifeOS is a personal planning and tracking tool. It is not a financial advisor, medical or health device, or religious ruling authority. Always verify important financial figures, health decisions and local prayer times independently.',
    ],
  },
  {
    heading: 'Availability and ending your use',
    paragraphs: [
      'lifeOS is provided free of charge on an "as is" and "as available" basis. Features may be updated, changed or discontinued at any time, and we may suspend or terminate accounts that violate these terms or abuse the service.',
      'You may stop using lifeOS at any time and delete your account and data in Settings or as described on the account deletion page (/delete-account).',
    ],
  },
  {
    heading: 'Disclaimers and limitation of liability',
    paragraphs: [
      `To the fullest extent permitted by law, lifeOS is provided without warranties of any kind, express or implied, and ${APP_DEVELOPER} is not liable for any indirect, incidental, consequential or special damages, or any loss of data, arising from your use of lifeOS.`,
    ],
  },
  {
    heading: 'Changes and contact',
    paragraphs: [
      'We may update these Terms of Service by posting changes on this page and updating the date above. Continued use of lifeOS after changes take effect means you accept the updated terms.',
      `Questions about these terms can be sent to ${PRIVACY_CONTACT_EMAIL}.`,
    ],
  },
];
