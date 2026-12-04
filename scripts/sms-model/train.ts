/**
 * Trains the on-device SMS model and writes src/lib/smsModel/weights.json.
 *
 *   node scripts/sms-model/train.ts                       synthetic data only
 *   node scripts/sms-model/train.ts --real labelled.jsonl also train on real, labelled messages
 *
 * A JSONL line: {"sender","body","kind","direction","bank","amount","balance","party","account"}.
 * Keep such files out of git. See scripts/sms-model/README.md.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BUCKETS, messageFeatures, tokenFeatures, tokenize } from '../../src/lib/smsModel/features.ts';
import { BANKS, DIRECTIONS, KINDS, TAGS } from '../../src/lib/smsModel/labels.ts';
import { createSmsModel, type PackedModel, type PackedNet, type PackedTensor } from '../../src/lib/smsModel/model.ts';
import { hiddenActivations, softmaxHead, type Net } from '../../src/lib/smsModel/net.ts';
import { generate, rng, TEMPLATE_GROUPS, type Example } from './data.ts';
import { evaluate, readLabelled, report } from './evaluate.ts';
import { expand } from './expand.ts';

interface Row { features: number[]; targets: Record<string, number> }

const random = rng(7);

function newNet(hidden: number, heads: Record<string, number>): Net {
  const layer = (rows: number, scale: number) => ({
    w: Float32Array.from({ length: rows * hidden }, () => (random() - 0.5) * scale),
    b: new Float32Array(rows),
  });
  const input = layer(BUCKETS, 0.5);
  input.b = new Float32Array(hidden).fill(0.1);
  return { hidden, input, heads: Object.fromEntries(Object.entries(heads).map(([k, n]) => [k, layer(n, 0.5)])) };
}

/** Adam, updating only the rows each example touches. */
function adam() {
  const state = new Map<Float32Array, { m: Float32Array; v: Float32Array }>();
  let step = 0;
  let lr = 0.01;
  return {
    tick(rate: number) { step++; lr = rate; },
    update(p: Float32Array, i: number, g: number) {
      let s = state.get(p);
      if (!s) state.set(p, (s = { m: new Float32Array(p.length), v: new Float32Array(p.length) }));
      s.m[i] = 0.9 * s.m[i] + 0.1 * g;
      s.v[i] = 0.99 * s.v[i] + 0.01 * g * g;
      const correction = Math.sqrt(1 - 0.99 ** step) / (1 - 0.9 ** step);
      // Light weight decay keeps weights small enough to survive int8 quantisation.
      p[i] = p[i] * (1 - lr * 0.01) - (lr * correction * s.m[i]) / (Math.sqrt(s.v[i]) + 1e-8);
    },
  };
}

function train(net: Net, rows: Row[], epochs: number) {
  const opt = adam();
  const H = net.hidden;
  const order = rows.map((_, i) => i);
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    let loss = 0;
    for (const index of order) {
      const row = rows[index];
      // Feature dropout, so no single word decides the answer.
      const kept = row.features.filter(() => random() > 0.15);
      const h = hiddenActivations(net, kept);
      const grad = new Float32Array(H);
      opt.tick(0.006 * (1 - (0.9 * epoch) / epochs));
      for (const [name, target] of Object.entries(row.targets)) {
        const head = net.heads[name];
        const p = softmaxHead(head, h);
        loss -= Math.log(p[target] + 1e-9);
        for (let k = 0; k < p.length; k++) {
          const d = p[k] - (k === target ? 1 : 0);
          if (Math.abs(d) < 1e-3) continue;
          for (let j = 0; j < H; j++) {
            grad[j] += d * head.w[k * H + j];
            if (h[j]) opt.update(head.w, k * H + j, d * h[j]);
          }
          opt.update(head.b, k, d);
        }
      }
      const scale = 1 / Math.sqrt(kept.length || 1);
      for (let j = 0; j < H; j++) {
        if (!h[j] || Math.abs(grad[j]) < 1e-5) continue;
        for (const f of kept) opt.update(net.input.w, f * H + j, grad[j] * scale);
        opt.update(net.input.b, j, grad[j]);
      }
    }
    console.log(`  epoch ${epoch + 1}/${epochs} loss ${(loss / rows.length).toFixed(4)}`);
  }
}

