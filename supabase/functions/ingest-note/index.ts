/// <reference path="../deno.d.ts" />

// Ingests parsed social saves/shares (pushed by the Muse agent or a phone share)
// into the Notes "Inbox" folder. Auth: shared secret in INGEST_TOKEN, single owner
// in INGEST_USER_ID. Deduped by source + external_id (stored as a tag).

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);
const INGEST_TOKEN = Deno.env.get('INGEST_TOKEN') ?? '';
const INGEST_USER_ID = Deno.env.get('INGEST_USER_ID') ?? '';

const SOURCES = ['facebook_saved', 'instagram_saved', 'phone_share'];
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!INGEST_TOKEN || !INGEST_USER_ID) return json({ error: 'not configured' }, 500);

  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!safeEqual(bearer, INGEST_TOKEN)) return json({ error: 'unauthorized' }, 401);

  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'invalid JSON' }, 400);

  const source = String(b.source || '');
  const externalId = String(b.external_id || b.url || '').slice(0, 300);
  if (!SOURCES.includes(source)) return json({ error: `source must be one of ${SOURCES.join(', ')}` }, 400);
  if (!externalId) return json({ error: 'external_id or url required' }, 400);

  const dedupeTag = `src:${source}:${externalId}`;
  const { data: dup, error: dupError } = await supabase
    .from('notes').select('id').eq('user_id', INGEST_USER_ID).contains('tags', [dedupeTag]).limit(1);
  if (dupError) return json({ error: dupError.message }, 500);
  if (dup?.length) return json({ status: 'duplicate', id: dup[0].id });

  // Find or create the Inbox folder
  let folderId: string | null = null;
  const { data: folder } = await supabase
    .from('note_folders').select('id').eq('user_id', INGEST_USER_ID).ilike('name', 'Inbox').limit(1);
  if (folder?.length) {
    folderId = folder[0].id;
  } else {
    const { data: created, error: createFolderError } = await supabase
      .from('note_folders').insert({ name: 'Inbox', sort_order: 1, user_id: INGEST_USER_ID }).select('id').single();
    if (!createFolderError && created?.id) {
      folderId = created.id;
    } else {
      // Handle concurrent Inbox creation race against note_folders_user_name_idx
      const { data: fallback } = await supabase
        .from('note_folders').select('id').eq('user_id', INGEST_USER_ID).ilike('name', 'Inbox').limit(1);
      folderId = fallback?.[0]?.id ?? null;
    }
  }

  const title = String(b.title || b.summary || 'Saved item').slice(0, 120);
  const parts = [
    b.summary ? `**Summary:** ${b.summary}` : '',
    b.url ? `**Source:** ${b.url}` : '',
    b.caption ? `**Caption:**\n${b.caption}` : '',
    b.transcript ? `**Transcript:**\n${b.transcript}` : '',
  ].filter(Boolean);
  const extraTags = Array.isArray(b.tags)
    ? b.tags.map((t: unknown) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 10)
    : [];
  const tags = Array.from(new Set(['inbox', source, ...extraTags, dedupeTag]));

  const { data: note, error } = await supabase
    .from('notes')
    .insert({
      user_id: INGEST_USER_ID,
      title,
      body: parts.join('\n\n'),
      note_date: new Date().toISOString().slice(0, 10),
      folder_id: folderId,
      tags,
    })
    .select('id')
    .single();
  if (error) return json({ error: error.message }, 500);
  return json({ status: 'created', id: note.id }, 201);
});
