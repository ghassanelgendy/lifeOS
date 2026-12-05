#!/usr/bin/env python3
"""Deterministic generator of synthetic bank / wallet SMS with labels. Everything is invented.

Example i of a stream is a pure function of (seed, split, i), so the same data comes out on any
machine and no data file has to be stored or copied.

    python gen.py --show 20                       # print samples
    python gen.py --split heldout --count 600 --out heldout.jsonl

Splits: "train" and "heldout". Each phrase bank is cut in two by position: heldout messages are built
only from phrasings that training never sees. Heldout is therefore "unseen wording from the same
author", which is easier than a real unseen bank.
"""
import argparse, json, random, re

MONEY = ("transaction", "reversal", "refund")
KINDS = ("transaction", "reversal", "refund", "declined", "otp", "promo", "reminder", "balance", "other")
DIRS = (None, "in", "out")
LABELS = ("O", "AMOUNT", "BALANCE", "FEE", "PARTY", "ACCOUNT")

# ---------------------------------------------------------------- names

EN_FIRST = "Adel Amira Bassem Dalia Ehab Farah Gamal Hany Ibrahim Jana Khaled Laila Mahmoud Nadia Omar Rania Samir Tamer Walid Yara Ziad Noha Sherif Mona Ahmed Mostafa Aya Hossam Reem Sultan Fahad Noura Majed Hessa Abdullah Mariam Saeed Latifa John Priya Ravi Maria Joseph Anil Grace".split()
EN_LAST = "Abdelrahman Barakat Darwish ElSayed Fahmy Ghanem Hassan Ismail Kamel Mansour Naguib Osman Ragab Saleh Tawfik Wahba Zaki Farouk Helmy Shawky AlOtaibi AlMutairi AlDossari AlMansoori AlKuwari Haddad Nasser Kumar Santos Fernandes Mathew Younis Selim Lotfy".split()
AR_FIRST = "أحمد محمد محمود مصطفى عمرو خالد ياسر هشام وليد طارق سارة نورهان آية دعاء هبة ريهام شيماء إسراء فهد سلطان نورة منيرة عبدالله ماجد حصة لطيفة سعيد مريم إبراهيم حسام".split()
AR_LAST = "حسن علي السيد عبدالعزيز فؤاد رمضان شعبان الجندي النجار حجازي البنا سليمان العتيبي المطيري الدوسري الشمري المنصوري الكعبي الحداد يوسف عثمان زكي فهمي".split()
EN_ADJ = "Golden Silver Blue Red Green Royal Smart Fresh Urban Grand Little Happy Bright Quick Prime Modern Old New Sunny Crystal Desert Coastal Northern Eastern Star Delta Cairo Gulf Pyramid Palm Falcon Cedar Amber Ivory Coral Lunar Solar Rapid Cozy Mega".split()
EN_NOUN = "Lotus Horizon River Garden Bridge Tower Corner Valley Harbor Oasis Pearl Anchor Compass Lantern Basket Spoon Wheel Leaf Cloud Pixel Orchid Dune Wave Summit Gate House Square Hill Mill Nest Fox Owl Lion Crown Key Arrow Feather Olive Date Fig".split()
EN_TYPE = "Market Supermarket Pharmacy Cafe Restaurant Bakery Store Mall Electronics Fashion Books Toys Clinic Hospital Gym Fuel Station Hotel Travel Airlines Telecom Insurance Academy School Motors Furniture Optics Jewelry Grill Pizza Sweets Roastery Hypermarket Trading Services Solutions Industries Logistics Group Holding Co LLC".split()
EN_ONLINE = ("{n}.com {n}.io {n} Online {n} App {n}Pay {n} Digital {n}.net WWW.{n}.COM {n}*Subscription {n} *TRIP PAYPAL *{n}").split()
AR_TYPE = "سوبر ماركت|صيدلية|مطعم|كافيه|مخبز|محل|مول|معرض|عيادة|مستشفى|محطة وقود|فندق|شركة|مكتبة|أسواق|هايبر|محمصة|حلواني|جزارة|مغسلة|بقالة|مؤسسة|مركز|أكاديمية|مدرسة|جمعية|تموينات".split("|")
AR_NAME = "النور|الأمانة|الصفا|المروة|الريان|الفيروز|الياسمين|القمة|البركة|الهدى|الشروق|الندى|الواحة|السلام|المدينة|الخليج|النيل|الأندلس|الربيع|الضياء|المستقبل|الإيمان|التوحيد|أبو علي|أولاد رجب|الشيف|السلطان|الحرمين|الروضة|المها|الوسام|التميز|اللؤلؤ|العمدة|الباشا".split("|")
AREAS = "MAADI ZAMALEK DOKKI HELIOPOLIS NASRCITY MOHANDSEEN TAGAMOA OCTOBER ALEX TANTA MANSOURA OLAYA MALAZ JEDDAH DAMMAM DEIRA MARINA SALMIYA ALSADD".split()
AR_AREAS = "المعادي|الدقي|مدينة نصر|الهرم|فيصل|شبرا|طنطا|المنصورة|العليا|الملز|حولي|السالمية|الريان".split("|")
SYL = "ba be bi bo da de di do fa fe ka ke ki ko la le li lo ma me mi mo na ne ni no ra re ri ro sa se si so ta te ti to va za zo qu ar el on ix ur an".split()
AR_SYL = "با بي بو دا دي را ري رو سا سي سو كا كي لا لي ما مي نا ني نو فا في زا تا شا جا".split()


def word(r):
    return "".join(r.choice(SYL) for _ in range(r.randint(2, 3))).capitalize()


def merchant_en(r):
    x = r.random()
    n = word(r) if r.random() < 0.35 else r.choice(EN_NOUN)
    if x < 0.12:
        name = r.choice(["{n}.com", "{n}.io", "{n} Online", "{n} App", "{n}Pay", "WWW.{n}.COM", "PAYPAL *{n}", "{n}*SUBSCR", "{n}.net/bill"]).format(n=n)
    elif x < 0.5:
        name = f"{r.choice(EN_ADJ)} {n} {r.choice(EN_TYPE)}"
    elif x < 0.65:
        name = f"{n} {r.choice(EN_TYPE)}"
    elif x < 0.72:
        name = f"{r.choice(EN_LAST)} {r.choice(['&', 'and'])} {r.choice(['Sons', 'Co', 'Brothers', 'Partners'])}"
    elif x < 0.8:
        name = f"{r.choice(EN_ADJ)} {n}"
    elif x < 0.86:
        name = f"{word(r)} {word(r)}"
    elif x < 0.9:
        name = f"{n} {r.randint(2, 99)}"
    elif x < 0.95:
        name = f"{r.choice(EN_TYPE)} {word(r)}-{r.choice(AREAS)}"
    else:
        name = word(r)
    if r.random() < 0.1:
        name += " " + r.choice(AREAS)
    if r.random() < 0.55:
        name = name.upper()
    return name


def merchant_ar(r):
    n = r.choice(AR_NAME) if r.random() < 0.7 else "ال" + "".join(r.choice(AR_SYL) for _ in range(2))
    x = r.random()
    if x < 0.7:
        name = f"{r.choice(AR_TYPE)} {n}"
    elif x < 0.8:
        name = f"{n} {r.choice(['للتجارة', 'ماركت', 'للأدوية', 'جروب', 'للأجهزة', 'ستور'])}"
    elif x < 0.9:
        name = f"{r.choice(AR_TYPE)} {r.choice(AR_FIRST)} {r.choice(AR_LAST)}"
    else:
        name = f"{r.choice(AR_TYPE)} {n} {r.choice(AR_AREAS)}"
    return name


