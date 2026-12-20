-- Nightly cleanup helpers. Call from a scheduled job or POST /api/cron/cleanup.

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

  delete from public.ruup_reports
  where retain_until <= cutoff;
end;
$$;

revoke all on function public.expire_ruup_night(timestamptz) from public, anon, authenticated;
grant execute on function public.expire_ruup_night(timestamptz) to service_role;
