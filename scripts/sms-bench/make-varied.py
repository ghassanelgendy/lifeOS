#!/usr/bin/env python3
"""Generates varied labelled training messages for the CPU training experiment (train-varied.sh).
Sentences are assembled from interchangeable fragments in random order, with invented names.

    python3 scripts/sms-bench/make-varied.py <out.jsonl> [count]

Honesty note: written after the test set existed, by someone who had read it. No test sentence,
institution or name is reused, but the choice of phenomena to cover is not blind."""
import json, random, sys

R = random.Random(41)
pick = R.choice
A = "".join
def letters(n): return A(pick("BCDFGKLMNPRSTVZ") + pick("AEIOU") for _ in range(n))
AR1 = "محمود ليلى طارق هبة زياد رنا باسم دعاء فيصل نورة سلطان أمل".split()
AR2 = "السيد منصور الشمري عبده الدوسري فرج النجار العتيبي".split()
SHOP_AR = "سوبر,صيدلية,مطعم,متجر,مخبز,محطة,مكتبة,كافيه".split(",")
NAME_AR = "الربيع النور الصفا البركة الياقوت المنار الفيروز الندى".split()

def party(ar):
    if ar: return pick([f"{pick(SHOP_AR)} {pick(NAME_AR)}", f"{pick(AR1)} {pick(AR2)}", f"شركة {pick(NAME_AR)}"])
    return pick([f"{letters(3)} {pick(['MARKET','CAFE','STORE','CLINIC','FOODS','TRADING','MOTORS'])}", f"{letters(2)} {letters(3)}", f"{letters(3)}.COM", f"{letters(2).title()} {letters(3).title()}"])

def num():
    v = R.choice([R.randint(5, 99), R.randint(100, 999), R.randint(1000, 40000)])
    s = pick([f"{v}", f"{v:,}", f"{v:,}.{R.randint(0,99):02d}", f"{v}.{R.randint(0,99):02d}"])
    return s

def arabic_digits(s): return s.translate(str.maketrans("0123456789.,", "٠١٢٣٤٥٦٧٨٩٫٬"))
CUR_EN = ["EGP", "SAR", "AED", "KWD", "QAR", "USD", "LE"]
CUR_AR = ["جنيه", "ج.م", "ر.س", "ريال", "درهم", "د.ك", "دينار"]

V = {
 ("en", "Out"): ["paid", "spent", "charged", "debited", "withdrawn", "sent", "deducted", "purchase of", "you bought for", "went out:", "transferred out", "DR", "used for", "settled"],
 ("en", "In"): ["received", "credited", "deposited", "added", "incoming", "you got", "landed:", "CR", "paid into your account", "topped up with"],
 ("en", "Back"): ["reversed", "reversal of", "refunded", "refund of", "returned to you", "cancelled and given back", "we gave back"],
 ("ar", "Out"): ["تم خصم", "خصمنا", "دفعت", "سحبت", "تم سحب", "حولت", "تم تحويل", "شراء بقيمة", "سداد", "راح من حسابك", "عملية شراء"],
 ("ar", "In"): ["تم إيداع", "استلمت", "وصل لحسابك", "تم إضافة", "حوالة واردة", "جالك", "دخل حسابك", "اضيف"],
 ("ar", "Back"): ["تم رد", "استرجاع", "تم عكس عملية بمبلغ", "رجع لك", "الغينا العملية ورجعنا", "مرتجع"],
}