def person_en(r):
    s = f"{r.choice(EN_FIRST)} {r.choice(EN_LAST)}"
    x = r.random()
    if x < 0.15:
        s = f"{r.choice(EN_FIRST)} {r.choice('ABCDHKMNS')}. {r.choice(EN_LAST)}"
    elif x < 0.25:
        s = f"{r.choice(['Mr.', 'Ms.', 'Mrs.', 'Eng.', 'Dr.'])} {s}"
    return s.upper() if r.random() < 0.35 else s


def person_ar(r):
    s = f"{r.choice(AR_FIRST)} {r.choice(AR_LAST)}"
    x = r.random()
    if x < 0.2:
        s = f"{r.choice(AR_FIRST)} {s}"
    elif x < 0.28:
        s = f"{r.choice(['أ.', 'م.', 'د.', 'السيد', 'السيدة'])} {s}"
    return s


def bank_name(r, ar):
    if ar:
        n = r.choice(AR_NAME + ["".join(r.choice(AR_SYL) for _ in range(3))])
        return r.choice(["بنك {}", "مصرف {}", "محفظة {}", "{} كاش", "{} باي", "البنك {}", "{}"]).format(n)
    n = word(r) if r.random() < 0.6 else r.choice(EN_ADJ) + r.choice(["", " "]) + r.choice(EN_NOUN)
    return r.choice(["{} Bank", "Bank of {}", "{}", "{}Pay", "{} Money", "{} Wallet", "{} Cash", "{}Bank", "{} Islamic Bank"]).format(n)

# ---------------------------------------------------------------- numbers and currencies

CUR = {  # code: (english forms, arabic forms, decimals, weight)
    "EGP": (["EGP", "EGP", "LE", "L.E.", "L.E", "egp", "Egp"], ["جنيه", "جنيه", "ج.م", "جم", "جنيها", "جنيه مصري", "جنية", "ج.م."], 2, 55),
    "SAR": (["SAR", "SAR", "SR", "Sar"], ["ر.س", "ريال", "ريال سعودي", "رس", "ر.س."], 2, 14),
    "AED": (["AED", "AED", "Dhs", "DHS", "Aed"], ["درهم", "د.إ", "درهم إماراتي", "د.ا"], 2, 11),
    "KWD": (["KWD", "KD", "Kwd"], ["د.ك", "دينار", "دينار كويتي", "د.ك."], 3, 5),
    "QAR": (["QAR", "QR", "Qar"], ["ر.ق", "ريال قطري"], 2, 4),
    "OMR": (["OMR", "RO"], ["ر.ع", "ريال عماني", "ر.ع."], 3, 2),
    "BHD": (["BHD", "BD"], ["د.ب", "دينار بحريني"], 3, 2),
    "JOD": (["JOD", "JD"], ["د.أ", "دينار أردني"], 3, 2),
    "USD": (["USD", "US$", "$", "usd"], ["دولار", "دولار أمريكي", "USD"], 2, 7),
    "EUR": (["EUR", "€"], ["يورو", "EUR"], 2, 3),
    "GBP": (["GBP", "£"], ["جنيه استرليني", "GBP"], 2, 2),
}
ARABIC_DIGITS = str.maketrans("0123456789.,", "٠١٢٣٤٥٦٧٨٩٫٬")


def pick_currency(r):
    return r.choices(list(CUR), weights=[v[3] for v in CUR.values()])[0]


def value(r, dec):
    x = r.random()
    if x < 0.12:
        v = r.randint(1, 99)
    elif x < 0.25:
        v = r.choice([50, 100, 150, 200, 250, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 5000, 10000, 20000])
    else:
        v = int(10 ** r.uniform(0.3, 5.3))
    if r.random() < 0.5:
        v += r.randint(0, 10 ** dec - 1) / 10 ** dec
    return round(float(v), dec)


def fmt(r, v, dec, ardig):
    x = r.random()
    whole = v == int(v)
    if whole and x < 0.45:
        s = f"{int(v)}"
        if r.random() < 0.5:
            s = f"{int(v):,}"
    elif x < 0.82:
        s = f"{v:,.{dec}f}"
    elif x < 0.95:
        s = f"{v:.{dec}f}"
    else:
        s = f"{v:,.{dec}f}".rstrip("0").rstrip(".")
    if ardig:
        s = s.translate(ARABIC_DIGITS)
        if r.random() < 0.3:
            s = s.replace("٬", ",").replace("٫", ".")
    return s


class Ctx:
    def __init__(self, r, lang):
        self.r = r
        self.lang = lang  # en | eg | gulf
        self.ar = lang != "en"
        self.cur = pick_currency(r)
        if lang == "eg" and r.random() < 0.8:
            self.cur = "EGP"
        if lang == "gulf" and self.cur in ("EGP", "GBP") and r.random() < 0.9:
            self.cur = r.choice(["SAR", "SAR", "AED", "KWD", "QAR", "OMR", "BHD"])
        self.ardig = self.ar and r.random() < 0.14
        self.amount = value(r, CUR[self.cur][2])
        self.currency_style = r.random()
        self.last4 = f"{r.randint(0, 9999):04d}"
        self.bank = bank_name(r, self.ar and r.random() < 0.85)

    def money(self, label, v=None, cur=None):
        """Segments for an amount with its currency; only the number carries the label."""
        r = self.r
        cur = cur or self.cur
        en, ar, dec, _ = CUR[cur]
        if v is None:
            v = value(r, dec)
        forms = ar if self.ar and r.random() < 0.9 else en
        c = forms[int(self.currency_style * len(forms))] if cur == self.cur else r.choice(forms)
        num = (fmt(r, v, dec, self.ardig), label)
        sym = c in ("$", "€", "£", "US$")
        before = r.random() < (0.12 if forms is ar else 0.68) or sym
        gap = "" if (sym or r.random() < 0.05) else " "
        return [(c + gap, None), num] if before else [num, (gap + c, None)]

# ---------------------------------------------------------------- slots

def date(r):
    d, m, y = r.randint(1, 28), r.randint(1, 12), r.choice([2025, 2026, 2027])
    h, mi = r.randint(0, 23), r.randint(0, 59)
    mon = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[m - 1]
    ds = r.choice([f"{d:02d}/{m:02d}", f"{d:02d}/{m:02d}/{y}", f"{d:02d}-{m:02d}-{y % 100}", f"{y}-{m:02d}-{d:02d}", f"{d} {mon}", f"{d:02d}{mon.upper()}{y % 100}", f"{d}.{m:02d}", f"{mon} {d}, {y}", f"{d}/{m}"])
    t = r.choice([f"{h:02d}:{mi:02d}", f"{h:02d}:{mi:02d}:{r.randint(0, 59):02d}", f"{h % 12 + 1}:{mi:02d} {r.choice(['AM', 'PM'])}"])
    x = r.random()
    return ds if x < 0.45 else t if x < 0.55 else f"{ds} {t}" if x < 0.85 else f"{ds} {r.choice(['at', '@', '-', 'الساعة'])} {t}"


def ref(r):
    return r.choice(["{}", "TX{}", "FT{}", "{}-{}", "REF{}", "#{}", "{}AB{}"]).format(r.randint(1000, 99999999), r.randint(100, 9999))


def account_segs(c, noun=True):
    r, d = c.r, c.last4
    if c.ardig:
        d = d.translate(ARABIC_DIGITS)
    mark = r.choice(["*", "**", "****", "XX", "xx", "xxxx", "XXXXXX", "..", "...", "#", "x", "•••• ", ""])
    num = [(mark, None), (d, "ACCOUNT")]
    if not noun:
        return num
    if c.ar:
        head = r.choice(["بطاقتك", "البطاقة", "بطاقة", "حسابك", "حسابكم", "الحساب", "حساب رقم", "بطاقتك الائتمانية", "كارتك", "الكارت", "بطاقة مدى", "حسابك رقم", "محفظتك"])
        tail = r.choice([" ", " المنتهية بـ ", " المنتهي بـ ", " المنتهية برقم ", " رقم ", " اللي آخرها ", " اللي آخره ", " المنتهية ", ": ", " ب"])
    else:
        head = r.choice(["card", "your card", "debit card", "your debit card", "credit card", "your credit card", "account", "your account", "A/C", "a/c", "Acct", "acct no.", "prepaid card", "your wallet"])
        tail = r.choice([" ", " ending ", " ending with ", " ending in ", " no. ", " number ", ": ", " #"])
    return [(head + tail, None)] + num


