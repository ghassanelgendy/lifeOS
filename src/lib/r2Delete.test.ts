import { describe, expect, it, vi } from 'vitest';
import { deleteUserObjects } from '../../supabase/functions/delete-account/r2';

const page = (keys: string[], next?: string) =>
  new Response(
    `<ListBucketResult>${keys.map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}` +
      `${next ? `<NextContinuationToken>${next}</NextContinuationToken>` : ''}</ListBucketResult>`,
  );

describe('deleteUserObjects', () => {
  it('deletes only this user\'s files, across list pages and categories', async () => {
    const deleted: string[] = [];
    const fetch = vi.fn(async (url: string, init?: { method?: string }) => {
      if (init?.method === 'DELETE') {
        deleted.push(new URL(url).pathname);
        return new Response(null, { status: 204 });
      }
      const query = new URL(url).searchParams;
      if (query.get('prefix') === 'notes/') return page(['notes/2026-01-02/u1-c.png']);
      return query.get('continuation-token')
        ? page(['tasks/2026-01-02/u1-b.jpg'])
        : page(['tasks/2026-01-01/u1-a.jpg', 'tasks/2026-01-01/u2-x.jpg'], 'more');
    });

    await expect(deleteUserObjects({ fetch }, 'https://r2.test/bucket', 'u1')).resolves.toBe(3);
    expect(deleted).toEqual([
      '/bucket/tasks/2026-01-01/u1-a.jpg',
      '/bucket/tasks/2026-01-02/u1-b.jpg',
      '/bucket/notes/2026-01-02/u1-c.png',
    ]);
  });

  it('throws when listing fails', async () => {
    const fetch = vi.fn(async () => new Response('no', { status: 403 }));
    await expect(deleteUserObjects({ fetch }, 'https://r2.test/bucket', 'u1')).rejects.toThrow('403');
  });
});
