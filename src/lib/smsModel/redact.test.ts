import { describe, expect, it } from 'vitest';
import { redactSms } from './redact.ts';
import { VOCABULARY } from './vocab.ts';

const shared = (body: string, sender = 'QNB') => redactSms(sender, body)?.template ?? '';

describe('redactSms (synthetic messages)', () => {
  it.each([
    ['Your card ****4821 was charged EGP 1,250.75 at TOTAL HOME STORE on 03/12. Available balance EGP 98,000.10', ['4821', '1,250', '98,000', 'total', 'home', 'store']],
    ['Dear Mostafa, you have received EGP 300 from Will A.H.M.E.D Ref# 99887766', ['mostafa', 'will', 'ahmed', '300', '99887766', ' a ', ' h ']],
    ['تم تحويل مبلغ ١٢٣٤ جنيه الى علي محمد من حسابك رقم ٥٥٦٦٧٧', ['علي', 'محمد', '١', '٥', '1234']],
    ['استقبلت 500 جنيه من عبد العزيز السيد. رصيدك 7000 جنيه', ['عبد', 'العزيز', 'السيد', '500', '7000']],
    ['Payment to José at https://x.example/p?u=77 or mail jose.p@mail.example was declined', ['jos', 'http', 'example', 'mail.', '77']],
    ['عزيزي يوسف تم خصم 20 جم من بطاقتك لدى مطعم ابو طارق 01012345678', ['يوسف', 'مطعم', 'طارق', '010', '20 ']],
  ])('removes names, numbers and links: %s', (body, secrets) => {
    const out = shared(body);
    expect(out).not.toBe('');
    expect(out).not.toMatch(/\p{Nd}/u);
    for (const secret of secrets) expect(` ${out} `.toLowerCase()).not.toContain(secret);
  });

  it('keeps the banking wording and types the numbers', () => {
    expect(shared('Your card ****4821 was charged EGP 12.50 at SHOP on 03/12. Balance EGP 900.00')).toBe(
      'your card {ACC} was charged egp {AMT} at {PARTY} on {NUM} . balance egp {BAL}',
    );
  });

  it('sends a canonical bank name or nothing, never the raw sender', () => {
    expect(redactSms('QNBALAHLI', 'your transaction was declined')?.sender).toBe('QNB');
    expect(redactSms('Mostafa', 'your transaction was declined')?.sender).toBe('');
  });

  it('refuses a message with too little banking wording', () => {
    expect(redactSms('X', 'مرحبا يا يوسف ازيك')).toBeNull();
  });

  it('keeps no single letters or known name look-alikes in the vocabulary', () => {
    for (const bad of ['will', 'total', 'home', 'علي', 'العزيز', 'كريم', 'نور', 'امل']) expect(VOCABULARY).not.toContain(bad);
  });
});

describe('greetings', () => {
  it.each([
    ['Dear Can Offer your card was charged EGP 5 at X', ['can offer']],
    ['عزيزي على حسن تم خصم مبلغ 5 جنيه من بطاقتك', ['على', 'حسن']],
  ])('masks the greeted name: %s', (body, names) => {
    const template = redactSms('NBE', body)?.template ?? '';
    for (const name of names) expect(template).not.toContain(name);
    expect(template).toContain('{PARTY}');
  });
});