def party_segs(c, who):
    r = c.r
    if who == "person":
        s = person_ar(r) if c.ar and r.random() < 0.82 else person_en(r)
    elif who == "employer":
        s = (merchant_ar(r) if c.ar and r.random() < 0.7 else merchant_en(r))
        if r.random() < 0.3:
            s = ("شركة " + s) if re.search("[ء-ي]", s) else s + r.choice([" LTD", " S.A.E", " LLC", " EST"])
    elif who == "atm":
        if c.ar and r.random() < 0.8:
            s = r.choice(["ماكينة {}", "صراف {}", "فرع {}", "صراف فرع {}", "ATM {}"]).format(r.choice(AR_AREAS))
        else:
            s = r.choice(["ATM {a}-{n:02d}", "{a} BRANCH ATM", "ATM {a}", "{w} ATM {a}", "{a} MALL ATM"]).format(a=r.choice(AREAS), n=r.randint(1, 30), w=word(r).upper())
    else:
        s = merchant_ar(r) if c.ar and r.random() < 0.65 else merchant_en(r)
    return [(s, "PARTY")]

# ---------------------------------------------------------------- phrase banks
# Syntax: {A} amount, {M} merchant, {P} person, {E} employer, {T} ATM, {C} account with noun,
# {N} account digits only, {B} bank name, {D} date, [a|b|c] one of (may be empty).

OUT = {
"en": {
 "purchase": ["[Purchase|POS purchase|Card purchase|POS|Payment] of {A} at {M} [using|with|on|from] {C}", "{A} [was ][spent|charged|debited|paid|deducted] [at|@] {M} [using|with|on|from] {C}", "{C} [was |has been ][charged|used for|debited] {A} at {M}", "You [spent|paid|used] {A} at {M}[ with {C}]", "Your {C} was used for {A} at {M}", "Transaction [approved|successful|completed]: {A} at {M}, {C}", "{M}: {A} [charged to|paid by|taken from] {C}", "Thank you for using {C} for {A} at {M}", "[Tap|Contactless|Online|E-commerce] [payment|purchase] [approved |]{A} -> {M} ({C})", "A [debit|charge|purchase] of {A} was made on {C} at {M}", "{C}: {A} at {M}", "Spent {A} | {M} | {C}", "We [debited|deducted] {A} from {C} for your [order|purchase] at {M}", "{A} left {C} to {M}", "POS {M} {A} {C}", "Authorised: {A} to {M} from {C}", "[Hi, |Heads up: |FYI ]{M} took {A} from {C}", "DR {A} {N} {M}", "{A} DR. {C}. Details: {M}", "Your payment of {A} to {M} [went through|was successful|is complete|has been processed]", "{C} debited with {A}; merchant {M}", "[Mada|Visa|Mastercard|Meeza] [purchase|sale] {A} at {M} {C}"],
 "atm": ["[Cash withdrawal|ATM withdrawal|Cash advance] of {A} [at|from] {T} [using|with] {C}", "You withdrew {A} from {T}[ with {C}]", "{A} [withdrawn|cashed out|dispensed] at {T}, {C}", "{C} used to withdraw {A} at {T}", "ATM CASH {A} {T} {C}", "Cash out {A} from {C} via {T}", "{T}: you took {A} in cash from {C}", "[Withdrawal|Cash] {A} | {T} | {C}"],
 "transfer": ["[You sent|You transferred|You have sent|You paid] {A} to {P}[ from {C}]", "{A} [was |has been ][sent|transferred|remitted] to {P} from {C}", "[Transfer|Instant transfer|IPN transfer|Outgoing transfer|Remittance|Wire] of {A} to {P} [was successful|completed|executed|has been processed|done]", "Transfer to {P}: {A} debited from {C}", "Your transfer of {A} to {P} is [complete|successful|on its way]", "{C} debited {A} - transfer to {P}", "OUT {A} -> {P} from {N}", "Money sent! {P} received {A} from you", "[Outgoing|Local|International] transfer. Beneficiary {P}. Amount {A}. From {C}", "{P} has received your payment of {A}", "Send money {A} to {P} succeeded"],
 "bill": ["[Bill payment|Payment] of {A} to {M} [was successful|completed|received][ from {C}]", "Your {M} bill of {A} [has been paid|was settled] [from|using] {C}", "{M} received {A} from your [wallet|account|balance]", "Paid: {M} bill, {A}", "[Recharge|Top-up|Airtime purchase] of {A} for 01[0|1|2|5]XXXXXXX[12|87|45] [successful|done], deducted from {C}", "You recharged [mobile|your line] with {A} from {C}", "[Donation|School fees payment|Insurance premium|Rent payment] of {A} to {M} deducted from {C}"],
 "fee": ["[Annual fee|Monthly fee|SMS fee|Service charge|Card issuance fee|Maintenance fee|Late fee|Stamp duty] of {A} [has been |was |][deducted|charged|collected|debited] [from|to|on] {C}", "{A} [fee|charges] debited from {C}", "{C}: {A} [subscription|service|admin] fee collected", "We collected {A} in [fees|charges] from {C}"],
 "installment": ["[Installment|Loan instalment|Finance payment|Mortgage payment] of {A} [was |has been |][deducted|debited|collected] from {C}", "Standing order {A} to {M} [executed|paid|sent] from {C}", "Direct debit: {M} collected {A} from {C}", "Your scheduled payment of {A} to {M} was made from {C} today", "Auto-pay {A} {M} done. {C}"],
},
"eg": {
 "purchase": ["تم [خصم|سحب] [مبلغ |قيمة |]{A} من {C} [لدى|عند|في|من] {M}", "تم [تنفيذ |]عملية [شراء|دفع] [بمبلغ|بقيمة] {A} [ب|من |على ]{C} [لدى|عند|في] {M}", "[اتخصم|اتسحب] [منك |]{A} من {C} [عند|في|لدى] {M}", "[دفعت|اشتريت بمبلغ|صرفت] {A} [عند|في|من] {M} [ب|من ]{C}", "تم استخدام {C} [بمبلغ|في شراء بقيمة] {A} [لدى|عند] {M}", "[عملية شراء|شراء|مشتريات|دفع إلكتروني] {A} من {M} {C}", "خصم {A} من {C} - {M}", "عزيزي العميل، تم خصم {A} من {C} مقابل مشتريات من {M}", "{M}: اتدفع {A} من {C}", "نجحت عملية الدفع [ل|الى |إلى ]{M} بمبلغ {A} من {C}", "[تمت|تم] المعاملة بنجاح: {A} لصالح {M} من {C}", "كارتك {N} اتخصم منه {A} في {M}", "قمت بعملية شراء اونلاين بقيمة {A} من موقع {M}"],
 "atm": ["تم [سحب|صرف] [نقدي |]{A} من {T} [ب|بإستخدام |من ]{C}", "سحبت {A} [من|عند] {T} [ب|من ]{C}", "عملية سحب نقدي بمبلغ {A} من {T} {C}", "[اتسحب|اتصرف] كاش {A} من {C} عن طريق {T}", "سحب ATM {A} {T} {C}"],
 "transfer": ["تم تحويل [مبلغ |]{A} [من {C} |]إلى {P}[ بنجاح]", "[حولت|بعت|ارسلت] {A} [إلى|الى|ل|لـ ]{P}[ بنجاح]", "تم [إرسال|ارسال] {A} إلى {P} من {C}", "تم تنفيذ تحويل [لحظي |]صادر بمبلغ {A} إلى {P}", "خرج من {C} {A} تحويل إلى {P}", "تحويل صادر: {A} للمستفيد {P} من {C}", "[عملية|معاملة] تحويل [ناجحة|تمت]: {P} استلم منك {A}", "تم خصم {A} من {C} قيمة تحويل إلى {P}"],
 "bill": ["تم [سداد|دفع] فاتورة {M} [بمبلغ|بقيمة] {A} [من {C}|بنجاح|]", "[دفعت|سددت] {A} [لشركة |ل]{M}[ من {C}]", "تم شحن رصيد بمبلغ {A} للرقم 01[0|1|2]XXXXXXX[33|90] من {C}", "تم خصم {A} من {C} سداد [فاتورة|اشتراك] {M}", "اتدفعت فاتورة {M} بقيمة {A}", "تم دفع [مصاريف|قسط تأمين|تبرع] بقيمة {A} إلى {M}"],
 "fee": ["تم خصم {A} [مصاريف|رسوم|عمولة] [خدمة الرسائل|إدارية|سنوية للبطاقة|الخدمة الشهرية|إصدار كارت|تأخير] من {C}", "[مصاريف|رسوم] [سنوية|شهرية] {A} اتخصمت من {C}", "خصم عمولة بقيمة {A} على {C}"],
 "installment": ["تم خصم [قسط|القسط الشهري] [بمبلغ|بقيمة] {A} من {C}", "اتخصم قسط [القرض|التمويل|السيارة] {A} من {C}", "تم تنفيذ أمر الدفع المستديم بمبلغ {A} إلى {M} من {C}", "تم سداد قسط {M} {A} خصما من {C}"],
},
"gulf": {
 "purchase": ["شراء[ عبر نقاط البيع| انترنت| إلكتروني|] بمبلغ {A} لدى {M} {C}", "تم خصم {A} من {C} لدى {M}", "عملية شراء\nبـ {A}\nمن {M}\n{C}", "انخصم من {C} {A} في {M}", "[مدى|فيزا] شراء {A} من {M} {C}", "تمت عملية شراء بقيمة {A} باستخدام {C} لدى {M}", "استخدمت {C} بمبلغ {A} عند {M}", "دفعت {A} لـ {M} من {C}"],
 "atm": ["سحب نقدي[ من الصراف|] بمبلغ {A} من {T} {C}", "تم سحب {A} من {C} عن طريق {T}", "انسحب {A} من {C} - {T}", "سحب صراف آلي {A} {T} {C}"],
 "transfer": ["حوالة صادرة[ محلية| فورية| دولية|]\nمبلغ: {A}\nإلى: {P}\nمن: {C}", "تم تحويل {A} من {C} إلى {P}", "حولت {A} إلى {P} من {C}", "تم إرسال حوالة بمبلغ {A} للمستفيد {P}", "خصم حوالة {A} إلى {P} {C}"],
 "bill": ["سداد فاتورة {M} بمبلغ {A} من {C}", "تم سداد {A} لـ {M} عبر سداد من {C}", "تم دفع {A} رسوم خدمات حكومية لصالح {M} من {C}", "إعادة شحن رصيد بقيمة {A} من {C}"],
 "fee": ["تم خصم رسوم [شهرية|سنوية|خدمة|إصدار] بقيمة {A} من {C}", "رسوم [الخدمة|البطاقة] {A} خصمت من {C}"],
 "installment": ["خصم قسط [التمويل|الشخصي|العقاري] {A} من {C}", "تم استقطاع قسط بمبلغ {A} من {C}", "تنفيذ أمر دائم بمبلغ {A} إلى {M} من {C}"],
},
}

