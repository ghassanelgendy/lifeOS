/**
 * What the phone learns from its owner: a small correction layer on top of the shipped network,
 * plus a category classifier that starts empty. It is retrained from the stored examples (a few
 * milliseconds), so removing or changing an example removes its effect. Nothing leaves the device.
 */
import { messageFeatures, tokenize } from './features.ts';
import { DIRECTIONS, KINDS, type SmsDirection, type SmsKind } from './labels.ts';
import type { Scored, SmsModel, SmsPrediction } from './model.ts';

/** One message with what the owner says about it. Unset fields teach nothing. */
export interface LearnedExample {
  sender: string;
  body: string;
  kind?: SmsKind;
  direction?: SmsDirection;
  category?: string;
  /** Set when the owner changed the direction by hand. */
  fixedDirection?: boolean;
}

export interface PersonalPrediction extends SmsPrediction {
  /** Null until at least two categories have been learned. */
  category: Scored<string> | null;
  /** True when this message resembles ones the owner has taught the model about. */
  familiar: boolean;
  /** The direction the owner set on a message with this exact wording, if they ever did. */
  ownerDirection: SmsDirection | null;
}

/** A message's wording with every word that carries digits (amounts, dates, references) removed. */
const wording = (body: string) =>
  tokenize(body.replace(/\S*\p{Nd}\S*/gu, ' ').slice(0, 1000))
    .map((t) => t.norm)
    .join(' ');

export interface PersonalModel {
  predict(sender: string, body: string): PersonalPrediction;
}

const EPOCHS = 12;
const RATE = 0.6;
const DECAY = 0.002;
/** Share of a message's features that must be known from one taught message to call it familiar. */
const FAMILIAR = 0.6;

interface Head {
  weights: Map<number, Float32Array>;
  bias: Float32Array;
}

interface Sample {
  features: number[];
  prior: Float32Array;
  target: number;
}

const featuresOf = (sender: string, body: string) => messageFeatures(sender, tokenize(body.slice(0, 1000)));

/** The shipped model only exposes its winner, so the rest of the probability is spread evenly. */
function priorOf<T>(labels: readonly T[], scored: Scored<T>): Float32Array {
  const p = Math.min(0.999, Math.max(1 / labels.length, scored.confidence));
  const other = Math.log((1 - p) / Math.max(1, labels.length - 1));
  return Float32Array.from(labels, (label) => (label === scored.value ? Math.log(p) : other));
}

function probabilities(head: Head, features: number[], prior: Float32Array): Float32Array {
  const scale = 1 / Math.sqrt(features.length || 1);
  const z = Float32Array.from(prior, (v, k) => v + head.bias[k]);
  for (const f of features) {
    const w = head.weights.get(f);
    if (w) for (let k = 0; k < z.length; k++) z[k] += w[k] * scale;
  }
  const max = Math.max(...z);
  let sum = 0;
  for (let k = 0; k < z.length; k++) sum += z[k] = Math.exp(z[k] - max);
  for (let k = 0; k < z.length; k++) z[k] /= sum;
  return z;
}

/** Deterministic stochastic gradient descent on softmax cross-entropy. */
function fit(samples: Sample[], classes: number): Head {
  const head: Head = { weights: new Map(), bias: new Float32Array(classes) };
  const order = samples.map((_, i) => i);
  let seed = 7;
  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const rate = RATE / (1 + epoch * 0.3);
    for (const i of order) {
      const { features, prior, target } = samples[i];
      const gradient = probabilities(head, features, prior);
      gradient[target] -= 1;
      // Nothing to learn once the answer is already near certain.
      if (Math.abs(gradient[target]) < 0.02) continue;
      const scale = 1 / Math.sqrt(features.length || 1);
      for (const f of features) {
        let w = head.weights.get(f);
        if (!w) head.weights.set(f, (w = new Float32Array(classes)));
        for (let k = 0; k < classes; k++) w[k] -= rate * (gradient[k] * scale + DECAY * w[k]);
      }
      for (let k = 0; k < classes; k++) head.bias[k] -= rate * 0.05 * gradient[k];
    }
  }
  return head;
}

function best<T>(labels: readonly T[], p: Float32Array): Scored<T> {
  let k = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[k]) k = i;
  return { value: labels[k], confidence: p[k] };
}

export function personalize(base: SmsModel, examples: LearnedExample[]): PersonalModel {
  const taught = examples.map((e) => ({ e, features: featuresOf(e.sender, e.body), base: base.predict(e.sender, e.body) }));

  const kindSamples: Sample[] = [];
  const directionSamples: Sample[] = [];
  const categories = [...new Set(examples.flatMap((e) => (e.category ? [e.category] : [])))].sort();
  const categorySamples: Sample[] = [];
  const flat = new Float32Array(categories.length);
  for (const t of taught) {
    if (t.e.kind) {
      kindSamples.push({ features: t.features, prior: priorOf(KINDS, t.base.kind), target: KINDS.indexOf(t.e.kind) });
    }
    if (t.e.direction) {
      directionSamples.push({
        features: t.features,
        prior: priorOf(DIRECTIONS, t.base.direction),
        target: DIRECTIONS.indexOf(t.e.direction),
      });
    }
    if (t.e.category) {
      categorySamples.push({ features: t.features, prior: flat, target: categories.indexOf(t.e.category) });
    }
  }
  const kind = fit(kindSamples, KINDS.length);
  const direction = fit(directionSamples, DIRECTIONS.length);
  const category = categories.length > 1 ? fit(categorySamples, categories.length) : null;

  // Which taught messages each feature came from, to tell a familiar message from a new one.
  const seen = new Map<number, number[]>();
  taught.forEach((t, i) => {
    for (const f of t.features) {
      const list = seen.get(f);
      if (list) list.push(i);
      else seen.set(f, [i]);
    }
  });
  const isFamiliar = (features: number[]) => {
    const shared = new Map<number, number>();
    for (const f of features) {
      for (const i of seen.get(f) ?? []) {
        const n = (shared.get(i) ?? 0) + 1;
        if (n >= features.length * FAMILIAR) return true;
        shared.set(i, n);
      }
    }
    return false;
  };

  // Later examples are newer, so they replace earlier ones with the same wording.
  const fixed = new Map(
    examples.flatMap((e) => (e.fixedDirection && e.direction ? [[wording(e.body), e.direction] as const] : [])),
  );

  return {
    predict(sender, body) {
      const prediction = base.predict(sender, body);
      const features = featuresOf(sender, body);
      const familiar = isFamiliar(features);
      return {
        ...prediction,
        // An unfamiliar message is left to the shipped model.
        kind:
          familiar && kindSamples.length > 0
            ? best(KINDS, probabilities(kind, features, priorOf(KINDS, prediction.kind)))
            : prediction.kind,
        direction:
          familiar && directionSamples.length > 0
            ? best(DIRECTIONS, probabilities(direction, features, priorOf(DIRECTIONS, prediction.direction)))
            : prediction.direction,
        category: category && familiar ? best(categories, probabilities(category, features, flat)) : null,
        familiar,
        ownerDirection: fixed.get(wording(body)) ?? null,
      };
    },
  };
}
