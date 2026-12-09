/**
 * Representative bank / wallet SMS from banks used in Egypt (test fixtures). Account numbers,
 * names and references are made up; the wording follows the real alert formats.
 */
export interface SmsSample {
  name: string;
  sender: string;
  body: string;
}

export const TRANSACTION_SAMPLES = {
  cibCardPurchaseEn: {
    name: 'CIB card purchase (EN)',
    sender: 'CIB',
    body: 'Your CIB credit card ending with 1234 was charged for EGP 450.00 at CARREFOUR MAADI on 12/11/2026 14:32. Available limit EGP 20,550.00',
  },
  cibCreditEn: {
    name: 'CIB account credit (EN)',
    sender: 'CIB',
    body: 'Dear Customer, your account ****5678 has been credited with EGP 12,000.00 on 01/11/2026. Ref: TRX88231. Available balance EGP 32,100.00',
  },
  cibDebitAr: {
    name: 'CIB debit (AR)',
    sender: 'CIB',
    body: 'تم خصم مبلغ 300.00 جنيه من حسابك رقم ****5678 لدى VODAFONE EG يوم 14/11/2026 الساعة 09:10. الرصيد المتاح 4,200.00 جنيه',
  },
  nbeCardPurchaseAr: {
    name: 'NBE card purchase (AR)',
    sender: 'NBE',
    body: 'تم خصم 250.00 جم من بطاقة رقم 7788 عند CARREFOUR يوم 12/11 الساعه 14:30 المتاح 5000.00 جم للمزيد إتصل 19623',
  },
  nbeInstantTransferInAr: {
    name: 'NBE instant transfer in (AR)',
    sender: 'NBE',
    body: 'تم إضافة تحويل لحظي لحسابكم بمبلغ 1500.00 جم من AHMED MOHAMED رقم مرجعي 55667788 للمزيد اتصل 19623',
  },
  nbeInstantTransferOutAr: {
    name: 'NBE instant transfer out (AR)',
    sender: 'NBE',
    body: 'تم تنفيذ تحويل لحظي من حسابكم بمبلغ 700.00 جم إلى MONA ALI رقم مرجعي 99001122',
  },
  banqueMisrDebitAr: {
    name: 'Banque Misr debit (AR)',
    sender: 'BanqueMisr',
    body: 'بنك مصر: تم خصم مبلغ 1,250.00 جنيه من حسابكم رقم ****4321 بتاريخ 10/11/2026 لدى AMAZON EG. الرصيد المتاح 8,750.00 جنيه',
  },
  banqueMisrCreditEn: {
    name: 'Banque Misr credit (EN)',
    sender: 'BanqueMisr',
    body: 'Banque Misr: Your account no. ****4321 was credited with EGP 5,000.00 on 15/11/2026 Ref 7781223. Available balance EGP 13,750.00',
  },
  qnbCardPurchaseEn: {
    name: 'QNB card purchase (EN)',
    sender: 'QNB',
    body: 'Your Debit Card ****1473 had a Successful transaction of EGP 320.50 @ TALABAT , your available balance is EGP 4,100.00',
  },
  qnbIpnSentEn: {
    name: 'QNB IPN transfer sent (EN)',
    sender: 'QNB',
    body: 'IPN transfer sent with amount EGP 1,000.00 from 1473 on 12/11 at 10:15 Ref# AB12CD',
  },
  hsbcPurchaseEn: {
    name: 'HSBC card purchase (EN)',
    sender: 'HSBC',
    body: 'From HSBC: 13NOV26 CARREFOUR CITY STARS Purchase from card ending ****9876 for EGP 780.00 -',
  },
  hsbcIpnInEn: {
    name: 'HSBC IPN inward transfer (EN)',
    sender: 'HSBC',
    body: 'From HSBC: Your account 025-123456-001 has been credited with IPN inward transfer of EGP 2,500.00 from AHMED ALI with reference 99812 on 14NOV26',
  },
  instapaySentEn: {
    name: 'InstaPay transfer sent (EN)',
    sender: 'InstaPay',
    body: 'InstaPay: You have sent EGP 600.00 to mohamed@instapay from your account ****2211 on 20/11/2026 11:05. Ref: 553311',
  },
  instapayReceivedAr: {
    name: 'InstaPay transfer received (AR)',
    sender: 'InstaPay',
    body: 'انستاباي: تم استلام تحويل بمبلغ 300.00 جنيه من sara@instapay على حسابك ****2211 رقم مرجعي 772211',
  },
  vodafoneCashReceivedAr: {
    name: 'Vodafone Cash received (AR)',
    sender: 'VF-Cash',
    body: 'تم استلام مبلغ 150.00 جنيه من رقم 01001234567 رصيدك الحالي 420.00 جنيه. فودافون كاش',
  },
  vodafoneCashSentAr: {
    name: 'Vodafone Cash sent (AR)',
    sender: 'VF-Cash',
    body: 'تم تحويل مبلغ 80.00 جنيه إلى رقم 01111234567 بنجاح. رصيدك الحالي 340.00 جنيه. فودافون كاش',
  },
  orangeCashReceivedEn: {
    name: 'Orange Cash received (EN)',
    sender: 'Orange Cash',
    body: 'You received money transfer of EGP 200.00 from 01234567890 Your new balance is EGP 650.00. Transaction ID: 12345',
  },
  // The receipt is followed by an advert whose prices (540, 300, 840 جنيه) are not the amount.
  orangeCashTopUpWithAdAr: {
    name: 'Orange Cash mobile top-up followed by an advert (AR)',
    sender: 'Orange Cash',
    body: 'تم شحن بنجاح لرقم 01001234567 بقيمة 164.29، رصيدك الحالي 155.80 جنيه، رقم المعاملة 25000012345678.\nعرض مايتفوتش! وفّر 540 جنيه واشترك في Yango Play سنة كاملة بخصم 65% بـ300 جنيه بدل 840 جنيه. ادفع دلوقتي باورنچ كاش https://example.com/a https://example.com/b',
  },
} satisfies Record<string, SmsSample>;

