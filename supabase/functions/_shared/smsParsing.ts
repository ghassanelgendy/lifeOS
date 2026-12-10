// smsParsing.ts - Multi-bank SMS transaction parser (QNB, NBE, HSBC, Orange Cash, etc.)
//
// Shared, pure module (imports only ./banks.ts, no I/O): used by the `process-sms` edge function (Deno) and by
// the Android app's on-device SMS ingestion (src/lib/androidSms/). Keep it dependency-free so both
// runtimes can import it. Changing a rule here changes the edge function's behaviour too.

import { bankFromSender, isNonTransactionNotice, isPaymentNetwork } from './banks.ts';
import { classifySms, normalizeDigits, type SmsVerdict } from './smsGuard.ts';
import { lookupMerchant, keywordMerchant } from './merchants.ts';

export interface ParsedTransaction {
  bank: string;
  type: string;
  entity: string | null;
  direction: string;
  amount: string | null;
  account: string | null;
  date: string | null;
  time: string | null;
  cashFlow: string;
  originalMessage: string;
  /** If true, do not insert (OTP, PIN update, request submitted, etc.) */
  skipInsert?: boolean;
  verdict?: SmsVerdict;
}

export class TransactionParser {
  private reDateSlash = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/;
  private reDateDash = /\b(\d{1,2})-(\d{1,2})-(\d{2,4})\b/;
  private reDateHsbc = /\b(\d{2})([A-Z]{3})(\d{2})\b/; // 13SEP25
  private reTime12 = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap][Mm])\b/;
  private reTimeArabic = /(?:الساعه|الساعة)\s*(\d{1,2}):(\d{2})/;
  private reDayMonthAr = /(?:يوم|بتاريخ)\s*(\d{1,2})([\/\-])(\d{1,2})/;

  /** EGP 2738.00, 44.00EGP, مبلغ 200.00 جم, 9208.08 جنيه, amount 240.00 EGP, بمبلغ 800.00EGP */
  /** Priority: transaction amount only (never balance). Then generic EGP but skip if in balance context. */
  private reAmountsTransactionOnly = [
    /with amount\s+([\d,]+(?:\.\d+)?)\s*EGP/i,
    // Orange Cash top-ups: "with 100.00 amount . Your ... balance is EGP 0.50"
    /\bwith\s+([\d,]+(?:\.\d+)?)\s+amount\b/i,
    /(?:cash out transaction\s+)?(?:with\s+)?amount\s+EGP\s*([\d,]+(?:\.\d+)?)/i,
    /(?:transaction\s+to|successful transaction to)\s+\([^)]*\)\s*,?\s*with amount\s+([\d,]+(?:\.\d+)?)\s*EGP/i,
    /(?:transaction\s+of|transaction\s+with)\s+EGP\s*([\d,]+(?:\.\d+)?)/i,
    /(?:amount|مبلغ|بمبلغ)\s*(?:of\s*)?([\d,]+(?:\.\d+)?)\s*(?:EGP|جم|جنيه|جنية)?/i,
    // Orange Cash Arabic top-up: "تم شحن بنجاح لرقم 01... بقيمة 164.29، رصيدك ..." (no currency on the amount)
    /(?:بقيمة|بقيمه)\s*([\d,]+(?:\.\d+)?)/,
    /(?:خصم|تم خصم)\s*([\d,]+(?:\.\d+)?)\s*EGP/i,
    /(?:debited|credited)\s+with\s+(?:IPN[^ for]+)?\s*for\s+EGP\s*([\d,]+(?:\.\d+)?)/i,
    /(?:transfer|sent|received)\s+(?:with\s+)?amount\s+(?:of\s+)?EGP\s*([\d,]+(?:\.\d+)?)/i,
  ];

  private reAmountsGeneric = [
    /(?:EGP|egp)\s*([\d,]+(?:\.\d+)?)\s*([-+])?/i,
    /([\d,]+(?:\.\d+)?)\s*(?:EGP|egp)/i,
    /(?:جنيه|جم|جنية)\s*([\d,]+(?:\.\d+)?)/,
    /([\d,]+(?:\.\d+)?)\s*(?:جم|جنيه|جنية)(?:\s|\.|,|$)/,
    /(?:with\s+)?(?:amount\s+)?([\d,]+(?:\.\d+)?)\s*(?:amount\.|EGP)?/i,
    /EGP\s*([\d,]+(?:\.\d+)?)\s*[+-]/,
    /([\d,]+(?:\.\d+)?)\s*EGP\s*[+-]/,
  ];

  /** Text before an EGP amount that indicates it is balance (not transaction amount) */
  private balanceContext = /(?:new\s+balance|available\s+balance|current\s+balance|your\s+new\s+balance|available\s+bal\.?|رصيدك|رصيد\s|المتاح|balance\s*:?\s*)\s*$/i;

  extractAmount(raw: string): string | null {
    const text = normalizeDigits(raw);
    for (const re of this.reAmountsTransactionOnly) {
      const m = re.exec(text);
      if (m) return m[1].replace(/,/g, '').trim();
    }
    for (const re of this.reAmountsGeneric) {
      const m = re.exec(text);
      if (!m) continue;
      const matchStart = m.index;
      const before = text.slice(Math.max(0, matchStart - 100), matchStart);
      if (this.balanceContext.test(before)) continue;
      return m[1].replace(/,/g, '').trim();
    }
    return null;
  }

  /** Normalize date to YYYY-MM-DD. Supports 01/01, 01/01/25, 03-09-2025, 13SEP25, يوم 25/09, "on 09/02 at 11:42" */
  extractDate(text: string): string | null {
    // DD/MM (no year) - use current year. Don't match if followed by /YYYY (next regex handles that).
    let m = /\b(\d{1,2})\/(\d{1,2})\b(?!\s*\/\s*\d{2,4})/.exec(text);
    if (m) {
      const d = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10) - 1;
      const y = new Date().getFullYear();
      return this.toISODate(y, mon, d);
    }
    // DD/MM/YYYY or DD/MM/YY
    m = this.reDateSlash.exec(text);
    if (m) {
      const d = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10) - 1;
      let y = parseInt(m[3], 10);
      if (y < 100) y += 2000;
      return this.toISODate(y, mon, d);
    }
    // DD-MM-YYYY (e.g. 03-09-2025) or MM-DD-YYYY
    m = this.reDateDash.exec(text);
    if (m) {
      const p1 = parseInt(m[1], 10);
      const p2 = parseInt(m[2], 10);
      const p3 = parseInt(m[3], 10);
      if (p3 > 31) {
        const year = p3;
        if (p2 > 12) return this.toISODate(year, p1 - 1, p2);
        return this.toISODate(year, p2 - 1, p1);
      }
      const y = (p3 >= 100 ? p3 : 2000 + p3);
      if (p2 > 12) return this.toISODate(y, p1 - 1, p2);
      return this.toISODate(y, p2 - 1, p1);
    }
    // HSBC: 13SEP25, 22SEP25
    m = this.reDateHsbc.exec(text);
    if (m) {
      const day = parseInt(m[1], 10);
      const monStr = (m[2] || '').toUpperCase();
      const months: Record<string, number> = { JAN:0,FEB:1,MAR:2,APR:3,MAY:4,JUN:5,JUL:6,AUG:7,SEP:8,OCT:9,NOV:10,DEC:11 };
      const mon = months[monStr] ?? 0;
      let y = parseInt(m[3], 10);
      if (y < 100) y += 2000;
      return this.toISODate(y, mon, day);
    }
    // Arabic: يوم 25/09 (DD/MM) or يوم 02-10 / يوم 10-02 (Egyptian: 10 Feb = day 10, month 2)
    m = this.reDayMonthAr.exec(text);
    if (m) {
      const a = parseInt(m[1], 10);
      const sep = m[2];
      const b = parseInt(m[3], 10);
      const y = new Date().getFullYear();
      if (sep === '-') {
        // Dash: Egyptian bank format — smaller number = month, larger = day (02-10 and 10-02 both = 10 Feb)
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        if (lo >= 1 && lo <= 12 && hi >= 1 && hi <= 31) return this.toISODate(y, lo - 1, hi);
      }
      // Slash or fallback: DD/MM (e.g. يوم 25/09 = 25 Sep)
      if (b > 12) return this.toISODate(y, a - 1, b);
      return this.toISODate(y, b - 1, a);
    }
    return null;
  }

  private toISODate(y: number, mon: number, d: number): string {
    const date = new Date(y, mon, d);
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }

  /** Extract time as HH:mm (24h). 09:53 PM, 02:50, الساعه 19:18 */
  extractTime(text: string): string | null {
    let m = this.reTime12.exec(text);
    if (m) {
      let h = parseInt(m[1], 10);
      const min = m[2];
      const ampm = (m[4] || '').toUpperCase();
      if (ampm.startsWith('P') && h !== 12) h += 12;
      if (ampm.startsWith('A') && h === 12) h = 0;
      return String(h).padStart(2, '0') + ':' + min + (m[3] ? ':' + m[3] : ':00');
    }
    m = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap][Mm])\b/.exec(text);
    if (m) {
      let h = parseInt(m[1], 10);
      if ((m[4] || '').toLowerCase().startsWith('p') && h !== 12) h += 12;
      if ((m[4] || '').toLowerCase().startsWith('a') && h === 12) h = 0;
      return String(h).padStart(2, '0') + ':' + m[2] + (m[3] ? ':' + m[3] : ':00');
    }
    m = this.reTimeArabic.exec(text);
    if (m) return m[1].padStart(2, '0') + ':' + m[2] + ':00';
    m = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:AM|PM)?\b/i.exec(text);
    if (m) return m[1].padStart(2, '0') + ':' + m[2] + (m[3] ? ':' + m[3] : ':00');
    return null;
  }

  determineCashFlow(direction: string, type: string): string {
    const t = `${direction} ${type}`.toLowerCase();
    if (type.toLowerCase() === 'declined') return 'Unknown';
    if (/\bin\b|credit|deposit|received|added|إضافة|reversed|reversal|استقبلت|إستلام/.test(t)) return 'Cash In (+)';
    if (/out|debit|purchase|withdrawal|sent|deducted|charges|خصم|تنفيذ|declined/.test(t)) return 'Cash Out (-)';
    return 'Unknown';
  }

  extractAccountGeneric(text: string): string | null {
    let m = /(?:card|ending|المنتهي)\s*[*\s]*\*{2,4}\s*(\d{4})/i.exec(text);
    if (m) return `****${m[1]}`;
    m = /\*{2,4}\s*(\d{4})\b/.exec(text);
    if (m) return `****${m[1]}`;
    m = /(?:رقم|number)\s*(\d{4})\b/.exec(text);
    if (m) return `****${m[1]}`;
    m = /(?:on|from|to)\s+(\d{4,11})\b/.exec(text);
    if (m) return m[1];
    m = /\b(\d{3}-\d{3}\*+-\d{3}|\d{3}-\d{6}-\d{3})\b/.exec(text);
    if (m) return m[1];
    m = /(?:account|acc\.?)\s*[*\s]*\*+(\d{2,6})/i.exec(text);
    if (m) return `***${m[1]}`;
    m = /\b(0\d{3,10})\b/.exec(text); // 0050, 01102901961
    if (m) return m[1];
    return null;
  }

  detectBank(text: string, sender?: string): string {
    const line = text;
    const lower = text.toLowerCase();
    const senderClean = (sender || '').trim();
    const senderLower = senderClean.toLowerCase();
    const combined = `${senderLower} ${lower}`;

    const fromSender = bankFromSender(sender);
    if (fromSender) return fromSender;

    if (/from hsbc:|your hsbc|\bhsbc\b/i.test(combined)) return 'HSBC';
    if (/orange cash|orange money|اورنچ كاش|اورانج كاش|receiver dial|recharged to|your new balance.*transaction id/i.test(combined)) return 'Orange Cash';
    if (/vodafone\s*cash|فودافون\s*كاش|vf[-\s]?cash/i.test(combined)) return 'Vodafone Cash';
    if (/etisalat\s*cash|e&\s*money|اتصالات\s*كاش/i.test(combined)) return 'e& Cash';
    if (/we\s*pay/i.test(combined)) return 'WE Pay';
    if (/\bcib\b|commercial international bank|البنك التجاري الدولي/i.test(combined)) return 'CIB';
    if (/banque\s*misr|\bbm\b|بنك مصر/i.test(combined)) return 'Banque Misr';
    if (/alex\s*bank|بنك الإسكندرية|بنك الاسكندرية/i.test(combined)) return 'AlexBank';
    if (/\badib\b|abu dhabi islamic|مصرف أبو ظبي الإسلامي|مصرف ابوظبي الاسلامي/i.test(combined)) return 'ADIB';
    if (/\baaib\b|arab african|العربي الأفريقي/i.test(combined)) return 'AAIB';
    if (/fabmisr|\bfab\b|first abu dhabi/i.test(combined)) return 'FABMISR';
    if (/\bsaib\b/i.test(combined)) return 'SAIB';
    if (/\btelda\b/i.test(combined)) return 'Telda';
    if (/\bklivvr\b/i.test(combined)) return 'Klivvr';
    if (/\bvalu\b/i.test(combined) && /installment|قسط|limit|بطاقة/i.test(combined)) return 'ValU';
    if (/\bmashreq\b|المشرق/i.test(combined)) return 'Mashreq';
    if (/\benbd\b|emirates\s*nbd/i.test(combined)) return 'Emirates NBD';
    if (/al\s*rajhi|الراجحي/i.test(combined)) return 'Al Rajhi';
    if (/stc\s*pay/i.test(combined)) return 'STC Pay';
    if (/\brevolut\b/i.test(combined)) return 'Revolut';
    if (/\bmonzo\b/i.test(combined)) return 'Monzo';
    if (/\bchase\b/i.test(combined)) return 'Chase';
    if (/\bwise\b/i.test(combined) && /transfer|card|spent|paid|received/i.test(lower)) return 'Wise';
    if (/\bpaypal\b/i.test(combined)) return 'PayPal';

    // NBE: explicit branding, or Arabic instant-transfer wording (تم إضافة/تنفيذ/إستلام + تحويل لحظي/لحسابكم/لبطاقتكم/رقم مرجعي)
    if (/الاهلى|الأهلي|\bnbe\b|بطاقة المدفوعة مقدماً|ببطاقتكم مسبقة الدفع|لبطاقتكم مسبقة الدفع|NBE OTP/i.test(line) || /\bnbe\b/i.test(senderLower)) return 'NBE';
    if ((/تم خصم|تم إضافة|تم تنفيذ|تم إستلام/.test(line) && /رقم 5432|بطاقة/.test(line)) ||
        (/تم إضافة تحويل لحظي|تم تنفيذ تحويل لحظي|تم إستلام عملية تحويل/.test(line) && /لحسابكم|لبطاقتكم|رقم مرجعي|للمزيد اتصل/.test(line))) return 'NBE';

    if (/\bqnb\b|كشف حساب كارتك|المنتهي ب\s*\d.*1473/i.test(combined)) return 'QNB';
    if (/ipn transfer (sent|received)|ref#\s*\w+/i.test(lower) && !/hsbc|orange|nbe|cib|misr|adib|alex|aaib|fab|saib/i.test(combined)) return 'QNB';
    if (/your (debit|credit) card\s*\*+/i.test(lower) && /qnb/i.test(combined)) return 'QNB';

    // Fall back to a clean alphabetic SMS sender ID (e.g. "CIB", "ADIB", "B.MISR") instead of mislabeling as QNB
    if (senderClean && !isPaymentNetwork(senderClean) && /[A-Za-z\u0600-\u06FF]{2,}/.test(senderClean) && !/^\+?\d[\d\s\-]+$/.test(senderClean) && senderClean.length <= 28) {
      return senderClean.replace(/\s+/g, ' ');
    }
    return 'Unknown';
  }

  /** Returns true if message should not create a transaction (OTP, PIN update, request id only) */
  shouldSkipInsert(text: string, parsed: Partial<ParsedTransaction>): boolean {
    if (isNonTransactionNotice(text)) return true;
    if (/your otp\s+\d+\s+available for|otp:\s*\d+.*الرقم السرى|هذا الكود سرى|nbe otp:\s*\d+/i.test(text)) return true;
    if (/pin has been updated|تم تقديم طلبكم رقم/i.test(text) && !parsed.amount) return true;
    if (/كشف حساب كارتك|الحد الادني للسداد/i.test(text)) return true;
    if (!parsed.amount || parseFloat(parsed.amount || '0') <= 0) {
      if (/otp|pin updated|طلبكم رقم/i.test(text)) return true;
    }
    return false;
  }

  parseHsbc(text: string): Partial<ParsedTransaction> {
    const data: Partial<ParsedTransaction> = { bank: 'HSBC', type: 'Unknown', entity: null, direction: 'Out', amount: null, account: null };
    data.amount = this.extractAmount(text);

    const accMatch = /(?:025-)?(\d{3}-\d{6}-\d{3}|\d{3}-\d{3}\*+-\d{3})/.exec(text);
    if (accMatch) data.account = accMatch[1];
    if (!data.account) {
      const m = /(?:ending|card)\s*\*+\s*(\d{4})/i.exec(text);
      if (m) data.account = `****${m[1]}`;
    }

    const lower = text.toLowerCase();
    if (classifySms(text) === 'declined') {
      data.type = 'Declined';
      data.direction = 'None';
      return data;
    }
    if (/ipn inward transfer|credited with ipn/i.test(lower)) {
      data.type = 'IPN In';
      data.direction = 'In';
      const match = /from\s+(.+?)(?:\s+with reference|on \d)/i.exec(text);
      if (match) data.entity = match[1].trim();
    } else if (/ipn outward transfer|debited with ipn/i.test(lower)) {
      data.type = 'IPN Out';
      data.direction = 'Out';
      const match = /to\s+(.+?)(?:\s+with reference|on \d)/i.exec(text);
      if (match) data.entity = match[1].trim();
    } else if (/atm cash deposit/i.test(lower)) {
      data.type = 'ATM Deposit';
      data.direction = 'In';
      data.entity = 'ATM';
    } else if (/atm.*withdrawal|atm cash withdrawal/i.test(lower)) {
      data.type = 'ATM Withdrawal';
      data.direction = 'Out';
      data.entity = 'ATM';
    } else if (/charges from/i.test(lower)) {
      data.type = 'Bank Fees';
      data.direction = 'Out';
      data.entity = 'HSBC';
    } else if (/purchase from/i.test(lower)) {
      data.type = 'Purchase';
      data.direction = 'Out';
      const match = /^From HSBC:\s*\d{2}[A-Z]{3}\d{2}\s+(.+?)\s+Purchase/i.exec(text);
      if (match) data.entity = match[1].trim();
    }

    if (text.includes(' EGP ') && text.match(/\d+\.\d+\s*[-+]/)) {
      // The thousands separator matters: "1,000.00-" is a thousand, not zero.
      const plusMinus = text.match(/(\d[\d,]*\.\d+)\s*([-+])/);
      if (plusMinus) {
        data.amount = plusMinus[1].replace(/,/g, '');
        data.direction = plusMinus[2] === '+' ? 'In' : 'Out';
      }
    }
    return data;
  }

  parseQnb(text: string): Partial<ParsedTransaction> {
    const data: Partial<ParsedTransaction> = { bank: 'QNB', type: 'Unknown', entity: null, direction: 'Out', amount: null, account: null };
    data.amount = this.extractAmount(text);

    let m = /(?:Card|Debit Card|Credit Card)\s+\*{2,4}\s*(\d{4})/i.exec(text);
    if (m) data.account = `****${m[1]}`;
    if (!data.account) {
      m = /المنتهي ب\s*(\d{4})/.exec(text);
      if (m) data.account = `****${m[1]}`;
    }
    if (!data.account) {
      m = /(?:from|on)\s+(\d{4})\s+on\s+\d/.exec(text);
      if (m) data.account = m[1];
    }
    if (!data.account) {
      m = /on\s+(\d{4})\s+on\s+/.exec(text);
      if (m) data.account = m[1];
    }

    const lower = text.toLowerCase();
    if (classifySms(text) === 'declined') {
      data.type = 'Declined';
      data.direction = 'None';
      return data;
    }
    // Arabic: instant transfer added to your account = income (in case bank wasn't detected as NBE)
    if (/تم إضافة تحويل لحظي لحسابكم|تم إضافة تحويل لحظي/.test(text)) {
      data.type = 'IPN In';
      data.direction = 'In';
      m = /من\s+([^\d]+?)(?:\s+ورقم|\s+رقم مرجعي|$)/.exec(text);
      if (m) data.entity = m[1].trim();
      return data;
    }
    if (/ipn transfer sent|transfer sent with amount/i.test(lower)) {
      data.type = 'IPN Out';
      data.direction = 'Out';
      data.entity = null;
      return data;
    }
    if (/ipn transfer received|transfer received with amount/i.test(lower)) {
      data.type = 'IPN In';
      data.direction = 'In';
      m = /on\s+(\d+)\s+on/.exec(text);
      if (m) data.entity = `User ${m[1]}`;
      return data;
    }
    if (/reversed/i.test(lower)) {
      data.type = 'Reversal';
      data.direction = 'In';
      // Lazy `.+?` (not a curated char class) so POS noise like `*`, `#`, `-` in the
      // merchant name never breaks the match — only the trailing anchor stops it.
      m = /(?:@|at)\s+(.+?)(?:\s+with|\s+has been|$)/i.exec(text);
      if (m) data.entity = m[1].trim();
      return data;
    }
    if (/successful transaction of\s+EGP|had a Successful transaction/i.test(lower)) {
      data.type = 'Card Purchase';
      data.direction = 'Out';
      m = /@\s*(.+?)(?:\s*,|\s+your|$)/i.exec(text);
      if (m) data.entity = m[1].trim();
      return data;
    }
    return data;
  }

  parseOrangeCash(text: string): Partial<ParsedTransaction> {
    const data: Partial<ParsedTransaction> = { bank: 'Orange Cash', type: 'Unknown', entity: null, direction: 'Out', amount: null, account: null };
    data.amount = this.extractAmount(text);

    const lower = text.toLowerCase();
    if (/successful (?:money )?transfer of\s+EGP\s+[\d,.]+ to\s+\d+/i.test(text)) {
      data.type = 'Transfer Out';
      data.direction = 'Out';
      const match = /to\s+(\d+)/.exec(text);
      if (match) data.entity = match[1];
    } else if (/receiver dial|cash out transaction/i.test(lower)) {
      data.type = 'Cash Out';
      data.direction = 'Out';
      const match = /receiver dial\s+(\d+)/i.exec(text);
      if (match) data.entity = match[1];
    } else if (/successful transaction to\s*\(|transaction to\s*\(/i.test(text)) {
      data.type = 'Merchant Payment';
      data.direction = 'Out';
      const match = /\(([^)]+)\)/.exec(text);
      if (match) data.entity = match[1].trim();
    } else if (/تم\s+(?:ال)?شحن[^\d]{0,20}(?:لرقم|للرقم|الى رقم|إلى رقم)\s*\d+/.test(text)) {
      data.type = 'Mobile Top-up';
      data.direction = 'Out';
      const match = /(?:لرقم|للرقم|الى رقم|إلى رقم)\s*(\d+)/.exec(text);
      if (match) data.entity = match[1];
    } else if (/(?:recharged to|successful recharge for)\s+\d+/i.test(lower)) {
      data.type = 'Mobile Top-up';
      data.direction = 'Out';
      const match = /(?:recharged to|recharge for)\s+(\d+)/i.exec(text);
      if (match) data.entity = match[1];
    } else if (/you received money transfer|you have received EGP|تم استلام مبلغ|استقبلت تحويل|إستلام عملية تحويل|لقد استقبلت/i.test(text)) {
      data.type = 'Transfer In';
      data.direction = 'In';
      let match = /from\s+(.+?)(?:\s+Your|\s+Your new|\.\s*Transaction)/i.exec(text);
      if (match) data.entity = match[1].trim();
      if (!data.entity) {
        match = /من\s+([\d\s\-]+?)(?:\s*،|\.|رصيد)/.exec(text);
        if (match) data.entity = match[1].trim();
      }
      if (!data.entity) {
        match = /من\s+(\d+)/.exec(text);
        if (match) data.entity = match[1];
      }
    } else if (/successful transfer of|transfer of EGP/i.test(lower) && /to\s+\d+/.test(text)) {
      data.type = 'Transfer Out';
      data.direction = 'Out';
      const match = /to\s+(\d+)/.exec(text);
      if (match) data.entity = match[1];
    }

    return data;
  }

  parseNbe(text: string): Partial<ParsedTransaction> {
    const data: Partial<ParsedTransaction> = { bank: 'NBE', type: 'Unknown', entity: null, direction: 'Out', amount: null, account: null };
    data.amount = this.extractAmount(text);

    let m = /رقم\s*(\d{4})|بطاقة.*?(\d{4})\s*By/.exec(text);
    if (m) data.account = `****${m[1] || m[2]}`;

    if (classifySms(text) === 'declined') {
      data.type = 'Declined';
      data.direction = 'None';
      return data;
    }
    if (/تم خصم/.test(text)) {
      data.direction = 'Out';
      data.type = 'Card Purchase';
      // Merchant only: stop at يوم, الساعه, المتاح, للمزيد, إتصل (no date/time/balance/contact)
      m = /عند\s+(.+?)\s*(?:يوم|الساعه|المتاح|للمزيد|إتصل|\d)/.exec(text);
      if (m) {
        data.entity = m[1].replace(/\s+OC\s*$/, '').trim();
      }
      if (!data.entity) {
        m = /By\s+(.+?)(?:\s+عند|\s+يوم|$)/.exec(text);
        if (m) data.entity = m[1].trim();
      }
    } else if (/تم إضافة تحويل لحظي|تم إضافة/.test(text)) {
      data.direction = 'In';
      data.type = 'IPN In';
      m = /من\s+([^\d]+?)(?:\s+ورقم|\s+رقم مرجعي|$)/.exec(text);
      if (m) data.entity = m[1].trim();
    } else if (/تم تنفيذ تحويل لحظي|تم تنفيذ/.test(text)) {
      data.direction = 'Out';
      data.type = 'IPN Out';
      m = /إلى\s+([^\s]+(?:\s+[A-Z]\*+)*[\s\w]*?)(?:\s+رقم مرجعي|$)/.exec(text);
      if (m) data.entity = m[1].trim();
    } else if (/تم إستلام عملية تحويل|استقبلت/.test(text)) {
      data.direction = 'In';
      data.type = 'Transfer In';
      m = /من\s+(.+?)(?:\s*،|\.|رصيد)/.exec(text);
      if (m) data.entity = m[1].trim();
    }

    if (/عند\s+NBE ATM|NBE ATM\d+/.test(text)) {
      data.type = 'ATM Withdrawal';
      data.entity = 'ATM';
    }
    return data;
  }

  parse(original: string, sender?: string): ParsedTransaction {
    const whole = normalizeDigits(original);
    // The wallet may only be named in the advert, so the bank is read from the whole message.
    const bank = this.detectBank(whole, sender);
    // Everything else is read from the receipt: an advert after it must not supply the amount.
    const message = withoutTrailingAd(whole);
    let data: Partial<ParsedTransaction>;

    switch (bank) {
      case 'HSBC':
        data = this.parseHsbc(message);
        break;
      case 'Orange Cash':
        data = this.parseOrangeCash(message);
        break;
      case 'NBE':
        data = this.parseNbe(message);
        break;
      case 'QNB':
        data = this.parseQnb(message);
        break;
      default:
        data = { ...this.parseQnb(message), bank };
    }

    const date = this.extractDate(message);
    const time = this.extractTime(message);
    const account = data.account ?? this.extractAccountGeneric(message);
    const amount = data.amount ?? this.extractAmount(message);

    const out: ParsedTransaction = {
      bank: data.bank!,
      type: data.type!,
      entity: data.entity ?? null,
      direction: data.direction!,
      amount: amount ?? null,
      account,
      date,
      time,
      cashFlow: this.determineCashFlow(data.direction!, data.type!),
      originalMessage: original,
    };

    if (out.type === 'Declined' || this.shouldSkipInsert(message, { ...data, amount })) {
      out.skipInsert = true;
    }

    const verdict = classifySms(message);
    out.verdict = verdict;
    if (verdict === 'declined') {
      out.type = 'Declined';
      out.direction = 'None';
      out.skipInsert = true;
      out.cashFlow = this.determineCashFlow(out.direction, out.type);
    } else if (verdict === 'unreadable') {
      out.skipInsert = true;
    } else if (verdict === 'reversal') {
      out.type = 'Reversal';
      out.direction = 'In';
      out.cashFlow = this.determineCashFlow(out.direction, out.type);
    } else if (verdict === 'refund') {
      out.type = 'Refund';
      out.direction = 'In';
      out.cashFlow = this.determineCashFlow(out.direction, out.type);
    }
    return out;
  }
}

/** Wording that confirms money actually moved (an OTP or promo never says this). */
export const CONFIRMED_MOVEMENT =
  /\b(?:debited|credited|charged|withdrawn|was used|has been (?:sent|received|transferred|deducted)|you have (?:sent|received)|received money|successful(?:ly)? (?:money )?(?:transaction|transfer|payment|recharged?|cash ?out)|transfer (?:sent|received))\b|تم\s+(?:خصم|إضافة|اضافة|تنفيذ|استلام|إستلام|سحب|تحويل|دفع|سداد|شراء|إيداع|ايداع|(?:ال)?شحن)|استقبلت/i;

/** Advertising wording (discounts, offers, prizes). Receipts can carry an advert after them. */
export const PROMO_WORDING =
  /\d+\s*%|\boffers?\b|\bpromo|\bwin\b|\benjoy\b|T&Cs?\b|terms and conditions|عرض|اكسب|تكسب|استمتع|جوائز|جوايز|الشروط والأحكام|احصل على/i;

/**
 * The receipt part of a message that ends with an advert ("...رقم المعاملة 123.\nعرض مايتفوتش! وفّر
 * 540 جنيه..."), or the message unchanged. It cuts only where a sentence or line that reads as an
 * advert starts after a part that already confirms money moved, so a pure promotion is never
 * turned into something that looks like a receipt. Expects ASCII digits.
 */
export function withoutTrailingAd(text: string): string {
  // Sentence ends: a line break, or . ! ? ؟ followed by space (a decimal point is not followed by space).
  const boundary = /\n+|[.!؟?](?=\s)\s*/g;
  let m: RegExpExecArray | null;
  while ((m = boundary.exec(text))) {
    const cut = m.index + m[0].length;
    if (cut >= text.length) break;
    const head = text.slice(0, cut);
    const tail = text.slice(cut);
    // The first sentence of what follows decides whether the rest is an advert.
    const next = tail.split(/\n|[.!؟?](?=\s)/)[0];
    if (
      CONFIRMED_MOVEMENT.test(head) &&
      (PROMO_WORDING.test(next) || isPromotionQuickFilter(next)) &&
      !CONFIRMED_MOVEMENT.test(tail)
    ) {
      return head.trim();
    }
  }
  return text;
}

/** Quick filter: promotions/ads (does not affect transaction detection). */
export function isPromotionQuickFilter(message: string): boolean {
  const m = message.trim();
  // Shortcode/ref in QNB promos (e.g. ت.ض204899052)
  if (/\b204899052\b/.test(m)) return true;
  // "Reply 1 now" / subscription prompt (نجم أفلام, etc.)
  if (/رد\s*ب\s*1\s*(?:الاّن|الآن)/.test(m)) return true;
  // "Congrats you won X gift" / prize promo
  if (/مبروك\s*كسبت\s*[\d\s]*(?:وحدة\s*)?هدية/.test(m)) return true;
  // "Subscribe to X" (نجم أفلام format)
  if (/اشترك\s*في\s*[^ب]+ب\s*\d+\s*جنيه/.test(m)) return true;
  // "Your chance to win" promo
  if (/فرصتك\s*تكسب\s*[\d,]+/.test(m)) return true;
  // Cashback promo (خروجة ال Valentine, etc.)
  if (/كاش\s*باك|cash\s*back|100%\s*كاش\s*باك|رجعلك\s*100%/.test(m)) return true;
  return false;
}

// ===== CATEGORIZATION =====

export type TransactionRule = { id?: string; entity_pattern?: string; bank?: string; transaction_type?: string; category: string; type: 'income' | 'expense'; updated_at?: string };

export const VALID_CATEGORIES = new Set([
  'salary', 'freelance', 'investment', 'other_income',
  'food', 'transport', 'utilities', 'entertainment', 'health', 'education', 'shopping', 'ipn', 'other_expense'
]);

export function toSchemaCategory(cat: string): string {
  if (VALID_CATEGORIES.has(cat)) return cat;
  const lower = cat.toLowerCase();
  if (/salary|payroll/.test(lower)) return 'salary';
  if (/freelance|invoice/.test(lower)) return 'freelance';
  if (/investment|dividend/.test(lower)) return 'investment';
  if (/food|grocery|dining|restaurant/.test(lower)) return 'food';
  if (/transport|taxi|uber|petrol/.test(lower)) return 'transport';
  if (/utility|bill|fee/.test(lower)) return 'utilities';
  if (/entertainment|cinema/.test(lower)) return 'entertainment';
  if (/health|pharmacy|hospital/.test(lower)) return 'health';
  if (/education|school|course/.test(lower)) return 'education';
  if (/shopping|mall|store/.test(lower)) return 'shopping';
  if (/ipn|transfer/.test(lower)) return 'ipn';
  if (/\b(income|in|credit)\b/.test(lower)) return 'other_income';
  if (lower === 'other') return 'other_expense';
  return 'other_expense';
}

export type CategorySource = 'rule' | 'curated' | 'keyword' | 'type' | 'default';

export function defaultCategoryDetail(
  transactionType: string,
  entity: string | null,
  direction?: string,
): { category: string; source: CategorySource; confidence: number } {
  const type = transactionType.toLowerCase();
  const isIn =
    direction === 'In' ||
    (direction !== 'Out' && /\b(in|credit|credited|received|deposit|reversal|refund)\b|إضافة/i.test(type));

  if (isIn) {
    if (type.includes('salary') || type.includes('payroll')) return { category: 'salary', source: 'type', confidence: 0.5 };
    if (type.includes('freelance') || type.includes('invoice')) return { category: 'freelance', source: 'type', confidence: 0.5 };
    if (type.includes('investment') || type.includes('dividend')) return { category: 'investment', source: 'type', confidence: 0.5 };
    return { category: 'other_income', source: 'default', confidence: 0 };
  }

  if (/\batm\b|withdrawal|\bcash out\b/.test(type)) return { category: 'other_expense', source: 'type', confidence: 0.5 };
  if (/\b(fees?|charges?)\b|top-?up|recharge/.test(type)) return { category: 'utilities', source: 'type', confidence: 0.5 };
  if (/\bipn\b|transfer/.test(type)) return { category: 'ipn', source: 'type', confidence: 0.5 };

  const m = lookupMerchant(entity) ?? keywordMerchant(entity);
  if (m) return { category: m.category, source: m.source, confidence: m.confidence };

  return { category: 'other_expense', source: 'default', confidence: 0 };
}

export function getDefaultCategory(transactionType: string, entity: string | null, direction?: string): string {
  return defaultCategoryDetail(transactionType, entity, direction).category;
}

export interface CategorizedTransaction {
  category: string;
  type: 'income' | 'expense';
  /** True if a user rule decided the category (the AI audit must not override it). */
  matchedRule: boolean;
  /** Id of the matching rule, if any. */
  ruleId?: string;
  categorySource: CategorySource;
  confidence: number;
}

/**
 * Category + income/expense for a parsed SMS: the first matching user rule (rules must be sorted by
 * priority, highest first), otherwise the default category for the transaction type / entity.
 * Throws if a rule's entity_pattern is not a valid regular expression.
 */
export function categorizeParsedTransaction(parsed: ParsedTransaction, rules: TransactionRule[]): CategorizedTransaction {
  let category = 'Uncategorized';
  const isReversalOrRefund = parsed.type === 'Reversal' || parsed.type === 'Refund';
  const incoming = parsed.direction === 'In' || isReversalOrRefund;
  const outgoing = !incoming && parsed.direction === 'Out';
  let type: 'income' | 'expense' = incoming ? 'income' : 'expense';
  if (parsed.direction === 'None' || parsed.type === 'Declined') type = 'expense';

  let matchedRule = false;
  let ruleId: string | undefined;
  let categorySource: CategorySource = 'default';
  let confidence = 0;

  if (rules.length > 0) {
    for (const rule of rules) {
      if (incoming && rule.type === 'expense') continue;
      if (outgoing && rule.type === 'income') continue;

      if (!rule.entity_pattern && !rule.bank && !rule.transaction_type) continue;

      if (rule.entity_pattern) {
        if (!parsed.entity) continue;
        const regex = new RegExp(rule.entity_pattern, 'i');
        if (!regex.test(parsed.entity)) continue;
      }

      if (rule.bank && parsed.bank !== rule.bank) continue;

      if (rule.transaction_type && parsed.type !== rule.transaction_type) continue;

      category = rule.category;
      type = rule.type;
      matchedRule = true;
      ruleId = rule.id;
      categorySource = 'rule';
      confidence = 1;
      break; // Use first matching rule (highest priority)
    }
  }

  // Fallback categorization based on transaction type
  if (!matchedRule) {
    const detail = defaultCategoryDetail(parsed.type, parsed.entity, parsed.direction);
    category = detail.category;
    categorySource = detail.source;
    confidence = detail.confidence;
  }
  category = toSchemaCategory(category);

  if (isReversalOrRefund) {
    type = 'income';
    if (!['salary', 'freelance', 'investment', 'other_income'].includes(category)) {
      category = 'other_income';
      categorySource = 'default';
      confidence = 0;
    }
  }

  // Ensure category is never blank - default based on transaction type
  if (!category || category.trim() === '' || category === 'Uncategorized') {
    category = type === 'income' ? 'other_income' : 'other_expense';
    categorySource = 'default';
    confidence = 0;
  }

  return { category, type, matchedRule, ruleId, categorySource, confidence };
}

/** `cash_flow` column value: the parser's, or derived from income/expense. */
export function resolveCashFlow(parsed: ParsedTransaction, type: 'income' | 'expense'): string {
  return ['Cash In (+)', 'Cash Out (-)', 'Unknown'].includes(parsed.cashFlow)
    ? parsed.cashFlow
    : (type === 'income' ? 'Cash In (+)' : 'Cash Out (-)');
}