function messageRow(e: Example): Row {
  const targets: Record<string, number> = { kind: KINDS.indexOf(e.kind), bank: BANKS.indexOf(e.bank) };
  if (e.direction) targets.direction = DIRECTIONS.indexOf(e.direction);
  return { features: messageFeatures(e.sender, tokenize(e.body)), targets };
}

function tagRows(e: Example): Row[] {
  const tokens = tokenize(e.body);
  const rows: Row[] = [];
  tokens.forEach((t, i) => {
    const hit = e.spans.find(([a, b]) => t.start >= a && t.end <= b);
    const tag = hit ? hit[2] : 'O';
    // Most tokens are plain words; keep every field and number, and a share of the rest.
    if (tag === 'O' && t.norm[0] !== '#' && random() > 0.35) return;
    rows.push({ features: tokenFeatures(tokens, i), targets: { tag: TAGS.indexOf(tag) } });
  });
  return rows;
}

function pack(values: Float32Array): PackedTensor {
  let max = 0;
  for (const v of values) max = Math.max(max, Math.abs(v));
  const scale = max / 127 || 1;
  const bytes = Int8Array.from(values, (v) => Math.round(v / scale));
  return { scale, data: Buffer.from(bytes.buffer).toString('base64') };
}

const packNet = (net: Net): PackedNet => ({
  hidden: net.hidden,
  input: { w: pack(net.input.w), b: pack(net.input.b) },
  heads: Object.fromEntries(Object.entries(net.heads).map(([k, l]) => [k, { w: pack(l.w), b: pack(l.b) }])),
});

function build(examples: Example[], epochs: number): PackedModel {
  const message = newNet(32, { kind: KINDS.length, direction: DIRECTIONS.length, bank: BANKS.length });
  console.log('message classifier');
  train(message, examples.map(messageRow), epochs);
  const tagger = newNet(24, { tag: TAGS.length });
  console.log('field tagger');
  train(tagger, examples.slice(0, 12000).flatMap(tagRows), Math.max(3, epochs - 2));
  return { buckets: BUCKETS, message: packNet(message), tagger: packNet(tagger) };
}

const realPath = process.argv.includes('--real') ? process.argv[process.argv.indexOf('--real') + 1] : null;

// 1. Generalisation check: hold out whole wordings the model never sees.
const all: string[] = Object.values(TEMPLATE_GROUPS).flatMap((g) => [...g]);
const held = new Set(all.filter((_, i) => i % 5 === 2));
console.log(`Held-out wording check (${held.size} of ${all.length} templates unseen)`);
const probe = createSmsModel(build(generate(16000, 1, (t) => !held.has(t)), 6));
report('unseen templates', evaluate(probe, generate(3000, 2, (t) => held.has(t))));

// 2. Final model on every template (plus real labelled messages, if given).
console.log('\nFinal model');
const examples = generate(24000, 3);
const templatesPath = process.argv.includes('--templates') ? process.argv[process.argv.indexOf('--templates') + 1] : null;
if (templatesPath) {
  const rows = readFileSync(templatesPath, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
  // Contributed wording never outweighs the synthetic set: at most 10% of all rows.
  const shared = expand(rows).slice(0, Math.floor(examples.length / 9));
  console.log(`shared templates: ${shared.length} rows`);
  // Mixed in at random positions, because the tagger only reads the first rows.
  for (const row of shared) examples.splice(Math.floor(random() * examples.length), 0, row);
}
if (realPath) {
  const real = readLabelled(readFileSync(realPath, 'utf8'));
  // Every fifth real message is never trained on, and is what gets reported.
  const test = real.filter((_, i) => i % 5 === 0);
  const fit = real.filter((_, i) => i % 5 !== 0);
  for (let i = 0; i < 25; i++) examples.push(...fit);
  for (let i = examples.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [examples[i], examples[j]] = [examples[j], examples[i]];
  }
  const packed = build(examples, 7);
  report(`real messages held out (${test.length})`, evaluate(createSmsModel(packed), test));
  writeFileSync(new URL('../../src/lib/smsModel/weights.json', import.meta.url), JSON.stringify(packed));
} else {
  const packed = build(examples, 7);
  report('synthetic, seen templates', evaluate(createSmsModel(packed), generate(3000, 4)));
  writeFileSync(new URL('../../src/lib/smsModel/weights.json', import.meta.url), JSON.stringify(packed));
}
