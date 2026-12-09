/// <reference path="../deno.d.ts" />
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  TransactionParser,
  categorizeParsedTransaction,
  isPromotionQuickFilter,
  withoutTrailingAd,
  resolveCashFlow,
  type TransactionRule,
} from '../_shared/smsParsing.ts';
import { normalizeDigits } from '../_shared/smsGuard.ts';
import { unsafeAmount } from '../_shared/money.ts';

type InsertedTransaction = { id: string; amount: number; category: string; type: string; entity?: string | null; bank?: string | null };

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/** Get SMS text from body – iOS Shortcuts may send different key names (e.g. "Text", "Provided Input", "Input"). */
function getMessageFromBody(body: Record<string, unknown>): string | null {
  const keys = ['message', 'text', 'input', 'body', 'sms', 'content', 'Provided Input', 'Shortcut Input', 'Ask'];
  for (const k of keys) {
    const v = body[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  // First string value in the object (Shortcuts sometimes names the key after the variable)
  for (const v of Object.values(body)) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

/** Get sender from body – iOS Shortcuts may pass sender, Sender, from, or From. */
function getSenderFromBody(body: Record<string, unknown>): string | undefined {
  for (const k of ['sender', 'Sender', 'from', 'From']) {
    const v = body[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return undefined;
}

function corpusDirection(value: unknown): 'In' | 'Out' | 'None' | null {
  return value === 'In' || value === 'Out' || value === 'None' ? value : null;
}

async function recordSmsCorpus(
  client: ReturnType<typeof createClient>,
  entry: {
    user_id: string;
    sender: string;
    body: string;
    triage_kind: 'record' | 'review' | 'ignore' | 'skipped' | 'unknown';
    triage_reason?: string | null;
    parsed_bank?: string | null;
    parsed_type?: string | null;
    parsed_direction?: 'In' | 'Out' | 'None' | null;
    parsed_amount?: number | null;
    parsed_currency?: string | null;
    parsed_entity?: string | null;
    parsed_category?: string | null;
  }
): Promise<void> {
  const cleanBody = entry.body.trim().slice(0, 4000);
  if (!cleanBody) return;
  try {
    const { error } = await client.from('sms_ai_corpus').upsert(
      {
        user_id: entry.user_id,
        sender: entry.sender.trim(),
        body: cleanBody,
        source: 'ios_shortcut',
        received_at: new Date().toISOString(),
        triage_kind: entry.triage_kind,
        triage_reason: entry.triage_reason ?? null,
        parsed_bank: entry.parsed_bank ?? null,
        parsed_type: entry.parsed_type ?? null,
        parsed_direction: entry.parsed_direction ?? null,
        parsed_amount: entry.parsed_amount ?? null,
        parsed_currency: entry.parsed_currency ?? null,
        parsed_entity: entry.parsed_entity ?? null,
        parsed_category: entry.parsed_category ?? null,
      },
      { onConflict: 'user_id,content_hash', ignoreDuplicates: true }
    );
    if (error) console.warn('[process-sms] corpus upsert warning:', error.message);
  } catch (err) {
    console.warn('[process-sms] corpus upsert failed:', err);
  }
}

/** Get user id from body – accept user_id or userId. */
function getUserIdFromBody(body: Record<string, unknown>): string | undefined {
  const v = body['user_id'] ?? body['userId'];
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function parseFormUrlEncoded(text: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const parts = (text || '').split('&');
  for (const p of parts) {
    if (!p) continue;
    const eq = p.indexOf('=');
    const k = eq >= 0 ? p.slice(0, eq) : p;
    const v = eq >= 0 ? p.slice(eq + 1) : '';
    const key = decodeURIComponent((k || '').replace(/\+/g, ' '));
    const val = decodeURIComponent((v || '').replace(/\+/g, ' '));
    if (key) out[key] = val;
  }
  return out;
}

async function parseIncoming(req: Request): Promise<Record<string, unknown>> {
  // Support iOS6 tweaks that can only "open URL" (GET), plus Shortcuts (JSON), plus HTML form posts.
  const url = new URL(req.url);
  if (req.method === 'GET') {
    const out: Record<string, unknown> = {};
    url.searchParams.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }

  const ct = (req.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    try {
      return (await req.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  // Accept form or plain text
  const raw = await req.text();
  if (ct.includes('application/x-www-form-urlencoded')) {
    return parseFormUrlEncoded(raw);
  }
  // If it's just text/plain, treat it as "message"
  if (raw && raw.trim()) return { message: raw.trim() };
  return {};
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await parseIncoming(req);
    const message = getMessageFromBody(body);
    const userId = getUserIdFromBody(body);
    const sender = getSenderFromBody(body);
    const rawSms = typeof body.rawSms === 'string' ? body.rawSms : undefined;
    const deviceInfo = body.deviceInfo;

    if (!message) {
      throw new Error('Message is required. Send JSON with "message" or "text" (or paste the SMS as the only value).');
    }

    if (!userId) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'user_id is required so the transaction is linked to your account.',
          hint: 'In LifeOS: Settings → Account → Copy User ID. In your Shortcut: add a JSON key "user_id" and set its value to that UUID.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    const corpusBody = rawSms ?? message;
    console.log('Processing SMS:', { sender, messageLength: message.length, userId });

    // A receipt can end with an advert: the promotion check and the amount look at the receipt only.
    const receipt = withoutTrailingAd(normalizeDigits(message));

    // Skip promotions (marketing, offers, subscription prompts) — does not affect transaction detection
    if (isPromotionQuickFilter(receipt)) {
      await recordSmsCorpus(supabaseClient, {
        user_id: userId,
        sender: sender ?? '',
        body: corpusBody,
        triage_kind: 'skipped',
        triage_reason: 'promotion',
      });
      return new Response(
        JSON.stringify({
          success: true,
          skipped: true,
          reason: 'Message is a promotion (offers, ads, subscription prompts).',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // Parse the transaction (passing SMS sender header so unknown banks auto-detect accurately)
    const parser = new TransactionParser();
    const parsed = parser.parse(message, sender);
    const detectedBank = parsed.bank && parsed.bank.toLowerCase() !== 'unknown' ? parsed.bank : null;
    const corpusSender = sender ?? detectedBank ?? '';

    console.log('Parsed transaction:', { bank: parsed.bank, type: parsed.type, verdict: parsed.verdict });

    // Skip inserting OTP-only, PIN update, declined, unreadable, request submitted, etc.
    if (parsed.skipInsert) {
      const reason =
        parsed.verdict === 'declined'
          ? 'Declined transaction: not recorded.'
          : parsed.verdict === 'unreadable'
            ? 'Message text is unreadable (reversed): not recorded.'
            : 'Message is not a transaction (e.g. OTP, PIN update).';
      await recordSmsCorpus(supabaseClient, {
        user_id: userId,
        sender: corpusSender,
        body: corpusBody,
        triage_kind: 'skipped',
        triage_reason: parsed.verdict ?? 'skip_insert',
        parsed_bank: detectedBank,
        parsed_type: parsed.type || null,
        parsed_direction: corpusDirection(parsed.direction),
      });
      return new Response(
        JSON.stringify({
          success: true,
          skipped: true,
          reason,
          parsed: { bank: parsed.bank, type: parsed.type },
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // The ledger has no currency column: anything not read as an amount in pounds is not saved.
    const amount = Number(parsed.amount ?? NaN);
    const problem = amount > 0 ? unsafeAmount(receipt, amount) : 'not_amount';
    if (problem) {
      const reason =
        problem === 'foreign_currency'
          ? 'Not clearly in Egyptian pounds: not recorded. Add it by hand.'
          : 'No amount found: not recorded.';
      await recordSmsCorpus(supabaseClient, {
        user_id: userId,
        sender: corpusSender,
        body: corpusBody,
        triage_kind: 'skipped',
        triage_reason: problem,
        parsed_bank: detectedBank,
        parsed_type: parsed.type || null,
        parsed_direction: corpusDirection(parsed.direction),
        parsed_amount: Number.isFinite(amount) && amount > 0 ? amount : null,
      });
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason, parsed: { bank: parsed.bank, type: parsed.type } }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // ===== SMART CATEGORIZATION =====

    // Get user's categorization rules
    const { data: rulesData } = await supabaseClient
      .from('transaction_rules')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('updated_at', { ascending: false });
    const rules = (rulesData ?? []) as TransactionRule[];

    // Shared with the Android app's on-device parser (../_shared/smsParsing.ts).
    const categorized = categorizeParsedTransaction(parsed, rules);
    const { category, type, matchedRule } = categorized;
    if (matchedRule) console.log('Applied rule:', categorized.ruleId, category);

    // ===== DATE: always use invocation date (edge function clock) =====
    const now = new Date();
    const transactionDate = now.toISOString().split('T')[0];

    // ===== DUPLICATE CHECK =====
    const { data: duplicatesData } = await supabaseClient
      .from('transactions')
      .select('id')
      .eq('user_id', userId)
      .eq('original_message', parsed.originalMessage)
      .gte('created_at', new Date(Date.now() - 300000).toISOString()); // Last 5 minutes
    const duplicates = (duplicatesData ?? []) as { id: string }[];

    if (duplicates.length > 0) {
      console.log('Duplicate detected:', duplicates[0].id);
      await recordSmsCorpus(supabaseClient, {
        user_id: userId,
        sender: corpusSender,
        body: corpusBody,
        triage_kind: 'record',
        triage_reason: 'duplicate',
        parsed_bank: detectedBank,
        parsed_type: parsed.type || null,
        parsed_direction: corpusDirection(parsed.direction),
        parsed_amount: amount,
        parsed_currency: 'EGP',
        parsed_entity: parsed.entity || null,
        parsed_category: category,
      });
      return new Response(
        JSON.stringify({
          success: true,
          duplicate: true,
          transaction_id: duplicates[0].id,
          message: 'Transaction already processed'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== INSERT TRANSACTION =====
    const cashFlow = resolveCashFlow(parsed, type);

    const finalAmount = amount;
    const finalBank = parsed.bank && parsed.bank.toLowerCase() !== 'unknown' ? parsed.bank : null;
    const finalDescription = parsed.entity || (finalBank ? `${parsed.type} - ${finalBank}` : parsed.type || 'Bank Transaction');
    const finalEntity = parsed.entity || null;
    const finalTransactionType = parsed.type || null;
    const finalTime = parsed.time || null;
    const finalAccount = parsed.account || null;

    const { data: insertedDataRaw, error: insertError } = await supabaseClient
      .from('transactions')
      .insert({
        type,
        category,
        amount: finalAmount,
        description: finalDescription,
        date: transactionDate,
        is_recurring: false,
        time: finalTime,
        bank: finalBank,
        transaction_type: finalTransactionType,
        entity: finalEntity,
        direction: parsed.direction || null,
        account: finalAccount,
        original_message: parsed.originalMessage || null,
        raw_sms: rawSms ?? message,
        sender: sender ?? null,
        parsed_successfully: true,
        processing_notes: null,
        cash_flow: cashFlow,
        device_info: deviceInfo ?? null,
        source: 'sms',
        user_id: userId ?? null,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Insert error:', insertError);
      throw insertError;
    }
    const insertedData = insertedDataRaw as InsertedTransaction;

    console.log('Transaction inserted:', insertedData.id);
    await recordSmsCorpus(supabaseClient, {
      user_id: userId,
      sender: corpusSender,
      body: corpusBody,
      triage_kind: 'record',
      triage_reason: null,
      parsed_bank: finalBank,
      parsed_type: finalTransactionType,
      parsed_direction: corpusDirection(parsed.direction),
      parsed_amount: finalAmount,
      parsed_currency: 'EGP',
      parsed_entity: finalEntity,
      parsed_category: category,
    });

    // Auto-register detected bank in `user_banks` so users never have to add banks manually
    const ensureUserBank = async (bankName: string | null | undefined) => {
      const clean = (bankName || '').trim().replace(/\s+/g, ' ');
      if (!clean || !userId || /^(unknown|none|n\/a|-|—)$/i.test(clean)) return;
      try {
        const { error: bankErr } = await supabaseClient
          .from('user_banks')
          .insert({ user_id: userId, name: clean });
        if (bankErr && bankErr.code !== '23505') {
          console.warn('[process-sms] Could not auto-register bank:', clean, bankErr.message);
        }
      } catch (e) {
        console.warn('[process-sms] Auto-register bank error:', e);
      }
    };
    await ensureUserBank(finalBank);

    const budgetWarning = await checkBudget(
      supabaseClient,
      userId,
      category,
      transactionDate
    );

    return new Response(
      JSON.stringify({
        success: true,
        transaction: {
          id: insertedData.id,
          amount: insertedData.amount,
          category: insertedData.category,
          type: insertedData.type,
          entity: parsed.entity,
          bank: parsed.bank,
        },
        budgetWarning: budgetWarning,
        parsed: parsed,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: unknown) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to process SMS request'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});

// ===== HELPER FUNCTIONS =====
// Parsing + categorization rules live in ../_shared/smsParsing.ts (shared with the Android app).

async function checkBudget(
  client: any,
  userId: string,
  category: string,
  transactionDate: string
): Promise<string | null> {
  try {
    const { data: budget } = await client
      .from('budgets')
      .select('monthly_limit')
      .eq('user_id', userId)
      .eq('category', category)
      .single();

    if (!budget) return null;

    const monthStart = transactionDate.slice(0, 7) + '-01';
    const { data: monthTransactions } = await client
      .from('transactions')
      .select('amount')
      .eq('user_id', userId)
      .eq('category', category)
      .eq('type', 'expense')
      .gte('date', monthStart);

    if (!monthTransactions) return null;

    const totalSpent = monthTransactions.reduce(
      (sum: number, t: any) => sum + parseFloat(t.amount || 0),
      0
    );

    const percentUsed = (totalSpent / parseFloat(budget.monthly_limit)) * 100;

    if (percentUsed >= 100) {
      return `⚠️ Budget exceeded! ${category}: ${totalSpent.toFixed(2)} / ${budget.monthly_limit} EGP`;
    } else if (percentUsed >= 80) {
      return `⚠️ Budget warning! ${category}: ${percentUsed.toFixed(0)}% used`;
    }

    return null;
  } catch (e) {
    console.error('Budget check error:', e);
    return null;
  }
}
