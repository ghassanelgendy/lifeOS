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
/** The bank SMS disclosure now also covers full historical range and training corpus sharing. */
const KIND_VERSION: Partial<Record<ConsentKind, number>> = { sms: 3 };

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
        text: 'New incoming SMS, including while the app is closed. If you tap Import, also the date range you choose up to your entire inbox history. Only messages from a named sender (not a phone number) that mention an amount of money are kept. Personal phone-number chats are ignored.',
      },
      {
        heading: 'What stays on this phone',
        text: 'Messages the app is unsure about wait on this phone until you add or dismiss them, alongside your local model memory.',
      },
      {
        heading: 'What is uploaded',
        text: 'The transaction details: amount, date and time, bank and sender name, merchant or person named, account or card digits, direction and category. They are saved to your lifeOS account.',
      },
      {
        heading: 'Improving SMS reading (on by default)',
        text: 'Agreeing also turns on AI training sharing: non-personal financial SMS (sender name and message wording, excluding phone-number chats) and your corrections are saved under your account to train SMS parsing and categorization models. You can turn this off in Settings.',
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
    intro: 'Share financial SMS and your corrections to improve parsing and categorization in lifeOS.',
    points: [
      {
        heading: 'What is sent',
        text: 'Non-personal bank and wallet SMS (sender name and message text) plus your corrections. Personal messages from phone numbers are excluded.',
      },
      {
        heading: 'What is never sent',
        text: 'Personal phone-number SMS conversations.',
      },
      {
        heading: 'Linked to you',
        text: 'Training messages are stored under your account so they remain tied to your consent and can be deleted.',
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

/** True if the user consented to bank SMS under the current or any previous disclosure version. */
export function hasAnySmsConsent(userId: string, store: Pick<Storage, 'getItem'> = window.localStorage): boolean {
  try {
    const currentVersion = KIND_VERSION.sms ?? CONSENT_VERSION;
    for (let v = 1; v <= currentVersion; v++) {
      if (store.getItem(`lifeos_consent:v${v}:${userId}:sms`) != null) return true;
    }
    return false;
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