IN = {
"en": {
 "salary": ["[Salary|Payroll|Monthly salary|Wages|Pension] of {A} [has been |was |][credited|deposited|paid|transferred] [to|into] {C} [by|from] {E}", "{A} [salary|payroll] received in {C} from {E}", "Your salary {A} has arrived. {E}", "CR {A} {N} SALARY {E}", "{E} paid you {A} (salary) into {C}"],
 "transfer": ["You [have |]received {A} from {P}[ in {C}]", "{P} [sent|transferred|paid] you {A}", "{A} [was |has been |][received|credited|added] [to|into] {C} from {P}", "[Incoming transfer|Inward remittance|Credit transfer|IPN received|Instant transfer received] of {A} from {P} [to|into] {C}", "{C} credited with {A}. Sender: {P}", "Money received: {A} from {P}", "IN {A} <- {P} to {N}", "Good news! {A} from {P} landed in {C}", "Transfer from {P} of {A} is now in {C}", "CR {A} {C} FROM {P}"],
 "deposit": ["[Cash deposit|Deposit|Cheque deposit|ATM deposit] of {A} [into|to|in] {C}[ at {T}| via {T}|]", "{A} deposited [into|to] {C} via {T}", "{C} was [credited|topped up|funded] [with|by] {A}", "You added {A} to {C}[ from {T}]", "{A} CR {C}", "Wallet top-up successful: {A} added to {C}"],
 "profit": ["[Interest|Profit|Monthly return|Certificate yield|Savings interest] of {A} [credited|posted|added] to {C}", "{C} earned {A} [interest|profit] this [month|quarter]", "[Cashback|Reward cash] of {A} has been credited to {C}", "{A} dividend payment from {E} credited to {C}"],
},
"eg": {
 "salary": ["تم [إضافة|ايداع|إيداع|قيد] [مرتب|راتب|مبلغ] {A} [في|إلى|لصالح] {C} من {E}", "[مرتبك|راتب الشهر|المرتب] {A} نزل في {C} من {E}", "تم إضافة {A} قيمة المرتب إلى {C} من {E}", "وصل مرتبك بقيمة {A} على {C}"],
 "transfer": ["[استلمت|وصلك|جالك] {A} من {P}[ على {C}]", "تم [استلام|إستلام] [مبلغ |]{A} من {P}[ في {C}]", "تم [إضافة|اضافة] تحويل [لحظي |]بمبلغ {A} إلى {C} من {P}", "{P} [حولك|بعتلك|ارسل لك] {A}", "تحويل وارد: {A} من {P} إلى {C}", "تم إيداع {A} في {C} تحويل من {P}", "استقبلت {A} من {P}", "دخل {C} مبلغ {A} من {P}"],
 "deposit": ["تم [إيداع|ايداع|إضافة] [نقدي |]{A} في {C}[ من خلال {T}| عبر {T}|]", "تم شحن {C} بمبلغ {A} من {T}", "اتضاف {A} على {C}", "إيداع {A} {C} {T}", "زاد رصيد {C} بمبلغ {A} [إيداع|شحن] من {T}"],
 "profit": ["تم [إضافة|صرف] عائد [شهادة|الادخار|ربع سنوي] بقيمة {A} إلى {C}", "تم [إضافة|اضافة] كاش باك {A} إلى {C}", "أرباح حسابك {A} اتضافت على {C}"],
},
"gulf": {
 "salary": ["إيداع راتب\nمبلغ: {A}\nمن: {E}\nإلى: {C}", "تم إيداع راتبك {A} في {C} من {E}", "نزل الراتب {A} في {C}"],
 "transfer": ["حوالة واردة[ محلية| فورية| دولية|]\nمبلغ: {A}\nمن: {P}\nإلى: {C}", "تم استلام حوالة بمبلغ {A} من {P} إلى {C}", "وصلتك {A} من {P}", "إضافة {A} إلى {C} من {P}", "{P} حول لك {A}"],
 "deposit": ["إيداع نقدي بمبلغ {A} في {C} عبر {T}", "تم إيداع {A} في {C}", "شحن {C} بمبلغ {A} من {T}"],
 "profit": ["إضافة أرباح {A} إلى {C}", "تم إيداع عوائد بقيمة {A} في {C}", "استرداد نقدي مكافأة {A} أضيف إلى {C}"],
},
}

