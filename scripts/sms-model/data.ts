/**
 * Synthetic labelled bank SMS for training. All names, numbers and amounts are generated.
 * The hand-written samples in src/lib/androidSms/smsSamples.ts are deliberately NOT used here,
 * so they remain an independent check.
 *
 * Template syntax: {AMT} amount, {BAL} balance, {PARTY}, {ACC} are labelled fields; other
 * {slots} are filler. `a|b` alternatives are written as (a|b).
 */
import { BANKS, type SmsBank, type SmsDirection, type SmsKind, type SmsTag } from '../../src/lib/smsModel/labels.ts';

export interface Example {
  sender: string;
  body: string;
  kind: SmsKind;
  direction: SmsDirection | null;
  bank: SmsBank;
  /** [start, end, tag] character ranges. */
  spans: Array<[number, number, SmsTag]>;
  template: string;
}

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SENDERS: Record<SmsBank, string[]> = {
  unknown: ['BankAlert', 'MYBANK', 'Meeza', 'Fawry', 'Telda', 'ValU'],
  CIB: ['CIB', 'CIB-EG', 'CIBEgypt'],
  NBE: ['NBE', 'AhlyBank', 'Al Ahly', 'NBEBank'],
  'Banque Misr': ['BanqueMisr', 'BM', 'Banque Misr'],
  QNB: ['QNB', 'QNBALAHLI', 'QNB EGYPT'],
  HSBC: ['HSBC', 'HSBCEG'],
  InstaPay: ['InstaPay', 'IPN'],
  'Vodafone Cash': ['VF-Cash', 'VFCash', 'VodafoneCash'],
  'Orange Cash': ['Orange Cash', 'OrangeCash', 'Orange Money'],
  'Etisalat Cash': ['Etisalat Cash', 'e& Cash', 'EtisalatCash'],
  'WE Pay': ['WE Pay', 'WEPay'],
  AlexBank: ['AlexBank', 'ALEXBANK'],
  AAIB: ['AAIB'],
  'Banque du Caire': ['BDC', 'BanqueCaire', 'Banque du Caire'],
  ADIB: ['ADIB', 'ADIB-Egypt'],
};

const MERCHANTS = ['CARREFOUR', 'AMAZON EG', 'TALABAT', 'NOON', 'UBER TRIP', 'VODAFONE EG', 'SPINNEYS', 'SEOUDI MARKET', 'NETFLIX.COM', 'GOOGLE PLAY', 'EL EZABY PHARMACY', 'ZARA CITYSTARS', 'KFC NASR CITY', 'TOTAL ENERGIES', 'BREADFAST', 'IKEA CAIRO', 'COSTA COFFEE', 'WE INTERNET', 'JUMIA', 'DECATHLON', 'APPLE.COM/BILL', 'METRO MARKET', 'Buffalo Burger', 'Cilantro', 'محطة وطنية', 'صيدلية العزبي', 'كارفور المعادي', 'مطعم ابو طارق'];
const FIRST = ['AHMED', 'MOHAMED', 'MONA', 'SARA', 'OMAR', 'YOUSSEF', 'NOUR', 'HASSAN', 'FATMA', 'KARIM', 'MARIAM', 'ALI', 'HANY', 'DINA', 'محمد', 'احمد', 'منى', 'سارة', 'عمر', 'يوسف'];
const LAST = ['ALI', 'HASSAN', 'IBRAHIM', 'ADEL', 'SAMIR', 'FATHY', 'MAHMOUD', 'EL SAYED', 'NABIL', 'علي', 'حسن', 'ابراهيم', 'عادل'];

