/** A one-hidden-layer network over sparse binary features, with one softmax output per head. */

export interface Layer {
  w: Float32Array;
  b: Float32Array;
}

export interface Net {
  hidden: number;
  /** `w` is BUCKETS × hidden. */
  input: Layer;
  /** `w` is classes × hidden. */
  heads: Record<string, Layer>;
}

export function hiddenActivations(net: Net, features: number[]): Float32Array {
  const { hidden, input } = net;
  const h = Float32Array.from(input.b);
  const scale = 1 / Math.sqrt(features.length || 1);
  for (const f of features) {
    for (let j = 0; j < hidden; j++) h[j] += input.w[f * hidden + j] * scale;
  }
  for (let j = 0; j < hidden; j++) if (h[j] < 0) h[j] = 0;
  return h;
}

export function softmaxHead(head: Layer, h: Float32Array): Float32Array {
  const p = new Float32Array(head.b.length);
  let max = -Infinity;
  for (let k = 0; k < p.length; k++) {
    let z = head.b[k];
    for (let j = 0; j < h.length; j++) z += head.w[k * h.length + j] * h[j];
    p[k] = z;
    if (z > max) max = z;
  }
  let sum = 0;
  for (let k = 0; k < p.length; k++) sum += p[k] = Math.exp(p[k] - max);
  for (let k = 0; k < p.length; k++) p[k] /= sum;
  return p;
}