REVERSAL = {
 "en": ["[Reversal|REVERSAL]: {A} {M} [returned|credited back] to {C}", "The [transaction|charge|purchase|payment] of {A} at {M} [has been|was] [reversed|cancelled|voided][; the money is back in {C}|]", "{A} reversed to {C} for [your |the |]cancelled [transaction|payment] at {M}", "Reversal of {A} on {C} ({M})", "We have reversed {A} to {C}. Original merchant {M}", "Your transfer of {A} to {P} was reversed and returned to {C}", "ATM reversal {A} credited to {C}: cash was not dispensed at {T}", "{M} voided a charge of {A}; {C} has been credited back"],
 "eg": ["تم عكس [عملية|معاملة] {M} [بمبلغ|بقيمة] {A} [وإضافتها|ورد المبلغ] [إلى|على] {C}", "تم إلغاء [عملية الشراء|المعاملة|العملية] من {M} [ورد|وإرجاع] مبلغ {A} إلى {C}", "رجعلك {A} على {C} بسبب إلغاء عملية {M}", "عملية عكسية: إضافة {A} إلى {C} - {M}", "تم رد {A} إلى {C} لعدم صرف النقدية من {T}", "اتلغت عملية {M} ورجع {A} ل{C}"],
 "gulf": ["عملية عكسية\nمبلغ: {A}\nلدى: {M}\n{C}", "تم عكس العملية بمبلغ {A} لدى {M} إلى {C}", "إلغاء شراء {A} من {M} وإعادة المبلغ إلى {C}", "انعكست عملية {M} ورجع لك {A}"],
}
REFUND = {
 "en": ["Refund of {A} from {M} [credited|added|returned|posted] to {C}", "{M} [has |]refunded {A} to {C}", "You [received|got] a refund of {A} from {M}", "{A} refunded to {C} by {M}", "[Merchant refund|Purchase return|REFUND] {A} {M} {C}", "Your refund for {M} ({A}) has arrived in {C}", "Money back: {M} returned {A} to {C}"],
 "eg": ["تم [استرداد|رد|إرجاع] مبلغ {A} من {M} [إلى|على] {C}", "{M} رجعلك {A} على {C}", "استرجاع مشتريات: {A} من {M} {C}", "تم إضافة مبلغ مسترد {A} من {M} إلى {C}", "فلوسك رجعت: {A} من {M}"],
 "gulf": ["استرداد مبلغ\nمبلغ: {A}\nمن: {M}\nإلى: {C}", "تم استرجاع {A} من {M} إلى {C}", "رد مبلغ {A} من {M} على {C}", "مرتجع شراء {A} {M} {C}"],
}
DECLINED = {
 "en": ["[Declined|DECLINED]: {A} at {M} on {C}", "Your [transaction|purchase|payment] of {A} at {M} [was|has been] [declined|rejected|refused|not approved][ due to insufficient funds| - insufficient balance| (wrong PIN)| because the card is blocked| - daily limit exceeded| - expired card|]", "[Transaction|Payment|Transfer] failed: {A} to {M}. [Nothing|No money] was [deducted|taken]", "We could not [process|complete] your payment of {A} to {M}", "{C} was declined for {A} at {M}. [Insufficient funds|Limit exceeded|Online purchases are disabled]", "Unsuccessful transfer of {A} to {P} from {C}", "{A} withdrawal at {T} not completed[: incorrect PIN|: insufficient balance|]", "Sorry, your {A} transfer to {P} did not go through", "Not approved: {M} {A} {C}. Please try again", "Payment of {A} to {M} could not be completed. Your {C} has not been charged", "Insufficient balance to pay {A} to {M}"],
 "eg": ["تم رفض [عملية|معاملة] [بمبلغ|بقيمة] {A} [لدى|من] {M} [لعدم كفاية الرصيد|لإدخال رقم سري خاطئ|لتجاوز الحد اليومي|]", "عملية مرفوضة: {A} {M} {C}", "لم تتم عملية [الشراء|التحويل|الدفع] بمبلغ {A} [من {C}|إلى {P}]", "فشلت عملية الدفع ل{M} بقيمة {A} ولم يتم خصم أي مبلغ", "تعذر [إتمام|تنفيذ] تحويل {A} إلى {P}", "رصيدك غير كاف لإتمام عملية بمبلغ {A} عند {M}", "للأسف العملية بقيمة {A} على {C} مانجحتش", "لم يتم خصم {A} لفشل المعاملة مع {M}", "الرصيد مش كفاية لسحب {A} من {T}"],
 "gulf": ["عملية مرفوضة\nمبلغ: {A}\nلدى: {M}\nالسبب: [رصيد غير كاف|البطاقة موقوفة|تجاوز الحد]", "تم رفض شراء {A} من {M} {C}", "لم تنجح حوالة {A} إلى {P}", "تعذر تنفيذ العملية بمبلغ {A} لعدم كفاية الرصيد", "ما تمت العملية: {A} عند {M}"],
}
OTP = {
 "en": ["[Your |]{B} [OTP|verification code|one-time password|security code] is {K}[. Do not share it with anyone|]", "{K} is your [OTP|code|passcode] [to|for] [pay|approve|confirm] {A} at {M}", "Use code {K} to complete your [purchase|transaction|transfer] of {A}[ to {P}|]. Never share it", "To confirm payment of {A} to {M} on {C} enter {K}", "OTP {K} for {C} transaction {A}. Valid for [3|5|10] minutes", "Enter {K} to [log in|register your device|add a beneficiary|reset your password]", "{M} {A}: your secure code is {K}", "Do not disclose this code: {K}. Requested for transfer {A}", "<#> {K} is your {B} activation code"],
 "eg": ["[رمز التحقق|الرقم السري المتغير|كود التأكيد|رمز التفعيل] [الخاص بك |]هو {K}[. لا تشاركه مع أحد|]", "كود {K} لإتمام عملية [شراء|دفع] بمبلغ {A} من {M}", "استخدم الرمز {K} لتأكيد تحويل {A} إلى {P}", "لا تشارك هذا الكود مع أي شخص: {K} لعملية بقيمة {A}", "{K} هو كود الدخول لتطبيق {B}", "للموافقة على خصم {A} من {C} أدخل {K}"],
 "gulf": ["رمز التحقق: {K}\nلعملية شراء {A}\nلدى {M}\nلا تطلع أحد عليه", "رمز التفعيل {K} لإضافة مستفيد {P}", "كلمة المرور لمرة واحدة {K} لحوالة بمبلغ {A}", "الرمز {K} لتأكيد دفع {A}. لا تشاركه"],
}
PROMO = {
 "en": ["[Get|Enjoy|Earn|Grab] [up to |]{PC}% [cashback|off|discount] [at|on purchases at] {M} [with|when you pay with] your {B} card[ until {D}|][. T&Cs apply|]", "[Win|Chance to win] {A} when you [spend|pay] {A} [or more |]with {B}", "Pay {A} or more at {M} and get {A} back!", "[Apply now|Pre-approved]: [personal loan|credit card limit|cash on card] up to {A}[ at {PC}% interest|]. Call {H}", "Convert your purchases above {A} into [0%|easy] installments over {PC} months", "Shop at {M}: {A} voucher for {B} customers", "Transfer {A} [through|via] our app this week with zero fees!", "Open a [certificate|savings account] from {A} and earn {PC}% yearly", "{M} SALE! Everything from {A}. Visit us today", "Invite a friend and you both receive {A} in your {B} wallet", "Your free upgrade awaits: spend {A} monthly to unlock rewards"],
 "eg": ["[احصل|استمتع] [على |ب]خصم {PC}% [لدى|من] {M} عند الدفع ب{B}[. تطبق الشروط والأحكام|]", "[اكسب|فرصة تكسب] {A} لما تدفع {A} ب{B}", "ادفع {A} واسترد {A} كاش باك من {M}", "قرض شخصي حتى {A} [بفائدة {PC}%|بدون ضامن]. اتصل {H}", "قسط مشترياتك فوق {A} على {PC} شهر بدون فوائد", "عروض {M}: اشتري ب{A} وخد هدية", "حول {A} من خلال التطبيق بدون مصاريف لمدة أسبوع", "افتح شهادة من {A} بعائد {PC}% سنويا"],
 "gulf": ["خصم يصل إلى {PC}% لدى {M} مع بطاقات {B}", "اربح {A} عند استخدامك بطاقتك بمبلغ {A}", "تمويل شخصي يصل إلى {A}. للتفاصيل {H}", "استمتع باسترداد نقدي {PC}% على مشترياتك حتى {D}", "حول مشترياتك أكثر من {A} إلى أقساط ميسرة"],
}
REMINDER = {
 "en": ["[Reminder: |]your [credit card|card] [payment|bill|statement balance] of {A} is due [on|by] {D}", "Minimum [payment|amount] due {A} for {C}. Pay before {D}", "{A} will be [deducted|debited|collected] from {C} on {D} [for|as] your [installment|subscription to {M}|loan]", "Upcoming: {M} will charge {A} on {D}", "Your {M} bill of {A} is [due|pending|awaiting payment]. Pay now to avoid [late fees|disconnection]", "Please settle {A} before {D} to avoid charges", "Statement ready for {C}: total due {A}, minimum {A}, due date {D}", "Your installment of {A} falls due tomorrow. Keep {C} funded", "Scheduled transfer of {A} to {P} will run on {D}", "Overdue notice: {A} outstanding on {C}"],
 "eg": ["[تذكير: |]مستحق [سداد|دفع] {A} على {C} قبل {D}", "برجاء سداد [المبلغ المستحق|الحد الأدنى] {A} قبل يوم {D}", "سيتم خصم {A} من {C} يوم {D} [قيمة القسط|لاشتراك {M}]", "فاتورة {M} بقيمة {A} مستحقة. ادفع دلوقتي لتجنب غرامة التأخير", "ميعاد قسطك {A} بكرة، تأكد من وجود رصيد", "كشف حساب {C}: إجمالي المديونية {A} والحد الأدنى {A}"],
 "gulf": ["تذكير بموعد سداد بطاقتك\nالمبلغ المستحق: {A}\nآخر موعد: {D}", "سيتم استقطاع قسط {A} بتاريخ {D}", "لديك فاتورة {M} غير مسددة بمبلغ {A}", "نذكركم بسداد {A} قبل {D}"],
}
BALANCE = {
 "en": ["[Your |]balance [of|for|on] {C} is {BL}[ as of {D}|]", "{C}: available balance {BL}", "Balance enquiry: {BL} available on {C}", "As of {D} your [wallet|account] balance is {BL}", "Mini statement {C}. Ledger {BL}. Available {BL}", "Daily summary: {C} closing balance {BL}", "Available credit limit on {C}: {BL}", "Low balance alert! {C} now below {BL}"],
 "eg": ["رصيد {C} [الحالي |المتاح |]هو {BL}[ بتاريخ {D}|]", "رصيدك المتاح {BL}", "استعلام رصيد: {C} فيه {BL}", "الحد المتاح للشراء على {C} {BL}", "تنبيه: رصيد {C} أقل من {BL}"],
 "gulf": ["الرصيد المتوفر في {C}: {BL}", "رصيدك {BL} كما في {D}", "كشف مختصر\n{C}\nالرصيد: {BL}"],
}
OTHER = {
 "en": ["{P} [has requested|is requesting|asked you for] {A}. Open the app to [approve|accept|decline]", "Your [PIN|password] was changed successfully", "New [login|device] detected on your {B} account at {D}. Not you? Call {H}", "Your new card is [ready for collection at|on its way from] {T}", "Your [daily|monthly] [transfer|withdrawal] limit [is now|has been changed to] {A}", "Dear customer, {B} services will be unavailable on {D} for maintenance", "{P} was added as a beneficiary on {D}", "Your [loan|card] application for {A} has been [received|approved|under review]", "Your {C} has been [blocked|activated|renewed]. For help call {H}", "Your statement for {C} is now available in the app", "We never ask for your PIN or OTP. Beware of fraud calls asking to send {A}", "Your complaint no. {R} has been registered", "Rate your visit to {T} from 1 to 5", "Your order from {M} worth {A} is out for delivery", "Cheque book request {R} received", "Salary certificate request received. Fees {A} will apply upon issue", "Hi {P}, welcome to {B}!"],
 "eg": ["{P} طالب منك {A}. افتح التطبيق للموافقة", "تم تغيير الرقم السري بنجاح", "تم تسجيل دخول جديد على حسابك في {D}. لو مش انت اتصل {H}", "كارتك الجديد جاهز للاستلام من {T}", "تم تعديل الحد اليومي للتحويل إلى {A}", "عميلنا العزيز، خدمات {B} متوقفة للصيانة يوم {D}", "تم استلام طلبك رقم {R} للحصول على قرض بمبلغ {A}", "تم [إيقاف|تفعيل|تجديد] {C}. للمساعدة {H}", "احذر من مشاركة بياناتك مع أي شخص يطلب منك تحويل أموال", "طلبك من {M} بقيمة {A} في الطريق", "تم إضافة {P} كمستفيد جديد", "كل سنة وحضرتك طيب من {B}"],
 "gulf": ["{P} يطلب منك مبلغ {A}", "تم تحديث بياناتك بنجاح", "تم تسجيل الدخول إلى التطبيق {D}", "تم تغيير حد الشراء اليومي إلى {A}", "بطاقتك الجديدة في الطريق إليك", "طلب التمويل رقم {R} قيد الدراسة", "عزيزنا العميل نعتذر عن توقف الخدمة يوم {D}", "تم إضافة المستفيد {P}"],
}

