-- Full cross-device SMS corpus for AI training and sender categorization.
-- Captures financial/bank candidate SMS (sender + body + parser/owner labels) from:
--   - Android live receiver & full historical backfill (no 20/day or 500-total cap)
--   - iOS Shortcuts / process-sms edge function (including skipped/declined/promo/duplicate messages)
--   - Existing accounts via backfill from public.transactions (when raw_sms / original_message exists)

create table if not exists public.sms_ai_corpus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sender text not null default '',
  body text not null check (char_length(body) between 1 and 4000),
  content_hash text generated always as (
    md5(lower(trim(coalesce(sender, ''))) || E'\n' || trim(body))
  ) stored,
  source text not null check (source in ('android_live', 'android_backfill', 'ios_shortcut', 'transactions_backfill')),
  received_at timestamptz,
  triage_kind text not null default 'unknown' check (triage_kind in ('record', 'review', 'ignore', 'skipped', 'unknown')),
  triage_reason text,
  parsed_bank text,
  parsed_type text,
  parsed_direction text check (parsed_direction is null or parsed_direction in ('In', 'Out', 'None')),
  parsed_amount numeric,
  parsed_currency text,
  parsed_entity text,
  parsed_category text,
  owner_kind text check (owner_kind is null or owner_kind in ('transaction', 'other', 'declined')),
  owner_direction text check (owner_direction is null or owner_direction in ('In', 'Out')),
  owner_category text,
  model_version integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, content_hash)
);

create index if not exists sms_ai_corpus_user_received_idx
  on public.sms_ai_corpus (user_id, received_at desc);

create index if not exists sms_ai_corpus_sender_idx
  on public.sms_ai_corpus (lower(sender));

create index if not exists sms_ai_corpus_source_idx
  on public.sms_ai_corpus (source, created_at desc);

alter table public.sms_ai_corpus enable row level security;
revoke all on public.sms_ai_corpus from anon, authenticated;
grant select, insert, update, delete on public.sms_ai_corpus to authenticated;

drop policy if exists own_corpus_read on public.sms_ai_corpus;
create policy own_corpus_read on public.sms_ai_corpus
  for select to authenticated using (user_id = auth.uid());

drop policy if exists own_corpus_add on public.sms_ai_corpus;
create policy own_corpus_add on public.sms_ai_corpus
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists own_corpus_update on public.sms_ai_corpus;
create policy own_corpus_update on public.sms_ai_corpus
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists own_corpus_remove on public.sms_ai_corpus;
create policy own_corpus_remove on public.sms_ai_corpus
  for delete to authenticated using (user_id = auth.uid());

-- Backfill historical SMS already stored on existing accounts' transactions rows.
do $$
declare
  has_raw_sms boolean;
  has_orig_msg boolean;
  has_sender boolean;
  has_bank boolean;
  has_tx_type boolean;
  has_direction boolean;
  has_amount boolean;
  has_entity boolean;
  has_category boolean;
  has_date boolean;
  has_time boolean;
  has_created_at boolean;
  body_expr text;
  sender_expr text;
  received_expr text;
  sql_stmt text;
begin
  select
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'raw_sms'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'original_message'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'sender'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'bank'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'transaction_type'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'direction'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'amount'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'entity'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'category'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'date'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'time'),
    exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'transactions' and column_name = 'created_at')
  into
    has_raw_sms, has_orig_msg, has_sender, has_bank, has_tx_type, has_direction,
    has_amount, has_entity, has_category, has_date, has_time, has_created_at;

  if not has_raw_sms and not has_orig_msg then
    return;
  end if;

  if has_raw_sms and has_orig_msg then
    body_expr := 'coalesce(nullif(trim(raw_sms), ''''), nullif(trim(original_message), ''''))';
  elsif has_raw_sms then
    body_expr := 'nullif(trim(raw_sms), '''')';
  else
    body_expr := 'nullif(trim(original_message), '''')';
  end if;

  if has_sender and has_bank then
    sender_expr := 'coalesce(nullif(trim(sender), ''''), nullif(trim(bank), ''''), '''')';
  elsif has_sender then
    sender_expr := 'coalesce(nullif(trim(sender), ''''), '''')';
  elsif has_bank then
    sender_expr := 'coalesce(nullif(trim(bank), ''''), '''')';
  else
    sender_expr := '''''';
  end if;

  if has_date and has_time then
    received_expr := '((date::timestamp + coalesce(time, ''00:00:00''::time)) at time zone ''UTC'')';
  elsif has_date then
    received_expr := '(date::timestamp at time zone ''UTC'')';
  elsif has_created_at then
    received_expr := 'created_at';
  else
    received_expr := 'null::timestamptz';
  end if;

  sql_stmt := format(
    $q$
    insert into public.sms_ai_corpus (
      user_id,
      sender,
      body,
      source,
      received_at,
      triage_kind,
      parsed_bank,
      parsed_type,
      parsed_direction,
      parsed_amount,
      parsed_entity,
      parsed_category
    )
    select
      user_id,
      %s,
      left(b, 4000),
      'transactions_backfill',
      %s,
      'record',
      %s,
      %s,
      %s,
      %s,
      %s,
      %s
    from (
      select *, %s as b
      from public.transactions
      where user_id is not null
    ) t
    where b is not null and char_length(b) > 0
    on conflict (user_id, content_hash) do nothing
    $q$,
    sender_expr,
    received_expr,
    case when has_bank then 'bank' else 'null::text' end,
    case when has_tx_type then 'transaction_type' else 'null::text' end,
    case when has_direction then 'case when direction in (''In'', ''Out'') then direction else null end' else 'null::text' end,
    case when has_amount then 'amount' else 'null::numeric' end,
    case when has_entity then 'entity' else 'null::text' end,
    case when has_category then 'category' else 'null::text' end,
    body_expr
  );

  execute sql_stmt;
end $$;
