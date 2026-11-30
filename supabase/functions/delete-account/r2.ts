/** Removes a user's R2 uploads. Keys are `<category>/<date>/<userId>-<id>.<ext>` (r2-presign/upload.ts). */

/** The part of aws4fetch's AwsClient used here. */
interface Fetcher {
  fetch(url: string, init?: { method?: string }): Promise<Response>;
}

const CATEGORIES = ['tasks', 'notes'];

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const tagValues = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map((m) => unescapeXml(m[1]));

export async function deleteUserObjects(client: Fetcher, bucketUrl: string, userId: string): Promise<number> {
  const owned: string[] = [];
  for (const category of CATEGORIES) {
    let token: string | undefined;
    do {
      const query = new URLSearchParams({ 'list-type': '2', prefix: `${category}/` });
      if (token) query.set('continuation-token', token);
      const res = await client.fetch(`${bucketUrl}?${query}`);
      if (!res.ok) throw new Error(`R2 list failed: ${res.status}`);
      const xml = await res.text();
      owned.push(...tagValues(xml, 'Key').filter((key) => key.split('/').pop()?.startsWith(`${userId}-`)));
      token = tagValues(xml, 'NextContinuationToken')[0];
    } while (token);
  }
  for (const key of owned) {
    const path = key.split('/').map(encodeURIComponent).join('/');
    const res = await client.fetch(`${bucketUrl}/${path}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`R2 delete failed: ${res.status}`);
  }
  return owned.length;
}
