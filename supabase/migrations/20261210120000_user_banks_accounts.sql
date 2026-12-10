-- Card / account numbers the user registered under each bank in Settings (stored as "****dddd").
-- The transaction form picks from these instead of asking for the number to be typed.
alter table public.user_banks
  add column if not exists accounts text[] not null default '{}';