def example():
    ar = R.random() < 0.5
    lang = "ar" if ar else "en"
    kind = R.choices(["money", "declined", "otp", "promotion", "notice", "other", "balance"], [48, 10, 10, 10, 8, 8, 6])[0]
    sender = letters(R.randint(2, 4)) + pick(["", "BANK", "PAY", "CASH", "FIN"])
    amt, bal, acc, p = num(), num(), f"{R.randint(0,9999):04d}", party(ar)
    if ar and R.random() < 0.2: amt, bal = arabic_digits(amt), arabic_digits(bal)
    cur = pick(CUR_AR if ar else CUR_EN)
    money = pick([f"{cur} {amt}", f"{amt} {cur}"]) if not ar else pick([f"{amt} {cur}", f"مبلغ {amt} {cur}", f"بمبلغ {amt} {cur}"])
    card = pick([f"بطاقة *{acc}", f"حساب **{acc}", f"كارتك اللي آخره {acc}", f"من حسابك المنتهي بـ {acc}"] if ar else [f"card *{acc}", f"card ending {acc}", f"a/c {acc}", f"account **{acc}", f"acct xx{acc}"])
    balance = pick([f"الرصيد {bal} {cur}", f"رصيدك الآن {bal}", f"المتاح {bal} {cur}", f"الباقي {bal} {cur}"] if ar else [f"Balance {cur} {bal}", f"Avl bal {bal} {cur}", f"new balance: {bal}", f"remaining {cur} {bal}", f"limit left {bal}"])
    at = pick(["لدى", "عند", "من", "إلى", "في", "لـ"] if ar else ["at", "to", "from", "@", "|", "- merchant:", "by", "->"])
    row = dict(sender=sender, kind="transaction", direction=None)
    parts = []
    if kind == "money":
        way = R.choices(["Out", "In", "Back"], [60, 28, 12])[0]
        row["direction"] = "Out" if way == "Out" else "In"
        parts = [f"{pick(V[lang, way])} {money}"]
        if R.random() < 0.8: parts.append(f"{at} {p}"); row["party"] = p
        if R.random() < 0.7: parts.append(card); row["account"] = acc
        R.shuffle(parts) if R.random() < 0.4 else None
        if R.random() < 0.65: parts.append(balance); row["balance"] = bal
        if R.random() < 0.12: parts.append(pick(["رسوم 3 " + cur] if ar else [f"fee {cur} 2.00"]))
        row["amount"] = amt
    elif kind == "declined":
        row["kind"] = "declined"
        parts = [pick([f"عملية بمبلغ {amt} {cur} {at} {p} مرفوضة", f"فشلت عملية {amt} {cur}", f"لم تنجح محاولة الدفع {money} {at} {p}", f"تعذر تنفيذ التحويل {money} ولم يخصم شيء"] if ar else
                      [f"{money} {at} {p} was declined", f"Failed: {money} {at} {p}", f"We could not complete your payment of {money}", f"{money} not processed, no money left your account", f"Rejected transaction {money}"]), card,
                 pick(["الرصيد غير كاف", "رقم سري خاطئ"] if ar else ["insufficient balance", "card blocked", "wrong PIN", "limit exceeded"])]
    elif kind == "otp":
        row["kind"] = "otp"; code = str(R.randint(1000, 999999))
        parts = [pick([f"رمز التأكيد {code}", f"{code} هو الكود الخاص بك", f"استخدم {code} للموافقة"] if ar else [f"{code} is your code", f"Verification code: {code}", f"Enter {code} to approve", f"OTP {code}"]),
                 pick([f"لعملية {money} {at} {p}", ""] if ar else [f"for {money} {at} {p}", ""]), pick(["لا تشاركه", "سري"] if ar else ["Do not share", "expires soon"])]
    elif kind == "promotion":
        row["kind"] = "promotion"
        parts = [pick([f"اكسب {money} عند الدفع {at} {p}", f"خصم {R.randint(5,70)}% {at} {p}", f"قسط مشترياتك فوق {money}", f"تمويل حتى {money} بدون مصاريف", f"ادفع الآن وادخل السحب على {money}"] if ar else
                      [f"Get {money} back when you shop {at} {p}", f"{R.randint(5,70)}% off {at} {p}", f"Apply for a loan up to {money}", f"Invite friends and earn {money}", f"Split purchases above {money} into instalments"])]
    elif kind == "notice":
        row["kind"] = "notice"
        parts = [pick([f"تذكير: مستحق {money} يوم {R.randint(1,28)}", f"فاتورتك {money} في انتظار السداد", f"سيتم خصم {money} يوم {R.randint(1,28)}", f"آخر موعد لسداد {money} قريب"] if ar else
                      [f"Reminder: {money} due on {R.randint(1,28)}/{R.randint(1,12)}", f"Your bill of {money} is waiting", f"{money} will be taken on {R.randint(1,28)}/{R.randint(1,12)}", f"Statement ready, minimum payment {money}"]), card]
    elif kind == "balance":
        row["kind"] = "other"; parts = [card, balance]; row["balance"] = bal; row["account"] = acc
    else:
        row["kind"] = "other"
        parts = [pick([f"{p} يطلب منك {money}", f"استلمنا طلبك بخصوص {card}", f"تم تغيير حد البطاقة إلى {money}", "تم تحديث بياناتك بنجاح"] if ar else
                      [f"{p} requests {money} from you", f"Your request about {card} was received", f"Your daily limit is now {money}", "Your details were updated"])]
    body = pick([" ", ". ", " | ", ", ", "\n", " - "]).join(x for x in parts if x)
    if R.random() < 0.35: body = pick([f"{sender}: ", "عزيزي العميل، " if ar else "Dear customer, "]) + body
    row["body"] = body
    return row

with open(sys.argv[1], "w", encoding="utf-8") as f:
    for _ in range(int(sys.argv[2]) if len(sys.argv) > 2 else 3000):
        f.write(json.dumps(example(), ensure_ascii=False) + "\n")
