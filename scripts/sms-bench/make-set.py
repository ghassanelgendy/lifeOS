#!/usr/bin/env python3
"""Writes synthetic-set.jsonl: hand-written bank / wallet SMS from invented institutions, used by the
SMS model study. Every name, number and amount is made up. Written before any model was run on it;
do not edit messages or labels to suit a model.

Columns: kind, direction, amount, currency, party, account_last4, balance. `balance` is the remaining
balance or available limit the message states. `alt` lists other acceptable party strings."""
import json, pathlib

rows = []
def add(sender, body, kind, d=None, amt=None, cur=None, party=None, acc=None, bal=None, tags=(), alt=()):
    rows.append(dict(id=f"s{len(rows)+1:03d}", sender=sender, body=body, tags=list(tags), party_alt=list(alt),
        expected=dict(kind=kind, direction=d, amount=amt, currency=cur, party=party, account_last4=acc, balance=bal)))

T, RV, RF, DC, OTP, PR, RM, BL, OT = "transaction reversal refund declined otp promo reminder balance other".split()

# --- English, money moved ---
add("NILEVERA", "Nilevera: EGP 1,284.50 left your card *4471 -> HAPPY PAWS VET, 03.12 18:22. You can still spend EGP 7,015.30.", T,"out",1284.5,"EGP","HAPPY PAWS VET","4471",7015.3, ["en"])
add("LotusTrust", "Money in! 9,750.00 EGP arrived in A/C ending 0932 | Source: BLUE HERON LOGISTICS PAYROLL | Bal 11,204.18 EGP", T,"in",9750,"EGP","BLUE HERON LOGISTICS PAYROLL","0932",11204.18, ["en"], ["BLUE HERON LOGISTICS"])
add("KESTREL", "Card 8820 tap-to-pay 67.00 EGP, merchant GREEN OLIVE BAKERY. Remaining 2,331.75 EGP. Not you? Block in app.", T,"out",67,"EGP","GREEN OLIVE BAKERY","8820",2331.75, ["en"])
add("ORBITMONEY", "You paid Salma Wagdy EGP 350 from your Orbit wallet. Fee EGP 1.50. Wallet total now EGP 812.40. Trace OM77120934", T,"out",350,"EGP","Salma Wagdy",None,812.4, ["en","fee"])
add("ORBITMONEY", "Tarek Fouad just sent you EGP 1,100. Wallet total now EGP 1,912.40. Trace OM77121555", T,"in",1100,"EGP","Tarek Fouad",None,1912.4, ["en"])
add("QASRBANK", "Cash taken out: EGP 3000 at ATM QASR-ZAMALEK-02 using card ending 5516 on 04 Dec. Ledger bal EGP 14,880.00", T,"out",3000,"EGP","QASR-ZAMALEK-02","5516",14880, ["en","atm"], ["ATM QASR-ZAMALEK-02"])
add("MARSAPAY", "Bill settled. DELTA WATER CO. received EGP 214.75 from your MarsaPay balance. Left: EGP 96.10", T,"out",214.75,"EGP","DELTA WATER CO.",None,96.1, ["en","bill"], ["DELTA WATER CO"])
add("SIDRA", "SIDRA BANK | PURCHASE | SAR 189.25 | AL NAKHEEL PHARMACY RIYADH | CARD XX7043 | AVL SAR 5,610.00", T,"out",189.25,"SAR","AL NAKHEEL PHARMACY RIYADH","7043",5610, ["en","gulf"], ["AL NAKHEEL PHARMACY"])
add("FALAJ", "Falaj Bank: AED 42.00 spent with your debit card ending 2219 at CORNICHE KARAK HOUSE. Available AED 3,087.55.", T,"out",42,"AED","CORNICHE KARAK HOUSE","2219",3087.55, ["en","gulf"])
add("FALAJ", "Salary of AED 14,200.00 deposited to account no. xxxxxx6630 by PEARL DUNE ENGINEERING LLC. New balance AED 15,003.20", T,"in",14200,"AED","PEARL DUNE ENGINEERING LLC","6630",15003.2, ["en","gulf"], ["PEARL DUNE ENGINEERING"])
add("NILEVERA", "Nilevera: your standing order of EGP 2,500.00 to MAADI HEIGHTS COMPOUND went out from a/c *1198 today.", T,"out",2500,"EGP","MAADI HEIGHTS COMPOUND","1198",None, ["en"])
add("LotusTrust", "A/C ending 0932: 15.00 EGP monthly SMS service fee collected. Bal 11,189.18 EGP", T,"out",15,"EGP",None,"0932",11189.18, ["en","fee"])
add("KESTREL", "Online order approved: USD 23.99 at CLOUDSHELF.IO on card 8820.", T,"out",23.99,"USD","CLOUDSHELF.IO","8820",None, ["en","foreign"])
add("HADARA", "Hadara Bank advises: your account **3305 was topped up by 500.00 EGP via branch deposit (ABBASSIA).", T,"in",500,"EGP",None,"3305",None, ["en"], ["ABBASSIA"])
add("QASRBANK", "Instant transfer out EGP 4,200.00 | to: HODA M. SHERIF | from a/c ..7781 | ref QB-99120-AX | avail. EGP 1,034.66", T,"out",4200,"EGP","HODA M. SHERIF","7781",1034.66, ["en"], ["HODA M SHERIF"])
add("SIDRA", "Incoming remittance QAR 950.00 from YASSER ALBADRI credited to your account ending 4402.", T,"in",950,"QAR","YASSER ALBADRI","4402",None, ["en","gulf"])
add("MARSAPAY", "Recharge done: 50 EGP airtime for 01X-XXXX-229, taken from MarsaPay. Left: EGP 46.10", T,"out",50,"EGP",None,None,46.1, ["en"], ["01X-XXXX-229"])
add("NILEVERA", "Quarterly profit of EGP 612.09 posted to savings *1198. Savings balance EGP 41,870.55", T,"in",612.09,"EGP",None,"1198",41870.55, ["en"])
# --- Egyptian Arabic, money moved ---
add("QASRBANK", "بنك القصر: اتخصم ٤٥٠٫٧٥ جنيه من كارتك اللي آخره ٥٥١٦ عند سوبر ماركت الهدى. فاضل في حسابك ١٤٤٢٩٫٢٥ جنيه", T,"out",450.75,"EGP","سوبر ماركت الهدى","5516",14429.25, ["ar-eg","arabic-digits"])
add("MARSAPAY", "مرسى باي: وصلك 600 جنيه من منة الله شوقي. رصيد محفظتك دلوقتي 646.10 جنيه", T,"in",600,"EGP","منة الله شوقي",None,646.1, ["ar-eg"])
add("MARSAPAY", "مرسى باي: بعت 275 ج.م لـ كريم الدسوقي بنجاح. مصاريف الخدمة 2 ج.م. رصيدك 369.10 ج.م", T,"out",275,"EGP","كريم الدسوقي",None,369.1, ["ar-eg","fee"])
add("HADARA", "عميلنا العزيز، تم قيد مبلغ 8,300.00 ج.م لصالح حسابكم المنتهي بـ 3305 قيمة مرتب شهر نوفمبر من شركة السهم الذهبي. الرصيد 9,120.40 ج.م", T,"in",8300,"EGP","شركة السهم الذهبي","3305",9120.4, ["ar-eg"])
add("NILEVERA", "سحبت 1500 جنيه من ماكينة ATM فرع المنيل بالكارت **4471. المتبقي 5515.30 جنيه", T,"out",1500,"EGP",None,"4471",5515.3, ["ar-eg","atm"], ["فرع المنيل","ماكينة ATM فرع المنيل","ATM فرع المنيل"])
add("SAHMWALLET", "محفظة سهم: دفعت 89.50 جنيه لمطعم فول الصبح من محفظتك. رقم الإيصال 5502118. الباقي 210.00 جنيه", T,"out",89.5,"EGP","مطعم فول الصبح",None,210, ["ar-eg"], ["فول الصبح"])
add("SAHMWALLET", "اتشحنت محفظتك بمبلغ 300 جنيه من منفذ كشك أبو سيف. الرصيد 510.00 جنيه", T,"in",300,"EGP","كشك أبو سيف",None,510, ["ar-eg"], ["منفذ كشك أبو سيف"])
add("LotusTrust", "بنك اللوتس: خرج من حسابك رقم xx0932 مبلغ ٢٬٠٠٠ جنيه قسط التمويل الشهري. الرصيد المتاح ٩٬١٨٩٫١٨ جنيه", T,"out",2000,"EGP",None,"0932",9189.18, ["ar-eg","arabic-digits"], ["قسط التمويل الشهري"])
add("QASRBANK", "شراء اونلاين 1,099 جنيه من متجر ركن الالكترونيات ببطاقة ****5516 يوم 02-12", T,"out",1099,"EGP","متجر ركن الالكترونيات","5516",None, ["ar-eg"], ["ركن الالكترونيات"])
add("HADARA", "تم تحويل لحظي وارد بقيمة 120.00 جنيه من أ. نجلاء صبحي إلى حسابك **3305", T,"in",120,"EGP","نجلاء صبحي","3305",None, ["ar-eg"], ["أ. نجلاء صبحي"])
# --- Gulf Arabic, money moved ---
add("SIDRA", "مصرف السدرة\nشراء عبر نقاط البيع\nمبلغ: 76.00 ر.س\nلدى: محمصة الديرة\nبطاقة: *7043\nالرصيد: 5,534.00 ر.س", T,"out",76,"SAR","محمصة الديرة","7043",5534, ["ar-gulf","multiline"])
add("SIDRA", "مصرف السدرة\nحوالة صادرة\nمبلغ: 1,500 ر.س\nإلى: عبدالرحمن القحطاني\nمن حساب: *4402\nالرسوم: 0.57 ر.س", T,"out",1500,"SAR","عبدالرحمن القحطاني","4402",None, ["ar-gulf","multiline","fee"])
add("FALAJ", "بنك الفلج: انسحب من بطاقتك المنتهية 2219 مبلغ 230.50 درهم في جمعية الواحة التعاونية. رصيدك المتوفر 2,857.05 درهم", T,"out",230.5,"AED","جمعية الواحة التعاونية","2219",2857.05, ["ar-gulf"])
add("TAMRBANK", "بنك تمر: وصلتك حوالة قدرها 85.250 د.ك من مشعل العنزي على حسابك ***9014", T,"in",85.25,"KWD","مشعل العنزي","9014",None, ["ar-gulf"])
add("TAMRBANK", "عزيزي العميل، تم سداد فاتورة شركة نسيم للاتصالات بمبلغ 12.500 د.ك من حسابك ***9014. رصيدك 402.750 د.ك", T,"out",12.5,"KWD","شركة نسيم للاتصالات","9014",402.75, ["ar-gulf","bill"], ["نسيم للاتصالات"])
# --- Mixed language / terse ---
add("KESTREL", "تم خصم EGP 330.00 on card 8820 at CINEMA GALAXY مدينة نصر. Avl bal EGP 2,001.75", T,"out",330,"EGP","CINEMA GALAXY مدينة نصر","8820",2001.75, ["mixed"], ["CINEMA GALAXY"])
add("ORBITMONEY", "Cashback وصل! EGP 18.20 added to wallet من Orbit Rewards. Total EGP 1,930.60", T,"in",18.2,"EGP","Orbit Rewards",None,1930.6, ["mixed"])
add("LotusTrust", "DR 745.00 EGP A/C 0932 POS SUNRISE FUEL STN RING RD 04/12 07:55 BAL 8,444.18", T,"out",745,"EGP","SUNRISE FUEL STN RING RD","0932",8444.18, ["en","terse"], ["SUNRISE FUEL STN"])
add("LotusTrust", "CR 5,000.00 EGP A/C 0932 CHQ DEP 000417 04/12 BAL 13,444.18", T,"in",5000,"EGP",None,"0932",13444.18, ["en","terse"])
# --- Reversal ---
add("NILEVERA", "Nilevera: we undid the EGP 1,284.50 charge from HAPPY PAWS VET on card *4471. The money is back; you can spend EGP 8,299.80.", RV,"in",1284.5,"EGP","HAPPY PAWS VET","4471",8299.8, ["en"])
add("QASRBANK", "Reversal: ATM withdrawal EGP 3000 on card 5516 was not dispensed and has been reversed. Ledger bal EGP 17,429.25", RV,"in",3000,"EGP",None,"5516",17429.25, ["en"])
add("MARSAPAY", "مرسى باي: التحويل لـ كريم الدسوقي اتلغى ورجعلك 277 ج.م على المحفظة. رصيدك 646.10 ج.م", RV,"in",277,"EGP","كريم الدسوقي",None,646.1, ["ar-eg"])
add("SIDRA", "مصرف السدرة: تم عكس عملية الشراء لدى محمصة الديرة بمبلغ 76.00 ر.س على البطاقة *7043", RV,"in",76,"SAR","محمصة الديرة","7043",None, ["ar-gulf"])
# --- Refund ---
add("KESTREL", "Refund from SKYLARK AIRWAYS: 2,450.00 EGP returned to card 8820. Remaining 4,451.75 EGP", RF,"in",2450,"EGP","SKYLARK AIRWAYS","8820",4451.75, ["en"])
add("FALAJ", "AED 99.00 has come back to your card ending 2219 from SOUQ LANTERN (returned item).", RF,"in",99,"AED","SOUQ LANTERN","2219",None, ["en","gulf"])
add("QASRBANK", "رجعنالك ١٠٩٩ جنيه من متجر ركن الالكترونيات على بطاقة ****5516 بعد إرجاع المنتج", RF,"in",1099,"EGP","متجر ركن الالكترونيات","5516",None, ["ar-eg","arabic-digits"], ["ركن الالكترونيات"])
add("SAHMWALLET", "محفظة سهم: استرداد مبلغ 89.50 جنيه من مطعم فول الصبح لمحفظتك. الرصيد 299.50 جنيه", RF,"in",89.5,"EGP","مطعم فول الصبح",None,299.5, ["ar-eg"], ["فول الصبح"])
add("TAMRBANK", "بنك تمر: رد لك متجر بوابة الخليج مبلغ 7.750 د.ك على حسابك ***9014", RF,"in",7.75,"KWD","متجر بوابة الخليج","9014",None, ["ar-gulf"], ["بوابة الخليج"])
# --- Declined / failed ---
add("NILEVERA", "Nilevera: we stopped a EGP 5,900.00 payment to GIZA GADGETS on card *4471 - not enough funds.", DC, tags=["en"])
add("KESTREL", "Card 8820: 129.00 EGP at STREAMNEST did not go through (wrong CVV). Nothing was taken.", DC, tags=["en"])
add("FALAJ", "Transaction of AED 1,200.00 at DESERT ROSE JEWELLERY declined. Card ending 2219 exceeded daily limit.", DC, tags=["en","gulf"])
add("QASRBANK", "للأسف عملية الشراء بمبلغ 2,300 جنيه من متجر ركن الالكترونيات مكملتش لأن الرصيد مش كفاية. كارت ****5516", DC, tags=["ar-eg"])
add("SIDRA", "مصرف السدرة: عملية مرفوضة بمبلغ 640 ر.س لدى فندق ميناء الشرق، السبب: البطاقة *7043 موقوفة", DC, tags=["ar-gulf"])
add("MARSAPAY", "مرسى باي: محاولة تحويل 900 ج.م فشلت. الرقم السري غلط. رصيدك زي ما هو 646.10 ج.م", DC,None,None,None,None,None,646.1, tags=["ar-eg"])
add("TAMRBANK", "ما قدرنا ننفذ حوالتك بمبلغ 250.000 د.ك لعدم توفر رصيد كافي في الحساب ***9014", DC, tags=["ar-gulf"])
add("LotusTrust", "Your transfer of 18,000.00 EGP from A/C 0932 bounced back unprocessed: beneficiary IBAN invalid. No amount was debited.", DC, tags=["en"])
# --- OTP ---
add("NILEVERA", "482913 is your Nilevera code to approve EGP 2,150.00 at TRAVELMINT. Never share it. Valid 3 min.", OTP, tags=["en"])
add("KESTREL", "Use 7741 to confirm adding card 8820 to your phone wallet. Kestrel staff will never ask for this.", OTP, tags=["en"])
add("QASRBANK", "الكود بتاعك 553102 لتأكيد تحويل 4,000 جنيه لـ سامح رزق. متقولوش لحد.", OTP, tags=["ar-eg"])
add("SIDRA", "رمز التحقق: 9034\nلعملية شراء بمبلغ 312.00 ر.س\nلدى متجر أفق\nلا تشارك الرمز", OTP, tags=["ar-gulf","multiline"])
add("ORBITMONEY", "Orbit login PIN: 66120. If this wasn't you, change your password.", OTP, tags=["en"])
add("FALAJ", "Do not disclose. 310877 authorises your AED 5,000.00 transfer to R. NAIR from account xxxxxx6630.", OTP, tags=["en","gulf"])
add("HADARA", "كلمة المرور لمرة واحدة لتفعيل خدمة الانترنت البنكي: 120458", OTP, tags=["ar-eg"])
# --- Promotions ---
add("NILEVERA", "Spend EGP 3,000 on your Nilevera card this weekend and get EGP 300 back! Ends Sunday.", PR, tags=["en"])
add("LotusTrust", "You're pre-approved for a personal loan up to 250,000 EGP at 0 admin fees. Reply LOAN.", PR, tags=["en"])
add("MARSAPAY", "حوّل أي مبلغ من مرسى باي النهارده والمصاريف علينا! وكمان فرصة تكسب 5000 جنيه", PR, tags=["ar-eg"])
add("SAHMWALLET", "خصم 25% على طلبك من مطعم فول الصبح لما تدفع بمحفظة سهم. بحد أقصى 40 جنيه", PR, tags=["ar-eg"])
add("SIDRA", "قسّط مشترياتك فوق 1,000 ر.س على 12 شهر بدون فوائد مع بطاقة السدرة الائتمانية", PR, tags=["ar-gulf"])
add("ORBITMONEY", "Eid gift 🎁 100 EGP could be yours: invite a friend to Orbit and you both get paid after their first top-up.", PR, tags=["en"])
add("TAMRBANK", "ادخر 50 د.ك شهرياً وادخل السحب على 10,000 د.ك. للاشتراك زر التطبيق", PR, tags=["ar-gulf"])
# --- Bill / due reminders ---
add("KESTREL", "Reminder: your Kestrel credit card 8820 statement is EGP 6,730.15, minimum EGP 336.50, due 18 Dec.", RM, tags=["en"])
add("MARSAPAY", "فاتورة الكهربا بتاعتك 418.60 جنيه مستنياك. ادفعها من مرسى باي قبل يوم 10", RM, tags=["ar-eg"])
add("HADARA", "تذكير: قسط القرض بمبلغ 1,875.00 ج.م هيتخصم من حسابك **3305 يوم 01/01. برجاء توفير الرصيد", RM, tags=["ar-eg"])
add("FALAJ", "AED 750.00 will be debited from account xxxxxx6630 on 15/12 for your car finance instalment.", RM, tags=["en","gulf"])
add("SIDRA", "مصرف السدرة: المبلغ المستحق على بطاقتك *7043 هو 2,210.40 ر.س، آخر موعد للسداد 25 ديسمبر", RM, tags=["ar-gulf"])
# --- Balance only ---
add("NILEVERA", "Nilevera balance check: a/c *1198 holds EGP 41,870.55 as of 04 Dec 09:00.", BL,None,None,"EGP",None,"1198",41870.55, tags=["en"])
add("SAHMWALLET", "رصيد محفظة سهم الحالي 299.50 جنيه.", BL,None,None,"EGP",None,None,299.5, tags=["ar-eg"])
add("TAMRBANK", "رصيد حسابك ***9014 هو 397.000 د.ك", BL,None,None,"KWD",None,"9014",397, tags=["ar-gulf"])
add("QASRBANK", "Your weekly summary: card 5516 available limit EGP 17,429.25.", BL,None,None,"EGP",None,"5516",17429.25, tags=["en"])
# --- Other bank messages that move no money ---
add("LotusTrust", "We received your request to raise the limit of card 0932 to EGP 80,000. We'll reply within 2 days.", OT, tags=["en"])
add("ORBITMONEY", "Mona Adel is requesting EGP 220 from you. Open Orbit to accept or ignore.", OT, tags=["en","request"])
add("HADARA", "تم استلام طلبكم لإصدار دفتر شيكات للحساب **3305. الرسوم 100 ج.م تخصم عند الاستلام", OT, tags=["ar-eg"])
add("SIDRA", "تم تحديث الحد اليومي للشراء على بطاقتك *7043 إلى 20,000 ر.س", OT, tags=["ar-gulf"])

out = pathlib.Path(__file__).with_name("synthetic-set.jsonl")
out.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
from collections import Counter
print(len(rows), Counter(r["expected"]["kind"] for r in rows))
