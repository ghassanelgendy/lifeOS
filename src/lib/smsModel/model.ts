/**
 * On-device bank SMS model: two small neural networks (a message classifier and a field tagger),
 * about 250k int8 weights. No network calls. Trained by scripts/sms-model/train.ts.
 */
import { BUCKETS, messageFeatures, normalizeWord, tokenFeatures, tokenize, type Token } from './features.ts';
import { BANKS, DIRECTIONS, KINDS, TAGS, type SmsBank, type SmsDirection, type SmsKind, type SmsTag } from './labels.ts';
import { hiddenActivations, softmaxHead, type Layer, type Net } from './net.ts';

export interface Scored<T> {
  value: T;
  /** Softmax probability, 0..1. Not calibrated against real-world accuracy. */
  confidence: number;
}

export interface SmsPrediction {
  kind: Scored<SmsKind>;
  direction: Scored<SmsDirection>;
  bank: Scored<SmsBank>;
  amount: Scored<number> | null;
  balance: Scored<number> | null;
  /** Merchant or the other person in a transfer, as written in the message. */
  party: Scored<string> | null;
  account: Scored<string> | null;
}

export interface SmsModel {
  predict(sender: string, body: string): SmsPrediction;
}

export interface PackedTensor {
  scale: number;
  /** base64 int8 */
  data: string;
}
export interface PackedNet {
  hidden: number;
  input: { w: PackedTensor; b: PackedTensor };
  heads: Record<string, { w: PackedTensor; b: PackedTensor }>;
}
export interface PackedModel {
  buckets: number;
  message: PackedNet;
  tagger: PackedNet;
}

function unpack({ scale, data }: PackedTensor): Float32Array {
  const bytes = atob(data);
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = ((bytes.charCodeAt(i) << 24) >> 24) * scale;
  return out;
}

function unpackNet(net: PackedNet): Net {
  const layer = (l: { w: PackedTensor; b: PackedTensor }): Layer => ({ w: unpack(l.w), b: unpack(l.b) });
  return {
    hidden: net.hidden,
    input: layer(net.input),
    heads: Object.fromEntries(Object.entries(net.heads).map(([name, l]) => [name, layer(l)])),
  };
}

function best<T>(labels: readonly T[], p: Float32Array): Scored<T> {
  let k = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[k]) k = i;
  return { value: labels[k], confidence: p[k] };
}

export function parseNumber(text: string): number {
  return Number(normalizeWord(text).replace(/[,٬]/g, '').replace(/٫/g, '.'));
}

/** The most confident run of consecutive tokens tagged `tag`. */
function span(body: string, tokens: Token[], tags: Scored<SmsTag>[], tag: SmsTag): Scored<string> | null {
  let found: Scored<string> | null = null;
  for (let i = 0; i < tags.length; i++) {
    if (tags[i].value !== tag) continue;
    let j = i;
    let sum = tags[i].confidence;
    while (j + 1 < tags.length && tags[j + 1].value === tag) sum += tags[++j].confidence;
    const confidence = sum / (j - i + 1);
    if (!found || confidence > found.confidence) {
      found = { value: body.slice(tokens[i].start, tokens[j].end), confidence };
    }
    i = j;
  }
  return found;
}

function numeric(found: Scored<string> | null): Scored<number> | null {
  if (!found) return null;
  const value = parseNumber(found.value);
  return Number.isFinite(value) ? { value, confidence: found.confidence } : null;
}

export function createSmsModel(packed: PackedModel): SmsModel {
  if (packed.buckets !== BUCKETS) throw new Error('SMS model weights do not match the feature code; retrain.');
  const message = unpackNet(packed.message);
  const tagger = unpackNet(packed.tagger);
  return {
    predict(sender, body) {
      const tokens = tokenize(body.slice(0, 1000));
      const h = hiddenActivations(message, messageFeatures(sender, tokens));
      const tags = tokens.map((_, i) =>
        best(TAGS, softmaxHead(tagger.heads.tag, hiddenActivations(tagger, tokenFeatures(tokens, i)))),
      );
      return {
        kind: best(KINDS, softmaxHead(message.heads.kind, h)),
        direction: best(DIRECTIONS, softmaxHead(message.heads.direction, h)),
        bank: best(BANKS, softmaxHead(message.heads.bank, h)),
        amount: numeric(span(body, tokens, tags, 'AMOUNT')),
        balance: numeric(span(body, tokens, tags, 'BALANCE')),
        party: span(body, tokens, tags, 'PARTY'),
        account: span(body, tokens, tags, 'ACCOUNT'),
      };
    },
  };
}
