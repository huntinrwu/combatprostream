-- CombatProStream: which YouTube broadcast the stream site is showing.
-- Lives in the shared CombatPro database. Safe to run more than once.
--
-- One row per broadcast. At most one row can be live at a time.
-- event_id is there for pairing a stream with a CombatPro card later.

create table if not exists public.streams (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  youtube_video_id text not null,
  event_id uuid references public.events(id) on delete set null,
  is_live boolean not null default true,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by uuid references auth.users(id) on delete set null
);

create unique index if not exists streams_one_live
  on public.streams ((true)) where is_live;

-- No policies on purpose: the site reads and writes through its server only.
alter table public.streams enable row level security;
revoke all on public.streams from anon, authenticated;
