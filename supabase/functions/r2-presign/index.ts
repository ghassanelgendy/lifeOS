/// <reference path="../deno.d.ts" />

import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { planUpload } from './upload.ts';
import { presignPut } from './sign.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const R2_ACCOUNT_ID = Deno.env.get('R2_ACCOUNT_ID') || '';
const R2_ACCESS_KEY_ID = Deno.env.get('R2_ACCESS_KEY_ID') || '';
const R2_SECRET_ACCESS_KEY = Deno.env.get('R2_SECRET_ACCESS_KEY') || '';
const R2_BUCKET_NAME = Deno.env.get('R2_BUCKET_NAME') || '';
const R2_PUBLIC_DOMAIN = Deno.env.get('R2_PUBLIC_DOMAIN') || 'pub-4ec7697d65bc4179a305600c7075c68e.r2.dev';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });

  try {
    // The gateway check is off for this function (config.toml), so the user is verified here.
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const supabase = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_ANON_KEY') || '');
    const { data, error } = token ? await supabase.auth.getUser(token) : { data: { user: null }, error: null };
    if (error || !data.user) return reply(401, { error: 'Sign in to upload' });

    const plan = planUpload(data.user.id, await req.json().catch(() => null), crypto.randomUUID());
    if ('error' in plan) return reply(400, plan);

    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
      return reply(500, { error: 'R2 storage credentials not fully configured in Edge Function secrets' });
    }

    const aws = new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: 's3',
      region: 'auto',
    });
    const uploadUrl = await presignPut(
      aws, `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_NAME}`, plan);

    return reply(200, { uploadUrl, publicUrl: `https://${R2_PUBLIC_DOMAIN}/${plan.key}` });
  } catch (err) {
    console.error('r2-presign failed:', err);
    return reply(500, { error: 'Internal Server Error' });
  }
});