const T = {
  out: [
    'Your (CIB|bank) (credit|debit|prepaid) card ending (with|in) {ACC} was (charged|used) for EGP {AMT} at {PARTY} on {date} {time}. (Available limit|Available balance) EGP {BAL}',
    'Your (Debit|Credit) Card {ACC} had a Successful transaction of EGP {AMT} @ {PARTY} , your available balance is EGP {BAL}',
    '(Purchase|POS purchase) of EGP {AMT} from {PARTY} using card {ACC} on {date}. Avl Bal EGP {BAL}',
    'EGP {AMT} (was debited|has been debited|has been deducted) from (your account|account) {ACC} on {date}( at {PARTY}|). (Available|Current) balance (is |)EGP {BAL}',
    'Dear (Customer|Client), your account {ACC} has been debited with EGP {AMT} on {date}. Ref: {ref}. Available balance EGP {BAL}',
    'From {bankname}: {hdate} {PARTY} Purchase from card ending {ACC} for EGP {AMT} -( Your available limit is EGP {BAL}|)',
    '(IPN transfer|Instant transfer|Transfer) sent with amount (of |)EGP {AMT} from {ACC} (on|at) {date} (at {time}|) Ref# {ref}',
    'You have (sent|transferred) EGP {AMT} to {PARTY} from your account {ACC} on {date} {time}. Ref: {ref}',
    '(Cash|ATM) withdrawal of EGP {AMT} from {PARTY} with card {ACC} on {date}. Available balance EGP {BAL}',
    '{AMT} EGP withdrawn from ATM using card {ACC}. Balance: {BAL} EGP',
    'You paid EGP {AMT} to {PARTY}. Your new balance is EGP {BAL}. Transaction ID: {ref}',
    'Payment of {AMT} EGP to {PARTY} was successful. Wallet balance {BAL} EGP',
    'Transaction: EGP {AMT} spent at {PARTY} on card **{ACC}',
    'تم خصم (مبلغ |){AMT} (جم|جنيه|EGP) من (بطاقة|بطاقتكم) رقم {ACC} (عند|لدى|في) {PARTY} (يوم|بتاريخ) {date} (الساعه|الساعة) {time} (المتاح|الرصيد المتاح) {BAL} (جم|جنيه)',
    'تم خصم مبلغ {AMT} (جنيه|جم) من (حسابك|حسابكم) رقم {ACC} (لدى|عند) {PARTY} (يوم|بتاريخ) {date}. الرصيد المتاح {BAL} (جنيه|جم)',
    'تم تنفيذ تحويل لحظي من (حسابكم|حسابك) {ACC} بمبلغ {AMT} (جم|جنيه) (إلى|الى|الي) {PARTY} (رقم مرجعي|الرقم المرجعي) {ref}',
    'تم تحويل (مبلغ |){AMT} (جنيه|جم) (إلى|لرقم|الى رقم) {PARTY} بنجاح. (رصيدك الحالي|رصيد محفظتك) {BAL} (جنيه|جم)( فودافون كاش|)',
    'تم سحب (مبلغ |){AMT} (جم|جنيه) من (ماكينة|الصراف الآلي) {PARTY} ببطاقة {ACC}. المتاح {BAL}',
    'تم (دفع|سداد) {AMT} (جنيه|جم) (لـ|إلى|لدى) {PARTY}. رصيدك {BAL} جنيه. رقم العملية {ref}',
    'عملية شراء بمبلغ {AMT} (ج.م|جم) من {PARTY} بالبطاقة المنتهية ب {ACC}',
    'خصم {AMT} EGP من حساب {ACC} - {PARTY} - رصيد {BAL}',
  ],
  in: [
    'Dear (Customer|Client), your account {ACC} has been credited with EGP {AMT} on {date}. Ref: {ref}. Available balance EGP {BAL}',
    'Your account (no. |){ACC} was credited with EGP {AMT} on {date} Ref {ref}. (Available|Current) balance EGP {BAL}',
    'From {bankname}: Your account {ACC} has been credited with IPN inward transfer of EGP {AMT} from {PARTY} with reference {ref} on {hdate}',
    'You (have |)received (money transfer of |)EGP {AMT} from {PARTY}( on your account {ACC}|). Your new balance is EGP {BAL}',
    '(Salary|Deposit|Refund) of EGP {AMT} (has been added to|credited to) (your account|card) {ACC}( from {PARTY}|). Balance EGP {BAL}',
    'EGP {AMT} refunded by {PARTY} to your card {ACC} on {date}',
    '{AMT} EGP received from {PARTY}. Wallet balance {BAL} EGP. Transaction ID: {ref}',
    'IPN transfer received with amount EGP {AMT} to {ACC} from {PARTY} on {date} Ref# {ref}',
    'تم (إضافة|اضافة|إيداع) (تحويل لحظي |)(لحسابكم|لحسابك|في حسابك) {ACC} (بمبلغ|مبلغ) {AMT} (جم|جنيه) من {PARTY} (رقم مرجعي|الرقم المرجعي) {ref}',
    'تم استلام (تحويل ب|)مبلغ {AMT} (جنيه|جم) من (رقم |){PARTY} (على حسابك {ACC} |)(رصيدك الحالي|رصيدك) {BAL} (جنيه|جم)',
    'استقبلت {AMT} جنيه من {PARTY}. رصيدك {BAL} جنيه',
    'تم رد مبلغ {AMT} (جم|جنيه) من {PARTY} إلى بطاقتك {ACC}',
    'إيداع {AMT} EGP في حساب {ACC} بتاريخ {date}. الرصيد المتاح {BAL}',
  ],
  declined: [
    'Your (Debit|Credit) Card {ACC} transaction of EGP {AMT} @ {PARTY} was declined (due to insufficient funds|)',
    '(Transaction|Payment|Transfer) of EGP {AMT} (at|to) {PARTY} (has been declined|failed|was rejected|could not be completed). (Insufficient balance|Please contact your bank|)',
    'Declined: card {ACC} EGP {AMT} at {PARTY} on {date}. Reason: (limit exceeded|incorrect PIN|expired card)',
    'We were unable to process your payment of EGP {AMT} to {PARTY}',
    'تم رفض (العملية|عملية الشراء) بمبلغ {AMT} (جم|جنيه) (لدى|عند) {PARTY} (لعدم كفاية الرصيد|)',
    'عملية مرفوضة: {AMT} جنيه من بطاقة {ACC}. الرصيد غير كاف',
    'لم يتم تنفيذ (التحويل|العملية) بمبلغ {AMT} (جنيه|جم) إلى {PARTY}',
    'فشلت عملية (الدفع|التحويل) بقيمة {AMT} جنيه. رصيدك {BAL} جنيه',
  ],
  otp: [
    'Your (OTP|one time password|verification code) is {code}. (Do not share it with anyone|Valid for 5 minutes)',
    'Your OTP for the (transaction|purchase) of EGP {AMT} at {PARTY} is {code}. Never share this code.',
    '{code} is your (activation|verification) code( for {bankname}|)',
    '{bankname} OTP: {code} for your online (purchase|transfer) of EGP {AMT}',
    'Use code {code} to confirm sending EGP {AMT} to {PARTY}. Do not disclose it',
    'رمز التحقق الخاص بك هو {code} لا تشاركه مع أحد',
    '(كود|رمز) (التفعيل|التحقق|التأكيد) {code} (لعملية|لتأكيد عملية) بمبلغ {AMT} جنيه (لدى {PARTY}|)',
    'الرقم السري المتغير هو {code}. هذا الكود سري',
    'استخدم الكود {code} لإتمام تحويل {AMT} جنيه',
  ],
  promotion: [
    '(Enjoy|Get) {pct}% (cashback|discount|off) (on all purchases|at {PARTY}) with your (CIB|bank) (card|credit card)! (Offer valid till {date}|T&Cs apply)',
    '(Shop|Pay) now at {PARTY} and (win|get a chance to win) EGP {AMT}. Terms (and conditions |)apply',
    'Buy now pay later: installments up to {n} months with 0% interest at {PARTY}',
    'Get a personal loan up to EGP {AMT} with (low interest|fast approval). Call {code}',
    'Transfer EGP {AMT} or more using your wallet and receive {pct}% back',
    'New offer! Your card limit can be increased to EGP {AMT}. Apply today',
    '(عرض خاص|خصم حصري)! (احصل على|استمتع ب) خصم {pct}% (على مشترياتك من|في) {PARTY} (حتى {date}|) تطبق الشروط والأحكام',
    'فرصتك تكسب {AMT} جنيه! حول (دلوقتي|الآن) واكسب جوايز كل يوم',
    'قسط مشترياتك من {PARTY} على {n} شهر بدون فوائد',
    'ادفع بمحفظتك واسترد {pct}% كاش باك بحد أقصى {AMT} جنيه',
    'احصل على قرض شخصي حتى {AMT} جنيه. للتفاصيل اتصل {code}',
    'جدد باقتك دلوقتي ب {AMT} جنيه واستمتع بضعف الميجابايتس',
  ],
  notice: [
    'Your (available|current) balance (on|for) (account|card) {ACC} is EGP {BAL}',
    'Your credit card {ACC} statement is ready. (Total due|Amount due) EGP {AMT} by {date}. Minimum due EGP {AMT}',
    'Reminder: your (installment|payment) of EGP {AMT} is due on {date}',
    'Your PIN for card {ACC} has been (changed|updated) successfully',
    'Your request (number |){ref} has been (received|submitted). We will contact you shortly',
    'A new device was registered to your (mobile banking|wallet) on {date} {time}',
    'Our branches will be closed on {date} for the official holiday',
    'Your card {ACC} (has been blocked|has been activated|will expire soon)',
    'رصيد حسابك {ACC} (الحالي|المتاح) هو {BAL} (جنيه|جم)',
    'كشف حساب بطاقتك {ACC} جاهز. المبلغ المستحق {AMT} جنيه قبل {date}',
    'تذكير: قسط بمبلغ {AMT} جم يستحق يوم {date}',
    'تم تغيير الرقم السري (لمحفظتك|لبطاقتك) بنجاح',
    'تم استلام طلبك رقم {ref} وسيتم الرد خلال ٤٨ ساعة',
    'عميلنا العزيز فروع البنك في عطلة يوم {date}',
  ],
  other: [
    'See you at {n}, bring the {n} books',
    'Can you send me {AMT} pounds when you get home?',
    'Your package from {PARTY} will arrive on {date}',
    'Your appointment is confirmed for {date} at {time}',
    'You have {n} missed calls from {code}',
    'Your data bundle has {n} MB remaining',
    'Meeting moved to {time}, call me',
    'انا دفعت {AMT} جنيه امبارح ابقى فكرني',
    'وصلت البيت؟ كلمني لما تفضى',
    'تم استهلاك {pct}% من باقة الانترنت الخاصة بك',
    'طلبك من {PARTY} في الطريق اليك',
    'معادك مع الدكتور يوم {date} الساعة {time}',
  ],
} as const;

