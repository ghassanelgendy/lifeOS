/** Synthetic messages from invented banks, run through the real pipeline for demo builds. */
import { DEMO_USER_ID } from '../demo/demoMode';
import { loadSmsModel } from '../smsModel';
import { ingestPendingSms, type PendingSms } from './ingest';
import { createReviewStore } from './reviewStore';

const MESSAGES: Array<[sender: string, body: string]> = [
  ['NILEVERA', 'Nilevera: EGP 1,284.50 left your card *4471 -> HAPPY PAWS VET, 03.12 18:22. You can still spend EGP 7,015.30.'],
  ['SIDRA', 'مصرف السدرة\nشراء عبر نقاط البيع\nمبلغ: 76.00 ر.س\nلدى: محمصة الديرة\nبطاقة: *7043\nالرصيد: 5,534.00 ر.س'],
  ['QASRBANK', 'بنك القصر: اتخصم ٤٥٠٫٧٥ جنيه من كارتك اللي آخره ٥٥١٦ عند سوبر ماركت الهدى. فاضل في حسابك ١٤٤٢٩٫٢٥ جنيه'],
  ['KESTREL', 'Online order approved: USD 23.99 at CLOUDSHELF.IO on card 8820.'],
];

export async function demoReviewList(): Promise<string> {
  let saved = '[]';
  const store = createReviewStore({ get: async () => saved, set: async (v) => void (saved = v) });
  let queue: PendingSms[] = MESSAGES.map(([sender, body], i) => ({
    id: `demo-${i}`,
    userId: DEMO_USER_ID,
    sender,
    body,
    timestamp: Date.now() - (i + 1) * 5_400_000,
  }));
  await ingestPendingSms({
    userId: DEMO_USER_ID,
    readPending: async () => queue,
    acknowledge: async () => {
      queue = [];
    },
    fetchContext: async () => ({ existing: [], rules: [] }),
    insert: async () => {},
    seen: { has: () => false, add: () => {} },
    review: store,
    loadModel: loadSmsModel,
  });
  return saved;
}
