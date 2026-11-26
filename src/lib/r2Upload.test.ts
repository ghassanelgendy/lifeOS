// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AwsClient } from 'aws4fetch';
import { MAX_UPLOAD_BYTES, planUpload } from '../../supabase/functions/r2-presign/upload';
import { presignPut } from '../../supabase/functions/r2-presign/sign';

const body = { category: 'tasks', contentType: 'image/png', size: 10, extension: 'PNG' };
const now = new Date('2026-01-02T03:04:05Z');

describe('r2 upload', () => {
  it('builds the key from the signed-in user, ignoring any key sent by the caller', () => {
    expect(planUpload('user-1', { ...body, key: 'notes/someone-else.png' }, 'abc', now))
      .toEqual({ key: 'tasks/2026-01-02/user-1-abc.png', contentType: 'image/png', size: 10 });
  });

  it('refuses other categories, non-images and bad sizes', () => {
    for (const bad of [
      { category: '../x' }, { contentType: 'text/html' }, { size: 0 }, { size: MAX_UPLOAD_BYTES + 1 }, { size: '10' },
    ]) {
      expect(planUpload('u', { ...body, ...bad }, 'abc')).toHaveProperty('error');
    }
    expect(planUpload('u', null, 'abc')).toHaveProperty('error');
  });

  it('cannot be steered outside the prefix by the extension', () => {
    const plan = planUpload('u', { ...body, extension: '/../../x' }, 'abc', now);
    expect(plan).toHaveProperty('key', 'tasks/2026-01-02/u-abc.x');
  });

  it('signs the type and size into a short-lived link', async () => {
    const aws = new AwsClient({ accessKeyId: 'test', secretAccessKey: 'test', service: 's3', region: 'auto' });
    const url = new URL(await presignPut(aws, 'https://example.test/bucket',
      { key: 'tasks/a.png', contentType: 'image/png', size: 10 }));
    expect(url.pathname).toBe('/bucket/tasks/a.png');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
  });
});