# Wording of the remaining balance / limit that follows many messages.
BAL_LEAD = {
 "en": ["Balance", "Bal", "Bal.", "Avl Bal", "Available balance", "Available", "Avail.", "New balance", "Your balance is", "Current balance", "Remaining", "Remaining balance", "Left", "Balance left", "Wallet balance", "Ledger bal", "Avl limit", "Available limit", "Credit left", "Funds available", "You now have", "AVL BAL", "BAL"],
 "eg": ["رصيدك", "الرصيد", "الرصيد المتاح", "رصيدك المتاح", "رصيدك الحالي", "المتاح", "المتبقي", "الباقي", "رصيد حسابك", "رصيد محفظتك", "فاضل في حسابك", "رصيدك دلوقتي", "الحد المتاح", "المتاح للشراء", "الرصيد الحالي"],
 "gulf": ["الرصيد", "الرصيد المتوفر", "رصيدك المتاح", "المتبقي", "الصرف المتبقي", "حد البطاقة المتاح", "رصيدك الحالي"],
}
FEE_LEAD = {"en": ["Fee", "Fees", "Charges", "Service fee", "Commission", "VAT"], "eg": ["مصاريف الخدمة", "العمولة", "الرسوم", "مصاريف"], "gulf": ["الرسوم", "رسوم الحوالة", "الضريبة"]}
DATE_LEAD = {"en": ["on ", "On ", "Date: ", "dated ", "at ", "", "time "], "eg": ["يوم ", "بتاريخ ", "في ", "الساعة ", "التاريخ: ", ""], "gulf": ["في: ", "بتاريخ ", "التاريخ ", ""]}
FOOTER = {
 "en": ["If this wasn't you, call {H}", "Not you? Block your card in the app", "For info call {H}", "Thank you for banking with {B}", "Enjoy our services", "Never share your PIN", "If you did not make this transaction contact us on {H}", "T&Cs apply", "Details in app", "{B}"],
 "eg": ["للاستفسار اتصل {H}", "لو العملية دي مش منك كلم {H}", "شكرا لاستخدامك {B}", "في حالة عدم قيامك بالعملية اتصل ب{H}", "لا تشارك الرقم السري مع أحد", "حمل التطبيق الآن"],
 "gulf": ["للاستفسار {H}", "إذا لم تقم بالعملية اتصل {H}", "شكرا لكم", "{B}"],
}
GREET = {
 "en": ["Dear customer, ", "Dear {P}, ", "{B}: ", "{B} - ", "{B}\n", "Alert: ", "[{B}] ", "Dear valued client, ", "Hello! ", "Info: ", "{B} advises: ", "Txn alert. "],
 "eg": ["عميلنا العزيز، ", "عزيزي العميل ", "{B}: ", "{B} - ", "{B}\n", "مرحبا، ", "تنبيه: ", "عميلنا الكريم، "],
 "gulf": ["عزيزي العميل\n", "{B}\n", "{B}: ", "عميلنا العزيز، "],
}
# Field-list layout: (heading, kind-group) and key synonyms.
KV_HEAD = {
 "en": {"purchase": ["Purchase", "POS Transaction", "Card Payment", "E-commerce Purchase"], "atm": ["Cash Withdrawal", "ATM Transaction"], "transfer": ["Outgoing Transfer", "Transfer Sent", "Debit Transfer"], "bill": ["Bill Payment"], "fee": ["Fee Charged"], "installment": ["Installment Deducted"], "salary": ["Salary Credit"], "in_transfer": ["Incoming Transfer", "Transfer Received", "Credit"], "deposit": ["Cash Deposit", "Account Credit"], "profit": ["Interest Credit"], "reversal": ["Reversal", "Transaction Reversed"], "refund": ["Refund", "Purchase Refund"], "declined": ["Declined Transaction", "Transaction Rejected", "Failed Payment"], "reminder": ["Payment Reminder", "Upcoming Debit", "Amount Due"]},
 "eg": {"purchase": ["عملية شراء", "دفع إلكتروني", "مشتريات بالكارت"], "atm": ["سحب نقدي"], "transfer": ["تحويل صادر", "إرسال أموال"], "bill": ["سداد فاتورة"], "fee": ["خصم رسوم"], "installment": ["خصم قسط"], "salary": ["إيداع مرتب"], "in_transfer": ["تحويل وارد", "استلام أموال"], "deposit": ["إيداع نقدي"], "profit": ["إضافة عائد"], "reversal": ["عملية عكسية", "إلغاء معاملة"], "refund": ["استرداد مبلغ"], "declined": ["عملية مرفوضة", "معاملة فاشلة"], "reminder": ["تذكير بالسداد", "مبلغ مستحق"]},
}
KV_HEAD["gulf"] = KV_HEAD["eg"]
KV_KEY = {
 "en": {"A": ["Amount", "Amt", "Value", "Total", "Txn amount"], "M": ["Merchant", "At", "Store", "Payee", "Details"], "P_out": ["To", "Beneficiary", "Recipient"], "P_in": ["From", "Sender", "Remitter"], "C": ["Card", "Account", "A/C", "From a/c"], "BL": ["Balance", "Avl Bal", "Available", "Limit left"], "D": ["Date", "Time", "On"], "F": ["Fee", "Charges"]},
 "eg": {"A": ["المبلغ", "مبلغ", "القيمة", "قيمة العملية"], "M": ["التاجر", "لدى", "المكان", "الجهة"], "P_out": ["إلى", "المستفيد", "المستلم"], "P_in": ["من", "المرسل", "المحول"], "C": ["البطاقة", "الحساب", "كارت", "حساب"], "BL": ["الرصيد", "المتاح", "الرصيد المتبقي"], "D": ["التاريخ", "الوقت", "في"], "F": ["الرسوم", "العمولة"]},
}
KV_KEY["gulf"] = KV_KEY["eg"]


