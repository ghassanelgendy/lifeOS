/**
 * Prominent disclosure and consent (Google Play User Data policy). On the Android app, call
 * `ensureConsent` immediately before asking for a sensitive permission or sending data to an AI
 * provider. ConsentHost shows the disclosure; only its "I agree" button grants consent.
 *
 * Keep the wording in step with what the code really collects, and with src/lib/legal.ts.
 */

import { isAndroidNative } from './androidAuth';

export type ConsentKind = 'sms' | 'usageAccess' | 'healthConnect' | 'ai' | 'smsSharing';

/** Bump when a disclosure starts covering more data, so everyone is asked again. */
const CONSENT_VERSION = 1;
/** The bank SMS disclosure now also covers sharing, which agreeing turns on. */
const KIND_VERSION: Partial<Record<ConsentKind, number>> = { sms: 2 };

export interface ConsentCopy {
  title: string;
  intro: string;
  points: Array<{ heading: string; text: string }>;
}

export const CONSENT_COPY: Record<ConsentKind, ConsentCopy> = {
  sms: {
    title: 'Bank SMS access',
    intro: 'lifeOS reads bank and wallet SMS to add your transactions to Finance automatically.',
    points: [
      {
        heading: 'What is read',
        text: 'New incoming SMS, including while the app is closed. If you tap Import, also the last 60 days of your inbox. Only messages from a named sender (not a phone number) that mention an amount of money are kept. Everything else is ignored.',
      },
      {
        heading: 'What stays on this phone',
        text: 'The original message. It is processed on this phone and the Android app does not upload it. Messages the app is unsure about are kept on this phone until you add or dismiss them.',
      },
      {
        heading: 'What is uploaded',
        text: 'The transaction details: amount, date and time, bank and sender name, merchant or person named, account or card digits, direction and category. They are saved to your lifeOS account.',
      },
      {
        heading: 'Improving SMS reading (on by default)',
        text: 'Agreeing also turns on sharing: when you correct an SMS transaction, the bank name, your correction and the wording with names, numbers, links and unknown words removed are saved under your account to improve SMS reading for everyone. You can turn this off in Settings.',
      },
      {
        heading: 'How it is used',
        text: 'Only for your budgeting in lifeOS. It is never sold or used for ads. If you use the AI assistant with Finance included, transaction details are sent to the AI provider to answer you.',
      },
    ],
  },
  usageAccess: {
    title: 'App usage access',
    intro: 'lifeOS reads how long you use your apps to show your screen time.',
    points: [
      { heading: 'What is read', text: 'The names of apps you use and how long and when you use them.' },
      { heading: 'When', text: 'In the background, including while lifeOS is closed.' },
      {
        heading: 'What is uploaded',
        text: 'Per-app screen time is saved to your lifeOS account. It is never sold or used for ads. If you use the AI assistant with this data included, it is sent to the AI provider to answer you.',
      },
    ],
  },
  healthConnect: {
    title: 'Health Connect data',
    intro: 'lifeOS reads data from Health Connect to show your Health and Sleep screens.',
    points: [
      { heading: 'What is read', text: 'Steps, sleep, weight and workouts.' },
      { heading: 'When', text: 'In the background, including while lifeOS is closed.' },
      {
        heading: 'What is uploaded',
        text: 'This data is saved to your lifeOS account. It is never sold or used for ads. If you use the AI assistant with Health included, it is sent to the AI provider to answer you.',
      },
    ],
  },
  smsSharing: {
    title: 'Help improve SMS reading',
    intro: 'Share corrected bank messages, with names and numbers removed, to improve lifeOS for everyone.',
    points: [
      {
        heading: 'What is sent',
        text: 'Only when you correct an SMS transaction: the bank name, your correction, and the wording with names, numbers, links and unknown words removed.',
      },
      {
        heading: 'What is never sent',
        text: 'Amounts, account or card numbers, names, merchants, or the original message.',
      },
      {
        heading: 'Linked to you',
        text: 'Samples are stored under your account, so they are redacted, not anonymous.',
      },
      { heading: 'Your choice', text: 'It turns on when you allow bank SMS access. Turning it off deletes what you shared.' },
    ],
  },
  ai: {
    title: 'AI features',
    intro: 'AI features send your data to outside AI companies to produce an answer.',
    points: [
      {
        heading: 'What is sent',
        text: 'What you type or dictate, plus the data the feature needs. This can include tasks, calendar events, habits, notes, finance, health, sleep and screen time.',
      },
      {
        heading: 'Who receives it',
        text: 'Dahl (inference.dahl.global), Bynara (router.bynara.id), Groq, or the provider you set in Settings.',
      },
      { heading: 'Your choice', text: 'The rest of lifeOS works without AI features.' },
    ],
  },
};

type ConsentPrompt = (kind: ConsentKind) => Promise<boolean>;

let prompt: ConsentPrompt | null = null;

/** ConsentHost registers itself here; returns the unregister function. */
export function registerConsentPrompt(next: ConsentPrompt): () => void {
  prompt = next;
  return () => {
    if (prompt === next) prompt = null;
  };
}

const storageKey = (userId: string, kind: ConsentKind) =>
  `lifeos_consent:v${KIND_VERSION[kind] ?? CONSENT_VERSION}:${userId}:${kind}`;

export function hasConsent(userId: string, kind: ConsentKind): boolean {
  try {
    return window.localStorage.getItem(storageKey(userId, kind)) != null;
  } catch {
    return false;
  }
}

export function saveConsent(userId: string, kind: ConsentKind): void {
  try {
    window.localStorage.setItem(storageKey(userId, kind), new Date().toISOString());
  } catch {
    // not remembered: the disclosure is shown again next time
  }
}

export function revokeConsent(userId: string, kind: ConsentKind): void {
  try {
    window.localStorage.removeItem(storageKey(userId, kind));
  } catch {
    // storage blocked: nothing was remembered either
  }
}

/**
 * Resolves true when the user has agreed (now or earlier). Outside the Android app it is true, except
 * for `smsSharing`, which only exists there. Fails closed: with no screen to ask on, the answer is no.
 */
export function ensureConsent(kind: ConsentKind): Promise<boolean> {
  if (!isAndroidNative()) return Promise.resolve(kind !== 'smsSharing');
  return prompt ? prompt(kind) : Promise.resolve(false);
}
