-- Opt-in sharing of redacted bank-SMS templates to improve the on-device model.
-- Templates are made on the phone (src/lib/smsModel/redact.ts); these constraints are a second line.

create table if not exists public.sms_sharing_consent (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  agreed_at timestamptz not null default now()
);

create table if not exists public.sms_training_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- Letters, placeholders and a little punctuation: no digit of any script can be stored.
  template text not null check (char_length(template) <= 600 and template ~ '^[A-Za-zء-يٱ-ۓ{}§.,:() -]+$'),
  sender text not null default '' check (sender in ('', 'NBE', 'Banque du Caire', 'ABK', 'ADIB', 'SAIB', 'QNB', 'HSBC', 'CIB',
    'Banque Misr', 'AlexBank', 'AAIB', 'FABMISR', 'Mashreq', 'Emirates NBD', 'Vodafone Cash', 'Orange Cash', 'Etisalat Cash',
    'WE Pay', 'Telda', 'Klivvr', 'InstaPay')),
  kind text not null check (kind in ('transaction', 'other', 'declined')),
  direction text check (direction in ('In', 'Out')),
  model_version integer not null check (model_version between 1 and 100000),
  created_at timestamptz not null default now(),
  check (kind = 'transaction' or direction is null),
  unique (user_id, sender, template)
);

-- Deleting samples does not give the allowance back.
create table if not exists public.sms_training_quota (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null default current_date,
  today integer not null default 0,
  total integer not null default 0
);

create or replace function public.sms_training_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare q public.sms_training_quota;
begin
  new.created_at := now();
  insert into public.sms_training_quota as s (user_id, day, today, total) values (new.user_id, current_date, 1, 1)
  on conflict (user_id) do update
    set today = case when s.day = current_date then s.today + 1 else 1 end, day = current_date, total = s.total + 1
  returning * into q;
  if q.today > 20 or q.total > 500 then
    raise exception 'sms training sample limit reached';
  end if;
  return new;
end $$;
revoke all on function public.sms_training_limit() from public, anon, authenticated;

drop trigger if exists sms_training_limit on public.sms_training_samples;
create trigger sms_training_limit before insert on public.sms_training_samples
  for each row execute function public.sms_training_limit();

alter table public.sms_sharing_consent enable row level security;
alter table public.sms_training_samples enable row level security;
alter table public.sms_training_quota enable row level security;
revoke all on public.sms_sharing_consent, public.sms_training_samples, public.sms_training_quota from anon, authenticated;
grant select, insert, delete on public.sms_sharing_consent, public.sms_training_samples to authenticated;

drop policy if exists own_consent_read on public.sms_sharing_consent;
create policy own_consent_read on public.sms_sharing_consent for select to authenticated using (user_id = auth.uid());
drop policy if exists own_consent_add on public.sms_sharing_consent;
create policy own_consent_add on public.sms_sharing_consent for insert to authenticated with check (user_id = auth.uid());
drop policy if exists own_consent_remove on public.sms_sharing_consent;
create policy own_consent_remove on public.sms_sharing_consent for delete to authenticated using (user_id = auth.uid());

drop policy if exists own_sample_read on public.sms_training_samples;
create policy own_sample_read on public.sms_training_samples for select to authenticated using (user_id = auth.uid());
drop policy if exists own_sample_add on public.sms_training_samples;
create policy own_sample_add on public.sms_training_samples for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.sms_sharing_consent c where c.user_id = auth.uid()));
drop policy if exists own_sample_remove on public.sms_training_samples;
create policy own_sample_remove on public.sms_training_samples for delete to authenticated using (user_id = auth.uid());