def half(items, split, bank_key):
    """Cuts a phrase bank: every 4th phrasing (offset by the bank) belongs to heldout only."""
    off = sum(map(ord, bank_key)) % 4
    held = [x for i, x in enumerate(items) if i % 4 == off] if len(items) >= 4 else []
    if split == "heldout":
        return held or items
    return [x for x in items if x not in held]


def alternate(r, t):
    """Expands [a|b|c] and the optional [ text], innermost first. "[{B}]" stays a literal bracket."""
    while True:
        m = next((m for m in re.finditer(r"\[([^\[\]]*)\]", t) if "|" in m[1] or m[1].startswith(" ")), None)
        if not m:
            return t
        choices = m[1].split("|") if "|" in m[1] else [m[1], ""]
        t = t[: m.start()] + r.choice(choices) + t[m.end():]


def expand(c, t, direction=None):
    r = c.r
    t = alternate(r, t)
    segs, used_amount = [], False
    money_template = direction in ("out", "in")
    for part in re.split(r"(\{[A-Z]+\})", t):
        if not (part.startswith("{") and part.endswith("}")):
            segs.append((part, None))
            continue
        k = part[1:-1]
        if k == "A":
            first = not used_amount
            used_amount = True
            if first:
                segs += c.money("AMOUNT", c.amount)
            else:
                segs += c.money("O")
        elif k == "M":
            segs += party_segs(c, "merchant")
        elif k == "P":
            segs += party_segs(c, "person")
        elif k == "E":
            segs += party_segs(c, "employer")
        elif k == "T":
            segs += party_segs(c, "atm") if money_template or direction == "x" else [(party_segs(c, "atm")[0][0], None)]
        elif k == "C":
            segs += account_segs(c)
        elif k == "N":
            segs += account_segs(c, noun=False)
        elif k == "B":
            segs.append((c.bank, None))
        elif k == "D":
            segs.append((date(r), None))
        elif k == "K":
            code = f"{r.randint(0, 999999):0{r.choice([4, 5, 6, 6])}d}"
            segs.append((code.translate(ARABIC_DIGITS) if c.ardig else code, None))
        elif k == "PC":
            segs.append((str(r.choice([3, 5, 6, 10, 12, 15, 18, 20, 25, 30, 36, 50])), None))
        elif k == "H":
            segs.append((r.choice(["19" + f"{r.randint(0, 999):03d}", "16" + f"{r.randint(0, 999):03d}", "920000" + f"{r.randint(0, 999):03d}", "800" + f"{r.randint(1000, 9999)}", "+20 2 " + f"{r.randint(20000000, 39999999)}"]), None))
        elif k == "R":
            segs.append((ref(r), None))
        elif k == "BL":
            segs += c.money("BALANCE")
        else:
            raise ValueError(k)
    return segs


