/**
 * The only words that may leave the phone in a shared training sample (see redact.ts). Hand reviewed:
 * banking wording only, no single letters, nothing that is also a person's or shop's name
 * (so no Will, Total, Home, علي, العزيز, كريم, نور, امل). Add words only with the same care.
 */
const ENGLISH = `a an and are as at be been by can cannot could do for from has have if in is it its no not of on or our
please the this to was we were with you your
account acc amount atm authorized available balance bank banking bill bonus branch bought buy call cancelled canceled card
cash charge charged charges code completed contact could credit credited currency current customer date dear debit debited
declined deducted deposit deposited detail details due enjoy exceeded expired failed fee fees fraud funds incorrect
insufficient installment instant invalid ipn limit loan merchant message minimum mobile money month monthly new now offer
online outgoing incoming paid password pay payment payments pin point points pos process processed purchase rate reason
received receive recharge ref reference refund refunded rejected reminder request reversal reversed salary secure sent send
service statement successful successfully terms conditions apply time transaction transfer transferred unable unsuccessful
used verification via voided wallet was withdrawal withdrawn withdraw otp one share never valid minutes enter confirm egp usd eur sar aed le`;

const ARABIC = `من الى إلى عن في على لدى عند مع او أو ثم بعد قبل لا لم لن ما هذا هذه تم يتم تمت تتم قد
خصم سحب إيداع ايداع إضافة اضافة تحويل دفع سداد شراء استلام إستلام استقبلت استرداد رد ارجاع إرجاع عكس إلغاء الغاء رفض مرفوض مرفوضة مرفوضه
تنفيذ إتمام اتمام قبول فشل فشلت تعذر ناسف نأسف لعدم عدم كفاية كاف غير كافي
عملية العملية المعاملة معاملة عمليه العمليه مبلغ المبلغ بمبلغ بقيمة قيمة جنيه جنية جم مصري
بطاقة البطاقة بطاقه بطاقتك بطاقتكم الائتمان ائتمان الخصم المباشر
حساب الحساب حسابك حسابكم لحسابك لحسابكم رصيد الرصيد رصيدك رصيدكم المتاح الحالي
رقم رقمكم المرجعي مرجعي يوم بتاريخ الساعة الساعه تاريخ
كارت كارتك محفظة محفظتك المحفظة ماكينة الصراف الآلي الالي فرع
لحظي اللحظي فوري رسوم مصاريف عمولة قسط القسط راتب مرتب
كود رمز التحقق التفعيل التأكيد السري الرقم لا تشاركه أحد
عرض خصم خاصة الشروط والأحكام للتفاصيل اتصل برجاء يرجى رجاء الاتصال العميل عميلنا بنك البنك
ناجحة ناجحه بنجاح الخاص الخاصة بك لك لكم`;

export const VOCABULARY: readonly string[] = `${ENGLISH} ${ARABIC}`.split(/\s+/).filter((w) => w.length > 1);