export const IGNORED_SAMPLES = {
  otpEn: {
    name: 'Generic OTP (EN)',
    sender: 'CIB',
    body: 'Your OTP 482913 available for 5 minutes. Do not share it with anyone.',
  },
  otpWithAmountEn: {
    name: 'Purchase OTP that mentions an amount (EN)',
    sender: 'CIB',
    body: 'Your OTP for the transaction of EGP 450.00 at AMAZON is 739201. Never share this code.',
  },
  otpAr: {
    name: 'OTP (AR)',
    sender: 'BanqueMisr',
    body: 'رمز التحقق الخاص بك هو 551234 لا تشاركه مع أحد',
  },
  nbeOtp: {
    name: 'NBE OTP',
    sender: 'NBE',
    body: 'NBE OTP: 908172 for your online purchase. هذا الكود سرى',
  },
  promoCashbackEn: {
    name: 'Cashback promo (EN)',
    sender: 'CIB',
    body: 'Enjoy 20% cashback on all purchases with your CIB card! Offer valid till 30/11. T&Cs apply',
  },
  promoDiscountAr: {
    name: 'Discount promo (AR)',
    sender: 'BanqueMisr',
    body: 'عرض خاص! احصل على خصم 30% على مشترياتك من نون باستخدام بطاقة بنك مصر حتى 31/12. تطبق الشروط والأحكام',
  },
  promoWalletAr: {
    name: 'Wallet promo (AR)',
    sender: 'VF-Cash',
    body: 'فرصتك تكسب 10,000 جنيه! حول بفودافون كاش واكسب جوايز كل يوم',
  },
  declinedEn: {
    name: 'Declined card transaction (EN)',
    sender: 'QNB',
    body: 'Your Debit Card ****1473 transaction of EGP 99.00 @ NETFLIX was declined due to insufficient funds',
  },
  personal: {
    name: 'Personal message',
    sender: '+201001234567',
    body: 'See you at 7, bring the 2 books',
  },
} satisfies Record<string, SmsSample>;