def kv_message(c, group, kind, direction, split):
    r, L = c.r, c.lang
    keys = KV_KEY[L]
    head = r.choice(KV_HEAD[L][group])
    rows = [("A", c.money("AMOUNT", c.amount))]
    if group in ("transfer", "in_transfer", "salary"):
        pk = "P_out" if group == "transfer" else "P_in"
        rows.append((pk, party_segs(c, "employer" if group == "salary" else "person")))
    elif group in ("purchase", "bill", "refund", "reversal", "declined", "reminder"):
        rows.append(("M", party_segs(c, "merchant")))
    elif group in ("atm", "deposit"):
        rows.append(("M", party_segs(c, "atm")))
    if r.random() < 0.85:
        rows.append(("C", account_segs(c, noun=False)))
    if r.random() < 0.55:
        rows.append(("BL", c.money("BALANCE")))
    if r.random() < 0.5:
        rows.append(("D", [(date(r), None)]))
    if r.random() < 0.15:
        rows.append(("F", c.money("FEE", round(r.uniform(0.2, 25), 2))))
    if r.random() < 0.4:
        r.shuffle(rows)
    sep = r.choice(["\n", "\n", " | ", " ; ", ", ", "\n"])
    kvs = r.choice([": ", ": ", " ", ":", " = ", " - "])
    segs = [((c.bank + r.choice([sep, ": ", " - "])) if r.random() < 0.6 else "", None), (head, None)]
    for k, v in rows:
        segs += [(sep + r.choice(keys[k]) + kvs, None)] + v
    return segs


def clauses(c, kind, direction):
    r, L = c.r, c.lang
    out = []
    p_bal = {"transaction": 0.62, "reversal": 0.35, "refund": 0.35, "declined": 0.25, "reminder": 0.05}.get(kind, 0.02)
    if r.random() < p_bal:
        lead = r.choice(BAL_LEAD[L])
        out.append([(lead + r.choice([" ", ": ", " ", " is ", ":"] if L == "en" else [" ", ": ", " ", " هو ", ":"]), None)] + c.money("BALANCE"))
    if kind == "transaction" and direction == "out" and r.random() < 0.1:
        out.append([(r.choice(FEE_LEAD[L]) + r.choice([" ", ": "]), None)] + c.money("FEE", round(r.uniform(0.2, 40), r.choice([0, 2]))))
    if kind in ("transaction", "reversal", "refund", "declined", "balance") and r.random() < 0.45:
        out.append([(r.choice(DATE_LEAD[L]) + date(r), None)])
    if kind not in ("otp", "promo", "other") and r.random() < 0.2:
        lead = r.choice(["Ref", "Ref:", "Reference no.", "Txn ID", "Trace", "Auth code", "Receipt"] if L == "en" else ["رقم العملية", "الرقم المرجعي:", "رقم الإيصال", "مرجع", "Ref"])
        out.append([(f"{lead} {ref(r)}", None)])
    if r.random() < 0.2:
        out.append(expand(c, r.choice(FOOTER[L])))
    if r.random() < 0.35:
        r.shuffle(out)
    return out


SUBTYPES_OUT = (("purchase", 40), ("transfer", 24), ("atm", 11), ("bill", 12), ("fee", 6), ("installment", 7))
SUBTYPES_IN = (("transfer", 52), ("salary", 18), ("deposit", 20), ("profit", 10))
KIND_WEIGHTS = (("transaction", 48), ("reversal", 6), ("refund", 6), ("declined", 10), ("otp", 7), ("promo", 7), ("reminder", 7), ("balance", 3.5), ("other", 8))
BANKS_BY_KIND = {"reversal": ("REVERSAL", REVERSAL), "refund": ("REFUND", REFUND), "declined": ("DECLINED", DECLINED), "otp": ("OTP", OTP), "promo": ("PROMO", PROMO), "reminder": ("REMINDER", REMINDER), "balance": ("BALANCE", BALANCE), "other": ("OTHER", OTHER)}


def weighted(r, pairs):
    return r.choices([p[0] for p in pairs], weights=[p[1] for p in pairs])[0]


def make(seed, split, i):
    r = random.Random(f"{seed}:{split}:{i}")
    lang = weighted(r, (("en", 48), ("eg", 33), ("gulf", 19)))
    c = Ctx(r, lang)
    kind = weighted(r, KIND_WEIGHTS)
    direction, group = None, None
    if kind == "transaction":
        direction = "out" if r.random() < 0.62 else "in"
        sub = weighted(r, SUBTYPES_OUT if direction == "out" else SUBTYPES_IN)
        table = OUT if direction == "out" else IN
        bank = half(table[lang][sub], split, f"{direction}{lang}{sub}")
        group = "in_transfer" if (direction == "in" and sub == "transfer") else sub
    else:
        name, table = BANKS_BY_KIND[kind]
        bank = half(table[lang], split, name + lang)
        if kind in ("reversal", "refund"):
            direction = "in"
        group = kind
    if group in KV_HEAD["en"] and r.random() < 0.16:
        segs = kv_message(c, group, kind, direction, split)
    else:
        # Amount-bearing slots are only labelled AMOUNT where money moved, or where a model should
        # still find the amount of a non-money message (declined, reminder, otp).
        segs = expand(c, r.choice(bank), direction or "x")
        if kind in ("promo", "other", "balance"):
            segs = [(s, "O" if l == "AMOUNT" else None if l == "PARTY" else l) for s, l in segs]
        if r.random() < 0.3:
            segs = expand(c, r.choice(GREET[lang])) [:] + segs
            segs = [(s, None if kind in ("promo", "other") and l == "PARTY" else l) for s, l in segs]
        joiner = r.choice([". ", ". ", "\n", " ", " - ", " | ", ", ", ".\n", "; ", "، " if c.ar else ". "])
        for cl in clauses(c, kind, direction):
            if r.random() < 0.12:
                segs = cl + [(joiner, None)] + segs
            else:
                segs = segs + [(joiner, None)] + cl
        if r.random() < 0.4:
            segs.append((".", None))
    return finish(r, c, segs, kind, direction)


def finish(r, c, segs, kind, direction):
    # Noise applied outside labelled spans: casing, typos, punctuation, spacing.
    upper = r.random() < 0.07
    lower = not upper and r.random() < 0.06
    typo = r.random() < 0.12
    body, spans = "", []
    for text, label in segs:
        if label is None:
            if typo and len(text) > 3 and r.random() < 0.35:
                j = r.randrange(len(text) - 1)
                op = r.random()
                if text[j].isalpha() and text[j + 1].isalpha():
                    text = text[:j] + (text[j + 1] + text[j] if op < 0.35 else "" if op < 0.7 else text[j] * 2) + text[j + (2 if op < 0.35 else 1):]
            if r.random() < 0.04:
                text = text.replace(".", "").replace(",", "")
            if r.random() < 0.03:
                text = text.replace(" ", "  ")
            if c.ar and r.random() < 0.15:
                text = text.translate(str.maketrans("أإى", "ااي"))
        if upper:
            text = text.upper()
        elif lower:
            text = text.lower()
        if label and label != "O" and text:
            spans.append([len(body), len(body) + len(text), label])
        body += text
    amount = c.amount if any(s[2] == "AMOUNT" for s in spans) else None
    sender = re.sub(r"[^A-Z0-9-]", "", c.bank.upper())[:11] or word(r).upper()
    return {"sender": sender, "body": body, "kind": kind, "direction": direction if kind in MONEY else None,
            "amount": amount, "currency": c.cur if amount is not None else None, "lang": c.lang, "spans": spans}


def stream(seed, split, start, count):
    for i in range(start, start + count):
        yield make(seed, split, i)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--split", default="train", choices=["train", "heldout"])
    ap.add_argument("--count", type=int, default=1000)
    ap.add_argument("--out")
    ap.add_argument("--show", type=int, default=0)
    a = ap.parse_args()
    if a.show:
        for m in stream(a.seed, a.split, 0, a.show):
            tagged = m["body"]
            for s, e, l in sorted(m["spans"], reverse=True):
                tagged = tagged[:s] + "⟦" + tagged[s:e] + "|" + l[:3] + "⟧" + tagged[e:]
            print(f"[{m['kind']}/{m['direction']}/{m['currency']}] {tagged!r}")
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            for m in stream(a.seed, a.split, 0, a.count):
                f.write(json.dumps(m, ensure_ascii=False) + "\n")
