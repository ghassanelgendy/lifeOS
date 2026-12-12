export const MEASURES = [
  { key: 'waist_cm', label: 'Waist', hint: 'At the navel' },
  { key: 'chest_cm', label: 'Chest', hint: 'Around the fullest part' },
  { key: 'arm_cm', label: 'Upper arm', hint: 'Flexed' },
  { key: 'thigh_cm', label: 'Mid-thigh', hint: 'Halfway between hip and knee' },
] as const;

export type MeasureKey = (typeof MEASURES)[number]['key'];

export type BodyMeasurement = { id: string; date: string } & Record<MeasureKey, number | null>;

/** The newest value of one measure and its change from the one before. `rows` are newest first. */
export function latestChange(rows: BodyMeasurement[], key: MeasureKey) {
  const [now, before] = rows.filter((r) => r[key] != null).map((r) => Number(r[key]));
  if (now === undefined) return null;
  return { value: now, change: before === undefined ? null : Math.round((now - before) * 10) / 10 };
}