type Group = keyof typeof T;
/** Relative sampling frequency. */
const WEIGHT: Array<[Group, number]> = [['out', 27], ['in', 20], ['declined', 12], ['otp', 10], ['promotion', 14], ['notice', 11], ['other', 6]];

export const TEMPLATE_GROUPS = T;

export function generate(count: number, seed: number, allow: (template: string) => boolean = () => true): Example[] {
  const random = rng(seed);
  const pick = <V>(list: readonly V[]): V => list[Math.floor(random() * list.length)];
  const int = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('');
  const pad = (n: number) => String(n).padStart(2, '0');
  const money = () => {
    const v = random() < 0.15 ? int(100000, 900000) : int(1, int(1, 4) === 1 ? 99 : 25000);
    const style = random();
    if (style < 0.4) return v.toLocaleString('en-US', { minimumFractionDigits: 2 });
    if (style < 0.65) return `${v}.${pad(int(0, 99))}`;
    if (style < 0.8) return v.toLocaleString('en-US');
    return String(v);
  };
  const party = () => {
    const r = random();
    if (r < 0.45) return pick(MERCHANTS);
    if (r < 0.75) return `${pick(FIRST)} ${pick(LAST)}`;
    if (r < 0.85) return `01${pick(['0', '1', '2', '5'])}${digits(8)}`;
    if (r < 0.9) return `${pick(['mohamed', 'sara', 'omar.ali', 'nour'])}@instapay`;
    // Invented merchants, so the tagger learns from context instead of memorising a list.
    return Array.from({ length: int(1, 3) }, () => Array.from({ length: int(3, 8) }, () => String.fromCharCode(65 + int(0, 25))).join('')).join(' ');
  };
  const usable = WEIGHT.map(([g, w]) => [g, w, (T[g] as readonly string[]).filter(allow)] as const).filter((x) => x[2].length);
  const total = usable.reduce((s, x) => s + x[1], 0);

  return Array.from({ length: count }, () => {
    let r = random() * total;
    const [group, , templates] = usable.find((x) => (r -= x[1]) < 0) ?? usable[0];
    const template = pick(templates);
    const kind: SmsKind = group === 'in' || group === 'out' ? 'transaction' : group;
    const direction: SmsDirection | null = group === 'in' ? 'In' : group === 'out' || group === 'declined' ? 'Out' : null;
    const bank: SmsBank = group === 'other' ? 'unknown' : pick(BANKS);
    const sender = group === 'other' ? (random() < 0.75 ? `+201${digits(9)}` : pick(['Amazon', 'Aramex', 'WE', 'Vodafone'])) : pick(SENDERS[bank]);

    // Resolve (a|b) choices, innermost first.
    let text = template as string;
    const choice = /\(([^()]*\|[^()]*)\)/;
    while (choice.test(text)) text = text.replace(choice, (_, inner: string) => pick(inner.split('|')));
    // Optional bank prefix and boilerplate tail, as real senders add.
    if (bank !== 'unknown' && group !== 'other' && random() < 0.12) text = `${bank}: ${text}`;
    if (group !== 'other' && random() < 0.15) text += pick([' للمزيد اتصل 19623', ' For info call 19666', '. شكرا لاستخدامكم خدماتنا', ' Thank you.', ` Ref ${digits(8)}`]);

    let body = '';
    const spans: Example['spans'] = [];
    for (const part of text.split(/(\{\w+\})/)) {
      const slot = /^\{(\w+)\}$/.exec(part)?.[1];
      if (!slot) { body += part; continue; }
      let value = '';
      let tag: SmsTag | null = null;
      if (slot === 'AMT') [value, tag] = [money(), 'AMOUNT'];
      else if (slot === 'BAL') [value, tag] = [money(), 'BALANCE'];
      else if (slot === 'PARTY') [value, tag] = [party(), 'PARTY'];
      else if (slot === 'ACC') {
        const prefix = pick(['****', '', '**', '***', 'xx']);
        value = prefix + digits(random() < 0.9 ? 4 : 6);
        tag = 'ACCOUNT';
      } else if (slot === 'date') value = pick([`${pad(int(1, 28))}/${pad(int(1, 12))}/2026`, `${pad(int(1, 28))}/${pad(int(1, 12))}`, `${pad(int(1, 28))}-${pad(int(1, 12))}-2026`]);
      else if (slot === 'hdate') value = `${pad(int(1, 28))}${pick(['JAN', 'MAR', 'JUN', 'SEP', 'NOV', 'DEC'])}26`;
      else if (slot === 'time') value = `${pad(int(0, 23))}:${pad(int(0, 59))}`;
      else if (slot === 'ref') value = pick([digits(int(5, 12)), `TRX${digits(6)}`, `AB${digits(2)}CD`]);
      else if (slot === 'code') value = digits(int(4, 6));
      else if (slot === 'pct') value = String(pick([5, 10, 15, 20, 30, 50]));
      else if (slot === 'n') value = String(int(2, 36));
      else if (slot === 'bankname') value = bank === 'unknown' ? 'Your Bank' : bank;
      if (tag && group !== 'other') spans.push([body.length, body.length + value.length, tag]);
      body += value;
    }
    if (random() < 0.05) body = body.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    if (random() < 0.08) body = body.toUpperCase();
    return { sender, body, kind, direction, bank, spans, template };
  });
}
