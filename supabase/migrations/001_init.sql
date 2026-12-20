-- RUUP initial schema
-- Exact coordinates, date of birth, and emails stay in private tables.
-- Public discovery uses the nearby_profiles RPC, which never returns lat/lng.

create extension if not exists pgcrypto;

create table if not exists public.ruup_users (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  date_of_birth date not null,
  age_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.ruup_sessions (
  id text primary key,
  user_id text not null references public.ruup_users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create table if not exists public.ruup_profiles (
  user_id text primary key references public.ruup_users(id) on delete cascade,
  display_name text not null,
  bio text not null default '',
  gender text not null,
  preferred_genders text[] not null,
  min_age int not null,
  max_age int not null,
  max_distance_mi numeric not null default 10,
  time_zone text not null,
  lat double precision,
  lng double precision,
  location_updated_at timestamptz,
  last_active_at timestamptz,
  photos text[] not null default '{}',
  notify_enabled boolean not null default false,
  private_previews boolean not null default true,
  profile_complete boolean not null default false
);

create table if not exists public.ruup_photos (
  id text primary key,
  user_id text not null references public.ruup_users(id) on delete cascade,
  mime_type text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ruup_night_status (
  user_id text not null references public.ruup_users(id) on delete cascade,
  session_id text not null,
  is_up boolean not null default false,
  went_up_at timestamptz,
  primary key (user_id, session_id)
);

create table if not exists public.ruup_conversations (
  id text primary key,
  session_id text not null,
  user_a text not null,
  user_b text not null,
  initiator_id text not null,
  status text not null check (status in ('request', 'active')),
  time_zone text not null,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  last_message_at timestamptz
);

create table if not exists public.ruup_messages (
  id text primary key,
  conversation_id text not null references public.ruup_conversations(id) on delete cascade,
  sender_id text not null,
  body text not null,
  created_at timestamptz not null,
  delivered_at timestamptz,
  read_at timestamptz
);

create table if not exists public.ruup_blocks (
  blocker_id text not null,
  blocked_id text not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- Abuse-report evidence survives the 7 a.m. chat purge.
-- Default retention: 90 days, then eligible for deletion.
create table if not exists public.ruup_reports (
  id text primary key,
  reporter_id text not null,
  reported_id text not null,
  reason text not null,
  details text not null default '',
  evidence_json text not null,
  created_at timestamptz not null default now(),
  retain_until timestamptz not null
);

create table if not exists public.ruup_conversation_limits (
  user_id text not null,
  session_id text not null,
  new_conversations int not null default 0,
  primary key (user_id, session_id)
);

alter table public.ruup_users enable row level security;
alter table public.ruup_sessions enable row level security;
alter table public.ruup_profiles enable row level security;
alter table public.ruup_photos enable row level security;
alter table public.ruup_night_status enable row level security;
alter table public.ruup_conversations enable row level security;
alter table public.ruup_messages enable row level security;
alter table public.ruup_blocks enable row level security;
alter table public.ruup_reports enable row level security;
alter table public.ruup_conversation_limits enable row level security;

-- Browser clients never read private tables directly.
-- The Next.js server uses the service role and enforces auth, night hours, and privacy.

create policy "no direct user reads" on public.ruup_users for select using (false);
create policy "no direct session reads" on public.ruup_sessions for select using (false);
create policy "profiles readable by owner only" on public.ruup_profiles
  for select using (auth.uid()::text = user_id);
create policy "photos readable by owner only" on public.ruup_photos
  for select using (auth.uid()::text = user_id);
create policy "night status owner only" on public.ruup_night_status
  for select using (auth.uid()::text = user_id);
create policy "conversation members only" on public.ruup_conversations
  for select using (auth.uid()::text = user_a or auth.uid()::text = user_b);
create policy "message members only" on public.ruup_messages
  for select using (
    exists (
      select 1 from public.ruup_conversations c
      where c.id = conversation_id
        and (c.user_a = auth.uid()::text or c.user_b = auth.uid()::text)
        and c.expires_at > now()
    )
  );
create policy "blocks owner only" on public.ruup_blocks
  for select using (auth.uid()::text = blocker_id);
create policy "reports reporter only" on public.ruup_reports
  for select using (auth.uid()::text = reporter_id);

create or replace function public.nearby_profiles(
  viewer_id text,
  session_id text,
  max_distance_mi numeric,
  min_age int,
  max_age int
)
returns table (
  user_id text,
  display_name text,
  bio text,
  gender text,
  photos text[],
  age int,
  distance_mi numeric,
  last_active_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with viewer as (
    select p.*, u.date_of_birth
    from public.ruup_profiles p
    join public.ruup_users u on u.id = p.user_id
    where p.user_id = viewer_id
  )
  select
    p.user_id,
    p.display_name,
    p.bio,
    p.gender,
    p.photos,
    date_part('year', age(u.date_of_birth))::int as age,
    (
      3958.7613 * 2 * asin(
        sqrt(
          power(sin(radians((p.lat - v.lat) / 2)), 2) +
          cos(radians(v.lat)) * cos(radians(p.lat)) *
          power(sin(radians((p.lng - v.lng) / 2)), 2)
        )
      )
    )::numeric as distance_mi,
    p.last_active_at
  from public.ruup_night_status n
  join public.ruup_profiles p on p.user_id = n.user_id
  join public.ruup_users u on u.id = p.user_id
  join viewer v on true
  where n.session_id = nearby_profiles.session_id
    and n.is_up = true
    and p.user_id <> viewer_id
    and p.profile_complete = true
    and p.lat is not null and p.lng is not null
    and v.lat is not null and v.lng is not null
    and p.gender = any (v.preferred_genders)
    and v.gender = any (p.preferred_genders)
    and date_part('year', age(u.date_of_birth)) between greatest(v.min_age, min_age) and least(v.max_age, max_age)
    and date_part('year', age(v.date_of_birth)) between p.min_age and p.max_age
    and not exists (
      select 1 from public.ruup_blocks b
      where (b.blocker_id = viewer_id and b.blocked_id = p.user_id)
         or (b.blocker_id = p.user_id and b.blocked_id = viewer_id)
    )
    and (
      3958.7613 * 2 * asin(
        sqrt(
          power(sin(radians((p.lat - v.lat) / 2)), 2) +
          cos(radians(v.lat)) * cos(radians(p.lat)) *
          power(sin(radians((p.lng - v.lng) / 2)), 2)
        )
      )
    ) <= least(v.max_distance_mi, max_distance_mi);
$$;

revoke all on function public.nearby_profiles(text, text, numeric, int, int) from public, anon, authenticated;
grant execute on function public.nearby_profiles(text, text, numeric, int, int) to service_role;

insert into storage.buckets (id, name, public)
values ('ruup-photos', 'ruup-photos', false)
on conflict (id) do nothing;

create policy "photo objects owner read"
on storage.objects for select
using (bucket_id = 'ruup-photos' and auth.uid()::text = (storage.foldername(name))[1]);
