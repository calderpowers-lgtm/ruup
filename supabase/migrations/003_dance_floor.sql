-- Dance-floor update: verification, five photos, private standards, nightly passes.

alter table public.ruup_profiles
  add column if not exists prompts jsonb not null default '[]'::jsonb,
  add column if not exists transgender_identity text not null default 'undisclosed',
  add column if not exists trans_filter_consent boolean not null default false,
  add column if not exists include_trans_profiles boolean not null default true,
  add column if not exists preferences_complete boolean not null default false,
  add column if not exists verification_status text not null default 'unverified',
  add column if not exists verification_updated_at timestamptz;

alter table public.ruup_profiles
  drop constraint if exists ruup_profiles_verification_status_check;
alter table public.ruup_profiles
  add constraint ruup_profiles_verification_status_check
  check (verification_status in ('unverified', 'pending', 'approved', 'failed', 'retry'));

alter table public.ruup_profiles
  drop constraint if exists ruup_profiles_transgender_identity_check;
alter table public.ruup_profiles
  add constraint ruup_profiles_transgender_identity_check
  check (transgender_identity in ('yes', 'no', 'undisclosed'));

create table if not exists public.ruup_passes (
  passer_id text not null references public.ruup_users(id) on delete cascade,
  passed_id text not null references public.ruup_users(id) on delete cascade,
  session_id text not null,
  created_at timestamptz not null default now(),
  primary key (passer_id, passed_id, session_id)
);

alter table public.ruup_passes enable row level security;

create policy "passes owner only" on public.ruup_passes
  for select using (auth.uid()::text = passer_id);

-- Private identity and verification internals stay off public discovery.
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
  prompts jsonb,
  verified boolean,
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
    p.prompts,
    (p.verification_status = 'approved') as verified,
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
    and p.preferences_complete = true
    and p.verification_status = 'approved'
    and v.verification_status = 'approved'
    and p.lat is not null and p.lng is not null
    and v.lat is not null and v.lng is not null
    and p.gender = any (v.preferred_genders)
    and v.gender = any (p.preferred_genders)
    and date_part('year', age(u.date_of_birth)) between greatest(v.min_age, min_age) and least(v.max_age, max_age)
    and date_part('year', age(v.date_of_birth)) between p.min_age and p.max_age
    and (
      v.include_trans_profiles = true
      or (
        p.trans_filter_consent = true
        and p.transgender_identity = 'no'
      )
    )
    and (
      p.include_trans_profiles = true
      or (
        v.trans_filter_consent = true
        and v.transgender_identity = 'no'
      )
    )
    and not exists (
      select 1 from public.ruup_blocks b
      where (b.blocker_id = viewer_id and b.blocked_id = p.user_id)
         or (b.blocker_id = p.user_id and b.blocked_id = viewer_id)
    )
    and not exists (
      select 1 from public.ruup_passes ps
      where ps.passer_id = viewer_id
        and ps.passed_id = p.user_id
        and ps.session_id = nearby_profiles.session_id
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

create or replace function public.expire_ruup_night(cutoff timestamptz default now())
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.ruup_messages
  where conversation_id in (
    select id from public.ruup_conversations where expires_at <= cutoff
  );

  delete from public.ruup_conversations
  where expires_at <= cutoff;

  update public.ruup_night_status
  set is_up = false
  where is_up = true
    and session_id < to_char(cutoff at time zone 'utc', 'YYYY-MM-DD');

  delete from public.ruup_passes
  where session_id < to_char(cutoff at time zone 'utc', 'YYYY-MM-DD');

  delete from public.ruup_reports
  where retain_until <= cutoff;
end;
$$;

revoke all on function public.expire_ruup_night(timestamptz) from public, anon, authenticated;
grant execute on function public.expire_ruup_night(timestamptz) to service_role;
