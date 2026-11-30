// Who sent a bank SMS, and what counts as a bank. Pure, no imports: shared by the `process-sms`
// edge function (Deno), the on-device Android parser and the app's finance screens.

/** SMS sender ID → institution. Sender IDs are the most reliable sign of which bank wrote. */
const SENDERS: Array<[string, RegExp]> = [
  ['NBE', /^(?:nbe\b|(?:bank[-\s]*)?al[-\s]*ahly)/i],
  ['Banque du Caire', /^(?:bdc(?![a-z])|banque[-\s]*du[-\s]*caire|bdcaire)/i],
  ['ABK', /^abk(?![a-z])/i],
  ['ADIB', /^adib/i],
  ['SAIB', /^saib/i],
  ['QNB', /^qnb/i],
  ['HSBC', /^hsbc/i],
  ['CIB', /^cib(?![a-z])/i],
  ['Banque Misr', /^(?:banque[-\s]*misr|bank[-\s]*misr|bm$)/i],
  ['AlexBank', /^alex[-\s]*bank/i],
  ['AAIB', /^aaib/i],
  ['FABMISR', /^fab(?:[-\s]*misr)?(?![a-z])/i],
  ['Mashreq', /^mashreq/i],
  ['Emirates NBD', /^(?:enbd|emirates[-\s]*nbd)/i],
  ['Vodafone Cash', /vf[-\s]?cash|vodafone[-\s]*cash/i],
  ['Orange Cash', /orange[-\s]*(?:cash|money)/i],
  ['Etisalat Cash', /etisalat[-\s]*cash|e&[-\s]*(?:cash|money)/i],
  ['WE Pay', /^we[-\s]*pay$/i],
  ['Telda', /^telda/i],
  ['Klivvr', /^klivvr/i],
];

export function bankFromSender(sender: string | null | undefined): string | null {
  const s = (sender ?? '').trim();
  if (!s) return null;
  return SENDERS.find(([, re]) => re.test(s))?.[0] ?? null;
}

/** InstaPay / IPN move money between banks; they never hold it, so they are not a bank. */
export function isPaymentNetwork(name: string | null | undefined): boolean {
  return /^\s*(?:insta[\s-]*pay(?:[\s-]*egypt)?|ipn|[إا]نستا\s*باي)\s*$/i.test(name ?? '');
}

/** A card bill reminder ("... to be paid before 30/11"): it names an amount but moves no money. */
export function isPaymentDueNotice(message: string): boolean {
  if (/\b(?:has been|was)\s+(?:debited|credited|received|paid|charged)\b|تم\s+(?:خصم|استلام|إستلام|إضافة|اضافة|سداد|تنفيذ)/i.test(message)) {
    return false;
  }
  return /\bbe\s+paid\s+(?:before|by)\b|\bpayment\s+due\s+date\b|\bminimum\s+(?:amount\s+|payment\s+)?due\b|الحد\s*ال[أا]دن[يى]\s*للسداد|(?:برجاء|يرجى|رجاء)\s+(?:سرعة\s+)?سداد/i.test(message);
}
