#!/usr/bin/env python3
"""Writes dev-set.jsonl: 24 invented messages used only to choose a prompt format. Institutions,
merchants and wording differ from synthetic-set.jsonl, which is never used for tuning."""
import json, pathlib

rows = []
def add(sender, body, kind, d=None, amt=None, cur=None, party=None, acc=None, bal=None):
    rows.append(dict(id=f"d{len(rows)+1:02d}", sender=sender, body=body, tags=[], party_alt=[],
        expected=dict(kind=kind, direction=d, amount=amt, currency=cur, party=party, account_last4=acc, balance=bal)))

add("CEDARFIN", "Cedar: card ..2054 charged EGP 148.25 by PAPER KITE STATIONERS. Funds now EGP 3,902.10", "transaction","out",148.25,"EGP","PAPER KITE STATIONERS","2054",3902.1)
add("CEDARFIN", "EGP 6,400.00 credited to a/c 7716 from AMBER FIELD FARMS. Balance EGP 7,011.35", "transaction","in",6400,"EGP","AMBER FIELD FARMS","7716",7011.35)
add("PEBBLEPAY", "Sent! SAR 75.00 to Faisal Noor from your Pebble wallet. Left SAR 410.50", "transaction","out",75,"SAR","Faisal Noor",None,410.5)
add("DUNEBANK", "AED 310.40 paid at MIRAGE BOOKS using card 6001 on 02/12. Available AED 912.00", "transaction","out",310.4,"AED","MIRAGE BOOKS","6001",912)
add("TOOTPAY", "توت باي: استلمت ٢٥٠ جنيه من ياسمين عادل. رصيدك ٧٣٠ جنيه", "transaction","in",250,"EGP","ياسمين عادل",None,730)
add("BANKWADI", "بنك الوادي: تم خصم 512.75 جنيه من بطاقتك **8842 لدى صيدلية الأمل. المتاح 2,040.00 جنيه", "transaction","out",512.75,"EGP","صيدلية الأمل","8842",2040)
add("BANKWADI", "سحب نقدي 1,000 جنيه من صراف فرع الدقي بالبطاقة **8842", "transaction","out",1000,"EGP","فرع الدقي","8842",None)
add("LULUABANK", "مصرف اللؤلؤة: حوالة واردة بمبلغ 2,300.00 ر.س من ماجد الحربي إلى حساب *5120", "transaction","in",2300,"SAR","ماجد الحربي","5120",None)
add("CEDARFIN", "DR EGP 89.00 A/C 7716 NETSPHERE INTERNET 01/12 BAL 6,922.35", "transaction","out",89,"EGP","NETSPHERE INTERNET","7716",6922.35)
add("CEDARFIN", "The EGP 148.25 charge by PAPER KITE STATIONERS on card 2054 has been reversed. Funds now EGP 4,050.35", "reversal","in",148.25,"EGP","PAPER KITE STATIONERS","2054",4050.35)
add("BANKWADI", "بنك الوادي: تم إلغاء عملية صيدلية الأمل ورد مبلغ 512.75 جنيه لبطاقتك **8842", "reversal","in",512.75,"EGP","صيدلية الأمل","8842",None)
add("DUNEBANK", "Refund of AED 58.00 from FALCON TOYS credited to card 6001.", "refund","in",58,"AED","FALCON TOYS","6001",None)
add("DUNEBANK", "Card 6001: AED 720.00 at OASIS ELECTRONICS was declined, insufficient funds.", "declined")
add("TOOTPAY", "توت باي: عملية الدفع بمبلغ 95 جنيه فشلت، لم يتم خصم أي مبلغ", "declined")
add("PEBBLEPAY", "Your Pebble verification code is 204518. Do not share it with anyone.", "otp")
add("LULUABANK", "رمز التأكيد 7712 لإتمام حوالة بمبلغ 900 ر.س. لا تشاركه مع أحد", "otp")
add("CEDARFIN", "Get 15% cashback up to EGP 200 when you pay with your Cedar card this month!", "promo")
add("TOOTPAY", "اشحن محفظتك بـ 200 جنيه واكسب 20 جنيه هدية. العرض لمدة أسبوع", "promo")
add("DUNEBANK", "Your credit card 6001 payment of AED 1,430.00 is due on 20/12.", "reminder")
add("BANKWADI", "تذكير: فاتورة بطاقتك **8842 بقيمة 3,150 جنيه تستحق يوم 15 ديسمبر", "reminder")
add("CEDARFIN", "Balance of a/c 7716 is EGP 6,922.35 as of today.", "balance",None,None,"EGP",None,"7716",6922.35)
add("LULUABANK", "رصيد حسابك *5120 هو 8,140.00 ر.س", "balance",None,None,"SAR",None,"5120",8140)
add("PEBBLEPAY", "Huda Karim asked you for SAR 40. Open Pebble to respond.", "other")
add("BANKWADI", "تم استلام طلب تغيير الرقم السري لبطاقتك **8842 وسيتم التنفيذ خلال يومين", "other")

out = pathlib.Path(__file__).with_name("dev-set.jsonl")
out.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
print(len(rows))
