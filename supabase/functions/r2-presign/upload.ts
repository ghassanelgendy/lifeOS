/** Pure rules for one upload. The server picks the object key, so a caller can only write under their own id. */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export interface UploadPlan {
  key: string;
  contentType: string;
  size: number;
}

export function planUpload(
  userId: string,
  body: unknown,
  id: string,
  now: Date = new Date(),
): UploadPlan | { error: string } {
  const { category, contentType, size, extension } = (body ?? {}) as Record<string, unknown>;
  if (category !== 'tasks' && category !== 'notes') return { error: 'Unknown category' };
  if (typeof contentType !== 'string' || !/^image\/[a-z0-9.+-]+$/.test(contentType)) {
    return { error: 'Only images are allowed' };
  }
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > MAX_UPLOAD_BYTES) {
    return { error: 'File size is not allowed' };
  }
  const ext = String(extension ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'jpg';
  return { key: `${category}/${now.toISOString().slice(0, 10)}/${userId}-${id}.${ext}`, contentType, size };
}
